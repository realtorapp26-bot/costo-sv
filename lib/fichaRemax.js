// ============================================================
//  Costo SV — Cómo se arma una ficha a partir de un listado de RE/MAX
//
//  POR QUÉ ESTE ARCHIVO EXISTE: hay DOS caminos de importación
//  (`api/traer-seleccion.js` para una selección completa y
//  `api/extraer-datos.js` para una propiedad por link) y los dos tenían su
//  propia copia de la llamada a Claude. Resultado: cuando se arregló el
//  prompt de uno, el otro siguió generando fichas cortas. Es el mismo error
//  que ya había pasado con los títulos en inglés, y por eso aquello terminó
//  en `lib/tituloRemax.js`. Toda la lógica compartida vive acá; los dos
//  caminos la importan y ninguno tiene su propia versión.
//
//  QUÉ ARREGLA: el prompt viejo pedía "3-5 oraciones" con `max_tokens: 400`,
//  y ese resumen se guardaba en `copy_venta`, que en la ficha le gana a
//  `descripcion_original` (ver api/propiedad.js). O sea que se bajaba la
//  descripción completa de RE/MAX y después se tiraba. Medido el 2026-12-08:
//  de 80 fichas publicadas, 57 tenían entre 60 y 119 palabras y 27 no
//  mostraban ni las habitaciones.
// ============================================================

// POR QUÉ SONNET Y NO OPUS: la tarea no es razonar, es reescribir con fidelidad
// unos datos que ya están dados, y eso Sonnet lo hace bien. Lo que decide es el
// tiempo: el relleno son ~80 llamadas seguidas y cada una corre dentro de una
// función de Vercel con un tope duro de 60 segundos. Opus piensa más y se
// acercaría a ese tope en las fichas largas; si lo pasa, la llamada muere sin
// escribir nada y hay que repetirla. No es por ahorrar (las 80 salen por ~$1.50
// contra ~$4), es por no chocar con el límite.
//
// Si se cambia el modelo hay que cambiar estos precios o `uso_ia` reporta de
// menos — estuvieron en el precio de Haiku 4.5 mucho después de que importara.
export const MODELO_COPY = 'claude-sonnet-5-5';
export const PRECIO_INPUT_POR_TOKEN = 2 / 1_000_000;
export const PRECIO_OUTPUT_POR_TOKEN = 10 / 1_000_000;
// Lo leído de caché cuesta la décima parte de la entrada normal.
export const PRECIO_CACHE_LECTURA_POR_TOKEN = 0.2 / 1_000_000;

// Thinking viene activado de fábrica en los modelos actuales y se cobra como
// salida, así que `max_tokens` tiene que dar lugar al razonamiento MÁS el
// texto. Con 400 (el valor viejo) la respuesta se cortaba a la mitad. No
// cuesta nada tenerlo alto: se paga lo que el modelo realmente escribe.
const MAX_TOKENS_COPY = 8000;

// ============================================================
//  1) Los datos duros que RE/MAX ya daba y el importador tiraba
//
//  Verificado el 2026-12-08 leyendo una ficha real: el bloque
//  `var information = {...}` trae 109 campos y el importador usaba 6.
//  Los nombres de abajo salen de ese objeto real, no de adivinar.
// ============================================================

function textoONulo(v) {
  if (v == null) return null;
  const t = String(v).trim();
  if (!t || t === '0' || t === '0.00' || t === 'null') return null;
  return t;
}

// RE/MAX escribe "Yes" / "No" / null en los campos de sí-o-no.
function siONo(v) {
  const t = String(v == null ? '' : v).trim().toLowerCase();
  if (t === 'yes' || t === 'si' || t === 'sí' || t === 'true') return true;
  if (t === 'no' || t === 'false') return false;
  return null;
}

// Baños: RE/MAX los parte en completos y medios. "6 baños y medio" se
// entiende mejor que "6" cuando hay un medio baño de visita.
function banosLegibles(info) {
  const completos = parseInt(info.bathroomsfull, 10);
  const medios = parseInt(info.bathroomshalf, 10);
  const hayCompletos = Number.isFinite(completos) && completos > 0;
  const hayMedios = Number.isFinite(medios) && medios > 0;
  if (!hayCompletos && !hayMedios) return null;
  if (hayCompletos && hayMedios) return `${completos} y ${medios} medio${medios > 1 ? 's' : ''}`;
  if (hayCompletos) return String(completos);
  return String(medios); // sin baños completos (oficinas, locales): "11 baños", no "11 medios"
}

