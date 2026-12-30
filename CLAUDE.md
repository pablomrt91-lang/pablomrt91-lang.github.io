# CLAUDE.md · Contexto del portfolio de Pablo Martín

Pablo es diseñador visual y de marca (Visual & Brand Designer). **Responde siempre en español.**
No es programador: explícale los pasos técnicos con calma y en orden, y pídele capturas cuando haga falta.

## La web

- **Dirección:** https://pablomartin.work (dominio comprado en Porkbun, con renovación automática).
  La antigua `pablomrt91-lang.github.io` redirige a la nueva.
- **Repositorio:** `pablomrt91-lang/pablomrt91-lang.github.io`, rama `main`.
  Se publica con GitHub Pages ("Deploy from a branch", `main` / root) y lleva `.nojekyll`.
- **Tecnología:** web estática en HTML, CSS y JS sin frameworks, sin proceso de compilación.
  - `index.html`: estructura. Los recursos llevan `?v=N` para saltarse la caché (ahora `?v=93`). Hay que subir el número cada vez que cambien `styles.css` o `script.js`.
  - `styles.css`: estilos.
  - `script.js`: pinta todo a partir de `content.json`. Incluye las animaciones, el visor con zoom y la foto de la intro que cae.
  - `content.json`: todo el contenido, con `site` (cabecera, about, pie…) y `projects`.
  - `images/`: fotos y vídeos.
  - `admin/`: el CMS.
  - `presupuesto/` y `factura/`: plantillas de presupuestos y facturas.
  - `privacidad/`: página de privacidad y cookies (enlazada en el pie).
  - `robots.txt` y `sitemap.xml`: para Google. Si se añade una página pública, va al sitemap.
- **Alojamiento:** gratis en GitHub Pages; solo se paga el dominio.
- **Correo:** `hola@pablomartin.work` se reenvía a su Gmail mediante el reenvío gratuito de Porkbun. Solo sirve para recibir.
- **DNS en Porkbun:**
  - 4 registros A hacia GitHub (185.199.108–111.153).
  - CNAME `www` → `pablomrt91-lang.github.io`.
  - MX y TXT (SPF) del reenvío de correo.
  - No hay que borrar ninguno.

## El CMS (https://pablomartin.work/admin)

- Guarda los cambios en el repositorio mediante la API de GitHub. Para entrar pide un token de GitHub de grano fino, solo para este repositorio y con permiso *Contents: Read and write*.
- El token se queda guardado en el navegador de Pablo. **Nunca** se pide ni se escribe en el chat.
- Desde el CMS se puede:
  - editar los textos;
  - mostrar u ocultar proyectos y columnas;
  - elegir la portada;
  - subir fotos;
  - ordenarlas (arrastrando por ⠿, también con el dedo, con flechas o con el selector «Posición N»);
  - unir fotos en una fila;
  - tener un orden distinto para móvil;
  - decidir qué fotos salen al pasar el ratón por la tarjeta.
- **Pablo también publica desde el CMS mientras trabajas.** Antes de cada `push` hay que hacer `git fetch origin main`, revisar `git log HEAD..FETCH_HEAD` y hacer rebase si hay cambios.
  Si él ha quitado o reordenado algo desde el CMS, **se respeta**.

## Cómo se describen las fotos de un proyecto (`media` en content.json)

- `images/x.jpg`: foto con maquetación automática. Dos verticales seguidas van en pareja, en 2 columnas. Las horizontales y las cuadradas ocupan todo el ancho.
- `full:images/x.jpg`: siempre a todo el ancho.
- `row:a.jpg|b.jpg`: fila de fotos a la misma altura, cada una con su proporción. Puede incluir `anim:`.
- `.mp4`: vídeo. Su póster es `nombre-poster.jpg`.
  - Los horizontales van al 70 % del ancho sobre blanco.
  - Los verticales ocupan su hueco.
- `flip:`: logos que giran. `^` indica boceto a lápiz y `~` fundido.
- `build:`: construcción del logotipo por capas.
- `anim:jt-curva`: animación SVG de los nodos vectoriales de Josema.

Otros campos de cada proyecto:
- `mediaMobile`: orden propio para móvil.
- `hidden`: oculta el proyecto.
- `cover` y `coverAlt`: portada y su descripción.
- `cardSkip`: fotos que no salen al pasar el ratón por la tarjeta.
- `title`, `tags`, `subtitle`, `category`, `client`, `year` y `desc`.

## Proyectos actuales

- **Lavara (p1):** aceite. Logos que giran con boceto a lápiz, vídeo de la botella girando a 60 fps, y una imagen «lujo» con trazo a mano que se dibuja en bucle.
- **La Despensa de Victoria (p3):** colmado. Vídeo horizontal del logo; la portada es la carta de sandwiches.
- **Josema Trujillo (p4):** peluquería. Animación de los nodos vectoriales (`jt-curva`) y construcción del logo.
- **Botón Rojo (p2).**
- **Yaki (p5):** restaurante izakaya en Málaga.
  - Vídeo del logo en horizontal 16:9 a 60 fps sobre blanco puro.
  - Los mockups están en alta resolución.
  - El año está vacío: Pablo aún no lo ha dicho.

## Google

- **Analytics:** el ID de medición (G-…) va en content.json `site.gaId` (CMS → Pie → Google Analytics). Si está vacío, no se carga nada ni sale el aviso.
  Con ID, sale un aviso de cookies y Analytics solo se carga si el visitante acepta (obligatorio en España). La elección se guarda en el navegador; «Cookies» en el pie la vuelve a abrir.
- **Search Console:** propiedad de dominio verificada con un registro TXT en Porkbun; hay que enviar `sitemap.xml`.

