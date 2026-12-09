// ============================================================
//  Costo SV — Pruebas del buscador del panel (panel/src/lib/buscar.ts)
//
//  Correr con:  node prueba-buscador.mjs
//  No usa red ni base de datos. Compila el TypeScript con el esbuild que ya
//  trae el panel y prueba la lógica contra datos de ejemplo.
//
//  POR QUÉ EXISTE: la caja de buscar del panel estuvo `disabled` con el title
//  "El buscador global llega en la próxima versión" — o sea que se veía igual
//  que un buscador de verdad y no hacía nada. Si vuelve a romperse, lo más
//  probable es que nadie lo note: una búsqueda que no encuentra se parece
//  demasiado a "no hay nada que encontrar".
// ============================================================

import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Se usa la API de esbuild del propio panel en vez de `npx esbuild`: en
// Windows el spawn de npx.cmd falla con EINVAL.
const API = resolve('panel/node_modules/esbuild/lib/main.js');
if (!existsSync(API)) {
  console.error('Falta esbuild. Corré `npm install` dentro de panel/ y volvé a intentar.');
  process.exit(1);
}
const esbuild = await import(pathToFileURL(API).href);

const carpeta = mkdtempSync(join(tmpdir(), 'buscador-'));
const salida = join(carpeta, 'buscar.mjs');
try {
  await esbuild.build({
    entryPoints: [resolve('panel/src/lib/buscar.ts')],
    bundle: true, format: 'esm', platform: 'node', outfile: salida, logLevel: 'silent',
  });
} catch (e) {
  console.error('No se pudo compilar buscar.ts:');
  console.error(String(e.message).slice(0, 600));
  process.exit(1);
}
const { buscarEnTodo, filtrarPorTexto } = await import(pathToFileURL(salida).href);

const propiedades = [
  { id: 'p1', slug: 'terreno-golden-lake-costa-del-sol', titulo: 'Terreno de 460.63 m² en venta en Golden Lake, Costa del Sol',
    precio: '$125,000', ubicacion: 'Golden Lake, Costa del Sol, La Herradura, La Paz', categoria: 'terreno', tipo_propiedad_detalle: 'Lote/Terreno' },
  { id: 'p2', slug: 'casa-en-venta-colonia-escalon', titulo: 'Casa en Venta Colonia Escalón',
    precio: '$395,000', ubicacion: 'Colonia Escalón, San Salvador', categoria: 'casa', tipo_propiedad_detalle: 'Casa/Villa' },
  { id: 'p3', slug: 'apartamento-torre-spazio', titulo: 'Apartamento en Venta Torre Spazio',
    precio: '$210,000', ubicacion: 'San Salvador', categoria: 'apartamento', tipo_propiedad_detalle: 'Apartamento' },
];
const leads = [
  { id: 'l1', propiedad_referencia: 'Terreno Golden Lake', notas: null, campana: null,
    contactos: { nombre: 'María Elena Portillo', telefono: '+503 7712-3344', correo: 'maria@example.com' } },
  { id: 'l2', propiedad_referencia: 'Casa alquiler San Gabriel', notas: null, campana: null,
    contactos: { nombre: 'José Ramírez', telefono: '+503 6060-1122', correo: null } },
];
const kyc = [{ id: 'k1', numero: 'KYC-0007', cliente_nombre: 'Ana Lucía Méndez',
  cliente_correo: 'ana@example.com', cliente_telefono: '7000-0000', cliente_documento_numero: '04512345-6' }];
const contratos = [{ id: 'c1', numero: 'CC-0012', vendedor_nombre: 'Clovis Hernández',
  corredor_nombre: 'Walter Guerrero', propiedad_descripcion: 'Casa en Golden Lake', propiedad_direccion: null }];
const cartas = [{ id: 'x1', numero: 'OF-0003', cliente_nombre: 'Pedro Sánchez',
  propietario_nombre: 'Clovis Hernández', propiedad_direccion: null, propiedad_municipio: 'San Luis La Herradura' }];
