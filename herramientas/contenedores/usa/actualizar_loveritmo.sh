#!/usr/bin/env bash
# actualizar_loveritmo.sh — pone un server de Love Ritmo en lo último de su rama del repo r2beatlatino/LoveRitmo.
#   ★ 11-dic-2026, pedido de Eñeños: «imagen prod y test como las otras repos». Copia de actualizar_moderno.sh.
#
#   bash /opt/enenos/actualizar_loveritmo.sh prueba            # develop → loveritmo-prueba (LOVERITMO_PRUEBA_IMAGEN)
#   bash /opt/enenos/actualizar_loveritmo.sh prod              # main    → loveritmo        (LOVERITMO_IMAGEN)
#   bash /opt/enenos/actualizar_loveritmo.sh <entorno> --forzar
#   cron: /etc/cron.d/enenos-loveritmo
#
# Una vuelta: si la rama cambió → `git archive` → `docker build -f despliegue/Dockerfile` (las PRUEBAS corren dentro del
#   build: si fallan, no hay imagen) = `loveritmo:<entorno>-<commit>` → [prod: RESPALDO de las bases] → .env → reinicia
#   SÓLO ese servicio → espera que quede SANO (HEALTHCHECK = GET /salud del canje). Si no queda sano, VUELVE SOLO a la
#   imagen anterior. En los dos casos el commit queda en `fallido` y no se reintenta hasta que llegue otro.
# ⏸ PAUSAR un entorno: `touch /opt/enenos/loveritmo_<entorno>/pausado` (se reanuda borrándolo).
# ⚠ Reemplazar el contenedor corta a los que están jugando EN ESE server (SIGTERM: guarda y hace el respaldo «cierre»).
# ⛔ El .env no se imprime: se cambia SÓLO la línea de la imagen de ese entorno, con respaldo en $DIR/.env.antes (600).
# El repo es PÚBLICO: se clona por https, sin clave.
set -euo pipefail

ENTORNO="${1:-}"
case "$ENTORNO" in
    prueba) RAMA="${LOVERITMO_PRUEBA_RAMA:-develop}"; SERVICIO="loveritmo-prueba"; VAR="LOVERITMO_PRUEBA_IMAGEN"; VOLUMEN="enenos_loveritmo_prueba_estado" ;;
    prod)   RAMA="${LOVERITMO_PROD_RAMA:-main}";      SERVICIO="loveritmo";        VAR="LOVERITMO_IMAGEN";        VOLUMEN="enenos_loveritmo_estado" ;;
    *) echo "uso: $0 prueba|prod [--forzar]" >&2; exit 2 ;;
esac
FORZAR="${2:-}"
CONJUNTO="${CONJUNTO:-/opt/enenos}"
DIR="$CONJUNTO/loveritmo_$ENTORNO"
REPO="$DIR/LoveRitmo"
URL="${LOVERITMO_REPO_URL:-https://github.com/r2beatlatino/LoveRitmo.git}"
ENV="$CONJUNTO/.env"
log() { echo "$(date '+%F %T') [loveritmo-$ENTORNO] $*"; }

mkdir -p "$DIR"
[ -f "$DIR/pausado" ] && [ "$FORZAR" != "--forzar" ] && exit 0
exec 9>"$DIR/.cerrojo"
flock -n 9 || exit 0                                     # una sola vuelta a la vez por entorno

[ -d "$REPO/.git" ] || git clone -q -b "$RAMA" "$URL" "$REPO"
cd "$REPO"
git fetch -q origin "$RAMA"
AHORA="$(git rev-parse --short=8 "origin/$RAMA")"
ETI="$ENTORNO-$AHORA"
IMG="loveritmo:$ETI"
CORRE="$(grep -E "^$VAR=" "$ENV" | cut -d= -f2-)"
[ -n "$CORRE" ] || { log "⛔ el .env no tiene $VAR: no sigo"; exit 1; }
if [ "$FORZAR" != "--forzar" ]; then
    [ "$CORRE" = "$IMG" ] && exit 0                                   # nada nuevo
    [ "$AHORA" = "$(cat "$DIR/fallido" 2>/dev/null)" ] && exit 0     # ya falló: espera otro commit
