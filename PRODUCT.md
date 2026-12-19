# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js, alojado en Cloudflare (Workers/Pages). Imágenes y vídeos en Cloudflare R2 (bucket `imagenes`). Sustituye a la web actual en Joomla (plantilla Cassiopeia) de clubvelerscollserola.org.

## Users

- **Principal: socios actuales del Club Velers Collserola (CVC).** Entran para saber si hoy se puede volar (viento), consultar el calendario de concursos y trobades, y ver o subir fotos y vídeos de los eventos.
- Secundario: curiosos y posibles socios de Barcelona, y aeromodelistas de fuera (la web está en 4 idiomas).
- Administradores del club: gestionan el contenido y moderan lo que suben los socios.

## Product Purpose

Web oficial del club de vuelo silencioso R/C (velers de vessant) fundado en octubre de 1985 en Barcelona. Sirve de herramienta práctica para los socios (viento, calendario, galerías, zona de socios) y de escaparate del club y su historia.

## Positioning

Según el propio club, es el club de vuelo silencioso R/C más grande de Europa (134 socios activos). Vuela en los vessants de la Serra de Collserola, con Barcelona a los pies. Forma parte del Consell Consultiu del Parc de Collserola.

## Operating Context

- Zonas de vuelo: **Xiprers** y **Pedrera** (Collserola), de uso exclusivo para velers de vessant de radiocontrol.
- Sede social: Centre Cívic de Sarrià-Sant Gervasi. Reunión el último martes de cada mes.
- En primavera y verano se vuela casi a diario; en pleno verano, por la tarde-noche.
- Que se vuele o no depende del viento: hoy la web muestra datos del Observatori Fabra (dirección, velocidad, temperatura), un aviso de "No es vola!" y un widget de Windfinder.
- Unos 10 concursos y trobades al año: Trofeu del Bacallà, La Molina, Itàlia, Copa Ocelot, Inauguració de temporada, jornadas con ASPAYM (personas con discapacidad), entre otros.
- El acceso con vehículos a motor lo regula el Consell de Districte de Sarrià-Sant Gervasi.

## Capabilities and Constraints

- 4 idiomas: catalán (por defecto), castellano, inglés y alemán.
- Páginas: Qui som, On som, Previsió del vent, Calendari, Contacte (formulario con captcha), Tècnica/Construccions, galerías por año (2012–2026) y Històriques, y legales (privacidad, cookies, aviso legal).
- **Zona de socios desde el inicio:** login, subida de fotos y vídeos a R2 atribuida al socio que sube y gestión por administradores. Hoy existen tutoriales en vídeo para socios y para administradores (`imagenes/Tutoriales/`).
- Las galerías mezclan fotos y vídeos; la carpeta de origen pesa 3,3 GB y hay que optimizarla.
- Abierto: cómo se mantiene el calendario (hoy es una imagen exportada de un PDF), el proveedor de autenticación y el origen de los datos de viento.

## Brand Commitments

- Nombre: Club Velers Collserola (CVC). Logo existente: `/images/Importante/logo_cvc+letras.png` en la web actual.
- Redes: Instagram @clubvelerscollserola y YouTube @clubvelerscollserola9684.
- Contacto: cvc@clubvelerscollserola.cat.
- Idioma principal: catalán.

## Evidence on Hand

- Fotos y vídeos reales de 2012 a 2026 en `imagenes/multimedia/<año>/<evento>/`, fotos históricas (desde 1980–85) en `imagenes/multimedia/Historicas/` y portada en `imagenes/multimedia/Portada/`.
- Cifras del club: fundado en 1985, 134 socios activos, más de 10 concursos al año.
- Homenaje: la Seu d'Urgell da el nombre de Miquel Caminal Cerdà al campo de aeromodelismo del Pla de les Forques (2024).
- No hay testimonios ni cifras más allá de estas: no se deben inventar.

## Product Principles

1. Primero, lo útil para el socio: ¿se vuela hoy? ¿qué toca este mes?
2. Las fotos y los vídeos de los socios son el contenido principal; el diseño les deja el protagonismo.
3. Catalán primero y los 4 idiomas al mismo nivel.
4. Fácil de mantener por voluntarios: subir una galería no puede requerir saber programar.

## Accessibility & Inclusion

El club organiza actividades con personas con discapacidad (ASPAYM). La web debe cumplir WCAG 2.2 AA y ser cómoda en el móvil, que es como se consulta en la zona de vuelo.
