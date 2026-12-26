#!/bin/sh
# diag_xyx_entrada.sh: lo ÚNICO que corre al entrar con la llave del diagnóstico del Eñeñosbit (ver instalar.sh).
# De lo que escribe quien entra sólo pasan letras minúsculas, dígitos y espacios; el .py valida cada palabra.
o=$(printf '%s' "${SSH_ORIGINAL_COMMAND:-}" | tr -cd 'a-z0-9 ' | cut -c1-40)
set -f
# shellcheck disable=SC2086
exec sudo -n /opt/enenos/diag_xyx/diag_xyx.py $o
