# -*- coding: utf-8 -*-
"""restaurar — levantar TODO Eñeños en una máquina vacía, desde el respaldo ya abierto. Corre como root, en Linux.

    python3 restaurar.py --caja <carpeta>/respaldo --imagenes enenos_imagenes_<fecha>.tar --ip <la IP de esta máquina>

`--caja` es lo que deja `respaldo.py abrir`; `--imagenes`, lo que deja `exportar_imagenes.sh`. Los pasos:
  1. comprueba el respaldo contra su MANIFIESTO (sha256, integridad, filas) y que la máquina esté vacía
  2. carga las imágenes
  3. pone la configuración de la pila (/opt/enenos) y cambia la IP vieja por la de acá (`--ip`)
  4. crea los contenedores SIN prenderlos: Docker arma cada volumen con el dueño que su imagen espera
  5. copia adentro de cada volumen sus bases y archivos, con ese mismo dueño (el respaldo no guarda dueños)
     (`releases/`, donde el server de parches escribe, queda del usuario de la casa: el del volumen de cuentas)
  6. prende todo y espera a que cada servicio esté sano

Se NIEGA a correr si ya hay una pila acá (un `.env` o una base en un volumen): esto es para una máquina vacía.

Lo de la MÁQUINA (Caddy del sistema, cron, llaves ssh, el EDA de prueba) NO se toca salvo `--maquina`: las tareas
programadas hablan con Cloudflare y GitHub apenas se copian. Queda listado al final lo que falta a mano.
"""
import argparse
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import respaldo  # noqa: E402

VOLUMENES = "var/lib/docker/volumes/"
PILA = "opt/enenos/"


def correr(*orden, **k):
    r = subprocess.run(orden, text=True, capture_output=True, **k)
    if r.returncode:
        raise respaldo.Falla(f"{' '.join(orden[:4])}…: {(r.stderr or r.stdout).strip()[-600:]}")
    return r.stdout.strip()


def archivos_de(item):
    """Las rutas (relativas a la raíz) que trae cada cosa del MANIFIESTO."""
    if item["tipo"] == "carpeta":
        return [f"{item['ruta']}/{rel}" for rel in item["archivos"]]
    return [item["ruta"]]


def repartir(manifiesto):
    """{«pila»: [...], «volumenes»: {nombre: [...]}, «maquina»: [...]} con todas las rutas del respaldo."""
    r = {"pila": [], "volumenes": {}, "maquina": []}
    for it in manifiesto["cosas"]:
        for ruta in archivos_de(it):
            if ruta.startswith(VOLUMENES):
                vol = ruta[len(VOLUMENES):].split("/", 1)[0]
                r["volumenes"].setdefault(vol, []).append(ruta)
            elif ruta.startswith(PILA):
                r["pila"].append(ruta)
            else:
                r["maquina"].append(ruta)
    return r


def cambiar_ip(texto, vieja, nueva):
    """Cambia la IP entera (1.2.3.4 no toca 11.2.3.4 ni 1.2.3.40). Devuelve (texto, cuántas)."""
    return re.subn(r"(?<![\d.])" + re.escape(vieja) + r"(?![\d.]*\d)", nueva, texto)


def poner(origen, destino, uid=None, gid=None):
    destino.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(origen, destino)
    if uid is not None:
        os.chown(destino, uid, gid)


def poner_en_volumen(caja, rutas, base, montaje):
    """Copia lo de un volumen a `montaje`, con el dueño que tiene `montaje` (también las carpetas que crea)."""
    d = montaje.stat()
    for ruta in rutas:
        rel = Path(ruta).relative_to(base)
        poner(caja / ruta, montaje / rel, d.st_uid, d.st_gid)
        for padre in rel.parents:
            if str(padre) != ".":
                os.chown(montaje / padre, d.st_uid, d.st_gid)
    return d.st_uid


def salud(proyecto):
    filas = correr("docker", "ps", "-a", "--filter", f"label=com.docker.compose.project={proyecto}",
                   "--format", "{{.Label \"com.docker.compose.service\"}}\t{{.Status}}")
    return dict(f.split("\t", 1) for f in filas.splitlines() if f)


