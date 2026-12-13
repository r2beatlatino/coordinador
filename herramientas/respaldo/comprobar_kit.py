# -*- coding: utf-8 -*-
"""comprobar_kit — ¿llegó entero el kit al pendrive / a la otra PC? Compara cada archivo con MANIFIESTO.json. No pide contraseña.

    python comprobar_kit.py [carpeta del kit]        # por defecto, la carpeta de arriba de este archivo
"""
import hashlib
import json
import sys
from pathlib import Path


def comprobar(kit):
    man = json.loads((kit / "MANIFIESTO.json").read_text("utf-8"))["partes"]
    mal = [] if man else ["el manifiesto está vacío"]
    for nombre, m in man.items():
        p = kit / nombre
        if not p.is_file():
            mal.append(f"{nombre}: FALTA" + (" (es opcional)" if nombre.startswith("4_") else ""))
            print("⛔", mal[-1])
            continue
        h = hashlib.sha256()
        with open(p, "rb") as f:
            for b in iter(lambda: f.read(1 << 20), b""):
                h.update(b)
        bien = h.hexdigest() == m["sha256"]
        print("✔" if bien else "⛔", nombre, "" if bien else "· DAÑADO: copialo de nuevo", flush=True)
        if not bien:
            mal.append(nombre)
    return mal


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    mal = comprobar(Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1])
    print("\n⛔ Hay problemas en: " + ", ".join(mal) if mal else "\n✔ El kit está entero.")
    sys.exit(bool(mal))
