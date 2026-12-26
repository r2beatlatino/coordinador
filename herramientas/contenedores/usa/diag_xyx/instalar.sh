#!/usr/bin/env bash
# instalar.sh: deja el diagnóstico de SÓLO LECTURA del Eñeñosbit 2027 (prod y prueba) para una llave de SSH.
#   bash instalar.sh "ssh-ed25519 AAAA…" <nombre>      agrega (o renueva) la llave de <nombre>
#   Quitar a alguien:  borrar su línea en /home/enenosbit-diag/.ssh/authorized_keys
#   Quitar todo:       userdel -r enenosbit-diag; rm /etc/sudoers.d/enenosbit-diag; rm -r /opt/enenos/diag_xyx
# No reinicia nada, tampoco sshd.
set -euo pipefail
LLAVE="$(printf '%s' "${1:?falta la llave pública}" | awk '{print $1" "$2}')"
NOMBRE="$(printf '%s' "${2:?falta el nombre}" | tr -cd 'a-z0-9')"
AQUI="$(cd "$(dirname "$0")" && pwd)"
U=enenosbit-diag; D=/opt/enenos/diag_xyx
printf '%s\n' "$LLAVE" | ssh-keygen -lf - >/dev/null || { echo "esa llave no se entiende"; exit 1; }
install -d -o root -g root -m 755 "$D"
[ "$AQUI" = "$D" ] || install -o root -g root -m 755 "$AQUI"/{diag_xyx.py,diag_xyx_entrada.sh,instalar.sh} "$D/"
# GUIA.md (el saludo) no va en esta repo, que es pública: si está al lado, se instala
[ "$AQUI" = "$D" ] || [ ! -f "$AQUI/GUIA.md" ] || install -o root -g root -m 644 "$AQUI/GUIA.md" "$D/"
# la clave de las marcas de IP: una sola vez (si cambia, las marcas viejas dejan de coincidir con las nuevas)
[ -s "$D/clave_ip" ] || ( umask 077; head -c 32 /dev/urandom | base64 -w0 > "$D/clave_ip" )
chown root:root "$D/clave_ip"; chmod 600 "$D/clave_ip"
id "$U" >/dev/null 2>&1 || useradd --system --create-home --home-dir "/home/$U" --shell /bin/sh "$U"
T="$(mktemp)"; echo "$U ALL=(root) NOPASSWD: $D/diag_xyx.py" > "$T"
visudo -cqf "$T" && install -o root -g root -m 440 "$T" "/etc/sudoers.d/$U"; rm -f "$T"
# la carpeta y la lista de llaves son de root: ese usuario las lee, no las cambia
install -d -o root -g "$U" -m 750 "/home/$U/.ssh"
F="/home/$U/.ssh/authorized_keys"; touch "$F"
{ grep -v " $U-$NOMBRE\$" "$F" || true; echo "restrict,command=\"$D/diag_xyx_entrada.sh\" $LLAVE $U-$NOMBRE"; } > "$F.n"
chown root:"$U" "$F.n"; chmod 640 "$F.n"; mv "$F.n" "$F"
echo "listo: $U-$NOMBRE"