## Home

- La tarjeta de cada proyecto cambia de foto al pasar el ratón (solo en ordenador).
- La rejilla es de 4 columnas en ordenador y 2 en móvil.
- La foto de Pablo cae desde arriba y se apoya en el texto de presentación, que hace de obstáculo. Se puede arrastrar hasta el pie y en el móvil se mueve al inclinarlo.
- Al pulsar una foto de un proyecto se abre un visor con zoom.

## Negocio (fuera de la web)

- **CRM en Notion:** una página privada en el Notion de Pablo, «Estudio · Pablo Martín», con cinco bases de datos enlazadas:
  - Clientes, que incluye a los posibles clientes;
  - Proyectos, con estado, entrega, importe y facturación;
  - Presupuestos, con una plantilla de ficha (briefing y lista de pasos);
  - Facturas (Borrador/Enviada/Vencida/Cobrada), también con plantilla de ficha;
  - Tareas.
  En el inicio, bajo «Documentos», están las páginas «Plantillas y condiciones» (enlaces, pasos y condiciones del estudio), «Cuestionario de marca para clientes» (se envía al aceptar el presupuesto), «Recursos & Inspiración» y «Guía del estudio» (cómo llevar el negocio en España: alta, impuestos, precios, clientes; con el PDF adjunto). Debajo, las vistas de proyectos en curso, tareas pendientes, posibles clientes, presupuestos enviados y facturas por cobrar.
- **Botón de contacto:** en content.json, `site.ctaUrl` (CMS → «Enlace del botón de contacto») hace que «Háblame de tu proyecto» abra el formulario de Notion en otra pestaña. Si está vacío, abre el correo. El email del pie sigue siendo un enlace al correo.
- **Formulario de contacto:** formulario de Notion «Cuéntame tu proyecto» (vista de formulario de Clientes). Cada respuesta crea un posible cliente. Su enlace público está en `site.ctaUrl`.
- **Presupuestos:** plantilla en pablomartin.work/presupuesto (`presupuesto/index.html`, no se indexa), con la estética de su CV. Se edita en el navegador (guarda en localStorage), suma IVA 21 % y IRPF opcional (0/7/15 %) y se exporta a PDF con «Guardar PDF». Caben unas 5 partidas en la hoja 2. Los precios del menú de servicios son de ejemplo.
- **Facturas:** plantilla en pablomartin.work/factura (`factura/index.html`, no se indexa), mismo estilo. Tiene los datos obligatorios (número correlativo, fechas, emisor y cliente con NIF y dirección, base, IVA, IRPF, total, IBAN). Sus datos fijos (nombre completo, NIF, dirección, IBAN) se escriben en el navegador y no se suben a la web. «Copiar del presupuesto» trae cliente y partidas; «Siguiente factura» sube el número.
- **Veri*factu:** Notion solo sirve para el seguimiento. Cuando Veri*factu sea obligatorio para autónomos (lo último que se sabía: julio de 2027), las facturas deberán salir de un programa que lo cumpla. Que lo confirme con su gestor.

## Pendiente

- Los enlaces reales de **Instagram** y **Behance** del pie. Ahora son genéricos y él puede cambiarlos desde el CMS → Pie.
- El año del proyecto Yaki.
- **Portfolio interactivo para empresas (prueba, sin publicar):** web con dos versiones. `pablomartin.work/` sigue siendo la de clientes freelance; `pablomartin.work/portfolio` sería la de empresas (casos interactivos primero y una selección de branding debajo; no se indexa ni se enlaza desde la freelance). La prueba está en un artefacto privado de Claude (22/12/2026) y en un zip que Pablo tiene; usa `portfolio.js`, `portfolio.css`, `versions.portfolio` y el campo `in` de cada proyecto (`["web"]`, `["portfolio"]` o ambos) y `case` para los casos. Parte de la web del 17/12: antes de subirla hay que integrar lo publicado después (Analytics, aviso de cookies, privacidad) y guardar copia. Sus casos (Norte, Rumbo, Suma) son inventados; se sustituirán por reales.
- **ELOJO** (proyecto propio de producto, UX/UI; artefactos «ELOJO…» de su cuenta de Claude): cuando Pablo lo diga, va como caso en la versión **de empresas** (`/portfolio`), **no** en la freelance ni en la parte de negocio.

## Forma de trabajar que le ha funcionado

- Antes de publicar, prueba la web en local con `python3 -m http.server` y Playwright, en ordenador (1300 px) y en iPhone 13, y mira las capturas.
- Al rehacer fotos o vídeos, no te inventes detalle.
  - Reescalar no añade resolución real.
  - La interpolación a 60 fps estropeó el vídeo de Yaki (letras dobles), así que allí se usó duplicado de fotogramas.
  - Si hace falta calidad, pídele el original en alta.
- Imágenes: webp o jpg de buena calidad. Si la imagen tiene transparencia, aplánala sobre blanco.
- Sus reglas de maquetación:
  - Dos verticales juntas, en 2 columnas.
  - Una horizontal ocupa las dos columnas.
  - Las animaciones, horizontales y proporcionadas como las de los demás proyectos, sobre blanco.
- Commits: con el usuario `pablomrt91-lang` y el email `pablomrt91-lang@users.noreply.github.com`, mensaje en español.

## Mantener este archivo

Cuando cambie algo importante (proyectos, dominio, cómo funciona el CMS, reglas de maquetación o pendientes), actualiza este archivo en el mismo commit.
Es público: se puede leer en pablomartin.work/CLAUDE.md, así que no pongas aquí datos privados, como emails personales o tokens.
