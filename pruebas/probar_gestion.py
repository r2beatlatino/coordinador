# -*- coding: utf-8 -*-
"""probar_gestion — la FASE C del panel del Coordinador (servidor/gestion.py), 20-nov-2026: la gestión de cada juego,
con permisos asignables por acción y CUPOS por moderador y juego (Eñeños: «con cupo y permisos asignables para X
acción también»). El panel del juego es uno DE MENTIRA (habla como `/api/interno/panel/…` de R2Beat y devuelve IPs y
logins a propósito); el Coordinador y el portero son los de verdad.

Cada regla con su control al revés (⟲):
  1 · sólo ADMIN en R2_VEN_IPS ve las IP (el resto de los ADMIN ve el login, sin IP); ⟲ lista vacía/ausente: nadie;
      ⟲ moderador listado tampoco (y nunca un login)
  2 · BASE del moderador: mirar, avisar, echar ⟲ dar Rcoin sin permiso: 403 y no viaja nada
  3 · ⟲ lista cerrada: respaldo, ip/…, ban… dan 404 aunque sea ADMIN
  4 · repartir permisos: sólo ADMIN ⟲ un juego no asignado: 409 ⟲ una acción inventada: 400
  5 · el CUPO: se gasta al sumar ⟲ pasarse: 403 y no viaja ⟲ restar no gasta ⟲ «poner» no (es de ADMIN)
      ⟲ si el juego dice que no, se devuelve ⟲ dos a la vez no pasan el cupo
  6 · ⟲ el moderador de otro juego: 404 · ⟲ el de formato viejo: 403
  7 · cada acción queda en la auditoría del Coordinador
  8 · ★ el CONTRATO común (GunBound/EDA, «contrato1:»): sus rutas, y la moneda con cupo POR MONEDA
      ⟲ las rutas del panel viejo de R2Beat no pasan ⟲ «rcoin» no se le asigna a un juego del contrato
      ⟲ una moneda sin cupo asignado: 403 ⟲ pasarse del cupo de oro: 403 y no viaja ⟲ el cash no gasta el del oro
 11 · ★ 11-dic LOVE RITMO (contrato1): salas, catálogo, nivel, apodo, cuerpo, bots, ropa (dar, quitar, poner) y borrar
      (que en el juego ARCHIVA), los ARCHIVADOS y restaurar
      ⟲ sin el permiso: 403 y no viaja ⟲ «borrar» es SÓLO ADMIN (no se asigna) ⟲ cuerpos rearmados; uno malo: 400
      ⟲ el nivel no gasta el cupo de EXP ⟲ PROD y PRUEBA comparten los permisos ⟲ fuera de la lista: 404
 12 · ★ 11-dic los permisos de GM DENTRO del juego (`GET /cuentas/interno/permisos/<uid>?juego=`): ADMIN, moderador
      con y sin «bots», cuenta común ⟲ sin ficha / otra ficha: 404 ⟲ otro juego: [] ⟲ juego inexistente: 404
"""
import contextlib
import io
import copy
import json
import time
import urllib.parse
import os
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, RAIZ)
fallos = []


def ok(cond, que):
    print(("  ✔ " if cond else "  ✘ ") + que)
    if not cond:
        fallos.append(que)


FICHA = "ficha-de-prueba"
JUGADOR = {"eid": None}             # ★ 29-nov: el Eñeños ID del jugador sancionado (lo usa el juego falso)
VISTO = []
LOCK = threading.Lock()
PRIVADOS = {"ip": "192.0.2.5", "ips": [{"ip": "192.0.2.5", "pais": "PE"}], "login": "cuenta5",
            "username": "cuenta5", "geoip": {"pais": "PE"}, "misma_ip": [{"uid": 7, "nick": "Jugador7"}],
            "comparte_ip": 2, "misma_ip_total": 2, "comparten_ip": 2}


# ★ 27-nov · el catálogo del juego falso: una PRENDA (7 / 30 días o permanente), una CAMPANA (se gasta) y un ítem sin plazos
CATALOGO = [{"id": 30220852, "nombre": "Pelo Amor Milenario (M)", "familia": "wardrobe_hair", "cargas": False,
             "duraciones": ["P7", "P30", "PI"]},
            {"id": 1000200, "nombre": "Campana", "familia": "etc", "cargas": True, "duraciones": []},
            {"id": 777, "nombre": "Un pack", "familia": "etc", "cargas": False, "duraciones": []},
            {"id": 1000961, "nombre": "Pose de Pareja", "familia": "dance_emote", "cargas": False, "duraciones": ["P7", "P30"]},
            # ★ 27-nov · collab: una tarjeta (7/30 días), un anillo de uso único (PN), y una tarjeta que NO es collab
            {"id": 1000995, "nombre": "Slot para Game id Sakura Galaxia", "familia": "namecard", "cargas": False,
             "duraciones": ["P7", "P30"]},
            {"id": 30868, "nombre": "Anillo Crucero del Cielo", "familia": "ring_couple", "cargas": False, "duraciones": ["PN"]},
            {"id": 1000123, "nombre": "Tarjeta de fábrica", "familia": "namecard", "cargas": False, "duraciones": ["P30"]},
            {"id": 1000265, "nombre": "Ceremonia Justa", "familia": "dance_emote", "cargas": False, "duraciones": ["P1"]}]


# ★ 27-nov · los cupones del juego falso: de modr2 (por canjear, usado, apagado, vencido) y uno de la jefa
CUPONES_JUEGO = [
    {"codigo": "MIOABCDEF12", "creador": "coordinador:modr2", "usos": 1, "usados": 0, "activo": True, "vence": None, "nota": "mío"},
    {"codigo": "AJENO9876543", "creador": "coordinador:jefa", "usos": 1, "usados": 0, "activo": True, "vence": None, "nota": "de ella"},
    {"codigo": "USADOXYZ0001", "creador": "coordinador:modr2", "usos": 1, "usados": 1, "activo": True, "vence": None, "nota": ""},
    {"codigo": "APAGADO00001", "creador": "coordinador:modr2", "usos": 2, "usados": 0, "activo": False, "vence": None, "nota": ""},
    {"codigo": "VIEJO0000001", "creador": "coordinador:modr2", "usos": 1, "usados": 0, "activo": False, "vence": 1.0, "nota": ""}]


LOGO = b"RIFF\x1a\x00\x00\x00WEBPVP8L" + b"\x00" * 14      # ★ 11-dic: «la imagen de un círculo»


def respuesta():
    return {"filas": [{"uid": 5, "nick": "Jugador5", "pais": "PE", **PRIVADOS,
                       "datos": dict(PRIVADOS), "sesiones": [dict(PRIVADOS, inicio=1)]}], "total": 1,
            "campos": [{"nombre": "IP", "valor": PRIVADOS["ip"]}, {"nombre": "Login", "valor": "cuenta5"},
                       {"nombre": "Comparten su IP", "valor": 2}, {"nombre": "País", "valor": "PE"}],
            "detalle": [{"nombre": "IPs", "valor": [PRIVADOS["ip"]]}]}


class Juego(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _mandar(self, cod, d):
        b = json.dumps(d).encode()
        self.send_response(cod)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def _anotar(self, cuerpo=None):
        with LOCK:
            VISTO.append({"ruta": self.path, "quien": self.headers.get("X-Coordinador-Quien"),
                          "admin": self.headers.get("X-Coordinador-Admin"), "cuerpo": cuerpo})

    def do_GET(self):
        if self.path.split("?")[0] in ("/api/circulo/12/logo", "/api/circulo/13/logo"):   # ★ 11-dic: la imagen (pública)
            with LOCK:
                VISTO.append({"ruta": self.path, "ficha": self.headers.get("X-Ficha-Interna"), "cuerpo": None})
            b = LOGO if "/12/" in self.path else b"<html>no</html>"
            self.send_response(200)
            self.send_header("Content-Type", "image/webp" if "/12/" in self.path else "text/html")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)
            return
        if self.headers.get("X-Ficha-Interna") != FICHA:
            return self._mandar(404, {"error": "no existe"})
        self._anotar()
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query).get("q", [""])[0]
        if self.path.split("?")[0].endswith("/catalogo") and q.isdigit():   # ★ 27-nov: lo que mira `_cupon_de_ropa`
            return self._mandar(200, {"filas": [f for f in CATALOGO if str(f["id"]) == q]})
        if self.path.split("?")[0].endswith("/cupones"):                    # ★ 27-nov: la lista de cupones
            return self._mandar(200, dict(respuesta(), cupones=copy.deepcopy(CUPONES_JUEGO)))
        if self.path.split("?")[0].endswith("/seguridad/jugadores"):          # ★ 29-nov: con pases (faltas en Eñeños)
            return self._mandar(200, {**respuesta(), "faltas_en": "coordinador", "baneo_en": 9, "jugadores": [
                {"login": "cuenta5", "eid": JUGADOR["eid"], "faltas": 0, "evento": "ab" * 16, "que": "Usó ToolBit"},
                {"login": "cuenta6", "faltas": 7, "evento": "cd" * 16, "que": "Combo imposible"}]})
        if self.path.split("?")[0].endswith("/cupones/canjes"):
            return self._mandar(200, dict(respuesta(), canjes=[{"uid": 5, "apodo": "Jugador5", "cuando": 1}]))
        if "/interno/panel/ficha/" in self.path:                            # ★ 11-dic: la ficha del contrato (con su apodo)
            return self._mandar(200, dict(respuesta(), nick="Jugador5"))
        if self.path.split("?")[0].rsplit("/", 2)[-2:][0] == "usuario":     # ★ 06-dic: la ficha (como la del juego: `nick` arriba)
            return self._mandar(200, dict(respuesta(), nick="Jugador5"))
        return self._mandar(200, respuesta())

    def do_POST(self):
        if self.headers.get("X-Ficha-Interna") != FICHA or self.headers.get("X-R2") != "1":
            return self._mandar(404, {"error": "no existe"})
        d = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
        self._anotar(d)
        if d.get("valor") == 333 or d.get("cantidad") == 222:
            return self._mandar(400, dict(respuesta(), error="ese uid no tiene personaje"))
        if "/seguridad/deshacer/" in self.path:                              # ★ 29-nov: la falta la saca el Coordinador
            return self._mandar(200, {**respuesta(), "ok": True, "mensaje": "Deshecho: Sancionó a Jugador5: 3.ª falta (baneada)",
                                      "cuentas_deshacer": {"enenos_id": JUGADOR["eid"], "desbanear": True}})
        if self.path.split("?")[0].endswith("/gmnpc") and d.get("npc"):      # ★ 27-nov: la GM NPC recién creada
            return self._mandar(200, dict(respuesta(), ok=True, usuario="gmnpc_ab12cd34", clave="Cl4ve-de-1-uso", nick="GM-King"))
        return self._mandar(200, dict(respuesta(), ok=True, antes="luna", despues=d.get("licencia", "luna")))


