// ============================================================
//  Costo SV - Pruebas del emparejador lead -> propiedad
//
//  Correr con:  node prueba-emparejar.mjs
//  No usa red ni base de datos.
//
//  POR QUE EXISTE: el panel de leads muestra "a quien llamo por este
//  lead", y eso sale de adivinar de que propiedad es el lead -- no hay
//  referencia dura entre las dos tablas, solo texto libre.
//
//  EMPAREJAR MAL ES PEOR QUE NO EMPAREJAR: si el panel muestra al agente
//  equivocado, Walter llama a la persona equivocada por una propiedad que
//  no es, y el error no se ve hasta que esta hablando por telefono. Por eso
//  la mitad de estas pruebas son de lo que NO debe emparejar.
// ============================================================

import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// La API de esbuild del propio panel: en Windows el spawn de npx.cmd falla
// con EINVAL (mismo motivo que prueba-buscador.mjs).
const API = resolve('panel/node_modules/esbuild/lib/main.js');
if (!existsSync(API)) {
  console.error('Falta esbuild. Corre `npm install` dentro de panel/ y volve a intentar.');
  process.exit(1);
}
const esbuild = await import(pathToFileURL(API).href);
const carpeta = mkdtempSync(join(tmpdir(), 'emparejar-'));
const salida = join(carpeta, 'emparejar.mjs');
await esbuild.build({
  entryPoints: [resolve('panel/src/lib/emparejarPropiedad.ts')],
  bundle: true, format: 'esm', platform: 'node', outfile: salida, logLevel: 'silent',
});
const { emparejarPropiedad, normalizarTexto } = await import(pathToFileURL(salida).href);

const propiedades = [
  { id: 'p1', slug: 'casa-de-playa-en-venta-en-villas-de-salinitas-acajut',
    titulo: 'Casa de playa en venta en Villas de Salinitas, Acajutla' },
  { id: 'p2', slug: 'terreno-golden-lake-costa-del-sol',
    titulo: 'Terreno de 460.63 m2 en venta en Golden Lake, Costa del Sol' },
  { id: 'p3', slug: 'casa-en-venta-colonia-escalon',
    titulo: 'Casa en Venta Colonia Escalon' },
  { id: 'p4', slug: 'casa-en-alquiler-metropolis-san-gabriel',
    titulo: 'Casa en alquiler en Metropolis San Gabriel, Nejapa' },
];

let fallos = 0;
const chequear = (etiqueta, ok) => {
  if (!ok) fallos++;
  console.log((ok ? 'OK   ' : 'FALLA') + ' ' + etiqueta);
};
const quien = (lead) => {
  const p = emparejarPropiedad(lead, propiedades);
  return p ? p.id : null;
};

console.log('=== Por la pagina donde convirtio (la senal mas dura) ===');
// app.js guarda location.pathname.split('/').pop(), o sea el slug pelado.
chequear('el slug de la ficha empareja       ',
  quien({ pagina: 'casa-en-venta-colonia-escalon', propiedad_referencia: null }) === 'p3');
chequear('gana sobre el texto, si difieren   ',
  quien({ pagina: 'casa-en-venta-colonia-escalon', propiedad_referencia: 'Casa en Venta Colonia Escalon' }) === 'p3');
chequear('un slug que no existe no empareja  ',
  quien({ pagina: 'casa-que-ya-no-esta', propiedad_referencia: null }) === null);

console.log('');
console.log('=== Por el titulo ===');
// El clic de WhatsApp guarda el titulo que viene entre comillas del mensaje.
chequear('titulo igual                       ',
  quien({ pagina: null, propiedad_referencia: 'Casa en Venta Colonia Escalon' }) === 'p3');
chequear('sin acentos igual empareja         ',
  quien({ pagina: null, propiedad_referencia: 'Casa en Venta Colonia Escalón' }) === 'p3');
chequear('con mayusculas distintas tambien   ',
  quien({ pagina: null, propiedad_referencia: 'CASA EN VENTA COLONIA ESCALON' }) === 'p3');

console.log('');
console.log('=== Por el nombre del anuncio de Meta ===');
// `ad_name` suele ser un recorte del titulo, no el titulo entero.
chequear('un recorte del titulo              ',
  quien({ pagina: null, propiedad_referencia: 'Villas de Salinitas' }) === 'p1');
chequear('mas largo que el titulo            ',
  quien({ pagina: null, propiedad_referencia: 'Casa en Venta Colonia Escalon - Dic 2026' }) === 'p3');

console.log('');
console.log('=== Lo que NO debe emparejar (lo importante) ===');
// Esto es lo que manda el formulario de la ficha: el TIPO, no la propiedad.
chequear('"casa" no empareja con nada        ',
  quien({ pagina: null, propiedad_referencia: 'Casa' }) === null);
chequear('"terreno" tampoco                  ',
  quien({ pagina: null, propiedad_referencia: 'terreno' }) === null);
chequear('"comprar" tampoco                  ',
  quien({ pagina: null, propiedad_referencia: 'comprar' }) === null);
// Un texto que calza con DOS propiedades: no se puede decidir cual.
chequear('si calza con dos, ninguna          ',
  quien({ pagina: null, propiedad_referencia: 'Casa en' }) === null);
chequear('la portada no es una ficha         ',
  quien({ pagina: 'index.html', propiedad_referencia: null }) === null);
chequear('el listado tampoco                 ',
  quien({ pagina: 'propiedades.html', propiedad_referencia: null }) === null);
chequear('sin nada, nada                     ',
  quien({ pagina: null, propiedad_referencia: null }) === null);
chequear('texto vacio, nada                  ',
  quien({ pagina: '', propiedad_referencia: '   ' }) === null);
chequear('un texto corto no busca parecidos  ',
  quien({ pagina: null, propiedad_referencia: 'Golden' }) === null);
chequear('algo inventado, nada               ',
  quien({ pagina: null, propiedad_referencia: 'Casa en la luna de Valencia' }) === null);
chequear('sin propiedades cargadas, nada     ',
  emparejarPropiedad({ pagina: 'casa-en-venta-colonia-escalon', propiedad_referencia: null }, []) === null);

console.log('');
console.log('=== Normalizar ===');
chequear('saca acentos y puntuacion          ', normalizarTexto('Metrópolis, San Gabriel') === 'metropolis san gabriel');
chequear('null no rompe                      ', normalizarTexto(null) === '');

rmSync(carpeta, { recursive: true, force: true });
console.log('');
console.log(fallos === 0 ? '>>> TODO PASA' : '>>> ' + fallos + ' FALLAS');
process.exit(fallos ? 1 : 0);
