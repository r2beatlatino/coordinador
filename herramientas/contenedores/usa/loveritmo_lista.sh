#!/usr/bin/env bash
# ★ 11-dic — la LISTA FIRMADA de Love Ritmo para el launcher, como la de Eñeñosbit (moderno_lista.sh) y GunBound.
#
#   Recorre el cliente /opt/enenos/loveritmo_web/cliente/<versión>/ (cada archivo: path, md5, size; el manifest queda
#   cacheado en .trabajo/manifest-<versión>.json) y arma la lista: los archivos, de dónde bajarlos (la CDN
#   cdn.eñeños.link/loveritmo/<versión>/), A QUÉ SERVER entrar y dónde canjear el pase → .trabajo/lista.json (o
#   prueba.json con PRUEBA=1), SIN firmar. La firma (clave de PUBLICACIÓN de la plataforma) la pone loveritmo_firmar.py
#   en la PC de Eñeños, que la sube a /opt/enenos/loveritmo_web/{lista,prueba}.jws →
#   https://ensayo.eñeños.link/loveritmo[-prueba]/lista.jws (enenos-ensayo.caddy).
#
#   ★ Mudarse = LOVERITMO_SERVIDOR=<ip:puerto> y volver a firmar: el launcher pone la IP en el exe en memoria (IPv4).
#   Uso:  bash /opt/enenos/loveritmo_lista.sh [versión]            (prod: 185.147.157.33:16101)
#         PRUEBA=1 bash /opt/enenos/loveritmo_lista.sh [versión]   (prueba: 185.147.157.33:17101)
#   No toca ningún server ni contenedor: sólo escribe el contenido de la lista.
set -euo pipefail
ENS=/opt/enenos
OUT=$ENS/loveritmo_web
VERSION="${1:-${LOVERITMO_VERSION:-2026.12.11}}"
CASA="https://ensayo.xn--eeos-gqab.link"
if [ "${PRUEBA:-0}" = "1" ]; then
    SERVIDOR="${LOVERITMO_SERVIDOR:-185.147.157.33:17101}"; AUD=loveritmo-prueba; NOMBRE=prueba
else
    SERVIDOR="${LOVERITMO_SERVIDOR:-185.147.157.33:16101}"; AUD=loveritmo; NOMBRE=lista
fi
CLIENTE=$OUT/cliente/$VERSION
BASE="https://cdn.xn--eeos-gqab.link/loveritmo/$VERSION/"
TRAB=$OUT/.trabajo
log() { echo "$(date '+%F %T') [loveritmo-lista] $*"; }

[ -d "$CLIENTE" ] || { log "⛔ no está $CLIENTE"; exit 1; }
mkdir -p "$TRAB"
python3 - "$CLIENTE" "$VERSION" "$BASE" "$SERVIDOR" "$CASA/$AUD/canje" "$TRAB/manifest-$VERSION.json" > "$TRAB/$NOMBRE.json" <<'PY'
import hashlib, ipaddress, json, os, re, sys
cliente, version, base, servidor, canje, cache = sys.argv[1:7]
if not re.fullmatch(r"[0-9]{1,8}(\.[0-9]{1,8}){0,7}", version):
    sys.exit(f"⛔ versión inválida para el launcher: {version!r}")
host, _, puerto = servidor.rpartition(":")
try:
    ipaddress.IPv4Address(host)
except ValueError:
    sys.exit(f"⛔ el servidor tiene que ser IPv4:puerto (el exe guarda una IPv4): {servidor!r}")
if not puerto.isdigit():
    sys.exit(f"⛔ puerto inválido: {servidor!r}")
if os.path.exists(cache):
    files = json.load(open(cache, encoding="utf-8"))["files"]
else:
    files = []
    for raiz, dirs, nombres in os.walk(cliente):
        dirs.sort(); nombres.sort()
        for n in nombres:
            p = os.path.join(raiz, n)
            h = hashlib.md5()
            with open(p, "rb") as f:
                for b in iter(lambda: f.read(1 << 20), b""):
                    h.update(b)
            files.append({"path": os.path.relpath(p, cliente).replace(os.sep, "/"), "md5": h.hexdigest(), "size": os.path.getsize(p)})
    json.dump({"version": version, "files": files}, open(cache, "w", encoding="utf-8"), ensure_ascii=False)
for f in files:
    if ".." in f["path"].split("/") or f["path"].startswith("/"):
        sys.exit(f"⛔ ruta inválida: {f['path']!r}")
print(json.dumps({"juego": "loveritmo", "version": version, "base": base, "servidor": servidor, "canje": canje,
                  "exe": "LoveRitmo.exe", "del_usuario": ["NetSetup.ini", "UISetting.dat", "UISetting.ini", "KeyMacro.kif"],
                  "files": files}, ensure_ascii=False))
PY
chmod 644 "$TRAB/$NOMBRE.json"
log "✅ $TRAB/$NOMBRE.json ($VERSION → $SERVIDOR, $AUD): falta FIRMARLA en la PC de Eñeños"
log "   (python herramientas/contenedores/usa/loveritmo_firmar.py$([ "$NOMBRE" = prueba ] && echo " --prueba"))"
