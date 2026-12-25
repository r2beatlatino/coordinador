#!/usr/bin/python3 -I
# -*- coding: utf-8 -*-
"""diag_xyx.py: lo que puede ver del Eñeñosbit 2027 quien investiga una falla, sin entrar al VPS.

    estado   prueba|prod              cómo está: versión, salud, reinicios, memoria, errores de 24 h (texto)
    ultimas  prueba|prod [líneas]     lo último del registro (texto; 1..5000, sin nada 200)
    paquete  prueba|prod [horas]      un .tgz por la salida (1..168, sin nada 24)

SÓLO LEE. No reinicia ni cambia nada, y no toca cuentas, claves, el .env ni ningún otro juego. Lo corre root por
sudo desde diag_xyx_entrada.sh, que es lo ÚNICO que puede ejecutar la llave de SSH (ver instalar.sh).

Qué se tapa: el chat, las claves de sala, los avisos del panel, los correos electrónicos, la primera mitad de
cada IP (`x.x.112.113`: así la pidió Eñeños, para distinguir jugadores), los textos largos con forma de ficha, y el contenido de los paquetes que llevan texto. En prod, además, todo
paquete que no esté en PIDE_NUMERICO. Los apodos y los usn se ven: hacen falta para seguir un caso.

⚠ La carpeta de registros la escribe el CONTENEDOR (código del repo): se abre sin seguir enlaces, para que un enlace
puesto ahí no haga leer a root otro archivo del VPS.
"""
import collections, datetime, fcntl, io, json, os, re, stat, subprocess, sys, tarfile

os.environ["PATH"] = "/usr/sbin:/usr/bin:/sbin:/bin"
UTC = datetime.timezone.utc
BASE = "/opt/enenos"
VOL = "/var/lib/docker/volumes/%s/_data"
ENTORNOS = {
    "prueba": dict(c="enenos-r2beat-xyx-prueba-1", vol="enenos_xyx_prueba_datos", rama="develop"),
    "prod": dict(c="enenos-r2beat-xyx-1", vol="enenos_xyx_datos", rama="main"),
}
VARIABLES = ("PUERTOS", "PUERTO_JUEGO", "PANEL_ENTORNO", "PYTHON_VERSION")
TOPE_BYTES = 80 << 20            # de registros leídos por pedido

# pedidos cuyo cuerpo son sólo números (sala, carrera, compra, ropa): los únicos que en prod van con su contenido
PIDE_NUMERICO = {0x00c, 0x013, 0x015, 0x017, 0x01a, 0x01c, 0x024, 0x025, 0x027, 0x028, 0x029, 0x036, 0x03a, 0x050, 0x051,
                 0x057, 0x097, 0x10e, 0x10f, 0x137, 0x139, 0x13b, 0x1f6, 0x24f}
# pedidos con texto de personas (chat, clave de sala, correo, apodos): nunca, tampoco en prueba
PIDE_CON_TEXTO = {0x001, 0x002, 0x004, 0x008, 0x00f, 0x040, 0x0cb, 0x170, 0x1f4, 0x1f5, 0x218, 0x219, 0x21a, 0x21b, 0x21c, 0x26f}

R_LINEA = re.compile(r"^\[\s*([\d.]+) s\] ?(.*)$", re.S)
R_PIDE = re.compile(r"^(.*?pide 0x([0-9a-f]{3}) \((\d+) B\)) ?(.*)$", re.S)
R_IP = re.compile(r"\b\d{1,3}(?:\.\d{1,3}){3}\b")
R_IP6 = re.compile(r"(?i)(?<![\w:])(?:[0-9a-f]{1,4}:){4,7}[0-9a-f]{0,4}(?![\w:])")
R_CORREO = re.compile(r"[^\s'\"<>()]+@[^\s'\"<>()]+\.[^\s'\"<>()]+")
R_FICHA = re.compile(r"(?<![\w/.-])[A-Za-z0-9_-]{32,}(?![\w/-])")
R_BYTES = re.compile(r"""\bb(?:'(?:[^'\\]|\\.){5,}'|"(?:[^"\\]|\\.){5,}")""")
R_HEX = re.compile(r"(?i)\b(?:[0-9a-f]{2} ){7,}[0-9a-f]{2}\b|\b[0-9a-f]{16,}\b")
R_CITA = re.compile(r"""'(?:[^'\\]|\\.){25,}'|"(?:[^"\\]|\\.){25,}\"""")
R_CITA_TODA = re.compile(r"""'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*\"""")
R_METODO = re.compile(rb"[A-Za-z]\w{2,30}(?:\.[A-Za-z]\w{1,40}){1,2}")
R_LEGIBLE = re.compile(rb"[A-Za-z0-9 ]{5,}|[\x80-\xff]{6,}")
R_ERROR = re.compile(r"⛔|Traceback|Error\b|error |Exception|no pude|FALLO|INVALID")
LOCAL = "desde ('127.0.0.1'"


