# Web del Club Velers Collserola: diseño técnico

Fecha: 2026-12-19. Dirección visual elegida: **A · Butlletí** (`mockups/a-butlleti.html`).

## Objetivo

Sustituir la web Joomla por una web Next.js en 4 idiomas (ca por defecto, es, en, de), pensada sobre todo para los socios: saber si hoy se vuela, consultar el calendario y ver o subir fotos y vídeos. Incluye zona de socios desde el inicio.

## Decisiones

| Tema | Decisión | Motivo |
|---|---|---|
| Framework | Next.js 16 (App Router, TypeScript, Cache Components) | Lo pediste; es la versión actual |
| Hosting | Render (servidor Node con `next start`) | Lo elegiste el 19/12/2026, tras probar Cloudflare Workers |
| Base de datos | Turso (libSQL, compatible con SQLite) con Drizzle ORM | Gratis y accesible desde cualquier servidor |
| Login | Better Auth (email y contraseña) | Las cuentas nuevas quedan pendientes hasta que un administrador las aprueba |
| Medios | R2, bucket `imagenes`, servido desde un dominio público (`MEDIA_BASE_URL`) | La entrega es rápida y en caché, sin pasar por el Worker |
| Idiomas | Rutas `/ca`, `/es`, `/en`, `/de` con diccionarios JSON; textos largos en Markdown | Sencillo, sin dependencias |
| CSS | CSS propio con variables, a partir del mockup A | Sin Tailwind: el diseño ya está escrito en CSS |

## Carga rápida de fotos y vídeos

Cada foto se guarda en R2 en 3 versiones, y además lleva un placeholder:

- `thumb.webp`: 480 px de ancho, calidad 60, para las miniaturas.
- `display.webp`: 1600 px de ancho, calidad 80. Se carga al abrir la foto.
- `original.<ext>`: el archivo original, para el botón «Descarregar».
- `lqip`: una imagen de 16 px guardada en la base de datos, que se ve difuminada al instante mientras carga la miniatura.

Cada vídeo se guarda así:

- `thumb.webp` y `display.webp`, sacados de un fotograma del vídeo.
- `video.mp4`: H.264 a 720 px con *faststart*, para reproducir en streaming.
- `original.<ext>`: el archivo original, para descargarlo.

Los vídeos no se cargan hasta que se pulsa reproducir.

- **Migración de lo que ya existe:** un script local (`scripts/media`, con sharp y ffmpeg) procesa `imagenes/`, sube el resultado a R2 y genera el SQL con el que se rellena D1.
- **Subidas de los socios:** el navegador genera `thumb` y `display` y sube los archivos directamente a R2 con URLs firmadas, así que no hay límite de tamaño por parte del Worker. Lo que sube un socio queda pendiente hasta que lo aprueba un administrador.

- **Vídeos de YouTube:** los de la web antigua están en `content/youtube.json` y no se gestionan desde la web. Los que se añaden desde el área de socios (enlace `youtube.com/watch`, `youtu.be`, `shorts` o `embed`) se guardan en la tabla `youtube_video`, con las mismas reglas que las fotos: los de un socio quedan pendientes hasta que un administrador los aprueba.
- **Despublicar y borrar:** una foto o un vídeo despublicado pasa al estado `hidden` y deja de verse en las galerías. Lo puede hacer quien lo subió o un administrador, desde «Les meves pujades» o desde la misma galería. Borrar (archivos de R2 incluidos) es solo para administradores.
- **Migraciones nuevas:** `0001_gallery_creator.sql` (quién creó cada galería) y `0002_youtube_videos.sql`. Se aplican con `npm run db:migrate`.

## Viento

Fuente: estación Weathercloud `0931380607` (`WIND_SOURCE_URL`), la misma que usaba el módulo PHP de Joomla. Regla de zona copiada del módulo: viento de 200–260° → Xiprers, de 90–155° → Pedrera, otra dirección → no se vuela (solo depende de la dirección, no de la velocidad).

Medias: la estación publica cada ~10 min. Al arrancar el servidor, `src/instrumentation.ts` lanza un recolector (`src/lib/wind-history.ts`) que consulta la estación justo después de cada actualización prevista (si aún no ha llegado, reintenta cada minuto) y guarda en la tabla `wind_reading` el promedio de 10 min de la propia estación (`wspdavg`, `wdiravg`) y la temperatura (`temp_current`), una sola vez por actualización (la clave es la hora de la lectura). El parte muestra la media de viento y temperatura de las 3 últimas lecturas (≈30 min) y de las 6 últimas (≈1 h); la dirección se promedia como vectores. La última lectura de la estación cuenta siempre, aunque el recolector aún no la haya guardado o falle la base de datos: con poco histórico la media empieza por ella y crece hasta 3 y 6 lecturas, y a partir de ahí cada lectura nueva sustituye a la más antigua. La temperatura solo promedia las lecturas que la tienen. Las lecturas de antes de un hueco no cuentan. Necesita un servidor siempre encendido (plan de pago de Render).

La previsión de 7 días (de 10 a 20 h, cada 2 h) sale de Open-Meteo para la carena de Collserola (41,41 N, 2,115 E). La pide el navegador de cada visitante, no el servidor: la API gratuita limita las peticiones por IP y la de Render es compartida con otros servicios, así que se quedaba sin cupo. Se pinta con los mismos colores Beaufort. En la fila «On es vola» se aplica la misma regla de zonas. Sustituye al widget de Windguru, que no permitía adaptarlo al estilo de la web. El mapa de Windy no es interactivo para que no robe el scroll.

