# Empezá por acá

La hoja que une todo Eñeños, para quien llega **sin contexto**: una persona o una sesión nueva de Claude, quizás en una PC recién
formateada. Dice qué es cada cosa, dónde está y en qué orden volver a empezar. El detalle vive en los documentos que cita.

> Este repo es público: acá no hay claves, IPs ni cuentas. La versión **completa**, con todo eso, está en el kit cifrado
> (`1_esencial/guia_completa`).

## 1 · Qué es Eñeños

Un grupo de juegos viejos que vuelven a andar en servidores propios, todos con **una sola cuenta** (el Eñeños-ID).

```
   el jugador
       │
   Ñ2 Launcher ──── entra con Cuenta Eñeños (o Google / Discord) y recibe un «pase» firmado
       │            baja y actualiza cada juego (server de parches + CDN)
       ▼
   el server de cada juego ──── comprueba el pase él solo, sin preguntarle a nadie
       ▲
   el Coordinador ──── las cuentas y el panel desde donde se administra todo
```

Todo corre en **un VPS en Miami**, una pieza por contenedor. Hay un segundo VPS, en **Chile**, que fue el original: hoy sólo sirve
la web `r2beatlatino.com` y les anuncia el launcher nuevo a los que tienen el viejo.

| juego | qué es | cómo se actualiza |
|---|---|---|
| **R2Beat 2013** | carreras en patines al ritmo. El principal | el de prueba, solo, desde `develop` · producción **a mano** |
| **Eñeñosbit 2027** | el R2Beat moderno | solo: `develop` → prueba, `main` → producción |
| **Love Bit** (por dentro, `loveritmo`) | ritmo y baile | solo: `develop` → prueba, `main` → producción |
| **EDA · Espada del Alma** | rol | solo: `develop` → prueba, `main` → producción |
| **GunBound** | artillería por turnos | a mano, los dos |

⚠ En los que se actualizan solos, **unir un PR a `main` es subirlo a producción** en unos 5 minutos.

## 2 · Dónde está cada cosa

