// ============================================================
//  Costo SV — Inyector de SEO (OG/Twitter/canonical/favicon/JSON-LD)
//  Idempotente. El dominio sale de SITE_URL en config.js (fuente única):
//  se arma el bloque con %%SITE_URL%% y se resuelve al insertarlo.
//  SOLO datos verificados. Excluye 404.html.
//  Correr:  node build-seo.mjs
// ============================================================
import { readFileSync, writeFileSync } from 'node:fs';

const SITE = (readFileSync(new URL('./config.js', import.meta.url), 'utf8')
  .match(/SITE_URL:\s*['"]([^'"]*)['"]/) || [])[1]?.trim() || '';
if (!SITE) {
  console.error('❌ SITE_URL está vacío en config.js — definí el dominio antes de generar el SEO.');
  process.exit(1);
}

const BIZ = {
  name: 'Walter Guerrero',
  jobTitle: 'Agente Inmobiliario',
  affiliation: 'RE/MAX Elite',
  telephone: '+503 7038-1376',
  email: 'walter.guerrero@remax.com.sv',
  siteName: 'Walter Guerrero · RE/MAX Elite',
  ogImage: '%%SITE_URL%%/assets/walter-guerrero-retocada.png',
  sameAs: [
    'https://www.youtube.com/@WalterGuerreroSV',
    'https://www.instagram.com/walter.guerrero_remax/',
    'https://www.facebook.com/profile.php?id=61556364535348',
    'https://www.tiktok.com/@walter.realtor2',
  ],
  // Las zonas donde de verdad hay propiedades publicadas (contadas sobre la
  // tabla `propiedades`), no una lista de deseos. Antes era el string
  // "El Salvador" a secas, que no le dice a un buscador que este agente
  // trabaja Costa del Sol o la Ruta de las Flores.
  areasServidas: [
    'El Salvador', 'San Salvador', 'La Libertad', 'Sonsonate', 'La Paz',
    'Costa del Sol', 'Golden Lake', 'Ruta de las Flores', 'Chalatenango',
    'Ahuachapán', 'Santa Ana',
  ],
  // Confirmado por Walter el 2026-12-10. La direccion de la oficina NO se
  // publica (pidio dejarla fuera): el sitio solo dice "San Salvador, previa
  // cita", y poner una calle aqui seria publicar un dato que la pagina no
  // respalda.
  horario: ['Mo-Fr 08:00-17:00', 'Sa 08:00-12:00'],
};

// La portada canonica es el apex (https://guerrero-properties.com/), no
// /index.html: son la misma pagina con dos direcciones, y hasta hoy el
// canonical apuntaba a la version con archivo.
const rutaDe = (file) => (file === 'index.html' ? '' : file);

// file -> etiqueta corta para el breadcrumb (index no lleva breadcrumb)
const PAGES = {
  'index.html': null,
  'vender.html': 'Vender',
  'comprar.html': 'Comprar',
  'invertir.html': 'Invertir',
  'propiedades.html': 'Propiedades',
  'golden-lake.html': 'Golden Lake',
  'centro-historico.html': 'Centro Histórico',
  'beach-property-el-salvador.html': 'Beach property',
  'noticias.html': 'Noticias y guías',
  'que-casa-comprar-en-el-salvador.html': 'Qué casa comprar según tu presupuesto',
  'costo-vida.html': 'Costo de Vida',
  'sobre-mi.html': 'Sobre mí',
  'contacto.html': 'Contacto',
  'privacidad.html': 'Política de Privacidad',
};

