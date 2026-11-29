// ============================================================
//  Costo SV — Título en español de un listado de RE/MAX Connect
//
//  POR QUÉ EXISTE ESTE ARCHIVO
//  Las páginas de share.remax-ccamls.com se sirven en INGLÉS al fetch del
//  servidor: el <title>, el og:title y las tarjetas de una selección vienen
//  todos en inglés. Por eso los títulos entraban a la base como
//  "BEACH HOUSE FOR SALE IN LOS COBANOS" y había que corregirlos a mano
//  cada vez (pasó con 35 fichas el 2026-11-25 y volvió a pasar con 3 más
//  el 2026-11-28).
//
//  Pero la MISMA página trae el título en español ya escrito por el agente,
//  dentro del objeto `var information = {...}`, en el campo
//  `listingtitle_es`. O sea: no hace falta traducir nada ni gastar una
//  llamada al modelo — solo hay que leer el campo correcto.
//
//  ⚠️ OJO con los campos parecidos de ese mismo objeto:
//     listingtitle_es  -> "CASA DE PLAYA EN VENTA ..."   ✅ el del listado
//     title            -> suele coincidir, pero no es confiable
//     title_es         -> "Agente asociado"              ❌ es el CARGO del
//                         agente, no el título de la propiedad
//  Se usa SOLO listingtitle_es. Si no está, el llamador se queda con el
//  título que ya tenía (nunca se deja el campo vacío).
//
//  Además los títulos vienen EN MAYÚSCULAS SOSTENIDAS, y Walter pidió que
//  no se publiquen así (2026-11-25). `presentable()` las baja a mayúscula
//  inicial respetando las palabras chicas del español y una lista corta de
//  siglas que sí van en mayúscula.
// ============================================================

// Palabras que en un título español van en minúscula salvo que abran el
// título (preposiciones, artículos y conjunciones).
const PALABRAS_MINUSCULAS = new Set([
  'a', 'al', 'ante', 'bajo', 'con', 'contra', 'de', 'del', 'desde', 'e', 'el',
  'en', 'entre', 'hacia', 'hasta', 'la', 'las', 'lo', 'los', 'o', 'para',
  'por', 'según', 'segun', 'sin', 'so', 'sobre', 'tras', 'u', 'un', 'una',
  'unas', 'unos', 'y',
]);

// Siglas y marcas que SÍ se escriben en mayúscula. Sin esta lista, un
// título como "LOCAL COMERCIAL EN GZG" quedaría como "... en Gzg".
const SIGLAS = new Set([
  'RE/MAX', 'REMAX', 'GZG', 'USD', 'SV', 'ES', 'KM', 'HOA', 'PH', 'PB',
  'ISSS', 'AFP', 'IVA', 'NIT', 'DUI', 'TV', 'AC', 'A/C', 'ONU', 'EEUU',
  'II', 'III', 'IV', 'VI', 'VII', 'VIII', 'IX', 'XI', 'XII',
]);

// ¿El texto viene "gritado"? Se mide sobre las letras reales: si casi todas
// son mayúsculas, se considera mayúscula sostenida. Se exige un mínimo de
// letras para no tocar cosas como "GZG" o "PH 3" que son legítimamente
// cortas y en mayúscula.
function esGritado(s) {
  const letras = String(s).match(/\p{L}/gu);
  if (!letras || letras.length < 8) return false;
  const mayus = letras.filter((c) => c === c.toLocaleUpperCase('es') && c !== c.toLocaleLowerCase('es'));
  return mayus.length / letras.length >= 0.9;
}

// Pone en mayúscula la primera letra de cada "arranque" de palabra: el
// comienzo del token y lo que sigue a un guion, una barra o un paréntesis
// (así "LOURDES-COLÓN" queda "Lourdes-Colón" y no "Lourdes-colón").
function capitalizarToken(token) {
  return token.replace(/(^|[-/(])(\p{L})/gu, (_, antes, letra) => antes + letra.toLocaleUpperCase('es'));
}

// Título listo para mostrar: espacios normalizados, sin punto final suelto y
// sin mayúsculas sostenidas. Si el título YA viene en mayúscula/minúscula
// mezclada, se respeta tal cual (lo escribió una persona así a propósito).
export function presentable(crudo) {
  let t = String(crudo == null ? '' : crudo).replace(/\s+/g, ' ').trim();
  if (!t) return '';
  // Un punto final solo (no "..." ni una abreviatura de una letra).
  t = t.replace(/(?<=\p{L}{2})\.$/u, '');
  if (!esGritado(t)) return t;

  const tokens = t.split(' ');
  return tokens
    .map((token, i) => {
      const limpio = token.replace(/[^\p{L}/]/gu, '');
      if (limpio && SIGLAS.has(limpio.toLocaleUpperCase('es'))) return token.toLocaleUpperCase('es');
      const bajo = token.toLocaleLowerCase('es');
      const soloLetras = bajo.replace(/[^\p{L}]/gu, '');
      if (i > 0 && PALABRAS_MINUSCULAS.has(soloLetras)) return bajo;
      return capitalizarToken(bajo);
    })
    .join(' ');
}

// Lee el objeto `var information = {...}` de una página de RE/MAX Connect.
// Es JSON válido de verdad (lo arma el servidor del portal, no un agente
// tipeando texto libre), así que acá sí conviene JSON.parse.
export function informationDesdeHtml(html) {
  const m = String(html == null ? '' : html).match(/var information = (\{[\s\S]*?\});/);
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch (e) {
    return null;
  }
}

// El título en español del listado, ya presentable. null si la página no
// trae el campo (el llamador conserva entonces el título que ya tenía).
export function tituloEsDesdeInformation(info) {
  if (!info) return null;
  const crudo = info.listingtitle_es;
  if (typeof crudo !== 'string') return null;
  const t = presentable(crudo);
  return t || null;
}

// Atajo para quien tiene el HTML y no el objeto ya parseado.
export function tituloEsDesdeHtml(html) {
  return tituloEsDesdeInformation(informationDesdeHtml(html));
}

// Algunos agentes dejan `listingtitle_es` VACÍO y escriben solo el título en
// inglés (verificado: 1 de 19 en la selección s/pWoJsHQ). Para esos casos no
// hay nada que leer y hay que traducir, así que primero se pregunta si vale
// la pena gastar una llamada al modelo.
//
// Se buscan marcas FUERTES del inglés, no palabras cortas que también existen
// o se parecen en español ("in", "a", "no"): si la marca es débil, un título
// español legítimo se manda a traducir al vicio.
const MARCAS_INGLES = [
  /\bfor\s+(sale|rent|lease)\b/i,
  /\b(house|houses|land|lot|lots|apartment|condo|warehouse|office|building|townhouse|farm)\b/i,
  /\b(beautiful|spacious|stunning|charming|cozy|brand\s+new|luxury|investment|opportunity)\b/i,
  /\b(with|and|the|of|bedroom|bedrooms|bathroom|bathrooms)\b/i,
];

export function pareceIngles(titulo) {
  const t = String(titulo == null ? '' : titulo);
  if (!t.trim()) return false;
  return MARCAS_INGLES.some((re) => re.test(t));
}
