// ============================================================
//  Cuánto gasta la IA de la web, en dólares (tabla `uso_ia`).
//
//  Anthropic no da el saldo por la API, así que la cuenta se lleva acá: cada
//  respuesta de Claude trae cuántos tokens usó y con el precio del modelo sale
//  el costo. El panel lo resta de las recargas que anota Walter (`ia_saldo()`).
//  Si se cambia de modelo hay que agregar su precio en PRECIOS.
// ============================================================
const SUPA_URL = 'https://iseoyfiteeobzvtfjhoe.supabase.co';

// Dólares por millón de tokens: entrada, salida y lectura de caché.
// Escribir en caché cuesta 1.25 veces la entrada. Verificado el 2026-12-31 en
// platform.claude.com/docs/en/about-claude/pricing
export const PRECIOS = {
  'claude-sonnet-5-5': [2, 10, 0.1],
  'claude-haiku-4-5-20251001': [1, 5, 0.1],
};
// Un modelo sin precio se cuenta caro a propósito: mejor recargar de más que
// quedarse sin crédito sin aviso.
const POR_LAS_DUDAS = [4, 20, 0.4];

export function costoUsd(modelo, uso) {
  if (!uso) return 0;
  const [entrada, salida, cache] = PRECIOS[modelo] || POR_LAS_DUDAS;
  return ((uso.input_tokens || 0) * entrada
    + (uso.cache_creation_input_tokens || 0) * entrada * 1.25
    + (uso.cache_read_input_tokens || 0) * cache
    + (uso.output_tokens || 0) * salida) / 1_000_000;
}

async function guardar(fila) {
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!clave) return;
  const mandar = (cuerpo) => fetch(`${SUPA_URL}/rest/v1/uso_ia`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: clave, Authorization: `Bearer ${clave}`, Prefer: 'return=minimal' },
    body: JSON.stringify(cuerpo),
  });
  try {
    let r = await mandar(fila);
    // `para` y `modelo` los agrega 20261231000000_credito_ia.sql. Mientras no
    // esté aplicada, se guarda el gasto sin esas columnas.
    if (r.status === 400) {
      const { para, modelo, ...basico } = fila;
      if (para !== 'sin_credito') r = await mandar(basico);
    }
    if (!r.ok) console.error('uso de IA:', r.status, await r.text());
  } catch (e) {
    console.error('uso de IA:', e.message);
  }
}

// `para`: descripciones | importar | traducciones | resumen. Nunca tira.
export async function anotarUso(para, modelo, uso) {
  if (!uso) return;
  await guardar({
    para, modelo,
    input_tokens: (uso.input_tokens || 0) + (uso.cache_creation_input_tokens || 0) + (uso.cache_read_input_tokens || 0),
    output_tokens: uso.output_tokens || 0,
    costo_estimado: Number(costoUsd(modelo, uso).toFixed(6)),
  });
}

// Claude contestó que no hay crédito: queda anotado (una vez cada 30 minutos
// por servidor) para que el panel lo diga aunque la cuenta dé otra cosa.
let ultimoAviso = 0;
export async function anotarSiFaltaCredito(detalle) {
  if (!/credit balance/i.test(String(detalle || '')) || Date.now() - ultimoAviso < 30 * 60_000) return;
  ultimoAviso = Date.now();
  await guardar({ para: 'sin_credito', modelo: null, input_tokens: 0, output_tokens: 0, costo_estimado: 0 });
}
