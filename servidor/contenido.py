# -*- coding: utf-8 -*-
"""contenido — ★ 20-nov-2026, FASE B del panel del Coordinador: NOVEDADES y el CONTENIDO DINÁMICO de cada juego.

Eñeños: *«zona de contenido dinámico del launcher nuevo (para todos los juegos que tengan esa opción): premios de las
casillas de asistencia, premios de la ruleta, nuevos avisos… y arriba una pastilla de Novedades: el acordeón de
noticias (el que abre hacia abajo) y los parches de los juegos (el que abre hacia la izquierda)»*.

DE DÓNDE SALE CADA COSA (no hay copias: el panel edita la fuente que ya lee el launcher o el juego)
- Noticias y parches del launcher, asistencia, ruleta, tira del lobby: en el SERVER DEL JUEGO (R2Beat 2013:
  `launcher_contenido` + `tira_anuncios` de su datos.db). Se llega por la red de adentro con la ficha interna:
  `R2_PANEL_CONTENIDO` = «pase=http://…/api/interno/contenido;…» (ver `contenido_interno.py` del juego).
  Un servidor sin fuente, o que no contesta, aparece como «todavía no tiene contenido dinámico» (no se inventa).
- NOVEDADES: el acordeón es UNO para toda la red, y hoy lo sirve el server de R2Beat (el launcher lo pide a
  `/api/launcher/publico`). `R2_NOVEDADES_FUENTE` = el pase que lo tiene (de fábrica r2beat2013).
  Cada juego del catálogo dice con qué nombre aparece ahí: `juegos.json` → `"noticias": "gunbound"` (el server sólo
  acepta r2beat · eda · love · gunbound · general).
- LANZAMIENTO (fecha de apertura y etiqueta): `config/lanzamientos.json` de Cuenta Eñeños (acá mismo).
- PÁGINA del juego sin fuente propia: `config/paginas.json` junto a portero.db (paginas.py).
  Importar NOVEDADES crea borradores; sólo publicar los lleva a GET /lanzamientos → paginas.

QUIÉN PUEDE
- Ver: el que ve ese juego (ADMIN, o el moderador que lo tiene).
- Editar el contenido de un juego: ADMIN, o el MODERADOR que tiene ese juego asignado (como banear). El de formato
  viejo (sin lista de juegos) sólo mira.
- Novedades: el moderador edita SÓLO las de sus juegos; las de otros juegos y las GENERALES (mantenimiento, launcher)
  quedan como están aunque mande otra cosa. Las generales: sólo ADMIN.
- La fecha de un lanzamiento: sólo ADMIN (abrir un juego antes es decisión de Eñeños).
⛔ Todo cambio queda en DOS auditorías: la del Coordinador y la del panel viejo del juego («coordinador:<login>»).
⛔ Novedades lleva `base` (la huella de lo que el panel tenía): si otro guardó en el medio, 409 y no se pisa.

★ 02-dic: la ESCALERA DE ROPA (`ruleta_ropa`), los PREMIOS MAYORES (`ruleta_mayor`) y la LUCKY STAR (`lucky_star`).
  Viajan por la misma `/api/interno/contenido`. Al guardar (y en la previa) se pasan SÓLO los campos que el juego edita
  (`CAMPOS_PIEZA`): lo que el GET agrega para mirar (nombres, porcentajes) no vuelve. `fuera` del premio mayor va de
  vuelta tal cual. Un server sin Lucky Star contesta 404 a esa clave: «la Lucky Star no está en este server».

★ 05-dic: el HORARIO BONUS (`horario_bonus`, la pestaña «Eventos x2»). Eñeños: «el horario del bonus deberá ser seteable
  desde el Coordinador». En el juego es `horario_bonus.py` (EXP x2 / RCoin x2 solos, por franjas, hora de Perú) detrás
  de la misma `/api/interno/contenido`. Viaja {activo, x, dias: {lunes: [[desde, hasta, exp|rcoin|ambos], …]}} o la
  palabra "fabrica" (vuelve al horario de fábrica de `ajustes.py`). ⛔ Mueve EXP y RCoin de TODO el server: lo guarda un
  ADMIN o el moderador de ese juego con el permiso asignable «horario_bonus» (`gestion.ASIGNABLES`, ★ 05-dic).
  Un server sin el horario contesta 404: «el horario bonus no está en este server».
"""
import hashlib
import json
import os
import threading
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