fi
log "$ENTORNO ($RAMA): $CORRE → $IMG"
git reset -q --hard "origin/$RAMA"

if docker image inspect "$IMG" >/dev/null 2>&1; then
    log "la imagen $IMG ya estaba armada"
else
    FUENTE="$DIR/fuente-$AHORA"
    rm -rf "$FUENTE" && mkdir -p "$FUENTE"
    git archive HEAD | tar -x -C "$FUENTE"
    if ! docker build -q -f "$FUENTE/despliegue/Dockerfile" -t "$IMG" "$FUENTE" > "$DIR/build-$AHORA.log" 2>&1; then
        log "⛔ no se pudo armar $AHORA (pruebas o build: $DIR/build-$AHORA.log). Sigue el anterior ($CORRE)."
        echo "$AHORA" > "$DIR/fallido"; rm -rf "$FUENTE"
        exit 1
    fi
    rm -rf "$FUENTE"; ls -1t "$DIR"/build-*.log 2>/dev/null | tail -n +6 | xargs -r rm -f
fi

if [ "$ENTORNO" = "prod" ] && docker volume inspect "$VOLUMEN" >/dev/null 2>&1; then
    # RESPALDO de las bases ANTES de tocar nada (API de backup de SQLite: con WAL, copiar el archivo no es respaldar).
    VOL="$(docker volume inspect -f '{{.Mountpoint}}' "$VOLUMEN")"
    RES="/root/respaldo_loveritmo_prod/$(date +%Y%m%d_%H%M%S)_antes_$AHORA"
    mkdir -p "$RES"
    for db in "$VOL"/*.sqlite; do
        [ -f "$db" ] || continue
        python3 - "$db" "$RES/$(basename "$db")" <<'PY'
import sqlite3, sys
src = sqlite3.connect("file:%s?mode=ro" % sys.argv[1], uri=True)
dst = sqlite3.connect(sys.argv[2])
src.backup(dst)
ok = dst.execute("pragma integrity_check").fetchone()[0]
dst.close(); src.close()
print("%s respaldada: integrity=%s" % (sys.argv[1].rsplit("/", 1)[-1], ok))
sys.exit(0 if ok == "ok" else 1)
PY
    done
    log "respaldo de las bases: $RES ($(du -sh "$RES" | cut -f1))"
    ls -1dt /root/respaldo_loveritmo_prod/*/ 2>/dev/null | tail -n +11 | xargs -r rm -rf
fi

poner() {                                    # $1 = imagen: la pone en el .env y reinicia SÓLO este servicio
    sed -i "s|^$VAR=.*|$VAR=$1|" "$ENV"
    (cd "$CONJUNTO" && docker compose up -d --no-deps "$SERVICIO" >/dev/null 2>&1)
}
sano() {                                     # espera hasta ~4 min a que el HEALTHCHECK (/salud) dé healthy
    local id st=""
    for _ in $(seq 48); do
        sleep 5
        id="$(cd "$CONJUNTO" && docker compose ps -q "$SERVICIO")"
        st="$(docker inspect -f '{{.State.Health.Status}}' "$id" 2>/dev/null || true)"
        [ "$st" = "healthy" ] && return 0
    done
    log "estado del contenedor: ${st:-desconocido}"
    return 1
}

install -m 600 "$ENV" "$DIR/.env.antes"
poner "$IMG"
if ! sano; then
    log "⛔ $IMG no quedó sano: VUELVO a $CORRE"
    echo "$AHORA" > "$DIR/fallido"
    poner "$CORRE"
    sano && log "de vuelta en $CORRE, sano" || log "⚠⚠ $CORRE TAMPOCO quedó sano: mirar a mano (docker logs)"
    exit 1
fi
rm -f "$DIR/fallido"
log "✅ $ENTORNO en $AHORA ($IMG)"

# limpieza: imágenes <entorno>-* viejas, menos la que corre y la anterior (para volver atrás a mano)
for t in $(docker images loveritmo --format '{{.Tag}}' | grep "^$ENTORNO-" || true); do
    [ "loveritmo:$t" = "$IMG" ] || [ "loveritmo:$t" = "$CORRE" ] || docker rmi "loveritmo:$t" >/dev/null 2>&1 || true
done
