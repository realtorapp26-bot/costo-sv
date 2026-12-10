// ============================================================
//  Costo SV — Quién tiene cada propiedad (agente y oficina de RE/MAX)
//
//  POR QUÉ EXISTE: el catálogo mezcla captaciones propias de Walter con
//  listados de otras oficinas RE/MAX traídos por Connect. Cuando entra un
//  lead por una de esas, Walter necesita saber a quién llamar para
//  coordinar la visita — y hasta hoy el panel solo guardaba el link del
//  listado, así que había que abrirlo y buscar el dato a mano.
//
//  DE DÓNDE SALE: la página del listado (share.remax-ccamls.com/show/... o
//  www.remax-centralamerica.com/...) trae un bloque JS con el agente que
//  LO PUBLICÓ, no el que comparte el link:
//
//    "Member":"Karen Fuentes", "office":"RE/MAX ALTIUS",
//    "officeID":"R0700338", "mobile":"503 79201457",
//    "remaxemail":"karen.fuentes@remaxaltium.com"
//
//  Comprobado en producción: de un listado de RE/MAX CENTRAL devuelve
//  "Juan Valle / RE/MAX CENTRAL", y de uno propio de Walter devuelve
//  "Walter Guerrero / RE/MAX ELITE". O sea que también sirve para saber
//  cuáles son suyas de verdad.
//
//  LO QUE NO TRAE: el nombre del PROPIETARIO. RE/MAX no lo publica (y está
//  bien que no lo haga). Ese dato lo escribe Walter a mano en el panel, en
//  propiedades_contacto.propietario_nombre / propietario_telefono — para
//  sus captaciones propias normalmente ya está en el contrato de
//  comercialización.
//
//  DÓNDE SE GUARDA: en la tabla `propiedades_contacto`, NO en
//  `propiedades`. `propiedades` la lee cualquiera con la clave publishable
//  (así funciona el sitio público), así que un teléfono guardado ahí
//  quedaría a la vista de todo internet. `propiedades_contacto` solo tiene
//  políticas para `authenticated` — ver la migración
//  supabase/migrations/20261210000000_propiedades_contacto.sql.
// ============================================================

// Mismo criterio que api/traer-html.js: lista blanca de hosts, para no
// quedar como proxy abierto (SSRF) de cualquier dirección que llegue.
export const HOSTS_CONTACTO = [
  /(^|\.)remax-ccamls\.com$/i,
  /(^|\.)remax-centralamerica\.com$/i,
];

export const USER_AGENT_CONTACTO =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

export function hostPermitido(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    return HOSTS_CONTACTO.some((re) => re.test(u.hostname));
  } catch (_) {
    return false;
  }
}

