// Pruebas de la traducción. Correr: node prueba-traducir.mjs (no usa red)
import { readFileSync } from 'node:fs';
process.env.TRADUCIR_ESPERA_MS = '1';
const { normalizar, plantilla, textosDeHtml, numerosIntactos, paginaValida, leerRespuesta } = await import('./lib/traducir.js');
let fallos = 0;
const ver = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fallos++; console.log(ok ? 'OK   ' : 'FALLA', n, ok ? '' : JSON.stringify(a)); };
const nav = readFileSync(new URL('./idioma.js', import.meta.url), 'utf8');
const sacar = (n) => new Function(nav.match(new RegExp(`function ${n}\\([\\s\\S]*?\\n  }|function ${n}\\(.*}`))[0] + `; return ${n};`)();
const nNav = new Function(nav.match(/function normalizar\(.*\}/)[0] + '; return normalizar;')();
const pNav = sacar('plantilla');
for (const t of ['  Hola \n mundo ', '3 Hab', 'Hasta $200,000', '2 y 1 medio', 'Terreno de 1,098.25 m²', 'x'.repeat(61) + ' 3']) {
  ver('navegador = servidor: ' + t.trim().slice(0, 20), [nNav(t), pNav(nNav(t))], [normalizar(t), plantilla(normalizar(t))]);
}
ver('saca textos', textosDeHtml('<title>Casas</title><style>a{}</style><script>var x="No"</script><p>Hola&nbsp;<b>Walter</b> &aacute;rea</p><input placeholder="Tu nombre"><span translate="no">RUC</span><i>123</i>'),
  ['Tu nombre', 'Casas', 'Hola', 'Walter', 'área']);
ver('descripcion por renglones', textosDeHtml('<p>Casa linda.\n\nDATOS CLAVE\n• Dos niveles\n• Con jardín</p><p>texto\n   cortado</p>'), ['Casa linda.', 'DATOS CLAVE', '• Dos niveles', '• Con jardín', 'texto cortado']);
ver('misma regla en el navegador', nav.match(/function tieneRenglones[\s\S]*?return (.*?);/)[1], readFileSync(new URL('./lib/traducir.js', import.meta.url), 'utf8').match(/function tieneRenglones[\s\S]*?return (.*?);/)[1]);
ver('comilla suelta en la respuesta', leerRespuesta('{\n"1": "Spune „da" acum",\n"2": "bine"\n}'), { 1: 'Spune „da" acum', 2: 'bine' });
ver('numeros iguales', numerosIntactos('Precio: US$220,000.', 'Prix : US$220,000.'), true);
ver('numero cambiado', numerosIntactos('Precio: US$220,000.', 'Prix : 220 000 $US.'), false);
ver('paginas', ['/', '/comprar.html', '/propiedad/casa-1', '/panel.html', '/propiedad/../x', 'https://x.com', '/propiedad/A?b'].map(paginaValida), [true, true, true, false, false, false, false]);

// La función completa, con red simulada
Object.assign(process.env, { ANTHROPIC_API_KEY: 'x', SUPABASE_SERVICE_ROLE_KEY: 'x' });
let rechazos = 2;
const guardado = {}; let ia = 0; let bucket = false;
const J = (b, s = 200) => new Response(typeof b === 'string' ? b : JSON.stringify(b), { status: s });
globalThis.fetch = async (u, o = {}) => {
  u = String(u);
  if (u.includes('anthropic')) { if (rechazos-- > 0) return J('ocupado', 429); ia++; const e = JSON.parse(JSON.parse(o.body).messages[0].content); return J({ content: [{ type: 'text', text: '```json\n' + JSON.stringify(Object.fromEntries(Object.entries(e).map(([k, v]) => [k, 'FR ' + v]))) + '\n```' }], usage: { input_tokens: 5, output_tokens: 5 } }); }
  if (u.endsWith('/storage/v1/bucket')) { bucket = true; return J({}); }
  if (u.includes('/storage/')) { const k = u.split('traducciones/')[1]; if (o.method === 'POST') { if (!bucket) return J('no', 404); guardado[k] = JSON.parse(o.body); return J({}); } return guardado[k] ? J(guardado[k]) : J('no', 404); }
  if (u.includes('guerrero-properties.com')) return u.includes('no-existe') ? J('x', 404) : J('<p>Hola vecino</p><p>Precio: $100,000</p>');
  return J([]);
};
const { default: api } = await import('./api/traducir.js');
const pedir = async (query) => { const r = { h: {} }; await api({ method: 'GET', query }, { setHeader(k, v) { r.h[k] = v; }, status(s) { r.s = s; return this; }, json(b) { r.b = b; } }); return r; };
const a = await pedir({ l: 'fr', p: '/comprar.html' });
ver('traduce', [a.s, a.b.textos['Hola vecino'], a.b.textos['Precio: $#'], a.b.completa], [200, 'FR Hola vecino', 'FR Precio: $#', true]);
const antes = ia; await pedir({ l: 'fr', p: '/comprar.html' });
ver('la segunda vez no gasta IA', ia, antes);
await pedir({ l: 'fr', p: '/vender.html' });
ver('otra pagina con los mismos textos de interfaz: un solo grupo', ia, antes + 1);
ver('rechaza', [(await pedir({ l: 'de', p: '/' })).s, (await pedir({ l: 'fr', p: '/', x: '1' })).s, (await pedir({ l: 'fr', p: '/panel.html' })).s, (await pedir({ l: 'fr', p: '/propiedad/no-existe' })).s], [400, 400, 400, 404]);
const { porRegla, numerosIntactos: num } = await import('./lib/traducir.js');
ver('frases con forma fija', [porRegla('Casa en Colonia Escalón, San Salvador — foto #', 'fr'), porRegla('3 hab. · 2 baños', 'ro'), porRegla('San Blas, La Libertad', 'en'), porRegla('Seguridad, piscina y vista, La Libertad', 'en')],
  ['Maison à Colonia Escalón, San Salvador — photo #', '3 dorm. · 2 băi', 'San Blas, La Libertad', null]);
const { A_MANO } = await import('./lib/traduccionesAMano.js');
ver('las escritas a mano no cambian números', Object.values(A_MANO).flatMap((m) => Object.entries(m).filter(([k, v]) => !num(k, v)).map(([k]) => k)), []);
console.log(fallos ? `\n${fallos} FALLAS` : '\nTodo OK'); process.exit(fallos ? 1 : 0);