// Un lote o un local no tiene "habitaciones". RE/MAX usa ese campo como
// "ambientes" en lo no residencial, y así es como la ficha del local
// comercial GZG terminó mostrando "🛏 2 hab" con icono de cama en 67 m² —
// se tuvo que limpiar a mano el 2026-12-08. Sin este filtro el importador
// lo vuelve a poner en la próxima pasada.
export function esResidencial(info) {
  const tipo = String((info && (info.propertytype_es || info.propertytype)) || '').toLowerCase();
  if (!tipo) return true;
  return !/lote|terreno|land|negocio|local|comercial|business|office|oficina|bodega|finca|farm/.test(tipo);
}

export function datosDeInformation(info) {
  if (!info) return {};
  const residencial = esResidencial(info);
  const parqueos = textoONulo(info.garagespaces);

  const datos = {
    habitaciones: residencial ? textoONulo(info.bedroomstotal) : null,
    banos: banosLegibles(info),
    parqueos,
    plantas: textoONulo(info.stories),
    anio_construccion: textoONulo(info.yearbuilt),
    tipo_propiedad_detalle: textoONulo(info.propertytype_es) || textoONulo(info.propertytype),
  };

  // LOS BOOLEANOS SOLO SE ESCRIBEN CUANDO RE/MAX DICE QUE SÍ. Un "No" de
  // RE/MAX casi siempre es un campo que el agente no llenó, no un dato. Si se
  // escribiera el false, el relleno pisaría lo que Walter corrigió a mano:
  // medido el 2026-12-08, el terreno de Golden Lake viene con
  // GatedCommunity = "No" y Golden Lake ES un residencial cerrado con caseta
  // y seguridad 24/7. Nunca se desmarca nada automáticamente.
  if (siONo(info.GatedCommunity) === true) datos.comunidad_cerrada = true;
  if (siONo(info.HOA) === true) datos.hoa = true;
  if (siONo(info.Garage) === true || parqueos) datos.garage = true;
  // "Propiedad nueva" en un lote no significa nada (y RE/MAX marca el terreno
  // de Golden Lake como "New"), así que solo aplica a lo residencial.
  if (residencial && String(info.PropertyNew || '').trim().toLowerCase() === 'new') {
    datos.propiedad_nueva = true;
  }

  // Se devuelven solo las claves con valor, para no pisar con null lo que
  // Walter haya corregido a mano en el panel.
  const limpio = {};
  for (const [k, v] of Object.entries(datos)) if (v !== null && v !== undefined) limpio[k] = v;
  return limpio;
}

// Las amenidades no tienen columna propia, así que se le pasan al modelo como
// contexto para que las nombre en el texto. `extraFeatures` NO sirve: en la
// ficha real venía "; 8; *; *; *; *".
export function amenidadesDeInformation(info) {
  if (!info) return [];
  const mapa = [
    ['PoolPrivate', 'piscina privada'],
    ['Furnished', 'se entrega amueblada'],
    ['Cooling', 'aire acondicionado'],
    ['MaidRoom', 'cuarto de servicio'],
    ['View', 'con vista'],
    ['GarageCovered', 'cochera techada'],
    ['GatedCommunity', 'comunidad cerrada con seguridad'],
  ];
  const fuera = [];
  for (const [clave, texto] of mapa) if (siONo(info[clave]) === true) fuera.push(texto);
  // Las notas son texto libre que escribió el agente y suelen tener el detalle
  // bueno ("piscina tipo lagoon con isla de palmeras").
  for (const clave of ['swimmingpoolnotes', 'viewnotes', 'coolingnotes', 'GarageNotes',
    'bedroomsnotes', 'bathroomsnotes', 'storiesnotes', 'associationnotes']) {
    const nota = textoONulo(info[clave]);
    if (nota) fuera.push(nota);
  }
  return fuera;
}

// ============================================================
//  2) El texto de venta
//
//  La estructura es la de las 7 fichas que Walter aprobó el 2026-12-08
//  (supabase/migrations/20261208000000_fichas_completas_campana.sql).
// ============================================================