juego_srv = ThreadingHTTPServer(("127.0.0.1", 0), Juego)
threading.Thread(target=juego_srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{juego_srv.server_address[1]}/api/interno/panel"

tmp = tempfile.mkdtemp(prefix="gestion_")
os.makedirs(os.path.join(tmp, "config"))
os.environ.update({
    "R2_CUENTAS_DUENA": "1",
    "R2_CUENTAS_BASE": os.path.join(tmp, "cuentas.db"),
    "R2_PORTERO_BASE": os.path.join(tmp, "portero.db"),
    "R2_PORTERO_CLAVE": os.path.join(tmp, "clave.json"),
    "R2_BASE": os.path.join(tmp, "no_existe_datos.db"),
    "R2_ADMIN_ARCHIVO": os.path.join(tmp, "config", "admin.txt"),
    "R2_MODERADOR_ARCHIVO": os.path.join(tmp, "config", "moderadores.txt"),
    "R2_PORTERO_PUERTO": "0",
    "R2_CUENTAS_UID_DESDE": "10000000",
    "R2_CUENTAS_FICHA_INTERNA": FICHA,
    "R2_PANEL_GESTION": f"r2beat2013={URL}",
    "R2_VEN_IPS": "",
})
for k in ("R2_PANEL_SALUD", "R2_PRESENCIA", "R2_DISCORD_EVENTOS_WEBHOOK", "R2_JUEGOS_CATALOGO", "R2_UID_NUEVAS_DESDE"):
    os.environ.pop(k, None)

from servidor import portero as P          # noqa: E402
from servidor import coordinador as CO     # noqa: E402
from servidor import gestion as GE         # noqa: E402

with contextlib.redirect_stdout(io.StringIO()):
    UID = {}
    for i, u in enumerate(["jefa", "modr2", "modgb", "modviejo", "modlr", "modlr2", "comun"]):
        UID[u] = P.registrar(u, clave_txt=f"clave-{u}", ip=f"10.3.0.{i}")[1]["uid"]
open(os.environ["R2_ADMIN_ARCHIVO"], "w", encoding="utf-8").write(f"{UID['jefa']}\n")
open(os.environ["R2_MODERADOR_ARCHIVO"], "w", encoding="utf-8").write(
    f"{UID['modr2']} r2beat2013\n{UID['modgb']} gunbound\n{UID['modviejo']}\n{UID['modlr']} loveritmo\n{UID['modlr2']} loveritmo\n")
JEFA, MR2, MGB, VIEJO = (UID[k] for k in ("jefa", "modr2", "modgb", "modviejo"))
MLR, MLR2, COMUN = UID["modlr"], UID["modlr2"], UID["comun"]       # ★ 11-dic: Love Ritmo (y una cuenta común)


def callado(f, *a, **k):
    with contextlib.redirect_stdout(io.StringIO()):
        return f(*a, **k)


def pedir(viewer, metodo, ruta, cuerpo=None, entorno="live", juego="r2beat2013", query=None):
    return callado(GE.pedir, CO, P, viewer, juego, entorno, metodo, ruta,
                   query=query if query is not None else ({"q": "x"} if metodo == "GET" else None), cuerpo=cuerpo)


def dado(uid, k="rcoin"):
    r = P._propia().execute(f"SELECT dado_{k} FROM permisos_juego WHERE uid = ? AND juego = 'r2beat2013'", (uid,)).fetchone()
    return r[0] if r else None


print("1 · IPs sólo para ADMIN de la lista; al moderador no le llega nada privado")
cod, d = pedir(JEFA, "GET", "conectados")
ok(cod == 200 and "ip" not in d["filas"][0] and VISTO[-1]["admin"] == "1" and VISTO[-1]["quien"] == "coordinador:jefa",
   f"lista vacía: la ADMIN sin IP, firmada «coordinador:jefa» ({cod})")
ok(d["filas"][0].get("login") == "cuenta5" and "comparten_ip" not in d["filas"][0] and "misma_ip_total" not in d["filas"][0],
   "⟲ la ADMIN sin IP sigue viendo el login (sólo se ocultan las IP y lo que sale de ellas)")
os.environ["R2_VEN_IPS"] = str(JEFA)
cod, d = pedir(JEFA, "GET", "conectados")
ok(cod == 200 and all(d["filas"][0].get(k) == v for k, v in PRIVADOS.items()), "⟲ ADMIN listado sí recibe los privados")
os.environ["R2_VEN_IPS"] = str(MR2)
cod, d = pedir(MR2, "GET", "conectados")
txt = json.dumps(d)
ok(cod == 200 and d["filas"][0]["nick"] == "Jugador5" and d["filas"][0]["pais"] == "PE", f"el moderador de R2Beat mira ({cod})")
ok("192.0.2.5" not in txt and "cuenta5" not in txt and "misma_ip" not in txt and VISTO[-1]["admin"] == "0",
   "⟲ aunque esté en la lista no le llega ni una IP ni un login (tampoco anidados)")

print("1b · licencia: ruta, asignación y auditoría")
cod, d = pedir(JEFA, "POST", "usuario/5/licencia", {"licencia": "sol"})
ok(cod == 200 and d.get("antes") == "luna" and d.get("despues") == "sol"
   and [v for v in VISTO if v["cuerpo"] is not None][-1]["cuerpo"] == {"licencia": "sol"},   # (★ 06-dic: después va el GET del apodo, para la auditoría)
   "ADMIN cambia Luna a Sol con el contrato del juego")
_aud = P._propia().execute("SELECT accion, detalle FROM auditoria ORDER BY id DESC LIMIT 1").fetchone()
ok(_aud and _aud["accion"] == "gestión · licencia" and _aud["detalle"] == "«Jugador5» #5 · licencia → Sol",
   "★ 06-dic: la auditoría dice a quién (apodo y número) y la licencia nueva, no la ruta")
n = len(VISTO)
cod, _ = pedir(MR2, "POST", "usuario/5/licencia", {"licencia": "estrella"})
ok(cod == 403 and len(VISTO) == n, "⟲ moderador sin licencia: 403 y no viaja")
cod, d = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MR2, "juego": "r2beat2013", "acciones": ["licencia"]})
ok(cod == 200 and "licencia" in d["asignables_de"]["r2beat2013"]
   and any(x["id"] == "licencia" and x["nombre"] == "Cambiar la licencia" for x in d["asignables"]),
   "licencia asignable con su texto para el panel")
for licencia in ("ninguna", "estrella", "luna", "sol"):
    cod, d = pedir(MR2, "POST", "usuario/5/licencia", {"licencia": licencia})
    ok(cod == 200 and d.get("despues") == licencia, f"moderador con licencia: {licencia} pasa")
ok(P._propia().execute("SELECT COUNT(*) FROM auditoria WHERE accion = 'gestión · licencia'").fetchone()[0] == 5,
   "las cinco licencias cambiadas quedan en gestión · licencia")

# ★ 26-nov · la SEGURIDAD de R2Beat 2013 (lo de Hysteria): «seguridad» se asigna; los interruptores, SÓLO ADMIN
EV = "ab" * 16
n = len(VISTO)
cod, _ = pedir(MR2, "GET", "seguridad")
ok(cod == 403 and len(VISTO) == n, "⟲ seguridad sin el permiso: 403 y no viaja")
cod, d = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MR2, "juego": "r2beat2013", "acciones": ["licencia", "seguridad"]})
ok(cod == 200 and "seguridad" in d["asignables_de"]["r2beat2013"] and "seguridad" not in GE.ASIGNABLES_DE["contrato1"],
   "«seguridad» se asigna en R2Beat (no en GunBound, que no la tiene)")
for metodo, ruta in (("GET", "seguridad"), ("GET", "seguridad/eventos"), ("GET", "usuario/5/maquinas"),
                     ("POST", f"seguridad/evento/{EV}"), ("POST", "usuario/5/maquina/perdonar")):
    cod, _ = pedir(MR2, metodo, ruta, {} if metodo == "POST" else None)
    ok(cod == 200 and any(v["ruta"].split("?")[0].endswith(ruta) for v in VISTO[-3:]), f"moderador con seguridad: {metodo} {ruta} pasa")
n = len(VISTO)
cod, _ = pedir(MR2, "POST", "seguridad/ajustes", {"max_cuentas_maquina": 2})
ok(cod == 403 and len(VISTO) == n, "⟲ los interruptores: un moderador (aun con seguridad) 403 y no viaja")
cod, _ = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MR2, "juego": "r2beat2013", "acciones": ["seguridad/ajustes"]})
ok(cod == 400, f"⟲ «seguridad/ajustes» no se puede asignar: 400 ({cod})")
ok("seguridad/ajustes" in GE.permisos(P, JEFA, "r2beat2013")["acciones"]
   and "seguridad/ajustes" not in GE.permisos(P, MR2, "r2beat2013")["acciones"], "el ADMIN lo tiene; el moderador no")
cod, _ = pedir(JEFA, "POST", "seguridad/ajustes", {"max_cuentas_maquina": 2})
ok(cod == 200 and VISTO[-1]["ruta"].endswith("seguridad/ajustes") and VISTO[-1]["cuerpo"] == {"max_cuentas_maquina": 2},
   "el ADMIN cambia los interruptores (viaja tal cual)")
# ★ 04-dic · «DAR UN ÍTEM» A TODOS (regalo_global del juego): SÓLO ADMIN, no se asigna, y viaja como ADMIN
cod, _ = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MR2, "juego": "r2beat2013", "acciones": ["item/dar", "item/dar_todos"]})
ok(cod == 400, f"⟲ «item/dar_todos» no se puede asignar a un moderador: 400 ({cod})")
cod, _ = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MR2, "juego": "r2beat2013", "acciones": ["item/dar", "seguridad"]})
for metodo in ("GET", "POST"):
    n = len(VISTO)
    cod, _ = pedir(MR2, metodo, "regalo_global", {"item": 210064} if metodo == "POST" else None)
    ok(cod == 403 and len(VISTO) == n, f"⟲ un moderador (aun con «item/dar»): {metodo} regalo_global 403 y no viaja")
cod, _ = pedir(JEFA, "POST", "regalo_global", {"item": 210064, "dias": 0, "activos_dias": 30})
ok(cod == 200 and VISTO[-1]["ruta"].endswith("regalo_global") and VISTO[-1]["cuerpo"]["activos_dias"] == 30,
   "el ADMIN da a todos: viaja tal cual")
cod, _ = pedir(JEFA, "GET", "regalo_global")
ok(cod == 200 and VISTO[-1]["ruta"].split("?")[0].endswith("regalo_global"), "el ADMIN mira el avance (GET)")
# ★ 28-nov · LO PERMITIDO: ver la lista es de «seguridad»; permitir / quitar el permiso, SÓLO ADMIN (vale para todos)
cod, _ = pedir(MR2, "GET", "seguridad/permitidos")
ok(cod == 200 and VISTO[-1]["ruta"].split("?")[0].endswith("seguridad/permitidos"), "moderador con seguridad: ve lo permitido")
for ruta in (f"seguridad/permitir/{EV}", "seguridad/permitido/quitar"):
    n = len(VISTO)
    cod, _ = pedir(MR2, "POST", ruta, {"regla": "dll_desconocida"})
    ok(cod == 403 and len(VISTO) == n, f"⟲ un moderador (aun con seguridad) no puede: POST {ruta} 403 y no viaja")
    cod, _ = pedir(JEFA, "POST", ruta, {"regla": "dll_desconocida", "firma": "2df15a9f0dfa"})
    ok(cod == 200 and VISTO[-1]["ruta"].endswith(ruta), f"el ADMIN sí: POST {ruta}")
cod, _ = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MR2, "juego": "r2beat2013", "acciones": ["seguridad/permitir"]})
ok(cod == 400, f"⟲ «seguridad/permitir» no se puede asignar: 400 ({cod})")
n = len(VISTO)
cod, _ = pedir(JEFA, "POST", "seguridad/evento/NO-ES-UN-ID", {})
ok(cod == 404 and len(VISTO) == n, "⟲ un id de evento con otra forma: 404 y no viaja")

# ★ 29-nov · EL REDISEÑO: castigos y sancionar SÓLO ADMIN; ver jugadores, ignorar y deshacer con «seguridad"
#   (el juego decide quién deshace qué). Con pases, las faltas y el baneo del antitrampa son de Cuenta Eñeños.
print("1b2 · seguridad: castigos, jugadores, sancionar, deshacer")
for ruta, cuerpo in (("seguridad/castigos", {"grupo": "toolbit", "on": False}),
                     (f"seguridad/jugador/{EV}/sancionar", {"accion": "falta"}),
                     ("seguridad/permitido/nota", {"regla": "x", "firma": "y", "nota": "z"})):
    n = len(VISTO)
    cod, _ = pedir(MR2, "POST", ruta, cuerpo)
    ok(cod == 403 and len(VISTO) == n, f"⟲ un moderador (aun con seguridad) no puede: POST {ruta} 403 y no viaja")
    cod, _ = pedir(JEFA, "POST", ruta, cuerpo)
    ok(cod == 200 and VISTO[-1]["ruta"].endswith(ruta) and VISTO[-1]["cuerpo"] == cuerpo, f"el ADMIN sí (tal cual): {ruta}")
