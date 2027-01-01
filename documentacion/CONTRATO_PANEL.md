# Contrato del panel — cómo un juego se deja gestionar desde el Coordinador

> 20-nov-2026. Eñeños: *«GunBound y EDA aún no tienen muchos comandos: lee sus servers y haz ambos a la vez; cuando
> maduren en un futuro corto se editarán sus secciones»*.
>
> R2Beat 2013 NO usa este contrato: expone su panel viejo entero (`/api/interno/panel/<ruta>`, ver `gestion.py`).
> Todo juego NUEVO usa este, que es chico a propósito y crece agregando acciones.

## La idea

- El server del juego abre una **puerta interna** (sólo la red de adentro; nunca publicada en internet).
- El **Coordinador decide quién puede qué** (admin, moderador con ese juego, permisos asignables, cupos). El juego sólo
  **ejecuta** y **anota** quién lo pidió.
- El juego declara **lo que sabe hacer hoy** en `capacidades`. El panel muestra sólo eso. Cuando el juego madura, se
  agrega una acción acá, en el juego y en `gestion.py`.

## Seguridad (obligatorio)

- Toda ruta exige la cabecera `X-Ficha-Interna` igual a la variable de entorno `R2_CUENTAS_FICHA_INTERNA` del juego
  (comparación de tiempo constante). Sin variable, o con otra ficha: **404** (como si no existiera).
- Todo POST exige además `X-R2: 1` (si falta: 403).
- `X-Coordinador-Quien` = quién lo pidió («coordinador:<login>»). El juego lo anota en su log / auditoría con cada
  acción que CAMBIA algo. `X-Coordinador-Admin: 1|0` es informativo (el Coordinador ya filtró).
- Cuerpos JSON con tope de tamaño; errores siempre `{"error": "<texto en español neutro, de usted>"}`.

## Las rutas (prefijo `/interno/panel`)

| método y ruta | qué devuelve / hace | acción que pide en el Coordinador |
|---|---|---|
| `GET capacidades` | `{"juego", "version": 1, "acciones": [...], "monedas": [{"id", "nombre"}], "entorno"}` | ver |
| `GET salud` | `{"en_linea": bool, "jugando": n, "detalle": [{"nombre", "valor"}]}` (versión, salas, uptime… lo que tenga) | ver |
| `GET conectados` | `{"filas": [{"id", "nick", "enenos_id", "donde", "desde", "ip"?}]}` (`desde` = epoch; `donde` = sala/canal en palabras) | ver |
| `GET buscar?q=` | `{"filas": [{"id", "nick", "enenos_id", "conectado", "resumen"}]}`: por apodo (parte), por id del juego o por Eñeños ID (número). Tope 50 | ver |
| `GET ficha/<id>` | `{"id", "nick", "enenos_id", "conectado", "baneado"?, "campos": [{"nombre", "valor"}], "monedas": {"<id>": n}, "personajes": [{"id", "nick"}]?, "movimientos": [{"cuando", "que", "quien"}]?}` | ver |
| `POST aviso {texto, a: "todos"|"uno", id?}` | `{"ok": true, "llego_a": n}` | aviso |
| `POST echar {id, motivo?}` | desconecta. `{"ok": true}` (404 si no está conectado) | echar |
| `POST moneda {id, moneda, cantidad}` | suma (o resta si es negativa) una moneda del juego. `{"ok": true, "antes", "despues"}`. Nunca deja negativo | moneda |

### ★ 11-dic · Las rutas que sumó Love Ritmo (cualquier juego puede tenerlas)

Un juego que no las tiene contesta 404 y el panel no las muestra: el panel usa SÓLO lo que el juego declara en
`capacidades.acciones` (GunBound y EDA se ven igual que antes). El Coordinador **rearma** cada cuerpo (sólo viajan
estos campos, con su tipo; un cuerpo malo: 400 sin viajar). Cualquier respuesta que cambia algo puede traer
`"nota"` (por ejemplo «se verá al volver a entrar»): el panel la muestra.

