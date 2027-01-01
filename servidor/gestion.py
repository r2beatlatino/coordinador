# -*- coding: utf-8 -*-
"""gestion — ★ 20-nov-2026, FASE C del panel del Coordinador: la GESTIÓN de cada juego (tablero, fichas, acciones).

Eñeños: *«la gestión de X juego»* · y para los moderadores *«con cupo y permisos asignables para X acción también»*.

CÓMO
- El panel le habla al server del juego por la red de adentro, con la ficha interna: `R2_PANEL_GESTION` =
  «pase=http://…/api/interno/panel;…». En R2Beat esa puerta corre el PANEL VIEJO entero como un actor externo
  (`panel_admin.con_externo`): nada se reescribe, y su auditoría dice «coordinador:<login>».
- ⛔ LISTA CERRADA: sólo pasan las rutas de `RUTAS` (método + forma). Lo demás, 404 — también para un ADMIN.
- QUIÉN PUEDE QUÉ (lo decide el Coordinador, el juego sólo ejecuta):
    · ADMIN: todo lo de la lista, sin cupo.
    · MODERADOR con ese juego asignado: lo de BASE (mirar, avisar, echar, sacar el chat) + las acciones que un ADMIN le
      asignó para ESE juego (`ASIGNABLES`), cada una con su cupo si lo tiene (Rcoin, EXP).
    · moderador de formato viejo (sin juegos) o sin ese juego: nada.
- CUPOS: por moderador y por juego, en `portero.db` (`permisos_juego`). Se RESERVA antes de mandar (atómico: nunca
  pasa del cupo aunque mande dos a la vez) y se DEVUELVE si el juego dice que no. El moderador sólo SUMA o RESTA
  («poner» un valor fijo es de ADMIN: podría saltarse el cupo). Restar no gasta cupo.
- PRIVACIDAD: las IP y lo derivado de ellas sólo para ADMIN incluidos en R2_VEN_IPS (vacía = nadie).
  A un moderador nunca le llegan, aunque figure en la lista (`_SIN_PRIVADOS`).
- ★ 20-nov (Eñeños: «GunBound y EDA… haz ambos a la vez; cuando maduren se editarán sus secciones»): DOS TIPOS de
  servidor. «r2beat» = el panel viejo de R2Beat (`RUTAS`). «contrato1» = el CONTRATO común de los juegos nuevos
  (`documentacion/CONTRATO_PANEL.md`, `RUTAS_CONTRATO1`): capacidades, salud, conectados, buscar, ficha, aviso,
  echar y moneda. En `R2_PANEL_GESTION` el tipo va delante de la URL: «gunbound=contrato1:http://…/interno/panel».
  La acción asignable «moneda» lleva un cupo POR MONEDA (oro, cash…), guardado en `permisos_juego.monedas`.
- ★ 20-nov: la acción asignable «torneos» no tiene ruta acá: la usa `torneos.py` (su propia puerta del juego,
  `R2_PANEL_TORNEOS`). Se asigna como las demás, por moderador y por juego.
- ★ 21-nov (Eñeños: «quiero el permiso asignable» de restablecer contraseña): los permisos de TODA LA RED (la cuenta
  Eñeños, no un juego) van en la fila `juego = "_red"` de la misma tabla. Hoy: «clave» (portero.admin_restablecer_clave,
  nunca a una cuenta del equipo). `puede_red()` lo consulta.
"""
import hashlib
import json
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

TIMEOUT = 10

BASE = ("ver", "aviso", "echar", "mute")
# acción asignable -> (texto para el panel, cupo que gasta o None)
ASIGNABLES = {
    "rcoin": ("Dar o quitar Rcoin", "rcoin"),
    "exp": ("Dar o quitar EXP", "exp"),
    "item/dar": ("Dar ítems", None),
    "item/quitar": ("Quitar ítems", None),
    "apodo": ("Cambiar el apodo", None),
    "licencia": ("Cambiar la licencia", None),
    "gorila": ("Monedas gorila", None),
    "chat": ("Leer el chat público guardado", None),
    "moneda": ("Dar o quitar monedas del juego", "moneda"),     # ★ contrato1: con cupo por moneda
    "torneos": ("Manejar los torneos", None),                     # ★ 20-nov: torneos.py (crear, estados, la llave)
    "clave": ("Restablecer contraseña", None),                    # ★ 21-nov: de TODA LA RED (fila `_red`)
    # ★ 26-nov: lo de Hysteria en R2Beat 2013 — los eventos del antitrampa central (revisar / descartar), qué cuentas
    #   comparten PC (la máquina / HWID) y perdonar una PC. Los INTERRUPTORES de los topes son de SOLO_ADMIN.
    "seguridad": ("Seguridad: antitrampa y PC compartidas", None),
    # ★ 27-nov (Eñeños: «la sección de cupones del panel viejo era muy confusa: escribir nombre o código del ítem, el
    #   ítem elegido, cuántos cupones y cuántos usos cada uno, sólo para ropa»). Sin Rcoin: `_cupon_de_ropa` rearma el
    #   pedido (un ítem, que sea ropa) — el juego ve al Coordinador como ADMIN y no le cobraría cupo a nadie.
    "cupones": ("Cupones de ropa: generar (una prenda, sin Rcoin)", None),
    # ★ 27-nov (Eñeños: «cuentas GM NPC desechables, de 1 solo uso, y sus acciones quedan registradas como que el
    #   moderador generó y usó la cuenta»). El juego (`gm_npc.py`) crea todo y devuelve la clave UNA vez.
    "gm_npc": ("Cuentas GM NPC: crear cuentas de una sesión (NPC en la sala, rates, campanas, anuncios)", None),
    # ★ 05-dic (Eñeños: «¿puede ser un permiso asignable?»): la pestaña «Eventos x2» del contenido — el horario bonus
    #   (EXP / RCoin x2 de TODO el server). Lo chequea `contenido.puede_horario`; el ADMIN lo tiene siempre.
    "horario_bonus": ("Eventos x2: cambiar el horario bonus (EXP y RCoin de todo el server)", None),
    # ★ 11-dic (Eñeños: «el panel viejo tenía gestión de círculos… para ver si hacen trampa donándose con cuentas nuevas o
    #   revertir la EXP de círculo por donación con base a trampa»). MIRAR los círculos es de BASE («ver»); quitar la EXP
    #   que donaron unos jugadores y tocar la imagen del círculo se asignan. Rutas del juego: `panel_admin.circulo*`.
    "circulos": ("Círculos: quitar la EXP que donaron cuentas tramposas", None),
    "circulo/imagen": ("Círculos: quitar o bloquear la imagen de un círculo", None),
    # ★ 11-dic (Love Ritmo, contrato1): el nivel del personaje (sin cupo: no suma EXP de a poco, la acomoda al rango
    #   del nivel) y los bots de una sala (la sala tiene que estar en la sala de espera; el juego lo controla).
    "nivel": ("Cambiar el nivel", None),
    "bots": ("Poner o sacar bots en una sala", None),
    # ★ 12-dic (Eñeños: «necesito que puedan aprobar como permiso administrable en Love Bit»): decidir las invitaciones
    #   anticipadas de ese juego. Antes venía con el juego asignado; ahora se asigna (el ADMIN lo tiene siempre). No es
    #   del servidor del juego: lo chequea `lanzamientos.decidir` con `puede_invitaciones`.
    "invitaciones": ("Aprobar o rechazar invitaciones anticipadas", None),
    # ★ 15-dic (Love Bit, contrato1): el horario semanal de bonos de EXP y Beat. Mueve la economía de TODO el server,
    #   como «horario_bonus» en R2Beat; es otra acción porque viaja por la puerta del contrato (`POST horario`).
    "horario": ("Cambiar el horario de bonos (EXP y Beat de todo el server)", None),
}
# ★ 26-nov: acciones que NO se asignan: sólo un ADMIN (el permiso no existe para un moderador).
SOLO_ADMIN = {"seguridad/ajustes": "Cambiar los interruptores de seguridad (topes por PC / IP, baneo por PC)",
              # ★ 28-nov (Eñeños: «una pastilla "Permitido" para marcar X y mandarlo a la sección "Permitido"»):
              #   permitir vale PARA TODOS (esa dll deja de vigilarse en todas las cuentas) ⇒ sólo ADMIN
              "seguridad/permitir": "Permitir algo del antitrampa para todos (una dll, un módulo…) y quitar el permiso",
              # ★ 29-nov (Eñeños: «switches activar desactivar castigos de exp rcoin … sancionar o ignorar»): prender o
              #   apagar un castigo vale para TODOS los jugadores, y sancionar suma faltas / banea ⇒ sólo ADMIN
              "seguridad/castigos": "Prender y apagar los castigos de EXP y Rcoin del antitrampa (para todos)",
              "seguridad/sancionar": "Sancionar desde Seguridad (falta, advertencia, suspensión, baneo)",
              # ★ 04-dic (Eñeños: «quisiera que fuera un "dar un ítem" global» · «a los jugadores que han estado activos
              #   hasta 1 mes antes»): le da el ítem a TODOS los personajes activos ⇒ sólo ADMIN. El juego lo hace en un
              #   hilo (`regalo_global.py`) y contesta enseguida: el panel mira el avance con GET.
              "item/dar_todos": "Dar un ítem a todos los jugadores activos (R2Beat 2013)",
              # ★ 11-dic (Love Ritmo, contrato1): borrar un personaje (la cuenta queda). El juego pide el apodo actual
              #   como confirmación ⇒ sólo ADMIN. ★ 11-dic (ranuras): del lado del juego ahora ARCHIVA (no se pierde
              #   nada: libera la ranura y el nombre); la misma acción mira los archivados y los RESTAURA
              "borrar": "Archivar un personaje y restaurarlo (no se pierde nada)"}
# lo de SOLO_ADMIN que tiene cada tipo de servidor (para `permisos_internos`: lo que un ADMIN puede en ESE juego)
SOLO_ADMIN_DE = {"r2beat": ("seguridad/ajustes", "seguridad/permitir", "seguridad/castigos", "seguridad/sancionar",
                            "item/dar_todos"),
                 "contrato1": ("borrar",)}
RED = "_red"                       # la «fila» de los permisos de toda la red (la cuenta Eñeños, no un juego)
ASIGNABLES_RED = ("clave",)
# lo que se puede asignar en cada tipo de servidor
ASIGNABLES_DE = {"r2beat": ("rcoin", "exp", "item/dar", "item/quitar", "apodo", "licencia", "gorila", "chat", "torneos",
                            "seguridad", "cupones", "gm_npc", "horario_bonus", "circulos", "circulo/imagen"),
                 # ★ 11-dic: lo que se asigna en un juego del contrato. El panel muestra sólo lo que CADA juego declara
                 #   en `capacidades.acciones` (GunBound y EDA, hoy sólo «moneda»; Love Ritmo, todo esto)
                 "contrato1": ("moneda", "nivel", "apodo", "item/dar", "item/quitar", "bots", "invitaciones",
                               "horario")}
_MONEDA_ID = re.compile(r"^[a-z0-9_]{1,20}$")
CUPOS = ("rcoin", "exp")
CUPO_MAX = 100_000_000

