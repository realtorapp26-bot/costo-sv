// El contador de crédito: precios, columnas y que cada llamada a Claude se anote.
import { readFileSync, readdirSync } from 'node:fs';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'x';
const { costoUsd, anotarUso, anotarSiFaltaCredito, PRECIOS } = await import('./lib/usoIA.js');
let mal = 0;
const ok = (n, c) => { console.log((c ? 'OK    ' : 'FALLA ') + n); if (!c) mal++; };
const casi = (a, b) => Math.abs(a - b) < 1e-9;
ok('Sonnet: 1M entrada + 1M salida = $12', casi(costoUsd('claude-sonnet-5-5', { input_tokens: 1e6, output_tokens: 1e6 }), 12));
ok('caché: escribir 1.25x, leer $0.10', casi(costoUsd('claude-sonnet-5-5', { cache_creation_input_tokens: 1e6, cache_read_input_tokens: 1e6 }), 2.6));
ok('Haiku: $6', casi(costoUsd('claude-haiku-4-5-20251001', { input_tokens: 1e6, output_tokens: 1e6 }), 6));
ok('modelo desconocido se cuenta caro', costoUsd('otro', { output_tokens: 1e6 }) >= 20);
const pedidos = [];
let respuestas = [400, 201];
globalThis.fetch = async (u, o) => { pedidos.push(JSON.parse(o.body)); const status = respuestas.shift() ?? 201; return { ok: status < 300, status, text: async () => '' }; };
await anotarUso('resumen', 'claude-haiku-4-5-20251001', { input_tokens: 1000, output_tokens: 100 });
ok('sin la migración guarda igual, sin columnas nuevas', pedidos.length === 2 && !('para' in pedidos[1]) && pedidos[1].costo_estimado === 0.0015);
pedidos.length = 0;
await anotarSiFaltaCredito('Your credit balance is too low'); await anotarSiFaltaCredito('Your credit balance is too low'); await anotarSiFaltaCredito('overloaded');
ok('sin crédito se anota una sola vez', pedidos.length === 1 && pedidos[0].para === 'sin_credito');
// Todo archivo que llama a Claude tiene que anotar (fichaRemax devuelve el uso a quien lo llama).
for (const d of ['api', 'lib']) for (const f of readdirSync(d)) {
  const s = readFileSync(`${d}/${f}`, 'utf8');
  if (!s.includes('api.anthropic.com/v1/messages')) continue;
  ok(`${d}/${f} anota lo que gasta`, f === 'fichaRemax.js' ? /uso: data\.usage/.test(s) : /anotarUso\(/.test(s));
  for (const [, m] of s.matchAll(/'(claude-[a-z0-9.-]+)'/g)) ok(`  precio de ${m}`, m in PRECIOS);
}
console.log(mal ? `>>> ${mal} FALLAS` : '>>> TODO PASA');
process.exit(mal ? 1 : 0);
