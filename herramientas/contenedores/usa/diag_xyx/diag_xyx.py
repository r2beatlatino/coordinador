#!/usr/bin/python3 -I
# -*- coding: utf-8 -*-
"""diag_xyx.py: lo que puede ver del Eñeñosbit 2027 quien investiga una falla, sin entrar al VPS.

    (nada) o guia                     la guía (GUIA.md): es el saludo al entrar
    estado   prueba|prod              cómo está: versión, salud, reinicios, memoria, errores de 24 h (texto)
    jugadores prueba|prod             quién entró en 7 días, y quién comparte IP con quién (texto)
    ultimas  prueba|prod [líneas]     lo último del registro (texto; 1..5000, sin nada 200)
    paquete  prueba|prod [horas]      un .tgz por la salida (1..168, sin nada 24)

SÓLO LEE. No reinicia ni cambia nada, y no toca claves, el .env ni ningún otro juego. De las cuentas lee una sola cosa:
qué apodo tiene cada usn. Lo corre root por
sudo desde diag_xyx_entrada.sh, que es lo ÚNICO que puede ejecutar la llave de SSH (ver instalar.sh).

Qué se tapa: el chat, las claves de sala, los avisos del panel, los correos electrónicos, la primera mitad de
cada IP, los textos largos con forma de ficha, y el contenido de los paquetes que llevan texto. En prod, además, todo
paquete que no esté en PIDE_NUMERICO. Los apodos y los usn se ven (`u2000019(Apodo)`): hacen falta para seguir un caso.

Las IP (así las pidió Eñeños, 25-dic): `x.x.112.113~k7f2q`. Los dos últimos números y una marca de la IP ENTERA: misma
marca = misma IP, otra marca = otra IP. La marca lleva una clave que sólo lee root (clave_ip): sin ella, probando las
65.536 mitades que faltan, se sacaría la IP.

⚠ La carpeta de registros la escribe el CONTENEDOR (código del repo): se abre sin seguir enlaces, para que un enlace
puesto ahí no haga leer a root otro archivo del VPS.
"""
import base64, collections, datetime, fcntl, hashlib, hmac, io, json, os, re, sqlite3, stat, subprocess, sys, tarfile

