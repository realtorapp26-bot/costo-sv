// ============================================================
//  Costo SV — Listados de propiedades en HTML real (se corre al compilar)
//
//  EL PROBLEMA QUE RESUELVE
//  propiedades.html y golden-lake.html armaban la lista entera con
//  JavaScript, pidiéndole las filas a Supabase desde el navegador. O sea
//  que el HTML que entrega el servidor traía CERO enlaces a /propiedad/...
//  Un buscador que no ejecuta JavaScript (y los asistentes de IA casi nunca
//  lo ejecutan) veía dos páginas vacías, y las 99 fichas solo se descubrían
//  por el sitemap.
//
//  QUÉ HACE
//  Lo corre build-static.mjs después de copiar el sitio a dist_site/, y
//  escribe dentro de esos dos archivos COPIADOS (nunca sobre el repo):
//    - propiedades.html -> las 12 tarjetas de la primera página + un índice
//      completo por departamento al pie, con todas las fichas publicadas.
//    - golden-lake.html -> las tarjetas del inventario de Golden Lake.
//  El JavaScript de cada página sigue existiendo y manda: en cuanto carga,
//  reemplaza esto por la versión en vivo (precios de hoy, filtros, paginado).
//  Esto es lo que ve quien NO ejecuta JavaScript.
//
//  POR QUÉ EN EL BUILD Y NO EN EL REPO
//  Si el HTML generado se guardara en el repo, cada propiedad que Walter
//  publica desde el panel dejaría el archivo desactualizado y haría un diff
//  de 99 tarjetas. En el build se regenera en cada despliegue, y mientras no
//  haya despliegue el sitemap (que sí es dinámico) cubre las fichas nuevas.
//
//  SI SUPABASE NO CONTESTA el build NO falla: las páginas quedan tal cual
//  estaban (tarjetas fantasma / "Cargando...") y el sitio se publica igual.
//  Un sitio sin el agregado estático es mucho mejor que un deploy caído.
//
//  Correr suelto para probar:  node build-listado.mjs dist_site
// ============================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { precioFmt, areaFmt, tipoFmt } from './lib/formato.js';
import { altFoto, direccionPartes } from './lib/fichaSeo.js';
import { imgOpt } from './api/propiedad.js';
import './buscador.js'; // deja globalThis.BuscadorGP
import './portada.js'; // deja globalThis.PortadaGP
import './playa-en.js'; // deja globalThis.PlayaEN
import './guias.js'; // deja globalThis.GuiasGP

const B = globalThis.BuscadorGP;

const SUPA_URL = 'https://iseoyfiteeobzvtfjhoe.supabase.co';
const SUPA_KEY = 'sb_publishable_EWNNEWfk4DjuIGwkrbtx4g_PFMtzhSv';

// Mismo número que `data-por-pagina` en propiedades.html: lo que entra en la
// primera página del paginador.
const POR_PAGINA = 12;

const FOTO_RESPALDO = 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80';

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// Mismo orden que usa propiedades.html en el navegador: primero las
// captaciones propias de Walter, después las más nuevas.
const CAMPOS = 'id,slug,titulo,precio,ubicacion,categoria,habitaciones,banos,m2,'
  + 'fotos,tipo_contrato,tipo_propiedad_detalle,captacion_propia,video_url,created_at';
const ORDEN = 'captacion_propia.desc.nullslast,orden.asc.nullslast,created_at.desc';