| dónde | qué hay |
|---|---|
| [`coordinador`](https://github.com/r2beatlatino/coordinador) (este) | las cuentas, el panel, los contenedores, el dominio, el respaldo y la reconstrucción |
| [`N2-Launcher`](https://github.com/r2beatlatino/N2-Launcher) 🔒 | el launcher. GitHub lo compila solo |
| [`R2beat-2013`](https://github.com/r2beatlatino/R2beat-2013) | el server abierto del 2013 y el código de la dll del cliente |
| [`R2beat-2013-privado`](https://github.com/r2beatlatino/R2beat-2013-privado) 🔒 | el server exacto de producción, sus dos webs, las pruebas y los documentos |
| [`Enenosbit-2027`](https://github.com/r2beatlatino/Enenosbit-2027) · [`LoveRitmo`](https://github.com/r2beatlatino/LoveRitmo) · [`EDA`](https://github.com/r2beatlatino/EDA) · [`GunBound`](https://github.com/r2beatlatino/GunBound) | el server de cada juego |
| [`r2beatlatino`](https://github.com/r2beatlatino/r2beatlatino) | sólo los instaladores: el botón «Descargar» de la web baja de su release `v-latest` |
| **el kit cifrado** | las bases, las claves, las llaves, las imágenes de los contenedores, las notas, los proyectos sin repo y la historia vieja |
| **la CDN** (R2 de Cloudflare y el VPS) | los clientes de los juegos: pesan varios GB y no entran en GitHub |

🔒 = privada: hace falta la cuenta dueña. **En ningún lado más:** los clientes de otras regiones de donde se trajeron ropa y música.

## 3 · Las cuentas que hacen falta

Sin estas no se puede volver, aunque estén el código y el kit. Cuáles son y con qué correo: en la guía completa.

| cuenta | para qué |
|---|---|
| **GitHub** `r2beatlatino` | todo el código y los instaladores |
| **El registrador del dominio** | ⚠ el dominio **vence todos los años**. Si se pierde, ningún launcher instalado encuentra los servers |
| **Cloudflare** | los nombres del dominio, la CDN y R2 |
| **El proveedor del VPS** | la máquina de Miami (y la de Chile) |
| **Google Cloud** y **Discord Developers** | los botones de entrar con Google y con Discord |

Y **la contraseña del kit**, que no está escrita en ninguna parte: sólo la sabe Eñeños.

## 4 · Volver a empezar, en orden

**Si se perdió la PC y los servers siguen andando** (lo más probable: los jugadores ni se enteran):

1. Entrar a GitHub y bajar este repo.
2. Copiar el kit a la PC nueva. `abrir\COMPROBAR.bat` dice si está entero; `abrir\ABRIR.bat` abre cada archivo con la contraseña.
3. Leer `guia_completa`. Después abrir `enenos_respaldo_pc_…` y poner cada llave en su lugar.
4. Comprobar que se entra al VPS y que todo está sano: `docker compose ps` en la carpeta de la pila.
5. Bajar las demás repos a medida que hagan falta. **No hay que reinstalar ni reiniciar nada.**
6. ⚠ Si la PC la pudo agarrar otra persona, cambiar las llaves SSH, los tokens y las contraseñas de las cuentas de arriba.

**Si se perdió el VPS:**

1. Contratar otro: Linux x86_64, 4 GB de memoria, 60 GB de disco o más, con Docker.
2. Seguir [`RECONSTRUIR.md`](RECONSTRUIR.md) §2: un solo comando levanta los servicios desde el kit. En el simulacro tardó 49 segundos.
3. En Cloudflare, apuntar los nombres a la IP nueva. Se espera unos minutos.
4. Volver a firmar las listas de EDA, Eñeñosbit y Love Bit, y traer los clientes de los juegos desde R2.
5. Entrar con una cuenta de prueba a **cada** juego, y mirar los errores media hora con gente adentro.

Lo que pasó entre el último respaldo y la caída se pierde: por eso conviene hacer uno seguido.

**Si se perdieron las dos cosas:** primero la PC (pasos 1 a 3) y después el VPS.

⛔ **Lo que no tiene arreglo fácil:** las llaves que firman los pases y las listas de descarga. Los launchers instalados confían en
ésas. Si se pierden, todos los jugadores tienen que bajar un launcher nuevo.

## 5 · Las reglas

- **Nada va a producción sin que Eñeños lo pida**, para esa vez. Un permiso viejo no vale para lo nuevo.
- **No se reinicia un server sin preguntar:** hay gente jugando.
- **Las bases de producción no se tocan** sin permiso y sin respaldo antes.
- **Nada de datos de jugadores, claves ni bases en GitHub.** Lo frena `herramientas/guardia.py`.
- Primero en el server de prueba. Después de subir algo, media hora mirando los errores.
- Cada juego tiene sus propias reglas en su repo (`CLAUDE.md`, `CONTRIBUIR.md` o `LEEME.md`).

## 6 · Para retomar con Claude

Las notas de trabajo van en el kit (`1_esencial/notas`), una carpeta por proyecto. Se copian a
`%USERPROFILE%\.claude\projects\<la misma carpeta>\memory\`, y Claude las lee solo **si el proyecto queda en la misma ruta** que tenía.
Si la ruta cambió, hay que decirle dónde están.

El primer mensaje puede ser éste:

> Soy Eñeños. Perdí la PC y estoy empezando en una nueva. Leé `EMPEZAR.md` del repo `coordinador` y la guía completa del kit, que te
> dejo en esta carpeta. Las notas viejas están en `<carpeta>`. No cambies nada todavía: decime qué tenemos, qué falta y cuál sería el
> primer paso. Explicame simple.

## 7 · Mantener esto al día

| cuándo | qué |
|---|---|
| cada semana, y antes de una subida grande | un respaldo del VPS ([`RECONSTRUIR.md`](RECONSTRUIR.md) §1), y bajarlo |
| cada mes, o al cambiar una llave | rehacer el kit y copiarlo **afuera de la PC** |
| después de subir el R2Beat 2013 | pasar los cambios a `R2beat-2013-privado` y correr `comparar_con_prod.py` |
| al sumar un juego | `juegos.json`, la lista del respaldo y esta hoja |
| una vez por año | renovar el dominio |

*Escrita el 13-dic-2026, con los servers de ese día a la vista.*
