// Gasto de Vercel. Correr: node prueba-gasto-vercel.mjs (no usa red)
import { resumirCargos } from './lib/gastoVercel.js';
process.env.GASTO_VERCEL_TOKEN = 'vcp_SECRETO';
const { default: api } = await import('./api/extraer-datos.js');
let mal = 0;
const ok = (n, c, v) => { console.log((c ? 'OK    ' : 'FALLA ') + n + (c ? '' : ' -> ' + JSON.stringify(v))); if (!c) mal++; };
const casi = (a, b) => Math.abs(a - b) < 1e-6;
const ahora = Date.parse('2026-12-31T18:40:00Z');
const c = (dia, ServiceName, vale, cobrado = 0, ProjectName) => ({
  BillingCurrency: 'USD', BilledCost: cobrado, EffectiveCost: vale, ServiceName, Tags: ProjectName ? { ProjectName } : {},
  BillingPeriodStart: '2026-12-21T08:00:00.000Z', BillingPeriodEnd: '2027-01-21T08:00:00.000Z',
  ChargePeriodStart: `2026-12-${dia}T08:00:00.000Z`, ChargePeriodEnd: `2026-12-${dia + 1}T08:00:00.000Z`,
});
// Totales reales del 21 al 30 de diciembre de 2026.
const cargos = [
  ...Array.from({ length: 10 }, (_, i) => c(21 + i, 'Pro', 20 / 31, 20 / 31)),
  c(21, 'Build CPU Minutes', 1.2, 0, 'costo-sv'), c(30, 'Build CPU Minutes', 0.844, 0, 'bodega-prep'),
  c(25, 'Image Optimization Transformation', 0.6662, 1e-10, 'costo-sv'),
];
let r = resumirCargos(cargos, ahora);
ok('crédito usado sin contar la cuota', casi(r.credito_usado, 2.7102), r);
ok('sin extra: la factura es el plan', r.extra === 0 && r.factura === 20 && r.factura_proyectada === 20, r);
ok('proyección a 31 días', casi(r.uso_proyectado, 2.7102 * 3.1), r);
ok('por proyecto, de mayor a menor', r.proyectos[0].nombre === 'costo-sv' && casi(r.proyectos[0].costo, 1.8662), r.proyectos);
r = resumirCargos([...cargos, c(30, 'Fast Data Transfer', 25, 7.7102, 'costo-sv')], ahora);
ok('pasado el crédito, lo extra se suma a la factura', casi(r.credito_usado, 20) && casi(r.factura, 27.7102) && r.factura_proyectada > 27.8, r);
const viejo = { ...c(21, 'Build CPU Minutes', 9, 9), BillingPeriodStart: '2026-11-21T08:00:00Z', BillingPeriodEnd: '2026-12-21T08:00:00Z' };
ok('no mezcla el ciclo anterior', casi(resumirCargos([viejo, ...cargos], ahora).credito_usado, 2.7102));

let estado = 200; let cuerpo = cargos; const pedidos = []; const registros = [];
console.error = (...a) => registros.push(a.join(' '));
globalThis.fetch = async (x, o) => {
  const u = String(x); pedidos.push({ u, o });
  if (u.includes('/auth/v1/user')) return o.headers.Authorization === 'Bearer a.b.c' ? new Response('{"id":"w"}') : new Response('{}', { status: 403 });
  return new Response(typeof cuerpo === 'string' ? cuerpo : cuerpo.map((l) => JSON.stringify(l)).join('\n'), { status: estado });
};
const pedir = async (headers) => { const q = { h: {} }; await api({ method: 'GET', headers, query: { vercel: '1' } }, { setHeader(k, v) { q.h[k] = v; }, status(n) { q.s = n; return this; }, json(b) { q.b = b; } }); return q; };
let q = await pedir({});
ok('sin sesión: 401 y no consulta a Vercel', q.s === 401 && !pedidos.length, q);
const s = { authorization: 'Bearer a.b.c' };
const real = Date.now; Date.now = () => ahora;
q = await pedir(s);
ok('con sesión responde sin mostrar la clave', q.s === 200 && casi(q.b.credito_usado, 2.7102) && !/SECRETO/.test(JSON.stringify(q)), q);
ok('solo lee: un GET, y la clave no va en la dirección', pedidos.filter((p) => p.u.includes('api.vercel.com')).every((p) => !p.o.method && !p.u.includes('SECRETO')));
estado = 403; q = await pedir(s); ok('clave vencida: lo dice', q.s === 502 && /clave/.test(q.b.error), q);
estado = 200; cuerpo = '{"a":'; q = await pedir(s); ok('respuesta cortada: avisa', q.s === 502 && !('factura' in q.b), q);
ok('nada secreto en los registros', !/SECRETO/.test(registros.join()));
Date.now = real;
console.log(mal ? `>>> ${mal} FALLAS` : '>>> TODO PASA');
process.exit(mal ? 1 : 0);
