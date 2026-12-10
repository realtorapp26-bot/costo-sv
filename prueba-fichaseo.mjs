// ============================================================
//  Costo SV — Pruebas de lib/fichaSeo.js
//  node prueba-fichaseo.mjs
//
//  Dos partes:
//   1) Casos fijos (no tocan la red): el título del ejemplo que pidió Walter,
//      ubicaciones con y sin departamento, áreas en varas y en manzanas.
//   2) Las 99 propiedades publicadas de verdad, traídas de Supabase con la
//      clave pública: ningún <title> puede pasar de 60 caracteres y ninguna
//      ubicación puede quedar sin addressLocality. Sin esto, un título largo
//      solo se descubre en Google semanas después.
//      Si no hay red, esa parte se salta avisando (no falla el commit).
// ============================================================
import {
  LARGO_TITULO, altFoto, areaM2, direccionPartes, numeroLimpio,
  tipoAlojamientoSchema, tipoCorto, tituloCortoFicha, tipoZona,
} from './lib/fichaSeo.js';

let ok = 0;
const fallos = [];

function igual(etiqueta, real, esperado) {
  if (real === esperado) { ok++; return; }
  fallos.push(`${etiqueta}\n    esperado: ${JSON.stringify(esperado)}\n    real:     ${JSON.stringify(real)}`);
}

function cierto(etiqueta, condicion, detalle) {
  if (condicion) { ok++; return; }
  fallos.push(`${etiqueta}${detalle ? '\n    ' + detalle : ''}`);
}

// ---------- 1) Casos fijos ----------

// El ejemplo exacto del pedido de Walter.
const terrenoGL = {
  titulo: 'Terreno de 460.63 m² en venta en Golden Lake, Costa del Sol',
  tipo_propiedad_detalle: 'Lote/Terreno',
  ubicacion: 'Golden Lake, Costa del Sol, La Herradura, La Paz, El Salvador',
  precio: '125000',
  tipo_contrato: 'venta',
};
igual('título del terreno de Golden Lake',
  tituloCortoFicha(terrenoGL),
  'Terreno en Golden Lake, Costa del Sol — $125,000 | RE/MAX');
igual('alt de la foto 3',
  altFoto(terrenoGL, 3),
  'Terreno en Golden Lake, Costa del Sol — foto 3');

igual('tipo: Lote/Terreno', tipoCorto({ tipo_propiedad_detalle: 'Lote/Terreno' }), 'Terreno');
igual('tipo: Casa/Villa', tipoCorto({ tipo_propiedad_detalle: 'Casa/Villa' }), 'Casa');
igual('tipo: Apto/Condominio', tipoCorto({ tipo_propiedad_detalle: 'Apto/Condominio' }), 'Apartamento');
igual('tipo: Negocio', tipoCorto({ tipo_propiedad_detalle: 'Negocio' }), 'Local');
igual('tipo desconocido se respeta', tipoCorto({ tipo_propiedad_detalle: 'isla privada' }), 'Isla privada');
igual('tipo sin detalle sale del título',
  tipoCorto({ titulo: 'Bonita finca cafetalera en venta' }), 'Finca');
igual('tipo sin nada', tipoCorto({}), 'Propiedad');

// Alquiler: el precio ya dice "/mes", así que el título no necesita repetirlo.
// El residencial completo no entra en 60, así que baja un nivel y usa el
// municipio: se lee bien, en vez de cortar "San Ga…" a la mitad.
igual('título de un alquiler',
  tituloCortoFicha({
    tipo_propiedad_detalle: 'Casa/Villa',
    ubicacion: 'Urbanización Metrópolis San Gabriel, Nejapa, San Salvador',
    precio: '850', tipo_contrato: 'alquiler',
  }),
  'Casa en Nejapa, San Salvador — $850 /mes | RE/MAX');

igual('sin precio, venta',
  tituloCortoFicha({ tipo_propiedad_detalle: 'Lote/Terreno', ubicacion: 'Los Cóbanos' }),
  'Terreno en Los Cóbanos — Venta | RE/MAX');
igual('sin precio, alquiler',
  tituloCortoFicha({ tipo_propiedad_detalle: 'Casa', ubicacion: 'Santa Tecla, La Libertad', tipo_contrato: 'alquiler' }),
  'Casa en Santa Tecla, La Libertad — Alquiler | RE/MAX');
igual('sin ubicación',
  tituloCortoFicha({ tipo_propiedad_detalle: 'Casa', precio: '100000' }),
  'Casa — $100,000 | RE/MAX');

// Un pedazo solo, más largo que el hueco: se recorta con puntos suspensivos,
// nunca se deja pasar de 60.
const largo = tituloCortoFicha({
  tipo_propiedad_detalle: 'Lote/Terreno',
  ubicacion: 'Carretera Panamericana kilómetro ochenta y siete y medio rumbo al oriente',
  precio: '1250000',
});
cierto('un solo pedazo larguísimo entra en 60', largo.length <= LARGO_TITULO, `${largo.length}: ${largo}`);
cierto('y termina con la cola de marca', largo.endsWith(' | RE/MAX'), largo);

// Dirección partida.
igual('depto al final', JSON.stringify(direccionPartes('Juayua, Sonsonate')),
  JSON.stringify({ locality: 'Juayua', region: 'Sonsonate' }));
igual('localidad = depto', JSON.stringify(direccionPartes('Santa Ana, Santa Ana')),
  JSON.stringify({ locality: 'Santa Ana', region: 'Santa Ana' }));