for accion in ("seguridad/castigos", "seguridad/sancionar"):
    cod, _ = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MR2, "juego": "r2beat2013", "acciones": [accion]})
    ok(cod == 400, f"⟲ «{accion}» no se puede asignar: 400 ({cod})")
for metodo, ruta in (("GET", "seguridad/historial"), ("POST", f"seguridad/jugador/{EV}/ignorar")):
    cod, _ = pedir(MR2, metodo, ruta, {} if metodo == "POST" else None)
    ok(cod == 200 and any(v["ruta"].split("?")[0].endswith(ruta) for v in VISTO[-3:]), f"moderador con seguridad: {metodo} {ruta} pasa")
n = len(VISTO)
cod, _ = pedir(JEFA, "POST", "seguridad/jugador/NO-ES/ignorar", {})
ok(cod == 404 and len(VISTO) == n, "⟲ ignorar con un id de otra forma: 404 y no viaja")
JUGADOR["eid"] = MGB                                   # una cuenta Eñeños cualquiera, sancionada en R2Beat
with P._escribir:
    _c = P._propia()
    _c.execute("INSERT OR REPLACE INTO antitrampa_faltas (uid, juego, faltas) VALUES (?, 'r2beat2013', 3)", (MGB,))
    _c.execute("INSERT OR REPLACE INTO baneos (uid, juego, desde, quien, motivo, hasta) VALUES "
               "(?, 'r2beat2013', 'x', 'antitrampa', 'Antitrampa: farmeo (3.ª falta)', NULL)", (MGB,))
    _c.commit()
cod, d = pedir(JEFA, "GET", "seguridad/jugadores")
fs = {f["evento"]: f for f in d.get("jugadores", [])}
ok(cod == 200 and fs["ab" * 16]["faltas"] == 3 and d["baneo_en"] == 3,
   f"las faltas y el escalón de baneo salen de Cuenta Eñeños ({fs['ab' * 16]['faltas']}, {d.get('baneo_en')})")
ok(fs["cd" * 16]["faltas"] == 7, "⟲ una fila sin Eñeños ID se queda con lo que dijo el juego")
cod, d = pedir(MR2, "GET", "seguridad/jugadores")
ok(cod == 200 and all("login" not in f for f in d["jugadores"]), "al moderador se le saca el login de cada fila")
cod, d = pedir(JEFA, "POST", "seguridad/deshacer/7", {})
ok(cod == 200 and "cuentas_deshacer" not in d and P.antitrampa_faltas_de(MGB, "r2beat2013") == 2
   and P.baneo_vigente(MGB, "r2beat2013") is None and "le quedan 2" in d["mensaje"],
   f"deshacer una sanción: Cuenta Eñeños le saca la falta y el baneo del antitrampa ({d.get('mensaje')})")
with P._escribir:
    _c = P._propia()
    _c.execute("INSERT OR REPLACE INTO baneos (uid, juego, desde, quien, motivo, hasta) VALUES "
               "(?, 'r2beat2013', 'x', 'jefa', 'baneo a mano', NULL)", (MGB,))
    _c.commit()
cod, d = pedir(JEFA, "POST", "seguridad/deshacer/8", {})
ok(cod == 200 and P.antitrampa_faltas_de(MGB, "r2beat2013") == 1 and P.baneo_vigente(MGB, "r2beat2013") is not None,
   "⟲ un baneo puesto A MANO por un ADMIN no lo levanta el deshacer del antitrampa")
for _ in range(3):
    callado(P.antitrampa_deshacer, MGB, "r2beat2013")
ok(P.antitrampa_faltas_de(MGB, "r2beat2013") == 0, "⟲ las faltas nunca bajan de 0")

# ★ 27-nov · los CUPONES DE ROPA: «cupones» se asigna; el pedido lo REARMA el Coordinador (una prenda, sin Rcoin)
print("1c · cupones de ropa")
GE._COLAB.update(ruta=os.path.join(tmp, "sin_colab.json"), fecha=None)   # ★ 27-nov: acá, SÓLO ropa (lo collab es la 1f)
posts = lambda: [v for v in VISTO if v["cuerpo"] is not None]                      # noqa: E731
n = len(VISTO)
cod, _ = pedir(MR2, "GET", "cupones")
ok(cod == 403 and len(VISTO) == n, "⟲ cupones sin el permiso: 403 y no viaja")
cod, _ = pedir(MR2, "POST", "cupones", {"item": 30220852, "dias": 0, "cantidad": 1, "usos": 1})
ok(cod == 403 and len(VISTO) == n, "⟲ generar sin el permiso: 403 y no viaja")
cod, d = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MR2, "juego": "r2beat2013", "acciones": ["licencia", "seguridad", "cupones"]})
ok(cod == 200 and "cupones" in d["asignables_de"]["r2beat2013"] and "cupones" not in GE.ASIGNABLES_DE["contrato1"],
   "«cupones» se asigna en R2Beat (no en GunBound)")
cod, _ = pedir(MR2, "GET", "cupones")
ok(cod == 200 and any(v["ruta"].split("?")[0].endswith("/cupones") for v in VISTO[n:]), "con el permiso: la lista pasa")
np_ = len(posts())
cod, _ = pedir(MR2, "POST", "cupones", {"item": 30220852, "dias": 0, "cantidad": 3, "usos": 2, "nota": "sorteo",
                                        "rcoin": 50000, "modo": "uno", "codigo": "GRATIS",
                                        "premios": [{"item": 1000200, "dias": 0, "cant": 999}]})
ok(cod == 200 and len(posts()) == np_ + 1 and posts()[-1]["ruta"].endswith("/cupones")
   and posts()[-1]["cuerpo"] == {"modo": "generar", "cantidad": 3, "usos": 2, "rcoin": 0, "nota": "sorteo",
                                 "premios": [{"item": 30220852, "dias": 0, "cant": 1}]},
   "el pedido viaja REARMADO: sin Rcoin, una prenda, modo generar (lo que mande el navegador no pasa)")
# ★ 06-dic (Eñeños: «todo lo que no se gasta»): algo con plazo que NO es ropa ni collab (una pose) ahora SÍ va
cod, _ = pedir(MR2, "POST", "cupones", {"item": 1000961, "dias": 7, "cantidad": 1, "usos": 1})
ok(cod == 200 and posts()[-1]["cuerpo"]["premios"] == [{"item": 1000961, "dias": 7, "cant": 1}],
   "★ 06-dic: una pose (no es ropa ni collab) va por uno de SUS plazos")
for nombre, cuerpo in (("una campana (se gasta por cargas)", {"item": 1000200, "dias": 0, "cantidad": 1, "usos": 1}),
                       ("un ítem sin plazos", {"item": 777, "dias": 0, "cantidad": 1, "usos": 1}),
                       ("la pose por un plazo que no tiene (365)", {"item": 1000961, "dias": 365, "cantidad": 1, "usos": 1}),
                       ("un plazo que la tienda no tiene (365)", {"item": 30220852, "dias": 365, "cantidad": 1, "usos": 1}),
                       ("un ítem que no existe", {"item": 123456, "dias": 0, "cantidad": 1, "usos": 1}),
                       ("0 cupones", {"item": 30220852, "dias": 0, "cantidad": 0, "usos": 1}),
                       (f"{GE.CUPONES_MAX + 1} cupones", {"item": 30220852, "dias": 0, "cantidad": GE.CUPONES_MAX + 1, "usos": 1}),
                       ("0 usos", {"item": 30220852, "dias": 0, "cantidad": 1, "usos": 0}),
                       ("letras en vez de números", {"item": "abc", "dias": 0, "cantidad": 1, "usos": 1})):
    np_ = len(posts())
    cod, d = pedir(MR2, "POST", "cupones", cuerpo)
    ok(cod == 400 and len(posts()) == np_ and d.get("error"), f"⟲ {nombre}: 400 y no se genera ({cod})")
cod, _ = pedir(JEFA, "POST", "cupones", {"item": 30220852, "dias": 7, "cantidad": 1, "usos": 1, "rcoin": 9})
ok(cod == 200 and posts()[-1]["cuerpo"]["rcoin"] == 0 and posts()[-1]["cuerpo"]["premios"][0]["dias"] == 7,
   "un ADMIN también pasa por el rearmado (sin Rcoin; el plazo elegido, 7 días)")

# ★ 27-nov · las cuentas GM NPC: «gm_npc» se asigna; el pedido lo REARMA el Coordinador (sólo el NPC / sólo el usn)
print("1d · cuentas GM NPC")
n = len(VISTO)
cod, _ = pedir(MR2, "GET", "gmnpc")
ok(cod == 403 and len(VISTO) == n, "⟲ GM NPC sin el permiso: 403 y no viaja")
cod, _ = pedir(MR2, "POST", "gmnpc", {"npc": "king"})
ok(cod == 403 and len(VISTO) == n, "⟲ crear sin el permiso: 403 y no viaja")
cod, d = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MR2, "juego": "r2beat2013",
                                                  "acciones": ["licencia", "seguridad", "cupones", "gm_npc"]})
ok(cod == 200 and "gm_npc" in d["asignables_de"]["r2beat2013"] and "gm_npc" not in GE.ASIGNABLES_DE["contrato1"],
   "«gm_npc» se asigna en R2Beat (no en GunBound)")
cod, _ = pedir(MR2, "GET", "gmnpc")
ok(cod == 200 and VISTO[-1]["ruta"].split("?")[0].endswith("/gmnpc"), "con el permiso: la lista pasa")
np_ = len(posts())
cod, d = pedir(MR2, "POST", "gmnpc", {"npc": " King ", "usn": 5, "rcoin": 999999, "comandos": ["sanciones"]})
ok(cod == 200 and len(posts()) == np_ + 1 and posts()[-1]["ruta"].endswith("/gmnpc") and posts()[-1]["cuerpo"] == {"npc": "king"},
   "crear viaja REARMADO: sólo el NPC (lo demás que mande el navegador no pasa)")
ok(d.get("usuario") == "gmnpc_ab12cd34" and d.get("clave") == "Cl4ve-de-1-uso",
   "al moderador le llegan el usuario y la clave (la limpieza de privados no se los come)")
np_ = len(posts())
cod, _ = pedir(MR2, "POST", "gmnpc/cerrar", {"usn": 7, "npc": "king"})
ok(cod == 200 and len(posts()) == np_ + 1 and posts()[-1]["ruta"].endswith("/gmnpc/cerrar") and posts()[-1]["cuerpo"] == {"usn": 7},
   "cerrar viaja REARMADO: sólo el usn")
for ruta, nombre, cuerpo in (("gmnpc", "un NPC que no está en la lista", {"npc": "dragon"}),
                             ("gmnpc", "sin NPC", {}),
                             ("gmnpc/cerrar", "cerrar sin usn", {}),
                             ("gmnpc/cerrar", "cerrar con el usn en texto", {"usn": "7"}),
                             ("gmnpc/cerrar", "cerrar con un usn negativo", {"usn": -1}),
                             ("gmnpc/cerrar", "cerrar con true", {"usn": True})):
    np_ = len(posts())
    cod, d = pedir(MR2, "POST", ruta, cuerpo)
    ok(cod == 400 and len(posts()) == np_ and d.get("error"), f"⟲ {nombre}: 400 y no viaja ({cod})")
n = len(VISTO)
cod, _ = pedir(MR2, "POST", "gmnpc/otra", {"npc": "king"})
ok(cod == 404 and len(VISTO) == n, "⟲ una sub-ruta que no está en la lista cerrada: 404 y no viaja")