| método y ruta | qué devuelve / hace | acción que pide en el Coordinador | se ve en el panel si el juego declara |
|---|---|---|---|
| `GET salas` | `{"filas": [{"sala", "nombre", "modo", "jugadores", "espectadores", "bots", "libres", "en_partida", "con_clave", "dueno", "precision": [..]}]}` | ver | `salas` o `bots` |
| `GET catalogo?q=&parte=&id=` | `{"filas": [{"item_sn", "nombre", "parte", "genero", "cuerpo"}]}`. `parte`: `Head`, `Face`, `Tunic`, `Pants`, `Shoes`, `Fullset`, `Accesorio`; `id` = el personaje (para filtrar lo que le sirve) | ver | `item/dar` |
| `POST nivel {id, nivel}` | `{"ok", "antes": {"nivel", "exp"}, "despues": {"nivel", "exp"}, "en_vivo", "nota"?}` | nivel | `nivel` |
| `POST apodo {id, apodo}` | `{"ok", "antes", "despues", "en_vivo", "nota"?}` (409 si ya lo usa otro) | apodo | `apodo` |
| `POST cuerpo {id, forma}` | cambia el cuerpo (`forma`: número o texto corto) | apodo | `cuerpo` |
| `POST borrar {id, confirmar}` | ★ ranuras: **archiva** el personaje (no borra nada: libera la ranura y el nombre; la cuenta queda). `confirmar` = el apodo actual. `{"ok"}` | **borrar (sólo ADMIN)** | `borrar` |
| `GET archivados?enenos_id=` | ★ ranuras: los archivados de esa persona. `{"filas": [{"id", "nick", "sexo", "nivel", "archivado", "quien", "motivo"}]}` | **borrar (sólo ADMIN)** | `borrar` |
| `POST restaurar {id, ranura}` | ★ ranuras: lo devuelve a la lista de su dueño en esa ranura (409 si está ocupada o el nombre ya lo usa otro) | **borrar (sólo ADMIN)** | `borrar` |
| `POST bots {sala, cantidad, precision?}` | deja la sala con `cantidad` bots; `precision` 0-100 para todos. `{"ok", "sala", "antes", "bots", "precision": [..]}` | bots | `bots` |
| `POST item/dar {id, item_sn, dias?}` | le da una prenda (sin `dias` = permanente). `{"ok", "uid", "en_vivo", "nota"?}` | item/dar | `item/dar` |
| `POST item/quitar {id, uid}` | le quita una prenda (`uid` = la del inventario). `{"ok", "en_vivo", "nota"?}` | item/quitar | `item/quitar` |
| `POST ropa/poner {id, uids: [...]}` | lo viste con esas prendas de su inventario (hasta 32; `[]` = nada) | item/dar | `ropa/poner`, `ropa` o `item/dar` |

- `ficha/<id>` puede traer `"inventario": [{"uid", "item_sn", "nombre", "parte", "puesto", "vence"?}]` (la sección
  **Ropa**) y `"apariencia": {"cuerpo", …}`.
- Los rangos finos (nivel 1-99, 0-5 bots, el largo del apodo) los controla el juego y contesta su error; el
  Coordinador sólo exige el tipo (nivel ≥ 1, bots 0-99, precisión 0-100, días 1-3650, ranura 1-8).

### ★ 15-dic · El horario de bonos (Love Bit)

La pestaña **Horario de bonos** (en «Gestión»): la grilla de la semana, como «Eventos x2» de R2Beat. Aparece si el juego
declara `horario`. Mirarla es de base; cambiarla pide el permiso asignable **«Cambiar el horario de bonos»** (`horario`).

