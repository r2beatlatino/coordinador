# Páginas de los juegos en el launcher

El STAFF edita la página de EDA desde `#/j/eda/live/pagina`. La parte **Página**
aparece en PROD para los juegos del catálogo que no declaran una fuente propia en
`R2_PANEL_CONTENIDO`. Los juegos con fuente conservan su editor actual.

La página permite editar banner, presentación, cajas, idiomas y voces, importar borradores de
`NOVEDADES.json`, publicar una versión y quitar versiones del historial. La vista
previa usa los mismos datos del formulario. Los cambios de esos campos
y las eliminaciones llegan al launcher con el botón superior **Publicar**.
Antes de importar o publicar un borrador hay que publicar o descartar esos cambios.

Las rutas del panel requieren su cookie de sesión y cada POST lleva `X-R2: 1`:

| Método y ruta | Cuerpo / respuesta |
|---|---|
| `GET /coordinador/api/pagina?juego=eda` | `{publicada, borradores, base, puede_editar}` |
| `POST /coordinador/api/pagina` | `{juego, base, publicada}` |
| `POST /coordinador/api/pagina/importar` | `{juego}` |
| `POST /coordinador/api/pagina/publicar` | `{juego, version, base}` |

El portero también admite esas rutas con el prefijo `/cuentas`. La página es
común al juego y se publica en PROD; no hay una página TEST que escriba sobre ella.
ADMIN puede editar; MODERADOR sólo con el juego asignado. Un moderador de formato
viejo puede mirar. Cada guardado, importación y publicación deja `contenido · pagina`
en la auditoría del Coordinador, con el juego y la operación. Esta fuente es local:
no hay una escritura en el panel viejo de un servidor del juego.

`config/paginas.json`, junto a `portero.db`, contiene por juego `publicada` (o
`null`), `borradores` y `base`. El archivo se relee, se comprueba la base dentro
del lock y se escribe con un temporal en la misma carpeta, `fsync` y `os.replace`.
Una base vieja devuelve 409. **Recargar página y descartar cambios** permite leer
el estado vigente antes de volver a editar. Un archivo ilegible no se sobrescribe.

`GET /lanzamientos` añade `paginas`, sólo con páginas publicadas, sin borradores ni
bases. Sin archivo o con un archivo roto devuelve `{}` en esa clave y anota el
caso en el log. `actualizada` la pone el servidor en UTC al publicar. EDA recibe
Español (`es`) y English (`en`) cuando se omite `idiomas`; una lista explícita se
respeta. Sin página no se crea una entrada EDA para los idiomas.

`presentacion` es opcional: `{titulo, texto, arte}`. El título admite hasta 60
caracteres y el texto hasta 1200. Sólo en ese texto se permiten saltos `\n`;
`\n\n` empieza otro párrafo y se eliminan los `\r`. El arte es `"1"`, `"2"` o
`"3"` (por omisión `"1"`). El panel muestra título, textarea con contador y
selector de arte; **Quitar presentación** elimina la clave al publicar.
`voces` es una lista opcional de hasta 8 objetos `{id, nombre}` sin IDs repetidos:
el ID admite de 2 a 10 letras `a-z` (incluye `original`) y el nombre hasta 24
caracteres. Ambas claves se omiten si no se enviaron; las voces ausentes equivalen
a una lista vacía. EDA conserva sus valores anteriores.

La importación usa `novedades_url` del catálogo (`juegos.json` en la raíz), timeout
de 8 segundos y un máximo de descarga de 4 MiB. Acepta una lista raíz o un objeto
con `versiones`. Omite `borrador: true`, valida cada entrada y devuelve
`{importadas, invalidas}` junto al estado del panel. Deduplica por `version`
contra borradores y publicaciones; nunca publica por sí sola. La descarga se hace
fuera del lock y la mezcla relee el estado vigente antes de guardarlo.

El contrato usa texto plano, sin `<`, `>` ni controles (salvo los saltos indicados), con los límites del
encargo. El historial se ordena por fecha descendente (versión como desempate),
con hasta 10 entradas. Las cajas tienen hasta 4 entradas y los idiomas hasta 8.
Sólo el POST de guardar página admite hasta 512 KiB para el historial completo y
su posible codificación JSON con Unicode escapado; los demás POST conservan su límite.

Verificación sin red: `pruebas/probar_paginas.py` ejecuta los manejadores reales
con transporte en memoria y el fetch inyectado. Prueba permisos, límites exactos,
HTML y controles, importación, publicación, bases viejas, dos guardados simultáneos,
archivos rotos y fallo del reemplazo atómico, siempre con controles al revés.
`node pruebas/probar_paginas_panel.js` verifica el flujo del editor y el escape
del contenido ejecutando el JavaScript real con un DOM mínimo, sin dependencias.

## Personajes de la cuenta en el launcher

`GET /juego/<jid>/personajes?entorno=live|test` (también bajo `/cuentas`), con `<jid>` = `r2beat-moderno` o
★ 11-dic `loveritmo`, requiere el Bearer de la sesión del launcher; sin sesión válida devuelve 401.
El entorno por omisión es `live`; un entorno inválido devuelve 400. Otro juego
devuelve 404. El UID siempre sale de la sesión: `enenos_id` del cliente se ignora.

La fuente debe estar declarada en `R2_PANEL_GESTION` como `contrato1`, para el pase
`<jid>` en live o `<jid>-prueba` en test. Sin esa fuente devuelve
503. Se consulta `personajes` con `{enenos_id: uid}` mediante `gestion._http`,
que incorpora la ficha interna, con actor `launcher:<uid>` y sin privilegios de admin.

La respuesta pública es `{ok: true, personajes: [{id, nick, sexo, nivel, conectado}], maximo}`.
Sólo pasan esos campos: ID entero, nick de hasta 24 caracteres, sexo `m`/`f`/`null`,
nivel entero no negativo o `null` y conectado booleano. `maximo` es entero entre
0 y 8 y limita la cantidad de personajes; los booleanos no cuentan como enteros.
★ 11-dic: si el juego manda `ranura` (Love Ritmo), pasa como entero entre 1 y `maximo`; una ranura mala o
repetida cuenta como respuesta inválida. Sin `ranura`, la clave no aparece (Eñeñosbit queda igual).
Una respuesta inválida o un fallo del servidor devuelve exclusivamente
502 `{"error": "no pudimos traer tus personajes"}`.

★ 11-dic · **Archivar** uno de sus personajes: `POST /juego/loveritmo/personajes/<id>/archivar?entorno=live|test`
(Bearer + `X-R2: 1`, cuerpo ignorado). Detalle completo en `documentacion/CONTRATO_PANEL.md` («Personajes del
launcher»).

`pruebas/probar_personajes.py` usa sesiones reales y transporte interno inyectado
para comprobar ambos entornos, aislamiento de cuentas, errores y límites del contrato.
