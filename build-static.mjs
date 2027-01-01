// ============================================================
//  Costo SV — build unificado para UN solo proyecto Vercel
//
//  El sitio público es HTML estático servido tal cual (siempre lo fue).
//  El panel nuevo (panel/) es una app Vite que sí necesita compilarse.
//  Vercel solo permite un Build Command / Output Directory por proyecto,
//  así que este script arma esa salida única:
//
//    dist_site/                 <- Output Directory en Vercel
//      index.html, *.html, styles.css, app.js, assets/, ...   (sitio, copiado tal cual)
//      panel/                                                  (build de panel/, Vite)
//
//  api/ NO se copia: Vercel detecta las funciones serverless directo desde la
//  carpeta /api del repo, sin importar el Output Directory.
//
//  Local: node build-static.mjs   (o "npm run build" si se agrega ese script)
//  Vercel: Build Command = "node build-static.mjs", Output Directory = "dist_site"
// ============================================================
import { execSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, 'dist_site');
const PANEL = join(ROOT, 'panel');

// Carpetas que nunca van al sitio estático (tooling, código fuente del panel,
// funciones serverless -las maneja Vercel aparte-, etc.)
const EXCLUIR = new Set([
  'node_modules', '.git', '.github', '.claude', '.vercel',
  'panel', 'api', 'supabase', 'dist_site', 'lib',
  // Scripts de herramientas: se corren en la máquina o en el build, no son
  // parte del sitio. Hasta hoy se copiaban y quedaban servidos en vivo
  // (guerrero-properties.com/build-static.mjs devolvía 200). No filtraban
  // nada —el repo es público— pero no tienen nada que hacer ahí.
  'build-static.mjs', 'build-seo.mjs', 'build-listado.mjs', 'build-noticias.mjs', 'predeploy-check.mjs',
  // Tipos de revisar-ficha.js para el panel nuevo: no son parte del sitio.
  'revisar-ficha.d.ts',
  'prueba-leadmeta.mjs', 'prueba-fichas.mjs', 'prueba-buscador.mjs', 'prueba-contactos.mjs', 'prueba-respuesta-ia.mjs', 'prueba-emparejar.mjs',
  'prueba-fichaseo.mjs', 'prueba-buscador-web.mjs', 'prueba-precios.mjs', 'prueba-importador.mjs', 'prueba-traducir.mjs', 'prueba-noticias.mjs',
  'prueba-saldo-ia.mjs', 'prueba-gasto-vercel.mjs', 'prueba-galeria.mjs', 'prueba-uso-ia.mjs', 'prueba-costo-vida.mjs', 'prueba-costo-vida.json',
]);

function log(msg) {
  console.log(`\n▶ ${msg}`);
}

function run(cmd, cwd) {
  execSync(cmd, { cwd, stdio: 'inherit' });
}

log('Limpiando dist_site/ ...');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

log('Copiando el sitio público (archivos estáticos) ...');
for (const entry of readdirSync(ROOT)) {
  // Los .md son notas internas (guías, marketing): nunca se publican.
  if (EXCLUIR.has(entry) || entry.startsWith('.') || entry.endsWith('.md') || /^package(-lock)?\.json$/.test(entry)) continue;
  cpSync(join(ROOT, entry), join(OUT, entry), { recursive: true });
}

// Las listas de propiedades de propiedades.html y golden-lake.html las armaba
// SOLO JavaScript en el navegador: el HTML que recibe un buscador no traía
// ningún enlace a /propiedad/... Acá se escriben en HTML real sobre la copia
// de dist_site/ (el repo no se toca). Si Supabase no contesta, se avisa y el
// build sigue: las páginas quedan como antes y el sitio se publica igual.
log('Escribiendo los listados de propiedades en HTML real ...');
try {
  const { generarListados } = await import('./build-listado.mjs');
  for (const hecho of await generarListados(OUT)) console.log('  ✅ ' + hecho);
} catch (err) {
  console.warn('  ⚠️  No se pudieron generar los listados estáticos: ' + err.message);
  console.warn('     El sitio se publica igual; las listas las seguirá armando el navegador.');
}

// Una página por noticia, para que al compartirla salga su foto y su título.
log('Escribiendo una página por noticia ...');
try {
  const { generarNoticias } = await import('./build-noticias.mjs');
  console.log(`  ✅ ${generarNoticias(OUT).length} páginas en /noticia/`);
} catch (err) {
  console.warn('  ⚠️  No se pudieron generar las páginas de noticias: ' + err.message);
}

log('Instalando dependencias del panel ...');
run('npm install --no-audit --no-fund', PANEL);

log('Compilando el panel (Vite) ...');
run('npm run build', PANEL);

log('Copiando panel/dist -> dist_site/panel ...');
cpSync(join(PANEL, 'dist'), join(OUT, 'panel'), { recursive: true });

console.log('\n✅ dist_site/ listo — sitio público + /panel');
