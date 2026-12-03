// ============================================================
//  Costo SV — Freno de envíos para /api/lead
//
//  Por qué existe: /api/lead es pública por diseño (los formularios del
//  sitio, el aviso del clic de WhatsApp, la firma de contratos y de KYC no
//  tienen login). Sin ningún freno, un script podía mandarle miles de
//  leads inventados: se llenaba la tabla de basura y, peor, el teléfono de
//  Walter recibía un aviso de Telegram por cada uno.
//
//  CÓMO FUNCIONA Y QUÉ NO CUBRE — importante para quien lea esto después:
//  el conteo vive en la memoria de la instancia de Vercel, así que frena
//  una ráfaga desde una misma IP (el caso real: un script en una máquina,
//  que cae siempre en la instancia que está caliente) pero NO es un freno
//  exacto si Vercel levanta varias instancias a la vez ni sobrevive a que
//  la instancia se apague. Es un amortiguador, no una garantía. El techo
//  duro de verdad sería una tabla en Supabase con la marca de tiempo por
//  IP; no se hizo así para no sumarle una escritura a cada lead legítimo.
//  Si alguna vez hay un ataque sostenido, ese es el siguiente paso.
//
//  Los límites están puestos MUY por encima del uso real (Walter recibe
//  unos pocos leads por día) justamente para que nadie legítimo los toque.
// ============================================================

const VENTANA_MS = 10 * 60 * 1000;

// clave -> array de marcas de tiempo (ms) dentro de la ventana
const golpes = new Map();

// Sin esto el Map crece para siempre con IPs que ya no vuelven.
function limpiar(ahora) {
  for (const [k, marcas] of golpes) {
    const vivas = marcas.filter((t) => ahora - t < VENTANA_MS);
    if (vivas.length) golpes.set(k, vivas);
    else golpes.delete(k);
  }
}

export function ipDe(req) {
  const h = req.headers || {};
  const xff = h['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  if (Array.isArray(xff) && xff.length) return String(xff[0]).split(',')[0].trim();
  return h['x-real-ip'] || h['x-vercel-forwarded-for'] || 'desconocida';
}

// Devuelve true si el pedido pasa; false si hay que rechazarlo.
export function permitir(clave, max) {
  const ahora = Date.now();
  if (golpes.size > 500) limpiar(ahora);

  const marcas = (golpes.get(clave) || []).filter((t) => ahora - t < VENTANA_MS);
  if (marcas.length >= max) {
    golpes.set(clave, marcas);
    return false;
  }
  marcas.push(ahora);
  golpes.set(clave, marcas);
  return true;
}

export const LIMITES = {
  POR_IP: 15,   // envíos de una misma IP en 10 minutos
  GLOBAL: 60,   // envíos de cualquier origen en 10 minutos, por instancia
};

// Para usar al principio de un POST:
//   if (!frenar(req, res)) return;
export function frenar(req, res) {
  const ip = ipDe(req);
  if (!permitir('global', LIMITES.GLOBAL) || !permitir('ip:' + ip, LIMITES.POR_IP)) {
    console.warn('limitarEnvios: rechazado', ip);
    res.status(429).json({
      error: 'Recibimos muchos envíos seguidos. Esperá unos minutos y volvé a intentar.',
    });
    return false;
  }
  return true;
}
