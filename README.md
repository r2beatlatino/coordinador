# Coordinador Eñeños

El **padre** de los juegos de Eñeños. Acá vive todo lo que NO es de un juego en particular:

- **las cuentas** (el Eñeños-ID: registro, login, vínculo con Google y Discord, el pase firmado que cada juego verifica),
- **el panel** de administración de todos los juegos,
- **el catálogo de juegos** (`juegos.json`) — de ahí sale la tabla de abajo, y la leen el panel y el launcher,
- **la casa**: contenedores, nombres del dominio, la CDN y la mudanza entre máquinas.

Cada juego tiene **su propio repo** (los hijos). Este repo los cita; no los copia.

**¿Llegás sin contexto, o se perdió la PC o el VPS?** → [`EMPEZAR.md`](EMPEZAR.md)

## Qué hay acá

| dónde | qué |
|---|---|
| `servidor/` | **las cuentas** (Cuenta Eñeños, «el portero»): `portero.py` (registro, login, el pase firmado Ed25519 y el panel chico `/cuentas/admin`), `vinculos.py` (Google y Discord), `social.py` (amigos, estado y chat), `lanzamientos.py` (cuándo abre cada juego e invitaciones anticipadas), `firma_ed25519.py`, y **el panel del Coordinador** (`coordinador.py` + `panel/`, fase A: ver `documentacion/PANEL_COORDINADOR.md`) |
| `herramientas/contenedores/` | **la casa**: `docker-compose.yml`, los Dockerfile de `cuentas`, `parches` y `puerta`, el `Caddyfile` y `auth/` (las páginas de auth), `parches/` (el servidor de parches del launcher), `puerta/` (el repartidor del 48004), `mudanza.py`, `publicar_imagenes.sh`, `actualizar_prueba.sh` + `dll_prueba.py` (la dll de develop al server de prueba) y `usa/` (los scripts del VPS de USA) |
| `pruebas/` | las pruebas de todo lo anterior: `python pruebas/correr_todas.py` |
| `documentacion/` | `PORTERO_CUENTAS.md`, `PANEL_COORDINADOR.md` (el panel: cómo se entra, roles, rutas, cómo se publica), `TOPOLOGIA_CONTENEDORES.md` (la guía larga de la casa) y `MUDANZA_ENSAYO_A_USA.md` |

Las imágenes de cada juego (`r2beat2013`, `web`, EDA, GunBound) se arman **en el repo de ese juego**: la cabecera de
`herramientas/contenedores/docker-compose.yml` dice de dónde sale cada una.

## Los juegos

<!-- juegos:inicio (la arma herramientas/catalogo.py desde juegos.json; no editar a mano) -->
| juego | estado | repo | pase live / test | nota |
|---|---|---|---|---|
| **R2Beat 2013** | 🟢 en producción | [`r2beatlatino/R2beat-2013`](https://github.com/r2beatlatino/R2beat-2013) | `r2beat2013` / `r2beat2013-prueba` | El más completo. Su panel viejo (sólo R2Beat) es la base del panel del Coordinador. |
| **GunBound** | 🟡 beta | [`r2beatlatino/GunBound`](https://github.com/r2beatlatino/GunBound) | `gunbound` / `gunbound-prueba` | Server propio en Python. Admin hoy: /salud y comandos de chat. |
| **EDA · Espada del Alma** | 🟡 beta | [`r2beatlatino/EDA`](https://github.com/r2beatlatino/EDA) | `eda` / `eda-prueba` | Todo en Miami: entra con Cuenta Eñeños (launcher nuevo) y se actualiza solo desde main. El EDA viejo, atado al login de Chile, se retiró el 20-nov. Su prueba (eda-prueba, develop) tiene pase propio desde el 21-nov: botón «Servidor de prueba» en las opciones de EDA del launcher. |
| **Eñeñosbit 2027** | 🔧 en preparación | [`r2beatlatino/Enenosbit-2027`](https://github.com/r2beatlatino/Enenosbit-2027) | `r2beat-moderno` / `r2beat-moderno-prueba` | Server de Fluidez en Miami desde el 21-nov: r2beat-moderno (28004) y su prueba r2beat-moderno-prueba (38004), los dos con el pase aud r2beat-moderno. «Jugando ahora» sale de su /salud (moderno_salud.py, adentro de la imagen). |
| **Love Bit** | 🟡 beta | [`r2beatlatino/LoveRitmo`](https://github.com/r2beatlatino/LoveRitmo) | `loveritmo` / `loveritmo-prueba` | Juego de ritmo y comunidad (2008). Cliente original firmado con parches en memoria: pantalla libre en cualquier resolución, sin XIGNCODE. Cerrado hasta su fecha (lanzamientos): antes entran admins, moderadores y aprobados. |
| **Wolf Team** | 💭 en planes | [`r2beatlatino/Wolf-Team`](https://github.com/r2beatlatino/Wolf-Team) | — / — | Va a tardar. |
<!-- juegos:fin -->

**Sumar un juego:** agregar su bloque a `juegos.json` → `python herramientas/catalogo.py` → commit.
Su repo lleva un `enenos.json` (qué soporta) y la línea «Parte de Eñeños · coordinado por `r2beatlatino/coordinador`».

## Si se pierde todo

Este repo (y los hijos) más **el respaldo cifrado** que guarda Eñeños alcanzan para levantar Eñeños desde cero.
La guía, escrita para alguien sin ningún contexto: **[`RECONSTRUIR.md`](RECONSTRUIR.md)**.

**Qué falta:** la lista de checks en [`PENDIENTES.md`](PENDIENTES.md).

## Lo que nunca entra acá

Es un repo **público**: ni bases de datos, ni `.env`, ni llaves, ni listas de cuentas. Lo frena
`herramientas/guardia.py` (en cada commit con el hook de `.githooks/`, y en GitHub Actions).

```bash
git config core.hooksPath .githooks      # una vez, al clonar
python pruebas/probar_repo.py            # el catálogo y la guardia, con sus controles
python pruebas/correr_todas.py           # todas las pruebas (cuentas, casa, catálogo), con el resumen al final
```

## Licencia

[AGPL-3.0](LICENSE), como [R2beat-2013](https://github.com/r2beatlatino/R2beat-2013).
