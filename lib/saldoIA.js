// ============================================================
//  Saldo real del crédito de la IA: recargas menos lo que cobró Claude.
//
//  Anthropic no da el saldo por la API, pero sí el gasto. ANTHROPIC_ADMIN_KEY
//  se lee solo acá, en el servidor: no se devuelve ni se escribe en registros.
//
//  - cost_report: lo cobrado por día UTC, en CENTAVOS (texto decimal). No trae
//    el día en curso y el último día cerrado puede venir incompleto.
//  - usage_report/messages: tokens por hora, con minutos de atraso. Con los
//    PRECIOS de usoIA.js cubre esos dos días.
//  Verificado el 2026-12-31 con la clave real: $15.00 - $5.10 = $9.90, igual que
//  la consola. Sin el día en curso habría dado $10.48. La hora en curso entra al cerrar.
// ============================================================
import { PRECIOS, costoUsd } from './usoIA.js';

const API = 'https://api.anthropic.com/v1/organizations/';
const SUPA_URL = 'https://iseoyfiteeobzvtfjhoe.supabase.co';
const INICIO = '2026-07-24';

// Recargas hechas antes de este contador: $5 (25 jul 2026) y $10 (31 dic 2026).
// Lo anotado a mano hasta RECARGAS_DESDE ya está en esta suma, así que esas
// filas de `ia_credito` no se cuentan. Las posteriores se suman solas.
export const RECARGAS_FIJAS = 15;
export const RECARGAS_DESDE = '2026-12-31T18:12:00Z';

const DIA = 86_400_000;
const dia = (ms) => new Date(ms).toISOString().slice(0, 10);

async function pedir(url, headers, que) {
  let r;
  try {
    r = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new Error(`${que} no respondió`);
  }
  // Solo el código de estado: el cuerpo del error no se copia a ningún lado.
  if (!r.ok) throw new Error(`${que} respondió ${r.status}`);
  return r.json();
}

async function reporte(ruta, parametros, clave) {
  const filas = [];
  const vistas = new Set();
  let pagina = null;
  do {
    const u = new URL(API + ruta);
    for (const [k, v] of parametros) u.searchParams.append(k, v);
    if (pagina) u.searchParams.set('page', pagina);
    const j = await pedir(u, { 'x-api-key': clave, 'anthropic-version': '2023-06-01' }, 'El reporte de gasto de Claude');
    if (!Array.isArray(j.data)) throw new Error('El reporte de gasto de Claude vino vacío');
    filas.push(...j.data);
    if (!j.has_more) return filas;
    pagina = j.next_page;
    // Una suma a medias daría un saldo falso: mejor avisar.
    if (!pagina || vistas.has(pagina)) throw new Error('El reporte de gasto de Claude vino incompleto');
    vistas.add(pagina);
  } while (true);
}

function costoDeUso(r) {
  const c = r.cache_creation || {};
  const [entrada] = PRECIOS[r.model] || [4];
  return costoUsd(r.model, {
    input_tokens: r.uncached_input_tokens,
    cache_creation_input_tokens: c.ephemeral_5m_input_tokens,
    cache_read_input_tokens: r.cache_read_input_tokens,
    output_tokens: r.output_tokens,
  })
    + (c.ephemeral_1h_input_tokens || 0) * entrada * 2 / 1_000_000
    + (r.server_tool_use?.web_search_requests || 0) * 0.01;
}

export async function calcularSaldo({ claveAdmin, claveSupabase, ahora = Date.now() }) {
  const ayer = dia(ahora - DIA);
  const hoy = dia(ahora);
  const [costos, usos, recargas] = await Promise.all([
    reporte('cost_report', [['starting_at', `${INICIO}T00:00:00Z`], ['limit', '31']], claveAdmin),
    reporte('usage_report/messages', [['starting_at', `${ayer}T00:00:00Z`], ['bucket_width', '1h'], ['limit', '168'], ['group_by[]', 'model']], claveAdmin),
    pedir(
      `${SUPA_URL}/rest/v1/ia_credito?select=monto&tipo=eq.recarga&created_at=gte.${encodeURIComponent(RECARGAS_DESDE)}`,
      { apikey: claveSupabase, Authorization: `Bearer ${claveSupabase}` },
      'La lista de recargas',
    ),
  ]);

  const cobrado = {};
  for (const d of costos) {
    for (const r of d.results) {
      const centavos = Number(r.amount);
      if (r.currency !== 'USD' || !Number.isFinite(centavos)) throw new Error('El reporte de gasto de Claude trae un monto que no se entiende');
      const k = d.starting_at.slice(0, 10);
      cobrado[k] = (cobrado[k] || 0) + centavos / 100;
    }
  }

  // El día de El Salvador (UTC-6) empieza a las 6:00 UTC.
  const diaSv = dia(ahora - 6 * 3_600_000);
  const inicioSv = Date.parse(`${diaSv}T06:00:00Z`);
  const usado = {};
  let gastadoHoy = 0;
  for (const h of usos) {
    const costo = h.results.reduce((s, r) => s + costoDeUso(r), 0);
    const k = h.starting_at.slice(0, 10);
    usado[k] = (usado[k] || 0) + costo;
    if (Date.parse(h.starting_at) >= inicioSv) gastadoHoy += costo;
  }
  for (const k of [ayer, hoy]) cobrado[k] = Math.max(cobrado[k] || 0, usado[k] || 0);

  const sumar = (desde) => Object.entries(cobrado).reduce((s, [k, v]) => (k >= desde ? s + v : s), 0);
  const cargado = RECARGAS_FIJAS + recargas.reduce((s, r) => s + Number(r.monto), 0);
  const gastado = sumar(INICIO);
  return {
    saldo: cargado - gastado,
    cargado,
    gastado,
    gastado_hoy: gastadoHoy,
    gastado_mes: sumar(`${diaSv.slice(0, 7)}-01`),
    actualizado: new Date(ahora).toISOString(),
  };
}

// Rama GET de api/extraer-datos.js. Quien llama ya revisó la sesión del panel.
export async function responderSaldo(res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const claveAdmin = process.env.ANTHROPIC_ADMIN_KEY;
  const claveSupabase = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!claveAdmin || !claveSupabase) {
    res.status(500).json({ error: 'Falta configurar la clave del gasto en Vercel' });
    return;
  }
  try {
    res.status(200).json(await calcularSaldo({ claveAdmin, claveSupabase }));
  } catch (e) {
    console.error('saldo de IA:', e.message);
    res.status(502).json({ error: e.message });
  }
}