El color de la web sigue la escala de Beaufort del viento en ese momento:

| Fuerza | Color |
|---|---|
| 0–2 | Calma |
| 3–4 | Moderado |
| 5 | Fresco |
| 6 o más | Fuerte |

## Páginas

| Ruta | Contenido |
|---|---|
| `/[lang]` | Portada (butlletí) |
| `/vent` | Viento |
| `/calendari` | Calendario |
| `/galeries` | Galerías por año |
| `/galeries/[any]/[esdeveniment]` | Galería de un evento, con visor y descarga |
| `/galeries#historiques` | Fotos históricas (sección dentro de Galerías) |
| `/club` | Qui som y On som juntos |
| `/tecnica` | Construcción |
| `/contacte` | Formulario de contacto (se guarda en la base de datos y se lee desde el panel de administración) |
| `/legal/*` | Páginas legales |
| `/socis` | Login y registro. Con sesión: subir fotos y vídeos y crear galerías (los socios solo con título y año); pestaña Galeries (`?vista=galeries`). Permisos: un socio despublica sus fotos y borra solo galerías suyas vacías; un administrador borra cualquier foto o galería y ve las últimas subidas de todos |
| `/socis/admin` | Pendientes: aprobar socios y fotos, leer mensajes |

## Calendario por años

Cada evento de `calendar_event` lleva su año (`season`): el de su fecha de inicio o, si solo tiene mes o está por definir, el que se indique en el formulario. Las actividades habituales de cada año están en `content/calendar.json`, agrupadas por año (`recurring["2027"]`).

- **Público** (`/calendari` y la temporada de la portada): solo se ve el calendario del año en curso; hasta que se sube el de ese año, se sigue viendo el último anterior.
- **Panel de administración** (`/socis?vista=calendari`): un bloque por año, el más reciente primero y abierto, los anteriores plegados.
- **Subir el calendario de un año nuevo:** a partir de la foto del cartel, se insertan sus eventos en `calendar_event` con ese `season` (títulos en los 4 idiomas, el catalán obligatorio) y se añaden sus actividades habituales en `content/calendar.json` bajo ese año.

## Fuera del alcance de esta primera versión (pendiente de decidir)

- Recibir por email los mensajes del formulario de contacto.
- Dominio: apuntar `clubvelerscollserola.org` a Render y, para las fotos, conectar un subdominio al bucket R2 (requiere que el dominio esté en Cloudflare).

## Desarrollo local

1. `npm install`
2. `.env.local` con `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `R2_*`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (la URL del servidor de desarrollo), `MEDIA_BASE_URL=/media`, `WIND_SOURCE_URL` y `ADMIN_EMAILS` (correos separados por comas que serán administradores al registrarse).
3. Solo con una base de datos vacía: `npm run db:migrate && npm run db:seed`. Ojo: en local se usa la misma base de datos de Turso que en producción, igual que el bucket R2.
4. `npm run dev -- -p 3001`. En local, las fotos se sirven desde `public/media`, que es un enlace a `media-out/`. Las que suben los socios van directas a R2; si un archivo no está en disco, la ruta `/media/…` redirige a R2 (solo en desarrollo). `public/.assetsignore` deja `media` fuera del paquete del Worker.

En desarrollo, lo que suben los socios va al bucket R2 real. No se ve en local hasta que haya un dominio público de medios.

## Fotos y vídeos ya migrados

- `scripts/media/process.mjs` genera las variantes en `media-out/`, `scripts/media/seed.mjs` genera `drizzle/seed.sql` y `scripts/media/upload.mjs` sube los archivos a R2. Si un objeto ya existe, se lo salta.
- Hecho el 19/12/2026: 1.431 objetos (3,96 GB) en el bucket `imagenes`, sin fallos. Los originales llevan `Content-Disposition: attachment`, así que el botón de descarga baja el archivo con su nombre original.
- El CORS del bucket permite `PUT` desde `http://localhost:3001` y desde `clubvelerscollserola.org` (con y sin `www`) y desde `https://club-velers.onrender.com`. Si cambia el dominio, hay que actualizarlo con `wrangler r2 bucket cors set imagenes --file <cors.json>`.
- Los vídeos que suben los socios no se recodifican: se reproducen desde el archivo original.

## Despliegue en Render

- **Servicio:** Web Service de Node conectado al repositorio. Build: `npm install && npm run build`. Start: `npm start`.
- **Variables de entorno:** `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `BETTER_AUTH_SECRET`, `ADMIN_EMAILS`, `WIND_SOURCE_URL`, `BETTER_AUTH_URL` (la dirección pública de Render) y `MEDIA_BASE_URL=https://pub-2e731b71d1f640cdbf179b2896ec77ae.r2.dev`.
- **Fotos:** se sirven desde la dirección pública `r2.dev` del bucket, activada el 19/12/2026. Cloudflare la limita en peticiones; cuando el dominio esté en Cloudflare, conviene conectar `media.clubvelerscollserola.org` y cambiar `MEDIA_BASE_URL`.
- **Base de datos:** el 19/12/2026 se copió a Turso la base local completa (cuentas, galerías, fotos y vídeos; sin sesiones).
- **Cache Components desactivado:** se quitó al probar Cloudflare Workers, donde OpenNext todavía no lo soporta. Los archivos de Cloudflare (`wrangler.jsonc`, `open-next.config.ts`, `npm run deploy`) siguen en el repositorio por si se vuelve a Workers.
- **Pendiente:** rotar las claves de R2, el token de Cloudflare y el de Turso, que pasaron por el chat.
