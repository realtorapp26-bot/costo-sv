// GET /api/traducir?l=fr&p=/comprar.html -> { textos: { "original": "traducido" } }
// Ver lib/traducir.js. Solo acepta páginas que existen y ningún otro
// parámetro: uno de más se saltaría la copia guardada del CDN.
import { IDIOMAS, paginaValida, traduccionesDe } from '../lib/traducir.js';

export const config = { maxDuration: 120 };

export default async function handler(req, res) {
  const q = req.query || {};
  const l = String(q.l || '');
  const p = String(q.p || '');
  if (req.method !== 'GET' || !Object.hasOwn(IDIOMAS, l) || !paginaValida(p) || Object.keys(q).length !== 2) {
    res.status(400).json({ error: 'Pedido no válido' });
    return;
  }
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!apiKey || !serviceKey) { res.status(500).json({ error: 'Falta configuración' }); return; }
  try {
    const r = await traduccionesDe(p, l, { apiKey, serviceKey });
    if (r.estado !== 200) { res.status(r.estado).json({ error: 'No se pudo leer la página' }); return; }
    res.setHeader('Cache-Control', r.completa ? 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400' : 'no-store');
    res.status(200).json({ textos: r.mapa, completa: r.completa });
  } catch (e) {
    console.error('api/traducir:', p, l, e);
    res.status(502).json({ error: 'No se pudo traducir' });
  }
}