# ★ 27-nov · los cupones: quién los creó, el código TAPADO para los demás, quién los canjeó y CANCELAR (sólo los suyos)
print("1e · cupones: dueño, código tapado, canjes y cancelar")
R = {c["codigo"]: GE._cupon_ref(c["codigo"]) for c in CUPONES_JUEGO}
cod, d = pedir(MR2, "GET", "cupones")
L = {c["ref"]: c for c in d.get("cupones", [])}
mio, ajeno = L.get(R["MIOABCDEF12"], {}), L.get(R["AJENO9876543"], {})
ok(cod == 200 and mio.get("codigo") == "MIOABCDEF12" and mio.get("mio") and mio.get("ve_codigo"),
   "el moderador ve ENTERO el código de SU cupón")
ok(ajeno.get("codigo", "").startswith("AJE") and "•" in ajeno.get("codigo", "") and not ajeno.get("ve_codigo")
   and not ajeno.get("mio") and ajeno.get("nota") == "de ella" and ajeno.get("creador") == "coordinador:jefa",
   "el de OTRO lo ve tapado, con su creador y su nota")
ok("AJENO9876543" not in json.dumps(d), "⟲ el código ajeno no viaja en ninguna parte de la respuesta")
ok([L[R[k]]["estado"] for k in ("MIOABCDEF12", "USADOXYZ0001", "APAGADO00001", "VIEJO0000001")]
   == ["por_canjear", "usado", "cancelado", "cancelado"], "cada uno con su estado (por canjear · usado · cancelado/vencido)")
_lista_vista = lambda: [v for v in VISTO if v["ruta"].split("?")[0].endswith("/cupones")][-1]["ruta"]   # (★ 06-dic: después van los canjes del registro)
ok("q=" not in _lista_vista(), "⟲ el moderador no busca por pedazos del código (el `q` no viaja)")
# ★ 06-dic · el REGISTRO: el último que generó, quién generó cuánto y quién los usó — sin el código de verdad
Rg = d.get("registro") or {}
ok(Rg.get("ultima") and Rg["ultima"]["creador"].endswith(("modr2", "jefa")) and len(Rg.get("por_creador") or []) == 2
   and {x["creador"] for x in Rg["por_creador"]} == {"coordinador:modr2", "coordinador:jefa"}
   and sum(x["codigos"] for x in Rg["por_creador"]) == len(CUPONES_JUEGO),
   "★ registro: la última tanda y cuántos generó cada uno (modr2 y la jefa)")
ok([x["apodo"] for x in Rg.get("canjes") or []] == ["Jugador5"] and Rg["canjes"][0]["creador"] == "coordinador:modr2"
   and L[R["USADOXYZ0001"]].get("canjeado_por") == [{"apodo": "Jugador5", "uid": 5, "cuando": 1}]
   and not L[R["MIOABCDEF12"]].get("canjeado_por"),
   "★ registro: quién usó cuál (y el cupón usado lo dice a la vista; ⟲ el que nadie usó, no)")
ok(not any("_codigo" in c for c in d["cupones"]) and "USADOXYZ0001" not in json.dumps(Rg),
   "⟲ registro: el código de verdad no viaja (ni `_codigo` ni en los canjes)")
cod, d = pedir(JEFA, "GET", "cupones")
ok(cod == 200 and {c["codigo"] for c in d["cupones"]} == set(R) and "q=" in _lista_vista(),
   "un ADMIN ve todos los códigos enteros (y puede buscar)")
n = len(VISTO)
cod, d = pedir(MR2, "GET", "cupones/canjes", query={"ref": R["AJENO9876543"]})
ok(cod == 200 and d.get("canjes") and "codigo=AJENO9876543" in VISTO[-1]["ruta"] and "AJENO9876543" not in json.dumps(d),
   "quién canjeó uno AJENO: por su ref (el Coordinador pide con el código; al moderador no le llega)")
for nombre, qq in (("una ref que no existe", {"ref": "0" * 16}), ("sin ref", {})):
    n = len(VISTO)
    cod, d = pedir(MR2, "GET", "cupones/canjes", query=qq)
    ok(cod == 404 and not any(v["ruta"].split("?")[0].endswith("/canjes") for v in VISTO[n:]), f"⟲ canjes con {nombre}: 404")
np_ = len(posts())
cod, _ = pedir(MR2, "POST", "cupones/cancelar", {"refs": [R["MIOABCDEF12"]], "accion": "cancelar"})
ok(cod == 200 and len(posts()) == np_ + 1 and posts()[-1]["ruta"].endswith("/cupones/cambiar")
   and posts()[-1]["cuerpo"] == {"codigos": ["MIOABCDEF12"], "accion": "apagar"},
   "cancelar el suyo: viaja como `apagar` (no se borra)")
cod, _ = pedir(MR2, "POST", "cupones/cancelar", {"refs": [R["APAGADO00001"]], "accion": "reactivar"})
ok(cod == 200 and posts()[-1]["cuerpo"] == {"codigos": ["APAGADO00001"], "accion": "prender"}, "reactivar uno suyo cancelado")
for nombre, cuerpo, esperado in (
        ("cancelar uno AJENO", {"refs": [R["AJENO9876543"]], "accion": "cancelar"}, 403),
        ("cancelar uno ya USADO", {"refs": [R["USADOXYZ0001"]], "accion": "cancelar"}, 400),
        ("cancelar uno ya cancelado", {"refs": [R["APAGADO00001"]], "accion": "cancelar"}, 400),
        ("reactivar uno VENCIDO", {"refs": [R["VIEJO0000001"]], "accion": "reactivar"}, 400),
        ("borrar (no existe la acción)", {"refs": [R["MIOABCDEF12"]], "accion": "borrar"}, 400),
        ("una ref mal formada", {"refs": ["MIOABCDEF12"], "accion": "cancelar"}, 400),
        ("una ref que no está", {"refs": ["f" * 16], "accion": "cancelar"}, 404)):
    np_ = len(posts())
    cod, d = pedir(MR2, "POST", "cupones/cancelar", cuerpo)
    ok(cod == esperado and len(posts()) == np_ and d.get("error"), f"⟲ {nombre}: {esperado} y no viaja ({cod})")
cod, _ = pedir(JEFA, "POST", "cupones/cancelar", {"refs": [R["AJENO9876543"], R["MIOABCDEF12"]], "accion": "cancelar"})
ok(cod == 200 and sorted(posts()[-1]["cuerpo"]["codigos"]) == ["AJENO9876543", "MIOABCDEF12"], "un ADMIN cancela cualquiera")
cod, _ = pedir(MGB, "POST", "cupones/cancelar", {"refs": [R["MIOABCDEF12"]], "accion": "cancelar"})
ok(cod in (403, 404), f"⟲ sin el permiso «cupones» en R2Beat, no cancela ({cod})")

# ★ 27-nov · los ítems COLLAB del Excel: además de la ropa, por SUS plazos; los de uso único, una unidad
print("1f · cupones de ítems collab")
_colab_tmp = os.path.join(tmp, "cupones_colab.json")
json.dump({"ids": [1000995, 30868, 1000200, 1000265]}, open(_colab_tmp, "w", encoding="utf-8"))   # (la campana, para el ⟲ de las cargas)
GE._COLAB.update(ruta=_colab_tmp, fecha=None)
ok(GE.colab_ids() == {1000995, 30868, 1000200, 1000265}, "la lista collab se lee del archivo")
cod, d = pedir(MR2, "GET", "catalogo", query={"q": "1000995"})
ok(cod == 200 and d["filas"] and d["filas"][0]["id"] == 1000995 and d["filas"][0]["colab"] is True, "el catálogo marca el collab")
cod, d = pedir(MR2, "GET", "catalogo", query={"q": "1000123"})
ok(cod == 200 and d["filas"][0]["colab"] is False, "⟲ una tarjeta que no es del Excel no sale marcada")
np_ = len(posts())
cod, _ = pedir(MR2, "POST", "cupones", {"item": 1000123, "dias": 30, "cantidad": 1, "usos": 1})
ok(cod == 200 and len(posts()) == np_ + 1, "★ 06-dic: una tarjeta que NO es collab también va (no se gasta)")
np_ = len(posts())
cod, _ = pedir(MR2, "POST", "cupones", {"item": 1000995, "dias": 30, "cantidad": 2, "usos": 1})
ok(cod == 200 and posts()[-1]["cuerpo"]["premios"] == [{"item": 1000995, "dias": 30, "cant": 1}],
   "una tarjeta collab, por 30 días (uno de SUS plazos)")
cod, _ = pedir(MR2, "POST", "cupones", {"item": 30868, "dias": 0, "cantidad": 1, "usos": 1})
ok(cod == 200 and posts()[-1]["cuerpo"]["premios"] == [{"item": 30868, "dias": 0, "cant": 1}],
   "un anillo collab de uso único: una unidad, no vence")
for nombre, cuerpo in (("la tarjeta collab por un plazo que no tiene (365)", {"item": 1000995, "dias": 365, "cantidad": 1, "usos": 1}),
                       ("el anillo por 30 días (sólo es de uso único)", {"item": 30868, "dias": 30, "cantidad": 1, "usos": 1}),
                       ("la campana aunque esté en la lista (se gasta por cargas)", {"item": 1000200, "dias": 0, "cantidad": 1, "usos": 1}),
                       ("una pose collab de «1 día» (P1: se daría permanente)", {"item": 1000265, "dias": 0, "cantidad": 1, "usos": 1})):
    np_ = len(posts())
    cod, d = pedir(MR2, "POST", "cupones", cuerpo)
    ok(cod == 400 and len(posts()) == np_ and d.get("error"), f"⟲ {nombre}: 400 y no se genera ({cod})")
os.remove(_colab_tmp)
ok(GE.colab_ids() == frozenset(), "⟲ sin el archivo: ningún collab (sólo ropa, como antes)")
cod, d = pedir(MR2, "POST", "cupones", {"item": 1000995, "dias": 30, "cantidad": 1, "usos": 1})
ok(cod == 200, "★ 06-dic: sin la lista collab la tarjeta IGUAL se da (la regla ya no depende del Excel: no se gasta)")
GE._COLAB.update(ruta=os.path.join(os.path.dirname(GE.__file__), "cupones_colab.json"), fecha=None)
ok(len(GE.colab_ids()) > 100 and "servidor/cupones_colab.json" in open(
    os.path.join(os.path.dirname(os.path.dirname(GE.__file__)), "herramientas", "contenedores", "cuentas.Dockerfile"),
    encoding="utf-8").read(), "la lista de verdad está, y la imagen la copia (si no, en el aire no habría collab)")

print("2 · lo de BASE del moderador")
for ruta in ("aviso", "usuario/5/echar", "usuario/5/mute"):
    cod, _ = pedir(MR2, "POST", ruta, {"texto": "hola", "horas": 1})
    ok(cod == 200, f"{ruta}: 200 ({cod})")
n = len(VISTO)
cod, _ = pedir(MR2, "POST", "usuario/5/rcoin", {"modo": "sumar", "valor": 10})
ok(cod == 403 and len(VISTO) == n, f"⟲ dar Rcoin sin permiso: 403 y no viaja ({cod})")
cod, _ = pedir(MR2, "GET", "chat")
ok(cod == 403, f"⟲ leer el chat sin permiso: 403 ({cod})")

print("3 · lista cerrada")
for metodo, ruta in (("GET", "respaldo"), ("GET", "ip/190.7.7.7"), ("POST", "usuario/5/ban"), ("GET", "permisos"),
                     ("POST", "cuentas/fusionar"), ("GET", "usuario/5/../respaldo"), ("GET", "logs")):
    cod, _ = pedir(JEFA, metodo, ruta, {} if metodo == "POST" else None)
    ok(cod == 404, f"⟲ {metodo} {ruta}: 404 aunque sea ADMIN ({cod})")