const datos = { propiedades, leads, kyc, contratos, cartas };

let fallos = 0;
const chequear = (etiqueta, ok) => {
  if (!ok) fallos++;
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${etiqueta}`);
};
const sec = (q, s) => buscarEnTodo(q, datos).filter((r) => r.seccion === s);

console.log('=== Encuentra propiedades ===');
chequear('por nombre del lugar               ', sec('golden lake', 'Propiedades').length === 1);
chequear('por tipo                           ', sec('apartamento', 'Propiedades').length === 1);
// Nadie escribe los acentos cuando busca apurado.
chequear('"escalon" encuentra "Escalón"      ', sec('escalon', 'Propiedades').length === 1);
chequear('da igual con o sin acento          ', sec('escalón', 'Propiedades').length === sec('escalon', 'Propiedades').length);
// Las dos palabras pueden estar en campos distintos (título y ubicación).
chequear('"casa escalon" (dos campos)        ', sec('casa escalon', 'Propiedades').length === 1);
chequear('el orden de las palabras da igual  ', sec('escalon casa', 'Propiedades').length === 1);

console.log('\n=== Encuentra personas ===');
chequear('lead por nombre                    ', sec('maria', 'Leads').length === 1);
chequear('lead por apellido sin acento       ', sec('ramirez', 'Leads').length === 1);
chequear('lead por teléfono                  ', sec('7712', 'Leads').length === 1);
chequear('lead por correo                    ', sec('maria@', 'Leads').length === 1);
chequear('KYC por nombre                     ', sec('ana lucia', 'KYC').length === 1);
chequear('KYC por número de caso             ', sec('KYC-0007', 'KYC').length === 1);
chequear('contrato por vendedor              ', sec('clovis', 'Contratos').length === 1);
chequear('carta por número                   ', sec('OF-0003', 'Cartas').length === 1);

console.log('\n=== Cruza secciones ===');
// Lo que hace útil al buscador de arriba: una palabra trae lo de todos lados.
const cruce = buscarEnTodo('golden lake', datos);
chequear('"golden lake" trae de 3 secciones  ', new Set(cruce.map((r) => r.seccion)).size === 3);
chequear('"clovis" trae contrato y carta     ', new Set(buscarEnTodo('clovis', datos).map((r) => r.seccion)).size === 2);

console.log('\n=== Lo que NO debe pasar ===');
chequear('una sola letra no busca            ', buscarEnTodo('a', datos).length === 0);
chequear('espacios en blanco no buscan       ', buscarEnTodo('   ', datos).length === 0);
chequear('algo inventado no devuelve nada    ', buscarEnTodo('zzzqqq', datos).length === 0);

console.log('\n=== El clic llega con el texto puesto ===');
// Si la ruta no llevara ?q=, el clic abriría la sección correcta pero con la
// lista entera, y habría que volver a escribir lo mismo.
const uno = buscarEnTodo('golden lake', datos)[0];
chequear('la ruta lleva ?q=                  ', /\?q=/.test(uno.ruta));
chequear('con el texto codificado            ', uno.ruta.includes(encodeURIComponent('golden lake')));
chequear('y apunta a la sección correcta     ', uno.ruta.startsWith('/propiedades'));

console.log('\n=== El filtro de cada página ===');
chequear('filtra la lista                    ',
  filtrarPorTexto(propiedades, 'escalon', (p) => [p.titulo, p.ubicacion]).length === 1);
chequear('sin texto devuelve todo            ',
  filtrarPorTexto(propiedades, '', (p) => [p.titulo]).length === propiedades.length);

rmSync(carpeta, { recursive: true, force: true });
console.log(fallos === 0 ? '\n>>> TODO PASA' : `\n>>> ${fallos} FALLAS`);
process.exit(fallos ? 1 : 0);
