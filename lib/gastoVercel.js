// ============================================================
//  Cuánto gasta la cuenta de Vercel en el ciclo actual, para el panel.
//
//  GASTO_VERCEL_TOKEN se usa solo acá y solo para LEER los cargos: no se
//  devuelve ni se escribe en registros. Vercel no ofrece tokens de solo
//  lectura, así que no usarlo para nada más.
//
//  El plan Pro cuesta $20 al mes e incluye $20 de crédito de uso. En cada cargo
//  EffectiveCost es lo que vale el uso y BilledCost lo que se cobra después de
//  aplicar el crédito: la diferencia es crédito gastado.
// ============================================================
const EQUIPO = 'team_wRvv4wEizHQIoBlFdyRv2PVV';
export const PLAN = 20;
export const CREDITO = 20;
const DIA = 86_400_000;

const sumar = (mapa, clave, n) => mapa.set(clave, (mapa.get(clave) || 0) + n);
const lista = (mapa, campo) => [...mapa]
  .map(([k, costo]) => ({ [campo]: k, costo }))
  .filter((x) => x.costo >= 0.005)
  .sort((a, b) => b.costo - a.costo);

export function resumirCargos(cargos, ahora = Date.now()) {
  const actual = cargos.filter((c) => Date.parse(c.BillingPeriodStart) <= ahora && ahora < Date.parse(c.BillingPeriodEnd));
  if (!actual.length) throw new Error('Vercel todavía no tiene cargos de este ciclo');
  const inicio = Date.parse(actual[0].BillingPeriodStart);
  const fin = Date.parse(actual[0].BillingPeriodEnd);
  let credito = 0; let extra = 0; let ultimo = 0;
  const proyectos = new Map(); const servicios = new Map(); const dias = new Map();
  for (const c of actual) {
    const vale = Number(c.EffectiveCost); const cobrado = Number(c.BilledCost);
    if (c.BillingCurrency !== 'USD' || !Number.isFinite(vale) || !Number.isFinite(cobrado)) throw new Error('Vercel mandó un cargo que no se entiende');
    ultimo = Math.max(ultimo, Date.parse(c.ChargePeriodEnd));
    if (c.ServiceName === 'Pro') continue; // la cuota del plan se muestra aparte
    credito += Math.max(0, vale - cobrado);
    extra += cobrado;
    sumar(proyectos, c.Tags?.ProjectName || 'Toda la cuenta', vale);
    sumar(servicios, c.ServiceName, vale);
    sumar(dias, String(c.ChargePeriodStart).slice(0, 10), vale);
  }
  if (extra < 0.005) extra = 0; // Vercel deja restos de millonésimas de centavo
  const transcurridos = Math.max(1, (ultimo - inicio) / DIA);
  const uso = credito + extra;
  const proyectado = uso / transcurridos * ((fin - inicio) / DIA);
  return {
    plan: PLAN,
    credito_total: CREDITO,
    credito_usado: credito,
    extra,
    factura: PLAN + extra,
    // Con menos de 3 días cualquier proyección es ruido.
    uso_proyectado: transcurridos >= 3 ? proyectado : null,
    factura_proyectada: transcurridos >= 3 ? PLAN + Math.max(extra, proyectado - CREDITO, 0) : null,
    inicio: new Date(inicio).toISOString(),
    fin: new Date(fin).toISOString(),
    datos_hasta: new Date(ultimo).toISOString(),
    proyectos: lista(proyectos, 'nombre'),
    servicios: lista(servicios, 'nombre'),
    dias: [...dias].sort().map(([dia, costo]) => ({ dia, costo })),
    actualizado: new Date(ahora).toISOString(),
  };
}

export async function leerGasto(token, ahora = Date.now()) {
  const u = new URL('https://api.vercel.com/v1/billing/charges');
  u.searchParams.set('teamId', EQUIPO);
  u.searchParams.set('from', new Date(ahora - 32 * DIA).toISOString());
  u.searchParams.set('to', new Date(ahora + DIA).toISOString());
  let texto;
  try {
    const r = await fetch(u, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) });
    if (r.status === 401 || r.status === 403) throw new Error('Vercel no aceptó la clave: puede estar vencida o ser de otra cuenta');
    if (!r.ok) throw new Error(`Vercel respondió ${r.status}`);
    texto = await r.text();
  } catch (e) {
    throw new Error(/^Vercel /.test(e.message) ? e.message : 'Vercel no respondió');
  }
  let cargos;
  try {
    cargos = texto.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
  } catch {
    throw new Error('Vercel mandó una respuesta incompleta');
  }
  return resumirCargos(cargos, ahora);
}

// Rama GET de api/extraer-datos.js. Quien llama ya revisó la sesión del panel.
export async function responderGastoVercel(res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const token = process.env.GASTO_VERCEL_TOKEN;
  if (!token) {
    res.status(500).json({ error: 'Falta guardar GASTO_VERCEL_TOKEN en Vercel' });
    return;
  }
  try {
    res.status(200).json(await leerGasto(token));
  } catch (e) {
    console.error('gasto de Vercel:', e.message);
    res.status(502).json({ error: e.message });
  }
}