igual('depto escrito primero', JSON.stringify(direccionPartes('San Salvador, Centro Histórico (frente a Iglesia La Merced)')),
  JSON.stringify({ locality: 'Centro Histórico (frente a Iglesia La Merced)', region: 'San Salvador' }));
igual('sin departamento', JSON.stringify(direccionPartes('Los Cóbanos')),
  JSON.stringify({ locality: 'Los Cóbanos', region: null }));
igual('se descarta el país', JSON.stringify(direccionPartes('Sueños Dorados, Costa del Sol, El Salvador')),
  JSON.stringify({ locality: 'Sueños Dorados, Costa del Sol', region: null }));
igual('jerarquía larga', JSON.stringify(direccionPartes('Golden Lake, Costa del Sol, La Herradura, La Paz, El Salvador')),
  JSON.stringify({ locality: 'Golden Lake, Costa del Sol, La Herradura', region: 'La Paz' }));
igual('vacío', JSON.stringify(direccionPartes('')),
  JSON.stringify({ locality: null, region: null }));

// Áreas: solo pasa lo que de verdad está en metros cuadrados.
igual('m² con decimales', areaM2('540.64 m²'), 540.64);
igual('número suelto = m²', areaM2('2495'), 2495);
igual('con coma de miles', areaM2('2,568.00 m²'), 2568);
igual('m² y varas juntas gana el m²', areaM2('345.77 m² (495 v²)'), 345.77);
igual('varas cuadradas NO', areaM2('500 Vr2'), null);
igual('varas con símbolo NO', areaM2('928.7 v²'), null);
igual('manzanas NO', areaM2('96 manzanas'), null);
igual('rango NO', areaM2('245-380 m²'), null);
igual('vacío NO', areaM2(''), null);

// Tipo de schema.org. Lo que decide si la ficha puede declarar metros de
// construccion, habitaciones y banos: esos campos SOLO son validos sobre
// Accommodation y sus subtipos. Un terreno o un local no lo son.
igual('casa -> House', tipoAlojamientoSchema({ tipo_propiedad_detalle: 'Casa/Villa' }), 'House');
igual('rancho -> House', tipoAlojamientoSchema({ tipo_propiedad_detalle: 'Rancho' }), 'House');
igual('apto -> Apartment', tipoAlojamientoSchema({ tipo_propiedad_detalle: 'Apto/Condominio' }), 'Apartment');
igual('edificio -> Accommodation', tipoAlojamientoSchema({ tipo_propiedad_detalle: 'Multifamiliar' }), 'Accommodation');
igual('terreno -> nada', tipoAlojamientoSchema({ tipo_propiedad_detalle: 'Lote/Terreno' }), null);
igual('local -> nada', tipoAlojamientoSchema({ tipo_propiedad_detalle: 'Negocio' }), null);
igual('finca -> nada', tipoAlojamientoSchema({ tipo_propiedad_detalle: 'Finca' }), null);

igual('habitaciones "3"', numeroLimpio('3'), 3);
igual('baños "2.5"', numeroLimpio('2.5'), 2.5);
igual('baños "3 a 4" NO', numeroLimpio('3 a 4'), null);
igual('cero NO', numeroLimpio('0'), null);

igual('tipoZona con largo justo', tipoZona(terrenoGL, 25), 'Terreno en Golden Lake');

// ---------- 2) Las propiedades publicadas de verdad ----------
const SUPA_URL = 'https://iseoyfiteeobzvtfjhoe.supabase.co';
const SUPA_KEY = 'sb_publishable_EWNNEWfk4DjuIGwkrbtx4g_PFMtzhSv';

let publicadas = null;
try {
  const q = 'select=titulo,slug,ubicacion,precio,tipo_contrato,tipo_propiedad_detalle'
    + '&publicada=eq.true';
  const res = await fetch(`${SUPA_URL}/rest/v1/propiedades?${q}`, {
    headers: { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` },
  });
  if (res.ok) publicadas = await res.json();
} catch (_) { /* sin red: se salta */ }

if (!publicadas) {
  console.log('⚠️  No se pudo consultar Supabase — se saltó la prueba contra las propiedades reales.');
} else {
  let masLargo = { largo: 0, titulo: '' };
  for (const p of publicadas) {
    const t = tituloCortoFicha(p);
    if (t.length > masLargo.largo) masLargo = { largo: t.length, titulo: t };
    cierto(`<title> de ${p.slug} pasa de ${LARGO_TITULO}`, t.length <= LARGO_TITULO, `${t.length}: ${t}`);
    cierto(`<title> de ${p.slug} sin zona`, t.includes(' en ') || !p.ubicacion, t);
    const d = direccionPartes(p.ubicacion);
    cierto(`${p.slug} sin addressLocality`, !!d.locality, JSON.stringify(p.ubicacion));
    const a = altFoto(p, 1);
    cierto(`alt de ${p.slug} vacío`, a.length > 8, a);
  }
  console.log(`ℹ️  ${publicadas.length} propiedades publicadas revisadas. `
    + `El <title> más largo mide ${masLargo.largo}: "${masLargo.titulo}"`);
}

// ---------- Resultado ----------
if (fallos.length) {
  console.error(`\n❌ ${fallos.length} fallo(s) de ${ok + fallos.length}:\n`);
  for (const f of fallos) console.error('  • ' + f);
  process.exitCode = 1;
}
console.log(`\n✅ ${ok} comprobaciones de lib/fichaSeo.js, todas bien.`);