def correr(*a, junto=False):
    try:
        return subprocess.run(a, stdout=subprocess.PIPE, stderr=subprocess.STDOUT if junto else subprocess.DEVNULL,
                              timeout=60).stdout.decode("utf-8", "replace").strip()
    except Exception as e:                                                # noqa: BLE001
        return "(no se pudo: %s)" % type(e).__name__


class Tapar:
    """Limpia una línea. `prod` = más estricto."""

    def __init__(self, prod):
        self.prod = prod

    def _ip(self, m):
        ip = m.group(0)
        if ip in ("0.0.0.0", "127.0.0.1"):
            return ip
        if ":" in ip:
            return "x:x:" + ":".join(ip.split(":")[-2:])
        return "x.x." + ".".join(ip.split(".")[2:])

    def general(self, t):
        t = R_CORREO.sub("<correo>", t)
        t = R_IP6.sub(self._ip, R_IP.sub(self._ip, t))
        return R_FICHA.sub(lambda m: "<ficha %d>" % len(m.group(0)), t)

    def _pide(self, m):
        cab, cmd, resto = m.group(1), int(m.group(2), 16), m.group(4).strip()
        if not resto:
            return cab
        try:
            b = bytes.fromhex(resto)
        except ValueError:
            return cab + " <tapado>"
        if cmd == 0x246:                                                  # pedido por nombre: el método sí, sus datos no
            n = R_METODO.search(b)
            return cab + (" metodo %s" % n.group(0).decode() if n else " <tapado>")
        if cmd == 0x14c:                                                  # granja: el primer byte dice qué pide
            return cab + " sub %02x <resto tapado>" % b[0]
        if cmd in PIDE_CON_TEXTO or (self.prod and cmd not in PIDE_NUMERICO) or R_LEGIBLE.search(b):
            return cab + " <tapado>"
        return cab + " " + resto

    def registro(self, t):
        t = t[:4000]
        m = R_PIDE.match(t)
        if m:
            return self.general(self._pide(m))
        if "<- cmd" in t:                                                 # el sobre cifrado, o el login: sólo el tamaño
            return self.general(re.sub(r"(cuerpo \d+ bytes):.*$", r"\1", t, flags=re.S))
        if "sobre" in t and re.search(r"no pude abrir el sobre|sobre de tipo|sobre \d+ a ", t):
            t = R_HEX.sub("<hex tapado>", t)
        if "PANEL [" in t:                                                # quién del equipo fue, y qué escribió
            t = R_CITA_TODA.sub("<texto>", re.sub(r"PANEL \[[^\]]*\]", "PANEL [equipo]", t))
        if " CHAT de " in t or "FF170" in t or "aviso por el chat" in t or "MEGAFONO" in t or "gesto de " in t:
            t = re.sub(r"\[hex [^\]]*\]", "", R_CITA_TODA.sub("<texto>", t))
            t = re.sub(r"(\(aviso por el chat: <texto>\)).*", r"\1", t)
        if "CREAR SALA" in t:
            t = R_HEX.sub("<hex tapado>", t)
            t = re.sub(r"clave (?:b?''|b?\"\"|None)", "SIN clave", t)
            t = re.sub(r"clave b?(?:'(?:[^'\\]|\\.)*'|\"(?:[^\"\\]|\\.)*\")", "CON clave", t)
        t = R_BYTES.sub("b<bytes tapados>", t)
        if self.prod:
            if not re.search(r"FF28 RESULTADO|FF25 cargue|FF10E cajas", t):
                t = R_HEX.sub("<hex tapado>", t)
            t = R_CITA.sub("<texto largo>", t)
        return self.general(t)


