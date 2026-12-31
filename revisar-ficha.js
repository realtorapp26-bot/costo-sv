// ============================================================
//  Costo SV — Limpieza y revisión de una ficha ANTES de publicarla
//
//  POR QUÉ EXISTE (2026-12-21)
//  En la revisión de diseño del sitio aparecieron 40 títulos con errores que
//  venían tal cual del inventario de RE/MAX o de cargas a mano:
//  "LOTES PLANOS ... LIBERATD", "la Palma.chalatenango", "Ideal p Casa",
//  "¡gran Terreno", "Se Vende | ...", "EN RENTA | ...", palabras sueltas en
//  mayúscula ("Terreno en Venta en Juayúa") y lugares sin tilde ("Juayua",
//  "Escalon"). Se corrigieron a mano con SQL, pero iban a volver con cada
//  propiedad nueva. Este archivo es la regla única para que no vuelvan:
//
//    limpiarTitulo(titulo)  -> el título como debe guardarse
//    revisarFicha(p)        -> lista de avisos [{ nivel, campo, mensaje }]
//                              nivel 'grave'  = no se publica así
//                              nivel 'aviso'  = se puede publicar, pero conviene mirarlo
//
//  QUIÉN LO USA
//    * El panel nuevo (panel/src) lo importa directo: limpia el título al
//      guardar y muestra los avisos en el formulario.
//    * El panel clásico (panel.html, propiedades-admin.html) lo carga como
//      <script type="module"> y lo encuentra en window.RevisarFicha.
//    * El servidor (api/traer-seleccion.js, api/extraer-datos.js,
//      lib/resumenDiario.js) lo importa con `import ... from '../revisar-ficha.js'`.
//  Es UN solo archivo para todos: no hay copia que se pueda desincronizar.
//
//  QUÉ NO HACE
//  No inventa datos: si falta el precio, avisa; no lo pone. Al título solo le
//  corrige forma (mayúsculas, separadores, abreviaturas, tildes de lugares
//  conocidos, errores de tipeo vistos); nunca le cambia el sentido.
//  `node predeploy-check.mjs` prueba esto contra los títulos reales que
//  estaban mal, para que una edición futura no lo rompa sin avisar.
// ============================================================

// Siglas que van en mayúscula aunque el resto del título se baje.
const SIGLAS = new Set([
  'RE/MAX', 'REMAX', 'GZG', 'USD', 'SV', 'KM', 'HOA', 'PH', 'AC', 'A/C',
  'II', 'III', 'IV', 'VI', 'VII', 'VIII', 'IX', 'XI', 'XII',
]);

// Palabras comunes que, en medio de un título en español, van en minúscula.
// Los agentes escriben "Terreno en Venta con Vista Panorámica" (estilo
// título en inglés); en español se escribe "Terreno en venta con vista
// panorámica". Solo se bajan palabras de esta lista: un nombre propio que
// no esté acá ("Torre Jade", "Riverside Park") se respeta tal cual.
const COMUNES = new Set([
  'venta', 'alquiler', 'renta', 'terreno', 'terrenos', 'lote', 'lotes', 'casa', 'casas',
  'apartamento', 'apartamentos', 'vista', 'vistas', 'panorámica', 'panorámicas', 'única',
  'amplia', 'amplio', 'amplias', 'amplios', 'amueblado', 'amueblada', 'amueblados', 'amuebladas',
  'habitaciones', 'habitación', 'niveles', 'nivel', 'jardines', 'jardín', 'proyecto',
  'desarrollo', 'inversión', 'oportunidad', 'estrenar', 'campo', 'quinta', 'cabaña', 'cabañas',
  'exclusiva', 'exclusivo', 'moderna', 'moderno', 'remodelada', 'remodelado', 'tipo',
  'propiedad', 'residencia', 'espectacular', 'ciudad', 'totalmente', 'completamente',
  'nueva', 'nuevo', 'uso', 'mixto', 'inmueble', 'turístico', 'hotel', 'restaurante',
  'grande', 'gran', 'frente', 'mar', 'acceso', 'esquina', 'comercial', 'local', 'finca',
  'rancho', 'ideal', 'semiplano', 'plano', 'planos', 'familiar', 'acogedora', 'acogedor',
  'hermosa', 'hermoso', 'bonita', 'bonito', 'baños', 'baño', 'piscina', 'parqueo',
  'parqueos', 'bodega', 'oficina', 'edificio', 'manzanas', 'manzana', 'volcanes', 'volcán',
  'precio', 'oferta', 'excelente', 'zona',
]);