| método y ruta | qué devuelve / hace | acción |
|---|---|---|
| `GET horario` | `{"activo", "tipos": {"<id>": {"nombre", "exp", "beat"}}, "dias": {"lunes": [[desde, hasta, "<id>"]], …}, "maximos": {"exp", "beat"}, "de_fabrica", "por", "cuando", "ahora": null o {"tipo", "nombre", "exp", "beat", "hasta"}, "hora", "zona"}` | ver |
| `POST horario {activo?, tipos?, dias?}` | guarda lo que venga y rige ya. Contesta `{"ok": true, …lo mismo que GET}`; 400 con el motivo si algo no vale | horario |
| `POST horario {"restablecer": true}` | vuelve al de fábrica | horario |

- Los tipos, sus nombres y sus topes los dice el juego: el panel no los tiene escritos. Las horas van enteras (`0` a `24`)
  o en texto `"HH:MM"`.
- ★ 31-dic: un tipo puede traer además cantidades **fijas por canción**: `exp_fijo`, `beat_fijo` y `estrellas` (hoy, el
  Golden Time de Love Bit). El panel enseña esos campos sólo donde el juego los manda, con su tope en `maximos`, y los
  devuelve al guardar.
- El Coordinador rearma el cuerpo y exige **los siete días** en `dias` (en el juego, un día que falta queda sin bonos).
  Que las franjas no se pisen y los topes los controla el juego.

### ★ 11-dic · Personajes del launcher (lo que pide el JUGADOR, no el equipo)

El launcher no le habla a la puerta interna: le habla al Coordinador con la sesión del jugador (Bearer), y el
Coordinador le pregunta al juego por la puerta interna con `X-Coordinador-Quien: launcher:<Eñeños ID>` y
`X-Coordinador-Admin: 0`. El Eñeños ID **siempre** sale de la sesión: lo que mande el cliente se ignora. Listas
cerradas en `gestion.py`: `PERSONAJES_LAUNCHER = ("r2beat-moderno", "loveritmo")`, `ARCHIVAR_LAUNCHER = ("loveritmo",)`.
El pase de test es `<jid>-prueba`; tiene que estar en `R2_PANEL_GESTION` como `contrato1` (si no: 503).

Del lado del juego (puerta interna):

| método y ruta | qué devuelve / hace |
|---|---|
| `GET personajes?enenos_id=<n>` | `{"personajes": [{"id", "nick", "sexo": "m"\|"f"\|null, "nivel", "conectado", "ranura"?, "apariencia"?}], "maximo": n}`. Sólo los personajes VIVOS (no los archivados). `ranura` (★ Love Ritmo) = la casilla del launcher, 1..`maximo` |
| `POST personajes/archivar {"enenos_id", "id"}` | `{"ok": true}`. **404** si ese `id` no es de ese Eñeños ID; **409** `{"error"}` si está conectado, tiene pareja, anillo o Fam. Archivar nunca borra datos: libera la ranura y el nombre (un ADMIN lo restaura con `restaurar`) |

Del lado del Coordinador (lo que llama el launcher; con o sin el prefijo `/cuentas`):

```
GET  /juego/<jid>/personajes?entorno=live|test                 Authorization: Bearer <sesión>
→ 200 {"ok": true, "personajes": [{"id", "nick", "sexo", "nivel", "conectado", "ranura"?, "apariencia"?}], "maximo"}
  401 sin sesión · 404 otro juego · 400 entorno malo · 503 sin fuente · 502 {"error": "no pudimos traer tus personajes"}

POST /juego/loveritmo/personajes/<id>/archivar?entorno=live|test   Authorization: Bearer <sesión>   X-R2: 1
     (cuerpo: nada o {}; se ignora)
→ 200 {"ok": true}
  404 / 409 {"error": "<el texto del juego, tal cual>"}
  401 sin sesión · 403 sin X-R2, cuenta suspendida o baneada en ese juego · 400 id no numérico o entorno malo
  404 juego que no archiva · 429 {"error": "Demasiados intentos. Espera unos minutos."} · 503 sin fuente
  502 {"error": "no pudimos archivar tu personaje"} (el juego no contesta, 400/5xx, o algo que no es {"ok": true})
```