from . import lanzamientos as LZ

TIMEOUT = 8
NOVEDADES_FUENTE_DEFECTO = "r2beat2013"
NOTICIAS_GENERAL = "general"
CLAVES_JUEGO = ("asistencia", "ruleta", "tira", "ruleta_ropa", "ruleta_mayor", "lucky_star", "horario_bonus",
                "bonos_azar")
# ★ 02-dic: lo que el Coordinador manda de cada pieza (el resto lo agrega el GET para mirar, y no vuelve)
CAMPOS_PIEZA = {
    "ruleta_ropa": ("item", "sexo", "nombre", "nivel"),
    "ruleta_mayor": ("item", "nombre", "tipo"),
    "lucky_star": ("tipo", "valor", "item", "items", "dias", "sexo", "chance"),
}
LUCKY_NIVELES = ("bronce", "plata", "oro")
SIN_LUCKY = "La Lucky Star no está en este server."
SIN_HORARIO = "El horario bonus no está en este server."
# ★ 06-dic (Eñeños: «que "Eventos x2" también incluya los nuevos bonos, para prender o apagar como los de EXP o RCoin»):
#   el Bono Soplón y el Bono Sapo (`bonos_azar.py` del juego, de Hysteria): +EXP fija a UN jugador al azar de cada carrera,
#   en un horario. Mismo permiso que el horario («Eventos x2»): también mueve la economía de todo el server.
SIN_AZAR = "Los bonos al azar (Soplón y Sapo) no están en este server."
BA_BONOS = ("soplon", "sapo")
HB_DIAS = ("lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo")
HB_QUE = ("exp", "rcoin", "ambos")
_PERU = timezone(timedelta(hours=-5))
_lanz_lock = threading.Lock()


class SinFuente(Exception):
    """Ese servidor no tiene contenido dinámico (sin fuente, o no contesta). El texto va tal cual al panel."""
    codigo = None                     # 404: el juego no conoce esa ruta (o esa clave)


# ── la red de adentro ─────────────────────────────────────────────────────────────────────────────
def fuentes():
    out = {}
    for parte in (os.environ.get("R2_PANEL_CONTENIDO") or "").split(";"):
        if "=" in parte:
            p, u = parte.split("=", 1)
            if p.strip() and u.strip().startswith(("http://", "https://")):
                out[p.strip()] = u.strip().rstrip("/")
    return out


def _http(pase, ruta="", cuerpo=None):
    """-> (código, datos) del server del juego. ⛔ Sin fuente o sin ficha: SinFuente."""
    url = fuentes().get(pase)
    ficha = (os.environ.get("R2_CUENTAS_FICHA_INTERNA") or "").strip()
    if not url or not ficha:
        raise SinFuente("Este servidor todavía no tiene contenido dinámico.")
    cab = {"X-Ficha-Interna": ficha, "User-Agent": "enenos-coordinador", "Content-Type": "application/json"}
    datos = None
    if cuerpo is not None:
        cab["X-R2"] = "1"
        datos = json.dumps(cuerpo, ensure_ascii=False).encode("utf-8")
    try:
        with urllib.request.urlopen(urllib.request.Request(url + ruta, data=datos, headers=cab), timeout=TIMEOUT) as r:
            return r.status, json.loads(r.read(4 << 20).decode("utf-8") or "{}")
    except urllib.error.HTTPError as e:
        if e.code == 404:
            err = SinFuente("Este servidor todavía no tiene contenido dinámico (su versión no lo trae).")
            err.codigo = 404
            raise err from None
        try:
            return e.code, json.loads(e.read(65536).decode("utf-8") or "{}")
        except ValueError:
            return e.code, {"error": f"El servidor del juego contestó {e.code}."}
    except (OSError, ValueError):
        raise SinFuente("El servidor del juego no contesta ahora. Pruebe en un rato.") from None


# ── permisos ──────────────────────────────────────────────────────────────────────────────────────
def _juego(CO, P, jid):
    return next((j for j in CO.catalogo(P) if j["id"] == jid), None)


def puede_ver(CO, P, viewer, jid):
    return P.rol_de(viewer) is not None and any(j["id"] == jid for j in CO.visibles(P, viewer))