// Lugares y palabras que se escriben con tilde o con artículo en mayúscula.
// La clave va en minúscula y sin importar tildes; el valor es la forma
// correcta. Se aplica a frases enteras ("los naranjos"), no a letras sueltas.
const LUGARES = [
  ['puerto de la libertad', 'Puerto de La Libertad'], ['los naranjos', 'Los Naranjos'], ['la palma', 'La Palma'], ['la libertad', 'La Libertad'],
  ['la florida', 'La Florida'], ['la majada', 'La Majada'], ['el espino', 'El Espino'],
  ['las flores', 'Las Flores'], ['los cobanos', 'Los Cóbanos'], ['la herradura', 'La Herradura'],
  ['el zonte', 'El Zonte'], ['el tunco', 'El Tunco'], ['la union', 'La Unión'],
  ['las granadillas', 'Las Granadillas'], ['la rabida', 'La Rábida'], ['el sunzal', 'El Sunzal'],
  ['el cuco', 'El Cuco'], ['san jose', 'San José'], ['nuevo cuscatlan', 'Nuevo Cuscatlán'],
  ['santa tecla', 'Santa Tecla'], ['san salvador', 'San Salvador'], ['costa del sol', 'Costa del Sol'],
  ['surf city', 'Surf City'], ['vía del mar', 'Vía del Mar'], ['via del mar', 'Vía del Mar'], ['ruta de las flores', 'Ruta de las Flores'],
  ['juayua', 'Juayúa'], ['escalon', 'Escalón'], ['cuscatlan', 'Cuscatlán'],
  ['ahuachapan', 'Ahuachapán'], ['apaneca', 'Apaneca'], ['ataco', 'Ataco'],
  ['sonsonate', 'Sonsonate'], ['chalatenango', 'Chalatenango'], ['usulutan', 'Usulután'],
  ['morazan', 'Morazán'], ['san miguel', 'San Miguel'], ['santa ana', 'Santa Ana'],
  ['acajutla', 'Acajutla'], ['salinitas', 'Salinitas'], ['mejicanos', 'Mejicanos'],
  ['zaragoza', 'Zaragoza'], ['lourdes', 'Lourdes'], ['nahuizalco', 'Nahuizalco'],
  ['izalco', 'Izalco'], ['suchitoto', 'Suchitoto'], ['tamanique', 'Tamanique'],
  ['huizucar', 'Huizúcar'],
];

// Palabras comunes que llegan sin tilde.
const TILDES = [
  ['panoramica', 'panorámica'], ['panoramicas', 'panorámicas'], ['unica', 'única'],
  ['inversion', 'inversión'], ['turistico', 'turístico'], ['habitacion', 'habitación'],
  ['banos', 'baños'], ['bano', 'baño'], ['jardin', 'jardín'], ['volcan', 'volcán'],
  ['cabana', 'cabaña'], ['cabanas', 'cabañas'],
];

// Errores de tipeo ya vistos en la base.
const ERRATAS = [
  ['liberatd', 'Libertad'], ['libertda', 'Libertad'], ['slavador', 'Salvador'],
];

// Encabezados de anuncio que no son parte del nombre de la propiedad: el
// sitio ya muestra si es venta o alquiler en su propia etiqueta.
const PREFIJOS = /^(se\s+vende|se\s+venden|se\s+alquila|se\s+renta|vendo|en\s+venta|en\s+renta|en\s+alquiler|venta|renta|alquiler)\s*[|:–—-]\s*/i;

