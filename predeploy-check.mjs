// ============================================================
//  Costo SV — Validación PRE-DESPLIEGUE
//  Falla (exit 1) si el dominio sigue pendiente o si quedan marcadores
//  sin resolver. Correr antes de publicar:  node predeploy-check.mjs
// ============================================================
import { readFileSync, readdirSync } from 'node:fs';

const errores = [];
const root = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

// 1) SITE_URL debe estar definido en config.js
let siteUrl = '';
try {
  const cfg = readFileSync(new URL('./config.js', import.meta.url), 'utf8');
  const m = cfg.match(/SITE_URL:\s*['"]([^'"]*)['"]/);
  siteUrl = m ? m[1].trim() : '';
} catch { errores.push('No se pudo leer config.js'); }

if (!siteUrl) {
  errores.push('SITE_URL está PENDIENTE (vacío) en config.js — definí el dominio final antes de desplegar.');
}

// 2) Ningún archivo publicable debe conservar marcadores sin resolver
const marcadores = ['%%SITE_URL%%', 'DOMINIO-PENDIENTE'];
const archivos = readdirSync(new URL('.', import.meta.url))
  .filter(f => /\.(html|xml|txt|json|webmanifest)$/.test(f));
for (const f of archivos) {
  const txt = readFileSync(new URL('./' + f, import.meta.url), 'utf8');
  for (const marca of marcadores) {
    if (txt.includes(marca)) errores.push(`${f}: contiene el marcador sin resolver "${marca}".`);
  }
}

// 3) formato.js (navegador) y lib/formato.js (servidor) tienen la MISMA lógica
//    duplicada: formato.js se carga como script clásico y no puede importar
//    módulos, y lib/ no se publica al sitio. Acá se compara la salida de las
//    dos contra valores reales de la base, para que no se separen sin que
//    nadie se dé cuenta.
const MUESTRAS_PRECIO = [
  ['$950.000.00', 'venta'], ['$125000', 'venta'], ['$576,000.00', 'venta'],
  ['$890', 'alquiler'], ['$2,600.00', 'alquiler'], ['$2,700,000.00', 'venta'],
  ['$85,000.00', 'venta'], ['$100,600', 'venta'], ['', 'venta'], ['A consultar', 'venta'],
];
const MUESTRAS_AREA = [
  '1119.90', '460.63 m²', '96 manzanas', '345.77 m² (495 v²)', '2495',
  '500 Vr2', '928.7 Vr2', '14000 m²', '2,568.00 m²', '245-380 m²', '',
];
try {
  const mod = await import('./lib/formato.js');
  const navSrc = readFileSync(new URL('./formato.js', import.meta.url), 'utf8');
  const sandbox = { window: {} };
  // eslint-disable-next-line no-new-func
  new Function('window', navSrc)(sandbox.window);
  if (typeof sandbox.window.precioFmt !== 'function' || typeof sandbox.window.areaFmt !== 'function') {
    throw new Error('formato.js ya no define window.precioFmt / window.areaFmt');
  }
  for (const [valor, contrato] of MUESTRAS_PRECIO) {
    const a = sandbox.window.precioFmt(valor, contrato);
    const b = mod.precioFmt(valor, contrato);
    if (a !== b) errores.push(`formato de precio desincronizado para ${JSON.stringify(valor)} (${contrato}): formato.js da "${a}" y lib/formato.js da "${b}".`);
  }
  for (const valor of MUESTRAS_AREA) {
    const a = sandbox.window.areaFmt(valor);
    const b = mod.areaFmt(valor);
    if (a !== b) errores.push(`formato de área desincronizado para ${JSON.stringify(valor)}: formato.js da "${a}" y lib/formato.js da "${b}".`);
  }
  for (const valor of ['Lote/Terreno', 'Casa/Villa', 'Apto/Condominio', 'Rancho de playa', 'Comercial', 'Negocio', '', null, 'Algo nuevo']) {
    const a = sandbox.window.tipoFmt(valor);
    const b = mod.tipoFmt(valor);
    if (a !== b) errores.push(`etiqueta de tipo desincronizada para ${JSON.stringify(valor)}: formato.js da "${a}" y lib/formato.js da "${b}".`);
  }
} catch (e) {
  errores.push('No se pudo comparar formato.js con lib/formato.js: ' + e.message);
}