def puede_editar(P, viewer, jid):
    rol = P.rol_de(viewer)
    if rol == "admin":
        return True
    if rol != "moderador":
        return False
    mios = P.juegos_de_moderador(viewer)
    return mios is not None and jid in mios


def puede_horario(P, viewer, jid):
    """★ 05-dic: ¿puede cambiar el horario bonus de ese juego? ADMIN siempre; un moderador con el permiso asignado."""
    if P.rol_de(viewer) == "admin":
        return True
    if not puede_editar(P, viewer, jid):
        return False
    from . import gestion as GE
    return "horario_bonus" in GE.permisos(P, viewer, jid).get("acciones", ())


def _quien(P, viewer):
    return "coordinador:" + (P._login_de(viewer) or f"uid {viewer}")


def _pase(CO, P, jid, entorno):
    j = _juego(CO, P, jid)
    if not j:
        return None
    return ((j.get("pases") or {}).get(entorno)) if entorno in ("live", "test") else None


# ── el contenido de UN juego ──────────────────────────────────────────────────────────────────────
def _lanzamiento(CO, P, jid, ahora):
    for k, v in LZ.tabla(P).items():
        if CO.juego_de_pase(P, k) == jid:
            return {"clave": k, "etiqueta": v.get("etiqueta", ""), "desde": v["desde_t"],
                    "desde_peru": datetime.fromtimestamp(v["desde_t"], _PERU).strftime("%Y-%m-%dT%H:%M"),
                    "libre": ahora >= v["desde_t"]}
    return None


def leer(CO, P, viewer, jid, entorno, ahora):
    if not puede_ver(CO, P, viewer, jid):
        return 404, {"error": "Ese juego no existe o no está asignado a su cuenta."}
    pase = _pase(CO, P, jid, entorno)
    out = {"juego": jid, "entorno": entorno, "pase": pase, "puede_editar": puede_editar(P, viewer, jid),
           "es_admin": P.rol_de(viewer) == "admin", "puede_horario": puede_horario(P, viewer, jid), "lanzamiento": _lanzamiento(CO, P, jid, ahora),
           "servidor": None, "sin_servidor": None}
    out["pagina_local"] = entorno == "live" and not fuentes().get(pase)
    if not pase:
        out["sin_servidor"] = "Este juego no tiene servidor de " + ("prueba." if entorno == "test" else "producción.")
        return 200, out
    try:
        cod, d = _http(pase)
        if cod != 200:
            out["sin_servidor"] = d.get("error") or f"El servidor del juego contestó {cod}."
        else:
            out["servidor"] = {k: d.get(k) for k in ("cambiado", "asistencia", "asistencia_mes", "ruleta",
                                                      "ruleta_resumen", "ruleta_mayor_total", "tira",
                                                      "tira_texto_max", "tira_total_max",
                                                      "ruleta_ropa", "ruleta_mayor", "lucky_star",
                                                      "horario_bonus", "horario_bonus_hay",
                                                      "bonos_azar", "bonos_azar_hay", "bonos_azar_nombres")}
    except SinFuente as e:
        out["sin_servidor"] = str(e)
    return 200, out


def _piezas(clave, lista, donde):
    if not isinstance(lista, list):
        raise ValueError(f"{donde}: una lista.")
    out = []
    for i, p in enumerate(lista, 1):
        if not isinstance(p, dict):
            raise ValueError(f"{donde} {i}: mal armada.")
        out.append({k: p[k] for k in CAMPOS_PIEZA[clave] if k in p})
    return out


def limpiar(clave, valor):
    """-> el valor con SÓLO lo que el juego edita (★ 02-dic). ValueError si la forma no sirve (no viaja nada).
    Las claves viejas pasan tal cual: las valida el juego."""
    if clave == "horario_bonus":
        return limpiar_horario(valor)
    if clave == "bonos_azar":
        return limpiar_bonos(valor)
    if clave not in CAMPOS_PIEZA:
        return valor
    if not isinstance(valor, dict):
        raise ValueError(f"{clave}: mal armado.")
    if clave == "lucky_star":
        return {n: _piezas(clave, valor.get(n) or [], f"Lucky Star {n}") for n in LUCKY_NIVELES}
    out = {"piezas": _piezas(clave, valor.get("piezas"), "pieza")}
    if clave == "ruleta_mayor" and "fuera" in valor:
        out["fuera"] = valor["fuera"]                        # lo que ya no sale: vuelve tal cual
    return out


