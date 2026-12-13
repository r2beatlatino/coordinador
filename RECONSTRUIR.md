# Reconstruir Eñeños desde cero

> Para quien llega **sin ningún contexto** (una persona o una sesión nueva de Claude) con dos cosas:
> **estos repos** y **el respaldo cifrado de Eñeños** (`enenos_respaldo_<fecha>.age`) más su clave.
> ⚠ Esta guía se va completando a medida que el código del Coordinador se muda a este repo (ver «Estado»).

La vista general (qué es cada cosa, qué cuentas hacen falta, qué hacer si sólo se perdió la PC): [`EMPEZAR.md`](EMPEZAR.md).

## 0 · Qué hay en cada lado

| dónde | qué | quién lo tiene |
|---|---|---|
| este repo | el Coordinador: cuentas, panel, catálogo, contenedores, dominio, mudanza | público, GitHub |
| los repos hijos (ver `juegos.json`) | el server de cada juego | público, GitHub |
| **el respaldo** | las bases (cuentas + cada juego), la configuración viva y **los secretos** | **sólo Eñeños** |
| los clientes de los juegos | instaladores y paks | aparte (no van en ninguno de los dos) |

**Los secretos van en el respaldo y no se pueden perder**: la llave que firma el pase del Eñeños-ID y la que firma
las listas de descarga. El launcher instalado de cada jugador confía en ellas; si se pierden hay que sacar un
launcher nuevo y que todos lo reinstalen.

## 1 · Generar el respaldo (Eñeños, a mano)

Todo está en `herramientas/respaldo/` (cómo es por dentro: el encabezado de `respaldo.py`).

**Una sola vez — la llave.** En la PC de Eñeños: `sh herramientas/respaldo/crear_llave.sh <carpeta>`. Deja la llave
PRIVADA cifrada con su contraseña (`enenos_respaldo_llave.age`: guardarla en dos lugares fuera de la PC) y la PÚBLICA
en `herramientas/respaldo/llave_publica.txt` (va al repo: sólo sirve para cifrar).

**Cada respaldo.** En el VPS, como root, parado en este repo:

```sh
sh herramientas/respaldo/generar_backup.sh        # → /opt/enenos/respaldos/enenos_respaldo_<fecha>.tar.gz.age
```

Qué guarda lo dice `herramientas/respaldo/respaldo_vps.json` (un juego nuevo = sus líneas ahí): las bases de cuentas y
de cada juego (copiadas EN VIVO con la API de SQLite y comprobadas), las llaves que firman los pases y el manifiesto de
EDA, los `.env`, Caddy con su certificado de origen y las tareas programadas. Los clientes de los juegos NO van.
`pruebas/probar_respaldo_lista.py` falla si un juego tiene un volumen en los compose y no está en esa lista.
Si falta algo obligatorio, NO se arma. El VPS sólo tiene la llave pública: puede cifrar, nunca leer.
Después: bajarlo (`scp`) a dos lugares y borrarlo del VPS.

**Abrirlo / comprobarlo** (en cualquier máquina con `age`, o con la imagen `enenos-respaldo`; pide la contraseña):

```sh
python herramientas/respaldo/respaldo.py ver   --archivo <respaldo>.age --llave enenos_respaldo_llave.age
python herramientas/respaldo/respaldo.py abrir --archivo <respaldo>.age --llave enenos_respaldo_llave.age --destino <carpeta>
```

`abrir` deja `<carpeta>/respaldo/datos/<la misma ruta que tenía en el VPS>` y comprueba cada cosa contra su
`MANIFIESTO.json` (sha256, integridad y filas por tabla).

**Los secretos de la PC de Eñeños** (no viven en el VPS): `herramientas/respaldo/respaldo_pc.bat` arma
`enenos_respaldo_pc_<fecha>.tar.gz.age` con lo de `respaldo_pc.json`: las llaves que firman las listas de descarga
(`~/.enenos`), Cloudflare (`~/.cloudflare`), las llaves SSH de los VPS y la del grabador. Misma llave pública.
Al reconstruir, cada cosa vuelve a su lugar en la carpeta del usuario.

`ver_respaldo.bat` comprueba el más nuevo de cada uno (VPS y PC).

**El kit — todo lo que sólo vive en la PC.** `herramientas/respaldo/armar_kit.py --lista kit.json --salida <carpeta>` junta en una
carpeta para llevarse (pendrive y nube) los dos respaldos, la llave, los proyectos que no están en GitHub, lo que quedó sin guardar,
las notas y las historias grandes. Cifra para la misma llave y vuelve a abrir cada archivo entero antes de darlo por bueno.
Al lado van `kit_LEEME.txt`, `kit_abrir.bat` y `kit_comprobar.bat` (este último, después de copiarlo). El primero: 13-dic-2026.

⏳ Falta: el botón en el panel.