def restaurar(a):
    inicio = time.time()

    def paso(t):
        print(f"[{time.time() - inicio:5.0f} s] {t}", flush=True)

    caja, raiz, pila = Path(a.caja), Path("/"), Path("/") / PILA
    man = respaldo.comprobar(caja)
    paso(f"1 · respaldo sano: {len(man['cosas'])} cosas, del {man['fecha_utc']}")
    partes = repartir(man)
    if (pila / ".env").exists():
        raise respaldo.Falla(f"ya hay una pila en {pila} (tiene .env): esto es sólo para una máquina vacía")
    ya = [v for v in correr("docker", "volume", "ls", "-q").splitlines() if v in partes["volumenes"]]
    if ya:
        raise respaldo.Falla(f"ya existen volúmenes de la pila acá: {', '.join(ya)}")

    if a.imagenes:
        correr("docker", "load", "-i", str(a.imagenes))
    paso("2 · imágenes cargadas" if a.imagenes else "2 · sin --imagenes: se usan las que ya estén")

    datos = caja / "datos"
    for ruta in partes["pila"]:
        poner(datos / ruta, raiz / ruta)
    os.chmod(pila / ".env", 0o600)
    env = (pila / ".env").read_text("utf-8")
    m = re.search(r"(?m)^R2_IP_PUBLICA=(\S+)", env)
    if a.ip and m and m.group(1) != a.ip:
        total = 0
        for f in (".env", "docker-compose.override.yml"):
            nuevo, n = cambiar_ip((pila / f).read_text("utf-8"), m.group(1), a.ip)
            (pila / f).write_text(nuevo, "utf-8")
            total += n
        paso(f"3 · configuración puesta; IP cambiada en {total} lugares")
    else:
        paso("3 · configuración puesta; la IP queda como estaba")

    correr("docker", "compose", "up", "--no-start", "--no-build", cwd=pila)
    casa = None
    for vol, rutas in sorted(partes["volumenes"].items()):
        try:
            montaje = Path(correr("docker", "volume", "inspect", vol, "-f", "{{.Mountpoint}}"))
        except respaldo.Falla:
            paso(f"    ⚠ {vol}: ningún servicio lo usa; no se copia")
            continue
        uid = poner_en_volumen(datos, rutas, f"{VOLUMENES}{vol}/_data", montaje)
        if vol.endswith("_cuentas_datos"):
            casa = (montaje.stat().st_uid, montaje.stat().st_gid)
        paso(f"    {vol}: {len(rutas)} archivos (dueño {uid})")
    if (pila / "releases").is_dir() and casa:
        for q in [pila / "releases", *(pila / "releases").rglob("*")]:
            os.chown(q, *casa)
    paso("4 y 5 · volúmenes con sus datos")

    if a.maquina:
        for ruta in partes["maquina"]:
            poner(datos / ruta, raiz / ruta)
    if a.sin_prender:
        paso("6 · --sin-prender: cuando quieras, `cd /opt/enenos && docker compose up -d`")
        return 0
    proyecto = man_proyecto(partes)
    r = subprocess.run(["docker", "compose", "up", "-d", "--no-build"], cwd=pila, text=True, capture_output=True)
    if r.returncode:                          # un servicio que no arranca no tapa a los demás: se ve en la lista
        paso("    ⚠ " + r.stderr.strip()[-400:])
    limite = time.time() + a.espera
    while True:
        s = salud(proyecto)
        mal = {k: v for k, v in s.items() if "(healthy)" not in v}
        if not mal or time.time() > limite:
            break
        time.sleep(3)
    for k, v in sorted(s.items()):
        print(f"    {'✔' if k not in mal else '✘'} {k}: {v}")
    paso(f"6 · {len(s) - len(mal)} de {len(s)} servicios sanos")
    if not a.maquina:
        print("\nDe la máquina, a mano (no se tocó; `--maquina` lo copia):\n  " + "\n  ".join(
            f"/{it['ruta']} — {it['nombre']}" for it in man["cosas"] if not it["ruta"].startswith((VOLUMENES, PILA))))
    print("Y aparte: los clientes de los juegos, apuntar el DNS y volver a firmar las listas si cambió la IP.")
    return 1 if mal else 0


def man_proyecto(partes):
    """El proyecto de compose sale del nombre de los volúmenes (enenos_cuentas_datos → enenos)."""
    return next((v.split("_", 1)[0] for v in partes["volumenes"]), "enenos")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--caja", required=True, help="la carpeta «respaldo» que deja `respaldo.py abrir`")
    ap.add_argument("--imagenes", help="el .tar de exportar_imagenes.sh")
    ap.add_argument("--ip", help="la IP pública de ESTA máquina")
    ap.add_argument("--maquina", action="store_true", help="también Caddy, cron, ssh… (⚠ el cron arranca enseguida)")
    ap.add_argument("--sin-prender", action="store_true", help="deja todo puesto, sin levantar")
    ap.add_argument("--espera", type=int, default=240, help="segundos que espera a que estén sanos")
    a = ap.parse_args(argv)
    if a.ip and not re.fullmatch(r"(\d{1,3}\.){3}\d{1,3}", a.ip):
        ap.error("--ip va como 1.2.3.4")
    try:
        return restaurar(a)
    except respaldo.Falla as e:
        print(f"⛔ {e}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