def limpiar_horario(valor):
    """★ 05-dic: el horario bonus con SÓLO {activo, x, dias} (o "fabrica"). La validación de verdad la hace el juego
    (`horario_bonus.validar`: franjas que no se pisan, de 0 a 24, x1..el tope de `.rate`)."""
    if valor == "fabrica" or (isinstance(valor, dict) and valor.get("fabrica") is True):
        return "fabrica"
    if not isinstance(valor, dict) or not isinstance(valor.get("dias"), dict):
        raise ValueError("horario bonus: mal armado.")
    try:
        x = float(valor.get("x", 2))
    except (TypeError, ValueError):
        raise ValueError("horario bonus: el multiplicador no es un número.") from None
    dias = {}
    for d, franjas in valor["dias"].items():
        if d not in HB_DIAS or not isinstance(franjas, list):
            raise ValueError(f"horario bonus: día desconocido {d!r}.")
        fs = []
        for f in franjas:
            if not isinstance(f, (list, tuple)) or len(f) < 3 or f[2] not in HB_QUE:
                raise ValueError(f"horario bonus: una franja del {d} está mal armada.")
            fs.append([f[0], f[1], f[2]])
        dias[d] = fs
    return {"activo": bool(valor.get("activo", True)), "x": x, "dias": dias}


def limpiar_bonos(valor):
    """★ 06-dic: los bonos al azar con SÓLO {soplon|sapo: {activo, exp, desde, hasta, dias}} (o "fabrica"). La validación
    de verdad la hace el juego (`bonos_azar.validar`: EXP 1..65535, desde < hasta en 0..24, días de la semana)."""
    if valor == "fabrica" or (isinstance(valor, dict) and valor.get("fabrica") is True):
        return "fabrica"
    if not isinstance(valor, dict):
        raise ValueError("bonos al azar: mal armado.")
    out = {}
    for k in BA_BONOS:
        b = valor.get(k)
        if not isinstance(b, dict) or not isinstance(b.get("dias"), list) or any(d not in HB_DIAS for d in b["dias"]):
            raise ValueError(f"bonos al azar: el {k} está mal armado.")
        out[k] = {"activo": b.get("activo") is True, "exp": b.get("exp"), "desde": b.get("desde"), "hasta": b.get("hasta"),
                  "dias": [d for d in HB_DIAS if d in b["dias"]]}
    return out


def _al_juego(pase, ruta, clave, cuerpo):
    """POST al juego; un 404 a la Lucky Star es «no está en este server», no «sin contenido»."""
    try:
        return _http(pase, ruta, cuerpo)
    except SinFuente as e:
        if clave == "lucky_star" and e.codigo == 404:
            return 404, {"error": SIN_LUCKY, "sin_lucky": True}
        if clave == "horario_bonus" and e.codigo == 404:
            return 404, {"error": SIN_HORARIO, "sin_horario": True}
        if clave == "bonos_azar" and e.codigo == 404:
            return 404, {"error": SIN_AZAR, "sin_azar": True}
        return 503, {"error": str(e)}


def guardar(CO, P, viewer, d, ahora):
    jid, entorno, clave = str(d.get("juego") or ""), str(d.get("entorno") or ""), d.get("clave")
    if not puede_ver(CO, P, viewer, jid):
        return 404, {"error": "Ese juego no existe o no está asignado a su cuenta."}
    if not puede_editar(P, viewer, jid):
        return 403, {"error": "Su cuenta puede mirar este juego, pero no cambiar su contenido."}
    if clave == "lanzamiento":
        return guardar_lanzamiento(CO, P, viewer, jid, d.get("valor"), ahora)
    if clave not in CLAVES_JUEGO:
        return 400, {"error": "clave: " + " · ".join(CLAVES_JUEGO + ("lanzamiento",))}
    if clave in ("horario_bonus", "bonos_azar") and not puede_horario(P, viewer, jid):   # ★ mueven la economía de todos
        return 403, {"error": ("Para cambiar el horario bonus (EXP y RCoin de todo el server)" if clave == "horario_bonus"
                               else "Para prender o apagar los bonos al azar (Soplón y Sapo)")
                              + " hace falta el permiso «Eventos x2», que asigna un ADMIN."}
    pase = _pase(CO, P, jid, entorno)
    if not pase:
        return 404, {"error": "Ese juego no tiene ese servidor."}
    try:
        valor = limpiar(clave, d.get("valor"))
    except ValueError as e:
        return 400, {"error": str(e)}
    cod, r = _al_juego(pase, "", clave, {"clave": clave, "valor": valor, "quien": _quien(P, viewer)})
    if cod == 200:
        P._auditar(viewer, f"contenido · {clave}", None, pase, "guardado desde el Coordinador")
    return cod, r


