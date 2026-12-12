# -*- coding: utf-8 -*-
"""probar_respaldo_lista — que NINGÚN juego quede afuera del respaldo.

El 12-dic se descubrió que Eñeñosbit (21-nov) y Love Bit (11-dic) corrían en producción sin estar en
`respaldo_vps.json`: nadie se acordó de agregarlos. Esto lo compara solo: cada volumen de los dos compose tiene que
tener al menos una cosa en la lista, o estar acá abajo con su motivo. No necesita Docker ni age.
"""
import json
import re
import sys
from pathlib import Path

for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass

RAIZ = Path(__file__).resolve().parents[1]
CASA = RAIZ / "herramientas" / "contenedores"
SIN_RESPALDO = {
    "parches_releases": "los clientes de los juegos: van aparte (pesan más de 20 GB)",
    "gunbound_web": "el cliente de GunBound; su lista firmada se guarda desde /opt/enenos/gunbound_web",
    "eda_web": "en el VPS es una carpeta de la máquina y la lista la guarda desde ahí",
    "zona": "en el VPS es una carpeta de la máquina y la lista la guarda desde ahí",
    "web_datos": "certificados del Caddy de adentro: en el VPS los pone el Caddy del sistema (etc/caddy, guardado)",
    "r2beat2013_prueba_juego": "se rearma solo desde develop",
    "moderno_registros": "registros de texto",
    "moderno_prueba_registros": "registros de texto",
}


def volumenes(texto):
    """Los nombres de la sección `volumes:` de más afuera (sin PyYAML: el compose usa etiquetas propias, !override)."""
    partes = re.split(r"(?m)^volumes:[^\n]*\n", texto)
    if len(partes) < 2:
        return set()
    cuerpo = re.split(r"(?m)^\S", partes[-1])[0]
    return set(re.findall(r"(?m)^  ([a-z0-9_]+):", cuerpo))


def faltan(nombres, rutas):
    return sorted(v for v in nombres if v not in SIN_RESPALDO
                  and not any(r.startswith(f"var/lib/docker/volumes/enenos_{v}/_data/") for r in rutas))


bien = mal = 0


def ver(cond, que):
    global bien, mal
    print(("  ✔ " if cond else "  ✘ ") + que)
    bien, mal = bien + bool(cond), mal + (not cond)


rutas = [c["ruta"] for c in json.loads((RAIZ / "herramientas/respaldo/respaldo_vps.json").read_text("utf-8"))["cosas"]]
todos = set()
for f in (CASA / "docker-compose.yml", CASA / "usa" / "docker-compose.override.yml"):
    propios = volumenes(f.read_text("utf-8"))
    ver(bool(propios), f"{f.name}: se leyeron sus volúmenes ({len(propios)})")
    todos |= propios
ver({"cuentas_datos", "loveritmo_estado", "moderno_datos"} <= todos, "están los que tienen que estar (cuentas, Love Bit, Eñeñosbit)")
falta = faltan(todos, rutas)
ver(not falta, f"cada volumen de los compose está en el respaldo{': FALTAN ' + ', '.join(falta) if falta else ''}")
ver(faltan(todos | {"juego_nuevo_datos"}, rutas) == ["juego_nuevo_datos"], "control: un juego nuevo sin su línea SÍ se caza")
ver("loveritmo_estado" in faltan(todos, [r for r in rutas if "loveritmo" not in r]),
    "control: sin las líneas de Love Bit (como estaba el 12-dic) también se caza")
ver(len(rutas) == len(set(rutas)), "ninguna ruta repetida en la lista")

print(f"\nprobar_respaldo_lista: {bien} ✔ · {mal} ✘")
sys.exit(1 if mal else 0)