- `ranura`: entero de 1 a `maximo`, sin repetir. Una ranura mala cierra la respuesta entera (502), como cualquier
  otro campo malo. Si el juego no la manda (Eñeñosbit), la clave no aparece.
- **Freno**: el del portero (`_frenado`), por cuenta: 8 pedidos de archivar cada 15 minutos (cuentan todos los que
  llegan al juego, salgan bien o mal).
- **Auditoría**: cada archivo que el juego acepta queda en `auditoria` del Coordinador: `quien = launcher:<Eñeños ID>`,
  `accion = launcher · archivar personaje`, `uid`, `juego` = el pase, `detalle = personaje #<id> · …`.
- **CSRF**: como todo POST del portero, exige `X-R2: 1` (un formulario de otro sitio no la puede mandar) y el Bearer;
  la cookie del panel no sirve.
- El **canje** del pase con `ranura` y `genero` (crear el personaje) lo hace el launcher directo con el juego: no pasa
  por el Coordinador.

- `id` = el identificador del personaje/cuenta **en ese juego** (número o texto, el que use el juego).
- `enenos_id` = el Eñeños ID de la cuenta, si el juego lo conoce (si no, `null`). Con él el Coordinador junta a la
  persona con sus personajes en todos los juegos.
- `capacidades.acciones` lista SÓLO lo implementado (p. ej. `["ver", "aviso", "moneda"]`). Una ruta no implementada
  responde **404**.
- `ip` sólo si el juego la tiene; el Coordinador la entrega sólo a ADMIN incluidos por Eñeños-ID en `R2_VEN_IPS`.
  Vacía o ausente = nadie. El filtro también quita logins, geoip y datos de IP compartida (incluidos contadores),
  en cualquier nivel y en pares `{nombre, valor}` rotulados como IP/login; conserva el país independiente.
- Nada de contraseñas, hashes, correos ni claves en ninguna respuesta.

## Del lado del Coordinador

- `R2_PANEL_GESTION` = «`pase=contrato1:http://…/interno/panel`;…» (sin `contrato1:` = el panel viejo de R2Beat).
- `gestion.py` tiene la lista cerrada de cada tipo, y los cupos por moneda (`moneda:<id>`) para los moderadores.
- Lo asignable en un juego del contrato (`ASIGNABLES_DE["contrato1"]`): `moneda` (con cupo por moneda), `nivel`,
  `apodo`, `item/dar`, `item/quitar`, `bots` y `horario`. En «La red → Permisos» se ven sólo los que el juego declara (GunBound y
  EDA: «moneda»). `borrar` es de `SOLO_ADMIN`: no se asigna. `nivel`, `apodo`, `bots` y la ropa no gastan cupo.

## Permisos de GM dentro del juego

Eñeños: quién puede usar los comandos de GM **dentro** del juego (por ejemplo `.bots` en el chat de Love Ritmo) NO va
en una lista fija del juego: se **asigna** en el panel como cualquier permiso («gestionar X juego y dar X permiso»).
El server del juego le pregunta al Coordinador, por la red de adentro:

```
GET http://cuentas:48195/cuentas/interno/permisos/<uid>?juego=<id del juego o su pase>
X-Ficha-Interna: <R2_CUENTAS_FICHA_INTERNA>          (también vale Authorization: Bearer <ficha>)
→ 200 {"uid": 10000231, "admin": false, "acciones": ["ver", "aviso", "echar", "mute", "bots"]}
```

- `uid` = el Eñeños ID de la persona (el `sub` del pase). `juego` = `loveritmo` o `loveritmo-prueba` (cualquiera de
  los pases del catálogo, o el id). **PROD y PRUEBA comparten la fila**: los permisos se guardan en `permisos_juego`
  por el id del catálogo (`loveritmo`), así que `loveritmo-prueba` se resuelve a esa misma fila
  (`coordinador.juego_de_pase`). Lo asignado vale en los dos servidores.
