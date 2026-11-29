// ============================================================
//  Costo SV — Leer UN borrador de carta de oferta, por su id exacto
//
//  POR QUÉ EXISTE
//  `oferta_borradores` se podía LEER con la clave pública, sin sesión: un
//  GET a /rest/v1/oferta_borradores?select=* devolvía la lista completa con
//  la dirección del inmueble, el precio de lista, las condiciones del dueño
//  y la forma de pago. La política "to anon" fue deliberada el 2026-10-22
//  (carta-oferta.html no tiene login y el desplegable tenía que leerse sin
//  sesión), pero después la tabla creció de 6 a 16 columnas y el diseño
//  original -- "solo campos reusables, nunca datos de un caso" -- dejó de
//  cumplirse.
//
//  La diferencia que arregla el problema es LISTAR vs LEER UNO:
//    - El agente necesita la LISTA para el desplegable -> ahora la pide con
//      su sesión de Supabase (la política pasa a "to authenticated").
//    - El cliente solo necesita EL SUYO, y su link ya trae el id
//      (?borrador=<id>) -> lo pide por acá, con service_role.
//  Así nadie puede enumerar los borradores sin sesión, y los dos flujos
//  siguen funcionando igual que antes para quien los usa.
//
//  Exige que el id sea un UUID bien formado: sin eso, un id con caracteres
//  raros se colaría en la URL de PostgREST como filtro y podría devolver
//  más de una fila, que es justo lo que se está cerrando.
// ============================================================

const SUPA_URL = 'https://iseoyfiteeobzvtfjhoe.supabase.co';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function obtenerBorradorOferta(id, serviceKey) {
  if (!UUID.test(String(id || ''))) {
    throw new Error('No se encontró ese borrador.');
  }

  const r = await fetch(
    `${SUPA_URL}/rest/v1/oferta_borradores?id=eq.${encodeURIComponent(id)}&select=*&limit=1`,
    { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
  );
  if (!r.ok) {
    throw new Error('No se pudo leer el borrador: ' + (await r.text()));
  }

  const filas = await r.json();
  if (!filas.length) {
    throw new Error('No se encontró ese borrador.');
  }
  return filas[0];
}