const INSTRUCCIONES = `Escribís el texto de venta de una propiedad en El Salvador para el sitio de un corredor inmobiliario. Recibís los datos reales de un listado y devolvés ÚNICAMENTE el texto final en español, listo para publicar.

ESTRUCTURA
1. Uno o dos párrafos de apertura: qué es, dónde queda y para quién sirve. Si el listado dice algo que distingue la propiedad (primera fila de playa, esquina con doble frente, finca produciendo), va acá.
2. Después, secciones con el título en MAYÚSCULAS y una línea en blanco antes de cada una. Usá solo las que apliquen y en este orden: DATOS CLAVE, EL TERRENO, EL LOCAL, LA CASA, PRIMER NIVEL, SEGUNDO NIVEL, ÁREAS EXTERIORES, ACABADOS, AMENIDADES, SERVICIOS Y ACCESO, PRODUCCIÓN E INGRESOS, RECURSOS, USOS IDEALES, INVERSIÓN.
3. Dentro de cada sección, una viñeta por línea que empiece con "• ".
4. Cierre, en dos líneas: el precio ("Precio: US$X." o, si es alquiler, "Alquiler: US$X al mes") y una invitación breve en voseo, por ejemplo "Escribime para coordinar una visita.".

REGLAS QUE NO SE ROMPEN
- NO resumas. El texto viejo de este sitio recortaba todo a tres oraciones y se perdían las medidas, las distancias, los frentes, los parqueos, las amenidades y el estado legal. Conservá TODOS los datos concretos que traiga el listado.
- NO inventes NADA. Si el listado no dice cuántas habitaciones hay, no lo digas. Si no menciona piscina, no hay piscina. Nada de "excelente plusvalía" ni "una joya única" si el listado no lo respalda: adjetivos solo donde haya un hecho detrás.
- Si el listado se contradice (dice 4 habitaciones pero describe 3), escribilo de forma que las dos cosas cuadren en vez de elegir una.
- Nunca nombres al agente, la oficina, la inmobiliaria, un correo ni un teléfono, aunque aparezcan en el texto original o entre las palabras clave.
- Si la descripción viene en inglés, escribila en español.
- El texto lo lee un comprador: nunca menciones "el listado", "la ficha", "el registro" ni "la descripción original", y no comentes diferencias entre datos.
- No afirmes nada de papelería: ni escrituras, ni títulos, ni gravámenes, ni permisos, ni trámites, aunque el texto original lo diga. Eso se confirma con el comprador en persona.
- Usá el departamento que viene en "Ubicación"; no lo cambies ni lo deduzcas.
- Texto plano. Sin markdown, sin asteriscos, sin numerales, sin emojis. La única viñeta permitida es "• ". No envuelvas la respuesta en comillas ni la expliques.

UN EJEMPLO DEL FORMATO (es de otra propiedad, no copies sus datos)
Terreno de esquina en Golden Lake, Costa del Sol, uno de los residenciales de playa con mayor desarrollo de San Luis La Herradura, La Paz. Para construir tu casa de playa o como inversión.

EL TERRENO
• 460.63 m² (659 v²), de los más amplios del residencial
• Esquina con frente a dos calles: más accesos y más privacidad
• Topografía completamente plana

AMENIDADES
• Lago artificial
• Muelle privado con acceso al Estero de Jaltepeque
• Seguridad privada 24/7

Precio: US$125,000.
Escribime y te mando planos, fotos y la ubicación exacta.`;

function lineaSiHay(etiqueta, valor) {
  const t = valor == null ? '' : String(valor).trim();
  return t ? `${etiqueta}: ${t}\n` : '';
}

// Arma el mensaje con los datos reales. Se deja fuera a propósito
// `keywords` de RE/MAX: en la ficha real terminaba con "RE/MAX ELITE"
// pegado, y el nombre de la oficina no puede llegar al texto.
export function mensajeParaElModelo(propiedad, info) {
  const i = info || {};
  const amenidades = amenidadesDeInformation(info);
  // Se reusan los valores YA LIMPIOS, no los crudos: RE/MAX manda `stories: 0`
  // y `yearbuilt: 0` en los terrenos, y pasarle "Niveles: 0" al modelo lo
  // invita a escribir que el lote tiene cero niveles.
  const d = datosDeInformation(info);
  return (
    lineaSiHay('Título', propiedad.titulo)
    + lineaSiHay('Operación', i.Contracttype_es || (propiedad.tipo_contrato === 'alquiler' ? 'Alquiler' : 'Venta'))
    + lineaSiHay('Precio', propiedad.precio)
    + lineaSiHay('Tipo', d.tipo_propiedad_detalle || propiedad.tipo_propiedad_detalle)
    + lineaSiHay('Ubicación', i.UnparsedAddressSingle || i.UnparsedAddress || propiedad.ubicacion)
    + lineaSiHay('Habitaciones', d.habitaciones || propiedad.habitaciones)
    + lineaSiHay('Baños', d.banos || propiedad.banos)
    + lineaSiHay('Espacios para vehículo', d.parqueos)
    + lineaSiHay('Niveles', d.plantas)
    + lineaSiHay('Año de construcción', d.anio_construccion)
    + lineaSiHay('Tamaño del lote', propiedad.tamano_lote)
    + lineaSiHay('Tamaño de construcción', propiedad.tamano_construccion)
    + (amenidades.length ? `Amenidades registradas: ${amenidades.join('; ')}\n` : '')
    + `\nDescripción original del listado:\n${String(propiedad.descripcion_original || '').slice(0, 8000)}`
  );
}

