// Aviso por Telegram de las noticias que la tarea de la mañana publicó sola,
// para que Walter pueda pedir que se quite alguna. Las marca data-pub.
import { avisarTelegram } from './telegram.js';

const PAGINA = 'https://guerrero-properties.com/noticias.html';

export function noticiasDelDia(html, dia) {
  return [...String(html).matchAll(/<article class="no-i"([^>]*)>[\s\S]*?<h3>([\s\S]*?)<\/h3>/g)]
    .filter(([, atr]) => atr.includes(`data-pub="${dia}"`))
    .map(([, atr, titulo]) => ({ id: (atr.match(/id="([^"]+)"/) || [])[1] || '', titulo: titulo.replace(/<[^>]+>/g, '').trim() }));
}

export async function avisarNoticias() {
  const r = await fetch(PAGINA);
  if (!r.ok) throw new Error('noticias.html ' + r.status);
  const dia = new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10); // El Salvador
  const nuevas = noticiasDelDia(await r.text(), dia);
  if (nuevas.length) {
    await avisarTelegram('📰 Noticias publicadas hoy en tu web:\n\n'
      + nuevas.map((n) => `• ${n.titulo}\n  https://guerrero-properties.com/noticia/${n.id}.html`).join('\n\n')
      + '\n\nSi alguna no te gusta, pedile a Claude que la quite.');
  }
  return nuevas.length;
}
