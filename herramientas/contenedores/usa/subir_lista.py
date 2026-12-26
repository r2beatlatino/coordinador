"""★ 26-dic — BAJAR y PUBLICAR una lista firmada en el VPS sin que un corte de la red deje una INCOMPLETA publicada.

La usan `moderno_firmar.py` y `loveritmo_firmar.py`. Antes subían con `cat > lista.nueva && mv lista.nueva lista`: si el
ssh se corta a la mitad, `cat` termina bien igual y el pedazo queda publicado (pasó el 26-dic: 262 KB de 960, un minuto).

    traer(ssh, ruta)               baja un archivo comprimido y comprueba su suma; reintenta
    publicar(ssh, destino, datos)  sube comprimido, en pedazos; cada pedazo se acepta sólo si su suma coincide, y la lista
                                   se cambia (de una vez, con `mv`) sólo si ENTERA da la suma esperada. Si algo falla, queda
                                   la que estaba. Volver a correrlo no repite los pedazos que ya llegaron.

`ssh(orden, entrada=None, espera=segundos)` corre una orden de sh en el VPS y devuelve su salida; lanza OSError o
subprocess.SubprocessError si falla. `conexion()` arma la de verdad; la prueba le pasa una que se corta a propósito."""
import concurrent.futures
import gzip
import hashlib
import shlex
import subprocess
import time

PEDAZO = 60_000            # por el camino malo a Miami lo grande se cuelga y esto pasa
INTENTOS = 6
A_LA_VEZ = 4
TRABAJO = "/root/.subir_lista"


class NoSePudo(RuntimeError):
    pass


def conexion(vps, llave):
    base = ["ssh", "-i", llave, "-o", "ConnectTimeout=10", "-o", "BatchMode=yes", vps]

    def ssh(orden, entrada=None, espera=25):
        con = {"input": entrada} if entrada is not None else {"stdin": subprocess.DEVNULL}
        return subprocess.run([*base, orden], check=True, stdout=subprocess.PIPE, timeout=espera, **con).stdout
    return ssh


def suma(b):
    return hashlib.sha256(b).hexdigest()


def _insistir(que, hacer, intentos, pausa):
    for n in range(1, intentos + 1):
        try:
            return hacer()
        except (OSError, EOFError, ValueError, subprocess.SubprocessError) as e:
            motivo = type(e).__name__
            if n < intentos:
                time.sleep(pausa)
    raise NoSePudo(f"⛔ {que}: no se pudo en {intentos} intentos ({motivo})")


def traer(ssh, ruta, intentos=INTENTOS, pausa=1):
    q = shlex.quote(ruta)

    def una():
        esperada, _, resto = ssh(f"sha256sum < {q} | cut -c1-64 && gzip -9 -c < {q}").partition(b"\n")
        datos = gzip.decompress(resto)
        if suma(datos) != esperada.decode("ascii", "replace").strip():
            raise ValueError("llegó distinto")
        return datos
    return _insistir(f"bajar {ruta}", una, intentos, pausa)


def publicar(ssh, destino, datos, intentos=INTENTOS, pausa=1, trabajo=TRABAJO):
    entera, comprimida = suma(datos), gzip.compress(datos, 9, mtime=0)
    carpeta = f"{trabajo}/{entera[:16]}"
    pedazos = [comprimida[i:i + PEDAZO] for i in range(0, len(comprimida), PEDAZO)]
    archivos = [f"{carpeta}/p{n:04d}" for n in range(len(pedazos))]
    d, c = shlex.quote(destino), shlex.quote(carpeta)
    es = lambda archivo, s: f'[ "$(sha256sum < {archivo} | cut -c1-64)" = {s} ]'                      # noqa: E731
    empezar = f"if [ -f {d} ] && {es(d, entera)}; then echo puesta; else mkdir -p {c} && chmod 700 {trabajo} {c}; fi"
    if _insistir("preparar la carpeta", lambda: ssh(empezar), intentos, pausa).strip() == b"puesta":
        return 0, 0                                                                  # ya es la publicada: nada que subir

    def mandar(n):
        p, a = pedazos[n], shlex.quote(archivos[n])
        # el pedazo toma su nombre definitivo sólo si llegó entero
        orden = f"if [ -f {a} ] && {es(a, suma(p))}; then cat > /dev/null; else cat > {a}.t && {es(a + '.t', suma(p))} && mv {a}.t {a}; fi"
        _insistir(f"subir el pedazo {n + 1} de {len(pedazos)}", lambda: ssh(orden, entrada=p), intentos, pausa)
    with concurrent.futures.ThreadPoolExecutor(A_LA_VEZ) as grupo:
        list(grupo.map(mandar, range(len(pedazos))))
    todos = " ".join(map(shlex.quote, archivos))
    # si el corte fue DESPUÉS del `mv`, el reintento la encuentra puesta y no toca nada (ni pisa la `.antes`)
    final = (f"if [ -f {d} ] && {es(d, entera)}; then rm -rf {c}; echo {entera}; exit 0; fi; "
             f"cat {todos} | gunzip > {d}.nueva && {es(d + '.nueva', entera)} || {{ rm -f {d}.nueva; exit 3; }}; "
             f"chmod 644 {d}.nueva && {{ [ ! -f {d} ] || cp {d} {d}.antes; }} && mv {d}.nueva {d} && rm -rf {c} && echo {entera}")

    def cambiar():
        if ssh(final).decode("ascii", "replace").strip() != entera:
            raise ValueError("el VPS no confirmó")
    _insistir(f"publicar {destino} (si no confirmó, volver a correrlo: es seguro)", cambiar, intentos, pausa)
    return len(pedazos), len(comprimida)
