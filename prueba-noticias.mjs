// Control de sensatez de noticias.html. Correr: node prueba-noticias.mjs (no usa red)
// Lo usa la tarea diaria que publica sola: si algo de acá falla, NO se publica.
import { existsSync, readFileSync } from 'node:fs';
const html = readFileSync(new URL('./noticias.html', import.meta.url), 'utf8');
const errores = [];
const hoy = new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10); // hora de El Salvador
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const FUENTES = /(^|\.)(elsalvador\.com|diarioelsalvador\.com|laprensagrafica\.com|elmundo\.sv|infobae\.com|lapagina\.com\.sv|elsalvadornow\.org|revistaeyn\.com|bloomberglinea\.com|forbescentroamerica\.com|forbes\.com|reuters\.com|apnews\.com|efe\.com|estrategiaynegocios\.net|elfaro\.net|elsalvadorgram\.com|bancomundial\.org|worldbank\.org|iadb\.org|imf\.org|caf\.com|casalco\.org\.sv|gob\.sv|asamblea\.gob\.sv|bcr\.gob\.sv|opamss\.org\.sv|fsv\.gob\.sv|cnr\.gob\.sv)$/;
const PROHIBIDO = /ganancia (segura|garantizada)|sin riesgo|garantizad[oa]|urgente|última oportunidad|no te lo pierdas|bitcoin sube|criptomoneda|voten|\bvot[aá] por\b/i;
const notas = [...html.matchAll(/<article class="no-i"([^>]*)>([\s\S]*?)<\/article>/g)];
if (!notas.length) errores.push('no hay noticias');
const ids = new Set(); const links = new Set(); let anterior = '9999';
for (const [, atr, entero] of notas) {
  // La foto va primero y sale del banco propio (assets/noticias): las de los periódicos tienen dueño.
  const FOTO = /<figure><img src="(assets\/noticias\/[a-z0-9-]+\.webp)" alt="([^"]{10,120})" width="960" height="600" loading="lazy" decoding="async"><figcaption>Imagen ilustrativa<\/figcaption><\/figure>/;
  const foto = entero.match(FOTO);
  const c = entero.replace(FOTO, '');
  const h3 = (c.match(/<h3>([\s\S]*?)<\/h3>/) || [])[1] || '';
  const e = (m) => errores.push(`"${h3.slice(0, 50)}": ${m}`);
  const id = (atr.match(/id="([a-z0-9-]+)"/) || [])[1];
  const hasta = (atr.match(/data-hasta="([^"]*)"/) || [])[1];
  if (!id) e('falta id'); else if (ids.has(id)) e('id repetido'); else ids.add(id);
  const pub = (atr.match(/data-pub="([^"]*)"/) || [])[1];
  if (pub !== undefined && (!/^\d{4}-\d{2}-\d{2}$/.test(pub) || pub > hoy)) e('data-pub mal escrito o futuro');
  if (hasta !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(hasta)) e('data-hasta mal escrito');
  if (h3.length < 20 || h3.length > 130) e('título de ' + h3.length + ' letras (20 a 130)');
  const t = c.match(/<time datetime="(\d{4})-(\d{2})-(\d{2})">([^<]+)<\/time>/);
  if (!t) e('falta la fecha'); else {
    const f = `${t[1]}-${t[2]}-${t[3]}`;
    if (f > hoy) e('fecha futura ' + f);
    if (t[4] !== `${Number(t[3])} de ${MESES[t[2] - 1]} de ${t[1]}`) e('la fecha visible no coincide');
    if (f > anterior) e('va fuera de orden: la más nueva arriba');
    anterior = f;
  }
  const ps = [...c.matchAll(/<p(?: class="[^"]*")?>([\s\S]*?)<\/p>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
  if (!foto) e('falta la foto, o no tiene el formato exacto'); else if (!existsSync(new URL('./' + foto[1], import.meta.url))) e('no existe la foto ' + foto[1]);
  const an = ps.find((p) => /^Análisis: ?\S/.test(p)) || '';
  if (an.length < 120 || an.length > 600) e('el análisis tiene ' + an.length + ' letras (120 a 600)');
  if (!ps.some((p) => /^Para vos: ?\S/.test(p))) e('falta "Para vos:"');
  if (!ps[0] || ps[0].length < 80 || ps[0].length > 700) e('la nota tiene ' + (ps[0] || '').length + ' letras (80 a 700)');
  const l = (c.match(/<p class="no-f">[\s\S]*?href="([^"]+)"/) || [])[1];
  if (!l) e('falta la fuente'); else {
    let u; try { u = new URL(l); } catch (_) { u = null; }
    if (!u || u.protocol !== 'https:' || !FUENTES.test(u.hostname)) e('fuente no aprobada: ' + l);
    if (links.has(l)) e('fuente repetida'); links.add(l);
  }
  if (PROHIBIDO.test(c)) e('frase prohibida: ' + c.match(PROHIBIDO)[0]);
  if (/<(script|iframe|img|form|style)\b|\son\w+=/i.test(c)) e('código no permitido');
}
const { noticiasDelDia } = await import('./lib/avisoNoticias.js');
if (noticiasDelDia('<article class="no-i" id="a" data-pub="2026-12-31"><h3>Hola</h3></article><article class="no-i" id="b"><h3>No</h3></article>', '2026-12-31').map((n) => n.id + n.titulo).join() !== 'aHola') errores.push('el aviso de Telegram no encuentra las notas del día');
if (errores.length) { console.error('❌ Noticias:\n' + errores.join('\n')); process.exit(1); }
console.log(`✅ Noticias: ${notas.length} revisadas, todo bien`);