print("4 · repartir permisos")
cod, _ = callado(GE.poner_permisos, CO, P, MR2, {"uid": MR2, "juego": "r2beat2013", "acciones": ["rcoin"], "cupo_rcoin": 10**6})
ok(cod == 403, f"⟲ un moderador no se da permisos: 403 ({cod})")
cod, _ = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MGB, "juego": "r2beat2013", "acciones": ["rcoin"]})
ok(cod == 409, f"⟲ a un moderador que no tiene R2Beat: 409 ({cod})")
cod, _ = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MR2, "juego": "r2beat2013", "acciones": ["ban"]})
ok(cod == 400, f"⟲ una acción que no es asignable (ban): 400 ({cod})")
cod, d = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MR2, "juego": "r2beat2013", "acciones": ["rcoin", "chat"],
                                                  "cupo_rcoin": 1000})
fila = next((x for x in d.get("permisos", []) if x["uid"] == MR2), {})
ok(cod == 200 and fila.get("acciones") == ["chat", "rcoin"] and fila.get("cupo_rcoin") == 1000,
   f"la ADMIN le da Rcoin (cupo 1.000) y chat ({cod})")
per = GE.permisos(P, MR2, "r2beat2013")
ok("rcoin" in per["acciones"] and "exp" not in per["acciones"] and per["cupos"]["rcoin"]["queda"] == 1000,
   "el moderador lo ve: rcoin sí, exp no, le quedan 1.000")
cod, _ = pedir(MR2, "GET", "chat")
ok(cod == 200, f"ahora sí lee el chat ({cod})")

print("5 · el cupo")
cod, d = pedir(MR2, "POST", "usuario/5/rcoin", {"modo": "sumar", "valor": 600})
ok(cod == 200 and dado(MR2) == 600 and d.get("cupos", {}).get("rcoin", {}).get("queda") == 400,
   f"+600: pasa, le quedan 400 ({cod}, dado {dado(MR2)})")
n = len(VISTO)
cod, d = pedir(MR2, "POST", "usuario/5/rcoin", {"modo": "sumar", "valor": 500})
ok(cod == 403 and dado(MR2) == 600 and len(VISTO) == n and "400" in d.get("error", ""),
   f"⟲ +500: pasa el cupo, 403 y no viaja ({d.get('error')})")
cod, _ = pedir(MR2, "POST", "usuario/5/rcoin", {"modo": "sumar", "valor": -300})
ok(cod == 200 and dado(MR2) == 600, f"⟲ restar 300 no gasta cupo ({cod}, dado {dado(MR2)})")
cod, _ = pedir(MR2, "POST", "usuario/5/rcoin", {"modo": "poner", "valor": 1})
ok(cod == 403 and dado(MR2) == 600, f"⟲ «poner» es de ADMIN: 403 ({cod})")
cod, _ = pedir(MR2, "POST", "usuario/5/rcoin", {"modo": "sumar", "valor": 333})
ok(cod == 400 and dado(MR2) == 600, f"⟲ +333 (entra en el cupo) que el juego rechaza: se devuelve (dado {dado(MR2)}) ({cod})")
cod, _ = pedir(MR2, "POST", "usuario/5/rcoin", {"modo": "sumar", "valor": 400})
ok(cod == 200 and dado(MR2) == 1000, f"+400 justo hasta el cupo ({cod}, dado {dado(MR2)})")
callado(GE.poner_permisos, CO, P, JEFA, {"uid": MR2, "juego": "r2beat2013", "acciones": ["rcoin"], "cupo_rcoin": 1000,
                                        "reiniciar_dado": True})
ok(dado(MR2) == 0, "la ADMIN reinicia lo dado")
res = []
# (sin `callado`: redirect_stdout es de TODO el proceso y, desde varios hilos, deja la consola apuntando a la nada)
hilos = [threading.Thread(target=lambda: res.append(GE.pedir(CO, P, MR2, "r2beat2013", "live", "POST", "usuario/5/rcoin",
                                                             cuerpo={"modo": "sumar", "valor": 600})[0]))
         for _ in range(4)]
for h in hilos:
    h.start()
for h in hilos:
    h.join()
ok(sorted(res) == [200, 403, 403, 403] and dado(MR2) == 600, f"⟲ cuatro +600 a la vez: pasa UNO ({sorted(res)}, dado {dado(MR2)})")
cod, _ = pedir(JEFA, "POST", "usuario/5/rcoin", {"modo": "poner", "valor": 5_000_000})
ok(cod == 200, f"la ADMIN pone lo que quiera, sin cupo ({cod})")

print("6 · otros moderadores")
cod, _ = pedir(MGB, "GET", "conectados")
ok(cod == 404, f"⟲ el moderador de GunBound en R2Beat: 404 ({cod})")
cod, _ = pedir(VIEJO, "GET", "conectados")
ok(cod == 403, f"⟲ el de formato viejo: 403 ({cod})")
cod, _ = pedir(JEFA, "GET", "conectados", entorno="test")
ok(cod == 404, f"⟲ R2Beat TEST sin fuente: 404 ({cod})")

print("7 · la auditoría")
filas = P._propia().execute("SELECT accion, juego FROM auditoria WHERE accion LIKE 'gestión ·%' OR accion LIKE 'equipo: permisos%'").fetchall()
acc = [f["accion"] for f in filas]
ok("gestión · aviso" in acc and "gestión · rcoin" in acc and "equipo: permisos del moderador" in acc
   and all(f["juego"] in ("r2beat2013", None) for f in filas if f["accion"].startswith("gestión")),
   f"avisos, Rcoin y permisos quedan anotados ({len(acc)})")
ok(not any(a == "gestión · ver" for a in acc), "⟲ mirar no se anota (sólo lo que cambia algo)")
cod, d = callado(CO.auditoria, P, MR2)
vio = {x["accion"] for x in d["auditoria"]}
ok(cod == 200 and "gestión · rcoin" in vio and "gestión · aviso" in vio,
   "el moderador de R2Beat ve en la auditoría lo hecho desde la gestión de SU juego")
cod, d = callado(CO.auditoria, P, MGB)
ok(cod == 200 and not any(x["accion"].startswith("gestión") for x in d["auditoria"]),
   "⟲ el de GunBound no ve lo de R2Beat")

print("8 · el contrato común (GunBound)")
os.environ["R2_PANEL_GESTION"] = f"r2beat2013={URL};gunbound=contrato1:{URL.replace('/api/interno/panel', '/interno/panel')}"
ok(GE.tipo_de(CO, P, "gunbound") == "contrato1" and GE.tipo_de(CO, P, "r2beat2013") == "r2beat", "cada juego con su tipo")
cod, _ = pedir(MGB, "GET", "capacidades", juego="gunbound")
ok(cod == 200 and VISTO[-1]["ruta"].startswith("/interno/panel/capacidades"), f"el moderador de GunBound mira sus capacidades ({cod})")
for metodo, ruta in (("GET", "usuario/5"), ("POST", "usuario/5/rcoin"), ("GET", "conectados/../x"), ("POST", "mute")):
    cod, _ = pedir(JEFA, metodo, ruta, {} if metodo == "POST" else None, juego="gunbound")
    ok(cod == 404, f"⟲ {metodo} {ruta} (del panel viejo) en GunBound: 404 ({cod})")
cod, _ = pedir(JEFA, "GET", "ficha/abc-12", juego="gunbound")
ok(cod == 200, f"una ficha con id de texto ({cod})")
cod, _ = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MGB, "juego": "gunbound", "acciones": ["rcoin"]})
ok(cod == 400, f"⟲ «rcoin» no es de GunBound: 400 ({cod})")
cod, d = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MGB, "juego": "gunbound", "acciones": ["moneda"],
                                                  "cupos_monedas": {"oro": 1000}})
fila = next((x for x in d.get("permisos", []) if x["uid"] == MGB), {})
ok(cod == 200 and fila.get("monedas") == {"oro": {"cupo": 1000, "dado": 0}}, f"la ADMIN le da monedas: oro con cupo 1.000 ({cod})")
n = len(VISTO)
cod, d = pedir(MGB, "POST", "moneda", {"id": "7", "moneda": "cash", "cantidad": 5}, juego="gunbound")
ok(cod == 403 and "cash" in d.get("error", "") and len(VISTO) == n, f"⟲ cash sin cupo asignado: 403 y no viaja ({d.get('error')})")
cod, d = pedir(MGB, "POST", "moneda", {"id": "7", "moneda": "oro", "cantidad": 700}, juego="gunbound")
ok(cod == 200 and d.get("cupos", {}).get("moneda:oro", {}).get("queda") == 300, f"+700 de oro: le quedan 300 ({cod})")
n = len(VISTO)
cod, d = pedir(MGB, "POST", "moneda", {"id": "7", "moneda": "oro", "cantidad": 301}, juego="gunbound")
ok(cod == 403 and len(VISTO) == n, f"⟲ +301 pasa el cupo de oro: 403 y no viaja ({d.get('error')})")
cod, _ = pedir(MGB, "POST", "moneda", {"id": "7", "moneda": "oro", "cantidad": 222}, juego="gunbound")
per = GE.permisos(P, MGB, "gunbound")
ok(cod == 400 and per["cupos"]["moneda:oro"]["dado"] == 700, f"⟲ +222 (entra) que el juego rechaza: se devuelve (dado {per['cupos']['moneda:oro']['dado']})")
cod, _ = pedir(MGB, "POST", "moneda", {"id": "7", "moneda": "oro", "cantidad": -50}, juego="gunbound")
ok(cod == 200 and GE.permisos(P, MGB, "gunbound")["cupos"]["moneda:oro"]["dado"] == 700, "⟲ restar no gasta cupo")
cod, d = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MGB, "juego": "gunbound", "acciones": ["moneda"],
                                                  "cupos_monedas": {"oro": 1000, "cash": 10}})
ok(GE.permisos(P, MGB, "gunbound")["cupos"]["moneda:oro"]["dado"] == 700, "⟲ agregar el cash no le borra lo dado de oro")
res = []
hilos = [threading.Thread(target=lambda: res.append(GE.pedir(CO, P, MGB, "gunbound", "live", "POST", "moneda",
                                                             cuerpo={"id": "7", "moneda": "oro", "cantidad": 200})[0]))
         for _ in range(4)]
for h in hilos:
    h.start()
for h in hilos:
    h.join()
ok(sorted(res) == [200, 403, 403, 403], f"⟲ cuatro +200 de oro a la vez con 300 libres: pasa UNO ({sorted(res)})")
cod, _ = pedir(MR2, "GET", "capacidades", juego="gunbound")
ok(cod == 404, f"⟲ el moderador de R2Beat en GunBound: 404 ({cod})")
cod, d = callado(GE.ver_permisos, CO, P, JEFA)
ok(d.get("asignables_de", {}).get("gunbound") == list(GE.ASIGNABLES_DE["contrato1"]) and "moneda" in d["asignables_de"]["gunbound"]
   and "rcoin" in d["asignables_de"]["r2beat2013"] and "rcoin" not in d["asignables_de"]["gunbound"],
   "el panel sabe qué se asigna en cada juego (por tipo; el panel filtra con lo que el juego declara)")

print("9 · privacidad en TODAS las rutas de ambos tipos, también POST y errores")


def sin_ips(v):
    if isinstance(v, dict):
        return not any(GE._campo_privado(k, GE._SOLO_IPS) for k in v) and all(sin_ips(x) for x in v.values())
    return all(sin_ips(x) for x in v) if isinstance(v, list) else True


def sin_privados(v):
    if isinstance(v, dict):
        return not any(k in PRIVADOS for k in v) and all(sin_privados(x) for x in v.values())
    return all(sin_privados(x) for x in v) if isinstance(v, list) else True


