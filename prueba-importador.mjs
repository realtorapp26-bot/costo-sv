// Pruebas de medidas y de las acciones del importador. Correr: node prueba-importador.mjs (sin red)
import { areaConUnidad } from './lib/areaRemax.js';
import { fotosDePagina } from './lib/fotosRemax.js';
let fallos = 0;
const ver = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fallos++; console.log(ok ? 'OK   ' : 'FALLA', n, ok ? '' : JSON.stringify(a)); };
ver('coma de miles', areaConUnidad('1,098.25', 'Mt<sup>2</sup>'), '1,098.25 m²');
ver('varas', areaConUnidad('148,000.00', 'Vr<sup>2</sup>'), '148,000 v²');
ver('Sq. Vr.', areaConUnidad('817.20', 'Sq. Vr.'), '817.2 v²');
ver('cero', areaConUnidad('0.00', 'Mt2'), null);
const R = 'https://images.remax-ccamls.com/002522696027/original/';
ver('fotos con marca de agua', fotosDePagina(`<img src="${R}IMG_1-logo_0782fbbfadfc4381ad998678e37f45cc336483d8.png"><img src="https://x.com/logo-remax.png"><a href="${R}Foto 2.jpg">`).length, 2);
ver('foto repetida', fotosDePagina(`<img src="${R}IMG_8867-logo_b81b911c835946c0ae176df12021853cfc97d952.jpg"><img src="${R}IMG_8867-logo_d7e500a4207b4cdfaa0d1bae2021853cfc97d952.jpg">`).length, 1);
ver('vacio', areaConUnidad(null, null), null);

const info = { listingtitle_es: 'CASA EN VENTA EN PRUEBA', publicremarks_es: 'Casa amplia.', lotsizearea: '1,098.25', lotsizeUnit_es: 'Mt2', propertytype_es: 'Casa/Villa', Contracttype_es: 'Venta' };
const pagina = `<img src="https://images.remax-ccamls.com/1/original/a.jpg"><script>var information = ${JSON.stringify(info)}; var x={"Member":"Ana Prueba","office":"RE/MAX X","mobile":"503 70000000","remaxemail":"a@b.c"}</script>`;
process.env.ANTHROPIC_API_KEY = 'x';
let ia = 0;
const J = (b, s = 200) => new Response(typeof b === 'string' ? b : JSON.stringify(b), { status: s });
globalThis.fetch = async (u, o = {}) => {
  u = String(u);
  if (u.includes('/auth/v1/')) return J({ id: 'u1', email: 'x' });
  if (u.includes('anthropic')) { ia++; const t = JSON.parse(o.body).system; return J({ content: [{ type: 'text', text: typeof t === 'string' ? 'Casa de prueba en Santa Tecla, La Libertad' : 'Texto.' }], usage: { input_tokens: 1, output_tokens: 1 } }); }
  if (u.includes('/show/')) return J(u.includes('caida') ? 'bloqueado' : pagina, u.includes('caida') ? 403 : 200);
  if (u.includes('/s/')) return J('<div class="col-lg-4 col-md-6 col-sm-12"><a href="/show/3093/001"></a><h6 class="text-capitalize"> <a href="#">House</a></h6><h6 class="price">$100,000.00</h6></div>');
  return J([]);
};
const { default: api } = await import('./api/traer-seleccion.js');
const pedir = async (body) => { let r = {}; await api({ method: 'POST', headers: { authorization: 'Bearer a.b.c' }, body }, { setHeader() {}, status(s) { r.s = s; return this; }, json(x) { r.b = x; } }); return r; };
const l = await pedir({ accion: 'lista', url: 'https://share.remax-ccamls.com/s/abc' });
ver('lista', [l.s, l.b.propiedades?.length, ia], [200, 1, 0]);
const d = await pedir({ accion: 'detalle', propiedad: l.b.propiedades?.[0] });
ver('detalle', [d.s, d.b.propiedad?.titulo, d.b.propiedad?.tamano_lote, d.b.propiedad?.contacto?.agente, d.b.propiedad?.fotos?.length, d.b.propiedad?.copy_venta], [200, 'Casa de prueba en Santa Tecla, La Libertad', '1,098.25 m²', 'Ana Prueba', 1, 'Texto.']);
ver('detalle de otro sitio', (await pedir({ accion: 'detalle', propiedad: { link_referencia: 'https://evil.com/show/1' } })).s, 400);
ver('ficha caida no se publica', (await pedir({ accion: 'detalle', propiedad: { link_referencia: 'https://share.remax-ccamls.com/show/caida' } })).s, 502);
info.Contracttype = 'For Rent'; info.ListPriceNumber = 3000; info.propertytype_es = 'Oficina'; info.bedroomstotal = 4;
const pag2 = pagina.replace(/var information = .*?; var x/, () => `var information = ${JSON.stringify(info)}; var x`);
const red = globalThis.fetch; globalThis.fetch = async (u, o) => (String(u).includes('/show/') ? J(pag2) : red(u, o));
const alq = await pedir({ accion: 'detalle', propiedad: { ...l.b.propiedades[0], habitaciones: '4' } });
ver('alquiler de oficina', [alq.b.propiedad?.tipo_contrato, alq.b.propiedad?.habitaciones], ['alquiler', null]);
globalThis.fetch = async (u, o) => (String(u).includes('anthropic') ? J('{"error":{"message":"Your credit balance is too low"}}', 400) : red(u, o));
const sinCredito = await pedir({ accion: 'detalle', propiedad: l.b.propiedades[0] });
ver('sin credito no se publica', [sinCredito.s, /crédito/.test(sinCredito.b.propiedad?.falloTexto), sinCredito.b.propiedad?.copy_venta], [200, true, null]);
console.log(fallos ? `\n${fallos} FALLAS` : '\nTodo OK'); process.exit(fallos ? 1 : 0);