## 2 · Levantar todo

★ **El camino corto (12-dic, probado en un simulacro):** un Linux x86_64 vacío con Docker y `docker compose`, este repo, el
respaldo y el `.tar` de las imágenes. Como root:

```sh
python3 herramientas/respaldo/respaldo.py abrir --archivo <respaldo>.age --llave enenos_respaldo_llave.age --destino /root/caja
python3 herramientas/respaldo/restaurar.py --caja /root/caja/respaldo --imagenes enenos_imagenes_<fecha>.tar --ip <IP de acá>
```

`restaurar.py` pone la configuración, cambia la IP vieja, arma los volúmenes con sus dueños, prende y espera a que todo
esté sano. Se niega a correr si ya hay una pila. El `.tar` de las imágenes sale de la máquina vieja (son las que están
corriendo, no hay que rearmar nada), desde la PC de Eñeños:

```sh
ssh root@<vps viejo> sh /opt/coordinador/herramientas/respaldo/exportar_imagenes.sh > enenos_imagenes_<fecha>.tar
```

**Lo que sigue a mano**, en este orden (`restaurar.py` lo lista al terminar):

1. **Lo de la máquina**: Caddy del sistema, cortafuegos, llaves ssh, el EDA de prueba (`/opt/eda`) y las tareas programadas.
   ⚠ El cron habla con Cloudflare y GitHub apenas se copia: va último, y con la máquina vieja ya apagada.
2. **El dominio**: en Cloudflare, los nombres a la IP nueva.
3. **Volver a firmar las listas de EDA, Eñeñosbit y Love Bit**: llevan la IP del server adentro (la de GunBound usa el nombre).
4. **Los clientes de los juegos** (releases, paks): no van en el respaldo; R2 y la PC de Eñeños los tienen.
5. **Comprobar** entrando con una cuenta de prueba a cada juego.

**Sin el `.tar` de las imágenes** cada una se arma en SU repo (la cabecera de `herramientas/contenedores/docker-compose.yml` lo
dice): las de la casa acá (`docker build -f herramientas/contenedores/cuentas.Dockerfile -t enenos-cuentas:local .`, ídem
`parches` y `puerta`); las del R2Beat 2013 en el repo PRIVADO del juego; EDA, GunBound y Love Bit con el Dockerfile de su repo.
Después se nombran en el `.env` (`CUENTAS_IMAGEN`, `JUEGO_IMAGEN`, `WEB_IMAGEN`…) y se corre `restaurar.py` sin `--imagenes`.

La guía larga, con lo medido en cada pieza: `documentacion/TOPOLOGIA_CONTENEDORES.md`.

## 3 · El simulacro

Un respaldo que nunca se restauró no es un respaldo.

**El último que salió bien: 12-dic-2026.** En el WSL de la PC de Eñeños, un contenedor `docker:dind` vacío hizo de VPS, en una red
`--internal` (sin salida a internet: el `.env` real trae Discord, Google y Cloudflare). Con el respaldo y las imágenes de ese día:
**13 de 13 servicios sanos en 49 s.** Además se comprobó:

- todas las bases con sus filas (el panel del 2013 poda al arrancar lo que pasó su límite de días: de ahí en adelante no falta ninguna);
- la misma clave pública que prod: los launchers instalados siguen valiendo;
- una cuenta nueva por la web, y con su pase: R2Beat 2013 y su prueba (login, canal y ficha, desde otro equipo de la red),
  canje de EDA, GunBound y Love Bit. Con un pase tocado, ninguno deja entrar. De Eñeñosbit, el pase y sus puertos;
- el panel del Coordinador, que ve a GunBound, Eñeñosbit y Love Bit.

La primera vuelta dio 12 de 13: faltaban en el respaldo las tablas del server de prueba y lo publicado del launcher. Ya están.

⏳ Sin probar: el DNS y los certificados, la entrada desde internet, los juegos con su cliente real, la carga y `--maquina`.

## Estado

| paso | estado |
|---|---|
| repo padre + catálogo `juegos.json` + guardia | ✅ 19-nov |
| repo GunBound público | ✅ 19-nov |
| mudar el código de las cuentas y la casa a este repo | 🟡 19-nov copiado y con pruebas verdes; falta lo de `PENDIENTES.md` 1 y 2 |
| «Generar backup» | 🟡 1.er respaldo real 20-nov 01:54 UTC, abierto y comprobado por Eñeños (24 cosas sanas); 12-dic el 2.º, al día con todos los juegos (52 cosas, abierto y comprobado por Eñeños) y otro a las 17:40 UTC con lo que faltó en el simulacro (54 cosas, 171 MB); falta el botón |
| guía completa + simulacro | 🟢 12-dic, en WSL: 13 de 13 en 49 s; falta repetirlo en un VPS con internet |