_N = r"\d{1,12}"
_EV = r"[0-9a-f]{8,64}"              # ★ 26-nov: el id de un evento del antitrampa central
# (método, regex de la ruta) -> acción que pide
RUTAS = [
    ("GET", r"salud", "ver"),
    ("GET", r"conectados", "ver"),
    ("GET", r"salas", "ver"),
    ("GET", r"usuarios", "ver"),
    ("GET", rf"usuario/{_N}", "ver"),
    ("GET", rf"usuario/{_N}/historia", "ver"),
    ("GET", rf"usuario/{_N}/dia", "ver"),
    ("GET", r"catalogo", "ver"),
    ("GET", r"muteos", "ver"),
    ("GET", r"alertas", "ver"),
    ("GET", r"chat", "chat"),
    ("POST", r"aviso", "aviso"),
    ("POST", rf"usuario/{_N}/echar", "echar"),
    ("POST", rf"usuario/{_N}/mute", "mute"),
    ("POST", rf"usuario/{_N}/desmute", "mute"),
    ("POST", rf"usuario/{_N}/rcoin", "rcoin"),
    ("POST", rf"usuario/{_N}/exp", "exp"),
    ("POST", rf"usuario/{_N}/item/dar", "item/dar"),
    ("POST", rf"usuario/{_N}/item/quitar", "item/quitar"),
    ("POST", rf"usuario/{_N}/apodo", "apodo"),
    ("POST", rf"usuario/{_N}/licencia", "licencia"),
    ("POST", rf"usuario/{_N}/gorila", "gorila"),
    # ★ 26-nov: la SEGURIDAD (servidor/seguridad_panel.py del juego)
    ("GET", r"seguridad", "seguridad"),
    ("GET", r"seguridad/eventos", "seguridad"),
    ("GET", rf"usuario/{_N}/maquinas", "seguridad"),
    ("POST", rf"seguridad/evento/{_EV}", "seguridad"),
    ("POST", rf"usuario/{_N}/maquina/perdonar", "seguridad"),
    ("POST", r"seguridad/ajustes", "seguridad/ajustes"),
    # ★ 28-nov: LO PERMITIDO (seguridad_panel.permitir / quitar_permiso del juego)
    ("GET", r"seguridad/permitidos", "seguridad"),
    ("POST", rf"seguridad/permitir/{_EV}", "seguridad/permitir"),
    ("POST", r"seguridad/permitido/quitar", "seguridad/permitir"),
    # ★ 29-nov: EL REDISEÑO de Seguridad — los castigos en vivo, los jugadores con su falta, sancionar / ignorar,
    #   la nota de lo permitido y el historial con «Deshacer» (lo de un ADMIN, el juego sólo deja que lo deshaga un ADMIN)
    ("POST", r"seguridad/castigos", "seguridad/castigos"),
    ("GET", r"seguridad/jugadores", "seguridad"),
    ("POST", rf"seguridad/jugador/{_EV}/ignorar", "seguridad"),
    ("POST", rf"seguridad/jugador/{_EV}/sancionar", "seguridad/sancionar"),
    ("POST", r"seguridad/permitido/nota", "seguridad/permitir"),
    ("GET", r"seguridad/historial", "seguridad"),
    ("POST", rf"seguridad/deshacer/{_N}", "seguridad"),
    # ★ 27-nov: los CUPONES DE ROPA (cupon.py del juego, por su panel: `cupones`). El POST lo rearma `_cupon_de_ropa`.
    ("GET", r"cupones", "cupones"),
    ("POST", r"cupones", "cupones"),
    # ★ 27-nov: quién lo canjeó y CANCELAR (apagar) / reactivar — por la `ref` del cupón, no por su código (`_cupon_ref`)
    ("GET", r"cupones/canjes", "cupones"),
    ("POST", r"cupones/cancelar", "cupones"),
    # ★ 27-nov: las cuentas GM NPC (gm_npc.py del juego). El POST lo rearma `_gm_npc`.
    ("GET", r"gmnpc", "gm_npc"),
    ("POST", r"gmnpc", "gm_npc"),
    ("POST", r"gmnpc/cerrar", "gm_npc"),
    # ★ 04-dic: «Dar un ítem» A TODOS los activos (regalo_global.py del juego) — SOLO_ADMIN
    ("GET", r"regalo_global", "item/dar_todos"),
    ("POST", r"regalo_global", "item/dar_todos"),
    # ★ 11-dic: los CÍRCULOS (panel_admin.circulos_panel / circulo_panel / quitar_aporte / imagen_circulo del juego).
    #   Los POST los rearma `_circulo` (sólo los campos que el juego entiende). La imagen: `logo_circulo`.
    ("GET", r"circulos", "ver"),
    ("GET", rf"circulo/{_N}", "ver"),
    ("POST", rf"circulo/{_N}/quitar_aporte", "circulos"),
    ("POST", rf"circulo/{_N}/imagen", "circulo/imagen"),
]
_RUTAS = [(m, re.compile(r"^" + p + r"$"), a) for m, p, a in RUTAS]
_ID = r"[A-Za-z0-9_.-]{1,40}"
RUTAS_CONTRATO1 = [
    ("GET", r"capacidades", "ver"),
    ("GET", r"salud", "ver"),
    ("GET", r"conectados", "ver"),
    ("GET", r"buscar", "ver"),
    ("GET", rf"ficha/{_ID}", "ver"),
    ("POST", r"aviso", "aviso"),
    ("POST", r"echar", "echar"),
    ("POST", r"moneda", "moneda"),
    # ★ 11-dic: lo que agregó Love Ritmo (su `documentacion/PANEL.md`). Un juego que no lo tiene contesta 404 y el panel
    #   no lo muestra (sólo usa lo que el juego declara en `capacidades.acciones`). Los cuerpos se rearman (`_cuerpo_c1`).
    ("GET", r"salas", "ver"),                    # {filas: [{sala, nombre, modo, jugadores, espectadores, bots, …}]}
    ("GET", r"catalogo", "ver"),                 # ?q=&parte=&id= → {filas: [{item_sn, nombre, parte, genero, cuerpo}]}
    ("POST", r"nivel", "nivel"),                 # {id, nivel}
    ("POST", r"apodo", "apodo"),                 # {id, apodo}
    ("POST", r"cuerpo", "apodo"),                # {id, forma} (si el juego declara «cuerpo»)
    ("POST", r"borrar", "borrar"),               # {id, confirmar: <apodo actual>} — SOLO_ADMIN. El juego ARCHIVA
    # ★ 11-dic (ranuras): los ARCHIVADOS de una persona y restaurar uno — SOLO_ADMIN (la acción «borrar»)
    ("GET", r"archivados", "borrar"),            # ?enenos_id= → {filas: [{id, nick, sexo, nivel, archivado, quien, motivo}]}
    ("POST", r"restaurar", "borrar"),            # {id, ranura}
    ("POST", r"bots", "bots"),                   # {sala, cantidad, precision?}
    ("POST", r"item/dar", "item/dar"),           # {id, item_sn, dias?}
    ("POST", r"item/quitar", "item/quitar"),     # {id, uid}
    ("POST", r"ropa/poner", "item/dar"),         # {id, uids: [...]} — vestirlo con lo que ya tiene
    # ★ 15-dic: el HORARIO DE BONOS (Love Bit, su `documentacion/PANEL.md`). Mirarlo es de BASE; el cuerpo: `_horario_c1`
    ("GET", r"horario", "ver"),
    ("POST", r"horario", "horario"),             # {activo?, tipos?, dias?} o {restablecer: true}
]
_RUTAS_DE = {"r2beat": _RUTAS, "contrato1": [(m, re.compile(r"^" + p + r"$"), a) for m, p, a in RUTAS_CONTRATO1]}
_SIN_PRIVADOS = frozenset({"ip", "ips", "login", "username", "misma_ip", "comparte_ip", "correo", "email", "geoip"})
# ★ 23-nov (Eñeños: «que nadie pueda ver las IP… sólo yo»): a un ADMIN fuera de R2_VEN_IPS se le sacan SÓLO las IP
#   y lo que sale de ellas (misma_ip, comparte_ip…: todo campo con «ip» como palabra). Login y correo los sigue viendo.
_SOLO_IPS = frozenset({"ip", "ips", "geoip"})

ESQUEMA = """
CREATE TABLE IF NOT EXISTS permisos_juego (
    uid        INTEGER NOT NULL,          -- el Eñeños ID del moderador
    juego      TEXT NOT NULL,             -- el id del catálogo (r2beat2013, gunbound…)
    acciones   TEXT NOT NULL DEFAULT '[]',
    cupo_rcoin INTEGER NOT NULL DEFAULT 0,
    cupo_exp   INTEGER NOT NULL DEFAULT 0,
    dado_rcoin INTEGER NOT NULL DEFAULT 0,
    dado_exp   INTEGER NOT NULL DEFAULT 0,
    cambiado   TEXT,
    quien      TEXT,
    monedas    TEXT NOT NULL DEFAULT '{}',   -- ★ contrato1: {"oro": {"cupo": n, "dado": n}, …}
    PRIMARY KEY (uid, juego)
);
"""
_tabla_ok = set()
_lock = threading.Lock()


def _con(P):
    c = P._propia()
    if id(c) not in _tabla_ok:
        c.executescript(ESQUEMA)
        if "monedas" not in {r[1] for r in c.execute("PRAGMA table_info(permisos_juego)")}:   # (la tabla del 20-nov)
            c.execute("ALTER TABLE permisos_juego ADD COLUMN monedas TEXT NOT NULL DEFAULT '{}'")
            c.commit()
        _tabla_ok.add(id(c))
    return c


# ── la red de adentro ─────────────────────────────────────────────────────────────────────────────
def fuentes():
    """{pase: (tipo, url)}. «pase=http://…» = el panel viejo de R2Beat · «pase=contrato1:http://…» = el contrato."""
    out = {}
    for parte in (os.environ.get("R2_PANEL_GESTION") or "").split(";"):
        if "=" in parte:
            p, u = parte.split("=", 1)
            u = u.strip()
            tipo = "r2beat"
            if u.startswith("contrato1:"):
                tipo, u = "contrato1", u[len("contrato1:"):]
            if p.strip() and u.startswith(("http://", "https://")):
                out[p.strip()] = (tipo, u.rstrip("/"))
    return out


def tipo_de(CO, P, jid):
    """El tipo de servidor de ese juego («r2beat» / «contrato1»), o None si ningún servidor suyo se gestiona."""
    for p, (tipo, _u) in fuentes().items():
        if CO.juego_de_pase(P, p) == jid:
            return tipo
    return None


