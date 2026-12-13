# -*- coding: utf-8 -*-
"""armar_kit — TODO lo que sólo vive en la PC, en una carpeta cifrada para llevarse a un pendrive o a la nube.

    python herramientas/respaldo/armar_kit.py --lista kit.json --salida D:/Kit_Enenos [--sólo nombre,nombre]

Junto a `respaldo.py` (las bases del VPS y los secretos) y a las repos de GitHub, es lo que falta para empezar en otra PC.
La lista dice qué lleva cada archivo del kit; las rutas son de esa PC, por eso NO va en la repo (hay un ejemplo: kit_ejemplo.json).

Tipos de parte:
- `copia`     un archivo tal cual (los que YA están cifrados)
- `carpetas`  un .tar.gz con carpetas/archivos (`rutas`), salteando `ignorar` (patrones de nombre)
- `repos`     un .tar.gz con un `git bundle --all` por repo + lo que tenía sin guardar (cambios y archivos nuevos).
              Con `"sin_historia": true`, sólo lo sin guardar
- En `carpetas` y `repos`: `solo` (sólo esos patrones de nombre, p. ej. `*.py`) y `tope_mb` (nada más grande que eso)
- `bundle`    UN `git bundle --all`, sin comprimir (ya viene comprimido): para la historia grande

★ Todo lo que no es `copia` se cifra con `age` para la llave pública de Eñeños y, además, para una llave de UN SOLO USO que
  vive en memoria mientras corre esto: con ella se vuelve a abrir cada archivo ENTERO y se compara su sha256 con lo que entró.
  Al terminar se pierde. Así se sabe que el kit se abre sin pedirle la contraseña a nadie.
⛔ Nada queda descifrado en el disco, salvo los `git bundle`, que necesitan un archivo: van a una carpeta temporal y se borran.
"""
import argparse
import fnmatch
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
from datetime import datetime
from pathlib import Path

AQUI = Path(__file__).resolve().parent
SIEMPRE_FUERA = ["__pycache__", "node_modules", "*.pyc", ".venv", "target"]


class Falla(Exception):
    pass


def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def git(repo, *a, **k):
    r = subprocess.run(["git", "-c", "core.quotepath=off", "-C", str(repo), *a], capture_output=True, **k)
    if r.returncode:
        raise Falla(f"git {a[0]} en {repo}: {r.stderr.decode('utf-8', 'replace')[:300]}")
    return r.stdout


class Cifrador:
    """Un archivo de escritura: lo que entra se hashea y sale cifrado a `final` (recién se llama así cuando está entero)."""

    def __init__(self, final, llaves):
        self.final, self.parcial = final, final.with_name(final.name + ".parcial")
        self.h, self.n = hashlib.sha256(), 0
        self.p = subprocess.Popen(["age", "--encrypt", *sum((["-r", k] for k in llaves), []), "-o", str(self.parcial)],
                                  stdin=subprocess.PIPE)

    def write(self, b):
        self.h.update(b)
        self.n += len(b)
        self.p.stdin.write(b)
        return len(b)

    def flush(self):
        pass

    def cerrar(self):
        self.p.stdin.close()
        if self.p.wait():
            raise Falla(f"age no pudo cifrar {self.final.name}")
        os.replace(self.parcial, self.final)
        return self.h.hexdigest(), self.n


