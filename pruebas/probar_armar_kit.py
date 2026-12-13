# -*- coding: utf-8 -*-
"""probar_armar_kit — el kit de la PC se abre, está entero y no calla lo que no pudo leer. Pide `age` y `git`.

    python pruebas/probar_armar_kit.py
"""
import io
import json
import shutil
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ / "herramientas" / "respaldo"))
sys.stdout.reconfigure(encoding="utf-8")
import armar_kit as K  # noqa: E402

mal = []


def ver(ok, que):
    print(("  ✔ " if ok else "  ⛔ ") + que)
    if not ok:
        mal.append(que)


def main():
    if not shutil.which("age"):
        print("⛔ falta age: esta prueba no probaría nada")
        return 1
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
        t = Path(t)
        # una llave «del dueño» inventada, para poder abrir como lo haría él
        k = subprocess.run(["age-keygen"], capture_output=True, text=True, check=True).stdout
        (t / "duenio.txt").write_text(k, "utf-8")
        K.AQUI = t
        (t / "llave_publica.txt").write_text(next(x.split(": ")[1] for x in k.splitlines() if "public key" in x), "utf-8")
        r = t / "repo"
        r.mkdir()
        g = lambda *a: subprocess.run(["git", "-C", str(r), "-c", "user.name=x", "-c", "user.email=x@x", *a], check=True, capture_output=True)
        g("init", "-q", "-b", "main")
        (r / "año.txt").write_text("uno", "utf-8")
        g("add", "-A")
        g("commit", "-qm", "uno")
        (r / "año.txt").write_text("dos", "utf-8")
        (r / "nuevo.txt").write_text("nuevo", "utf-8")
        (r / "node_modules").mkdir()
        (r / "node_modules" / "x.js").write_text("no", "utf-8")
        (t / "mezcla").mkdir()
        for n, b in (("chico.py", b"x"), ("grande.py", b"x" * 2000), ("foto.bmp", b"x")):
            (t / "mezcla" / n).write_bytes(b)
        lista = {"partes": [{"archivo": "p.tar.gz.age", "tipo": "repos", "que_trae": "x", "rutas": {"r": str(r)}},
                            {"archivo": "h.bundle.age", "tipo": "bundle", "que_trae": "x", "ruta": str(r)},
                            {"archivo": "f.tar.gz.age", "tipo": "carpetas", "que_trae": "x", "rutas": {"f": str(t / "mezcla")}, "solo": ["*.py"], "tope_mb": 0.001},
                            {"archivo": "c.txt", "tipo": "copia", "que_trae": "x", "ruta": str(r / "nuevo.txt")}]}
        m = K.armar(lista, t / "kit")
        ver(set(m["partes"]) == {"p.tar.gz.age", "h.bundle.age", "f.tar.gz.age", "c.txt"}, "salen las cuatro partes y el manifiesto")
        abrir = lambda f: subprocess.run(["age", "-d", "-i", str(t / "duenio.txt"), str(t / "kit" / f)], capture_output=True, check=True).stdout
        tar = tarfile.open(fileobj=io.BytesIO(abrir("p.tar.gz.age")))
        ver(sorted(tar.getnames()) == ["r/historia.bundle", "r/sin_guardar/año.txt", "r/sin_guardar/nuevo.txt"],
            "★ el dueño lo abre: la historia y lo sin guardar, sin node_modules")
        ver(tar.extractfile("r/sin_guardar/año.txt").read() == b"dos", "lo sin guardar es la versión de ahora")
        ver(tarfile.open(fileobj=io.BytesIO(abrir("f.tar.gz.age"))).getnames() == ["f/chico.py"], "el filtro deja sólo lo pedido (ni la foto ni lo que pasa el tope)")
        (t / "h.bundle").write_bytes(abrir("h.bundle.age"))
        subprocess.run(["git", "clone", "-q", str(t / "h.bundle"), str(t / "vuelta")], check=True, capture_output=True)
        ver((t / "vuelta" / "año.txt").read_text("utf-8") == "uno", "★ la historia se clona y trae lo guardado")
        ver(not list((t / "kit").glob("*.parcial")) and not [x for x in (t / "kit").iterdir() if x.is_dir()], "no queda nada a medias ni descifrado")
        # ⟲ al revés
        f = t / "kit" / "p.tar.gz.age"
        b = bytearray(f.read_bytes())
        b[len(b) // 2] ^= 1
        f.write_bytes(b)
        ver(subprocess.run(["age", "-d", "-i", str(t / "duenio.txt"), str(f)], capture_output=True).returncode != 0, "⟲ con un bit cambiado NO se abre")
        try:
            K.armar({"partes": [{"archivo": "z.tar.gz.age", "tipo": "carpetas", "que_trae": "x", "rutas": {"z": str(t / "no_existe")}}]}, t / "kit2")
            ver(False, "⟲ una carpeta que falta FRENA")
        except K.Falla:
            ver(not (t / "kit2" / "z.tar.gz.age").exists(), "⟲ una carpeta que falta FRENA y no deja un archivo que parezca bueno")
    print("⛔ " + "; ".join(mal) if mal else "✔ todo bien")
    return int(bool(mal))


if __name__ == "__main__":
    sys.exit(main())
