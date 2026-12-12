#!/bin/sh
# Las IMÁGENES que corren hoy, en un solo .tar por la salida (no deja nada en el VPS). Desde la PC de Eñeños:
#     ssh root@<vps> sh /opt/coordinador/herramientas/respaldo/exportar_imagenes.sh > enenos_imagenes_<fecha>.tar
# No son secretas, pero tampoco van al repo: traen el exe y los charts del 2013. Con prioridad baja: hay gente jugando.
set -eu
cd "${PILA:-/opt/enenos}"
# shellcheck disable=SC2046
exec nice -n 19 docker save $(docker compose config --images | sort -u)
