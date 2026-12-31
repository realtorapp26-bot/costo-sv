// ============================================================
//  Costo SV — Traducción del sitio al inglés, al francés y al rumano
//
//  El navegador (idioma.js) pide las traducciones de UNA página y reemplaza
//  los textos. Este módulo:
//    1. baja el HTML público de esa página y saca sus textos;
//    2. busca los que ya están traducidos (Supabase Storage, un JSON por
//       página e idioma, en un depósito privado);
//    3. traduce con Claude SOLO los que faltan, y los guarda.
//  Cada texto se paga una vez: si Walter cambia un párrafo, se traduce ese
//  párrafo y nada más.
//
//  El cliente nunca manda texto a traducir, solo el nombre de la página: así
//  nadie de afuera puede usar esto para gastar créditos de IA.
//
//  `normalizar` y `plantilla` tienen que ser IGUALES a las de idioma.js (lo
//  comprueba prueba-traducir.mjs).
// ============================================================

import { FIJAS, TEXTOS_INTERFAZ } from './textosInterfaz.js';
import { A_MANO } from './traduccionesAMano.js';

const SUPA_URL = 'https://iseoyfiteeobzvtfjhoe.supabase.co';
const SITE_URL = 'https://guerrero-properties.com';
const DEPOSITO = 'traducciones';
const MODELO = 'claude-haiku-4-5-20251001';
const PRECIO_ENTRADA = 1 / 1_000_000;
const PRECIO_SALIDA = 5 / 1_000_000;

export const IDIOMAS = { en: 'inglés', fr: 'francés', ro: 'rumano' };
const PAGINAS = new Set(['/', '/propiedades.html', '/golden-lake.html', '/comprar.html', '/vender.html', '/invertir.html',
  '/costo-vida.html', '/sobre-mi.html', '/contacto.html', '/centro-historico.html', '/menajes.html', '/noticias.html',
  '/que-casa-comprar-en-el-salvador.html', '/beach-property-el-salvador.html', '/privacidad.html']);

export function paginaValida(p) {
  return PAGINAS.has(p) || /^\/propiedad\/[a-z0-9][a-z0-9-]{1,120}$/.test(p);
}

export function normalizar(s) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
}

// "3 habitaciones" y "5 habitaciones" son la misma frase con otro número: se
// traducen una sola vez como "# habitaciones". Solo frases cortas con UN número.
export function plantilla(t) {
  if (t.length > 60) return t;
  const n = t.match(/\d[\d.,]*\d|\d/g);
  return n && n.length === 1 ? t.replace(n[0], '#') : t;
}

// Las descripciones traen los renglones dentro de un solo texto. Se traducen
// renglón por renglón, si no la página pierde las secciones y las viñetas.
export function tieneRenglones(crudo) {
  return /\S[ \t]*\n\s*•|\S[ \t]*\n[ \t]*\n\s*\S/.test(crudo);
}

function traducible(t) {
  return /\p{L}{2,}/u.test(t) && t.length <= 4000 && !/^(https?:|www\.)\S*$/i.test(t) && !/^\S+@\S+$/.test(t);
}

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', middot: '·', bull: '•', ndash: '–', mdash: '—',
  hellip: '…', times: '×', laquo: '«', raquo: '»', iexcl: '¡', iquest: '¿', ntilde: 'ñ', Ntilde: 'Ñ', aacute: 'á', eacute: 'é', iacute: 'í',
  oacute: 'ó', uacute: 'ú', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', uuml: 'ü', rarr: '→', larr: '←', sup2: '²',
  ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', deg: '°' };
function decodificar(s) {
  return s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z0-9]+);/gi, (todo, n) => (n in ENTIDADES ? ENTIDADES[n] : todo));
}

