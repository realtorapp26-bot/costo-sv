# Costo SV / Guerrero Properties — guía para Claude Code

Sitio inmobiliario de Walter Guerrero (agente RE/MAX Elite, El Salvador), con
marca pública "Guerrero Properties", en guerrero-properties.com. **Walter no es
técnico** — necesita pasos literales, paso a paso, para cualquier cosa fuera de
este chat (Supabase SQL Editor, Vercel, Meta Ads Manager). Nunca asumir que ya
sabe dónde queda un botón o menú en esas herramientas externas.

## Arquitectura

- **Sitio público**: HTML/CSS/JS estático servido tal cual (sin build), en la
  raíz del repo. `app.js` = lógica compartida (leads, WhatsApp). `styles.css` =
  estilos compartidos. `config.js` = `window.SITE_CONFIG` (SITE_URL, claves
  públicas de Supabase, número de WhatsApp) — única fuente de verdad, nunca
  hardcodear estos valores en otro lado.
- **Panel clásico** (`panel.html`, `propiedades-admin.html`): una sola página
  con bloques `<script>` gigantes, sin build. Tabs vía `cambiarTab()`, modales
  vía `.modal-overlay`/`.modal-box` + `classList.add/remove('show')`.
- **Panel nuevo** (`panel/`): app Vite/React, se migra incrementalmente desde
  el panel clásico. Desplegado junto con el sitio bajo `/panel`. Ambos paneles
  conviven — una feature nueva casi siempre va en LOS DOS (ver "Nueva sección
  de panel" abajo).
- **Backend**: Supabase (proyecto `iseoyfiteeobzvtfjhoe`). RLS en todas las
  tablas. Escrituras públicas (sin login) pasan SIEMPRE por `/api/lead` con
  `SUPABASE_SERVICE_ROLE_KEY` del lado del servidor — nunca con la clave anon
  desde el navegador.
- **Deploy**: un solo proyecto Vercel (`guerrero1`/`costo-sv`). `build-static.mjs`
  arma `dist_site/` (sitio público copiado tal cual + `panel/dist` compilado) —
  ese es el Output Directory. `api/` lo despliega Vercel directo, sin pasar
  por ese script. Push a `main` → deploy automático.

## Restricciones duras

- **Vercel Hobby: máximo 12 funciones serverless** (`api/*.js`). Ya estamos
  exactamente en 12 — correr `ls api/*.js | wc -l` antes de agregar una
  función nueva. Si ya hay 12, fusionar la lógica nueva en una función
  existente (ver `api/lead.js`, que ya rutea POST por
  `kyc_caso_id`/`contrato_id`/lead normal, y GET por `?contrato_id=`) en vez
  de crear un archivo nuevo. Pasarse de 12 rompe el build SIN error visible:
  el sitio sigue sirviendo el deploy anterior como si nada. Si un deploy no
  refleja el último commit, lo primero a revisar es el conteo de funciones.
- **El webhook de GitHub→Vercel a veces no dispara** un deploy nuevo (pasó
  más de una vez, sin relación al límite de funciones). Si `vercel ls` no
  muestra un deployment nuevo minutos después de un push, un commit vacío
  (`git commit --allow-empty -m "..."`) y volver a pushear lo destraba. Usar
  `vercel inspect <url> --logs` para ver el log de build real de un
  deployment específico (hay sesión de Vercel CLI ya autenticada como
  `realtorapp26-bot`, equipo `guerrero1`). **No usar `vercel link` sin
  `--project costo-sv` explícito** — sin eso crea un proyecto nuevo por el
  nombre del directorio en vez de enlazar al existente.
- **Cache**: cualquier archivo público que se edite activamente necesita su
  propia entrada en `vercel.json` → `headers` con
  `Cache-Control: no-store, must-revalidate`, si no el CDN de Vercel sirve
  versiones viejas por horas pese a redeploys. `panel.html` y los generadores
  de PDF (`carta-oferta.html/js`, `carta-respuesta.html/js`,
  `kyc-cliente.html/js`, `contrato-firma.html/js`) ya la tienen — replicar el
  patrón para cualquier página nueva de este estilo.
- **Las migraciones de Supabase las aplica Walter a mano**, pegando el SQL en
  el SQL Editor del dashboard. Nunca asumir que una migración ya corrió —
  avisarle con el SQL completo listo para copiar y pegar ("Pegá esto... y
  dale Run"), y verificar después con una llamada real (ver abajo).

## Verificar sin login

Las páginas públicas (`kyc-cliente.html`, `contrato-firma.html`, etc.) y
`/api/lead` no requieren sesión, así que se pueden probar en producción con
`curl` sin credenciales — por ejemplo, un POST con un id inventado a
`/api/lead` debe devolver un error claro ("no se encontró...") y no un 500;
eso confirma que el ruteo nuevo llegó a producción y que la tabla ya existe.

## Patrones establecidos

### PDF bilingüe con firma
Todos los documentos firmables (`kyc-cliente.js`, `carta-oferta.js`,
`carta-respuesta.js`, `contrato-firma.js`) usan jsPDF puro (sin html2canvas),
canvas de firma a mano con los mismos listeners mouse/touch, e "inglés
primero + anexo en español" vía un selector `document_language`.

**Paginación**: `carta-respuesta.js`/`kyc-cliente.js`/`contrato-firma.js`
usan el patrón robusto (`drawPageHeader`, `ensureSpace`,
`infoGrid`/`buildInfoRows`, `drawSignatureBlock`, `addPageFooters`) —
preferir ESTE patrón para cualquier documento nuevo. `carta-oferta.js`
todavía usa un layout de una sola página con posición de firma semi-fija
(`Math.min/max`) por motivos históricos; si se le agrega contenido variable
(como pasó con "notas adicionales"), hay que revisar a mano en qué punto la
firma deja de moverse con el contenido y agregar un
`if (y > N) pdf.addPage()` ANTES de ese punto, no después.

**Tamaño de la firma**: la imagen se escala preservando aspecto dentro de una
caja (`sw = min(ANCHO_MAX, ALTO_MAX*ratio)`, etc.) — no estirar a un tamaño
fijo sin preservar proporción. Dejar margen generoso entre el cuerpo del
texto y la firma, y entre la firma y las etiquetas de abajo (FIRMA/NOMBRE/
FECHA/HORA) — Walter ya pidió una vez que se agrandara todo esto.

**Canvas de firma oculto al medir**: si una página carga datos por fetch
antes de mostrar el formulario (p. ej. `contrato-firma.js`), NO llamar
`initCanvas()` antes de que el contenedor sea visible — mide
`getBoundingClientRect()` con ancho 0 y el canvas queda con un tamaño de
respaldo chico para siempre; lo que el usuario dibuja fuera de esa zona
chica se pierde (firma "cortada"). Reinicializar el canvas recién después de
sacar la clase `d-none`.

### Borradores/plantillas reusables
Patrón usado en Contratos (`contrato_borradores`), Carta de Oferta
(`oferta_borradores`) y Carta de Respuesta (`respuesta_borradores`): una
tabla `nombre` + `campos jsonb` con los campos reusables del formulario
(nunca fechas ni firmas, esas siempre se vuelven a poner frescas). Si el
formulario público tiene login (panel), RLS solo para `authenticated`. Si el
formulario público NO tiene login (carta-oferta.html, carta-respuesta.html —
el cliente los llena solo con el link), la política de SELECT es
`to anon, authenticated` (lectura pública) pero INSERT/DELETE siguen siendo
solo `authenticated` — Walter los crea/borra desde un modal en panel.html.

### Casos en dos fases (agente crea → cliente completa y firma)
KYC y Contratos siguen este patrón:
1. El agente crea el caso en el panel (autenticado, escribe directo a
   Supabase con la clave anon + sesión).
2. Se genera un link público con el id del caso.
3. La página pública lee los datos:
   - Si son pocos campos cortos (KYC): van directo en la URL
     (`?caso=...&nombre=...`).
   - Si es mucho contenido (Contratos: términos, inventario, firma del
     corredor ya puesta): la URL solo lleva el id, y la página hace
     `GET /api/lead?contrato_id=...` (service_role, sin RLS) para traer todo.
4. El cliente completa lo que falta y firma; el POST a `/api/lead` (mismo
   archivo, rama por el campo presente en el body) sube el PDF y marca el
   caso como completado.

### Nueva sección de panel
Casi toda feature nueva de panel va en LOS DOS paneles:
- **Clásico** (`panel.html`): tab en `cambiarTab()` + `.tab-panel`, modal
  `.modal-overlay`, funciones `cargarX()/renderX()` que hacen fetch directo a
  `${SUPA_URL}/rest/v1/...` con `CostoSVAuth.authHeaders()`.
- **Nuevo** (`panel/`): tipo en `lib/types.ts`, labels/clases en
  `lib/enums.ts`, hooks `useX()/useCreateX()/...` en `lib/queries.ts`
  (TanStack Query), página en `pages/`, ruta en `App.tsx`, ítem en
  `components/Sidebar.tsx`. El Dashboard (`pages/DashboardPage.tsx`) es el
  resumen general — si una sección nueva tiene un estado "pendiente"
  relevante (KYC por completar, contratos por firmar), sumarle una tarjeta
  ahí también, no solo la página propia.

Subir archivos: el patrón de `storage.ts` (fuerza conversión HEIC + recorte a
2000px) es SOLO para fotos públicas de propiedades. Documentos privados
(identificación, firmas) van por un módulo separado (`storageKyc.ts`,
`storageContratos.ts` en el panel nuevo; `CostoSVAuth.subirArchivoPrivado` en
el clásico) que no procesa el archivo y sube a un bucket privado.

### Idiomas (español, inglés, francés, rumano)
`app.js` carga `idioma.js` (el botón del menú). Las traducciones salen de
`/api/traducir?l=fr&p=/pagina.html` (`lib/traducir.js`), que lee la página
publicada, traduce con Claude solo los textos nuevos y los guarda en Supabase
Storage (depósito privado `traducciones`). No hay que hacer nada al cambiar un
texto o subir una propiedad. Si un texto lo arma JavaScript, agregarlo a
`lib/textosInterfaz.js`; para corregir una traducción, a `FIJAS` en ese mismo
archivo. Para ver qué falta: abrir la página con `?lang=fr` y correr
`gpSinTraducir()` en la consola. Sin crédito de IA, las traducciones se escriben en `lib/traduccionesAMano.js`. `normalizar`, `plantilla` y `tieneRenglones`
están duplicadas en `idioma.js` y tienen que ser iguales (`prueba-traducir.mjs`).

### Qué se muestra primero
`interes()` en `buscador.js` ordena la lista y las filas de la portada: propias, playa, ciudad cara (450k+) o barata (hasta 150k); la
ciudad de precio medio baja, y lo que queda a más de hora y media de San Salvador va al final salvo que pase del millón o sea San Miguel o La Unión. Es la
estrategia que pidió Walter el 30-dic-2026 según lo que vende. No esconde nada.

### Captación
`/panel/captacion` (tabla `captacion`): dueños que venden solos, guardados a mano. Encuentra24 y ClasiGuía prohíben en sus
términos leer sus anuncios con robots: no automatizar esa lectura sin permiso escrito. Los lunes avisa `lib/avisoCaptacion.js`.

### Noticias
`noticias.html` es la única fuente: cada nota es un `<article class="no-i" id="...">`, la más nueva arriba. Cada una lleva foto de
`assets/noticias/` (banco propio con fotos de sus propiedades; nunca fotos de periódicos), qué pasó, "Análisis:" y "Para vos:". El corazón lo
pone `noticias.js` y cuenta en `noticias_me_gusta` vía `/api/lead` (`lib/meGusta.js`); si esa tabla no existe, el botón no sale. La portada toma
las 3 últimas al compilar (`build-listado.mjs`). `build-noticias.mjs` arma al compilar una página por nota (`/noticia/<id>.html`) para que al compartirla salga su
foto (`assets/compartir/noticias/`, un JPG por cada foto del banco) y su título; usa las traducciones de `noticias.html`, sin gastar IA. `data-hasta="AAAA-MM-DD"` la quita sola después de ese día. Una tarea
programada publica cada mañana (Walter lo autorizó el 30-dic-2026); `node prueba-noticias.mjs` tiene que pasar antes de subir.

### Costo de Vida
`costo-vida.html` + `costo-vida.js`: la persona pone ingreso, cuántos son, zona y comprar/alquilar; ve el gasto del mes sin vivienda, lo que
le queda (máx. 30 % del ingreso), el precio de casa que alcanza (préstamo 25 años con la tasa promedio de vivienda del BCR + su prima, con
el tope del 10 % de prima) y las propiedades publicadas que entran. Los datos oficiales (canasta ONEC, gasolina, tasa) viven en `DATOS` de
`costo-vida.js` Y en la sección "Datos oficiales" del HTML: se cambian juntos; `node prueba-costo-vida.mjs` falla si no coinciden. Textos
nuevos de esa página: traducirlos en `lib/traduccionesAMano.js`.

### Mapa interactivo y plano en una ficha
`MAPA_INTERACTIVO` en `api/propiedad.js` (por slug): mapa de Google My Maps insertado, enlace 3D de Google Earth y plano de curvas de nivel.
Hoy solo la finca de Guayaltepe. Walter lo pidió el 31-dic-2026. No publicar coordenadas ni matrícula en la imagen del plano.

### Favoritos y comparador
`favoritos.js` (en `propiedades.html`, `index.html` y la ficha de `api/propiedad.js`): corazón en cada `.prop-card` y `.pc` (lee los datos
de la tarjeta ya pintada, también las que llegan después), botón "Guardar" en la ficha (`[data-fav-ficha]` con los datos en `data-fav-*`).
Sin cuentas: la lista vive en `localStorage` (`gp_favoritos_v1`, máx. 40). El botón "♥ Guardadas" abre la lista, se comparan 2 o 3 lado a
lado y se manda la lista a Walter por WhatsApp. Sus textos y los mensajes van en los 4 idiomas DENTRO de `favoritos.js` (con
`translate="no"`); el enlace lleva `data-wa-tal-cual` para que `app.js` no reescriba el mensaje. Los estilos también van en el archivo.

### Crédito de la IA
Toda llamada a Claude pasa su `usage` por `anotarUso()` de `lib/usoIA.js` (precios por modelo en `PRECIOS`; `prueba-uso-ia.mjs` falla si falta
uno). El saldo del Dashboard (`CreditoIaCard.tsx`) es real: `GET /api/extraer-datos?credito=1` (con sesión) llama a `lib/saldoIA.js`, que
resta de las recargas lo que cobró Claude (`cost_report`, en centavos, con ANTHROPIC_ADMIN_KEY solo en el servidor). `cost_report` no trae el
día UTC en curso: ese y el anterior se completan con `usage_report/messages` y los `PRECIOS`. Las recargas hasta el 31-dic-2026 están fijas en
`RECARGAS_FIJAS`; las siguientes salen de "Anotar recarga" (`ia_credito`). `ia_saldo()` solo da el desglose por uso. Prueba: `prueba-saldo-ia.mjs`.

### Gastos
`/panel/gastos`: gasto de Vercel del ciclo (`GET /api/extraer-datos?vercel=1`, con sesión, `lib/gastoVercel.js`) y crédito de la IA. Usa
GASTO_VERCEL_TOKEN (token del equipo, solo en el servidor y solo para leer `/v1/billing/charges`; vence y hay que renovarlo). Pro = $20 al mes
con $20 de uso incluido: `EffectiveCost - BilledCost` es crédito usado; `BilledCost` es lo extra. Prueba: `prueba-gasto-vercel.mjs`.

## Probar antes de avisarle a Walter

Puppeteer local contra `file://` (no hace falta levantar un servidor) + la
tool `Read` para inspeccionar visualmente el PDF generado (renderiza cada
página como imagen) — así se agarran overlaps/cortes de contenido ANTES de
que Walter los vea. Para páginas que hacen fetch a Supabase/`/api/lead`, usar
`page.setRequestInterception(true)` y devolver respuestas falsas (ojo: hay
que responder también el preflight OPTIONS con headers CORS, si no el fetch
real falla silenciosamente y el código entra por la rama de error sin
avisar).

`node predeploy-check.mjs` (y `node build-static.mjs` si se tocó algo del
panel nuevo) antes de cada commit que vaya a producción.

## Estado compartido con la otra sesión de Claude

Walter trabaja también con una sesión de Claude en la app de escritorio que
maneja Meta (Ads Manager, Business Suite, Graph API Explorer), Chrome y sus
archivos. Esa sesión NO puede hablar contigo directamente; la memoria en común
es **`ESTADO-COMPARTIDO.md`** en la raíz del repo.

- **Al empezar** cualquier tarea de leads, Meta, campañas o la web: leer
  `ESTADO-COMPARTIDO.md` completo.
- **Al terminar**: actualizar "Estado actual", los pendientes de cada sesión y
  agregar una línea a la "Bitácora".
- Lo que necesite Meta/Graph API con permisos de página (suscripciones,
  permisos de la app, pruebas en la Herramienta de Lead Ads) va en
  "Pendientes para Claude (Cowork / Meta / Chrome)", con IDs y lo esperado.
- Nunca escribir tokens, claves ni datos personales de clientes en ese archivo.
- **`ESTADO-COMPARTIDO.md` está en `.gitignore` a propósito**: este repo es
  PÚBLICO y el archivo lleva hallazgos de seguridad todavía sin cerrar, IDs de
  Meta y datos del negocio. O sea que existe solo en la máquina de Walter y en
  un clon nuevo no va a estar — no es un error, no hay que recrearlo ni
  subirlo. Si hace falta respaldarlo, fuera de GitHub.