async function traerPublicadas() {
  const url = `${SUPA_URL}/rest/v1/propiedades?select=${CAMPOS}&publicada=eq.true&order=${ORDEN}`;
  const res = await fetch(url, {
    headers: { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` },
  });
  if (!res.ok) throw new Error(`Supabase respondió ${res.status}`);
  // Mismas correcciones que en el navegador (p. ej. la casa en preventa).
  return (await res.json()).map((p) => { const x = B.indexar(p); return { ...x.p, tipo_contrato: x.op }; });
}

function ficha(p) {
  return B.ficha(p);
}

// Tarjeta estática. Mismas clases que la que arma el navegador, para que se
// vea igual, pero SIN el carrusel, el visor de fotos ni el botón de WhatsApp:
// esos tres necesitan JavaScript, y un botón que no hace nada es peor que no
// tenerlo. Quien tenga JavaScript recibe la tarjeta completa un instante
// después; quien no, recibe el enlace a la ficha, que es lo que importa.
function tarjeta(p, i) {
  const fotos = (Array.isArray(p.fotos) && p.fotos.length) ? p.fotos : [FOTO_RESPALDO];
  const url = ficha(p);
  const meta = [
    p.habitaciones ? `<span><i class="fas fa-bed"></i> ${esc(p.habitaciones)} Hab</span>` : '',
    p.banos ? `<span><i class="fas fa-bath"></i> ${esc(p.banos)} Baños</span>` : '',
    p.m2 ? `<span><i class="fas fa-vector-square"></i> ${esc(areaFmt(p.m2))}</span>` : '',
  ].filter(Boolean).join('');
  // La primera foto de la primera tarjeta es el LCP de la página: se pide sin
  // `loading="lazy"` para que el navegador la empiece a bajar enseguida.
  const prioridad = i === 0
    ? ' fetchpriority="high" decoding="async"'
    : ' loading="lazy" decoding="async"';

  return `<div class="prop-card" id="${esc(p.slug || p.id)}">
                    <div class="prop-img">
                        <span class="prop-badge">${esc(tipoFmt(p.tipo_propiedad_detalle))}</span>
                        ${p.tipo_contrato ? `<span class="prop-badge-estado">${esc(p.tipo_contrato)}</span>` : ''}
                        ${p.video_url ? '<span class="prop-badge-video"><i class="fas fa-play"></i> Video</span>' : ''}
                        ${p.captacion_propia ? '<span class="prop-badge-directo" title="Walter representa directamente al propietario"><i class="fas fa-star"></i> Trato directo</span>' : ''}
                        <img${prioridad} src="${esc(imgOpt(fotos[0], 600, 70))}" alt="${esc(altFoto(p, 1))}">
                    </div>
                    <div class="prop-content">
                        <h3 class="prop-title"><a href="${esc(url)}" style="color: inherit; text-decoration: none;">${esc(p.titulo)}</a></h3>
                        ${p.ubicacion ? `<p class="prop-ubicacion"><i class="fas fa-location-dot"></i> ${esc(p.ubicacion)}</p>` : ''}
                        <div class="prop-meta">${meta}</div>
                        <div class="prop-footer">
                            <div class="prop-price-label">Precio</div>
                            <div class="prop-price">${esc(precioFmt(p.precio, p.tipo_contrato))}</div>
                        </div>
                        <a href="${esc(url)}" class="btn btn-gold" style="width: 100%;">Ver ficha completa</a>
                    </div>
                </div>`;
}

// Índice completo agrupado por departamento. Los que no nombran departamento
// en `ubicacion` van juntos al final bajo "Otras zonas" — no se les adivina
// uno.
function indicePorZona(propiedades) {
  const grupos = new Map();
  for (const p of propiedades) {
    const { region } = direccionPartes(p.ubicacion);
    const clave = region || 'Otras zonas';
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(p);
  }
  const ordenados = [...grupos.entries()].sort((a, b) => {
    if (a[0] === 'Otras zonas') return 1;
    if (b[0] === 'Otras zonas') return -1;
    return b[1].length - a[1].length || a[0].localeCompare(b[0], 'es');
  });

  const bloques = ordenados.map(([zona, lista]) => {
    const items = lista.map((p) => {
      const precio = precioFmt(p.precio, p.tipo_contrato);
      return `<li><a href="${esc(ficha(p))}">${esc(p.titulo)}</a>`
        + (precio ? ` <span class="indice-precio">${esc(precio)}</span>` : '')
        + '</li>';
    }).join('\n                        ');
    return `<div class="indice-zona">
                    <h3>${esc(zona)} <span class="indice-cuenta">${lista.length}</span></h3>
                    <ul>
                        ${items}
                    </ul>
                </div>`;
  }).join('\n                ');

  return `<section class="indice-propiedades" aria-labelledby="indice-titulo">
                <h2 id="indice-titulo">Todas las propiedades publicadas, por zona</h2>
                <p class="indice-bajada">${propiedades.length} fichas disponibles hoy. Tocá cualquiera para ver fotos, medidas y precio.</p>
                ${bloques}
            </section>`;
}

// Hoja de estilo del índice. Va en línea (y una sola vez) porque styles.css es
// compartido por todo el sitio y esto solo lo usa propiedades.html.
const ESTILO_INDICE = `<style>
        .indice-propiedades { margin-top: 70px; padding-top: 40px; border-top: 1px solid var(--border); }
        .indice-propiedades h2 { font-family: 'Playfair Display', serif; font-size: 1.6rem; margin-bottom: 6px; }
        .indice-bajada { color: var(--text-light); font-size: 0.95rem; margin-bottom: 28px; }
        .indice-zona { margin-bottom: 26px; break-inside: avoid; }
        .indice-zona h3 { font-size: 1rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--primary); margin-bottom: 10px; }
        .indice-cuenta { display: inline-block; background: var(--bg-alt); color: var(--text-light); border-radius: 999px; font-size: 0.75rem; padding: 1px 8px; margin-left: 6px; letter-spacing: 0; }
        .indice-zona ul { list-style: none; padding: 0; margin: 0; columns: 320px 3; column-gap: 32px; }
        .indice-zona li { margin-bottom: 7px; line-height: 1.45; font-size: 0.92rem; break-inside: avoid; }
        .indice-zona a { color: var(--text); text-decoration: none; border-bottom: 1px solid transparent; }
        .indice-zona a:hover { color: var(--accent); border-bottom-color: var(--accent); }
        .indice-precio { color: var(--text-light); font-size: 0.85rem; white-space: nowrap; }
    </style>`;

// Reemplaza lo que haya entre dos marcadores. Idempotente: se puede correr
// mil veces sobre el mismo archivo.
function ultimasNoticias(html, cuantas = 3) {
  const hoy = new Date().toISOString().slice(0, 10);
  return [...html.matchAll(/<article class="no-i" id="([^"]+)"([^>]*)>([\s\S]*?)<\/article>/g)]
    .map(([, id, resto, c]) => ({ id, hasta: (resto.match(/data-hasta="([^"]+)"/) || [])[1], fecha: c.match(/datetime="([^"]+)"/)[1], foto: (c.match(/<img [^>]*src="(assets\/noticias\/[a-z0-9-]+\.webp)"/) || [])[1], tiempo: c.match(/<time[\s\S]*?<\/time>/)[0], titulo: c.match(/<h3>([\s\S]*?)<\/h3>/)[1], paraVos: (c.match(/<b>Para vos:<\/b>\s*([^.]*\.)/) || [])[1] || '' }))
    .filter((n) => !n.hasta || n.hasta >= hoy)
    .sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, cuantas)
    .map((n) => `<a href="noticias.html#${n.id}"${n.hasta ? ` data-hasta="${n.hasta}"` : ''}>${n.foto ? `<img src="${n.foto}" alt="" width="960" height="600" loading="lazy" decoding="async">` : ''}${n.tiempo}<strong>${n.titulo}</strong><span>${n.paraVos.replace(/^./, (x) => x.toUpperCase())}</span></a>`).join('');
}

function entreMarcas(html, marca, contenido) {
  const ini = `<!-- ${marca}:START -->`;
  const fin = `<!-- ${marca}:END -->`;
  const a = html.indexOf(ini);
  const b = html.indexOf(fin);
  if (a === -1 || b === -1 || b < a) return null;
  return html.slice(0, a + ini.length) + contenido + html.slice(b);
}

function esDeGoldenLake(p) {
  const texto = `${p.titulo || ''} ${p.ubicacion || ''} ${p.slug || ''}`.toLowerCase();
  return /golden\s*-?\s*lake/.test(texto);
}

export async function generarListados(destino) {
  const propiedades = await traerPublicadas();
  if (!propiedades.length) throw new Error('Supabase devolvió 0 propiedades publicadas');
  const hechos = [];

  // ---- propiedades.html ----
  const rutaProps = join(destino, 'propiedades.html');
  if (existsSync(rutaProps)) {
    let html = readFileSync(rutaProps, 'utf8');
    // Mismo orden que muestra el navegador (interes() en buscador.js).
    const B = globalThis.BuscadorGP;
    const primeras = B.ordenar(propiedades.map(B.indexar)).slice(0, POR_PAGINA).map((x) => propiedades.find((p) => p.id === x.p.id))
      .map((p, i) => tarjeta(p, i)).join('\n                ');
    let salida = entreMarcas(html, 'LISTADO', '\n                ' + primeras + '\n            ');
    if (!salida) throw new Error('propiedades.html: faltan los marcadores LISTADO');
    salida = entreMarcas(salida, 'INDICE', '\n            ' + ESTILO_INDICE
      + '\n            ' + indicePorZona(propiedades) + '\n            ');
    if (!salida) throw new Error('propiedades.html: faltan los marcadores INDICE');
    writeFileSync(rutaProps, salida);
    hechos.push(`propiedades.html: ${Math.min(POR_PAGINA, propiedades.length)} tarjetas + índice con ${propiedades.length} fichas`);
  }

  // ---- index.html (portada) ----
  const rutaInicio = join(destino, 'index.html');
  if (existsSync(rutaInicio)) {
    let html = readFileSync(rutaInicio, 'utf8');
    const partes = globalThis.PortadaGP.armar(propiedades, { img: imgOpt, precio: precioFmt, area: areaFmt });
    for (const [clave, contenido] of Object.entries(partes)) {
      html = entreMarcas(html, 'P-' + clave.toUpperCase(), contenido);
      if (!html) throw new Error('index.html: falta el marcador P-' + clave.toUpperCase());
    }
    // Las 3 noticias más nuevas salen de noticias.html: al agregar una ahí, la portada se actualiza sola.
    const rutaNoticias = join(destino, 'noticias.html');
    if (existsSync(rutaNoticias)) {
      html = entreMarcas(html, 'P-NOTICIAS', ultimasNoticias(readFileSync(rutaNoticias, 'utf8')));
      if (!html) throw new Error('index.html: falta el marcador P-NOTICIAS');
    }
    writeFileSync(rutaInicio, html);
    hechos.push(`index.html: portada con ${propiedades.length} propiedades`);
  }

  // ---- beach-property-el-salvador.html (inglés) ----
  const rutaPlaya = join(destino, 'beach-property-el-salvador.html');
  if (existsSync(rutaPlaya)) {
    let html = readFileSync(rutaPlaya, 'utf8');
    const partes = globalThis.PlayaEN.armar(propiedades, { img: imgOpt, precio: precioFmt, sitio: 'https://guerrero-properties.com' });
    for (const [clave, contenido] of Object.entries(partes)) {
      html = entreMarcas(html, 'BE-' + clave.toUpperCase(), contenido);
      if (!html) throw new Error('beach-property-el-salvador.html: falta el marcador BE-' + clave.toUpperCase());
    }
    writeFileSync(rutaPlaya, html);
    hechos.push(`beach-property-el-salvador.html: ${partes.cuenta}`);
  }

  // ---- que-casa-comprar-en-el-salvador.html (guía por presupuesto) ----
  const rutaGuia = join(destino, 'que-casa-comprar-en-el-salvador.html');
  if (existsSync(rutaGuia)) {
    let html = readFileSync(rutaGuia, 'utf8');
    const partes = globalThis.GuiasGP.armar(propiedades, { img: imgOpt, precio: precioFmt, area: areaFmt, sitio: 'https://guerrero-properties.com' });
    for (const [clave, contenido] of Object.entries(partes)) {
      html = entreMarcas(html, 'G-' + clave.toUpperCase(), contenido);
      if (!html) throw new Error('que-casa-comprar-en-el-salvador.html: falta el marcador G-' + clave.toUpperCase());
    }
    writeFileSync(rutaGuia, html);
    hechos.push(`que-casa-comprar-en-el-salvador.html: ${partes.r1n} | ${partes.r2n} | ${partes.r3n}`);
  }

  // ---- golden-lake.html ----
  const rutaGL = join(destino, 'golden-lake.html');
  if (existsSync(rutaGL)) {
    const html = readFileSync(rutaGL, 'utf8');
    const delProyecto = propiedades.filter(esDeGoldenLake);
    const cuerpo = delProyecto.length
      ? delProyecto.map((p, i) => tarjeta(p, i)).join('\n                ')
      : '<div class="gl-empty-inventario">Estamos actualizando las unidades disponibles — escribinos y te avisamos apenas haya disponibilidad.</div>';
    const salida = entreMarcas(html, 'LISTADO-GL', '\n                ' + cuerpo + '\n            ');
    if (!salida) throw new Error('golden-lake.html: faltan los marcadores LISTADO-GL');
    writeFileSync(rutaGL, salida);
    hechos.push(`golden-lake.html: ${delProyecto.length} tarjetas de Golden Lake`);
  }

  return hechos;
}

// Permite correrlo suelto: node build-listado.mjs [carpeta]
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('build-listado.mjs')) {
  const destino = process.argv[2] || 'dist_site';
  try {
    const hechos = await generarListados(destino);
    for (const h of hechos) console.log('  ✅ ' + h);
  } catch (err) {
    console.error('  ⚠️  ' + err.message);
    process.exitCode = 1;
  }
}
