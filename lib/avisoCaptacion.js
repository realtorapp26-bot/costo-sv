// Los lunes, por Telegram: dueños guardados en Captación a los que falta
// escribir y a los que toca volver a llamar.
import { avisarTelegram } from './telegram.js';

const SUPA_URL = 'https://iseoyfiteeobzvtfjhoe.supabase.co';
const PANEL = 'https://guerrero-properties.com/panel/captacion';

export function mensajeCaptacion(filas, hoy) {
  const nombre = (f) => `• ${[f.dueno, f.propiedad, f.zona].filter(Boolean).join(' · ')}`;
  const limite = new Date(Date.parse(hoy) - 7 * 864e5).toISOString().slice(0, 10);
  const nuevos = filas.filter((f) => f.estado === 'nuevo');
  const volver = filas.filter((f) => ['contactado', 'visita'].includes(f.estado)
    && (f.proximo ? f.proximo <= hoy : String(f.contactado_at || f.created_at).slice(0, 10) <= limite));
  const bloque = (titulo, l) => (l.length ? `${titulo} (${l.length})\n${l.slice(0, 10).map(nombre).join('\n')}${l.length > 10 ? `\ny ${l.length - 10} más` : ''}\n\n` : '');
  const cuerpo = bloque('Te falta escribirles', nuevos) + bloque('Toca volver a llamar', volver);
  return `🤝 Captación de la semana\n\n${cuerpo || 'No tenés dueños pendientes. Buen día para buscar nuevos: 10 minutos en Encuentra24.\n\n'}${PANEL}`;
}

export async function avisarCaptacion(ahora = new Date()) {
  const local = new Date(ahora.getTime() - 6 * 3600e3); // El Salvador
  if (local.getUTCDay() !== 1) return false;
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!k) return false;
  const r = await fetch(`${SUPA_URL}/rest/v1/captacion?select=dueno,propiedad,zona,estado,proximo,contactado_at,created_at&estado=in.(nuevo,contactado,visita)&order=created_at.asc`,
    { headers: { apikey: k, Authorization: `Bearer ${k}` } });
  if (!r.ok) throw new Error(`captacion ${r.status}`); // la tabla todavía no existe
  return avisarTelegram(mensajeCaptacion(await r.json(), local.toISOString().slice(0, 10)));
}