export function textosDeHtml(html) {
  const limpio = String(html || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1>/gi, ' <i> ')
    .replace(/<(\w+)\b[^>]*\btranslate="no"[^>]*>[\s\S]*?<\/\1>/gi, '<i>');
  const vistos = new Set();
  const sumar = (crudo) => {
    const t = normalizar(decodificar(crudo));
    if (traducible(t)) vistos.add(plantilla(t));
  };
  for (const m of limpio.matchAll(/\s(?:placeholder|aria-label|alt|title)="([^"]*)"/g)) sumar(m[1]);
  limpio.split(/<[^>]*>/).forEach((t) => (tieneRenglones(t) ? t.split('\n').forEach(sumar) : sumar(t)));
  return [...vistos];
}

// Frases escritas dentro de un archivo JavaScript: solo las que parecen texto
// para leer (varias palabras, o empiezan con mayúscula), nunca código.
export function textosDeJs(js) {
  const vistos = new Set();
  for (const m of String(js || '').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'/g)) {
    // "\\n\\n" escrito en el código separa párrafos en la página.
    for (const parte of (m[1] ?? m[2]).replace(/\\(['"])/g, '$1').split(/(?:\\r?\\n|\\n){2,}/)) {
      const t = normalizar(parte);
      if (t.length < 4 || /[<>{}=;_\\]|\$(?!\d)|^[#./]|https?:/.test(t) || !traducible(t)) continue;
      if (/^[A-ZÁÉÍÓÚÑ¿¡≈][^A-Z]*\p{Ll}/u.test(t) || /^\d.* .* .*\p{L}{4}/u.test(t) || /\p{L}+ \p{L}+ \p{L}+/u.test(t)) vistos.add(plantilla(t));
    }
  }
  return [...vistos];
}

// Golden Lake arma buena parte de su texto con la fila de la tabla `proyectos`
// (lo que Walter edita en el panel) y con plano-golden-lake.js.
async function textosGoldenLake(html, serviceKey) {
  const vistos = new Set();
  const sumar = (v) => {
    if (typeof v === 'string') v.replace(/\r\n/g, '\n').split(/\n{2,}/).map(normalizar).filter(traducible).forEach((t) => vistos.add(plantilla(t)));
    else if (v && typeof v === 'object') Object.values(v).forEach(sumar);
  };
  try {
    const [fila, plano] = await Promise.all([
      fetch(`${SUPA_URL}/rest/v1/proyectos?select=*&slug=eq.golden-lake&publicado=eq.true&limit=1`, { headers: cabeceras(serviceKey) }).then((r) => (r.ok ? r.json() : [])),
      fetch(`${SITE_URL}/plano-golden-lake.js`).then((r) => (r.ok ? r.text() : '')),
    ]);
    const { slug, id, ...resto } = fila[0] || {};
    sumar(resto);
    // golden-lake.html muestra la descripción sin la frase de la membresía.
    sumar(String(resto.descripcion || '').replace(/\s*Como residente[\s\S]*/, ''));
    textosDeJs(plano).forEach((t) => vistos.add(t));
  } catch (e) { console.error('traducir golden-lake:', e); }
  for (const m of html.matchAll(/<script(?![^>]*(?:src|ld\+json))[^>]*>([\s\S]*?)<\/script>/gi)) textosDeJs(m[1]).forEach((t) => vistos.add(t));
  return [...vistos];
}

// Los números no se pueden perder ni cambiar: un precio o una medida mal
// traducida es peor que un texto en español.
export function numerosIntactos(original, traducido) {
  const nums = (s) => (s.match(/\d[\d.,]*\d|\d|#/g) || []).sort().join('|');
  return nums(original) === nums(traducido);
}

const TONO = {
  en: 'Inglés estadounidense, natural y directo.',
  fr: 'Francés de Francia, natural, tratando de "vous".',
  ro: 'Rumano de Rumanía, natural, con todos los diacríticos (ă, â, î, ș, ț), tratando de "dumneavoastră" (verbo en plural: "Căutați", "Scrieți-ne").',
};
const VOCABULARIO = {
  en: '- "Rancho" o "rancho de playa" es una casa de playa: "beach house" (nunca "ranch"). "Finca" = "farm" o "estate". "Residencial" = "gated community" si es cerrado.\n',
  fr: '- El país se dice "le Salvador": "au Salvador", "du Salvador" (nunca "à El Salvador"). "Rancho" o "rancho de playa" es una casa de playa: "maison de plage" (nunca "ranch"). "Finca" = "domaine" o "propriété agricole". "Residencial" = "résidence".\n',
  ro: '- "Rancho" o "rancho de playa" es una casa de playa: "casă la mare" o "casă pe plajă" (nunca "casă de plajă", "ranch" ni "fermă"). "Finca" = "domeniu" o "proprietate agricolă". "Residencial" = "complex rezidențial". "Terreno" = "teren". "Habitaciones" = "dormitoare". "Escritura" = "act de proprietate". "Prima" = "avans". El país se dice "El Salvador": "în El Salvador", "din El Salvador". Comillas siempre „así” (la de cierre es ”).\n',
};

function instrucciones(idioma) {
  return `Traducís al ${IDIOMAS[idioma]} los textos de un sitio inmobiliario de El Salvador, para compradores extranjeros. `
    + 'Recibís un objeto JSON {"clave": "texto"} y devolvés ÚNICAMENTE un objeto JSON con las MISMAS claves y el texto traducido.\n'
    + 'REGLAS\n'
    + `- ${TONO[idioma]} Son botones, menús, títulos y descripciones: que suenen escritos por una persona del rubro.\n`
    + '- Copiá los números EXACTAMENTE como están, con sus comas y puntos (US$220,000 queda US$220,000; 1,098.25 m² queda igual). No conviertas unidades ni monedas.\n'
    + '- "#" representa un número: dejalo donde corresponda, una sola vez.\n'
    + '- No traduzcas nombres propios: lugares, residenciales, playas, personas, marcas (Golden Lake, RE/MAX, Surf City, Costa del Sol, Walter Guerrero). "v²" (varas cuadradas) y "manzanas" como medida de terreno quedan igual.\n'
    + VOCABULARIO[idioma]
    + '- Conservá las viñetas "• ", los emojis y la puntuación del borde (dos puntos, puntos suspensivos).\n'
    + '- No agregues ni quites información, y no expliques nada.\n'
    + `- Si el texto ya está en ${IDIOMAS[idioma]}, devolvelo igual.`;
}

// La cuenta de IA tiene un tope de pedidos a la vez: se va de a tres y, si
// igual responde 429, se espera y se vuelve a intentar.
const A_LA_VEZ = 3;
const INTENTOS = 5;
const ESPERA_MS = Number(process.env.TRADUCIR_ESPERA_MS || 1500);

async function conReintentos(fn) {
  for (let i = 1; ; i++) {
    try { return await fn(); } catch (e) {
      if (i >= INTENTOS || !/^Claude (429|5\d\d)/.test(e.message)) throw e;
      await new Promise((s) => setTimeout(s, ESPERA_MS * i * (1 + Math.random())));
    }
  }
}

async function dePocos(tareas) {
  const salida = new Array(tareas.length);
  let n = 0;
  await Promise.all(Array.from({ length: A_LA_VEZ }, async () => {
    while (n < tareas.length) {
      const i = n++;
      try { salida[i] = { status: 'fulfilled', value: await tareas[i]() }; } catch (reason) { salida[i] = { status: 'rejected', reason }; }
    }
  }));
  return salida;
}

// En rumano la IA cierra las comillas „así" con una comilla recta, y eso rompe
// el JSON: si no se deja leer, se saca clave por clave.
export function leerRespuesta(t) {
  try { return JSON.parse(t); } catch (e) {
    const salida = {};
    for (const m of t.matchAll(/"(\d+)"\s*:\s*"([\s\S]*?)"(?=\s*,\s*"\d+"\s*:|\s*,?\s*}\s*$)/g)) {
      try { salida[m[1]] = JSON.parse(`"${m[2].replace(/\\"/g, '"').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`); } catch (_) { /* esa queda en español */ }
    }
    if (!Object.keys(salida).length) throw e;
    return salida;
  }
}

async function traducirGrupo(textos, idioma, apiKey) {
  const entrada = Object.fromEntries(textos.map((t, i) => [String(i + 1), t]));
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: MODELO, max_tokens: 12000, system: instrucciones(idioma),
      messages: [{ role: 'user', content: JSON.stringify(entrada) }],
    }),
  });
  if (!r.ok) throw new Error(`Claude ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const data = await r.json();
  const texto = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  const salida = leerRespuesta(texto.slice(texto.indexOf('{'), texto.lastIndexOf('}') + 1));
  const mapa = {};
  textos.forEach((t, i) => {
    const v = salida[String(i + 1)];
    if (typeof v === 'string' && v.trim() && numerosIntactos(t, v)) mapa[t] = v.trim();
  });
  return { mapa, uso: data.usage || {} };
}

function enGrupos(textos) {
  const grupos = [];
  let actual = [];
  let largo = 0;
  for (const t of textos) {
    if (actual.length && (actual.length >= 40 || largo + t.length > 3500)) { grupos.push(actual); actual = []; largo = 0; }
    actual.push(t);
    largo += t.length;
  }
  if (actual.length) grupos.push(actual);
  return grupos;
}

function cabeceras(clave) {
  return { apikey: clave, Authorization: `Bearer ${clave}` };
}

async function leer(ruta, clave) {
  try {
    const r = await fetch(`${SUPA_URL}/storage/v1/object/${DEPOSITO}/${ruta}`, { headers: cabeceras(clave) });
    return r.ok ? await r.json() : {};
  } catch (e) {
    return {};
  }
}

async function guardar(ruta, mapa, clave) {
  const subir = () => fetch(`${SUPA_URL}/storage/v1/object/${DEPOSITO}/${ruta}`, {
    method: 'POST',
    headers: { ...cabeceras(clave), 'Content-Type': 'application/json', 'x-upsert': 'true' },
    body: JSON.stringify(mapa),
  });
  let r = await subir();
  if (!r.ok) {
    // La primera vez el depósito no existe: se crea solo, privado.
    await fetch(`${SUPA_URL}/storage/v1/bucket`, {
      method: 'POST',
      headers: { ...cabeceras(clave), 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: DEPOSITO, name: DEPOSITO, public: false }),
    });
    r = await subir();
  }
  if (!r.ok) console.error('traducir guardar:', ruta, r.status, (await r.text()).slice(0, 200));
}

async function registrarUso(entrada, salida, clave) {
  if (!entrada && !salida) return;
  await fetch(`${SUPA_URL}/rest/v1/uso_ia`, {
    method: 'POST',
    headers: { ...cabeceras(clave), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ input_tokens: entrada, output_tokens: salida, costo_estimado: entrada * PRECIO_ENTRADA + salida * PRECIO_SALIDA }),
  }).catch((e) => console.error('traducir uso:', e));
}

// Subir VERSION rehace TODAS las traducciones (y las vuelve a pagar). Para
// corregir una frase suelta alcanza con agregarla en FIJAS.
const VERSION = 'v2';
const archivo = (idioma, pagina) => `${VERSION}/${idioma}/${pagina === '/' ? 'inicio' : pagina.slice(1).replace(/[^a-z0-9-]/g, '_')}.json`;

// Frases que siempre tienen la misma forma: se arman solas, sin pagar IA.
const TIPOS = {
  en: { Casa: 'House', Terreno: 'Land', Local: 'Commercial space', 'Local comercial': 'Commercial space', Edificio: 'Building', 'Edificio multifamiliar': 'Multifamily building', Oficina: 'Office', Bodega: 'Warehouse', Apartamento: 'Apartment', Rancho: 'Beach house', 'Rancho de playa': 'Beach house' },
  fr: { Casa: 'Maison', Terreno: 'Terrain', Local: 'Local commercial', 'Local comercial': 'Local commercial', Edificio: 'Immeuble', 'Edificio multifamiliar': 'Immeuble résidentiel', Oficina: 'Bureau', Bodega: 'Entrepôt', Apartamento: 'Appartement', Rancho: 'Maison de plage', 'Rancho de playa': 'Maison de plage' },
  ro: { Casa: 'Casă', Terreno: 'Teren', Local: 'Spațiu comercial', 'Local comercial': 'Spațiu comercial', Edificio: 'Clădire', 'Edificio multifamiliar': 'Clădire rezidențială', Oficina: 'Birou', Bodega: 'Depozit', Apartamento: 'Apartament', Rancho: 'Casă la mare', 'Rancho de playa': 'Casă la mare' },
};
const FORMAS = {
  en: { en: 'in', foto: 'photo', mes: '/month', ubi: 'Location of ', hab: 'bed', ban: 'bath', medio: (n) => `${n} and 1 half baths`, fichas: (n) => `${n} listings available today. Tap any of them for photos, measurements and price.` },
  fr: { en: 'à', foto: 'photo', mes: '/mois', ubi: 'Emplacement : ', hab: 'ch.', ban: 'sdb', medio: (n) => `${n} sdb et 1 toilettes`, fichas: (n) => `${n} annonces disponibles aujourd’hui. Touchez-en une pour voir les photos, les surfaces et le prix.` },
  ro: { en: 'în', foto: 'fotografia', mes: '/lună', ubi: 'Locația: ', hab: 'dorm.', ban: 'băi', medio: (n) => `${n} băi și 1 baie de serviciu`, fichas: (n) => `${n} oferte disponibile astăzi. Atingeți oricare pentru fotografii, suprafețe și preț.` },
};
const LUGAR = /^(?=\p{Lu})(?:(?:\p{Lu}[\p{L}]*|\d+|de|del|la|las|los|el|y),? )*\p{Lu}[\p{L}]*, (?:San Salvador|La Libertad|La Paz|Santa Ana|Sonsonate|San Miguel|La Unión|Usulután|Cuscatlán|Chalatenango|Ahuachapán|San Vicente|Cabañas|Morazán)$/u;
const NO_ES_LUGAR = /\b(casas?|terrenos?|apartamentos?|local|locales|oficinas?|edificio|hotel|bodegas?|propiedad|inmueble|rancho|caba[ñn]a|quinta|finca|hacienda|residencia|venta|alquiler|lote|proyecto|centro corporativo|habitaciones|lot|land|house|bedroom|building)\b/i;
export function porRegla(t, idioma, mapa = {}) {
  const f = FORMAS[idioma];
  const tipo = TIPOS[idioma];
  let m = t.match(/^(.+?) en (.+) — (?:foto (#|\d+)|(\$\S+)(?: USD)?( \/mes)?( \| RE\/MAX))$/);
  if (m && tipo[m[1]]) return `${tipo[m[1]]} ${f.en} ${m[2]} — ${m[3] ? `${f.foto} ${m[3]}` : `${m[4]}${m[5] ? ` ${f.mes}` : ''}${m[6]}`}`;
  m = t.match(/^Ubicación de (.+)$/);
  if (m) {
    // El título puede estar guardado entero o con "#" en lugar del número.
    const n = m[1].match(/\d[\d.,]*\d|\d/);
    const titulo = mapa[m[1]] || (n && mapa[plantilla(m[1])] && mapa[plantilla(m[1])].replace('#', n[0]));
    return f.ubi + (titulo || m[1]);
  }
  m = t.match(/^([\d.#]+) hab\. · ([\d.#]+) baños?( · [\d.,#]+ m²)?$/);
  if (m) return `${m[1]} ${f.hab} · ${m[2]} ${f.ban}${m[3] || ''}`;
  m = t.match(/^(\d+) y 1 medio [Bb]años$/);
  if (m) return f.medio(m[1]);
  m = t.match(/^(\d+|#) fichas disponibles hoy\. Tocá cualquiera para ver fotos, medidas y precio\.$/);
  if (m) return f.fichas(m[1]);
  if (LUGAR.test(t) && !NO_ES_LUGAR.test(t)) return t;
  return null;
}

export async function traduccionesDe(pagina, idioma, { apiKey, serviceKey }) {
  const rp = await fetch(SITE_URL + pagina, { headers: { 'User-Agent': 'GuerreroProperties-traductor' } });
  if (!rp.ok) return { estado: rp.status === 404 ? 404 : 502 };

  const rutaPagina = archivo(idioma, pagina);
  const rutaComun = `${VERSION}/${idioma}/_interfaz.json`;
  // Los títulos y el menú de una ficha ya están traducidos en la portada y en
  // la lista: se reusan en vez de pagarlos otra vez.
  // Costo de Vida muestra tarjetas de propiedades armadas en el navegador: sus
  // títulos salen de lo ya traducido en la lista, sin pagarlos de nuevo.
  const hermanas = pagina.startsWith('/propiedad/') ? ['/', '/propiedades.html'] : pagina === '/costo-vida.html' ? ['/propiedades.html'] : [];
  const [html, guardadas, comunes, ...deHermanas] = await Promise.all([rp.text(), leer(rutaPagina, serviceKey), leer(rutaComun, serviceKey),
    ...hermanas.map((h) => leer(archivo(idioma, h), serviceKey))]);
  const vecinas = Object.assign({}, ...deHermanas);

  const interfaz = [...new Set(TEXTOS_INTERFAZ.map((t) => plantilla(normalizar(t))))];
  const esInterfaz = new Set(interfaz);
  const textos = [...new Set([...textosDeHtml(html), ...(pagina === '/golden-lake.html' ? await textosGoldenLake(html, serviceKey) : [])])];
  const mapa = {};
  for (const t of [...interfaz, ...textos]) {
    if (t in FIJAS[idioma]) mapa[t] = FIJAS[idioma][t];
    else if (t in A_MANO[idioma]) mapa[t] = A_MANO[idioma][t];
    else if (t in comunes) mapa[t] = comunes[t];
    else if (t in guardadas) mapa[t] = guardadas[t];
    else if (t in vecinas) mapa[t] = vecinas[t];
  }
  for (const t of textos) {
    if (t in mapa) continue;
    const v = porRegla(t, idioma, mapa);
    if (v && numerosIntactos(t, v)) mapa[t] = v;
  }

  const faltan = [...new Set([...interfaz, ...textos])].filter((t) => !(t in mapa));
  let completa = true;
  if (faltan.length) {
    const partes = await dePocos(enGrupos(faltan).map((g) => () => conReintentos(() => traducirGrupo(g, idioma, apiKey))));
    let entrada = 0;
    let salida = 0;
    for (const p of partes) {
      if (p.status === 'fulfilled') {
        Object.assign(mapa, p.value.mapa);
        entrada += p.value.uso.input_tokens || 0;
        salida += p.value.uso.output_tokens || 0;
      } else {
        completa = false;
        console.error('traducir:', pagina, idioma, p.reason && p.reason.message);
      }
    }
    // Los que no pasaron el control de números quedan en español y anotados
    // como tales: si no, se volverían a pagar en cada visita.
    if (completa) for (const t of faltan) if (!(t in mapa)) mapa[t] = t;
    const tomar = (lista) => Object.fromEntries(lista.filter((t) => t in mapa).map((t) => [t, mapa[t]]));
    const tareas = [registrarUso(entrada, salida, serviceKey), guardar(rutaPagina, tomar(textos.filter((t) => !esInterfaz.has(t))), serviceKey)];
    if (interfaz.some((t) => faltan.includes(t))) tareas.push(guardar(rutaComun, tomar(interfaz), serviceKey));
    await Promise.all(tareas);
  }
  if (pagina === '/costo-vida.html') for (const [t, v] of Object.entries(vecinas)) if (!(t in mapa)) mapa[t] = v;
  // La IA insiste en "casă de plajă" (calco del español): en rumano es "la mare".
  if (idioma === 'ro') for (const t of Object.keys(mapa)) mapa[t] = mapa[t].replace(/(\b[Cc]as(?:ă|a|e|ele|ei)) de plajă/g, '$1 la mare');
  return { estado: 200, mapa, completa, nuevas: faltan.length };
}