for lista in (None, "", "inválido", str(MR2), f" {JEFA + 1}, 00{JEFA}, {MR2} "):
    if lista is None:
        os.environ.pop("R2_VEN_IPS", None)
    else:
        os.environ["R2_VEN_IPS"] = lista
    autorizado = lista is not None and f"00{JEFA}" in lista
    for jid, rutas in (("r2beat2013", GE.RUTAS), ("gunbound", GE.RUTAS_CONTRATO1)):
        for metodo, patron, _ in rutas:
            ruta = patron.replace(GE._N, "5").replace(GE._ID, "abc-12").replace(GE._EV, "ab" * 16)
            # (★ 27-nov: a «cupones» un `{}` se le rechaza antes de viajar —eso lo controla la sección 1c—: acá uno válido)
            vale = {("r2beat2013", "POST", "cupones/cancelar"): {"refs": [GE._cupon_ref("MIOABCDEF12")], "accion": "cancelar"},
                    ("r2beat2013", "POST", "cupones"): {"item": 30220852, "dias": 0, "cantidad": 1, "usos": 1},
                    ("r2beat2013", "POST", "gmnpc"): {"npc": "king"},                      # ★ 27-nov: ídem GM NPC
                    ("r2beat2013", "POST", "circulo/5/quitar_aporte"): {"uids": [5], "simular": True},   # ★ 11-dic: círculos
                    ("r2beat2013", "POST", "circulo/5/imagen"): {"quitar": True},
                    ("r2beat2013", "POST", "gmnpc/cerrar"): {"usn": 5},
                    # ★ 11-dic: las del contrato que se rearman (Love Ritmo): un cuerpo válido de cada una
                    ("gunbound", "POST", "nivel"): {"id": 5, "nivel": 30}, ("gunbound", "POST", "apodo"): {"id": 5, "apodo": "Otro"},
                    ("gunbound", "POST", "cuerpo"): {"id": 5, "forma": 2}, ("gunbound", "POST", "borrar"): {"id": 5, "confirmar": "Jugador5"},
                    ("gunbound", "POST", "bots"): {"sala": 3, "cantidad": 2}, ("gunbound", "POST", "item/dar"): {"id": 5, "item_sn": 1001},
                    ("gunbound", "POST", "item/quitar"): {"id": 5, "uid": 77}, ("gunbound", "POST", "ropa/poner"): {"id": 5, "uids": [77]},
                    ("gunbound", "POST", "restaurar"): {"id": 5, "ranura": 1},          # ★ 11-dic (ranuras)
                    ("gunbound", "POST", "horario"): {"activo": True},                  # ★ 15-dic (horario de bonos)
                    }.get((jid, metodo, ruta), {})
            qq = {"ref": GE._cupon_ref("MIOABCDEF12")} if (jid, ruta) == ("r2beat2013", "cupones/canjes") else None
            cod, d = pedir(JEFA, metodo, ruta, vale if metodo == "POST" else None, juego=jid, query=qq)
            ok(cod == 200 and (d["filas"][0].get("ip") == PRIVADOS["ip"] and len(d["campos"]) == 4 if autorizado
                              else sin_ips(d) and d["campos"] == [{"nombre": "Login", "valor": "cuenta5"},
                                                                    {"nombre": "País", "valor": "PE"}]
                              and d["detalle"] == [] and "192.0.2.5" not in json.dumps(d)
                              and d["filas"][0].get("login") == "cuenta5"),
               f"{jid} {metodo} {ruta}: {'con' if autorizado else 'sin'} privados (lista {lista!r})")
        ruta = "usuario/5/rcoin" if jid == "r2beat2013" else "moneda"
        cod, d = pedir(JEFA, "POST", ruta, {"valor": 333}, juego=jid)
        ok(cod == 400 and (d["filas"][0].get("ip") == PRIVADOS["ip"] if autorizado else sin_ips(d) and "192.0.2.5" not in json.dumps(d)),
           f"⟲ {jid}: el error del juego también respeta la lista")
    for viewer, jid in ((MR2, "r2beat2013"), (MGB, "gunbound")):
        cod, d = pedir(viewer, "GET", "conectados", juego=jid)
        ok(cod == 200 and sin_privados(d), f"⟲ {jid}: moderador siempre sin privados")

cod, _ = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MGB, "juego": "gunbound", "acciones": ["licencia"]})
ok(cod == 400, "⟲ licencia no se asigna a contrato1")

print("10 · ★ 11-dic los CÍRCULOS: mirar es de base; quitar la EXP y la imagen se asignan; los cuerpos se rearman")
os.environ["R2_VEN_IPS"] = ""
cod, _ = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MR2, "juego": "r2beat2013", "acciones": ["licencia"]})
for ruta in ("circulos", "circulo/12"):
    cod, d = pedir(MR2, "GET", ruta)
    ok(cod == 200 and VISTO[-1]["ruta"].split("?")[0].endswith(ruta) and sin_privados(d),
       f"moderador sin nada asignado MIRA {ruta} (base) y sin privados (la «misma IP» no le llega)")
for ruta, cuerpo in (("circulo/12/quitar_aporte", {"uids": [5], "simular": True}), ("circulo/12/imagen", {"quitar": True})):
    n = len(VISTO)
    cod, _ = pedir(MR2, "POST", ruta, cuerpo)
    ok(cod == 403 and len(VISTO) == n, f"⟲ {ruta} sin el permiso: 403 y no viaja")
cod, d = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MR2, "juego": "r2beat2013", "acciones": ["circulos"]})
ok(cod == 200 and {"circulos", "circulo/imagen"} <= set(d["asignables_de"]["r2beat2013"])
   and "circulos" not in GE.ASIGNABLES_DE["contrato1"], "«circulos» y «circulo/imagen» se asignan en R2Beat (no en el contrato)")
cod, _ = pedir(MR2, "POST", "circulo/12/quitar_aporte", {"uids": ["7", 5, 5], "simular": True, "bajar_nivel": "sí",
                                                         "quitar_dinero": True, "exp": "", "colar": "x", "uid": 1})
ok(cod == 200 and VISTO[-1]["ruta"].endswith("circulo/12/quitar_aporte")
   and VISTO[-1]["cuerpo"] == {"uids": [5, 7], "simular": True, "bajar_nivel": False, "quitar_dinero": True, "exp": None},
   "con «circulos»: pasa REARMADO (uids enteros sin repetir, sólo booleanos de verdad, sin campos colados)")
cod, _ = pedir(MR2, "POST", "circulo/12/quitar_aporte", {"uids": [9], "simular": False, "exp": 1500})
ok(cod == 200 and VISTO[-1]["cuerpo"] == {"uids": [9], "simular": False, "bajar_nivel": False, "quitar_dinero": False, "exp": 1500},
   "aplicar de verdad (simular: false) y la EXP a mano")
for mal, que in (({"uids": []}, "sin jugadores"), ({"uids": [True]}, "un booleano como jugador"), ({"uids": ["5x"]}, "un jugador con letras"),
                 ({"uids": [-3]}, "un jugador negativo"), ({"uids": list(range(1, 202))}, "más de 200 jugadores"),
                 ({"uids": [5], "exp": -1}, "EXP negativa"), ({"uids": [5], "exp": "mucha"}, "EXP con letras"), ({}, "cuerpo vacío")):
    n = len(VISTO)
    cod, _ = pedir(MR2, "POST", "circulo/12/quitar_aporte", mal)
    ok(cod == 400 and len(VISTO) == n, f"⟲ {que}: 400 y no viaja")
n = len(VISTO)
cod, _ = pedir(MR2, "POST", "circulo/12/imagen", {"quitar": True})
ok(cod == 403 and len(VISTO) == n, "⟲ «circulos» no alcanza para la imagen: 403 y no viaja")
callado(GE.poner_permisos, CO, P, JEFA, {"uid": MR2, "juego": "r2beat2013", "acciones": ["circulo/imagen"]})
cod, _ = pedir(MR2, "POST", "circulo/12/imagen", {"quitar": True, "bloquear": True, "motivo": " obscena ", "colar": 1})
ok(cod == 200 and VISTO[-1]["cuerpo"] == {"quitar": True, "bloquear": True, "motivo": "obscena"},
   "con «circulo/imagen»: quitar y bloquear, rearmado")
cod, _ = pedir(MR2, "POST", "circulo/12/imagen", {"bloquear": False})
ok(cod == 200 and VISTO[-1]["cuerpo"] == {"quitar": False, "bloquear": False, "motivo": ""}, "desbloquear (bloquear: false) también")
for mal, que in (({"bloquear": "sí"}, "bloquear con texto"), ({"quitar": "true"}, "quitar con texto (nada que hacer)"), ({}, "nada que hacer")):
    n = len(VISTO)
    cod, _ = pedir(MR2, "POST", "circulo/12/imagen", mal)
    ok(cod == 400 and len(VISTO) == n, f"⟲ imagen: {que}: 400 y no viaja")
n = len(VISTO)
cod, _ = pedir(MR2, "POST", "circulo/12/quitar_aporte", {"uids": [5], "simular": True})
ok(cod == 403 and len(VISTO) == n, "⟲ y ya sin «circulos»: quitar EXP vuelve a dar 403")
for ruta in ("circulos", "circulo/12/quitar_aporte"):
    cod, _ = pedir(JEFA, "GET" if ruta == "circulos" else "POST", ruta, None if ruta == "circulos" else {"uids": [5]}, juego="gunbound")
    ok(cod == 404, f"⟲ un juego del contrato (GunBound) no tiene {ruta}: 404")
print("10b · la IMAGEN de un círculo la trae el Coordinador (la página sólo carga imágenes propias)")
n = len(VISTO)
cod, b, tipo = callado(GE.logo_circulo, CO, P, MR2, "r2beat2013", "live", "12")
ok(cod == 200 and b == LOGO and tipo == "image/webp" and VISTO[-1]["ruta"] == "/api/circulo/12/logo" and not VISTO[-1]["ficha"],
   "moderador del juego: la imagen llega, pedida a la API pública del juego y SIN la ficha interna")
cod, _, tipo = callado(GE.logo_circulo, CO, P, MR2, "r2beat2013", "live", "13")
ok(cod == 404 and tipo is None, "⟲ si el juego no devuelve una imagen (un HTML): 404, no se reenvía")
for viewer, jid, cid, que in ((MGB, "r2beat2013", "12", "el moderador de OTRO juego"), (VIEJO, "r2beat2013", "12", "el moderador de formato viejo"),
                              (JEFA, "gunbound", "12", "un juego del contrato"), (JEFA, "r2beat2013", "12/../x", "un número raro"),
                              (JEFA, "r2beat2013", "12", None)):
    n = len(VISTO)
    cod, _, _ = callado(GE.logo_circulo, CO, P, viewer, jid, "test" if que is None else "live", cid)
    ok(cod == 404 and len(VISTO) == n, f"⟲ {que or 'un entorno sin servidor (TEST)'}: 404 y no se pide nada")

print("11 · ★ 11-dic LOVE RITMO (contrato1): las rutas nuevas, permisos, SOLO_ADMIN, cupos y cuerpos rearmados")
os.environ["R2_VEN_IPS"] = ""
URL_C1 = URL.replace("/api/interno/panel", "/interno/panel")
os.environ["R2_PANEL_GESTION"] = (f"r2beat2013={URL};gunbound=contrato1:{URL_C1};"
                                  f"loveritmo=contrato1:{URL_C1};loveritmo-prueba=contrato1:{URL_C1}")
ok(GE.tipo_de(CO, P, "loveritmo") == "contrato1", "Love Ritmo es del contrato (prod y prueba con el mismo id del catálogo)")


def lr(viewer, metodo, ruta, cuerpo=None, entorno="live", query=None):
    return pedir(viewer, metodo, ruta, cuerpo, entorno=entorno, juego="loveritmo", query=query)


def ultimo_post():
    return [v for v in VISTO if v["cuerpo"] is not None][-1]


