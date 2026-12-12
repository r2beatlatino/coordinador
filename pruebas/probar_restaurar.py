# -*- coding: utf-8 -*-
"""probar_restaurar — las cuentas de `restaurar.py` que no necesitan Docker (el simulacro entero va aparte: RECONSTRUIR.md §3)."""
import json
import sys
import tempfile
from pathlib import Path

for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ / "herramientas" / "respaldo"))
import respaldo  # noqa: E402
import restaurar as R  # noqa: E402

bien = mal = 0


def ver(cond, que):
    global bien, mal
    print(("  ✔ " if cond else "  ✘ ") + que)
    bien, mal = bien + bool(cond), mal + (not cond)


V = "var/lib/docker/volumes/enenos_"
p = R.repartir({"cosas": [
    {"nombre": "a", "tipo": "sqlite", "ruta": V + "cuentas_datos/_data/cuentas.db"},
    {"nombre": "b", "tipo": "carpeta", "ruta": V + "cuentas_datos/_data/config", "archivos": {"admin.txt": "x"}},
    {"nombre": "c", "tipo": "archivo", "ruta": "opt/enenos/.env"},
    {"nombre": "d", "tipo": "carpeta", "ruta": "etc/cron.d", "archivos": {"eda": "x"}}]})
ver(p["volumenes"] == {"enenos_cuentas_datos": [V + "cuentas_datos/_data/cuentas.db", V + "cuentas_datos/_data/config/admin.txt"]},
    "lo de cada volumen va a SU volumen, carpetas incluidas")
ver(p["pila"] == ["opt/enenos/.env"] and p["maquina"] == ["etc/cron.d/eda"], "la pila y lo de la máquina, separados (el cron no arranca solo)")
ver(R.man_proyecto(p) == "enenos", "el proyecto sale del nombre de los volúmenes")

t, n = R.cambiar_ip("IP=1.2.3.4\nA: \"1.2.3.4:80\"\nfin 1.2.3.4.", "1.2.3.4", "9.9.9.9")
ver(n == 3 and "1.2.3.4" not in t, f"cambia la IP en todos lados ({n})")
t, n = R.cambiar_ip("11.2.3.4 1.2.3.40 1.2.3.4.5", "1.2.3.4", "9.9.9.9")
ver(n == 0, "⟲ control: no toca otra IP que la contiene")

# control: en una máquina que ya tiene la pila, no corre
with tempfile.TemporaryDirectory() as tmp:
    caja = Path(tmp)
    (caja / "datos").mkdir()
    (caja / "MANIFIESTO.json").write_text(json.dumps({"fecha_utc": "x", "cosas": []}))
    guardado, R.PILA = R.PILA, str(caja / "pila").lstrip("/") + "/"
    try:
        Path("/" + R.PILA).mkdir(parents=True, exist_ok=True) if sys.platform != "win32" else None
        if sys.platform == "win32":
            print("  · (en Windows se salta el control de la máquina ocupada)")
        else:
            (Path("/" + R.PILA) / ".env").write_text("R2_IP_PUBLICA=1.2.3.4\n")
            ver(R.main(["--caja", str(caja)]) == 2, "⟲ control: si ya hay una pila, se NIEGA")
    finally:
        R.PILA = guardado

# `solo`: de una carpeta enorme, únicamente lo que calza
lista = {c["nombre"]: c for c in json.loads((RAIZ / "herramientas/respaldo/respaldo_vps.json").read_text("utf-8"))["cosas"]}
ver(any("solo" in c for c in lista.values()), "la lista guarda de releases/ sólo las listas y el launcher")
ver(len(respaldo.leer_lista(RAIZ / "herramientas/respaldo/respaldo_vps.json")) == len(lista), "la lista está bien escrita")

print(f"\nprobar_restaurar: {bien} ✔ · {mal} ✘")
sys.exit(1 if mal else 0)
