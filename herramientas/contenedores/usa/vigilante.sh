#!/bin/bash
# vigilante.sh — 26-nov-2026. Cada minuto (cron) prueba los servicios y ANOTA SÓLO LO QUE IMPORTA:
#   · cada falla (con la hora, el código y cuánto tardó), · cuando vuelve, · y un resumen por hora ("ok 60/60").
# Nació de un reporte "No hay conexión con el servicio de cuentas" que no dejó rastro: Cuenta Eñeños anota sólo lo que
# sale bien, y los Caddy no tenían plazos (un pedido colgado no se anota nunca). Con esto, la próxima vez hay hora y lugar.
#
# Va en DOS lados para separar «se cayó el servicio» de «se cortó el camino»:
#   · afuera (Chile): por Cloudflare, como un jugador      · adentro (Miami): directo al contenedor, sin Caddy
#
# Uso:   vigilante.sh nombre=URL [nombre=tcp://host:puerto ...]      (lo lanza /etc/cron.d/vigilante_enenos)
# Log:   /var/log/vigilante_enenos.log        Estado: /var/lib/vigilante_enenos/
LOG=/var/log/vigilante_enenos.log
EST=/var/lib/vigilante_enenos
LENTO=5          # segundos: más que esto se anota como «lento» aunque conteste
mkdir -p "$EST"
ahora() { date -u '+%Y-%m-%d %H:%M:%SZ'; }
hora=$(date -u '+%Y-%m-%d %H')

for par in "$@"; do
    nombre=${par%%=*}; url=${par#*=}
    t0=$(date +%s.%N)
    if [[ $url == tcp://* ]]; then
        hp=${url#tcp://}
        if timeout 8 bash -c "exec 3<>/dev/tcp/${hp%:*}/${hp##*:}" 2>/dev/null; then cod=ok; else cod=sin_conexion; fi
    else
        cod=$(curl -s -o /dev/null -m 15 -w '%{http_code}' "$url"); [[ $cod == 000 ]] && cod=sin_respuesta
    fi
    seg=$(echo "$(date +%s.%N) - $t0" | bc); seg=$(printf '%.1f' "$seg")
    bien=0; { [[ $cod == ok || $cod == 2* ]]; } && bien=1
    lento=$(echo "$seg > $LENTO" | bc)

    antes=$(cat "$EST/$nombre.estado" 2>/dev/null || echo 1)
    if [[ $bien == 0 ]]; then
        echo "$(ahora) ⛔ $nombre FALLA $cod (${seg}s)" >> "$LOG"
    elif [[ $antes == 0 ]]; then
        echo "$(ahora) ✅ $nombre volvió (${seg}s)" >> "$LOG"
    elif [[ $lento == 1 ]]; then
        echo "$(ahora) 🐢 $nombre lento (${seg}s)" >> "$LOG"
    fi
    echo $bien > "$EST/$nombre.estado"

    # el resumen por hora: se cuenta acá y se escribe al cambiar de hora
    f="$EST/$nombre.hora"; { [[ -f $f ]] && read -r h tot ok max < "$f"; } || { h=$hora; tot=0; ok=0; max=0; }
    if [[ $h != "$hora" ]]; then
        [[ $tot -gt 0 ]] && echo "$h:00Z · $nombre ok $ok/$tot (máx ${max}s)" >> "$LOG"
        h=$hora; tot=0; ok=0; max=0
    fi
    tot=$((tot + 1)); ok=$((ok + bien)); [[ $(echo "$seg > $max" | bc) == 1 ]] && max=$seg
    echo "$h $tot $ok $max" > "$f"
done