// 4. Los dominios del optimizador de imágenes, en app.js y en vercel.json,
//    tienen que ser EXACTAMENTE los mismos. Si app.js manda al optimizador un
//    dominio que vercel.json no autoriza, Vercel responde 400 y el visitante
//    ve la foto de respaldo en vez de la propiedad — un fallo silencioso, sin
//    error en consola, porque el <img> se cae por su propio onerror.
try {
  const appSrc = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
  const m = appSrc.match(/var IMG_OPT_DOMINIOS = \/\(\^\|\\\.\)\(([^)]+)\)\$\/i;/);
  if (!m) {
    errores.push('No se encontró IMG_OPT_DOMINIOS en app.js (¿cambió el nombre o la forma?).');
  } else {
    const enApp = m[1].split('|').map((d) => d.replace(/\\\./g, '.')).sort();
    const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'));
    const enVercel = [...(vercel.images?.domains || [])].sort();
    const soloApp = enApp.filter((d) => !enVercel.includes(d));
    const soloVercel = enVercel.filter((d) => !enApp.includes(d));
    if (soloApp.length) {
      errores.push(
        `app.js manda al optimizador dominios que vercel.json NO autoriza: ${soloApp.join(', ')}. ` +
        'Vercel va a responder 400 y esas fotos no van a cargar — agregalos a "images.domains".',
      );
    }
    if (soloVercel.length) {
      errores.push(
        `vercel.json autoriza dominios que app.js no usa: ${soloVercel.join(', ')}. ` +
        'Esas fotos se bajan a tamaño original — agregalos a IMG_OPT_DOMINIOS en app.js.',
      );
    }
  }
} catch (e) {
  errores.push('No se pudieron comparar los dominios de imágenes: ' + e.message);
}

// 4b. La limpieza de títulos de revisar-ficha.js (la que aplican el panel y
//     los importadores al guardar) tiene que seguir corrigiendo los errores
//     reales que aparecieron en la revisión del 2026-12-21, y NO tocar los
//     títulos que ya están bien escritos.
const MUESTRAS_LIMPIEZA = [
  ['LOTES PLANOS CARRETERA AL PUERTO DE LA LIBERATD', 'Lotes planos carretera al Puerto de La Libertad'],
  ['Terreno en Venta las Granadillas, la Palma.chalatenango', 'Terreno en venta Las Granadillas, La Palma, Chalatenango'],
  ['¡gran Terreno para Proyecto con Vista Panorámica en los Naranjos!', '¡Gran terreno para proyecto con vista panorámica en Los Naranjos!'],
  ['La Gloria, Mejicanos | Inmueble en Venta | Uso Mixto | Z Walmart', 'La Gloria, Mejicanos, inmueble en venta, uso mixto, zona Walmart'],
  ['Se Vende | Exclusiva Residencia en Riverside Park, San Miguel', 'Exclusiva residencia en Riverside Park, San Miguel'],
  ['Apartamento en Venta en Torre del Mirador, Col. Escalón – Totalmente Amueblado', 'Apartamento en venta en Torre del Mirador, Colonia Escalón – totalmente amueblado'],
  ['Juayúa, Terreno en Venta. Semiplano con Vista Panorámica a volcanes, Ideal p Casa de Campo o Airbnb', 'Juayúa, terreno en venta, semiplano con vista panorámica a volcanes, ideal para casa de campo o Airbnb'],
  ['Apartamentos a Estrenar en la Florida, Nuevo Cuscatlan', 'Apartamentos a estrenar en La Florida, Nuevo Cuscatlán'],
  ['Terreno 700 V2 los Naranjos Calle Camino a Juayua', 'Terreno 700 v² Los Naranjos Calle Camino a Juayúa'],
  // Bien escritos: no se tocan.
  ['Casa en venta en Jardines de La Cima II, San Salvador', 'Casa en venta en Jardines de La Cima II, San Salvador'],
  ['Casa de playa frente al mar en venta en Playa Las Flores, La Libertad', 'Casa de playa frente al mar en venta en Playa Las Flores, La Libertad'],
  ['Terreno de 1.5 manzanas en venta en Apaneca con vista a Ahuachapán y a los 3 volcanes de Guatemala', 'Terreno de 1.5 manzanas en venta en Apaneca con vista a Ahuachapán y a los 3 volcanes de Guatemala'],
  ['Local comercial en venta en Condominio GZG, San Salvador', 'Local comercial en venta en Condominio GZG, San Salvador'],
  ['', ''],
];
try {
  const { limpiarTitulo, revisarFicha } = await import('./revisar-ficha.js');
  for (const [entra, espera] of MUESTRAS_LIMPIEZA) {
    const sale = limpiarTitulo(entra);
    if (sale !== espera) errores.push(`revisar-ficha.js: para ${JSON.stringify(entra)} esperaba ${JSON.stringify(espera)} y dio ${JSON.stringify(sale)}.`);
  }
  const graves = revisarFicha({ titulo: 'House for sale', precio: '', fotos: [] }).filter((a) => a.nivel === 'grave').length;
  if (graves !== 3) errores.push(`revisar-ficha.js: una ficha en inglés, sin precio y sin fotos debería dar 3 avisos graves y dio ${graves}.`);
  const sana = revisarFicha({ titulo: 'Casa en venta en Santa Tecla', precio: '$150,000', fotos: ['a', 'b', 'c', 'd'], ubicacion: 'Santa Tecla, La Libertad', tipo_propiedad_detalle: 'Casa', tipo_contrato: 'venta', copy_venta: 'x'.repeat(250) });
  if (sana.length) errores.push('revisar-ficha.js: una ficha completa no debería tener avisos y dio: ' + sana.map((a) => a.mensaje).join(' | '));
} catch (e) {
  errores.push('No se pudo probar revisar-ficha.js: ' + e.message);
}

