// Corazones ("me gusta") de noticias.html. La tabla no tiene ninguna política
// pública: solo se toca desde acá con service_role. No guarda quién lo dio.
const SUPA_URL = 'https://iseoyfiteeobzvtfjhoe.supabase.co';
const PAGINA = 'https://guerrero-properties.com/noticias.html';
const cab = (k) => ({ apikey: k, Authorization: `Bearer ${k}`, 'Content-Type': 'application/json' });

let publicadas = { ids: new Set(), hasta: 0 };
async function existe(id) {
  if (publicadas.ids.has(id)) return true;
  if (Date.now() < publicadas.hasta) return false;
  const r = await fetch(PAGINA);
  if (!r.ok) throw new Error('noticias.html ' + r.status);
  publicadas = { ids: new Set([...(await r.text()).matchAll(/<article class="no-i" id="([a-z0-9-]+)"/g)].map((m) => m[1])), hasta: Date.now() + 60_000 };
  return publicadas.ids.has(id);
}

export async function leerMeGusta(serviceKey) {
  const r = await fetch(`${SUPA_URL}/rest/v1/noticias_me_gusta?select=id,total`, { headers: cab(serviceKey) });
  if (!r.ok) throw new Error(await r.text());
  return Object.fromEntries((await r.json()).map((f) => [f.id, f.total]));
}

export async function darMeGusta({ me_gusta: id, quitar }, serviceKey) {
  if (typeof id !== 'string' || !/^[a-z0-9-]{3,90}$/.test(id) || !(await existe(id))) throw Object.assign(new Error('noticia desconocida'), { estado: 404 });
  const r = await fetch(`${SUPA_URL}/rest/v1/rpc/me_gusta_noticia`, {
    method: 'POST', headers: cab(serviceKey), body: JSON.stringify({ p_id: id, p_suma: quitar === true ? -1 : 1 }),
  });
  if (!r.ok) throw new Error(await r.text());
  return { total: await r.json() };
}
