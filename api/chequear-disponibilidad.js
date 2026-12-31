// ============================================================
//  Costo SV — Chequeo diario de propiedades que podrían haberse caído
//
//  Disparado por Vercel Cron (ver vercel.json). Para cada propiedad
//  publicada, revisa si su link de RE/MAX Connect (link_referencia) y/o
//  su foto principal siguen respondiendo.
//
//  Qué hace cuando algo no responde (decidido con Walter el 2026-11-25):
//  cuenta los días SEGUIDOS que lleva sin responder en
//  propiedades.dias_sin_responder, y al tercero la oculta sola
//  (publicada = false). En cuanto vuelve a responder, el contador se pone
//  en cero. No se borra nada nunca: ocultar es reversible con un clic.
//  Antes solo avisaba; se pasó a ocultar porque una ficha dada de baja en
//  RE/MAX puede quedar días en el sitio si el aviso se pasa por alto.
//  El umbral de tres días es lo que evita que un corte de red de un día
//  baje una propiedad que está perfectamente bien.
//
//  Por qué estas dos señales:
//  - El link de la ficha individual (share.remax-ccamls.com/show/...) SÍ
//    se puede revisar desde el servidor sin bloqueo (confirmado). El sitio
//    público de búsqueda (remax-centralamerica.com) si está bloqueado para
//    fetch de servidor, así que esos link_referencia no se revisan directo.
//  - La foto principal vive en un CDN aparte (Azure) que tampoco está
//    bloqueado, así que sirve de señal de respaldo para esos casos (y
//    como segunda confirmación en general).
// ============================================================

import { enviarResumen } from '../lib/resumenDiario.js';
import { informationDesdeHtml } from '../lib/tituloRemax.js';
import { compararPrecio, precioDeInformation } from '../lib/precioRemax.js';
import { avisarTelegram } from '../lib/telegram.js';
import { avisarNoticias } from '../lib/avisoNoticias.js';
import { avisarCaptacion } from '../lib/avisoCaptacion.js';

const SUPA_URL = 'https://iseoyfiteeobzvtfjhoe.supabase.co';
const SITE_URL = 'https://guerrero-properties.com';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const HOST_CHEQUEABLE = /(^|\.)remax-ccamls\.com$/i;
const TIMEOUT_MS = 8000;
const CAMPOS = 'id,titulo,slug,link_referencia,fotos,captacion_propia,id_externo,precio,tipo_contrato,copy_venta,descripcion_original';

// Días seguidos sin responder antes de ocultar la propiedad. Tres y no uno
// porque el chequeo corre una vez al día: con uno, un corte de red o un rato
// de mantenimiento del CDN bastaría para bajar una propiedad que está bien.
const DIAS_PARA_OCULTAR = 3;

async function vivo(url) {
  const controlador = new AbortController();
  const corte = setTimeout(() => controlador.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: controlador.signal, redirect: 'follow' });
    return r.ok;
  } catch (e) {
    return false;
  } finally {
    clearTimeout(corte);
  }
}

// Para el link de la ficha: NO conviene seguir redirecciones. Una ficha
// activa responde 200 directo; una ficha dada de baja redirige a la raíz
// del sitio (share.remax-ccamls.com/), que a su vez rebota al sitio
// bloqueado (remax-centralamerica.com) y choca con su desafío de
// Cloudflare -- si se sigue esa redirección se mezcla "ficha dada de baja"
// con "el sitio público está bloqueado", que son cosas distintas. Se
// revisa solo el primer salto: 200 = viva, redirección a "/" (o vacío) =
// de baja, cualquier otra cosa = no concluyente (no se marca sospechosa,
// para no generar falsas alarmas).
async function linkDeFichaVivo(url) {
  const controlador = new AbortController();
  const corte = setTimeout(() => controlador.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: controlador.signal, redirect: 'manual' });
    if (r.status === 200) {
      // La misma página trae el precio vigente. Si no se puede leer, la ficha
      // sigue contando como viva: el precio nunca afecta la disponibilidad.
      const html = await r.text().catch(() => '');
      return { vivo: true, precioRemax: precioDeInformation(informationDesdeHtml(html)) };
    }
    if (r.status >= 300 && r.status < 400) {
      const destino = (r.headers.get('location') || '').trim();
      if (destino === '/' || destino === '') return { vivo: false };
      return { vivo: null };
    }
    return { vivo: null };
  } catch (e) {
    return { vivo: null };
  } finally {
    clearTimeout(corte);
  }
}