def _http(url, ruta, query, cuerpo, quien, admin):
    ficha = (os.environ.get("R2_CUENTAS_FICHA_INTERNA") or "").strip()
    if not ficha:
        return 503, {"error": "Falta la ficha interna: este servidor no se puede gestionar."}
    cab = {"X-Ficha-Interna": ficha, "X-Coordinador-Quien": quien, "X-Coordinador-Admin": "1" if admin else "0",
           "User-Agent": "enenos-coordinador", "Content-Type": "application/json"}
    datos = None
    if cuerpo is not None:
        cab["X-R2"] = "1"
        datos = json.dumps(cuerpo, ensure_ascii=False).encode("utf-8")
    full = url + "/" + ruta + (("?" + urllib.parse.urlencode(query)) if query else "")
    try:
        with urllib.request.urlopen(urllib.request.Request(full, data=datos, headers=cab), timeout=TIMEOUT) as r:
            return r.status, json.loads(r.read(8 << 20).decode("utf-8") or "{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read(65536).decode("utf-8") or "{}")
        except ValueError:
            return e.code, {"error": f"El servidor del juego contestó {e.code}."}
    except (OSError, ValueError):
        return 503, {"error": "El servidor del juego no contesta ahora. Pruebe en un rato."}


# ★ 11-dic: los juegos que publican sus personajes en el launcher (`GET personajes?enenos_id=` por su puerta contrato1),
#   y los que además dejan que el JUGADOR archive uno suyo (`POST personajes/archivar`). Listas cerradas.
PERSONAJES_LAUNCHER = ("r2beat-moderno", "loveritmo")
ARCHIVAR_LAUNCHER = ("loveritmo",)


def _fuente_launcher(jid, entorno, lista, no_esta="este juego no tiene personajes en el launcher"):
    """-> ((tipo, url), pase, None) o (None, None, (código, error)). El pase de test es «<jid>-prueba»."""
    if jid not in lista:
        return None, None, (404, {"error": no_esta})
    if entorno not in ("live", "test"):
        return None, None, (400, {"error": "entorno: live o test"})
    pase = jid + ("-prueba" if entorno == "test" else "")
    fuente = fuentes().get(pase)
    if not fuente or fuente[0] != "contrato1":
        return None, None, (503, {"error": "el servidor de ese juego todavía no publica sus personajes"})
    return fuente, pase, None


def personajes_launcher(uid, jid, entorno="live"):
    """Personajes de la cuenta autenticada; contrato público cerrado, sin datos del panel.
    ★ 11-dic: también Love Ritmo, y `ranura` (1..maximo) cuando el juego la manda."""
    fuente, _pase, mal = _fuente_launcher(jid, entorno, PERSONAJES_LAUNCHER)
    if mal:
        return mal
    fallo = 502, {"error": "no pudimos traer tus personajes"}
    try:
        cod, datos = _http(fuente[1], "personajes", {"enenos_id": uid}, None, f"launcher:{uid}", False)
    except (OSError, ValueError, TypeError):
        return fallo
    if cod != 200 or not isinstance(datos, dict):
        return fallo
    maximo, filas = datos.get("maximo"), datos.get("personajes")
    if type(maximo) is not int or not 0 <= maximo <= 8 or not isinstance(filas, list) or len(filas) > maximo:
        return fallo
    personajes, ranuras = [], set()
    campos = ("id", "nick", "sexo", "nivel", "conectado")
    for p in filas:
        if (not isinstance(p, dict) or any(k not in p for k in campos)
                or type(p["id"]) is not int or not isinstance(p["nick"], str) or len(p["nick"]) > 24
                or p["sexo"] not in ("m", "f", None)
                or (p["nivel"] is not None and (type(p["nivel"]) is not int or p["nivel"] < 0))
                or type(p["conectado"]) is not bool):
            return fallo
        fila = {k: p[k] for k in campos}
        if "ranura" in p:            # ★ 11-dic: la casilla del launcher; una ranura mala o repetida cierra todo (502)
            r = p["ranura"]
            if type(r) is not int or not 1 <= r <= maximo or r in ranuras:
                return fallo
            ranuras.add(r)
            fila["ranura"] = r
        if "apariencia" in p:
            fila["apariencia"] = _apariencia(p["apariencia"])
        personajes.append(fila)
    return 200, {"ok": True, "personajes": personajes, "maximo": maximo}


def archivar_launcher(P, uid, jid, pid, entorno="live", ahora=None):
    """★ 11-dic · el JUGADOR archiva uno de SUS personajes desde el launcher (Bearer; la ruta está en `portero.py`).
    Archivar no borra nada en el juego: libera la ranura y el nombre (un ADMIN lo puede restaurar desde el panel).
    Al juego viaja SÓLO el Eñeños ID de la sesión y el id del personaje; él contesta 404 si no es de esa persona y 409
    si no se puede (conectado, pareja, anillo, Fam): esos dos llegan tal cual. Freno por cuenta y auditoría."""
    fuente, pase, mal = _fuente_launcher(jid, entorno, ARCHIVAR_LAUNCHER,
                                         "en este juego no se archivan personajes desde el launcher")
    if mal:
        return mal
    if not isinstance(pid, str) or not re.fullmatch(r"[0-9]{1,12}", pid):
        return 400, {"error": "ese personaje no existe"}
    ahora = time.time() if ahora is None else ahora
    freno = [f"archivar:u:{int(uid)}"]
    if P._frenado(freno, ahora):
        return 429, {"error": "Demasiados intentos. Espera unos minutos."}
    P._anotar_fallo(freno, ahora)             # (cuenta CADA pedido que llega hasta acá, no sólo los que fallan)
    if P.estado_r2beat(uid) != "ok":
        return 403, {"error": "Esta cuenta ya no puede entrar."}
    if P.baneo_vigente(uid, pase, ahora):
        return 403, {"error": "Tu cuenta está suspendida en este juego."}
    fallo = 502, {"error": "no pudimos archivar tu personaje"}
    try:
        cod, datos = _http(fuente[1], "personajes/archivar", None, {"enenos_id": int(uid), "id": int(pid)},
                           f"launcher:{uid}", False)
    except (OSError, ValueError, TypeError):
        return fallo
    if cod in (404, 409):
        err = datos.get("error") if isinstance(datos, dict) else None
        if not isinstance(err, str) or not err.strip():
            err = "ese personaje no existe" if cod == 404 else "ese personaje no se puede archivar ahora"
        return cod, {"error": err.strip()[:300]}
    if cod != 200 or not isinstance(datos, dict) or datos.get("ok") is not True:
        return fallo
    try:
        P._auditar(f"launcher:{int(uid)}", "launcher · archivar personaje", int(uid), pase,
                   f"personaje #{int(pid)} · lo archivó el jugador desde el launcher")
    except Exception as e:                              # noqa: BLE001 — ya está archivado: no se le miente al jugador
        P._log(f"⚠ auditoría de archivar (launcher:{uid}, {pase}, #{pid}): {e!r}")
    return 200, {"ok": True}


def _entero(v, hasta=2 ** 31 - 1):
    return type(v) is int and 0 <= v <= hasta


def _apariencia(a):
    """★ 23-nov: lo que lleva puesto el personaje, para el MUÑECO del launcher (como el del R2Beat 2013).
    Sólo pasan estos campos y estos tipos; si algo no cierra, null (el launcher muestra el arte en vez del muñeco)."""
    if not isinstance(a, dict) or not _entero(a.get("cuerpo")) or a.get("sexo") not in ("m", "f"):
        return None
    partes = a.get("partes")
    if not isinstance(partes, list) or len(partes) > 32:
        return None
    limpias = []
    for x in partes:
        if not isinstance(x, dict) or not _entero(x.get("id")) or not (x.get("pestana") is None or _entero(x["pestana"])):
            return None
        limpias.append({"id": x["id"], "pestana": x.get("pestana")})
    extra = {k: a.get(k) for k in ("mascota", "alas")}
    if any(v is not None and not _entero(v) for v in extra.values()):
        return None
    return {"cuerpo": a["cuerpo"], "sexo": a["sexo"], "partes": limpias, **extra}


def echar_de_los_juegos(eid, pases, quien, motivo=""):
    """★ 21-nov (Eñeños: «banear no desconecta al usuario»): el baneo vive en Cuenta Eñeños (no le da más pases), pero
    el que YA estaba adentro seguía jugando hasta salir. Después de banear, en cada server baneado que se gestiona se
    buscan los personajes de ESA persona (por su Eñeños ID) y se echa a los que están conectados — con el mismo
    «echar» del panel (R2Beat: `usuarios?q=` + `usuario/N/echar`; contrato: `buscar?q=` + `echar {id}`).
    -> {pase: cuántos echó | "no contesta"}. Los pases sin gestión se saltean (nada que echar)."""
    eid = int(eid)
    fu = fuentes()
    out = {}
    for p in pases:
        if p not in fu:
            continue
        tipo, url = fu[p]
        ruta_b = "usuarios" if tipo == "r2beat" else "buscar"
        cod, d = _http(url, ruta_b, {"q": str(eid)}, None, quien, True)
        if cod != 200:
            out[p] = "no contesta"
            continue
        n = 0
        for f in (d.get("filas") or []) if isinstance(d, dict) else []:
            if not isinstance(f, dict) or f.get("enenos_id") != eid or not f.get("conectado"):
                continue
            if tipo == "r2beat":
                c2, _ = _http(url, f"usuario/{int(f.get('uid') or 0)}/echar", None, {"motivo": str(motivo)[:200]}, quien, True)
            else:
                c2, _ = _http(url, "echar", None, {"id": f.get("id"), "motivo": str(motivo)[:200]}, quien, True)
            n += c2 == 200
        out[p] = n
    return out


def _sin_ips(v):
    """Lo que ve un ADMIN que no está en R2_VEN_IPS: todo menos las IP (y lo derivado de ellas)."""
    return _limpiar(v, _SOLO_IPS)


def puede_ver_ips(P, viewer):
    """Sólo ADMIN de la lista de Eñeños-ID. Se consulta el entorno en cada pedido."""
    autorizados = {u.strip().lstrip("0") for u in (os.environ.get("R2_VEN_IPS") or "").split(",")
                   if re.fullmatch(r"[0-9]+", u.strip())}
    return P.rol_de(viewer) == "admin" and str(int(viewer)) in autorizados


def _campo_privado(k, claves=_SIN_PRIVADOS):
    return bool(claves.intersection(re.split(r"[^a-z0-9]+", str(k).lower())))


def _limpiar(v, claves=_SIN_PRIVADOS):
    """Saca lo privado (IP, login…) de una respuesta, en cualquier nivel."""
    if isinstance(v, dict):
        # También variantes como ultima_ip, comparten_ip o misma_ip_total: ni el contador se entrega.
        return {k: _limpiar(x, claves) for k, x in v.items() if not _campo_privado(k, claves)}
    if isinstance(v, list):
        # contrato1 también muestra pares {nombre, valor} en campos/detalle.
        return [_limpiar(x, claves) for x in v if not (isinstance(x, dict) and "valor" in x
                                                       and _campo_privado(x.get("nombre", ""), claves))]
    return v


# ── permisos ──────────────────────────────────────────────────────────────────────────────────────
def _juego_ok(CO, P, viewer, jid):
    return P.rol_de(viewer) is not None and any(j["id"] == jid for j in CO.visibles(P, viewer))


def _monedas_de(r):
    try:
        m = json.loads(r["monedas"] or "{}") if r is not None else {}
    except (ValueError, IndexError, KeyError):
        m = {}
    return {k: {"cupo": int(v.get("cupo") or 0), "dado": int(v.get("dado") or 0)}
            for k, v in (m.items() if isinstance(m, dict) else []) if _MONEDA_ID.match(str(k)) and isinstance(v, dict)}


def permisos(P, viewer, jid):
    """{rol, acciones: [...], cupos: {rcoin: {cupo, dado, queda}, exp: …, "moneda:oro": …}} de esa cuenta en ese juego."""
    rol = P.rol_de(viewer)
    if rol == "admin":
        return {"rol": "admin", "acciones": list(BASE) + list(ASIGNABLES) + list(SOLO_ADMIN), "cupos": None, "poner": True}
    mios = P.juegos_de_moderador(viewer) if rol == "moderador" else None
    if rol != "moderador" or mios is None or jid not in mios:
        return {"rol": rol, "acciones": [], "cupos": None, "poner": False}
    r = _con(P).execute("SELECT * FROM permisos_juego WHERE uid = ? AND juego = ?", (int(viewer), jid)).fetchone()
    extra = [a for a in json.loads(r["acciones"]) if a in ASIGNABLES] if r else []
    cupos = {k: {"cupo": int(r[f"cupo_{k}"]) if r else 0, "dado": int(r[f"dado_{k}"]) if r else 0} for k in CUPOS}
    cupos.update({f"moneda:{k}": v for k, v in _monedas_de(r).items()})
    for c in cupos.values():
        c["queda"] = max(0, c["cupo"] - c["dado"])
    return {"rol": "moderador", "acciones": list(BASE) + extra, "cupos": cupos, "poner": False}


def puede_invitaciones(CO, P, uid, pase):
    """★ 12-dic: ¿esta cuenta del equipo decide las invitaciones de ese juego (`pase` = la clave del lanzamiento)? ADMIN
    siempre. MODERADOR: el juego tiene que estar asignado y, si en ese tipo de servidor «invitaciones» se asigna, tener el
    permiso. Un juego sin gestión en el Coordinador sigue como antes (alcanza con tenerlo asignado)."""
    rol = P.rol_de(uid)
    if rol == "admin":
        return True
    if rol is None or not P.puede_en(uid, pase):
        return False
    jid = CO.juego_de_pase(P, pase)
    tipo = tipo_de(CO, P, jid) if jid else None
    if not tipo or "invitaciones" not in ASIGNABLES_DE.get(tipo, ()):
        return True
    return "invitaciones" in permisos(P, uid, jid)["acciones"]


def puede_red(P, uid, accion):
    """★ 21-nov: ¿esta cuenta del equipo puede `accion` de toda la red? ADMIN siempre; MODERADOR si se la asignaron."""
    rol = P.rol_de(uid)
    if rol == "admin":
        return True
    if rol != "moderador" or accion not in ASIGNABLES_RED or P.juegos_de_moderador(uid) is None:
        return False
    r = _con(P).execute("SELECT acciones FROM permisos_juego WHERE uid = ? AND juego = ?", (int(uid), RED)).fetchone()
    try:
        return bool(r) and accion in json.loads(r["acciones"])
    except ValueError:
        return False


def _pide(metodo, ruta, tipo="r2beat"):
    for m, rx, accion in _RUTAS_DE.get(tipo, ()):
        if m == metodo and rx.match(ruta):
            return accion
    return None


def _cupo_de(accion, cuerpo):
    """(cupo, cuánto gasta) de ese pedido, o (None, 0). Sólo SUMAR gasta (restar no)."""
    k = (ASIGNABLES.get(accion) or (None, None))[1]
    if not k:
        return None, 0
    if k == "moneda":                                    # ★ contrato1: {id, moneda, cantidad}
        mid = str(cuerpo.get("moneda") or "")
        if not _MONEDA_ID.match(mid):
            return "moneda:?", 0
        k, campo = f"moneda:{mid}", "cantidad"
    else:
        campo = "valor"
    try:
        v = int(cuerpo.get(campo))
    except (TypeError, ValueError, AttributeError):
        return k, 0
    return k, max(0, v)


def _reservar(P, uid, jid, k, n):
    """Suma `n` a lo dado SI entra en el cupo (en una sola sentencia: dos pedidos a la vez no lo pasan)."""
    if k.startswith("moneda:"):
        return _reservar_moneda(P, uid, jid, k[7:], n)
    with _lock:
        c = _con(P)
        cur = c.execute(f"UPDATE permisos_juego SET dado_{k} = dado_{k} + ? WHERE uid = ? AND juego = ? "
                        f"AND dado_{k} + ? <= cupo_{k}", (n, int(uid), jid, n))
        c.commit()
        return cur.rowcount == 1


def _reservar_moneda(P, uid, jid, mid, n, devolver=False):
    """El cupo de UNA moneda vive en JSON: se lee, se mira y se escribe bajo el candado (un solo proceso)."""
    with _lock:
        c = _con(P)
        r = c.execute("SELECT monedas FROM permisos_juego WHERE uid = ? AND juego = ?", (int(uid), jid)).fetchone()
        if r is None:
            return False
        m = _monedas_de(r)
        if mid not in m:
            return False
        if devolver:
            m[mid]["dado"] = max(0, m[mid]["dado"] - n)
        elif m[mid]["dado"] + n > m[mid]["cupo"]:
            return False
        else:
            m[mid]["dado"] += n
        c.execute("UPDATE permisos_juego SET monedas = ? WHERE uid = ? AND juego = ?", (json.dumps(m), int(uid), jid))
        c.commit()
        return True


def _devolver(P, uid, jid, k, n):
    if k.startswith("moneda:"):
        _reservar_moneda(P, uid, jid, k[7:], n, devolver=True)
        return
    with _lock:
        c = _con(P)
        c.execute(f"UPDATE permisos_juego SET dado_{k} = MAX(0, dado_{k} - ?) WHERE uid = ? AND juego = ?", (n, int(uid), jid))
        c.commit()


# ── el pedido ─────────────────────────────────────────────────────────────────────────────────────
CUPONES_MAX = 1000                   # por tanda (el tope de `cupon.GENERAR_MAX` del juego)
CUPON_USOS_MAX = 1000
DURACION = {"P7": 7, "P30": 30, "P365": 365, "PI": 0}       # los plazos de la tienda → días del cupón (0 = permanente)
# ★ 27-nov · qué es ROPA (la «familia» del catálogo del juego, shop_catalog): las prendas (wardrobe_*: pelo, arriba,
#   abajo, zapatos, mano, cara, look de pareja), los trajes de cuerpo entero y los accesorios de cabeza. Mascotas, auras,
#   anillos, tarjetas, slots, monturas, poses y lo que se gasta, NO.
ROPA_FAMILIAS = ("fullset", "head_accessory")


def es_ropa(fila):
    f = str((fila or {}).get("familia") or "")
    return f.startswith("wardrobe_") or f in ROPA_FAMILIAS


# ★ 27-nov (Eñeños: «que generar cupón incluya, aparte de ropa, la categoría del Excel collab que hemos fabricado»).
#   Los códigos salen del Excel (`exportar_colab.py` → `cupones_colab.json`, al lado de este archivo; ⛔ sólo números).
#   Tarjetas, slots, poses, auras, monturas, anillos, caras-ítem…: van por SUS plazos de la tienda; los de «uso único»
#   (PN: anillos, gemas), una unidad que no vence. Lo que se gasta por cargas (campanas, megáfonos), NO.
_COLAB = {"ruta": os.path.join(os.path.dirname(os.path.abspath(__file__)), "cupones_colab.json"), "fecha": None,
          "ids": frozenset()}


def colab_ids():
    """Los códigos collab (se relee si el archivo cambió). Sin archivo: ninguno (sólo ropa, como antes)."""
    try:
        f = os.path.getmtime(_COLAB["ruta"])
    except OSError:
        return frozenset()
    if f != _COLAB["fecha"]:
        try:
            with open(_COLAB["ruta"], encoding="utf-8") as fh:
                _COLAB["ids"] = frozenset(int(x) for x in json.load(fh).get("ids", []))
            _COLAB["fecha"] = f
        except (OSError, ValueError, TypeError):
            return _COLAB["ids"]
    return _COLAB["ids"]


def es_colab(fila):
    try:
        return int((fila or {}).get("id") or 0) in colab_ids()
    except (TypeError, ValueError):
        return False


GM_NPCS = ("king", "silver", "lindsey", "marie", "nari", "sue")


def _gm_npc(ruta, cuerpo):
    """★ 27-nov · el pedido de las cuentas GM NPC, REARMADO: crear lleva SÓLO el NPC (de la lista); cerrar, SÓLO el usn.
    -> (cuerpo, None) o (None, (código, error))."""
    if ruta == "gmnpc":
        npc = str(cuerpo.get("npc") or "").strip().lower()
        if npc not in GM_NPCS:
            return None, (400, {"error": "Elija uno de los NPC."})
        return {"npc": npc}, None
    usn = cuerpo.get("usn")
    if isinstance(usn, bool) or not isinstance(usn, int) or usn <= 0:
        return None, (400, {"error": "Falta la cuenta."})
    return {"usn": usn}, None


# ★ 27-nov (Eñeños: «que en los cupones salga quién los ha creado, más remarcado; que los demás no puedan ver por completo
#   el código del cupón pero sí su estado y nota; poder cancelar cupones no reclamados; los ya usados no desaparecen: van
#   a su categoría, con quién los usó»). El código ENTERO lo ven sólo quien lo creó y un ADMIN; los demás, tapado. Para
#   ver quién lo canjeó o cancelarlo no hace falta el código: viaja su `ref` (un resumen que no se puede dar vuelta), y
#   ACÁ se busca a qué cupón corresponde. ⛔ Todo se decide en el servidor: el navegador sólo recibe lo que puede ver.
def _cupon_ref(codigo):
    return hashlib.sha256(("cupon:" + str(codigo)).encode("utf-8")).hexdigest()[:16]


def _tapar(codigo):
    c = str(codigo)
    return c[:3] + "•" * max(4, len(c) - 3)


def _cupon_estado(c, ahora=None):
    """«por_canjear» · «usado» (se le acabaron los usos) · «cancelado» (apagado o vencido, sin acabarse)."""
    usos, usados = int(c.get("usos") or 0), int(c.get("usados") or 0)
    if usos and usados >= usos:
        return "usado"
    vence = c.get("vence")
    if not c.get("activo") or (vence and float(vence) <= (time.time() if ahora is None else ahora)):
        return "cancelado"
    return "por_canjear"


def _cupones_para(d, quien, admin):
    """La lista del juego, como la puede ver ESTE moderador: su `ref`, su estado, si es suyo, y el código tapado si no."""
    for c in (d.get("cupones") or []) if isinstance(d, dict) else []:
        mio = str(c.get("creador") or "") == quien
        c.update(ref=_cupon_ref(c.get("codigo", "")), estado=_cupon_estado(c), mio=mio, ve_codigo=bool(admin or mio),
                 _codigo=c.get("codigo", ""))                # (sólo para `_cupones_registro`: se saca antes de mandar)
        if not (admin or mio):
            c["codigo"] = _tapar(c.get("codigo", ""))
    return d


CUP_REGISTRO_CANJES = 20      # ★ 06-dic: de cuántos cupones usados (los más nuevos) se pregunta quién los canjeó


def _cupones_registro(url, d, quien, admin):
    """★ 06-dic (Eñeños: «que los cupones tengan un log más visible de quién los generó, quién generó de último, quién
    usó»). Con la lista que ya mandó el juego: la ÚLTIMA tanda (quién, cuándo, qué, cuántos códigos), cuántos generó cada
    uno, y los ÚLTIMOS CANJES (quién usó qué y cuándo). El juego dice quién canjeó cupón por cupón (`cupones/canjes`):
    se le pregunta por los CUP_REGISTRO_CANJES usados más nuevos, y a cada uno se le pega `canjeado_por`.
    ⛔ El código viaja sólo entre el Coordinador y el juego; al navegador, el cupón va con su `ref` (y tapado si no es suyo)."""
    cups = [c for c in (d.get("cupones") or []) if isinstance(c, dict)] if isinstance(d, dict) else []
    tandas = {}
    for c in cups:
        k = c.get("lote") or c.get("codigo")
        t = tandas.setdefault(k, {"creador": str(c.get("creador") or ""), "creado": c.get("creado") or 0,
                                  "codigos": 0, "premios": c.get("premios") or [], "rcoin": c.get("rcoin") or 0})
        t["codigos"] += 1
        if (c.get("creado") or 0) > (t["creado"] or 0):
            t["creado"] = c.get("creado")
    por_creador = {}
    for t in tandas.values():
        x = por_creador.setdefault(t["creador"], {"creador": t["creador"], "tandas": 0, "codigos": 0, "ultimo": 0})
        x["tandas"] += 1
        x["codigos"] += t["codigos"]
        x["ultimo"] = max(x["ultimo"], float(t["creado"] or 0))
    ultima = max(tandas.values(), key=lambda t: float(t["creado"] or 0), default=None)
    canjes = []
    usados = sorted((c for c in cups if int(c.get("usados") or 0) > 0), key=lambda c: -float(c.get("creado") or 0))
    for c in usados[:CUP_REGISTRO_CANJES]:
        cod, r = _http(url, "cupones/canjes", {"codigo": c.get("_codigo") or c.get("codigo", "")}, None, quien, admin)
        if cod != 200 or not isinstance(r, dict):
            continue
        filas = [x for x in (r.get("canjes") or []) if isinstance(x, dict)]
        c["canjeado_por"] = [{"apodo": str(x.get("apodo") or ""), "uid": int(x.get("uid") or 0), "cuando": x.get("cuando")}
                             for x in filas[:5]]
        p = (c.get("premios") or [{}])[0]
        for x in filas:
            canjes.append({"apodo": str(x.get("apodo") or ""), "uid": int(x.get("uid") or 0), "cuando": x.get("cuando"),
                           "ref": c.get("ref"), "creador": c.get("creador"), "item": p.get("nombre") or p.get("item"),
                           "dias": p.get("dias"), "rcoin": c.get("rcoin") or 0})
    canjes.sort(key=lambda x: -float(x.get("cuando") or 0))
    return {"ultima": ultima, "por_creador": sorted(por_creador.values(), key=lambda x: -x["ultimo"]),
            "canjes": canjes[:15], "de_cupones": min(len(usados), CUP_REGISTRO_CANJES), "usados": len(usados)}


def _cupones_por_ref(url, refs, quien, admin):
    """{ref: cupón del juego (con su código de verdad)} de los que están en la lista. -> (dict, None) o (None, error)."""
    cod, d = _http(url, "cupones", None, None, quien, admin)
    if cod != 200:
        return None, (cod, d)
    todos = {_cupon_ref(c.get("codigo", "")): c for c in (d.get("cupones") or [])}
    return {r: todos[r] for r in refs if r in todos}, None


def _cupon_cancelar(url, cuerpo, quien, admin):
    """POST cupones/cancelar {refs, accion: cancelar|reactivar} -> el `cupones/cambiar` del juego {codigos, accion}.
    Sólo los SUYOS (un ADMIN, cualquiera). Cancelar = apagar uno que todavía se puede canjear (no se borra: queda en
    «Cancelados» con su historial); reactivar = prender uno apagado que no se acabó ni venció."""
    accion = str(cuerpo.get("accion") or "")
    refs = [str(r) for r in (cuerpo.get("refs") or []) if isinstance(r, str) and re.fullmatch(r"[0-9a-f]{16}", r)][:200]
    if accion not in ("cancelar", "reactivar") or not refs:
        return None, (400, {"error": "Elija qué cupones y si cancelarlos o reactivarlos."})
    cups, mal = _cupones_por_ref(url, refs, quien, admin)
    if mal:
        return None, mal
    if len(cups) != len(set(refs)):
        return None, (404, {"error": "Algún cupón ya no está en la lista."})
    if not admin and any(str(c.get("creador") or "") != quien for c in cups.values()):
        return None, (403, {"error": "Sólo puede cancelar o reactivar los cupones que creó usted."})
    quiere = "por_canjear" if accion == "cancelar" else "cancelado"
    if any(_cupon_estado(c) != quiere or (accion == "reactivar" and c.get("vence") and float(c["vence"]) <= time.time())
           for c in cups.values()):
        return None, (400, {"error": "Sólo se cancela lo que todavía se puede canjear, y sólo se reactiva lo cancelado "
                                     "que no venció ni se acabó."})
    return {"codigos": [c["codigo"] for c in cups.values()], "accion": "apagar" if accion == "cancelar" else "prender"}, None


def _cupon_de_ropa(url, cuerpo, quien, admin):
    """★ 27-nov · el pedido de cupones, REARMADO acá: lo que mande el navegador no pasa tal cual.
    -> (cuerpo limpio, None) o (None, (código, error)). Una sola PRENDA (la tienda la vende por plazo: 7/30/365 días o
    permanente, y no por unidades), por uno de SUS plazos; sin Rcoin; cantidad 1..CUPONES_MAX y usos 1..CUPON_USOS_MAX.
    ★ 06-dic: cualquier ítem que no se gaste (ya no sólo ropa/collab)."""
    try:
        item = int(str(cuerpo.get("item") or "").strip())
        cantidad = int(cuerpo.get("cantidad") or 0)
        usos = int(cuerpo.get("usos") or 0)
        dias = int(cuerpo.get("dias") if cuerpo.get("dias") is not None else -1)
    except (TypeError, ValueError):
        return None, (400, {"error": "Revise los números: ítem, cupones, usos y duración."})
    if not 0 < item < 10 ** 12:
        return None, (400, {"error": "Elija un ítem."})
    if not 1 <= cantidad <= CUPONES_MAX:
        return None, (400, {"error": f"Se generan de 1 a {CUPONES_MAX} cupones por vez."})
    if not 1 <= usos <= CUPON_USOS_MAX:
        return None, (400, {"error": f"Cada cupón tiene de 1 a {CUPON_USOS_MAX} usos."})
    cod, cat = _http(url, "catalogo", {"q": str(item)}, None, quien, admin)
    if cod != 200:
        return None, (cod, cat if isinstance(cat, dict) and cat.get("error") else {"error": "No pude ver el catálogo."})
    fila = next((f for f in (cat.get("filas") or []) if int(f.get("id") or 0) == item), None)
    if not fila:
        return None, (400, {"error": f"El ítem {item} no está en la tienda del juego."})
    plazos = sorted({DURACION[k] for k in (fila.get("duraciones") or []) if k in DURACION})
    if not plazos and "PN" in (fila.get("duraciones") or []):
        plazos = [0]                                  # (uso único —anillos, gemas—: una unidad, no vence)
    # ★ 06-dic (Eñeños: «que cupones pueda generar ese y otros ítems que fueron creados» → eligió «todo lo que no se
    #   gasta»): ya no sólo ropa + la lista collab del Excel. Cualquier ítem de la tienda que se venda por plazo
    #   (7/30/365 días, permanente) o de uso único; el juego lo entrega como una compra (`regalo.dar_item`: abre packs).
    #   ⛔ Lo que va por CARGAS (campanas, megáfonos, impulsores) sigue afuera, y un plazo que el cupón no maneja (la pose
    #   1000265 «P1» = 1 día) tampoco: se daría permanente.
    if fila.get("cargas") or not plazos:
        return None, (400, {"error": f"«{fila.get('nombre') or item}» se gasta por cargas o no tiene un plazo que el "
                                     f"cupón pueda dar: no va por cupón."})
    if dias not in plazos:
        return None, (400, {"error": f"«{fila.get('nombre') or item}» se da por "
                                     + " / ".join("permanente" if x == 0 else f"{x} días" for x in plazos) + "."})
    nota = str(cuerpo.get("nota") or "").strip()[:200]
    return {"modo": "generar", "cantidad": cantidad, "usos": usos, "rcoin": 0,
            "premios": [{"item": item, "dias": dias, "cant": 1}], "nota": nota}, None


_NOM_LIC = {"ninguna": "Ninguna", "estrella": "Estrella", "luna": "Luna", "sol": "Sol"}    # (las del panel: `LICENCIAS`)


def _num(v):
    try:
        return int(v)
    except (TypeError, ValueError):
        return None


def detalle_auditoria(url, ruta, cuerpo, quien, admin):
    """★ 06-dic (Eñeños: «que la red muestre acciones como echar, cambio de contraseña, dar ítem, dar EXP, licencia o
    Rcoin»). Hasta hoy la auditoría guardaba sólo la ruta («usuario/101/rcoin»): no decía a quién por su nombre, ni
    cuánto, ni qué ítem. Ahora una línea en criollo: «Apodo» #101 · +500 Rcoin / ítem «Capa» #11000782 · 30 días…
    Para el apodo y el nombre del ítem se le pregunta al juego (una vez por acción); si no contesta, va el número."""
    cuerpo = cuerpo if isinstance(cuerpo, dict) else {}
    m = re.fullmatch(r"usuario/(\d+)/(.+)", ruta)
    if not m:
        if ruta == "cupones" and cuerpo.get("premios"):                 # (el pedido ya REARMADO: una prenda/ítem)
            p0 = cuerpo["premios"][0]
            it, nombre = _num(p0.get("item")), ""
            c2, cat = _http(url, "catalogo", {"q": str(it)}, None, quien, admin)
            if c2 == 200 and isinstance(cat, dict):
                nombre = str(next((x.get("nombre") for x in cat.get("filas") or [] if _num(x.get("id")) == it), "") or "")
            return (f"{cuerpo.get('cantidad')} cupón(es) de " + (f"«{nombre}» #{it}" if nombre else f"#{it}")
                    + " · " + ("permanente" if not p0.get("dias") else f"{p0.get('dias')} días")
                    + f" · {cuerpo.get('usos')} uso(s) c/u" + (f" · «{str(cuerpo.get('nota'))[:60]}»" if cuerpo.get("nota") else ""))[:200]
        if ruta == "cupones/cambiar":
            return f"{'canceló' if cuerpo.get('accion') == 'apagar' else 'reactivó'} {len(cuerpo.get('codigos') or [])} cupón(es)"
        if ruta == "aviso":
            return ("aviso «" + str(cuerpo.get("texto") or cuerpo.get("mensaje") or "")[:90] + "»")[:200]
        if ruta == "echar":
            return f"#{cuerpo.get('id')}" + (f" · motivo «{str(cuerpo.get('motivo'))[:80]}»" if cuerpo.get("motivo") else "")
        if ruta in ("moneda", "nivel", "apodo", "cuerpo", "borrar", "restaurar", "bots", "item/dar", "item/quitar", "ropa/poner",
                    "horario"):
            return _detalle_c1(url, ruta, cuerpo, quien, admin)          # ★ 11-dic: las del contrato (Love Ritmo)
        return ruta[:120]
    uid, sub = m.group(1), m.group(2)
    cod, f = _http(url, f"usuario/{uid}", None, None, quien, admin)
    nick = str((f or {}).get("nick") or (f or {}).get("apodo") or "") if cod == 200 and isinstance(f, dict) else ""
    a_quien = (f"«{nick}» #{uid}" if nick else f"personaje #{uid}")
    if sub in ("rcoin", "exp", "gorila"):
        v, nom = _num(cuerpo.get("valor")), {"rcoin": "Rcoin", "exp": "EXP", "gorila": "monedas gorila"}[sub]
        if v is None:
            que = nom
        elif str(cuerpo.get("modo") or "") == "sumar":
            que = f"{'+' if v >= 0 else '−'}{abs(v):,} {nom}".replace(",", ".")
        else:
            que = f"{nom} fijado en {v:,}".replace(",", ".")
    elif sub in ("item/dar", "item/quitar"):
        it = _num(cuerpo.get("item"))
        nombre = ""
        if it:
            c2, cat = _http(url, "catalogo", {"q": str(it)}, None, quien, admin)
            fila = next((x for x in ((cat or {}).get("filas") or []) if _num(x.get("id")) == it), None) if c2 == 200 and isinstance(cat, dict) else None
            nombre = str((fila or {}).get("nombre") or "")
        que = (f"ítem «{nombre}» #{it}" if nombre else f"ítem #{it}")
        if sub == "item/dar":
            dias, cant = _num(cuerpo.get("dias")), _num(cuerpo.get("cant"))
            que += " · " + ("permanente" if not dias else f"{dias} días") + (f" ×{cant}" if cant and cant > 1 else "")
        else:
            que = "le quitó el " + que
    elif sub == "licencia":
        lic = str(cuerpo.get("licencia") or "").strip().lower()
        que = "licencia → " + _NOM_LIC.get(lic, lic[:20] or "?")
    elif sub == "echar":
        que = "lo echó del juego" + (f" · motivo «{str(cuerpo.get('motivo'))[:80]}»" if cuerpo.get("motivo") else "")
    elif sub == "mute":
        que = f"chat cortado {cuerpo.get('horas')} h" + (f" · motivo «{str(cuerpo.get('motivo'))[:80]}»" if cuerpo.get("motivo") else "")
    elif sub == "apodo":
        que = f"apodo → «{str(cuerpo.get('apodo') or '')[:24]}»"
    else:
        que = sub
    return f"{a_quien} · {que}"[:200]


def _seguridad_cuentas(P, pase, ruta, d, quien):
    """★ 29-nov · con pases, la escalera del antitrampa (faltas y baneo) la lleva Cuenta Eñeños, no el juego:
      · la lista de jugadores y el resumen dicen las faltas y en qué falta banea DE ACÁ (`portero`);
      · deshacer una sanción: el juego deshace lo suyo y devuelve `cuentas_deshacer` = {enenos_id, desbanear}; la
        falta (y el baneo del antitrampa) se saca acá. Nunca llega al navegador."""
    if d.get("faltas_en") == "coordinador" or (d.get("castigos") or {}).get("faltas_en") == "coordinador":
        baneo_en = P._antitrampa_baneo_en()
        if d.get("faltas_en") == "coordinador":
            d["baneo_en"] = baneo_en
        if isinstance(d.get("castigos"), dict) and d["castigos"].get("faltas_en") == "coordinador":
            d["castigos"]["baneo_en"] = baneo_en
        for f in d.get("jugadores") or []:
            if isinstance(f, dict) and isinstance(f.get("eid"), int) and f["eid"] > 0:
                f["faltas"] = P.antitrampa_faltas_de(f["eid"], pase)
    cd = d.pop("cuentas_deshacer", None)
    if ruta.startswith("seguridad/deshacer/") and isinstance(cd, dict):
        eid = cd.get("enenos_id")
        if isinstance(eid, int) and not isinstance(eid, bool) and eid > 0:
            r = P.antitrampa_deshacer(eid, pase, desbanear=bool(cd.get("desbanear")), quien=quien)
            d["mensaje"] = (d.get("mensaje") or "Deshecho") + (f" · le quedan {r['faltas']} falta(s)"
                                                               + (" y ya no está baneada" if r["desbaneada"] else ""))
    return d


CIRCULO_UIDS_MAX = 200


def _num(v):
    """Un entero de verdad (no un booleano ni un texto con letras) -> int; si no, ValueError."""
    if isinstance(v, bool) or not isinstance(v, (int, str)) or not re.fullmatch(r"\d{1,12}", str(v).strip()):
        raise ValueError(v)
    return int(str(v).strip())


def _circulo(ruta, cuerpo):
    """★ 11-dic: el cuerpo de las acciones de círculo, REARMADO: sólo lo que el juego entiende y con su forma.
    quitar_aporte {uids, simular, bajar_nivel, quitar_dinero, exp?} · imagen {quitar, bloquear: true|false|null, motivo}.
    -> (cuerpo, None) o (None, (código, error))."""
    c = cuerpo if isinstance(cuerpo, dict) else {}
    if ruta.endswith("/quitar_aporte"):
        uids = c.get("uids")
        if not isinstance(uids, list) or not uids or len(uids) > CIRCULO_UIDS_MAX:
            return None, (400, {"error": "Marque al menos un jugador."})
        try:
            uids = sorted({_num(u) for u in uids})
        except ValueError:
            return None, (400, {"error": "Jugadores inválidos."})
        exp = c.get("exp")
        if exp in (None, ""):
            exp = None
        else:
            try:
                exp = _num(exp)
            except ValueError:
                return None, (400, {"error": "La EXP a quitar tiene que ser un número entero, 0 o más."})
        return {"uids": uids, "simular": c.get("simular") is True, "bajar_nivel": c.get("bajar_nivel") is True,
                "quitar_dinero": c.get("quitar_dinero") is True, "exp": exp}, None
    bloquear = c.get("bloquear")
    if bloquear not in (True, False, None):
        return None, (400, {"error": "bloquear: sí, no o sin tocar."})
    if c.get("quitar") is not True and bloquear is None:
        return None, (400, {"error": "Nada que hacer: quitar la imagen o bloquear la subida."})
    return {"quitar": c.get("quitar") is True, "bloquear": bloquear, "motivo": str(c.get("motivo") or "").strip()[:200]}, None


# ★ 11-dic · LOVE RITMO (contrato1): los cuerpos de las acciones nuevas, REARMADOS. Sólo viajan los campos que el
#   contrato dice, con su tipo; los rangos finos (nivel 1-99, 0-5 bots…) los controla el juego y contesta su error.
_C1_TEXTO = re.compile(r"^[A-Za-z0-9_.-]{1,40}$")
C1_UIDS_MAX = 32


def _ent(v, desde, hasta):
    """Un entero de verdad (no booleano; un texto de sólo dígitos también sirve) dentro del rango -> int, o None."""
    if isinstance(v, bool):
        return None
    if isinstance(v, str) and re.fullmatch(r"-?\d{1,12}", v.strip()):
        v = int(v.strip())
    return v if isinstance(v, int) and desde <= v <= hasta else None


def _id_c1(v):
    """El id de un personaje (o de una prenda) en el juego: número o texto corto (como `ficha/<id>`). -> valor o None."""
    if isinstance(v, bool):
        return None
    if isinstance(v, int):
        return v if 0 <= v < 10 ** 12 else None
    return v if isinstance(v, str) and _C1_TEXTO.match(v) else None


# ★ 15-dic · el HORARIO DE BONOS del contrato. Las horas van enteras (0-24) o en texto «HH:MM»; los porcentajes, enteros.
C1_DIAS = ("lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo")
C1_FIJOS = ("exp_fijo", "beat_fijo", "estrellas")      # ★ 31-dic: cantidades por canción (Golden Time); opcionales
C1_FRANJAS_MAX = 48                                       # por día (una cada media hora)
_C1_TIPO = re.compile(r"^[a-z0-9_]{1,20}$")
_C1_HORA = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


def _hora_c1(v):
    """12 → 12 · «12» → 12 · «12:30» → «12:30» · lo demás, None."""
    if isinstance(v, str) and (_C1_HORA.match(v) or v == "24:00"):
        return v
    return _ent(v, 0, 24)


def _horario_c1(c):
    """El cuerpo de `POST horario`, rearmado. ⛔ `dias` exige LOS SIETE: en el juego un día que falta queda sin bonos, y
    un pedido a medias borraría el resto de la semana sin decirlo. Que las franjas no se pisen lo controla el juego."""
    mal = lambda t: (None, (400, {"error": t}))
    if "restablecer" in c:
        return ({"restablecer": True}, None) if c["restablecer"] is True else mal("restablecer: sólo «sí».")
    out = {}
    if "activo" in c:
        if type(c["activo"]) is not bool:
            return mal("Activo: sí o no.")
        out["activo"] = c["activo"]
    if "tipos" in c:
        t = c["tipos"]
        if not isinstance(t, dict) or not 1 <= len(t) <= 12 or any(not isinstance(k, str) or not _C1_TIPO.match(k) for k in t):
            return mal("Los tipos de bono no son válidos.")
        out["tipos"] = {}
        for k, v in t.items():
            pct = {x: _ent(v.get(x), 0, 1000) for x in ("exp", "beat")} if isinstance(v, dict) else {"exp": None}
            if None in pct.values():
                return mal("Los porcentajes tienen que ser números enteros, desde 0.")
            fijos = {x: _ent(v[x], 0, 30000) for x in C1_FIJOS if x in v}
            if None in fijos.values():
                return mal("Las cantidades por canción tienen que ser números enteros, desde 0.")
            out["tipos"][k] = {**pct, **fijos}
    if "dias" in c:
        d = c["dias"]
        if not isinstance(d, dict) or set(d) != set(C1_DIAS):
            return mal("El horario tiene que traer los siete días.")
        out["dias"] = {}
        for dia in C1_DIAS:
            if not isinstance(d[dia], list) or len(d[dia]) > C1_FRANJAS_MAX:
                return mal(f"Las franjas del {dia} no son válidas.")
            out["dias"][dia] = []
            for f in d[dia]:
                if not isinstance(f, (list, tuple)) or len(f) != 3 or not isinstance(f[2], str) or not _C1_TIPO.match(f[2]):
                    return mal(f"Una franja del {dia} está mal armada.")
                a, b = _hora_c1(f[0]), _hora_c1(f[1])
                if a is None or b is None:
                    return mal(f"Una hora del {dia} no es válida.")
                out["dias"][dia].append([a, b, f[2]])
    return (out, None) if out else mal("Nada que cambiar en el horario.")


def _horario_txt(c):
    """La línea de la auditoría: «horario de bonos · activo · 41 h por semana · exp +50/+0 %, …»."""
    if c.get("restablecer"):
        return "horario de bonos · volvió al de fábrica"
    partes = ["horario de bonos"]
    if "activo" in c:
        partes.append("activo" if c["activo"] else "APAGADO")
    if "dias" in c:
        m = lambda h: int(h[:2]) * 60 + int(h[3:]) if isinstance(h, str) else h * 60
        partes.append(f"{sum(m(b) - m(a) for fs in c['dias'].values() for a, b, _t in fs) / 60:g} h por semana")
    if "tipos" in c:
        partes.append("EXP/Beat: " + ", ".join(
            f"{k} +{v['exp']}/+{v['beat']} %" + (" y +" + "/+".join(str(v.get(x, 0)) for x in C1_FIJOS) + " fijos" if any(x in v for x in C1_FIJOS) else "")
            for k, v in c["tipos"].items()))
    return " · ".join(partes)[:200]


def _cuerpo_c1(ruta, cuerpo):
    """-> (cuerpo limpio, None) o (None, (código, error)). Para las rutas que no están acá, (cuerpo, None) tal cual."""
    c = cuerpo if isinstance(cuerpo, dict) else {}
    if ruta == "horario":
        return _horario_c1(c)
    if ruta == "bots":
        sala, cant = _ent(c.get("sala"), 0, 10 ** 9), _ent(c.get("cantidad"), 0, 99)
        if sala is None:
            return None, (400, {"error": "Elija la sala."})
        if cant is None:
            return None, (400, {"error": "Cantidad de bots: un número desde 0."})
        out = {"sala": sala, "cantidad": cant}
        if c.get("precision") not in (None, ""):
            pr = _ent(c.get("precision"), 0, 100)
            if pr is None:
                return None, (400, {"error": "La precisión va de 0 a 100."})
            out["precision"] = pr
        return out, None
    if ruta not in ("nivel", "apodo", "cuerpo", "borrar", "restaurar", "item/dar", "item/quitar", "ropa/poner"):
        return cuerpo, None
    pid = _id_c1(c.get("id"))
    if pid is None:
        return None, (400, {"error": "Falta el personaje."})
    if ruta == "restaurar":                                  # ★ 11-dic (ranuras): en qué casilla vuelve
        r = _ent(c.get("ranura"), 1, 8)
        return ({"id": pid, "ranura": r}, None) if r is not None else (None, (400, {"error": "Elija la ranura."}))
    if ruta == "nivel":
        n = _ent(c.get("nivel"), 1, 9999)
        return ({"id": pid, "nivel": n}, None) if n is not None else (None, (400, {"error": "El nivel tiene que ser un número desde 1."}))
    if ruta in ("apodo", "borrar"):
        campo = "apodo" if ruta == "apodo" else "confirmar"
        t = c.get(campo)
        if not isinstance(t, str) or not t.strip() or len(t) > 40:
            return None, (400, {"error": "Escriba el apodo." if ruta == "apodo" else "Escriba el apodo actual para confirmar."})
        return {"id": pid, campo: t}, None
    if ruta == "cuerpo":
        f = c.get("forma")
        f = _ent(f, 0, 10 ** 6) if isinstance(f, int) or (isinstance(f, str) and f.strip().isdigit()) \
            else (f if isinstance(f, str) and _C1_TEXTO.match(f) else None)
        return ({"id": pid, "forma": f}, None) if f is not None else (None, (400, {"error": "Elija el cuerpo."}))
    if ruta == "item/dar":
        sn = _ent(c.get("item_sn"), 1, 10 ** 12)
        if sn is None:
            return None, (400, {"error": "Elija la prenda."})
        out = {"id": pid, "item_sn": sn}
        if c.get("dias") not in (None, "", 0, "0"):
            d = _ent(c.get("dias"), 1, 3650)
            if d is None:
                return None, (400, {"error": "Los días van de 1 a 3650 (o vacío: permanente)."})
            out["dias"] = d
        return out, None
    if ruta == "item/quitar":
        u = _id_c1(c.get("uid"))
        return ({"id": pid, "uid": u}, None) if u is not None else (None, (400, {"error": "Elija la prenda."}))
    uids = c.get("uids")                                     # ropa/poner
    if not isinstance(uids, list) or len(uids) > C1_UIDS_MAX or any(_id_c1(u) is None for u in uids):
        return None, (400, {"error": "Elija qué ponerle."})
    return {"id": pid, "uids": list(dict.fromkeys(uids))}, None


def _detalle_c1(url, ruta, c, quien, admin):
    """La línea de la auditoría de las acciones del contrato («Apodo» #7 · nivel → 30). El apodo se le pregunta al juego."""
    if ruta == "horario":
        return _horario_txt(c)
    if ruta == "bots":
        return (f"sala {c.get('sala')} · {c.get('cantidad')} bot(s)"
                + (f" · precisión {c.get('precision')}" if c.get("precision") is not None else ""))
    pid = c.get("id")
    nick = str(c.get("confirmar") or "") if ruta == "borrar" else ""
    if not nick and _id_c1(pid) is not None:
        cod, f = _http(url, f"ficha/{pid}", None, None, quien, admin)
        nick = str((f or {}).get("nick") or "") if cod == 200 and isinstance(f, dict) else ""
    a_quien = f"«{nick[:24]}» #{pid}" if nick else f"personaje #{pid}"
    if ruta == "moneda":
        try:
            n = int(c.get("cantidad"))
            que = f"{'+' if n >= 0 else '−'}{abs(n):,} {c.get('moneda')}".replace(",", ".")
        except (TypeError, ValueError):
            que = f"moneda {c.get('moneda')}"
    elif ruta == "nivel":
        que = f"nivel → {c.get('nivel')}"
    elif ruta == "apodo":
        que = f"apodo → «{str(c.get('apodo') or '')[:24]}»"
    elif ruta == "cuerpo":
        que = f"cuerpo → {c.get('forma')}"
    elif ruta == "borrar":
        que = "archivó el personaje (no se pierde nada)"
    elif ruta == "restaurar":
        que = f"restauró el personaje en la ranura {c.get('ranura')}"
    elif ruta == "item/dar":
        que = f"prenda #{c.get('item_sn')} · " + (f"{c.get('dias')} días" if c.get("dias") else "permanente")
    elif ruta == "item/quitar":
        que = f"le quitó la prenda {c.get('uid')}"
    elif ruta == "ropa/poner":
        que = f"lo vistió ({len(c.get('uids') or [])} prenda(s))"
    else:
        que = ruta
    return f"{a_quien} · {que}"[:200]


def logo_circulo(CO, P, viewer, jid, entorno, cid):
    """★ 11-dic: la imagen de un círculo, para la ficha del panel. La página del panel sólo carga imágenes propias
    (`img-src 'self'`): el Coordinador la trae de la API del juego —la MISMA máquina que su panel interno,
    `…/api/circulo/<id>/logo`, que es pública— y la entrega como suya. -> (código, bytes | dict, tipo)."""
    if not _juego_ok(CO, P, viewer, jid) or "ver" not in permisos(P, viewer, jid)["acciones"]:
        return 404, {"error": "no existe"}, None
    j = next((x for x in CO.catalogo(P) if x["id"] == jid), None)
    pase = ((j or {}).get("pases") or {}).get(entorno) if entorno in ("live", "test") else None
    tipo, url = fuentes().get(pase or "", (None, ""))
    if tipo != "r2beat" or "/api/interno/" not in url or not re.fullmatch(_N, str(cid)):
        return 404, {"error": "no existe"}, None
    full = url.split("/api/interno/", 1)[0] + f"/api/circulo/{int(cid)}/logo"
    try:
        with urllib.request.urlopen(urllib.request.Request(full, headers={"User-Agent": "enenos-coordinador"}),
                                    timeout=TIMEOUT) as r:
            ct = (r.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            datos = r.read((2 << 20) + 1)
    except urllib.error.HTTPError as e:
        return (404, {"error": "sin imagen"}, None) if e.code == 404 else (503, {"error": "El juego no contesta."}, None)
    except (OSError, ValueError):
        return 503, {"error": "El servidor del juego no contesta ahora."}, None
    if ct not in ("image/webp", "image/png", "image/jpeg", "image/gif") or len(datos) > (2 << 20):
        return 404, {"error": "sin imagen"}, None
    return 200, datos, ct


def pedir(CO, P, viewer, jid, entorno, metodo, ruta, query=None, cuerpo=None):
    """-> (código, datos). `ruta` = la del panel del juego (`usuario/123/rcoin`)."""
    if not _juego_ok(CO, P, viewer, jid):
        return 404, {"error": "Ese juego no existe o no está asignado a su cuenta."}
    j = next((x for x in CO.catalogo(P) if x["id"] == jid), None)
    pase = ((j or {}).get("pases") or {}).get(entorno) if entorno in ("live", "test") else None
    fuente = fuentes().get(pase or "")
    if not fuente:
        return 404, {"error": "Este servidor todavía no se puede gestionar desde el Coordinador."}
    tipo, url = fuente
    ruta = str(ruta or "").strip("/")
    accion = _pide(metodo, ruta, tipo)
    if not accion:
        return 404, {"error": "no existe"}
    per = permisos(P, viewer, jid)
    if accion not in per["acciones"]:
        return 403, {"error": "Su cuenta no tiene permiso para esto en este juego. Lo asigna un ADMIN."}
    admin = per["rol"] == "admin"
    cuerpo = cuerpo if isinstance(cuerpo, dict) else ({} if metodo == "POST" else None)
    k, n = (None, 0)
    if metodo == "POST" and not admin:
        if accion in ("rcoin", "exp") and str(cuerpo.get("modo") or "") != "sumar":
            return 403, {"error": "Un moderador sólo suma o resta (poner un valor fijo es de un ADMIN)."}
        k, n = _cupo_de(accion, cuerpo)
        if k and n and not _reservar(P, viewer, jid, k, n):
            q = (per["cupos"].get(k) or {}).get("queda", 0)
            nombre = {"rcoin": "Rcoin", "exp": "EXP"}.get(k, k.split(":", 1)[-1])
            if k.startswith("moneda:") and k not in per["cupos"]:
                return 403, {"error": f"No tiene cupo de «{nombre}» en este juego. Lo asigna un ADMIN."}
            return 403, {"error": f"Eso pasa su cupo de {nombre}: le quedan {q:,}.".replace(",", ".")}
    q = {k2: str(v)[:120] for k2, v in (query or {}).items() if k2 not in ("juego", "entorno")} if metodo == "GET" else None
    quien = "coordinador:" + (P._login_de(viewer) or f"uid {viewer}")
    if accion == "cupones" and metodo == "POST" and ruta == "cupones":   # ★ 27-nov: sólo ropa, rearmado (`_cupon_de_ropa`)
        cuerpo, mal = _cupon_de_ropa(url, cuerpo, quien, admin)
        if mal:
            return mal
    if accion == "cupones" and ruta == "cupones/cancelar":     # ★ 27-nov: por `ref`, sólo los suyos (`_cupon_cancelar`)
        cuerpo, mal = _cupon_cancelar(url, cuerpo, quien, admin)
        if mal:
            return mal
        ruta = "cupones/cambiar"
    if accion == "cupones" and metodo == "GET":
        if ruta == "cupones/canjes":                              # ★ 27-nov: quién lo canjeó, por `ref` (no por código)
            cups, mal = _cupones_por_ref(url, [str((query or {}).get("ref") or "")], quien, admin)
            if mal:
                return mal
            if not cups:
                return 404, {"error": "Ese cupón ya no está en la lista."}
            q = {"codigo": next(iter(cups.values()))["codigo"]}
        elif not admin:
            q.pop("q", None)        # ⛔ buscar por pedazos del código lo destaparía de a una letra: sólo un ADMIN busca
    if accion in ("circulos", "circulo/imagen") and metodo == "POST":   # ★ 11-dic: los círculos (ver `_circulo`)
        cuerpo, mal = _circulo(ruta, cuerpo)
        if mal:
            return mal
    if accion == "gm_npc" and metodo == "POST":                 # ★ 27-nov: sólo el NPC / el usn (ver `_gm_npc`)
        cuerpo, mal = _gm_npc(ruta, cuerpo)
        if mal:
            return mal
    if tipo == "contrato1" and metodo == "POST":                # ★ 11-dic: las acciones nuevas, rearmadas (`_cuerpo_c1`)
        cuerpo, mal = _cuerpo_c1(ruta, cuerpo)
        if mal:
            if k and n:
                _devolver(P, viewer, jid, k, n)
            return mal
    cod, d = _http(url, ruta, q, cuerpo if metodo == "POST" else None, quien, admin)
    if k and n and cod != 200:
        _devolver(P, viewer, jid, k, n)
    if metodo == "POST" and cod == 200:
        try:
            det = detalle_auditoria(url, ruta, cuerpo, quien, admin)          # ★ 06-dic: a quién, cuánto, qué ítem
        except Exception:                                               # noqa: BLE001 — la auditoría no se pierde
            det = ruta[:120]
        P._auditar(viewer, f"gestión · {accion}", None, pase, det)
    if accion == "cupones" and metodo == "GET" and ruta == "cupones" and cod == 200:
        d = _cupones_para(d, quien, admin)
        try:
            d["registro"] = _cupones_registro(url, d, quien, admin)    # ★ 06-dic: el log visible
        except Exception:                                          # noqa: BLE001 — sin registro, la lista igual sale
            d["registro"] = None
        finally:
            for c in d.get("cupones") or []:
                if isinstance(c, dict):
                    c.pop("_codigo", None)                         # ⛔ el código de verdad nunca sale de acá
    if accion.startswith("seguridad") and cod == 200 and isinstance(d, dict):
        d = _seguridad_cuentas(P, pase, ruta, d, quien)
    if tipo == "r2beat" and ruta == "catalogo" and cod == 200 and isinstance(d, dict):   # ★ 27-nov: cuáles son collab
        for f in d.get("filas") or []:
            if isinstance(f, dict):
                f["colab"] = es_colab(f)
    if not admin:
        d = _limpiar(d)
    elif not puede_ver_ips(P, viewer):
        d = _sin_ips(d)
    if metodo == "POST" and k:
        d = dict(d, cupos=permisos(P, viewer, jid)["cupos"])
    return cod, d


# ── ★ 11-dic · los permisos de GM DENTRO del juego ─────────────────────────────────────────────────
# Eñeños: quién puede usar los comandos de GM en el juego (`.bots` en el chat de Love Ritmo) NO va en una lista fija
# del juego: se ASIGNA en el panel, como cualquier permiso. El server del juego pregunta acá, por la red de adentro:
#   GET /cuentas/interno/permisos/<uid>?juego=<pase>   (X-Ficha-Interna = R2_CUENTAS_FICHA_INTERNA)
# `juego` puede ser el id del catálogo o cualquiera de sus pases: `loveritmo-prueba` es la MISMA fila de
# `permisos_juego` que `loveritmo` (los permisos se dan por juego, valen en PROD y en TEST).
def permisos_internos(CO, P, uid, juego, ficha_dada):
    """-> (código, {"uid", "admin", "acciones"}). Sin cupos ni nada privado. Sin ficha (o con otra): 404."""
    if P._verificar_ficha_interna(ficha_dada) is not None:
        return 404, {"error": "no existe"}
    u = _ent(uid, 1, 10 ** 12)
    if u is None:
        return 400, {"error": "Cuenta inválida."}
    jid = CO.juego_de_pase(P, str(juego or "").strip()) if str(juego or "").strip() else None
    if not jid:
        return 404, {"error": "Ese juego no existe."}
    tipo = tipo_de(CO, P, jid)
    rol = P.rol_de(u)
    if rol == "admin":
        lista = (list(BASE) + list(ASIGNABLES_DE[tipo]) + list(SOLO_ADMIN_DE.get(tipo, ()))) if tipo in ASIGNABLES_DE \
            else permisos(P, u, jid)["acciones"]
        return 200, {"uid": u, "admin": True, "acciones": list(dict.fromkeys(lista))}
    acc = permisos(P, u, jid)["acciones"] if rol == "moderador" else []
    if acc and tipo in ASIGNABLES_DE:
        acc = [a for a in acc if a in BASE or a in ASIGNABLES_DE[tipo]]
    return 200, {"uid": u, "admin": False, "acciones": acc}


# ── el ADMIN reparte permisos y cupos ─────────────────────────────────────────────────────────────
def ver_permisos(CO, P, viewer):
    """GET /api/gestion/permisos (ADMIN): por moderador y juego, sus acciones y cupos. Más el catálogo de acciones."""
    if P.rol_de(viewer) != "admin":
        return 403, {"error": "Sólo un ADMIN reparte permisos."}
    filas = _con(P).execute("SELECT * FROM permisos_juego").fetchall()
    out = [{"uid": int(r["uid"]), "juego": r["juego"], "acciones": [a for a in json.loads(r["acciones"]) if a in ASIGNABLES],
            "cupo_rcoin": int(r["cupo_rcoin"]), "cupo_exp": int(r["cupo_exp"]), "dado_rcoin": int(r["dado_rcoin"]),
            "dado_exp": int(r["dado_exp"]), "monedas": _monedas_de(r), "cambiado": r["cambiado"] or "",
            "quien": r["quien"] or ""} for r in filas]
    tipos = {}
    for p, (tipo, _u) in fuentes().items():
        jid = CO.juego_de_pase(P, p)
        if jid:
            tipos[jid] = tipo
    return 200, {"permisos": out, "base": list(BASE),
                 "asignables": [{"id": k, "nombre": v[0], "cupo": v[1]} for k, v in ASIGNABLES.items()],
                 "asignables_de": {jid: list(ASIGNABLES_DE[t]) for jid, t in tipos.items()},
                 "asignables_red": [{"id": k, "nombre": ASIGNABLES[k][0]} for k in ASIGNABLES_RED],
                 "gestionables": sorted(tipos)}


def poner_permisos(CO, P, viewer, d):
    """POST /api/gestion/permisos {uid, juego, acciones, cupo_rcoin, cupo_exp, cupos_monedas?: {oro: n}, reiniciar_dado?}
    (ADMIN). Sólo se asigna lo que ese tipo de servidor tiene (`ASIGNABLES_DE`)."""
    if P.rol_de(viewer) != "admin":
        return 403, {"error": "Sólo un ADMIN reparte permisos."}
    d = d if isinstance(d, dict) else {}
    try:
        uid = int(str(d.get("uid")).lstrip("#"))
    except (TypeError, ValueError):
        return 400, {"error": "Cuenta inválida."}
    jid = str(d.get("juego") or "")
    if P.rol_de(uid) != "moderador":
        return 404, {"error": "Esa cuenta no es moderadora."}
    mios = P.juegos_de_moderador(uid)
    if jid == RED:                                   # ★ 21-nov: lo de toda la red (no hace falta un juego asignado)
        if mios is None:
            return 409, {"error": "Es un moderador de formato viejo: asígnele sus juegos primero."}
        acc = d.get("acciones") or []
        if not isinstance(acc, list) or not all(isinstance(a, str) and a in ASIGNABLES_RED for a in acc):
            return 400, {"error": "Acciones de toda la red: " + " · ".join(ASIGNABLES_RED)}
        d = {"acciones": acc}                        # (sin cupos)
    elif mios is None or jid not in mios:
        return 409, {"error": "Primero asígnele ese juego en el equipo."}
    acc = d.get("acciones") or []
    validas = ASIGNABLES_RED if jid == RED else ASIGNABLES_DE.get(tipo_de(CO, P, jid) or "", ())
    if not isinstance(acc, list) or not all(isinstance(a, str) and a in validas for a in acc):
        return 400, {"error": "Acciones de este juego: " + (" · ".join(validas) or "ninguna (todavía no se gestiona)")}
    cm = d.get("cupos_monedas") or {}
    if not isinstance(cm, dict) or len(cm) > 10 or not all(_MONEDA_ID.match(str(k)) for k in cm):
        return 400, {"error": "Cupos de monedas: {moneda: cupo}."}
    cupos_m = {}
    for k, v in cm.items():
        try:
            v = int(v or 0)
        except (TypeError, ValueError):
            return 400, {"error": f"El cupo de {k} tiene que ser un número."}
        if not 0 <= v <= CUPO_MAX:
            return 400, {"error": f"El cupo de {k}: entre 0 y {CUPO_MAX:,}.".replace(",", ".")}
        cupos_m[str(k)] = v
    cupos = {}
    for k in CUPOS:
        try:
            v = int(d.get(f"cupo_{k}") or 0)
        except (TypeError, ValueError):
            return 400, {"error": f"El cupo de {k} tiene que ser un número."}
        if not 0 <= v <= CUPO_MAX:
            return 400, {"error": f"El cupo de {k}: entre 0 y {CUPO_MAX:,}.".replace(",", ".")}
        cupos[k] = v
    reiniciar = bool(d.get("reiniciar_dado"))
    with _lock:
        c = _con(P)
        antes = _monedas_de(c.execute("SELECT monedas FROM permisos_juego WHERE uid = ? AND juego = ?", (uid, jid)).fetchone())
        monedas = {k: {"cupo": v, "dado": 0 if reiniciar else antes.get(k, {}).get("dado", 0)} for k, v in cupos_m.items()}
        c.execute("INSERT INTO permisos_juego (uid, juego, acciones, cupo_rcoin, cupo_exp, cambiado, quien, monedas) "
                  "VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(uid, juego) DO UPDATE SET acciones = excluded.acciones, "
                  "cupo_rcoin = excluded.cupo_rcoin, cupo_exp = excluded.cupo_exp, cambiado = excluded.cambiado, "
                  "quien = excluded.quien, monedas = excluded.monedas" + (", dado_rcoin = 0, dado_exp = 0" if reiniciar else ""),
                  (uid, jid, json.dumps(sorted(set(acc))), cupos["rcoin"], cupos["exp"],
                   time.strftime("%Y-%m-%d %H:%M:%S"), P._login_de(viewer) or "", json.dumps(monedas)))
        c.commit()
    P._auditar(viewer, "equipo: permisos del moderador", uid, jid,
               f"{','.join(sorted(set(acc))) or 'sólo base'} · cupo Rcoin {cupos['rcoin']} · EXP {cupos['exp']}"
               + "".join(f" · {k} {v}" for k, v in sorted(cupos_m.items()))
               + (" · cupo reiniciado" if reiniciar else ""))
    return ver_permisos(CO, P, viewer)
