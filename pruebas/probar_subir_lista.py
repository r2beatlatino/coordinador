# -*- coding: utf-8 -*-
"""probar_subir_lista — que un corte de la red NUNCA deje publicada una lista incompleta.

El 26-dic la subida de la lista de Eñeñosbit se cortó y quedó publicado un pedazo. Acá el «VPS» es una carpeta de esta
máquina y las órdenes las corre un `sh` de verdad; lo que se corta a propósito es la conexión. Sin red ni claves.
"""
import base64
import os
import subprocess
import sys
import tempfile
from pathlib import Path

for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "herramientas" / "contenedores" / "usa"))
import subir_lista as S  # noqa: E402

VIEJA = b"la lista de antes"
NUEVA = base64.b64encode(os.urandom(150_000))          # no se comprime mucho: da varios pedazos
fallas = []


def bien(que, ok):
    print(("  ok  " if ok else "  ⛔  ") + que)
    if not ok:
        fallas.append(que)


class Red:
    """Un ssh que falla según `plan(n, orden, entrada)`: 'corta' = llega la mitad y el otro lado NO se entera (como el 26-dic);
    'cambia' = un byte distinto; 'muda' = la orden corrió, pero la respuesta se perdió; 'baja' = la respuesta llega a medias."""
    def __init__(self, plan=lambda *a: None):
        self.plan, self.n, self.subidos = plan, 0, 0

    def __call__(self, orden, entrada=None, espera=25):
        self.n += 1
        que = self.plan(self.n, orden, entrada)
        if entrada is not None:
            self.subidos += 1
            if que == "corta":
                entrada = entrada[:len(entrada) // 2]
            elif que == "cambia":
                entrada = bytes([entrada[0] ^ 1]) + entrada[1:]
        r = subprocess.run(["sh", "-c", orden], input=entrada or b"", stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        if que in ("corta", "muda"):
            raise subprocess.TimeoutExpired("ssh", espera)
        r.check_returncode()
        return r.stdout[:len(r.stdout) // 2] if que == "baja" else r.stdout


def caso(plan=lambda *a: None, vieja=VIEJA):
    """Devuelve (¿publicó?, lo publicado, la .antes, los nombres que quedaron, la red)."""
    with tempfile.TemporaryDirectory() as t:
        t = Path(t)
        d = t / "web" / "lista.jws"
        d.parent.mkdir()
        if vieja is not None:
            d.write_bytes(vieja)
        red = Red(plan)
        try:
            S.publicar(red, d.as_posix(), NUEVA, intentos=3, pausa=0, trabajo=(t / "tr").as_posix())
            ok = True
        except S.NoSePudo:
            ok = False
        lee = lambda p: p.read_bytes() if p.exists() else None                                          # noqa: E731
        return ok, lee(d), lee(d.with_name("lista.jws.antes")), sorted(x.name for x in d.parent.iterdir()), red


print("publicar")
ok, hay, antes, quedan, red = caso()
bien("sin cortes: queda la nueva entera y la vieja en .antes", ok and hay == NUEVA and antes == VIEJA and quedan == ["lista.jws", "lista.jws.antes"])
PEDAZOS = red.subidos
bien(f"va en varios pedazos ({PEDAZOS})", PEDAZOS >= 2)
ok, hay, antes, quedan, red = caso(vieja=NUEVA)
bien("si ya es la publicada, no sube nada ni toca la .antes", ok and hay == NUEVA and red.subidos == 0 and quedan == ["lista.jws"])
ok, hay, antes, quedan, _ = caso(vieja=None)
bien("la primera vez, sin vieja", ok and hay == NUEVA and quedan == ["lista.jws"])

vistos = set()


def cada_uno_una_vez(n, orden, entrada):
    if entrada is None or entrada in vistos:
        return None
    vistos.add(entrada)
    return "corta" if len(vistos) % 2 else "cambia"


ok, hay, antes, _, red = caso(cada_uno_una_vez)
bien("cada pedazo falla una vez: reintenta y queda entera", ok and hay == NUEVA and antes == VIEJA and red.subidos == 2 * PEDAZOS)
for falla in ("corta", "cambia"):
    ok, hay, antes, quedan, _ = caso(lambda n, o, e: falla if e is not None else None)
    bien(f"siempre «{falla}»: avisa y queda la vieja, sin tocar", not ok and hay == VIEJA and quedan == ["lista.jws"])
una = []
ok, hay, antes, _, _ = caso(lambda n, o, e: una.append(1) or "muda" if ".nueva" in o and not una else None)
bien("se pierde la respuesta después de publicar: el reintento no pisa la .antes", ok and una and hay == NUEVA and antes == VIEJA)

print("traer")
with tempfile.TemporaryDirectory() as t:
    f = Path(t, "lista.json")
    f.write_bytes(NUEVA)
    bien("una bajada a medias se repite", S.traer(Red(lambda n, o, e: "baja" if n == 1 else None), f.as_posix(), 3, 0) == NUEVA)
    try:
        S.traer(Red(lambda *a: "baja"), f.as_posix(), 3, 0)
        bien("siempre a medias: avisa", False)
    except S.NoSePudo:
        bien("siempre a medias: avisa", True)

print("⟲ el control al revés: la orden vieja, con el mismo corte")
with tempfile.TemporaryDirectory() as t:
    d = Path(t, "lista.jws").as_posix()
    Path(d).write_bytes(VIEJA)
    try:
        Red(lambda *a: "corta")(f"cat > {d}.nueva && chmod 644 {d}.nueva && mv {d}.nueva {d}", NUEVA)
    except subprocess.TimeoutExpired:
        pass
    bien("deja publicado un pedazo (si no, esta prueba no estaría probando el corte)", Path(d).read_bytes() == NUEVA[:len(NUEVA) // 2])

print("\n⛔ fallaron: %d" % len(fallas) if fallas else "\ntodo bien")
sys.exit(bool(fallas))
