// ============================================================
//  Costo SV — Pruebas de lib/fichaRemax.js (cómo se lee un listado de RE/MAX)
//
//  Correr con:  node prueba-fichas.mjs
//  No usa red ni la clave de Anthropic: los objetos de abajo son copias
//  textuales del bloque `var information` de cinco fichas reales, leídas el
//  2026-12-08. Solo se dejaron los campos que la función mira.
//
//  POR QUÉ EXISTE: el importador decide qué va en los chips de la ficha
//  pública a partir de estos campos, y RE/MAX los llena con criterios
//  distintos según el tipo de propiedad. Tres errores reales que estas
//  pruebas cuidan:
//    1. Un local comercial venía con `bedroomstotal: 2`, y la ficha mostraba
//       "🛏 2 hab" con icono de cama en 67 m². Se tuvo que limpiar a mano.
//    2. Un terreno venía con `stories: 0` y `yearbuilt: 0`, que si se le pasan
//       al modelo lo invitan a escribir que el lote tiene cero niveles.
//    3. El terreno de Golden Lake viene con `GatedCommunity: "No"` — y Golden
//       Lake ES cerrado, con caseta y seguridad 24/7. Si el importador
//       escribiera ese "No", pisaría la corrección que hizo Walter.
// ============================================================

import { datosDeInformation, amenidadesDeInformation, mensajeParaElModelo } from './lib/fichaRemax.js';

