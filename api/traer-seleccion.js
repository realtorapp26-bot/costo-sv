// ============================================================
//  Costo SV — Traer una selección completa de RE/MAX Connect
//  Ruta: POST /api/traer-seleccion   body: { url }
//        POST /api/traer-seleccion   body: { accion: 'contacto', url }
//             -> { contacto: { oficina, agente, telefono, correo } }
//             El agente de RE/MAX que publico ESE listado, para que el
//             panel sepa a quien llamar. Ver lib/contactoRemax.js.
//
//  Las "selecciones" (share.remax-ccamls.com/s/<codigo>) son una página
//  con varias propiedades juntas (foto, título, precio, ubicación,
//  cuartos/baños y su propio link). El servidor visita el link, parsea
//  cada tarjeta con expresiones regulares (la plantilla del portal es
//  consistente) y trae de la página individual de cada una su descripción
//  y todas sus fotos. La descripción se pasa por Claude para traducirla
//  (algunos listados vienen en inglés) y pulirla como copy de venta —
//  mismo patrón que api/extraer-datos.js.
//  Mismo allowlist de host que api/traer-html.js, por la misma razón
//  (no quedar como proxy abierto / SSRF).
//
//  TÍTULOS: las tarjetas de la selección vienen en INGLÉS, así que el
//  título NO se toma de ahí sino de `listingtitle_es` de la página
//  individual — ver lib/tituloRemax.js, que explica el campo y por qué no
//  hace falta traducir nada.
// ============================================================

import { informationDesdeHtml, tituloEsDesdeInformation, pareceIngles, presentable } from '../lib/tituloRemax.js';
// Limpieza final del título (mayúsculas, "|", abreviaturas, tildes de
// lugares): la misma regla que aplica el panel al guardar. Ver revisar-ficha.js.
import { limpiarTitulo } from '../revisar-ficha.js';
import {
  MODELO_COPY, PRECIO_INPUT_POR_TOKEN, PRECIO_OUTPUT_POR_TOKEN,
  datosDeInformation, generarCopyVenta, generarTitulo, costoDeUso, textoDeRespuesta, esResidencial } from '../lib/fichaRemax.js';
import { precioDeInformation } from '../lib/precioRemax.js';
import { contactoDesdeHtml, traerContacto } from '../lib/contactoRemax.js';
import { areaConUnidad } from '../lib/areaRemax.js';
import { fotosDePagina } from '../lib/fotosRemax.js';
import { exigirSesion } from '../lib/sesionPanel.js';

const HOSTS_PERMITIDOS = [/(^|\.)remax-ccamls\.com$/i];
const MAX_BYTES = 5 * 1024 * 1024;

const SUPA_URL = 'https://iseoyfiteeobzvtfjhoe.supabase.co';
const SUPA_KEY = 'sb_publishable_EWNNEWfk4DjuIGwkrbtx4g_PFMtzhSv';