async function chequearPropiedad(p) {
  let linkChequeable = false;
  let linkVivo = null;
  let precioRemax = null;
  if (p.link_referencia) {
    try {
      const host = new URL(p.link_referencia).hostname;
      if (HOST_CHEQUEABLE.test(host)) {
        linkChequeable = true;
        const ficha = await linkDeFichaVivo(p.link_referencia);
        linkVivo = ficha.vivo;
        precioRemax = ficha.precioRemax || null;
      }
    } catch (e) { /* link mal formado -- se ignora, no es chequeable */ }
  }

  // Con link del sitio público (bloqueado para el servidor) la ficha se lee por
  // su código en share.remax-ccamls.com. Solo para el precio: la disponibilidad
  // de estas se sigue midiendo por la foto, como siempre.
  if (!linkChequeable && p.link_referencia && /^\d{11,12}$/.test(p.id_externo || '')) {
    const ficha = await linkDeFichaVivo(`https://share.remax-ccamls.com/show/3093/${p.id_externo.padStart(12, '0')}`);
    precioRemax = ficha.precioRemax || null;
  }

  let fotoVivo = null;
  const foto0 = (p.fotos && p.fotos[0]) || null;
  if (foto0) fotoVivo = await vivo(foto0);

  let sospechosa = false;
  let motivo = null;
  if (linkChequeable && linkVivo === false) {
    sospechosa = true;
    motivo = 'El link de RE/MAX Connect ya no responde';
  } else if (!linkChequeable && foto0 && fotoVivo === false) {
    sospechosa = true;
    motivo = 'La foto principal ya no carga';
  }

  return { ...p, precioRemax, linkChequeable, linkVivo, fotoVivo, sospechosa, motivo };
}