cod, _ = lr(MLR, "GET", "salas")
ok(cod == 200 and VISTO[-1]["ruta"].split("?")[0] == "/interno/panel/salas", f"el moderador de Love Ritmo mira las salas (base) ({cod})")
cod, _ = lr(MLR, "GET", "catalogo", query={"q": "vestido", "parte": "Tunic", "id": "5", "juego": "x"})
qs = urllib.parse.parse_qs(urllib.parse.urlparse(VISTO[-1]["ruta"]).query)
ok(cod == 200 and VISTO[-1]["ruta"].startswith("/interno/panel/catalogo?") and qs == {"q": ["vestido"], "parte": ["Tunic"], "id": ["5"]},
   "el catálogo (base) viaja con q, parte e id (y no con `juego`)")
CUERPOS = {"nivel": {"id": 5, "nivel": 30}, "apodo": {"id": 5, "apodo": "Nuevo"}, "cuerpo": {"id": 5, "forma": 2},
           "bots": {"sala": 3, "cantidad": 2, "precision": 90}, "item/dar": {"id": 5, "item_sn": 1001, "dias": 7},
           "item/quitar": {"id": 5, "uid": 77}, "ropa/poner": {"id": 5, "uids": [77, 78]},
           "borrar": {"id": 5, "confirmar": "Jugador5"}, "restaurar": {"id": 5, "ranura": 2}}
for ruta, cuerpo in CUERPOS.items():
    n = len(VISTO)
    cod, _ = lr(MLR, "POST", ruta, cuerpo)
    ok(cod == 403 and len(VISTO) == n, f"⟲ moderador sin permisos asignados: POST {ruta} 403 y no viaja")
cod, _ = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MLR, "juego": "loveritmo", "acciones": ["borrar"]})
ok(cod == 400, f"⟲ «borrar» no se asigna a un moderador: 400 ({cod})")
cod, d = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MLR, "juego": "loveritmo",
                                                  "acciones": ["moneda", "nivel", "apodo", "item/dar", "item/quitar", "bots"],
                                                  "cupos_monedas": {"exp": 1000, "cash": 50}})
# (★ 12-dic: el esperado sale del código —con «invitaciones» se sumó uno—, no de una lista escrita a mano)
ok(cod == 200 and d["asignables_de"].get("loveritmo") == list(GE.ASIGNABLES_DE["contrato1"])
   and "invitaciones" in d["asignables_de"].get("loveritmo", [])
   and any(a["id"] == "nivel" and a["nombre"] == "Cambiar el nivel" for a in d["asignables"])
   and any(a["id"] == "bots" and a["nombre"] == "Poner o sacar bots en una sala" for a in d["asignables"]),
   f"la ADMIN le asigna todo lo del contrato a Love Ritmo, con sus textos ({cod})")

print("· ★ 12-dic las INVITACIONES anticipadas de Love Bit: un permiso asignable")
import servidor.lanzamientos as LZ   # noqa: E402
def invitacion_pendiente(uid=987654):
    with P._escribir:
        c = P._propia()
        cur = c.execute("INSERT INTO invitaciones (uid, juego, estado, creada) VALUES (?, 'loveritmo', 'pendiente', ?)", (uid, int(time.time())))
        c.commit()
        return cur.lastrowid
ok(GE.puede_invitaciones(CO, P, JEFA, "loveritmo"), "la ADMIN decide siempre")
ok(not GE.puede_invitaciones(CO, P, MLR, "loveritmo"), "⟲ el moderador de Love Bit SIN el permiso, no")
iid = invitacion_pendiente()
cod, d = callado(LZ.decidir, P, MLR, iid, "rechazar")
ok(cod == 403 and "permisos" in d.get("error", "") and LZ.ficha(P, iid)["estado"] == "pendiente",
   f"⟲ sin el permiso: 403 y la invitación sigue pendiente ({cod})")
cod, _ = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MLR, "juego": "loveritmo",      # (lo que ya tenía + «invitaciones»)
                                                  "acciones": ["moneda", "nivel", "apodo", "item/dar", "item/quitar", "bots", "invitaciones"],
                                                  "cupos_monedas": {"exp": 1000, "cash": 50}})
ok(cod == 200 and GE.puede_invitaciones(CO, P, MLR, "loveritmo"), f"la ADMIN se lo asigna ({cod})")
cod, d = callado(LZ.decidir, P, MLR, iid, "rechazar")
ok(cod == 200 and LZ.ficha(P, iid)["estado"] == "rechazada", f"con el permiso, decide ({cod})")
ok(GE.puede_invitaciones(CO, P, MLR, "loveritmo-prueba"), "el permiso vale también para el pase de prueba")
for ruta, cuerpo in CUERPOS.items():
    if ruta in ("borrar", "restaurar"):
        continue
    n = len(VISTO)
    cod, d = lr(MLR, "POST", ruta, dict(cuerpo, colar="x", motivo=1))
    ok(cod == 200 and VISTO[n]["ruta"] == f"/interno/panel/{ruta}" and VISTO[n]["cuerpo"] == cuerpo and VISTO[n]["admin"] == "0",
       f"moderador con permiso: POST {ruta} viaja REARMADO (sin campos colados) ({cod})")
n = len(VISTO)
cod, _ = lr(MLR, "POST", "borrar", CUERPOS["borrar"])
ok(cod == 403 and len(VISTO) == n, "⟲ «borrar» con todo lo asignable igual: 403 y no viaja (SOLO_ADMIN)")
cod, _ = lr(JEFA, "POST", "borrar", dict(CUERPOS["borrar"], colar=1))
ok(cod == 200 and ultimo_post()["cuerpo"] == CUERPOS["borrar"] and ultimo_post()["admin"] == "1", "la ADMIN borra (rearmado)")
_aud = P._propia().execute("SELECT accion, detalle FROM auditoria ORDER BY id DESC LIMIT 1").fetchone()
ok(_aud["accion"] == "gestión · borrar" and _aud["detalle"] == "«Jugador5» #5 · archivó el personaje (no se pierde nada)",
   f"la auditoría dice ARCHIVÓ (el juego ya no borra) ({_aud['detalle']})")
# ★ 11-dic (ranuras): los ARCHIVADOS de una persona y RESTAURAR — SOLO_ADMIN, con la acción «borrar»
n = len(VISTO)
cod, _ = lr(MLR, "GET", "archivados", query={"enenos_id": "10000001"})
ok(cod == 403 and len(VISTO) == n, "⟲ el moderador (con todo lo asignable) no ve los archivados: 403 y no viaja")
n = len(VISTO)
cod, _ = lr(MLR, "POST", "restaurar", CUERPOS["restaurar"])
ok(cod == 403 and len(VISTO) == n, "⟲ ni restaura: 403 y no viaja")
cod, _ = lr(JEFA, "GET", "archivados", query={"enenos_id": "10000001", "juego": "x"})
ok(cod == 200 and VISTO[-1]["ruta"] == "/interno/panel/archivados?enenos_id=10000001" and VISTO[-1]["admin"] == "1",
   "la ADMIN mira los archivados de una persona (GET archivados?enenos_id=)")
cod, _ = lr(JEFA, "POST", "restaurar", dict(CUERPOS["restaurar"], ranura="2", enenos_id=7, colar=1))
_aud = P._propia().execute("SELECT accion, detalle FROM auditoria ORDER BY id DESC LIMIT 1").fetchone()
ok(cod == 200 and ultimo_post()["ruta"] == "/interno/panel/restaurar" and ultimo_post()["cuerpo"] == {"id": 5, "ranura": 2},
   "la ADMIN restaura: POST restaurar {id, ranura} rearmado (la ranura en texto de dígitos pasa a número)")
ok(_aud["accion"] == "gestión · borrar" and _aud["detalle"] == "«Jugador5» #5 · restauró el personaje en la ranura 2",
   f"la auditoría de restaurar ({_aud['detalle']})")
for mal, que in (({"id": 5}, "sin ranura"), ({"id": 5, "ranura": 0}, "ranura 0"), ({"id": 5, "ranura": 9}, "ranura 9"),
                 ({"id": 5, "ranura": True}, "ranura booleana"), ({"ranura": 1}, "sin personaje")):
    n = len(VISTO)
    cod, _ = lr(JEFA, "POST", "restaurar", mal)
    ok(cod == 400 and len(VISTO) == n, f"⟲ restaurar {que}: 400 y no viaja")
cod, _ = lr(MLR, "POST", "nivel", {"id": 5, "nivel": "40"})
_aud = P._propia().execute("SELECT accion, detalle FROM auditoria ORDER BY id DESC LIMIT 1").fetchone()
ok(cod == 200 and ultimo_post()["cuerpo"] == {"id": 5, "nivel": 40} and _aud["detalle"] == "«Jugador5» #5 · nivel → 40",
   f"el nivel en texto de dígitos se pasa a número, y la auditoría dice a quién y qué ({_aud['detalle']})")
cod, _ = lr(MLR, "POST", "bots", {"sala": 3, "cantidad": 0, "precision": ""})
ok(cod == 200 and ultimo_post()["cuerpo"] == {"sala": 3, "cantidad": 0}, "sacar los bots (0) y sin precisión: no viaja `precision`")
cod, _ = lr(MLR, "POST", "item/dar", {"id": "abc-1", "item_sn": 1001, "dias": 0})
ok(cod == 200 and ultimo_post()["cuerpo"] == {"id": "abc-1", "item_sn": 1001}, "dar permanente (días 0): no viaja `dias`; id de texto vale")
cod, _ = lr(MLR, "POST", "ropa/poner", {"id": 5, "uids": []})
ok(cod == 200 and ultimo_post()["cuerpo"] == {"id": 5, "uids": []}, "ponerle nada (sacarle todo) también es un pedido válido")
for ruta, mal, que in (("nivel", {"id": 5, "nivel": 0}, "nivel 0"), ("nivel", {"id": 5, "nivel": True}, "nivel booleano"),
                       ("nivel", {"nivel": 3}, "sin personaje"), ("nivel", {"id": "a/b", "nivel": 3}, "id con barra"),
                       ("apodo", {"id": 5, "apodo": "  "}, "apodo vacío"), ("apodo", {"id": 5, "apodo": "x" * 41}, "apodo larguísimo"),
                       ("bots", {"sala": 3}, "bots sin cantidad"), ("bots", {"sala": 3, "cantidad": -1}, "cantidad negativa"),
                       ("bots", {"sala": 3, "cantidad": 2, "precision": 101}, "precisión 101"), ("bots", {"cantidad": 2}, "bots sin sala"),
                       ("item/dar", {"id": 5}, "dar sin prenda"), ("item/dar", {"id": 5, "item_sn": 1, "dias": 5000}, "5000 días"),
                       ("item/quitar", {"id": 5}, "quitar sin prenda"), ("ropa/poner", {"id": 5, "uids": "77"}, "uids no lista"),
                       ("ropa/poner", {"id": 5, "uids": list(range(40))}, "más de 32 prendas"), ("cuerpo", {"id": 5, "forma": None}, "sin cuerpo")):
    n = len(VISTO)
    cod, _ = lr(MLR, "POST", ruta, mal)
    ok(cod == 400 and len(VISTO) == n, f"⟲ {ruta}: {que}: 400 y no viaja")
for metodo, ruta in (("POST", "ropa/sacar"), ("POST", "item/dar/5"), ("GET", "salas/3"), ("POST", "usuario/5/apodo"), ("GET", "catalogo/x")):
    n = len(VISTO)
    cod, _ = lr(JEFA, metodo, ruta, {} if metodo == "POST" else None)
    ok(cod == 404 and len(VISTO) == n, f"⟲ fuera de la lista cerrada: {metodo} {ruta} 404 aunque sea ADMIN")
