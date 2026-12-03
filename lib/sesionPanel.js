// ============================================================
//  Costo SV — "¿esto lo pidió Walter desde el panel?"
//
//  Por qué existe: las funciones que llaman a Claude (generar-copy,
//  extraer-datos, traer-seleccion) y la que visita listados de RE/MAX
//  (traer-html) no pedían ninguna credencial. Cualquiera que supiera la
//  dirección podía hacer POST y gastar los créditos de ANTHROPIC_API_KEY,
//  o usar el servidor como proxy. Las cuatro las usa SOLO el panel, así
//  que ahora exigen la sesión del panel.
//
//  Cómo se verifica: el navegador manda su access_token en
//  `Authorization: Bearer ...` y acá se le pregunta a Supabase quién es
//  (GET /auth/v1/user). Solo un JWT firmado por el proyecto devuelve 200.
//  Comprobado contra el proyecto real: la clave publishable da 401
//  ("no_authorization") y un token inventado da 403 ("bad_jwt"), así que
//  tener la clave pública del sitio NO alcanza para pasar de acá.
//
//  EL 401 DICE POR QUÉ. Es a propósito: un rechazo mudo se ve idéntico
//  tanto si el guardián funciona como si está roto y rechaza todo, y esa
//  diferencia desde afuera no se puede ver sin una sesión real. El motivo
//  no filtra nada: no dice el token, ni el usuario, ni la clave.
//
//  Vive en lib/ y no en api/ a propósito: el plan Hobby de Vercel tiene un
//  tope de 12 funciones serverless y ya estamos justo en 12. Solo cuentan
//  los archivos de api/.
// ============================================================

const SUPA_URL = 'https://iseoyfiteeobzvtfjhoe.supabase.co';
const SUPA_KEY = 'sb_publishable_EWNNEWfk4DjuIGwkrbtx4g_PFMtzhSv';

// Devuelve { usuario } si la sesión es válida, o { motivo } si no lo es.
export async function revisarSesion(req) {
  const h = req.headers || {};
  const cabecera = h.authorization || h.Authorization || '';
  const token = String(cabecera).replace(/^Bearer\s+/i, '').trim();

  if (!token) return { motivo: 'el navegador no mandó la sesión' };
  // Un JWT tiene tres partes separadas por punto. Descartar lo que no lo es
  // (por ejemplo la propia clave publishable) ahorra la consulta a Supabase.
  if (token.split('.').length !== 3) return { motivo: 'lo que mandó el navegador no es una sesión' };

  let r;
  try {
    r = await fetch(`${SUPA_URL}/auth/v1/user`, {
      headers: { apikey: SUPA_KEY, Authorization: `Bearer ${token}` },
    });
  } catch (e) {
    // Si Supabase no responde NO se deja pasar: ante la duda, cerrado.
    console.error('sesionPanel: no se pudo consultar a Supabase:', e);
    return { motivo: 'no se pudo consultar a Supabase' };
  }

  if (!r.ok) {
    const detalle = await r.text().catch(() => '');
    console.error('sesionPanel: Supabase rechazó la sesión', r.status, detalle.slice(0, 200));
    return { motivo: `Supabase rechazó la sesión (${r.status})` };
  }

  const u = await r.json().catch(() => null);
  if (!u || !u.id) return { motivo: 'Supabase respondió sin usuario' };
  return { usuario: u };
}

// Atajo para usar al principio de un handler:
//   if (!(await exigirSesion(req, res))) return;
// Responde 401 y devuelve false cuando no hay sesión.
export async function exigirSesion(req, res) {
  const { usuario, motivo } = await revisarSesion(req);
  if (usuario) return true;
  res.status(401).json({
    error: `Esta herramienta es solo del panel: ${motivo}. Volvé a entrar al panel e intentá de nuevo.`,
  });
  return false;
}