os.environ["PATH"] = "/usr/sbin:/usr/bin:/sbin:/bin"
UTC = datetime.timezone.utc
BASE = "/opt/enenos"
VOL = "/var/lib/docker/volumes/%s/_data"
ENTORNOS = {
    "prueba": dict(c="enenos-r2beat-xyx-prueba-1", vol="enenos_xyx_prueba_datos", rama="develop", puerto=38405),
    "prod": dict(c="enenos-r2beat-xyx-1", vol="enenos_xyx_datos", rama="main", puerto=28005),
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
R_USN = re.compile(r"\b(u|usn ?=? ?)(\d{6,9})\b(?!\()")
R_ENTRA = re.compile(r"entra al juego el usn (\d+)")
LOCAL = "desde ('127.0.0.1'"


def correr(*a, junto=False):
    try:
        return subprocess.run(a, stdout=subprocess.PIPE, stderr=subprocess.STDOUT if junto else subprocess.DEVNULL,
                              timeout=60).stdout.decode("utf-8", "replace").strip()
    except Exception as e:                                                # noqa: BLE001
        return "(no se pudo: %s)" % type(e).__name__


def clave_ip():
    try:
        with open(os.path.join(os.path.dirname(os.path.realpath(__file__)), "clave_ip"), "rb") as f:
            k = f.read().strip()
        if len(k) >= 32:
            return k
    except OSError:
        pass
    return os.urandom(32)                                                 # sin el archivo: marcas que valen sólo para este pedido


CLAVE_IP = clave_ip()


def abrir_en_volumen(ent, carpeta):
    """La carpeta del volumen, sin seguir enlaces (la escribe el contenedor)."""
    raiz = os.open(VOL % ent["vol"], os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        return os.open(carpeta, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=raiz)
    finally:
        os.close(raiz)


def apodos(ent):
    """{usn: apodo}. Es lo ÚNICO que se toma del archivo de cuentas."""
    try:
        d = abrir_en_volumen(ent, "cuentas")
        try:
            # ★ 26-dic: con cuenta.db (SQLite), manda la base. `immutable`: root no crea ni toca los archivos -wal/-shm del
            #   contenedor (un personaje de hace segundos puede faltar). Se abre por el descriptor: sin seguir enlaces.
            try:
                fd = os.open("cuenta.db", os.O_RDONLY | os.O_NOFOLLOW, dir_fd=d)
            except FileNotFoundError:
                with os.fdopen(os.open("cuenta.json", os.O_RDONLY | os.O_NOFOLLOW, dir_fd=d), encoding="utf-8") as f:
                    cs = json.load(f).get("cuentas") or {}
            else:
                try:
                    q = sqlite3.connect("file:/proc/self/fd/%d?mode=ro&immutable=1" % fd, uri=True)
                    cs = {k: json.loads(x) for k, x in q.execute("SELECT clave, texto FROM cuentas")}
                    q.close()
                finally:
                    os.close(fd)
        finally:
            os.close(d)
        out = {}
        for c in (cs.values() if isinstance(cs, dict) else []):
            n = str((c.get("personaje") or {}).get("nick") or c["cuenta"].get("nick") or "")
            n = "".join(x for x in n if x.isprintable() and x not in "()|")[:20].strip()
            if n:
                out[int(c["cuenta"]["usn"])] = n
        return out
    except Exception:                                                     # noqa: BLE001 — sin apodos, el resto igual sirve
        return {}


class Tapar:
    """Limpia una línea. `prod` = más estricto."""

    def __init__(self, prod, nicks=None):
        self.prod, self.nicks = prod, nicks or {}

    def nick(self, usn):
        return self.nicks.get(int(usn), "sin apodo")

    def _usn(self, m):
        n = self.nicks.get(int(m.group(2)))
        return m.group(0) + ("(%s)" % n if n else "")

    def _ip(self, m):
        return self.ip(m.group(0))

    @staticmethod
    def ip(ip):
        if ip in ("0.0.0.0", "127.0.0.1"):
            return ip
        marca = base64.b32encode(hmac.new(CLAVE_IP, ip.lower().encode(), hashlib.sha256).digest())[:5].decode().lower()
        if ":" in ip:
            return "x:x:" + ":".join(ip.split(":")[-2:]) + "~" + marca
        return "x.x." + ".".join(ip.split(".")[2:]) + "~" + marca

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
        return R_USN.sub(self._usn, self._registro(t[:4000]))

    def _registro(self, t):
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
    d = abrir_en_volumen(ent, "registros")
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


class Entradas:
    """De qué IP entró cada usn. El registro no numera las conexiones: se toma la que se abrió en el puerto del juego en
    los 15 s de antes, y SÓLO si no hay dudas (si había dos de IP distintas a la vez, no se dice ninguna)."""

    def __init__(self, ent):
        self.r = re.compile(r"CONEXION al %d desde \('([^']+)'" % ent["puerto"])
        self.pend = []

    def ver(self, hora, t):
        """-> (usn, ip | None) si la línea es una entrada al juego; si no, None."""
        m = self.r.match(t)
        if m:
            self.pend.append((hora, m.group(1)))
            return None
        m = R_ENTRA.search(t)
        if not m:
            return None
        self.pend = [p for p in self.pend if (hora - p[0]).total_seconds() < 15]
        ips = {p[1] for p in self.pend}
        if len(ips) == 1:
            self.pend.pop(0)
        return int(m.group(1)), (ips.pop() if len(ips) == 1 else None)


def jugadores(ent, tapar):
    """Quién entró en los últimos 7 días: apodo, usn, IP y con quién la comparte."""
    e, quien, de_ip = Entradas(ent), {}, collections.defaultdict(set)
    for hora, t, nueva in registros(ent, datetime.datetime.now(UTC) - datetime.timedelta(days=7)):
        r = e.ver(hora, t) if nueva else None
        if r:
            q = quien.setdefault(r[0], {"n": 0, "ips": {}})
            q["n"], q["u"] = q["n"] + 1, hora
            if r[1]:
                q["ips"][r[1]] = hora
                de_ip[r[1]].add(r[0])
    s = ["Jugadores que entraron en los últimos 7 días (hora UTC, el más reciente primero).",
         "IP: los dos últimos números y una marca. Misma marca = MISMA IP; otra marca = IP DIFERENTE, aunque los números coincidan.",
         "Misma IP no prueba que sea la misma persona: puede ser una casa, un cíber o dos personajes de alguien.", "",
         "%-20s %-9s %8s  %-19s  %-34s %s" % ("NICK", "USN", "ENTRADAS", "ÚLTIMA", "IP", "COMPARACIÓN")]
    for usn, q in sorted(quien.items(), key=lambda x: x[1]["u"], reverse=True):
        otros = sorted({o for i in q["ips"] for o in de_ip[i]} - {usn})
        ips = [tapar.ip(i) for i, _ in sorted(q["ips"].items(), key=lambda x: x[1], reverse=True)]
        dice = ("MISMA IP que " + ", ".join("%s (%d)" % (tapar.nick(o), o) for o in otros)) if otros else "diferente" if ips else "no se sabe"
        s.append("%-20s %-9d %8d  %-19s  %-34s %s" % (tapar.nick(usn), usn, q["n"], q["u"].strftime("%Y-%m-%d %H:%M:%S"),
                                                     " ".join(ips[:3]) + (" y %d más" % (len(ips) - 3) if len(ips) > 3 else "") or "?", dice))
    return s if quien else s + ["(nadie)"]


def lineas(ent, prod, desde, tapar):
    e = Entradas(ent)
    for hora, t, nueva in registros(ent, desde):
        r = e.ver(hora, t) if nueva else None
        t = tapar.registro(t) + (" desde %s" % tapar.ip(r[1]) if r and r[1] else "")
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
    ent = ENTORNOS[nombre]
    tapar = Tapar(nombre == "prod", apodos(ent))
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
            "  jugadores.txt   quién entró en los últimos 7 días, y quién comparte IP con quién",
            "  server.log      el registro del juego, con la hora ya puesta. `u2000019(Apodo)` = el jugador",
            "  consola.log     lo que salió por consola fuera del registro (caídas sin atender)",
            "  actualizar.log  cada vez que el server cambió de versión, o por qué no pudo",
            "  armado.log      los últimos armados de la imagen",
            "  commits.txt     los últimos 30 commits de la rama", "",
            "`<tapado>`, `<texto>` = se quitó a propósito (chat, claves, datos personales). IP: `x.x.112.113~k7f2q`, misma marca = misma IP."],
        "errores.txt": errores(reg + con) or ["(ninguno)"],
        "jugadores.txt": jugadores(ent, tapar),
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
  guia                                       la guía completa (también si se entra sin pedir nada)
  estado    prueba|prod
  jugadores prueba|prod
  ultimas prueba|prod [líneas 1..5000, sin nada 200]
  paquete prueba|prod [horas 1..168, sin nada 24]   > archivo.tgz
"""


def guia():
    try:
        with open(os.path.join(os.path.dirname(os.path.realpath(__file__)), "GUIA.md"), encoding="utf-8") as f:
            return f.read()
    except OSError:
        return AYUDA


def main(a):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if a in ([], ["guia"]):
        print(guia())
        return 0
    orden, nombre = (a + ["", ""])[:2]
    if orden not in ("estado", "jugadores", "ultimas", "paquete") or nombre not in ENTORNOS or len(a) > 3:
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
    tapar = Tapar(nombre == "prod", apodos(ENTORNOS[nombre]))
    if orden == "jugadores":
        print("\n".join(jugadores(ENTORNOS[nombre], tapar)))
        return 0
    ahora = datetime.datetime.now(UTC)
    if orden == "estado":
        print("\n".join(estado(nombre, tapar)))
        print("\n★ Guía al día: orden `guia`. Órdenes: estado · jugadores (nick y quién comparte IP) · ultimas · paquete")
        er = errores(list(lineas(ENTORNOS[nombre], nombre == "prod", ahora - datetime.timedelta(hours=24), tapar)) + consola(ENTORNOS[nombre], 24, tapar))
        print("\nerrores de las últimas 24 h (agrupados):\n" + ("\n".join(er[:40]) or "  ninguno"))
        print("\núltimas actualizaciones:\n" + "\n".join(cola("%s/xyx_%s/actualizar.log" % (BASE, nombre), 6, tapar)))
    else:
        ls = lineas(ENTORNOS[nombre], nombre == "prod", ahora - datetime.timedelta(hours=168), tapar)
        print("\n".join(collections.deque(ls, min(num or 200, 5000))))
    return 0


if __name__ == "__main__":
    try:
        rc = main(sys.argv[1:])
        sys.stdout.flush()
    except BrokenPipeError:                                               # quien leía cortó antes: no es un error
        os._exit(0)
    sys.exit(rc)