def previa(CO, P, viewer, d):
    jid, entorno = str(d.get("juego") or ""), str(d.get("entorno") or "")
    if not puede_ver(CO, P, viewer, jid):
        return 404, {"error": "Ese juego no existe o no está asignado a su cuenta."}
    pase = _pase(CO, P, jid, entorno)
    if not pase:
        return 404, {"error": "Ese juego no tiene ese servidor."}
    clave = d.get("clave")
    try:
        valor = limpiar(clave, d.get("valor"))
    except ValueError as e:
        return 400, {"error": str(e)}
    return _al_juego(pase, "/previa", clave, {"clave": clave, "valor": valor, "mes": d.get("mes")})


def items(CO, P, viewer, jid, entorno, q):
    if not puede_ver(CO, P, viewer, jid):
        return 404, {"error": "Ese juego no existe o no está asignado a su cuenta."}
    pase = _pase(CO, P, jid, entorno)
    if not pase:
        return 404, {"error": "Ese juego no tiene ese servidor."}
    try:
        import urllib.parse
        return _http(pase, "/items?q=" + urllib.parse.quote(str(q or "")[:60]))
    except SinFuente as e:
        return 503, {"error": str(e)}


def guardar_lanzamiento(CO, P, viewer, jid, v, ahora):
    """{desde_peru: "AAAA-MM-DDTHH:MM", etiqueta}. Sólo ADMIN. Escribe `config/lanzamientos.json` (lo relee solo)."""
    if P.rol_de(viewer) != "admin":
        return 403, {"error": "La fecha de apertura la cambia un ADMIN."}
    lz = _lanzamiento(CO, P, jid, ahora)
    if not lz:
        return 404, {"error": "Este juego no tiene lanzamiento."}
    v = v if isinstance(v, dict) else {}
    try:
        cuando = datetime.strptime(str(v.get("desde_peru") or ""), "%Y-%m-%dT%H:%M").replace(tzinfo=_PERU)
    except ValueError:
        return 400, {"error": "La fecha tiene que ser día y hora (hora de Perú)."}
    etiqueta = str(v.get("etiqueta", lz["etiqueta"]) or "").strip().upper()
    if etiqueta not in ("", "BETA", "ALPHA"):
        return 400, {"error": "Etiqueta: BETA, ALPHA o ninguna."}
    ruta = os.path.join(os.path.dirname(os.path.abspath(P.ruta_base_portero())), "config", "lanzamientos.json")
    with _lanz_lock:
        try:
            with open(ruta, encoding="utf-8") as f:
                actual = json.load(f) or {}
        except FileNotFoundError:
            actual = {}
        except (OSError, ValueError):
            return 500, {"error": "lanzamientos.json está ilegible: no lo piso. Hay que revisarlo a mano."}
        actual.setdefault(lz["clave"], {}).update({"desde": cuando.isoformat(), "etiqueta": etiqueta})
        os.makedirs(os.path.dirname(ruta), exist_ok=True)
        tmp = ruta + ".nuevo"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(actual, f, ensure_ascii=False, indent=2)
        os.replace(tmp, ruta)
    P._auditar(viewer, "contenido · lanzamiento", None, lz["clave"], f"abre {cuando.isoformat()} {etiqueta}".strip())
    return 200, {"ok": True, "lanzamiento": _lanzamiento(CO, P, jid, ahora)}


# ── NOVEDADES (una para toda la red) ──────────────────────────────────────────────────────────────
def _fuente_novedades():
    return (os.environ.get("R2_NOVEDADES_FUENTE") or NOVEDADES_FUENTE_DEFECTO).strip()


