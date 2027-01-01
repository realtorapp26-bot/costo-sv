// ============================================================
//  Costo SV — sitemap.xml dinámico
//  Ruta: /sitemap.xml -> vercel.json reescribe a /api/sitemap
//
//  El sitemap anterior era un archivo estático con solo las páginas fijas:
//  cada ficha de propiedad (/propiedad/<slug>) nunca quedaba listada, así
//  que Google dependía de encontrarlas siguiendo links armados por
//  JavaScript en propiedades.html — más lento y menos confiable que tenerlas
//  acá. Credenciales: las mismas "publishable" de api/propiedad.js, públicas
//  por diseño, solo leen lo publicado.
// ============================================================

const SUPA_URL = 'https://iseoyfiteeobzvtfjhoe.supabase.co';
const SUPA_KEY = 'sb_publishable_EWNNEWfk4DjuIGwkrbtx4g_PFMtzhSv';
const SITE_URL = 'https://guerrero-properties.com';

// Propiedades que siguen marcadas como publicadas en la base pero cuya URL
// /propiedad/<slug> NO devuelve la ficha: vercel.json la redirige a otra
// página. Un sitemap con URLs que redirigen hace que Search Console las
// marque como error y gasta rastreo en balde, así que se omiten acá.
// ⚠️ Si se agrega o quita un redirect de /propiedad/... en vercel.json, hay
// que actualizar esta lista; son los dos únicos lugares donde vive el dato.
const SLUGS_REDIRIGIDOS = new Set([
  // La casa contemporánea de Golden Lake se vendió y Walter decidió que todo
  // su tráfico vaya al proyecto (pendiente 10 del estado compartido).
  'new-contemporary-home-for-sale-in-golden-lake-cost',
]);

// file -> priority (mismo criterio que tenía el sitemap.xml estático).
// La portada va como '' porque su URL canónica es el ápex del dominio
// (https://guerrero-properties.com/), no /index.html: son la misma página y
// listar las dos es contenido duplicado.
const PAGINAS_FIJAS = {
  '': 1.0,
  'vender.html': 0.8,
  'comprar.html': 0.8,
  'invertir.html': 0.8,
  'propiedades.html': 0.8,
  'golden-lake.html': 0.9,
  'costo-vida.html': 0.9,
  'sobre-mi.html': 0.6,
  'contacto.html': 0.7,
  'centro-historico.html': 0.5,
  'beach-property-el-salvador.html': 0.9,
  'noticias.html': 0.7,
  'que-casa-comprar-en-el-salvador.html': 0.9,
};

async function propiedadesPublicadas() {
  const url = `${SUPA_URL}/rest/v1/propiedades?select=slug,id,updated_at&publicada=eq.true&order=updated_at.desc`;
  const res = await fetch(url, { headers: { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` } });
  if (!res.ok) return [];
  return res.json();
}

function urlEntry(loc, priority, lastmod) {
  return `  <url><loc>${loc}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}<priority>${priority}</priority></url>`;
}

export default async function handler(req, res) {
  const entradas = Object.entries(PAGINAS_FIJAS).map(([file, priority]) =>
    urlEntry(`${SITE_URL}/${file}`, priority.toFixed(1)),
  );

  try {
    const propiedades = await propiedadesPublicadas();
    for (const p of propiedades) {
      const slug = p.slug || p.id;
      if (SLUGS_REDIRIGIDOS.has(String(slug))) continue;
      const lastmod = p.updated_at ? new Date(p.updated_at).toISOString() : null;
      entradas.push(urlEntry(`${SITE_URL}/propiedad/${slug}`, '0.85', lastmod));
    }
  } catch (err) {
    console.error('sitemap: no se pudieron cargar propiedades', err);
    // Sigue igual con solo las páginas fijas — mejor un sitemap parcial que un 500.
  }

  // Cada noticia tiene su página (build-noticias.mjs). Las vencidas no se listan.
  try {
    const r = await fetch(`${SITE_URL}/noticias.html`);
    const hoy = new Date().toISOString().slice(0, 10);
    for (const [, id, resto, fecha] of (r.ok ? await r.text() : '').matchAll(/<article class="no-i" id="([a-z0-9-]+)"([^>]*)>[\s\S]*?datetime="([0-9-]+)"/g)) {
      const hasta = (resto.match(/data-hasta="([^"]+)"/) || [])[1];
      if (!hasta || hasta >= hoy) entradas.push(urlEntry(`${SITE_URL}/noticia/${id}.html`, '0.6', fecha));
    }
  } catch (err) {
    console.error('sitemap: no se pudieron cargar noticias', err);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entradas.join('\n')}
</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
  res.status(200).send(xml);
}