let fallos = 0;
function chequear(etiqueta, obtenido, esperado) {
  const ok = JSON.stringify(obtenido) === JSON.stringify(esperado);
  if (!ok) fallos++;
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${etiqueta}${ok ? '' : `  →  dio ${JSON.stringify(obtenido)}, esperaba ${JSON.stringify(esperado)}`}`);
}

// --- Casa: la mansión de Golden Lake (código 002523093006) ---
const MANSION = {
  propertytype_es: 'Casa/Villa', Contracttype_es: 'Venta',
  bedroomstotal: 5, bathroomsfull: 6, bathroomshalf: 1,
  garagespaces: 4, stories: 2, yearbuilt: 2025,
  Garage: 'Yes', GarageCovered: 'Yes', GatedCommunity: 'Yes', HOA: 'Yes',
  PoolPrivate: 'Yes', Furnished: 'Yes', Cooling: 'Yes', MaidRoom: 'Yes', View: 'Yes',
  PropertyNew: 'Pre-owned',
  UnparsedAddressSingle: 'Golden Lake, Costa del Sol - San Luis La Herradura, La Paz',
};

// --- Terreno: el lote de Golden Lake (código 002523093003) ---
const TERRENO = {
  propertytype_es: 'Lote/Terreno', Contracttype_es: 'Venta',
  bedroomstotal: 0, bathroomsfull: 0, bathroomshalf: 0,
  garagespaces: 0, stories: 0, yearbuilt: 0,
  Garage: 'No', GatedCommunity: 'No', HOA: 'No', PropertyNew: 'New',
};

// --- Local comercial: el de GZG (código 002523093007) ---
const LOCAL = {
  propertytype_es: 'Negocio', Contracttype_es: 'Venta',
  bedroomstotal: 2, bathroomsfull: 2, bathroomshalf: 0,
  garagespaces: 0, stories: 0, yearbuilt: 0, Garage: 'No', GatedCommunity: 'No',
};

// --- Casa en alquiler: San Gabriel (código 002523093005) ---
const ALQUILER = {
  propertytype_es: 'Casa/Villa', Contracttype_es: 'Alquiler',
  bedroomstotal: 4, bathroomsfull: 3, bathroomshalf: 0,
  garagespaces: 2, stories: 0, yearbuilt: 0, Garage: 'Yes', GatedCommunity: 'No',
};

console.log('=== Casa: se lee todo ===');
const mansion = datosDeInformation(MANSION);
chequear('habitaciones            ', mansion.habitaciones, '5');
chequear('baños, con el medio baño', mansion.banos, '6 y 1 medio');
chequear('parqueos                ', mansion.parqueos, '4');
chequear('niveles                 ', mansion.plantas, '2');
chequear('año de construcción     ', mansion.anio_construccion, '2025');
chequear('comunidad cerrada       ', mansion.comunidad_cerrada, true);
chequear('garaje                  ', mansion.garage, true);
chequear('no se marca como nueva  ', mansion.propiedad_nueva, undefined);

console.log('\n=== Terreno: nada de lo que no aplica ===');
const terreno = datosDeInformation(TERRENO);
chequear('sin habitaciones        ', terreno.habitaciones, undefined);
chequear('sin baños               ', terreno.banos, undefined);
chequear('sin niveles (venía 0)   ', terreno.plantas, undefined);
chequear('sin año (venía 0)       ', terreno.anio_construccion, undefined);
chequear('sin parqueos            ', terreno.parqueos, undefined);
// Lo importante: NO escribe `false`. Golden Lake es cerrado y Walter lo
// corrigió a mano; un false de acá le pisaría la corrección.
chequear('NO escribe cerrada=false', 'comunidad_cerrada' in terreno, false);
chequear('NO escribe garage=false ', 'garage' in terreno, false);
chequear('NO escribe hoa=false    ', 'hoa' in terreno, false);
// "Propiedad nueva" en un lote no significa nada, aunque RE/MAX diga "New".
chequear('un lote no es "nueva"   ', terreno.propiedad_nueva, undefined);
chequear('tipo sí se guarda       ', terreno.tipo_propiedad_detalle, 'Lote/Terreno');

console.log('\n=== Local comercial: baños sí, habitaciones no ===');
const local = datosDeInformation(LOCAL);
chequear('SIN habitaciones        ', local.habitaciones, undefined);
chequear('con baños (2 sí aplica) ', local.banos, '2');
chequear('tipo                    ', local.tipo_propiedad_detalle, 'Negocio');

console.log('\n=== Casa en alquiler ===');
const alquiler = datosDeInformation(ALQUILER);
chequear('habitaciones            ', alquiler.habitaciones, '4');
chequear('baños                   ', alquiler.banos, '3');
chequear('parqueos                ', alquiler.parqueos, '2');
chequear('garaje por los parqueos ', alquiler.garage, true);

console.log('\n=== Amenidades para el texto ===');
chequear('la casa tiene varias    ', amenidadesDeInformation(MANSION).includes('piscina privada'), true);
chequear('se entrega amueblada    ', amenidadesDeInformation(MANSION).includes('se entrega amueblada'), true);
chequear('el terreno no tiene     ', amenidadesDeInformation(TERRENO), []);

console.log('\n=== Lo que se le manda al modelo ===');
const msgTerreno = mensajeParaElModelo({ titulo: 'Terreno', precio: '$125,000', descripcion_original: 'x' }, TERRENO);
chequear('no dice "Niveles: 0"    ', /Niveles:/.test(msgTerreno), false);
chequear('no dice "Año...: 0"     ', /Año de construcción:/.test(msgTerreno), false);
const msgLocal = mensajeParaElModelo({ titulo: 'Local', precio: '$85,000', descripcion_original: 'x' }, LOCAL);
chequear('al local no le dice hab ', /Habitaciones:/.test(msgLocal), false);
const msgMansion = mensajeParaElModelo({ titulo: 'Mansión', precio: '$2,700,000', descripcion_original: 'x' }, MANSION);
chequear('a la casa sí            ', /Habitaciones: 5/.test(msgMansion), true);
chequear('dice la operación       ', /Operación: Venta/.test(msgMansion), true);
// Regla vieja del sitio: ni el agente ni la oficina llegan nunca al texto.
// RE/MAX los mete en `keywords` ("…tourist destinationRE/MAX ELITE"), así que
// ese campo no se le pasa al modelo.
const conOficina = mensajeParaElModelo(
  { titulo: 'Casa', precio: '$1', descripcion_original: 'x' },
  { ...MANSION, keywords: 'luxury, investmentRE/MAX ELITE', office: 'RE/MAX Elite', remaxemail: 'alguien@remax.com' },
);
chequear('no se filtra la oficina ', /remax|re\/max|elite|@/i.test(conOficina), false);

console.log(fallos === 0 ? '\n>>> TODO PASA' : `\n>>> ${fallos} FALLAS`);
process.exit(fallos ? 1 : 0);
