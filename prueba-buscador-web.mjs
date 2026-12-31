// Pruebas del buscador público (buscador.js). Correr: node prueba-buscador-web.mjs
import './buscador.js';
const B = globalThis.BuscadorGP;
const P = (titulo, ubicacion, precio, tipo, extra = {}) => ({ slug: titulo, titulo, ubicacion, precio, tipo_contrato: 'venta', tipo_propiedad_detalle: tipo, fotos: [], ...extra });
const ix = [
  P('Casa en Venta Colonia Escalon', 'San Salvador, San Salvador', '$395,000', 'Casa/Villa', { habitaciones: 3 }),
  P('Terreno en Venta en Juayúa', 'Juayua, Sonsonate', '$230,000', 'Lote/Terreno'),
  P('Cabaña Amueblada en Alquiler, los Naranjos', 'Los Naranjos, Sonsonate', '$1,500', 'Casa/Villa', { habitaciones: 2 }),
  P('Rancho de playa en venta en Costa del Sol', 'Costa del Sol, La Paz', '$950,000.00', 'Rancho de playa', { habitaciones: 6 }),
  P('Terreno en Miramundo, la Palma', 'La Palma, Ahuachapán', '$250,000', 'Lote/Terreno'),
  P('Casa de playa con piscina y 4 habitaciones en La Zunganera, San Luis Talpa', 'San Luis Talpa, La Paz', '$270,000', 'Casa/Villa', { habitaciones: 4 }),
].map(B.indexar);
const n = (q) => B.filtrar(ix, B.entender(q)).map((x) => x.p.titulo.slice(0, 12)).join('|');
let mal = 0;
const ok = (q, espera) => { const r = n(q); if (r !== espera) { mal++; console.error(`❌ "${q}": ${r || '(nada)'} — se esperaba ${espera || '(nada)'}`); } };
ok('casa en escalon menos de 400 mil', 'Casa en Vent');
ok('casa en escalon menos de 300k', '');
ok('terrnos en juayua', 'Terreno en V');
ok('alquiler', 'Cabaña Amueb');       // la ficha dice "venta": manda el título
ok('casas hasta $100,000', '');        // un alquiler de $1,500 no es una casa de menos de 100 mil
ok('casa de playa', 'Rancho de pl|Casa de play');
ok('chalatenango', 'Terreno en M');
ok('ahuachapan', '');                  // Miramundo está en Chalatenango
ok('3 habitaciones escalón', 'Casa en Vent');
for (const q of ['la Zunganera', 'la sunganera', 'zunganeera', 'zungan', 'sungane', 'casa en la zunganera']) ok(q, 'Casa de play');
ok('rancho en kosta del zol', 'Rancho de pl');
ok('golden leik', '');
ok('terreno varato en guayua', 'Terreno en V');
ok('terreno en guayua', 'Terreno en V');
ok('cabania en los narangos', 'Cabaña Amueb');
ok('necesito una casa bonita en escalon', 'Casa en Vent');
for (const [q, c] of [['la sunganera', 'la Zunganera'], ['terreno en guayua', 'terreno en Juayúa'], ['casa en escalon', ''], ['quiero comprar una casa de playa', '']]) if (B.correccion(q) !== c) { mal++; console.error(`❌ corrección "${q}": ${B.correccion(q)}`); }
ok('lujo', 'Rancho de pl');            // Colección Élite: en venta desde $950,000
ok('casa de playa de lujo', 'Rancho de pl');
ok('casa de lujo en escalon', '');
ok('teren sub 300 mii', 'Terreno en V|Terreno en M'); // rumano
ok('casă de vânzare până la 400 mii', 'Casa en Vent|Casa de play');
const orden = B.ordenar([P('Casa en San Miguel', 'San Miguel, San Miguel', '$250,000', 'Casa/Villa'), P('Casa en Santa Tecla', 'Santa Tecla, La Libertad', '$260,000', 'Casa/Villa'), P('Residencia en Escalón', 'San Salvador, San Salvador', '$600,000', 'Casa/Villa'), P('Casa de playa en Amatecampo', 'San Luis Talpa, La Paz', '$370,000', 'Casa/Villa'), P('Hotel en Las Pilas', 'Chalatenango', '$6,000,000', 'Negocio')].map(B.indexar)).map((x) => x.p.titulo.split(' ').slice(-1)[0]).join();
if (orden !== 'Amatecampo,Escalón,Pilas,Tecla,Miguel') { mal++; console.error('❌ orden por interés: ' + orden); }
const f = { op: 'venta', tipo: 'terreno', zona: 'Juayúa', min: 0, max: 100000, hab: 0, resto: [] };
if (JSON.stringify(B.deUrl('?' + B.url(f).split('?')[1])) !== JSON.stringify(f)) { mal++; console.error('❌ la dirección no conserva los filtros'); }
console.log(mal ? `${mal} prueba(s) fallaron` : '✅ Buscador público: todo bien');
process.exitCode = mal ? 1 : 0;