// Foto propia al compartir el link (WhatsApp, Facebook). Sin entrada acá,
// la página usa la foto de Walter (BIZ.ogImage): hoy solo Contacto y Sobre mí.
const OG_IMAGEN = {
  'index.html': '%%SITE_URL%%/assets/compartir/inicio.jpg',
  'privacidad.html': '%%SITE_URL%%/assets/compartir/inicio.jpg',
  'propiedades.html': '%%SITE_URL%%/assets/compartir/propiedades.jpg',
  'comprar.html': '%%SITE_URL%%/assets/compartir/comprar.jpg',
  'vender.html': '%%SITE_URL%%/assets/compartir/vender.jpg',
  'invertir.html': '%%SITE_URL%%/assets/compartir/invertir.jpg',
  'noticias.html': '%%SITE_URL%%/assets/compartir/noticias.jpg',
  'costo-vida.html': '%%SITE_URL%%/assets/compartir/costo-vida.jpg',
  'centro-historico.html': '%%SITE_URL%%/assets/compartir/centro-historico.jpg',
  'beach-property-el-salvador.html': '%%SITE_URL%%/assets/golden-lake/portada-casa.jpg',
  'que-casa-comprar-en-el-salvador.html': '%%SITE_URL%%/assets/golden-lake/portada-casa.jpg',
  'golden-lake.html': '%%SITE_URL%%/assets/golden-lake/portada-casa.jpg',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const rx = (t) => (t.match(/<title>([^<]*)<\/title>/) || [])[1]?.trim().replace(/&amp;/g, '&') || '';
const rd = (t) => (t.match(/<meta name="description" content="([^"]*)"/) || [])[1]?.trim() || '';

// Páginas en inglés: idioma correcto al compartir y en los datos para Google.
const EN_INGLES = new Set(['beach-property-el-salvador.html', 'centro-historico.html']);

// Guías: fecha de publicación y de última edición (cambiar `editado` al corregir el texto).
const GUIAS = {
  'que-casa-comprar-en-el-salvador.html': { publicado: '2026-12-18', editado: '2026-12-18' },
};

function jsonld(file, title, desc, label) {
  const graph = [
    { '@type': 'WebSite', '@id': '%%SITE_URL%%/#website', url: '%%SITE_URL%%/',
      name: BIZ.siteName, inLanguage: 'es', publisher: { '@id': '%%SITE_URL%%/#agent' } },
    { '@type': 'RealEstateAgent', '@id': '%%SITE_URL%%/#agent',
      name: `${BIZ.name} — ${BIZ.affiliation}`, url: '%%SITE_URL%%/',
      image: BIZ.ogImage, telephone: BIZ.telephone, email: BIZ.email,
      // Walter no es una inmobiliaria suelta: es asociado de RE/MAX Elite, y
      // eso hay que decirlo en los datos y no solo en el logo.
      parentOrganization: { '@type': 'RealEstateAgent', name: BIZ.affiliation },
      memberOf: { '@type': 'RealEstateAgent', name: BIZ.affiliation },
      areaServed: BIZ.areasServidas.map((n) => ({ '@type': 'Place', name: n })),
      openingHours: BIZ.horario,
      sameAs: BIZ.sameAs,
      employee: { '@type': 'Person', name: BIZ.name, jobTitle: BIZ.jobTitle, worksFor: BIZ.affiliation } },
  ];
  if (label) {
    graph.push({ '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: EN_INGLES.has(file) ? 'Home' : 'Inicio', item: '%%SITE_URL%%/' },
      { '@type': 'ListItem', position: 2, name: label, item: `%%SITE_URL%%/${file}` },
    ]});
  }
  if (EN_INGLES.has(file)) {
    graph.push({ '@type': 'WebPage', '@id': `%%SITE_URL%%/${file}#page`, url: `%%SITE_URL%%/${file}`, name: title, description: desc, inLanguage: 'en', isPartOf: { '@id': '%%SITE_URL%%/#website' } });
  }
  if (GUIAS[file]) {
    graph.push({ '@type': 'Article', '@id': `%%SITE_URL%%/${file}#articulo`, headline: title, description: desc, image: OG_IMAGEN[file] || BIZ.ogImage, inLanguage: 'es',
      datePublished: GUIAS[file].publicado, dateModified: GUIAS[file].editado, mainEntityOfPage: `%%SITE_URL%%/${file}`,
      author: { '@type': 'Person', name: BIZ.name, jobTitle: BIZ.jobTitle, url: '%%SITE_URL%%/sobre-mi.html' }, publisher: { '@id': '%%SITE_URL%%/#agent' } });
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
}

function bloque(file, title, desc, label) {
  const t = esc(title), d = esc(desc);
  return `    <!-- SEO-META:START (generado por build-seo.mjs — no editar a mano) -->
    <meta name="robots" content="index, follow">
    <link rel="canonical" href="%%SITE_URL%%/${rutaDe(file)}">
    <meta property="og:type" content="${GUIAS[file] ? 'article' : 'website'}">
    <meta property="og:site_name" content="${esc(BIZ.siteName)}">
    <meta property="og:locale" content="${EN_INGLES.has(file) ? 'en_US' : 'es_SV'}">
    <meta property="og:title" content="${t}">
    <meta property="og:description" content="${d}">
    <meta property="og:url" content="%%SITE_URL%%/${rutaDe(file)}">
    <meta property="og:image" content="${OG_IMAGEN[file] || BIZ.ogImage}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${t}">
    <meta name="twitter:description" content="${d}">
    <meta name="twitter:image" content="${OG_IMAGEN[file] || BIZ.ogImage}">
    <meta name="theme-color" content="#0f172a">
    <link rel="icon" href="favicon.svg?v=2" type="image/svg+xml">
    <link rel="apple-touch-icon" href="apple-touch-icon.png">
    <script type="application/ld+json">${jsonld(file, title, desc, label)}</script>
    <!-- SEO-META:END -->`;
}

let hechos = 0;
for (const [file, label] of Object.entries(PAGES)) {
  let html = readFileSync(new URL('./' + file, import.meta.url), 'utf8');
  const title = rx(html), desc = rd(html);
  if (!title || !desc) { console.warn(`⚠️  ${file}: falta title o description, se omite`); continue; }
  // idempotencia: quitar bloque previo si existe
  html = html.replace(/[ \t]*<!-- SEO-META:START[\s\S]*?<!-- SEO-META:END -->\n?/, '');
  // insertar justo después de la línea de <meta name="description" ...>
  const seo = bloque(file, title, desc, label).replaceAll('%%SITE_URL%%', SITE);
  // Con función y no con texto: un "$100" en el título se leería como "grupo 1".
  html = html.replace(/<meta name="description"[^>]*>\n/, (m) => m + seo + '\n');
  writeFileSync(new URL('./' + file, import.meta.url), html);
  hechos++;
}
console.log(`✅ SEO inyectado en ${hechos} páginas (404.html excluido a propósito).`);