def registros(ent, desde):
    """(hora UTC, línea cruda) de los registros del volumen desde `desde`, en orden. Un archivo por arranque."""
    raiz = os.open(VOL % ent["vol"], os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        d = os.open("registros", os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=raiz)
    finally:
        os.close(raiz)
    try:
        arch = []
        for n in os.listdir(d):
            m = re.fullmatch(r"login_(\d{8}_\d{6})\.txt", n)
            s = os.stat(n, dir_fd=d, follow_symlinks=False)
            if m and stat.S_ISREG(s.st_mode) and s.st_nlink == 1 and s.st_mtime >= desde.timestamp():
                arch.append((datetime.datetime.strptime(m.group(1), "%Y%m%d_%H%M%S").replace(tzinfo=UTC), n, s.st_size))
        arch.sort()
        while len(arch) > 1 and sum(a[2] for a in arch) > TOPE_BYTES:
            arch.pop(0)
        for t0, n, tam in arch:
            fd = os.open(n, os.O_RDONLY | os.O_NOFOLLOW, dir_fd=d)
            with os.fdopen(fd, "rb") as f:
                if tam > TOPE_BYTES:
                    f.seek(tam - TOPE_BYTES)
                    f.readline()
                yield t0, "===== el servidor arranca (registro %s) =====" % n, True
                hora, saltar = t0, False
                for cruda in f:
                    t = cruda.decode("utf-8", "replace").rstrip("\r\n")
                    m = R_LINEA.match(t)
                    if m:
                        hora, t = t0 + datetime.timedelta(seconds=float(m.group(1))), m.group(2)
                        # el control de salud entra y sale cada 30 s: es ruido
                        if LOCAL in t:
                            saltar = True
                            continue
                        if saltar and t.startswith("CERRADA"):
                            saltar = False
                            continue
                    if hora >= desde:
                        yield hora, t, bool(m)
    finally:
        os.close(d)


def lineas(ent, prod, desde, tapar):
    for hora, t, nueva in registros(ent, desde):
        t = tapar.registro(t)
        yield (hora.strftime("%Y-%m-%d %H:%M:%S ") if nueva else " " * 20 + "| ") + t


def consola(ent, horas, tapar):
    """Lo que Python escribió en la consola y no está en el registro (caídas sin atender)."""
    crudo = correr("docker", "logs", "--timestamps", "--since", "%dh" % horas, ent["c"], junto=True)
    sal = []
    for ln in crudo.splitlines():
        hora, _, t = ln.partition(" ")
        if not t.startswith("["):
            sal.append(hora[:19] + " " + tapar.registro(t))
    return sal


def cola(ruta, n, tapar):
    try:
        with open(ruta, encoding="utf-8", errors="replace") as f:
            return [tapar.general(x.rstrip("\n")) for x in collections.deque(f, n)]
    except OSError:
        return ["(no está)"]


def errores(ls):
    """Las líneas de error agrupadas por forma, con cuántas veces y la última hora."""
    cuenta, ultima = collections.Counter(), {}
    for ln in ls:
        if R_ERROR.search(ln):
            forma = re.sub(r"\d+", "N", ln[20:]).strip()
            cuenta[forma] += 1
            ultima[forma] = ln
    return ["%5d x  %s" % (n, ultima[f]) for f, n in cuenta.most_common(200)]


def estado(nombre, tapar):
    e = ENTORNOS[nombre]
    dir_ = "%s/xyx_%s" % (BASE, nombre)
    repo = dir_ + "/EnenosX"
    try:
        i = json.loads(correr("docker", "inspect", e["c"]))[0]
    except Exception:                                                     # noqa: BLE001
        i = {}
    st = i.get("State", {})
    imagen = i.get("Config", {}).get("Image", "?")
    corre = imagen.rsplit("-", 1)[-1]
    rama = correr("git", "-C", repo, "rev-parse", "--short=8", "origin/" + e["rama"])
    s = ["Eñeñosbit 2027 · server de %s · %s UTC (todas las horas son UTC)" % (
        nombre.upper(), datetime.datetime.now(UTC).strftime("%Y-%m-%d %H:%M:%S")), "",
        "corre:       %s" % imagen,
        "rama %-7s %s%s" % (e["rama"] + ":", rama, "  (es lo que corre)" if rama == corre else "  ⚠ NO es lo que corre: ver actualizar.log"),
        "commit:      %s" % tapar.general(correr("git", "-C", repo, "log", "-1", "--format=%h · %cI · %s", corre)),
        "estado:      %s · salud %s · arrancó %s · reinicios solos %s · sin memoria %s" % (
            st.get("Status"), st.get("Health", {}).get("Status"), str(st.get("StartedAt"))[:19], i.get("RestartCount"), st.get("OOMKilled")),
        "consumo:     %s" % correr("docker", "stats", "--no-stream", "--format", "CPU {{.CPUPerc}} · memoria {{.MemUsage}}", e["c"]),
        "disco:       %s" % correr("df", "-h", "--output=avail,pcent", "/").splitlines()[-1].strip().replace("  ", " · usado "),
        "config:      %s" % " · ".join(v for v in i.get("Config", {}).get("Env", []) if v.split("=")[0] in VARIABLES)]
    for marca, dice in (("pausado", "⏸ las actualizaciones están EN PAUSA"), ("fallido", "⛔ este commit falló y no se reintenta"),
                        ("candado", "🔒 frenado: main tiene un commit que no es un merge de Eñeños")):
        if os.path.exists("%s/%s" % (dir_, marca)):
            s.append("%s: %s" % (dice, " ".join(cola("%s/%s" % (dir_, marca), 1, tapar))))
    return s


def paquete(nombre, horas):
    tapar, ent = Tapar(nombre == "prod"), ENTORNOS[nombre]
    desde = datetime.datetime.now(UTC) - datetime.timedelta(hours=horas)
    reg = list(lineas(ent, nombre == "prod", desde, tapar))
    con = consola(ent, horas, tapar)
    dir_ = "%s/xyx_%s" % (BASE, nombre)
    armado = []
    for n in sorted(x for x in os.listdir(dir_) if re.fullmatch(r"build-[0-9a-f]+\.log", x))[-5:]:
        armado += ["== %s" % n] + cola("%s/%s" % (dir_, n), 400, tapar)
    commits = correr("git", "-C", dir_ + "/EnenosX", "log", "-30", "--format=%h · %cI · %s", "origin/" + ent["rama"])
    archivos = {
        "LEEME.txt": estado(nombre, tapar) + ["", "Este paquete trae las últimas %d horas:" % horas,
            "  errores.txt     los errores agrupados: cuántas veces y la última. EMPEZAR POR ACÁ",
            "  server.log      el registro del juego, con la hora ya puesta. `uN` = usn del jugador",
            "  consola.log     lo que salió por consola fuera del registro (caídas sin atender)",
            "  actualizar.log  cada vez que el server cambió de versión, o por qué no pudo",
            "  armado.log      los últimos armados de la imagen",
            "  commits.txt     los últimos 30 commits de la rama", "",
            "`<tapado>`, `<texto>` = se quitó a propósito (chat, claves, datos personales). De las IP van sólo los dos últimos números: `x.x.112.113`."],
        "errores.txt": errores(reg + con) or ["(ninguno)"],
        "server.log": reg or ["(nada en estas horas)"],
        "consola.log": con or ["(nada)"],
        "actualizar.log": cola(dir_ + "/actualizar.log", 400, tapar),
        "armado.log": armado or ["(nada)"],
        "commits.txt": tapar.general(commits).splitlines(),
    }
    b = io.BytesIO()
    with tarfile.open(fileobj=b, mode="w:gz") as t:
        for n, ls in archivos.items():
            d = ("\n".join(ls) + "\n").encode("utf-8")
            ti = tarfile.TarInfo("enenosbit-%s/%s" % (nombre, n))
            ti.size, ti.mtime, ti.mode = len(d), int(datetime.datetime.now().timestamp()), 0o644
            t.addfile(ti, io.BytesIO(d))
    sys.stdout.buffer.write(b.getvalue())


AYUDA = """Diagnóstico del Eñeñosbit 2027 (sólo lectura). Órdenes:
  estado  prueba|prod
  ultimas prueba|prod [líneas 1..5000, sin nada 200]
  paquete prueba|prod [horas 1..168, sin nada 24]   > archivo.tgz
"""


def main(a):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    orden, nombre = (a + ["", ""])[:2]
    if orden not in ("estado", "ultimas", "paquete") or nombre not in ENTORNOS or len(a) > 3:
        sys.stderr.write(AYUDA)
        return 2
    num = int(a[2]) if len(a) == 3 and re.fullmatch(r"[0-9]{1,4}", a[2]) else 0
    cerrojo = open("/run/diag_xyx.lock", "w")
    try:
        fcntl.flock(cerrojo, fcntl.LOCK_EX | fcntl.LOCK_NB)                # uno a la vez: el VPS es chico y hay gente jugando
    except OSError:
        sys.stderr.write("Ya hay un pedido en curso: probar en unos segundos.\n")
        return 3
    os.nice(15)
    if orden == "paquete":
        paquete(nombre, min(num or 24, 168))
        return 0
    tapar = Tapar(nombre == "prod")
    ahora = datetime.datetime.now(UTC)
    if orden == "estado":
        print("\n".join(estado(nombre, tapar)))
        er = errores(list(lineas(ENTORNOS[nombre], nombre == "prod", ahora - datetime.timedelta(hours=24), tapar)) + consola(ENTORNOS[nombre], 24, tapar))
        print("\nerrores de las últimas 24 h (agrupados):\n" + ("\n".join(er[:40]) or "  ninguno"))
        print("\núltimas actualizaciones:\n" + "\n".join(cola("%s/xyx_%s/actualizar.log" % (BASE, nombre), 6, tapar)))
    else:
        ls = lineas(ENTORNOS[nombre], nombre == "prod", ahora - datetime.timedelta(hours=168), tapar)
        print("\n".join(collections.deque(ls, min(num or 200, 5000))))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except BrokenPipeError:
        os._exit(0)