# el cupo: por moneda (también la experiencia); el nivel no lo gasta
cod, d = lr(MLR, "POST", "moneda", {"id": 5, "moneda": "exp", "cantidad": 900})
ok(cod == 200 and d["cupos"]["moneda:exp"]["queda"] == 100, f"+900 de experiencia: le quedan 100 ({cod})")
n = len(VISTO)
cod, d = lr(MLR, "POST", "moneda", {"id": 5, "moneda": "exp", "cantidad": 101})
ok(cod == 403 and len(VISTO) == n, f"⟲ +101 de experiencia pasa el cupo: 403 y no viaja ({d.get('error')})")
n = len(VISTO)
cod, d = lr(MLR, "POST", "moneda", {"id": 5, "moneda": "beat", "cantidad": 1})
ok(cod == 403 and len(VISTO) == n and "beat" in d.get("error", ""), "⟲ Beat sin cupo asignado: 403 y no viaja")
cod, _ = lr(MLR, "POST", "nivel", {"id": 5, "nivel": 99})
ok(cod == 200 and GE.permisos(P, MLR, "loveritmo")["cupos"]["moneda:exp"]["dado"] == 900, "⟲ el nivel no gasta el cupo de experiencia")
# PROD y PRUEBA: el mismo permiso (la fila `loveritmo`)
cod, _ = lr(MLR, "POST", "bots", {"sala": 1, "cantidad": 1}, entorno="test")
ok(cod == 200 and ultimo_post()["cuerpo"] == {"sala": 1, "cantidad": 1}, "en PRUEBA vale lo asignado en `loveritmo` (misma fila)")
cod, d = lr(MLR, "POST", "moneda", {"id": 5, "moneda": "exp", "cantidad": 101}, entorno="test")
ok(cod == 403, "⟲ y el cupo también es el mismo en PRUEBA")
# los demás moderadores
cod, _ = lr(MGB, "GET", "salas")
ok(cod == 404, f"⟲ el moderador de GunBound en Love Ritmo: 404 ({cod})")
n = len(VISTO)
cod, _ = lr(MLR2, "POST", "bots", {"sala": 3, "cantidad": 1})
ok(cod == 403 and len(VISTO) == n, "⟲ otro moderador de Love Ritmo sin «bots»: 403 y no viaja")
cod, d = lr(MLR2, "GET", "conectados")
ok(cod == 200 and sin_privados(d), "el moderador de Love Ritmo mira sin privados")

print("· ★ 15-dic el HORARIO DE BONOS de Love Bit (la cuadrícula)")
SEMANA = {d: [] for d in GE.C1_DIAS}
HORARIO = {"activo": True, "tipos": {"exp": {"exp": 50, "beat": 0}, "golden": {"exp": 30, "beat": 30}},
           "dias": dict(SEMANA, lunes=[[12, 14, "exp"], ["21:30", 24, "golden"]])}
cod, _ = lr(MLR, "GET", "horario")
ok(cod == 200 and VISTO[-1]["ruta"].split("?")[0] == "/interno/panel/horario", f"mirar el horario es de base ({cod})")
n = len(VISTO)
cod, _ = lr(MLR, "POST", "horario", HORARIO)
ok(cod == 403 and len(VISTO) == n, f"⟲ sin el permiso «horario»: 403 y no viaja ({cod})")
cod, d = callado(GE.poner_permisos, CO, P, JEFA, {"uid": MLR, "juego": "loveritmo",
                                                  "acciones": ["moneda", "nivel", "apodo", "item/dar", "item/quitar", "bots", "horario"],
                                                  "cupos_monedas": {"exp": 1000, "cash": 50}})
ok(cod == 200 and "horario" in d["asignables_de"]["loveritmo"] and "horario" not in GE.ASIGNABLES_DE["r2beat"],
   "la ADMIN se lo asigna (es del contrato; R2Beat sigue con «horario_bonus»)")
cod, _ = lr(MLR, "POST", "horario", dict(HORARIO, colar=1, tipos={k: dict(v, nombre="x") for k, v in HORARIO["tipos"].items()}))
_aud = P._propia().execute("SELECT accion, detalle FROM auditoria ORDER BY id DESC LIMIT 1").fetchone()
ok(cod == 200 and ultimo_post()["ruta"] == "/interno/panel/horario" and ultimo_post()["cuerpo"] == HORARIO,
   "con el permiso viaja REARMADO (sin el nombre ni campos colados; las medias horas, tal cual)")
ok(_aud["accion"] == "gestión · horario" and _aud["detalle"] == "horario de bonos · activo · 4.5 h por semana · EXP/Beat: exp +50/+0 %, golden +30/+30 %",
   f"la auditoría dice qué quedó ({_aud['detalle']})")
cod, _ = lr(MLR, "POST", "horario", {"restablecer": True, "activo": False})
_aud = P._propia().execute("SELECT accion, detalle FROM auditoria ORDER BY id DESC LIMIT 1").fetchone()
ok(cod == 200 and ultimo_post()["cuerpo"] == {"restablecer": True} and "de fábrica" in _aud["detalle"], "volver al de fábrica viaja solo")
cod, _ = lr(MLR, "POST", "horario", {"activo": False}, entorno="test")
ok(cod == 200 and ultimo_post()["cuerpo"] == {"activo": False}, "apagarlo, en PRUEBA: sólo viaja `activo`")
FIJO = {"tipos": {"golden": {"exp": 0, "beat": 0, "exp_fijo": 1000, "beat_fijo": 1000, "estrellas": 100}}}
cod, _ = lr(MLR, "POST", "horario", {"tipos": {"golden": dict(FIJO["tipos"]["golden"], colado=7)}})
_aud = P._propia().execute("SELECT accion, detalle FROM auditoria ORDER BY id DESC LIMIT 1").fetchone()
ok(cod == 200 and ultimo_post()["cuerpo"] == FIJO and "golden +0/+0 % y +1000/+1000/+100 fijos" in _aud["detalle"],
   f"★ 31-dic: las cantidades fijas de Golden Time viajan y quedan en la auditoría ({_aud['detalle']})")
_faltan = {k: v for k, v in HORARIO["dias"].items() if k != "domingo"}
for mal, que in (({}, "vacío"), ({"activo": 1}, "activo no booleano"), ({"restablecer": "si"}, "restablecer con texto"),
                 ({"dias": _faltan}, "falta el domingo (quedaría sin bonos)"), ({"dias": dict(SEMANA, feriado=[])}, "un día que no existe"),
                 ({"dias": dict(SEMANA, lunes=[[12, 25, "exp"]])}, "hora 25"), ({"dias": dict(SEMANA, lunes=[["9:30", 12, "exp"]])}, "hora mal escrita"),
                 ({"dias": dict(SEMANA, lunes=[[True, 12, "exp"]])}, "hora booleana"), ({"dias": dict(SEMANA, lunes=[[1, 2]])}, "franja de dos"),
                 ({"dias": dict(SEMANA, lunes=[[1, 2, "<b>"]])}, "tipo raro"), ({"dias": dict(SEMANA, lunes=[[1, 2, "exp"]] * 49)}, "49 franjas"),
                 ({"tipos": {"exp": {"exp": -1, "beat": 0}}}, "porcentaje negativo"), ({"tipos": {"exp": {"exp": 50}}}, "falta un porcentaje"),
                 ({"tipos": {"exp": 50}}, "tipo sin porcentajes"),
                 ({"tipos": {"golden": {"exp": 0, "beat": 0, "estrellas": -1}}}, "estrellas negativas"), ({"tipos": []}, "tipos no es un objeto")):
    n = len(VISTO)
    cod, _ = lr(JEFA, "POST", "horario", mal)
    ok(cod == 400 and len(VISTO) == n, f"⟲ horario, {que}: 400 y no viaja ({cod})")

print("12 · ★ 11-dic los permisos de GM DENTRO del juego (el server del juego pregunta)")
callado(GE.poner_permisos, CO, P, JEFA, {"uid": MLR2, "juego": "loveritmo", "acciones": ["apodo"]})


def internos(uid, juego, ficha=FICHA):
    return callado(GE.permisos_internos, CO, P, uid, juego, ficha)


cod, d = internos(JEFA, "loveritmo")
ok(cod == 200 and d["uid"] == JEFA and d["admin"] is True and {"ver", "bots", "nivel", "borrar", "moneda"} <= set(d["acciones"])
   and "rcoin" not in d["acciones"] and "seguridad/ajustes" not in d["acciones"],
   f"ADMIN: todo lo del tipo del juego (con «borrar»), nada de R2Beat ({d.get('acciones')})")
cod, d = internos(MLR, "loveritmo")
ok(cod == 200 and d["admin"] is False and "bots" in d["acciones"] and "ver" in d["acciones"] and "borrar" not in d["acciones"],
   f"moderador con «bots»: base + lo suyo ({d.get('acciones')})")
ok(set(d) == {"uid", "admin", "acciones"} and "cupo" not in json.dumps(d), "sin cupos ni nada más")
cod, d = internos(MLR2, "loveritmo")
ok(cod == 200 and "bots" not in d["acciones"] and "apodo" in d["acciones"], f"⟲ moderador sin «bots»: no lo tiene ({d.get('acciones')})")
cod, d = internos(COMUN, "loveritmo")
ok(cod == 200 and d == {"uid": COMUN, "admin": False, "acciones": []}, "⟲ una cuenta común: nada")
cod, d = internos(MLR, "loveritmo-prueba")
ok(cod == 200 and "bots" in d["acciones"], "el pase de PRUEBA es la misma fila que el de PROD")
cod, d = internos(MLR, "r2beat2013")
ok(cod == 200 and d["acciones"] == [], "⟲ otro juego (no asignado): nada")
cod, d = internos(MGB, "loveritmo")
ok(cod == 200 and d["acciones"] == [], "⟲ el moderador de GunBound pregunta por Love Ritmo: nada")
cod, d = internos(VIEJO, "loveritmo")
ok(cod == 200 and d["acciones"] == [], "⟲ el moderador de formato viejo: nada")
for ficha, que in (("", "sin ficha"), ("otra-ficha", "con otra ficha")):
    cod, d = internos(MLR, "loveritmo", ficha)
    ok(cod == 404 and "acciones" not in d, f"⟲ {que}: 404")
_f = os.environ.pop("R2_CUENTAS_FICHA_INTERNA")
cod, _ = internos(MLR, "loveritmo")
os.environ["R2_CUENTAS_FICHA_INTERNA"] = _f
ok(cod == 404, "⟲ sin la variable en el Coordinador: 404")
for uid, juego, esperado, que in ((MLR, "no-existe", 404, "un juego inexistente"), (MLR, "", 404, "sin juego"),
                                  ("abc", "loveritmo", 400, "un uid con letras"), (True, "loveritmo", 400, "un uid booleano")):
    cod, _ = internos(uid, juego)
    ok(cod == esperado, f"⟲ {que}: {esperado} ({cod})")
# y por HTTP, como lo pide el juego (la ruta del portero, con y sin /cuentas)
srv = callado(P.servidor, 0)
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{srv.server_address[1]}"


def get(ruta, ficha=FICHA):
    import urllib.request
    import urllib.error
    req = urllib.request.Request(base + ruta, headers={"X-Ficha-Interna": ficha} if ficha else {})
    try:
        with urllib.request.urlopen(req, timeout=5) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


cod, d = callado(get, f"/cuentas/interno/permisos/{MLR}?juego=loveritmo-prueba")
ok(cod == 200 and d["uid"] == MLR and "bots" in d["acciones"], f"HTTP: GET /cuentas/interno/permisos/<uid>?juego= ({cod})")
cod, d = callado(get, f"/interno/permisos/{MLR2}?juego=loveritmo")
ok(cod == 200 and "bots" not in d["acciones"], "HTTP: también sin el prefijo /cuentas")
cod, _ = callado(get, f"/cuentas/interno/permisos/{MLR}?juego=loveritmo", ficha="")
ok(cod == 404, f"⟲ HTTP sin ficha: 404 ({cod})")
srv.shutdown()

juego_srv.shutdown()
P.cerrar_conexiones()
print()
print(("✘ %d FALLAS" % len(fallos)) if fallos else "✔ todo bien")
sys.exit(1 if fallos else 0)