// Devuelve { texto, uso } o { error }. Nunca tira: si algo falla, el llamador
// conserva lo que ya tenía — una ficha vieja es mejor que una ficha vacía.
export async function generarCopyVenta(propiedad, info, apiKey) {
  if (!apiKey) return { error: 'falta ANTHROPIC_API_KEY' };
  if (!propiedad || !propiedad.descripcion_original) return { error: 'la propiedad no tiene descripción original' };
  let resp;
  try {
    resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODELO_COPY,
        max_tokens: MAX_TOKENS_COPY,
        // La parte fija del prompt es idéntica en las ~80 llamadas del
        // relleno, así que se cachea: la primera la escribe y el resto la
        // leen por la décima parte del precio.
        system: [{ type: 'text', text: INSTRUCCIONES, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: mensajeParaElModelo(propiedad, info) }],
      }),
    });
  } catch (e) {
    return { error: 'no se pudo llamar a Claude: ' + e.message };
  }
  if (!resp.ok) {
    const detalle = await resp.text().catch(() => '');
    return { error: `Claude respondió ${resp.status}: ${detalle.slice(0, 300)}` };
  }
  const data = await resp.json().catch(() => null);
  if (!data) return { error: 'Claude devolvió algo que no es JSON' };
  if (data.stop_reason === 'refusal') return { error: 'Claude se negó a escribir este texto' };

  const texto = textoDeRespuesta(data);
  if (!texto) {
    return { error: data.stop_reason === 'max_tokens'
      ? 'la respuesta se cortó por max_tokens (todo el presupuesto se fue en razonamiento)'
      : 'Claude no devolvió texto' };
  }
  return { texto, uso: data.usage || null };
}

// El texto de una respuesta de la API de Claude.
//
// NO sirve `data.content[0].text`. En los modelos actuales el razonamiento
// viene siempre activado y llega como un bloque propio (`type: "thinking"`)
// que puede ir PRIMERO y no tiene `.text`. Leyendo solo el bloque 0 la
// respuesta sale vacia de forma intermitente -- segun si el modelo razono o
// no en esa llamada. Eso fue exactamente el "La IA no devolvio un formato
// entendible" de la importacion por link (2026-12-09): el servidor pedia el
// JSON bien, Claude lo devolvia bien, y el codigo leia el bloque equivocado.
//
// Vive aca y se importa en todos lados a proposito: estaba copiado en cuatro
// archivos y solo dos tenian la version correcta.
// Título listo para publicar, armado con los datos reales. Los de RE/MAX vienen
// en mayúsculas, en inglés o sin decir qué es la propiedad. Si algo falla
// devuelve null y el llamador se queda con el que ya tenía.
export async function generarTitulo(propiedad, info, apiKey) {
  if (!apiKey || !propiedad) return { error: 'falta la clave o la propiedad' };
  try {
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: MODELO_COPY,
        max_tokens: 4000,
        system: 'Escribís el título de un anuncio inmobiliario de El Salvador, en español. Devolvé ÚNICAMENTE el título: '
          + 'sin comillas, sin emojis, sin signos de exclamación, sin punto final y sin explicación. Entre 40 y 80 caracteres. '
          + 'Orden: qué es + el dato que más la distingue + dónde queda (residencial, colonia o playa, y municipio). '
          + 'Usá SOLO datos que estén abajo; no inventes ni exageres (nada de "oportunidad única", "exclusivo" o "espectacular"). '
          + 'Sin precio. Mayúscula solo al principio y en nombres propios. Nunca nombres al agente ni la oficina.',
        messages: [{ role: 'user', content: mensajeParaElModelo(propiedad, info).slice(0, 4000) }],
      }),
    });
    if (!resp.ok) return { error: `Claude respondió ${resp.status}` };
    const data = await resp.json();
    const t = textoDeRespuesta(data).replace(/^["'“]|["'”]$/g, '').replace(/\.$/, '').trim();
    if (!t || t.includes('\n') || t.length < 15 || t.length > 110) return { error: 'título fuera de formato', uso: data.usage };
    return { texto: t, uso: data.usage || null };
  } catch (e) {
    return { error: e.message };
  }
}

export function textoDeRespuesta(data) {
  return (data && data.content ? data.content : [])
    .filter((b) => b && b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();
}

// Costo en dólares de un `usage` de la API, para `uso_ia`.
export function costoDeUso(uso) {
  if (!uso) return 0;
  const entrada = (uso.input_tokens || 0) + (uso.cache_creation_input_tokens || 0);
  const cache = uso.cache_read_input_tokens || 0;
  return entrada * PRECIO_INPUT_POR_TOKEN
    + cache * PRECIO_CACHE_LECTURA_POR_TOKEN
    + (uso.output_tokens || 0) * PRECIO_OUTPUT_POR_TOKEN;
}