- `acciones` sigue la misma lógica de `gestion.py`: un **ADMIN**, todo lo del tipo de ese juego (BASE + lo asignable +
  lo de sólo ADMIN; en Love Ritmo también `borrar`) y `"admin": true`; un **moderador con ese juego asignado**, BASE +
  lo que un ADMIN le marcó en ese juego; **cualquier otra cuenta** (común, moderador de otro juego o de formato
  viejo), `[]`. Sin cupos ni nada privado.
- Sin la variable en el Coordinador, sin ficha o con otra ficha: **404** (como si no existiera). `juego` que no está
  en el catálogo: 404. `uid` que no es un número: 400.
- El juego decide con eso: `.bots` exige `"bots"` en `acciones`. Conviene guardar la respuesta unos segundos (no
  preguntar en cada línea del chat) y, si el Coordinador no contesta, **negar**.
- Código: `gestion.permisos_internos` (ruta en `portero.py`). Pruebas: `pruebas/probar_gestion.py` §12.

## En el panel (lo que ve el equipo)

- La página del juego (`#/j/<juego>/<live|test>/…`) pide `capacidades` UNA vez y arma todo con eso: un botón aparece
  sólo si el juego lo sabe hacer **y** la cuenta tiene el permiso. Si el juego todavía no sabe algo (EDA sin `echar`),
  el tablero lo dice en «Lo que se puede hacer aquí» («Este juego todavía no»).
- **Tablero**: `salud` + `conectados` (se actualiza solo cada 15 s). «Dónde están» agrupa por `donde` y filtra al tocarlo.
  `detalle` se muestra tal cual como pares nombre/valor. «Aviso a todos» si hay `aviso`.
- **Salas** (★ 11-dic, si el juego declara `salas` o `bots`): en el tablero, cada sala con su gente, sus bots (en oro,
  con la precisión) y el botón «Bots» (cantidad 0-5 y precisión opcional), apagado si la sala está en partida.
- **Personas**: `buscar` agrupado por Eñeños ID; la ficha muestra `campos` como pares, `monedas` con los nombres de
  `capacidades.monedas`, `personajes` para saltar entre ellos y `movimientos` como «Últimos cambios». Aviso a uno,
  «Desconectar» (`echar`) y «Dar o quitar» por moneda. Un `id` de texto sirve (`#/j/eda/live/personas/eda-7f30`).
- ★ 11-dic · en la ficha, si el juego lo declara: «Cambiar» (nivel, apodo, cuerpo y —sólo ADMIN, escribiendo el apodo
  actual— «Archivar el personaje (no se pierde nada)») y **Ropa** (el inventario con lo puesto marcado y filtro por parte; quitar; «Dar ropa»
  buscando en el catálogo por parte, con días opcionales; «Elegir qué se pone», una prenda por parte).
- ★ ranuras · **Personas → Archivados** (sólo ADMIN, si el juego declara `borrar`): al buscar un Eñeños-ID (un número)
  aparece, debajo de sus personajes, la lista de sus archivados (`GET archivados?enenos_id=`) con «Restaurar» en cada
  uno (elige la ranura → `POST restaurar {id, ranura}`; si el juego dice que no, su error sale en el formulario).
- **La red → Permisos**: lo asignable sale de `asignables_de[juego]`, filtrado por lo que el juego declara. Con «moneda» marcada, una casilla de cupo por
  cada moneda que el juego declara (si el juego no contesta, se escriben los ids a mano). Desmarcar deja los cupos en 0
  sin borrar lo ya dado.
- El moderador ve lo que le queda de cada moneda («Le queda: Oro 300 · Cash 500»); el formulario no deja pasarse del
  cupo ni quitar más de lo que el jugador tiene (y el Coordinador lo vuelve a controlar igual).