// Escribe en la propiedad. Si falla no se corta el chequeo de las demás: se
// deja el error en el log y esa propiedad se trata como "todavía en aviso",
// para no decirle a Walter que se ocultó algo que en realidad sigue visible.
async function guardar(serviceKey, id, campos) {
  try {
    const r = await fetch(`${SUPA_URL}/rest/v1/propiedades?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(campos),
    });
    if (!r.ok) console.error('chequear-disponibilidad guardar:', id, r.status, await r.text());
    return r.ok;
  } catch (e) {
    console.error('chequear-disponibilidad guardar:', id, e.message);
    return false;
  }
}

export default async function handler(req, res) {
  if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    res.status(401).json({ error: 'No autorizado' });
    return;
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
  const telegramChat = process.env.TELEGRAM_CHAT_ID;
  if (!serviceKey || !telegramToken || !telegramChat) {
    res.status(500).json({ error: 'Faltan variables de entorno (SUPABASE_SERVICE_ROLE_KEY, TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID)' });
    return;
  }

  // Este cron es también el que manda el mensaje de la mañana. No es que el
  // chequeo y el resumen tengan que ver entre sí: el plan Hobby solo permite
  // DOS tareas programadas y las dos ya estaban usadas, así que el mensaje de
  // la mañana viaja con el único cron que corre a esa hora. Va en su propio
  // try: si el chequeo falla, el resumen se manda igual, y al revés.
  const resumenManana = await enviarResumen({ momento: 'manana' })
    .catch((e) => { console.error('chequear-disponibilidad resumen:', e); return { error: e.message }; });
  await avisarNoticias().catch((e) => console.error('chequear-disponibilidad noticias:', e));
  await avisarCaptacion().catch((e) => console.error('chequear-disponibilidad captacion:', e));

  try {
    // dias_sin_responder lo agrega la migración
    // 20261126050000_propiedades_dias_sin_responder.sql. Si todavía no corrió,
    // PostgREST responde 400 y se vuelve al comportamiento de antes: avisar
    // sin ocultar nada. Nunca se deja de avisar por una migración pendiente.
    let conContador = true;
    let propRes = await fetch(
      `${SUPA_URL}/rest/v1/propiedades?select=${CAMPOS},dias_sin_responder&publicada=eq.true`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } }
    );
    if (propRes.status === 400) {
      conContador = false;
      propRes = await fetch(
        `${SUPA_URL}/rest/v1/propiedades?select=${CAMPOS}&publicada=eq.true`,
        { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } }
      );
    }
    if (!propRes.ok) throw new Error('propiedades: ' + (await propRes.text()));
    const propiedades = await propRes.json();

    const resultados = await Promise.all(propiedades.map(chequearPropiedad));

    // Una propiedad se oculta recién al tercer día seguido de no responder.
    // Un corte de red de un día no baja nada: en cuanto vuelve a responder el
    // contador se pone en cero y hay que empezar a fallar de nuevo desde uno.
    const ocultadas = [];
    const enAviso = [];
    if (conContador) {
      for (const p of resultados) {
        const antes = Number(p.dias_sin_responder) || 0;
        if (!p.sospechosa) {
          if (antes !== 0) await guardar(serviceKey, p.id, { dias_sin_responder: 0 });
          continue;
        }
        const dias = antes + 1;
        // Una captacion propia NUNCA se oculta sola. Este chequeo existe para
        // detectar fichas dadas de baja en RE/MAX; una captacion propia es de
        // Walter y su vigencia no la decide RE/MAX, asi que el link del portal
        // puede dejar de responder (ficha retirada de ahi) con la propiedad
        // perfectamente en venta -- que es justo lo que paso con la casa en
        // preventa de Golden Lake el 17-dic-2026, a un dia de ocultarse sola.
        // Se sigue avisando por Telegram, pero publicada no se toca.
        if (p.captacion_propia) {
          await guardar(serviceKey, p.id, { dias_sin_responder: dias });
          enAviso.push({ ...p, dias, propia: true });
          continue;
        }
        if (dias >= DIAS_PARA_OCULTAR) {
          // El contador vuelve a cero junto con el ocultado: si Walter la
          // vuelve a publicar, arranca de nuevo con los tres días completos.
          const ok = await guardar(serviceKey, p.id, { publicada: false, dias_sin_responder: 0 });
          (ok ? ocultadas : enAviso).push({ ...p, dias });
        } else {
          await guardar(serviceKey, p.id, { dias_sin_responder: dias });
          enAviso.push({ ...p, dias });
        }
      }
    } else {
      for (const p of resultados) if (p.sospechosa) enAviso.push({ ...p, dias: null });
    }

    if (ocultadas.length || enAviso.length) {
      const ficha = (p) => `${SITE_URL}/propiedad/${encodeURIComponent(p.slug || p.id)}`;
      const bloques = [];
      if (ocultadas.length) {
        bloques.push(
          `🔒 Ocultada${ocultadas.length === 1 ? '' : 's'} del sitio (${DIAS_PARA_OCULTAR} días seguidos sin responder):\n\n` +
          ocultadas.map((p) => `• ${p.titulo}\n  ${p.motivo}\n  ${ficha(p)}`).join('\n\n') +
          `\n\nSi alguna sigue disponible, volvé a publicarla desde Administrar Publicaciones.`
        );
      }
      if (enAviso.length) {
        bloques.push(
          `⚠️ Sin responder, todavía publicada${enAviso.length === 1 ? '' : 's'}:\n\n` +
          enAviso.map((p) => {
            if (p.propia) return `• ${p.titulo}\n  ${p.motivo} (captación propia: NO se oculta sola, día ${p.dias})\n  ${ficha(p)}`;
            const cuenta = p.dias ? `día ${p.dias} de ${DIAS_PARA_OCULTAR}` : 'aviso';
            return `• ${p.titulo}\n  ${p.motivo} (${cuenta})\n  ${ficha(p)}`;
          }).join('\n\n') +
          // Tres casos distintos, no dos: si no hay contador la nota es la de la
          // migracion pendiente; si lo hay, la advertencia del dia 3 solo tiene
          // sentido cuando en la lista queda alguna que SI se puede ocultar (las
          // captaciones propias nunca se ocultan, ya lo dice su propia linea).
          (!conContador
            ? `\n\nFalta aplicar la migración de "días sin responder", así que por ahora esto es solo un aviso y no se oculta nada solo.`
            : enAviso.some((p) => !p.propia)
              ? `\n\nSi sigue${enAviso.length === 1 ? '' : 'n'} así, se oculta${enAviso.length === 1 ? '' : 'n'} sola${enAviso.length === 1 ? '' : 's'} al día ${DIAS_PARA_OCULTAR}.`
              : '')
        );
      }
      const mensaje = `Disponibilidad — Costo SV\n\n${bloques.join('\n\n———\n\n')}`;
      const tgRes = await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: telegramChat, text: mensaje }),
      });
      if (!tgRes.ok) console.error('chequear-disponibilidad telegram:', tgRes.status, await tgRes.text());
    }

    // Precios iguales a RE/MAX (ver lib/precioRemax.js). Va en su propio try:
    // si algo falla acá, el chequeo de disponibilidad ya quedó hecho.
    const precios = { leidos: resultados.filter((p) => p.precioRemax).length, cambiados: [], porRevisar: [] };
    try {
      for (const p of resultados) {
        const c = compararPrecio(p, p.precioRemax);
        if (!c) continue;
        const fila = { titulo: p.titulo, slug: p.slug || p.id, antes: c.antes, ahora: c.ahora };
        if (c.accion === 'avisar') { precios.porRevisar.push({ ...fila, razon: c.razon }); continue; }
        const ok = await guardar(serviceKey, p.id, { ...c.campos, updated_at: new Date().toISOString() });
        if (ok) precios.cambiados.push(fila);
        else precios.porRevisar.push({ ...fila, razon: 'no se pudo guardar' });
      }
      const linea = (f) => `• ${f.titulo}\n  ${f.antes} → ${f.ahora}${f.razon ? ` (${f.razon})` : ''}\n  ${SITE_URL}/propiedad/${encodeURIComponent(f.slug)}`;
      const partes = [];
      if (precios.cambiados.length) {
        partes.push('💲 Precio actualizado en la web, igual que RE/MAX:\n\n' + precios.cambiados.map(linea).join('\n\n') +
          '\n\nSi alguna está en un anuncio o en el catálogo de WhatsApp, cambiá el precio ahí también.');
      }
      // Los pendientes de revisar se repiten solo los lunes, para no mandar
      // todos los días el mismo aviso de un precio que Walter dejó a propósito.
      if (precios.porRevisar.length && new Date().getUTCDay() === 1) {
        partes.push('👀 Precio distinto en RE/MAX, NO lo cambié (tu web → RE/MAX):\n\n' + precios.porRevisar.map(linea).join('\n\n'));
      }
      // Telegram corta en 4096 caracteres: cada bloque va en su mensaje.
      for (const texto of partes) await avisarTelegram(texto.slice(0, 4000));
    } catch (e) {
      console.error('chequear-disponibilidad precios:', e);
      precios.error = e.message;
    }
    console.log(`precios RE/MAX: ${precios.leidos} leidos de ${propiedades.length}, ${precios.cambiados.length} cambiados, ${precios.porRevisar.length} por revisar`);

    res.status(200).json({
      ok: true,
      precios,
      total: propiedades.length,
      con_contador: conContador,
      ocultadas: ocultadas.map((p) => ({ titulo: p.titulo, slug: p.slug, motivo: p.motivo, dias: p.dias })),
      en_aviso: enAviso.map((p) => ({ titulo: p.titulo, slug: p.slug, motivo: p.motivo, dias: p.dias })),
      resumen_manana: resumenManana,
    });
  } catch (err) {
    console.error('api/chequear-disponibilidad:', err);
    res.status(502).json({ error: err.message, resumen_manana: resumenManana });
  }
}