// El bloque viene como JavaScript, no como JSON suelto, así que se lee
// clave por clave en vez de con JSON.parse: la página tiene descripciones
// con saltos de línea reales tipeados por los agentes y eso rompe el parseo
// (el mismo motivo documentado en api/traer-seleccion.js).
function desescapar(s) {
  return String(s)
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\\//g, '/')
    .replace(/\\"/g, '"')
    .replace(/\\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Lee `"clave":"valor"` del bloque. A mano y no con una expresion regular
// armada al vuelo porque el escape de la barra invertida dentro de un
// RegExp construido desde un string es un campo minado; aca la barra se
// compara por su codigo (92) y no hay nada que escapar.
const BARRA_INVERTIDA = 92;

function leerCampo(html, clave) {
  const marca = '"' + clave + '"';
  let desde = 0;
  for (;;) {
    const i = html.indexOf(marca, desde);
    if (i < 0) return null;
    let k = i + marca.length;
    while (k < html.length && (html[k] === ' ' || html[k] === '\t')) k++;
    if (html[k] !== ':') {
      // Era otra clave que termina igual (por ejemplo "remaxemail" cuando
      // se busca "email"): seguir buscando mas adelante.
      desde = i + marca.length;
      continue;
    }
    k++;
    while (k < html.length && (html[k] === ' ' || html[k] === '\t')) k++;
    // Valor no textual: `null`, un numero. No es lo que se busca.
    if (html[k] !== '"') return null;
    k++;
    let v = '';
    while (k < html.length) {
      const c = html[k];
      if (c.charCodeAt(0) === BARRA_INVERTIDA) {
        v += c + (html[k + 1] || '');
        k += 2;
        continue;
      }
      if (c === '"') break;
      v += c;
      k++;
    }
    const limpio = desescapar(v);
    return limpio && limpio !== 'null' ? limpio : null;
  }
}

// RE/MAX guarda el teléfono como "503 79201457", "503 2223-0000" o a veces
// ya con el +. Para que el botón "Llamar" funcione hace falta E.164.
export function telefonoLlamable(crudo) {
  if (!crudo) return null;
  const digitos = String(crudo).replace(/\D+/g, '');
  if (digitos.length < 8) return null;
  // Un número salvadoreño suelto (8 dígitos) necesita el código de país; si
  // ya lo trae, no se duplica.
  const conPais = digitos.length === 8 ? '503' + digitos : digitos;
  return '+' + conPais;
}

// Devuelve { oficina, agente, telefono, telefono_crudo, correo } o null si
// la página no es un listado reconocible.
export function contactoDesdeHtml(html) {
  if (!html || typeof html !== 'string') return null;
  const agente = leerCampo(html, 'Member');
  const oficina = leerCampo(html, 'office');
  const crudo = leerCampo(html, 'mobile');
  // `remaxemail` es el correo corporativo del agente. `email` también
  // aparece en algunas plantillas, pero más abajo y a veces es el de un
  // formulario, así que es el respaldo y no la primera opción.
  const correo = leerCampo(html, 'remaxemail') || leerCampo(html, 'email');
  if (!agente && !oficina && !correo) return null;
  return {
    oficina,
    agente,
    telefono: telefonoLlamable(crudo),
    telefono_crudo: crudo,
    correo,
  };
}

const MAX_BYTES_CONTACTO = 5 * 1024 * 1024;

// El id de miembro de Walter en RE/MAX. Es el que ya llevan todos los links
// de share que guarda el panel (share.remax-ccamls.com/show/3093/...).
const MIEMBRO = '3093';

// Las ultimas 12 cifras del camino son la clave del listado, tanto en
// share.remax-ccamls.com/show/3093/002523093010 como en el portal publico
// www.remax-centralamerica.com/el-salvador/ahuachapan/land-for-s-003093518033.
export function claveListado(url) {
  try {
    const m = new URL(url).pathname.match(/([0-9]{12})$/);
    return m ? m[1] : null;
  } catch (_) {
    return null;
  }
}

// El dato del agente esta igual en las dos paginas, pero el portal publico
// responde 403 a los pedidos del servidor (solo contesta a un navegador de
// verdad) mientras que el host de share contesta siempre. Asi que para leer
// se usa SIEMPRE share, reconstruido desde la clave del listado. El link
// original no se toca: es el que Walter abre y el que se guarda en la ficha.
export function linkParaLeer(url) {
  const clave = claveListado(url);
  if (!clave) return url;
  return 'https://share.remax-ccamls.com/show/' + MIEMBRO + '/' + clave;
}

// Visita la pagina del listado y devuelve el contacto.
// Nunca tira. Devuelve una de tres cosas, y la diferencia importa:
//   { contacto }            -> salio bien
//   { error, reintentable } -> problema pasajero (403 por pedir muchas
//                              seguidas, timeout): hay que volver a probar
//   { error, vencido }      -> el listado ya no existe en RE/MAX (el link
//                              redirige a la portada del portal). No tiene
//                              sentido reintentar, y es un dato util: esa
//                              propiedad ya salio del MLS.
// La misma leccion de lib/rellenarFichas.js: un 403 marcado como fallo
// definitivo saca de la cola fichas que estaban perfectas.
export async function traerContacto(url, fetchImpl) {
  const traer = fetchImpl || fetch;
  const destino = linkParaLeer(url);
  if (!hostPermitido(destino)) {
    return { error: 'Ese link no es de un listado de RE/MAX.' };
  }
  let r;
  try {
    r = await traer(destino, {
      redirect: 'follow',
      headers: { 'User-Agent': USER_AGENT_CONTACTO, Accept: 'text/html,application/xhtml+xml' },
    });
  } catch (e) {
    return { error: 'No se pudo abrir el listado: ' + e.message, reintentable: true };
  }

  // Esto va ANTES de mirar el codigo: un listado dado de baja redirige a la
  // portada, y la portada contesta 403 al servidor. Si se mirara el codigo
  // primero, una propiedad que ya salio del MLS quedaria para siempre en la
  // cola de "reintentar".
  let caminoFinal = null;
  try {
    caminoFinal = new URL(r.url || destino).pathname;
  } catch (_) { /* sin URL final usable */ }
  if (caminoFinal === '/' || caminoFinal === '') {
    return { error: 'El listado ya no existe en RE/MAX: el link lleva a la portada.', vencido: true };
  }

  if (r.status === 403 || r.status === 429 || r.status >= 500) {
    return {
      error: 'RE/MAX respondio ' + r.status + ' (esta limitando los pedidos). Volve a intentar en un rato.',
      reintentable: true,
    };
  }
  if (!r.ok) return { error: 'El listado respondio ' + r.status + '.' };

  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > MAX_BYTES_CONTACTO) return { error: 'La pagina del listado es demasiado grande.' };

  const contacto = contactoDesdeHtml(buf.toString('utf8'));
  if (!contacto) return { error: 'La pagina abrio pero no trae los datos del agente.' };
  return { contacto };
}
