# Web del Club Velers Collserola: diseño técnico

Fecha: 2026-12-19. Dirección visual elegida: **A · Butlletí** (`mockups/a-butlleti.html`).

## Objetivo

Sustituir la web Joomla por una web Next.js en 4 idiomas (ca por defecto, es, en, de), pensada sobre todo para los socios: saber si hoy se vuela, consultar el calendario y ver o subir fotos y vídeos. Incluye zona de socios desde el inicio.

## Decisiones

| Tema | Decisión | Motivo |
|---|---|---|
| Framework | Next.js 16 (App Router, TypeScript, Cache Components) | Lo pediste; es la versión actual |
| Hosting | Cloudflare Workers mediante `@opennextjs/cloudflare` | Lo elegiste; en la misma cuenta que R2 |
| Base de datos | Cloudflare D1 (SQLite) con Drizzle ORM | Gratis, se integra con Workers |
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
- **Migraciones nuevas:** `0001_gallery_creator.sql` (quién creó cada galería) y `0002_youtube_videos.sql`. En producción se aplican con el mismo `wrangler d1 migrations apply DB --remote`.

## Viento

Fuente: estación Weathercloud `0931380607` (`WIND_SOURCE_URL`), la misma que usaba el módulo PHP de Joomla. Regla de zona copiada del módulo: viento de 200–260° → Xiprers, de 90–155° → Pedrera, otra dirección → no se vuela (solo depende de la dirección, no de la velocidad).

La previsión de 7 días (de 10 a 20 h, cada 2 h) sale de Open-Meteo para la carena de Collserola (41,41 N, 2,115 E), se guarda en caché una hora y se pinta con los mismos colores Beaufort. En la fila «On es vola» se aplica la misma regla de zonas. Sustituye al widget de Windguru, que no permitía adaptarlo al estilo de la web. El mapa de Windy no es interactivo para que no robe el scroll.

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
| `/contacte` | Formulario de contacto (se guarda en D1 y se lee desde el panel de administración) |
| `/legal/*` | Páginas legales |
| `/socis` | Login y registro. Con sesión: subir fotos y vídeos y crear galerías (los socios solo con título y año); pestaña Galeries (`?vista=galeries`). Permisos: un socio despublica sus fotos y borra solo galerías suyas vacías; un administrador borra cualquier foto o galería y ve las últimas subidas de todos |
| `/socis/admin` | Pendientes: aprobar socios y fotos, leer mensajes |

## Fuera del alcance de esta primera versión (pendiente de decidir)

- Editar el calendario desde el panel de administración. Por ahora es un JSON en el repositorio.
- Recibir por email los mensajes del formulario de contacto.
- Dominio: el bucket R2 y el Worker necesitan que `clubvelerscollserola.org` esté en Cloudflare, o como mínimo un subdominio para los medios.

## Desarrollo local

1. `npm install`
2. `.env.local` con `R2_*`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (la URL del servidor de desarrollo), `MEDIA_BASE_URL=/media`, `WIND_SOURCE_URL` y `ADMIN_EMAILS` (correos separados por comas que serán administradores al registrarse).
3. `npm run db:migrate:local && npm run db:seed:local`
4. `npm run dev -- -p 3001`. En local, las fotos se sirven desde `public/media`, que es un enlace a `media-out/`. Las que suben los socios van directas a R2; si un archivo no está en disco, la ruta `/media/…` redirige a R2 (solo en desarrollo). `public/.assetsignore` deja `media` fuera del paquete del Worker.

En desarrollo, lo que suben los socios va al bucket R2 real. No se ve en local hasta que haya un dominio público de medios.

## Fotos y vídeos ya migrados

- `scripts/media/process.mjs` genera las variantes en `media-out/`, `scripts/media/seed.mjs` genera `drizzle/seed.sql` y `scripts/media/upload.mjs` sube los archivos a R2. Si un objeto ya existe, se lo salta.
- Hecho el 19/12/2026: 1.431 objetos (3,96 GB) en el bucket `imagenes`, sin fallos. Los originales llevan `Content-Disposition: attachment`, así que el botón de descarga baja el archivo con su nombre original.
- El CORS del bucket permite `PUT` desde `http://localhost:3001` y desde `clubvelerscollserola.org` (con y sin `www`). Si cambia el dominio, hay que actualizarlo con `wrangler r2 bucket cors set imagenes --file <cors.json>`.
- Los vídeos que suben los socios no se recodifican: se reproducen desde el archivo original.

## Despliegue en Cloudflare (pendiente)

Estado a 19/12/2026:

- **Cache Components desactivado.** OpenNext para Cloudflare todavía no lo soporta: con él activo, el Worker se colgaba en todas las peticiones (probado con `wrangler dev` sobre el build de OpenNext). Sin él, todas las páginas y los flujos de socios funcionan en el entorno de Workers. La previsión de viento se cachea con `fetch(..., { next: { revalidate: 3600 } })`.
- **El dominio no está en Cloudflare:** sus DNS están en Nominalia y apuntan al servidor de la web Joomla. Mientras no se cambie, la web se publica en la dirección `workers.dev`, y las fotos se sirven desde la URL pública `r2.dev` del bucket (pensada para desarrollo y con límite de peticiones). Cuando el dominio pase a Cloudflare, se conecta `media.clubvelerscollserola.org` y se cambia `MEDIA_BASE_URL`.
- **El token de `.env.local` solo tiene permisos de R2.** Para crear D1 y publicar el Worker hace falta `wrangler login` o un token con permisos de Workers Scripts, D1 y R2.

1. Poner el dominio en Cloudflare y conectar `media.clubvelerscollserola.org` al bucket `imagenes` como dominio personalizado de R2. Es lo que hace públicas las fotos; `MEDIA_BASE_URL` ya apunta ahí.
2. `wrangler d1 create club-velers-collserola` y copiar el `database_id` en `wrangler.jsonc`.
3. `wrangler r2 bucket create club-velers-collserola-cache` (caché incremental de Next).
4. `wrangler d1 migrations apply DB --remote` y `wrangler d1 execute DB --remote --file=drizzle/seed.sql`.
5. Secretos: `wrangler secret put` para `BETTER_AUTH_SECRET`, `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` y `ADMIN_EMAILS`. Añadir `BETTER_AUTH_URL` como variable con la URL pública.
6. `npm run deploy`.
7. Rotar las claves de R2 y el token de Cloudflare que se usaron durante la migración.