function sinTildes(s) {
  return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function esGritado(s) {
  const letras = String(s).match(/\p{L}/gu);
  if (!letras || letras.length < 8) return false;
  const mayus = letras.filter((c) => c === c.toLocaleUpperCase('es') && c !== c.toLocaleLowerCase('es'));
  return mayus.length / letras.length >= 0.9;
}

function escaparRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Reemplaza una frase sin importar mayúsculas ni tildes, solo cuando es una
// palabra (o frase) completa.
function reemplazarFrase(texto, claveSinTildes, correcto) {
  const palabras = claveSinTildes.split(' ');
  // Cada letra acepta su versión con o sin tilde.
  const conVariantes = palabras.map((p) => p.split('').map((c) => {
    const variantes = { a: '[aáà]', e: '[eéè]', i: '[iíì]', o: '[oóò]', u: '[uúüù]', n: '[nñ]' }[c];
    return variantes || escaparRegex(c);
  }).join('')).join('\\s+');
  const re = new RegExp(`(^|[^\\p{L}])(${conVariantes})(?![\\p{L}])`, 'giu');
  return texto.replace(re, (_, antes) => antes + correcto);
}

// El título como debe guardarse. Nunca devuelve vacío si entró algo.
export function limpiarTitulo(crudo) {
  let t = String(crudo == null ? '' : crudo).replace(/\s+/g, ' ').trim();
  if (!t) return '';
  const original = t;

  // 1. Mayúsculas sostenidas: se baja todo (las siglas y los lugares se
  //    recuperan más abajo).
  if (esGritado(t)) {
    t = t.split(' ').map((tok) => {
      const limpio = tok.replace(/[^\p{L}/]/gu, '');
      if (limpio && SIGLAS.has(limpio.toLocaleUpperCase('es'))) return tok.toLocaleUpperCase('es');
      return tok.toLocaleLowerCase('es');
    }).join(' ');
  }

  // 2. Encabezados de anuncio ("Se Vende |", "EN RENTA |", "Se Vende Amplia...").
  t = t.replace(PREFIJOS, '');
  t = t.replace(/^(se\s+vende|se\s+venden|se\s+alquila|se\s+renta|vendo)\s+/i, '');

  // 3. Separadores "|" -> coma.
  t = t.replace(/\s*\|\s*/g, ', ');

  // 4. Abreviaturas (antes de tocar los puntos, para que "Col." no se
  //    confunda con un punto entre palabras).
  t = t.replace(/(^|\s)p\s+(?=\p{L})/giu, '$1para ');
  t = t.replace(/(^|\s)Col\.\s*/giu, '$1Colonia ');
  t = t.replace(/(^|\s)[Zz]\.?\s+(?=\p{L}{3,})/gu, '$1zona ');
  // "700 V2", "500 Vr2", "460 m2" -> "700 v²", "500 v²", "460 m²".
  t = t.replace(/(\d)\s*(?:V|v)r?2\b/g, '$1 v²').replace(/(\d)\s*m2\b/gi, '$1 m²');

  // 5. "la Palma.chalatenango" -> "la Palma, chalatenango" (punto pegado
  //    entre dos palabras, no entre números) y "Juayua. Sonsonate" -> coma.
  t = t.replace(/(\p{L}{3,})\.(?=\p{L}{3,})/gu, '$1, ');
  t = t.replace(/(\p{L}{3,})\.\s+(?=\p{Lu})/gu, '$1, ');

  // 6. Tildes, lugares y erratas conocidas (antes de bajar mayúsculas, para
  //    que "Playa las Flores" ya diga "Playa Las Flores" y se respete).
  for (const [mal, bien] of ERRATAS) t = reemplazarFrase(t, mal, bien);
  for (const [mal, bien] of TILDES) t = reemplazarFrase(t, mal, bien);
  for (const [clave, bien] of LUGARES) t = reemplazarFrase(t, clave, bien);

  // 7. Palabras comunes en mayúscula en medio del título -> minúscula.
  //    "Playa" solo cuando no la sigue un nombre ("Casa de Playa" sí,
  //    "Playa El Tunco" no).
  const tokens = t.split(' ');
  t = tokens.map((tok, i) => {
    if (i === 0) return tok;
    const base = tok.replace(/[^\p{L}]/gu, '');
    if (!base || base !== base[0] + base.slice(1).toLocaleLowerCase('es')) return tok; // no es "Capitalizada"
    if (base[0] !== base[0].toLocaleUpperCase('es')) return tok;
    const baja = base.toLocaleLowerCase('es');
    const sigue = tokens[i + 1] || '';
    const sigueNombre = /^\p{Lu}/u.test(sigue) && !COMUNES.has(sigue.replace(/[^\p{L}]/gu, '').toLocaleLowerCase('es'));
    if (baja === 'playa') return sigueNombre ? tok : tok.toLocaleLowerCase('es');
    // "Jardines de La Cima", "Quinta del Sol": parte de un nombre propio.
    const despues = tokens[i + 2] || '';
    if (/^(de|del)$/i.test(sigue) && /^\p{Lu}/u.test(despues)
      && !COMUNES.has(despues.replace(/[^\p{L}]/gu, '').toLocaleLowerCase('es'))) return tok;
    if (COMUNES.has(baja) || COMUNES.has(sinTildes(baja))) return tok.toLocaleLowerCase('es');
    return tok;
  }).join(' ');
  // Otra pasada de lugares: el paso 7 pudo bajar una palabra que es parte de
  // un nombre ("Nuevo Cuscatlán").
  for (const [clave, bien] of LUGARES) t = reemplazarFrase(t, clave, bien);

  // 8. Mayúscula inicial (también después de ¡ o ¿).
  t = t.replace(/^([¡¿"“]*)(\p{L})/u, (_, signos, letra) => signos + letra.toLocaleUpperCase('es'));

  // 9. Prolijidad final.
  t = t.replace(/\s+,/g, ',').replace(/,\s*,/g, ',').replace(/\s{2,}/g, ' ')
    .replace(/[,;:\s]+$/u, '').replace(/(?<=\p{L}{2})\.$/u, '').trim();

  return t || original;
}

// ¿El título parece estar en inglés? Mismas marcas fuertes que
// lib/tituloRemax.js (palabras que no existen en español).
const MARCAS_INGLES = [
  /\bfor\s+(sale|rent|lease)\b/i,
  /\b(house|houses|land|lot|lots|apartment|condo|warehouse|office|building|townhouse|farm)\b/i,
  /\b(beautiful|spacious|stunning|charming|cozy|brand\s+new|luxury|investment|opportunity)\b/i,
  /\b(with|and|the|of|bedroom|bedrooms|bathroom|bathrooms)\b/i,
];

function precioEntendible(precio) {
  const t = String(precio == null ? '' : precio).trim().replace(/^\$/, '').replace(/\s|USD/gi, '');
  return /^\d[\d.,]*$/.test(t);
}

// Revisa una ficha (los mismos campos de la tabla `propiedades`).
// Devuelve [] si está todo bien.
export function revisarFicha(p) {
  const avisos = [];
  const add = (nivel, campo, mensaje) => avisos.push({ nivel, campo, mensaje });
  const f = p || {};
  const titulo = String(f.titulo || '').trim();

  if (!titulo) {
    add('grave', 'titulo', 'Falta el título.');
  } else {
    if (MARCAS_INGLES.some((re) => re.test(titulo))) add('grave', 'titulo', 'El título parece estar en inglés. Escribilo en español.');
    const limpio = limpiarTitulo(titulo);
    if (limpio !== titulo) add('aviso', 'titulo', `El título se va a guardar así: "${limpio}".`);
    if (titulo.length > 95) add('aviso', 'titulo', `El título es largo (${titulo.length} letras). En las tarjetas se corta; conviene dejarlo en menos de 90.`);
  }

  const precio = String(f.precio == null ? '' : f.precio).trim();
  if (!precio) add('grave', 'precio', 'Falta el precio.');
  else if (!precioEntendible(precio)) add('aviso', 'precio', `El precio "${precio}" no es un número; así se va a mostrar tal cual.`);

  const fotos = Array.isArray(f.fotos) ? f.fotos.filter(Boolean) : [];
  if (!fotos.length) add('grave', 'fotos', 'No tiene fotos.');
  else if (fotos.length < 4) add('aviso', 'fotos', `Tiene solo ${fotos.length} foto(s). Con menos de 4 la ficha se ve pobre.`);

  if (!String(f.ubicacion || '').trim()) add('aviso', 'ubicacion', 'Falta la ubicación (municipio y departamento).');
  if (!String(f.tipo_propiedad_detalle || '').trim()) add('aviso', 'tipo_propiedad_detalle', 'Falta el tipo (Terreno, Casa, Apartamento...). Sin eso la tarjeta dice "Propiedad".');
  if (!f.tipo_contrato) add('aviso', 'tipo_contrato', 'Falta indicar si es venta o alquiler.');

  const desc = String(f.copy_venta || f.descripcion_original || '').trim();
  if (!desc) add('aviso', 'descripcion', 'No tiene descripción.');
  else if (desc.length < 200) add('aviso', 'descripcion', 'La descripción es muy corta (menos de 200 letras).');

  return avisos;
}

export function tieneGraves(avisos) {
  return (avisos || []).some((a) => a.nivel === 'grave');
}

// El panel clásico lo carga como <script type="module"> y lo usa desde acá.
if (typeof window !== 'undefined') {
  window.RevisarFicha = { limpiarTitulo, revisarFicha, tieneGraves };
}