def abrir_y_hashear(archivo, privada):
    """Descifra ENTERO con la llave de un solo uso (por la entrada: nunca toca el disco) -> (sha256, bytes)."""
    p = subprocess.Popen(["age", "--decrypt", "-i", "-", str(archivo)], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    threading.Thread(target=lambda: (p.stdin.write(privada.encode()), p.stdin.close()), daemon=True).start()
    h, n = hashlib.sha256(), 0
    for b in iter(lambda: p.stdout.read(1 << 20), b""):
        h.update(b)
        n += len(b)
    if p.wait():
        raise Falla(f"{archivo.name}: no se pudo volver a abrir")
    return h.hexdigest(), n


def fuera(nombre, patrones):
    return any(fnmatch.fnmatch(nombre.lower(), x.lower()) for x in patrones)


def entra(p, parte):
    """¿Este archivo pasa el filtro de la parte (`solo`, `tope_mb`)?"""
    if parte.get("solo") and not fuera(Path(p).name, parte["solo"]):
        return False
    try:
        return not parte.get("tope_mb") or os.path.getsize(p) <= parte["tope_mb"] * 1e6
    except OSError:
        return True                             # que lo intente leer, y si no puede quede anotado


def meter(tar, origen, dentro, patrones, saltados, parte=None):
    """Un archivo o una carpeta entera al tar. Lo que no se puede leer se ANOTA, no se calla."""
    origen = Path(origen)
    if not origen.exists():
        raise Falla(f"no existe {origen}")
    if origen.is_file():
        lista = [(origen, dentro)]
    else:
        lista = []
        for r, ds, fs in os.walk(origen):
            ds[:] = [d for d in ds if not fuera(d, patrones) and not os.path.islink(os.path.join(r, d))]
            for f in fs:
                if not fuera(f, patrones) and entra(os.path.join(r, f), parte or {}):
                    p = Path(r, f)
                    lista.append((p, f"{dentro}/{p.relative_to(origen).as_posix()}"))
    n = 0
    for p, q in lista:
        try:
            with open(p, "rb") as f:
                i = tar.gettarinfo(arcname=q, fileobj=f)
                if not i.isreg():               # en Windows un enlace duro repetido sale como «link»
                    i.type, i.linkname, i.size = tarfile.REGTYPE, "", os.fstat(f.fileno()).st_size
                tar.addfile(i, Justo(f, i.size))
            n += 1
        except OSError as e:
            saltados.append(f"{p}: {e.strerror or e}")
    return n


class Justo:
    """Un archivo que está creciendo (un log, un chat abierto) entra hasta el tamaño que se anunció, ni un byte más."""

    def __init__(self, f, n):
        self.f, self.n = f, n

    def read(self, k=-1):
        k = self.n if k < 0 else min(k, self.n)
        b = self.f.read(k)
        if len(b) < k:                          # se achicó mientras se leía: se completa, el tar no puede quedar corrido
            b += b"\0" * (k - len(b))
        self.n -= k
        return b


def empacar_repo(tar, repo, dentro, tmp, patrones, saltados, parte):
    b = Path(tmp) / "r.bundle"
    if not parte.get("sin_historia") and git(repo, "for-each-ref", "--count=1"):
        git(repo, "bundle", "create", str(b), "--all", "HEAD")
        git(repo, "bundle", "verify", str(b))
        meter(tar, b, f"{dentro}/historia.bundle", [], saltados)
        b.unlink()
    nuevos = [x for x in git(repo, "ls-files", "-m", "-o", "--exclude-standard", "-z").decode("utf-8").split("\0") if x]
    n = 0
    for x in sorted(set(nuevos)):
        p = Path(repo, x)
        if p.is_file() and not any(fuera(t, patrones) for t in Path(x).parts) and entra(p, parte):
            n += meter(tar, p, f"{dentro}/sin_guardar/{x}", [], saltados)
    return n


def armar(lista, salida, solo=None):
    publicas = [x.strip() for x in (AQUI / "llave_publica.txt").read_text("utf-8").splitlines() if x.strip().startswith("age1")]
    if not publicas:
        raise Falla("llave_publica.txt no tiene ninguna llave age1…")
    k = subprocess.run(["age-keygen"], capture_output=True, text=True, check=True)
    privada = next(x for x in k.stdout.splitlines() if x.startswith("AGE-SECRET-KEY-")) + "\n"
    efimera = next(x.split(":", 1)[1].strip() for x in k.stdout.splitlines() if "public key" in x)
    salida.mkdir(parents=True, exist_ok=True)
    man = salida / "MANIFIESTO.json"
    todo = json.loads(man.read_text("utf-8")) if man.exists() else {"que_es": "el kit de Eñeños", "partes": {}}
    for parte in lista["partes"]:
        if solo and parte["archivo"].split("/")[-1].split(".")[0] not in solo:
            continue
        t0, tipo, saltados, detalle = time.time(), parte["tipo"], [], {}
        final = salida / parte["archivo"]
        final.parent.mkdir(parents=True, exist_ok=True)
        print(f"· {parte['archivo']} …", flush=True)
        if tipo == "copia":
            shutil.copyfile(parte["ruta"], final)
            h, n = sha(parte["ruta"]), final.stat().st_size
            if sha(final) != h:
                raise Falla(f"{final.name}: la copia no salió igual")
        else:
            pat = SIEMPRE_FUERA + parte.get("ignorar", [])
            with tempfile.TemporaryDirectory(dir=salida, ignore_cleanup_errors=True) as tmp:
                c = Cifrador(final, publicas + [efimera])
                if tipo == "bundle":
                    b = Path(tmp) / "h.bundle"
                    git(parte["ruta"], "bundle", "create", str(b), "--all", "HEAD")
                    git(parte["ruta"], "bundle", "verify", str(b))
                    with open(b, "rb") as f:
                        shutil.copyfileobj(f, c, 1 << 20)
                else:
                    with tarfile.open(fileobj=c, mode="w|gz", compresslevel=6, format=tarfile.PAX_FORMAT) as tar:
                        for dentro, ruta in parte["rutas"].items():
                            detalle[dentro] = (empacar_repo(tar, ruta, dentro, tmp, pat, saltados, parte) if tipo == "repos"
                                               else meter(tar, ruta, dentro, pat, saltados, parte))
                h, n = c.cerrar()
            h2, n2 = abrir_y_hashear(final, privada)
            if (h, n) != (h2, n2):
                raise Falla(f"{final.name}: al volver a abrirlo NO es lo mismo que entró")
        todo["partes"][parte["archivo"]] = {
            "que_trae": parte["que_trae"], "cuando": datetime.now().astimezone().isoformat(timespec="seconds"), "bytes": final.stat().st_size,
            "sha256": sha(final), "sha256_abierto": h if tipo != "copia" else None, "archivos": detalle, "no_se_pudo_leer": saltados}
        man.write_text(json.dumps(todo, ensure_ascii=False, indent=1), "utf-8")
        print(f"  ✔ {final.stat().st_size / 1e6:,.0f} MB en {time.time() - t0:.0f} s · "
              + ("copia igual" if tipo == "copia" else "se abre entero y es igual") + (f" · ⚠ {len(saltados)} sin leer" if saltados else ""), flush=True)
    return todo


def main():
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf-8")
    a = argparse.ArgumentParser()
    a.add_argument("--lista", required=True)
    a.add_argument("--salida", required=True)
    a.add_argument("--solo", help="nombres de partes (sin extensión), separados por coma")
    o = a.parse_args()
    try:
        armar(json.loads(Path(o.lista).read_text("utf-8")), Path(o.salida), set(o.solo.split(",")) if o.solo else None)
    except (Falla, subprocess.CalledProcessError) as e:
        print(f"⛔ {e}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