// 5. El normalizador de títulos (lib/tituloRemax.js) tiene que seguir
//    bajando las MAYÚSCULAS SOSTENIDAS y respetando las siglas. Es la pieza
//    que evita que los títulos de RE/MAX vuelvan a entrar como
//    "BEACH HOUSE FOR SALE IN LOS COBANOS" (pasó dos veces: 35 fichas el
//    2026-11-25 y 3 más el 2026-11-28). Si alguien la toca y se rompe, el
//    fallo es invisible hasta que Walter ve el título en el sitio.
const MUESTRAS_TITULO = [
  ['CASA DE PLAYA EN VENTA EN LOS COBANOS', 'Casa de Playa en Venta en los Cobanos'],
  ['TERRENO EN ALQUILER A LARGO PLAZO, LOURDES-COLÓN', 'Terreno en Alquiler a Largo Plazo, Lourdes-Colón'],
  ['LOCAL COMERCIAL EN VENTA EN GZG', 'Local Comercial en Venta en GZG'],
  ['RESIDENCIA DE LUJO RE/MAX EXCLUSIVE', 'Residencia de Lujo RE/MAX Exclusive'],
  ['CASA EN VENTA EN CIUDAD MERLIOT. ', 'Casa en Venta en Ciudad Merliot'],
  // Un título ya escrito a mano NO se toca.
  ['Casa en venta en Santa Tecla', 'Casa en venta en Santa Tecla'],
  ['', ''],
];
try {
  const { presentable, tituloEsDesdeHtml } = await import('./lib/tituloRemax.js');
  for (const [entra, espera] of MUESTRAS_TITULO) {
    const sale = presentable(entra);
    if (sale !== espera) {
      errores.push(`lib/tituloRemax.js: para ${JSON.stringify(entra)} esperaba ${JSON.stringify(espera)} y dio ${JSON.stringify(sale)}.`);
    }
  }
  // Y tiene que leer listingtitle_es de una página de RE/MAX, NO title_es
  // (ese campo es el CARGO del agente: "Agente asociado").
  const htmlFalso = '<html><script>var information = {"listingtitle_en":"HOUSE FOR SALE","listingtitle_es":"CASA EN VENTA EN ATACO","title_es":"Agente asociado"};</script></html>';
  const leido = tituloEsDesdeHtml(htmlFalso);
  if (leido !== 'Casa en Venta en Ataco') {
    errores.push(`lib/tituloRemax.js: de una página de RE/MAX esperaba "Casa en Venta en Ataco" y leyó ${JSON.stringify(leido)}.`);
  }
} catch (e) {
  errores.push('No se pudo verificar lib/tituloRemax.js: ' + e.message);
}

// 6. Los marcadores donde el build escribe los listados en HTML real.
//    Si alguien los borra editando a mano, build-listado.mjs tira un error y
//    las dos paginas vuelven a quedar SIN ningun enlace a /propiedad/... en
//    el HTML, que es justo lo que se arreglo. El fallo seria invisible: las
//    paginas siguen funcionando en el navegador.
const MARCAS = {
  'propiedades.html': ['LISTADO', 'INDICE'],
  'golden-lake.html': ['LISTADO-GL'],
  'que-casa-comprar-en-el-salvador.html': ['G-R1', 'G-R2', 'G-R3', 'G-R1N', 'G-R2N', 'G-R3N'],
  'beach-property-el-salvador.html': ['BE-SOL', 'BE-SURF', 'BE-OESTE', 'BE-CUENTA'],
};
for (const [archivo, marcas] of Object.entries(MARCAS)) {
  let txt = '';
  try {
    txt = readFileSync(new URL('./' + archivo, import.meta.url), 'utf8');
  } catch {
    errores.push(`No se pudo leer ${archivo}`);
    continue;
  }
  for (const marca of marcas) {
    for (const punta of ['START', 'END']) {
      if (!txt.includes(`<!-- ${marca}:${punta} -->`)) {
        errores.push(`${archivo}: falta el marcador <!-- ${marca}:${punta} -->, `
          + 'asi que el build no puede escribir el listado en HTML real (ver build-listado.mjs).');
      }
    }
  }
}

// 7. llms.txt no puede salir con los huecos sin llenar.
try {
  const llms = readFileSync(new URL('./llms.txt', import.meta.url), 'utf8');
  if (/CONFIRMAR|\[DIRECCI/i.test(llms)) {
    errores.push('llms.txt todavia tiene un hueco marcado CONFIRMAR — llenalo o borra esa linea.');
  }
  if (!llms.includes('guerrero-properties.com')) {
    errores.push('llms.txt no menciona el dominio del sitio.');
  }
} catch {
  errores.push('Falta llms.txt en la raiz.');
}

// Resultado
if (errores.length) {
  console.error('\n❌ PRE-DEPLOY BLOQUEADO — no publicar:\n' + errores.map(e => '  - ' + e).join('\n') + '\n');
  process.exit(1);
}
console.log(`\n✅ Pre-deploy OK. SITE_URL = ${siteUrl}\n`);
