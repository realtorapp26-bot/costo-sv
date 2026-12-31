// Saldo real de la IA. Correr: node prueba-saldo-ia.mjs (no usa red)
import { readFileSync } from 'node:fs';
Object.assign(process.env, { ANTHROPIC_ADMIN_KEY: 'sk-ant-admin-SECRETA', SUPABASE_SERVICE_ROLE_KEY: 'svc-SECRETA' });
const { calcularSaldo } = await import('./lib/saldoIA.js');
const { default: api } = await import('./api/extraer-datos.js');
let mal = 0;
const ok = (n, c, v) => { console.log((c ? 'OK    ' : 'FALLA ') + n + (c ? '' : ' -> ' + JSON.stringify(v))); if (!c) mal++; };
const casi = (a, b) => Math.abs(a - b) < 1e-6;
const J = (b, s = 200) => new Response(JSON.stringify(b), { status: s });
const c = (d, centavos) => ({ starting_at: d + 'T00:00:00Z', results: centavos ? [{ amount: String(centavos), currency: 'USD' }] : [] });
const u = (h, out) => ({ starting_at: h, results: [{ model: 'claude-sonnet-5-5', output_tokens: out, uncached_input_tokens: 0, cache_read_input_tokens: 0, cache_creation: {}, server_tool_use: { web_search_requests: 0 } }] });

// Tramos leídos en la consola el 31-dic-2026, en centavos y en dos páginas.
let costos = { '': { data: [c('2026-07-25', 10), c('2026-09-07', 8), c('2026-10-01', 14)], has_more: true, next_page: 'p2' }, p2: { data: [c('2026-11-17', 9), c('2026-11-29', 13), c('2026-12-09', 274), c('2026-12-30', 124)], has_more: false } };
let usos = [u('2026-12-30T10:00:00Z', 1000), u('2026-12-31T02:00:00Z', 16000), u('2026-12-31T15:00:00Z', 40000)];
let recargas = []; let estado = 200; const pedidos = []; const registros = [];
globalThis.fetch = async (x, o = {}) => {
  const url = new URL(String(x)); pedidos.push({ url, o });
  if (url.pathname === '/auth/v1/user') return o.headers.Authorization === 'Bearer a.b.c' ? J({ id: 'w' }) : J({}, 403);
  if (url.pathname.endsWith('cost_report')) return estado === 200 ? J(costos[url.searchParams.get('page') || '']) : J({ error: { message: 'x' } }, estado);
  if (url.pathname.endsWith('usage_report/messages')) return J({ data: usos, has_more: false });
  if (url.pathname.endsWith('/ia_credito')) return J(recargas);
  throw new Error('red inesperada ' + url);
};
console.error = (...a) => registros.push(a.join(' '));
const ahora = Date.parse('2026-12-31T18:09:00Z');
const cl = { claveAdmin: 'k', claveSupabase: 's', ahora };
let s = await calcularSaldo(cl);
ok('centavos, dos páginas y el día en curso: $9.92', casi(s.saldo, 9.92) && casi(s.gastado, 5.08), s);
ok('hoy cuenta desde la medianoche de El Salvador', casi(s.gastado_hoy, 0.4), s);
ok('mes', casi(s.gastado_mes, 4.54), s);
ok('hora de la consulta', s.actualizado === '2026-12-31T18:09:00.000Z', s);
const q = pedidos.find((p) => p.url.pathname.endsWith('/ia_credito')).url.searchParams;
ok('solo recargas nuevas: no repite los $10 anotados a mano', q.get('created_at') === 'gte.2026-12-31T18:12:00Z' && q.get('tipo') === 'eq.recarga');
recargas = [{ monto: 20 }]; s = await calcularSaldo(cl);
ok('una recarga nueva suma', casi(s.saldo, 29.92), s); recargas = [];
usos.push(u('2027-01-01T02:00:00Z', 1000)); s = await calcularSaldo({ ...cl, ahora: Date.parse('2027-01-01T02:30:00Z') });
ok('después de las 6 p. m. sigue siendo hoy y este mes', casi(s.gastado_mes, 4.55) && casi(s.gastado_hoy, 0.41), s);
const falla = async (n, f) => { try { await f(); ok(n, false); } catch (e) { ok(n, !/SECRETA/.test(e.message)); } };
const buenos = costos;
costos = { '': { data: [], has_more: true, next_page: null } }; await falla('página faltante avisa', () => calcularSaldo(cl));
costos = { '': { data: [c('2026-12-01', 'abc')], has_more: false } }; await falla('monto raro avisa', () => calcularSaldo(cl)); costos = buenos;

const pedir = async (headers, query = { credito: '1' }) => { const r = { h: {} }; await api({ method: 'GET', headers, query }, { setHeader(k, v) { r.h[k] = v; }, status(n) { r.s = n; return this; }, json(b) { r.b = b; } }); return r; };
pedidos.length = 0; let r = await pedir({});
ok('sin sesión: 401 y no consulta el gasto', r.s === 401 && !pedidos.length, r);
r = await pedir({ authorization: 'Bearer x.y.z' });
ok('sesión inventada: 401 y no consulta el gasto', r.s === 401 && !pedidos.some((p) => p.url.host === 'api.anthropic.com'), r);
r = await pedir({ authorization: 'Bearer a.b.c' });
ok('con sesión responde, sin claves y sin guardar copia', r.s === 200 && !/SECRETA/.test(JSON.stringify(r)) && /no-store/.test(r.h['Cache-Control']), r);
ok('la clave va solo a Anthropic y nunca en la dirección', pedidos.every((p) => !String(p.url).includes('SECRETA') && (p.url.host === 'api.anthropic.com' || !JSON.stringify(p.o).includes('admin'))));
estado = 500; r = await pedir({ authorization: 'Bearer a.b.c' });
ok('si Claude falla, error y ningún saldo', r.s === 502 && !('saldo' in r.b) && !/SECRETA/.test(JSON.stringify(r) + registros.join()), r);
r = await pedir({}, {}); ok('otros GET siguen cerrados', r.s === 405, r);
ok('la clave no está en el panel', !/ANTHROPIC_ADMIN_KEY/.test(readFileSync('panel/src/lib/queries.ts', 'utf8') + readFileSync('panel/src/components/CreditoIaCard.tsx', 'utf8')));
console.log(mal ? `>>> ${mal} FALLAS` : '>>> TODO PASA');
process.exit(mal ? 1 : 0);