def _huella(lista):
    return hashlib.sha256(json.dumps(lista, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()[:16]


def _mapa_noticias(CO, P):
    """{nombre en las noticias: juego del catálogo} (sólo los juegos que declaran `"noticias"` en juegos.json)."""
    return {j["noticias"]: j for j in CO.catalogo(P) if j.get("noticias")}


def _editables(CO, P, viewer):
    """Los `juego` de noticia que esa cuenta puede tocar."""
    if P.rol_de(viewer) == "admin":
        return set(_mapa_noticias(CO, P)) | {NOTICIAS_GENERAL}
    return {n for n, j in _mapa_noticias(CO, P).items() if puede_editar(P, viewer, j["id"])}


def leer_novedades(CO, P, viewer):
    if P.rol_de(viewer) is None:
        return 401, {"error": "Tiene que entrar con Discord o Google."}
    try:
        cod, d = _http(_fuente_novedades())
    except SinFuente as e:
        return 200, {"sin_servidor": str(e), "noticias": [], "juegos": [], "base": None}
    if cod != 200:
        return 200, {"sin_servidor": d.get("error") or f"El servidor contestó {cod}.", "noticias": [], "juegos": [],
                     "base": None}
    lista = d.get("noticias") or []
    ed = _editables(CO, P, viewer)
    vistos = {j["id"] for j in CO.visibles(P, viewer)}
    mapa = _mapa_noticias(CO, P)
    juegos = [{"id": n, "juego": j["id"], "nombre": j.get("corto") or j.get("nombre"), "editable": n in ed,
               "color": ((j.get("panel") or {}).get("color")) or "81,216,229"}
              for n, j in mapa.items() if j["id"] in vistos or n in ed]
    juegos.append({"id": NOTICIAS_GENERAL, "juego": None, "nombre": "General", "editable": NOTICIAS_GENERAL in ed,
                   "color": "81,216,229"})
    return 200, {"noticias": [dict(n, editable=n.get("juego", "r2beat") in ed) for n in lista],
                 "juegos": juegos, "base": _huella(lista), "etiquetas": d.get("etiquetas") or [],
                 "etiquetas_general": d.get("etiquetas_general") or [], "noticias_max": d.get("noticias_max"),
                 "texto_max": d.get("noticia_texto_max"), "cambiado": (d.get("cambiado") or {}).get("noticias")}


def guardar_novedades(CO, P, viewer, d):
    """{noticias: [...], base}. El moderador sólo toca las de SUS juegos: lo demás se conserva tal cual."""
    if P.rol_de(viewer) is None:
        return 401, {"error": "Tiene que entrar con Discord o Google."}
    ed = _editables(CO, P, viewer)
    if not ed:
        return 403, {"error": "Su cuenta no tiene juegos asignados para editar novedades."}
    nuevas = d.get("noticias")
    if not isinstance(nuevas, list):
        return 400, {"error": "noticias: una lista."}
    limpias = []
    for i, n in enumerate(nuevas, 1):
        if not isinstance(n, dict):
            return 400, {"error": f"noticia {i}: mal armada."}
        n = {k: v for k, v in n.items() if k not in ("editable", "id")}
        if n.get("juego", "r2beat") not in ed:
            return 403, {"error": f"«{str(n.get('titulo') or '')[:40]}»: ese juego no está asignado a su cuenta."}
        limpias.append(n)
    fuente = _fuente_novedades()
    try:
        cod, actual = _http(fuente)
        if cod != 200:
            return 503, {"error": actual.get("error") or "El servidor de las novedades no contesta."}
        lista = actual.get("noticias") or []
        if d.get("base") != _huella(lista):
            return 409, {"error": "Alguien cambió las novedades mientras usted editaba. Se recargan: revise y vuelva "
                                  "a guardar."}
        quedan = [n for n in lista if n.get("juego", "r2beat") not in ed]       # lo que NO es suyo, intacto
        cod, r = _http(fuente, "", {"clave": "noticias", "valor": quedan + limpias, "quien": _quien(P, viewer)})
    except SinFuente as e:
        return 503, {"error": str(e)}
    if cod != 200:
        return cod, r
    P._auditar(viewer, "contenido · novedades", None, fuente, f"{len(limpias)} propias, {len(quedan)} de otros")
    return leer_novedades(CO, P, viewer)
