// Una página por noticia: dist_site/noticia/<id>.html. Se arma al compilar a
// partir de noticias.html (la única fuente) para que al compartir una noticia
// salga SU foto y SU título. No usa red ni IA.
// Probar suelto:  node build-noticias.mjs dist_site
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SITIO = 'https://guerrero-properties.com';
const limpio = (s) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const atributo = (s) => s.replace(/"/g, '&quot;');
const recortar = (s, n) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '').replace(/[,;:.]$/, '') + '…');
const uno = (texto, patron, que) => {
  const m = texto.match(patron);
  if (!m) throw new Error('noticias.html: no se encontró ' + que);
  return m;
};

export function paginaDeNoticia(html, [articulo, id, resto, cuerpo], hayFoto = () => true) {
  const url = `${SITIO}/noticia/${id}.html`;
  const titulo = limpio(uno(cuerpo, /<h3>([\s\S]*?)<\/h3>/, 'el título')[1]);
  const desc = recortar(limpio(uno(cuerpo, /<p>([\s\S]*?)<\/p>/, 'el texto')[1]), 180);
  const fecha = uno(cuerpo, /datetime="([^"]+)"/, 'la fecha')[1];
  const foto = uno(cuerpo, /assets\/noticias\/([a-z0-9-]+)\.webp/, 'la foto')[1];
  const jpg = `assets/compartir/noticias/${foto}.jpg`;
  const imagen = `${SITIO}/${hayFoto(jpg) ? jpg : 'assets/compartir/noticias.jpg'}`;
  const hasta = (resto.match(/data-hasta="([^"]+)"/) || [])[1];
  const publicada = (resto.match(/data-pub="([^"]+)"/) || [])[1] || fecha;
  const datos = { '@context': 'https://schema.org', '@type': 'NewsArticle', headline: titulo, description: desc, image: imagen, datePublished: publicada,
    inLanguage: 'es', mainEntityOfPage: url, author: { '@type': 'Person', name: 'Walter Guerrero', url: SITIO + '/sobre-mi.html' } };

  const meta = `<title>${titulo}</title>
    <meta name="description" content="${atributo(desc)}">
    <meta name="robots" content="index, follow">
    <link rel="canonical" href="${url}">
    <meta property="og:type" content="article">
    <meta property="og:site_name" content="Walter Guerrero · RE/MAX Elite">
    <meta property="og:locale" content="es_SV">
    <meta property="og:title" content="${atributo(titulo)}">
    <meta property="og:description" content="${atributo(desc)}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${imagen}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${atributo(titulo)}">
    <meta name="twitter:description" content="${atributo(desc)}">
    <meta name="twitter:image" content="${imagen}">
    <meta name="theme-color" content="#0f172a">
    <link rel="icon" href="favicon.svg?v=2" type="image/svg+xml">
    <link rel="apple-touch-icon" href="apple-touch-icon.png">
    <script type="application/ld+json">${JSON.stringify(datos).replace(/</g, '\\u003c')}</script>
    <style>.no-i h1 { font: 600 clamp(1.5rem, 3.2vw, 2.1rem)/1.22 'Outfit', sans-serif; color: var(--primary); margin: 0 0 12px; text-wrap: balance; } .no-sola { border-top: 0; padding-top: 14px; } .no-volver { padding-top: 34px; } .no-volver a { display: inline-block; padding: 10px 0; color: #b91c1c; text-decoration: underline; }</style>`;

  const nota = articulo.replace('class="no-i"', 'class="no-i no-sola"').replace(/ data-hasta="[^"]*"/, '')
    .replace(/<h3>([\s\S]*?)<\/h3>/, '<h1>$1</h1>').replace(' loading="lazy"', ' fetchpriority="high"');
  const aviso = hasta ? `
        <p data-vence="${hasta}" hidden>Esta noticia ya venció. Queda aquí solo como referencia.</p>
        <script>(function (p) { if (new Date() > new Date(p.dataset.vence + 'T23:59:59-06:00')) p.hidden = false; })(document.querySelector('[data-vence]'));</script>` : '';
  const cuerpoPagina = `<main>
    <div class="container">
        <p class="no-volver"><a href="noticias.html">Todas las noticias</a></p>${aviso}
            ${nota}
    </div>
    </main>`;

  let salida = html;
  const cambiar = (patron, nuevo, que) => { uno(salida, patron, que); salida = salida.replace(patron, () => nuevo); };
  cambiar(/<title>[\s\S]*?<!-- SEO-META:END -->/, meta, 'el bloque SEO');
  cambiar(/<main>[\s\S]*<\/main>/, cuerpoPagina, 'el contenido');
  // La página vive en /noticia/: los enlaces relativos del menú pasan a la raíz.
  return salida.replace(/\b(href|src)="(?![a-z][a-z0-9+.-]*:|\/|#|")/gi, '$1="/');
}

export function generarNoticias(destino) {
  const html = readFileSync(join(destino, 'noticias.html'), 'utf8');
  const notas = [...html.matchAll(/<article class="no-i" id="([a-z0-9-]+)"([^>]*)>([\s\S]*?)<\/article>/g)];
  mkdirSync(join(destino, 'noticia'), { recursive: true });
  for (const n of notas) writeFileSync(join(destino, 'noticia', `${n[1]}.html`), paginaDeNoticia(html, n, (f) => existsSync(join(destino, f))));
  return notas.map((n) => n[1]);
}

if (process.argv[1]?.endsWith('build-noticias.mjs')) console.log(generarNoticias(process.argv[2] || 'dist_site'));