async function registrarUsoIa(inputTokens, outputTokens, uso) {
  const costo = uso
    ? costoDeUso(uso)
    : inputTokens * PRECIO_INPUT_POR_TOKEN + outputTokens * PRECIO_OUTPUT_POR_TOKEN;
  try {
    await fetch(`${SUPA_URL}/rest/v1/uso_ia`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}`, Prefer: 'return=minimal' },
      body: JSON.stringify({ input_tokens: inputTokens, output_tokens: outputTokens, costo_estimado: costo }),
    });
  } catch (e) {
    console.error('traer-seleccion registrarUsoIa:', e);
  }
}

// Último recurso para el título: cuando el agente dejó `listingtitle_es`
// vacío y solo escribió el inglés, no hay nada que leer y hay que traducir.
// Es raro (1 de 19 en la selección s/pWoJsHQ), así que esta llamada casi
// nunca se hace. Se le pasa la descripción en español como contexto para que
// no invente el tipo de propiedad. Si falla o no hay clave, devuelve null y
// el llamador conserva el título en inglés — nunca queda vacío.
async function traducirTitulo(tituloIngles, descripcionEs) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || !tituloIngles) return null;
  try {
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: MODELO_COPY,
        // Thinking viene activado de fabrica en los modelos actuales y se cobra
        // como salida, asi que 80 tokens ya no alcanzan ni para arrancar.
        max_tokens: 4000,
        system: 'Traducís al español el título de un anuncio inmobiliario de El Salvador. Devolvé ÚNICAMENTE el ' +
          'título traducido, sin comillas, sin explicación y sin punto final. Mantené los nombres propios de ' +
          'lugares, residenciales y proyectos tal cual están (ej. "Jardines de La Cima II", "Surf City"). ' +
          'Usá mayúscula solo al principio y en los nombres propios, nunca MAYÚSCULAS SOSTENIDAS. ' +
          'No agregues datos que no estén en el título original.',
        messages: [{
          role: 'user',
          content: `Título en inglés:\n${tituloIngles}\n\nDescripción en español del mismo anuncio (solo como contexto, no la traduzcas):\n${String(descripcionEs || '').slice(0, 600)}`,
        }],
      }),
    });
    if (!resp.ok) {
      console.error('traducirTitulo:', resp.status, await resp.text());
      return null;
    }
    const data = await resp.json();
    if (data.usage) await registrarUsoIa(0, 0, data.usage);
    const t = presentable(textoDeRespuesta(data).replace(/^["']|["']$/g, ''));
    return t || null;
  } catch (e) {
    console.error('traducirTitulo:', e.message);
    return null;
  }
}

const MAPA_TIPO_PROPIEDAD = {
  'house/villa': 'Casa/Villa',
  'apartment/condo': 'Apartamento/Condominio',
  'land/lot': 'Lote/Terreno',
  business: 'Negocio',
  office: 'Oficina',
  warehouse: 'Bodega',
  building: 'Edificio',
  'multi-family': 'Multifamiliar',
  townhouse: 'Townhouse',
  'marina/slip': 'Marina Slip',
  'rural area': 'Zona Rural',
};

function categoriaDesdeTipo(tipoIngles) {
  const t = (tipoIngles || '').toLowerCase();
  if (t.includes('land') || t.includes('lot')) return 'Proyectos y Desarrollos';
  if (t.includes('business') || t.includes('office') || t.includes('warehouse') || t.includes('building')) return 'Comercial / Industrial';
  return 'Vivienda Residencial';
}

// Los textos de RE/MAX vienen con entidades duplicadas (ej. "&amp;ntilde;"
// en vez de "&ntilde;" directo) porque su HTML ya las había escapado una
// vez antes de meterlas en el bloque JSON-LD. Se decodifica &amp; primero
// para "pelar" esa capa, y recién ahí las entidades con nombre (tildes,
// ñ, nbsp) quedan como para decodificar normal.
const ENTIDADES_CON_NOMBRE = {
  nbsp: ' ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú',
  ntilde: 'ñ', Ntilde: 'Ñ', uuml: 'ü', Uuml: 'Ü', iexcl: '¡', iquest: '¿',
  ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“',
};

function decodificarEntidades(s) {
  return String(s || '')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&amp;/g, '&')
    .replace(/&(nbsp|[aeiouAEIOU]acute|[nN]tilde|[uU]uml|iexcl|iquest|ndash|mdash|hellip|[lr]squo|[lr]dquo);/g, (_, nombre) => ENTIDADES_CON_NOMBRE[nombre] || '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

function limpiarPrecio(precio) {
  if (!precio) return null;
  const limpio = decodificarEntidades(precio).replace(/\s+/g, '').replace(/\.00$/, '');
  return limpio || null;
}

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

// Quita etiquetas HTML de los campos "publicremarks_*" (vienen con <p>/<br>
// para formatear el texto en la página original) y las convierte en saltos
// de línea, antes de decodificar entidades.
function textoDesdeHtml(s) {
  if (!s) return null;
  const texto = String(s).replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]+>/g, '');
  const limpio = decodificarEntidades(texto);
  return limpio || null;
}

// Cada página individual trae, además del bloque JSON-LD, un objeto JS
// `var information = {...}` con los datos crudos del listado tal cual están
// en RE/MAX Connect: coordenadas, m² de lote/construcción y la descripción
// ya en español (publicremarks_es) además de inglés (publicremarks_en). Es
// JSON válido de verdad (lo arma el propio servidor, no un agente tipeando
// texto libre), así que acá sí conviene JSON.parse en vez de regex.
//  (El parseo vive en lib/tituloRemax.js para no tener dos copias del mismo
//  regex: ese módulo también necesita este objeto para sacar el título.)
const datosDesdeInformation = informationDesdeHtml;

// La tarjeta de la selección solo trae título/precio/ubicación/cuartos y
// UNA foto — la descripción completa, las fotos, la ubicación exacta y el
// resto de las medidas viven en la página propia de cada propiedad (mismo
// link que ya sacamos arriba). Se visita cada una en paralelo; si alguna
// falla, esa propiedad se queda solo con lo que ya traía la selección (no
// se cae el resto del lote).
async function enriquecerConPaginaIndividual(propiedad) {
  try {
    const r = await fetch(propiedad.link_referencia, {
      redirect: 'follow',
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
    });
    if (!r.ok) return propiedad;
    const html = await r.text();

    const info = datosDesdeInformation(html);

    let descripcion = null;
    if (info) {
      descripcion = textoDesdeHtml(info.publicremarks_es) || textoDesdeHtml(info.publicremarks_en);
    }
    if (!descripcion) {
      // Respaldo: el bloque JSON-LD, sin JSON.parse porque cuando la
      // descripción tiene saltos de línea reales (alguien los tipeó en
      // RE/MAX Connect) deja de ser JSON válido y JSON.parse tira.
      const descM = html.match(/"description":\s*"([\s\S]*?)",\s*\n?\s*"[a-zA-Z_]+"\s*:/);
      descripcion = descM ? decodificarEntidades(descM[1]) : null;
    }

    const fotos = fotosDePagina(html);

    // El título de la tarjeta viene en inglés; el de la página individual,
    // en español. Si la página no lo trae (el agente lo dejó vacío) y el de
    // la tarjeta está en inglés, recién ahí se traduce. Si todo falla se
    // conserva el de la tarjeta: nunca se deja el título vacío.
    let tituloEs = tituloEsDesdeInformation(info);
    if (!tituloEs && pareceIngles(propiedad.titulo)) {
      tituloEs = await traducirTitulo(propiedad.titulo, descripcion);
    }

    const enriquecida = {
      ...propiedad,
      titulo: limpiarTitulo(tituloEs || propiedad.titulo),
      descripcion_original: descripcion,
      fotos: fotos.length ? fotos : (propiedad.foto ? [propiedad.foto] : []),
      latitud: info && info.latitude ? parseFloat(info.latitude) || null : null,
      longitud: info && info.longitude ? parseFloat(info.longitude) || null : null,
      tamano_lote: info ? areaConUnidad(info.lotsizearea, info.lotsizeUnit_es) : null,
      tamano_construccion: info ? areaConUnidad(info.constructionsize, info.constructionsizeunit) : null,
      // Habitaciones, banos, parqueos, niveles, ano de construccion y los
      // si-o-no: la pagina de RE/MAX los trae en `var information` y hasta hoy
      // se tiraban. De 109 campos disponibles el importador usaba 6.
      ...datosDeInformation(info),
    };
    // La etiqueta de la tarjeta falla con los alquileres (30-dic-2026: 22
    // entraron como venta): manda lo que dice la ficha.
    const deFicha = precioDeInformation(info);
    if (deFicha && deFicha.contrato) enriquecida.tipo_contrato = deFicha.contrato;
    if (/^(Negocio|Oficina|Bodega|Edificio)$/.test(enriquecida.tipo_propiedad_detalle || '')) enriquecida.categoria = 'Comercial / Industrial';
    if (info && !esResidencial(info)) enriquecida.habitaciones = null;
    // Quién la tiene viene en la misma página: se lee acá para no visitarla
    // otra vez. Es un dato interno del panel, no se publica en la ficha.
    enriquecida.contacto = contactoDesdeHtml(html);
    const [copy, titulo] = await Promise.all([
      generarCopyVenta(enriquecida, info, process.env.ANTHROPIC_API_KEY),
      generarTitulo(enriquecida, info, process.env.ANTHROPIC_API_KEY),
    ]);
    if (titulo.uso) await registrarUsoIa(0, 0, titulo.uso);
    if (titulo.texto) enriquecida.titulo = titulo.texto;
    else console.error('traer-seleccion titulo:', propiedad.id_externo, titulo.error);
    if (copy.texto) {
      enriquecida.copy_venta = copy.texto;
      if (copy.uso) await registrarUsoIa(0, 0, copy.uso);
    } else {
      console.error('traer-seleccion copy:', propiedad.id_externo, copy.error);
      enriquecida.copy_venta = null;
      enriquecida.falloTexto = /credit balance/i.test(copy.error || '')
        ? 'Se acabó el crédito de la IA. Quedó guardada y oculta, sin descripción.' : 'No se pudo escribir la descripción. Quedó guardada y oculta.';
    }
    return enriquecida;
  } catch (e) {
    console.error('enriquecerConPaginaIndividual:', propiedad.id_externo, e.message);
    return propiedad;
  }
}

function parsearSeleccion(html, origenHost) {
  const bloques = html.split('<div class="col-lg-4 col-md-6 col-sm-12">').slice(1);
  const propiedades = [];
  for (const bloque of bloques) {
    const linkM = bloque.match(/href="(\/show\/[^"?]+)/);
    if (!linkM) continue;
    const linkPath = linkM[1];
    const idExternoM = linkPath.match(/\/show\/\d+\/(\d+)/);
    const fotoM = bloque.match(/data-src="([^"]+)"/);
    const tituloM = bloque.match(/class="text-capitalize">\s*<a[^>]*>([^<]+)<\/a>/);
    const precioM = bloque.match(/class="price">([^<]+)<\/h6>/);
    const habM = bloque.match(/icon-bed"><\/i>[\s\S]{0,150}?class="fw-6">(\d+)</);
    const banM = bloque.match(/icon-bath"><\/i>[\s\S]{0,150}?class="fw-6">(\d+)</);
    const ubicacionM = bloque.match(/<\/svg>\s*([^<]+?)\s*<\/div>/);
    const tagsM = [...bloque.matchAll(/class="flag-tag[^"]*">\s*([\s\S]*?)\s*<\/li>/g)].map((m) => decodificarEntidades(m[1]).toLowerCase());
    const tipoContratoTag = tagsM.find((t) => t.includes('sale') || t.includes('rent')) || '';
    const tipoPropiedadTag = tagsM.find((t) => t !== tipoContratoTag) || '';

    if (!idExternoM || !tituloM) continue;

    propiedades.push({
      titulo: decodificarEntidades(tituloM[1]),
      precio: limpiarPrecio(precioM ? precioM[1] : null),
      ubicacion: ubicacionM ? decodificarEntidades(ubicacionM[1]) : null,
      habitaciones: habM && habM[1] !== '0' ? habM[1] : null,
      banos: banM && banM[1] !== '0' ? banM[1] : null,
      foto: fotoM ? fotoM[1] : null,
      link_referencia: `https://${origenHost}${linkPath}`,
      id_externo: idExternoM[1],
      tipo_contrato: tipoContratoTag.includes('rent') ? 'alquiler' : 'venta',
      tipo_propiedad_detalle: MAPA_TIPO_PROPIEDAD[tipoPropiedadTag] || null,
      categoria: categoriaDesdeTipo(tipoPropiedadTag),
    });
  }
  return propiedades;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método no permitido' });
    return;
  }

  // Solo el panel. Sin esto, cualquiera que supiera la dirección podía
  // disparar esta función -- ver lib/sesionPanel.js.
  if (!(await exigirSesion(req, res))) return;

  // ---------- "¿quién tiene esta propiedad?" ----------
  // Rama aparte de la misma función, no un archivo nuevo en api/: el plan
  // Hobby de Vercel topa en 12 funciones serverless y ya estamos justo en
  // 12 (mismo motivo que lib/sesionPanel.js). Esta rama no llama a Claude:
  // solo abre la página del listado y lee el agente que lo publicó.
  if (req.body && req.body.accion === 'contacto') {
    const link = String((req.body && req.body.url) || '').trim();
    if (!link) {
      res.status(400).json({ error: 'Falta el link del listado.' });
      return;
    }
    const r = await traerContacto(link);
    if (r.error) {
      // 404 cuando el listado ya no existe y 502 cuando es pasajero: así el
      // panel sabe si tiene sentido volver a intentar, sin leer el texto.
      res.status(r.vencido ? 404 : 502).json({
        error: r.error, vencido: !!r.vencido, reintentable: !!r.reintentable,
      });
      return;
    }
    res.status(200).json({ contacto: r.contacto });
    return;
  }


  // ---------- Detalle de UNA propiedad de la selección ----------
  // El panel pide primero la lista (`accion: 'lista'`) y después el detalle de
  // cada una. Así se ve el avance de verdad, no se gasta IA en las repetidas y
  // una selección grande no choca con el tiempo máximo de la función.
  if (req.body && req.body.accion === 'detalle') {
    const p = req.body.propiedad;
    let link = null;
    try { link = new URL(String((p && p.link_referencia) || '')); } catch (_) { /* se rechaza abajo */ }
    if (!link || link.protocol !== 'https:' || !HOSTS_PERMITIDOS.some((re) => re.test(link.hostname))) {
      res.status(400).json({ error: 'Ese link no es de un listado de RE/MAX.' });
      return;
    }
    const propiedad = await enriquecerConPaginaIndividual(p);
    if (!propiedad.descripcion_original || !(propiedad.fotos && propiedad.fotos.length)) {
      res.status(502).json({ error: 'RE/MAX no devolvió la ficha completa.', reintentable: true });
      return;
    }
    // Sin descripción (falloTexto) el panel la guarda OCULTA: publicada mostraría
    // el texto crudo de RE/MAX, a veces con el teléfono de otro agente.
    res.status(200).json({ propiedad });
    return;
  }

  const raw = (req.body && req.body.url) || '';
  const u = String(raw).trim();

  let url;
  try {
    url = new URL(u);
  } catch (_) {
    res.status(400).json({ error: 'Link inválido' });
    return;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    res.status(400).json({ error: 'Protocolo no permitido' });
    return;
  }
  if (!HOSTS_PERMITIDOS.some((re) => re.test(url.hostname))) {
    res.status(400).json({ error: 'Ese link no es una selección de RE/MAX Connect. Pegá el link que empieza con share.remax-ccamls.com/s/...' });
    return;
  }

  try {
    const r = await fetch(url.href, {
      redirect: 'follow',
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
    });
    if (!r.ok) {
      res.status(502).json({ error: 'La selección respondió ' + r.status + '. Verificá que el link sea correcto y siga público.' });
      return;
    }
    const buf = Buffer.from(await r.arrayBuffer());
    if (!buf.length) {
      res.status(502).json({ error: 'La selección devolvió una página vacía.' });
      return;
    }
    if (buf.length > MAX_BYTES) {
      res.status(413).json({ error: 'La página de la selección es demasiado grande.' });
      return;
    }

    const html = buf.toString('utf8');
    const propiedadesBase = parsearSeleccion(html, url.hostname);
    if (!propiedadesBase.length) {
      res.status(502).json({ error: 'No se encontró ninguna propiedad en esa selección. Verificá el link.' });
      return;
    }

    if (req.body.accion === 'lista') {
      res.status(200).json({ propiedades: propiedadesBase });
      return;
    }

    const propiedades = await Promise.all(propiedadesBase.map(enriquecerConPaginaIndividual));

    res.status(200).json({ propiedades });
  } catch (err) {
    console.error('traer-seleccion:', err);
    res.status(500).json({ error: 'No se pudo traer la selección: ' + err.message });
  }
}
