// ============================================================
//  Costo SV — Rehacer la ficha de una propiedad ya publicada
//
//  Esto es el relleno del pendiente 13: las ~80 fichas que ya están en el
//  sitio se bajaron con el prompt viejo (3-5 oraciones, `max_tokens: 400`) y
//  quedaron cortas. Acá se vuelve a leer la página de RE/MAX de cada una y se
//  reescribe el texto con el formato nuevo, el mismo de las 7 fichas que
//  Walter aprobó el 2026-12-08.
//
//  SE HACE DE UNA EN UNA, NO EN LOTE GRANDE. Una función de Vercel se muere a
//  los 60 segundos y una llamada al modelo con una ficha larga puede tardar
//  medio minuto. Procesando una por llamada, si una se pasa del tiempo no se
//  pierde nada: la escritura es lo último que pasa, así que la propiedad queda
//  intacta y se reintenta.
//
//  CÓMO SABE DÓNDE QUEDÓ: antes de sobrescribir, guarda el texto viejo en
//  `propiedades_copy_respaldo` con motivo 'relleno (pendiente 13)'. Esa fila
//  es a la vez el respaldo y la marca de "esta ya está". Así el relleno se
//  puede cortar y seguir otro día sin repetir ninguna, y si una ficha sale
//  peor se puede devolver el texto anterior.
//
//  LO QUE NO TOCA: precio, slug, id (es el home_listing_id del catálogo de
//  Meta), fotos y `publicada`. El precio lo decide Walter.
// ============================================================

import { informationDesdeHtml } from './tituloRemax.js';
import { datosDeInformation, generarCopyVenta, costoDeUso } from './fichaRemax.js';
import { linkParaLeer } from './contactoRemax.js';

const SUPA_URL = 'https://iseoyfiteeobzvtfjhoe.supabase.co';
const SUPA_KEY = 'sb_publishable_EWNNEWfk4DjuIGwkrbtx4g_PFMtzhSv';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

export const MOTIVO_RELLENO = 'relleno (pendiente 13)';
// Cuando una ficha no se puede rehacer, se deja una fila con este motivo y
// sin texto. Sirve de marca para no volver a intentarla una y otra vez.
//
// POR QUE ES EN LA BASE Y NO EN EL NAVEGADOR: la primera version confiaba en
// que el panel mandara la lista de las que fallaron, y eso se rompe apenas el
// navegador carga una version vieja del panel -- que fue exactamente lo que
// paso. El servidor tiene que poder saltearla solo.
//
// Para reintentarlas, se borran estas filas:
//   delete from propiedades_copy_respaldo where motivo like 'no se pudo:%';
export const MOTIVO_FALLO = 'no se pudo:';

// Las 7 fichas del pendiente 12 ya están curadas a mano y aprobadas, y la de
// don Clovis se vendió (su ficha redirige a golden-lake.html). El relleno las
// salta: reescribirlas sería pisar trabajo ya revisado.
export const SLUGS_INTOCABLES = [
  'luxury-residence-in-golden-lake-san-luis-la-herrad',
  'rancho-eco-sostenible-en-venta-suenos-dorados-cost',
  'terreno-golden-lake-costa-del-sol',
  'terreno-de-esquina-en-venta-en-quintas-montecristo',
  'casa-en-alquiler-en-metropolis-san-gabriel-nejapa',
  'commercial-space-for-sale-in-gzg-condominio-san-sa',
  'finca-cafetalera-y-ganadera-en-venta-guayaltepe-ah',
  'new-contemporary-home-for-sale-in-golden-lake-cost',
];

// Las escrituras van con la sesión del panel (RLS de `authenticated`), no con
// service_role: esto lo dispara Walter desde el panel, así que no hace falta
// saltarse RLS para nada.
function cabeceras(token) {
  return {
    'Content-Type': 'application/json',
    apikey: SUPA_KEY,
    Authorization: `Bearer ${token}`,
  };
}

const CAMPOS = 'id,slug,titulo,precio,ubicacion,categoria,tipo_contrato,tipo_propiedad_detalle,'
  + 'habitaciones,banos,m2,tamano_lote,tamano_construccion,copy_venta,descripcion_original,'
  + 'link_referencia,publicada';

// Marcas de fallo cuya CAUSA ya se arreglo. Una ficha marcada como "no se
// pudo" nunca mas vuelve a salir en la cola, asi que cada vez que se arregla
// una causa habria que ir a borrar las marcas a mano en el SQL Editor.
// Poniendo el patron aca, esas fichas vuelven solas en el proximo "Empezar".
//
// 2026-12-09: se arreglo el 403 de www.remax-centralamerica.com leyendo el
// mismo listado por share.remax-ccamls.com (ver linkParaLeer en
// contactoRemax.js). Las fichas marcadas por esa causa pueden volver.
const FALLOS_YA_RESUELTOS = /cloudflare|remax-centralamerica/i;

// Borra marcas de fallo que ya no aplican. Nunca toca los respaldos del copy
// anterior: filtra por motivo, no solo por propiedad. Si falla no se corta
// nada -- en el peor caso esas fichas siguen fuera de la cola, que es como
// estaban.
async function borrarMarcasObsoletas(ids, token) {
  if (!ids.length) return;
  try {
    const lista = ids.join(',');
    await fetch(
      `${SUPA_URL}/rest/v1/propiedades_copy_respaldo?propiedad_id=in.(${lista})`
      + `&motivo=like.${encodeURIComponent(MOTIVO_FALLO + '%')}`,
      { method: 'DELETE', headers: { ...cabeceras(token), Prefer: 'return=minimal' } },
    );
  } catch (e) {
    console.error('borrarMarcasObsoletas:', e.message);
  }
}

// Devuelve { pendientes, total, yaHechas } sin tocar nada: sirve para que el
// panel muestre "faltan N" antes de empezar.
//
// `saltar` son los ids que ya fallaron en esta corrida. Sin esto, una
// propiedad que falla siempre bloquea a todas las demas: no queda marcada
// como hecha, asi que vuelve a salir primera en el proximo pedido y el
// relleno se queda girando sobre ella. Paso de verdad en la primera corrida
// -- cinco intentos seguidos sobre la misma finca y ninguna de las otras 79
// llego a procesarse.
export async function estadoDelRelleno(token, saltar) {
  const saltados = new Set(saltar || []);
  const h = cabeceras(token);

  const rProps = await fetch(
    `${SUPA_URL}/rest/v1/propiedades?select=${CAMPOS}&publicada=eq.true`
    + `&link_referencia=not.is.null&order=created_at.asc`,
    { headers: h },
  );
  if (!rProps.ok) throw new Error('No se pudieron leer las propiedades: ' + (await rProps.text()).slice(0, 200));
  const propiedades = await rProps.json();

  const rHechas = await fetch(
    `${SUPA_URL}/rest/v1/propiedades_copy_respaldo?select=propiedad_id,motivo`,
    { headers: h },
  );
  if (!rHechas.ok) {
    throw new Error('No se pudo leer la tabla de respaldo. ¿Corriste la migración '
      + '20261209000000_respaldo_copy_y_campos_ficha.sql? Detalle: '
      + (await rHechas.text()).slice(0, 200));
  }
  const filas = await rHechas.json();
  const hechas = new Set(filas.filter((f) => f.motivo === MOTIVO_RELLENO).map((f) => f.propiedad_id));

  const marcasDeFallo = filas.filter((f) => String(f.motivo || '').startsWith(MOTIVO_FALLO));
  // Las que fallaron por una causa ya arreglada vuelven a la cola solas.
  const obsoletas = marcasDeFallo.filter((f) => FALLOS_YA_RESUELTOS.test(f.motivo));
  if (obsoletas.length) await borrarMarcasObsoletas(obsoletas.map((f) => f.propiedad_id), token);
  const fallidas = new Set(
    marcasDeFallo.filter((f) => !FALLOS_YA_RESUELTOS.test(f.motivo)).map((f) => f.propiedad_id),
  );

  const pendientes = propiedades
    .filter(
      (p) => !hechas.has(p.id)
        && !fallidas.has(p.id)
        && !SLUGS_INTOCABLES.includes(p.slug)
        && !saltados.has(p.id),
    )
    // Primero las que NO tienen texto: una ficha publicada sin descripcion
    // es lo unico urgente de esta cola -- el visitante la abre y no lee
    // nada. Las demas ya tienen un texto que sirve, solo se mejora. Asi se
    // puede apretar Empezar, dejar que haga las vacias y pausar sin haber
    // gastado una llamada al modelo en lo que no hacia falta.
    .sort((a, b) => {
      const vacia = (p) => (String(p.copy_venta || '').trim() ? 1 : 0);
      return vacia(a) - vacia(b);
    });
  return {
    pendientes,
    total: propiedades.length,
    yaHechas: hechas.size,
    noSePudieron: fallidas.size,
    // Las publicadas sin una sola linea de texto: lo unico urgente de la
    // cola, y van primeras.
    sinTexto: pendientes.filter((p) => !String(p.copy_venta || '').trim()).length,
  };
}

// Deja la marca de "esta no se pudo" para que no vuelva a salir en la cola.
// Si la marca no se puede escribir no se corta nada: en el peor caso la ficha
// se reintenta, que es lo que pasaba antes.
async function anotarFallo(propiedadId, razon, token) {
  try {
    await fetch(`${SUPA_URL}/rest/v1/propiedades_copy_respaldo`, {
      method: 'POST',
      headers: { ...cabeceras(token), Prefer: 'return=minimal' },
      body: JSON.stringify({
        propiedad_id: propiedadId,
        copy_venta: null,
        motivo: `${MOTIVO_FALLO} ${String(razon || '').slice(0, 300)}`,
      }),
    });
  } catch (e) {
    console.error('anotarFallo:', propiedadId, e.message);
  }
}

// Rehace UNA propiedad. Devuelve { ok, titulo, largoAntes, largoDespues, costo }
// o { ok: false, titulo, error }. Nunca tira.
//
// Si el fallo es del origen (403 de Cloudflare, página sin descripción) lo
// deja anotado en la base, así esa ficha no vuelve a salir en la cola. Los
// fallos de red o del modelo NO se anotan: esos sí conviene reintentarlos.
export async function rehacerUna(propiedad, token, apiKey) {
  const r = await intentarUna(propiedad, token, apiKey);
  if (!r.ok && r.persistente && r.id) await anotarFallo(r.id, r.error, token);
  return r;
}

async function intentarUna(propiedad, token, apiKey) {
  const etiqueta = propiedad.titulo || propiedad.slug || propiedad.id;
  // El portal publico (www.remax-centralamerica.com) responde 403 a los
  // pedidos del servidor: solo contesta a un navegador de verdad. El host de
  // share contesta siempre, y las ultimas 12 cifras del camino son la clave
  // del listado en los dos, asi que se lee por share.
  //
  // Esto desbloquea las fichas que quedaron fuera: hasta el 2026-12-09 las de
  // ese portal se marcaban como "hay que completarla a mano". Comprobado con
  // los 4 links del portal del catalogo: los 4 devolvieron la pagina entera.
  // `propiedad.link_referencia` NO se toca: es el que Walter abre.
  const linkDeLectura = linkParaLeer(propiedad.link_referencia);
  try {
    // 1) Volver a leer la página de RE/MAX.
    const r = await fetch(linkDeLectura, {
      redirect: 'follow',
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
    });
    if (!r.ok) {
      // Hay que distinguir DOS cosas que se ven iguales desde afuera, porque
      // una se marca para siempre y la otra no:
      //
      //  a) EL ANUNCIO YA NO EXISTE. share.remax-ccamls.com no devuelve 404:
      //     redirige a la portada de remax-centralamerica.com, que ademas
      //     esta detras de Cloudflare, asi que lo que llega es un 403. Se
      //     detecta porque la URL final cambio de sitio o quedo en la raiz.
      //     Esto no se arregla solo, asi que se marca.
      //  b) UN FRENO MOMENTANEO. Si RE/MAX limita al servidor por hacer 80
      //     pedidos seguidos, tambien da 403 -- pero manana anda. Marcar eso
      //     para siempre sacaria de la cola fichas perfectamente buenas, que
      //     es el peor error posible aca. NO se marca: se reintenta otro dia.
      //
      // Verificado el 2026-12-08: share.remax-ccamls.com responde 200 para un
      // anuncio vivo, o sea que el sitio no esta bloqueado para el servidor.
      let urlFinal = null;
      let urlOriginal = null;
      // Contra el link que se PIDIO, no contra el original: si se pidio por
      // share y el original era del portal, los hosts difieren siempre y
      // toda ficha de ese portal quedaria marcada como "el anuncio se fue".
      try { urlFinal = new URL(r.url || linkDeLectura); } catch (_) { /* da igual */ }
      try { urlOriginal = new URL(linkDeLectura); } catch (_) { /* da igual */ }
      const anuncioSeFue = !!(urlFinal && urlOriginal
        && (urlFinal.host !== urlOriginal.host || urlFinal.pathname === '/'));

      if (anuncioSeFue) {
        return {
          ok: false, id: propiedad.id, titulo: etiqueta, persistente: true,
          error: 'el anuncio ya no está en RE/MAX (el link lleva a la portada). La ficha se queda como está.',
        };
      }
      return {
        ok: false, id: propiedad.id, titulo: etiqueta,
        // Un 403 suelto NO se marca: puede ser un freno momentáneo.
        persistente: r.status === 404,
        error: `RE/MAX respondió ${r.status}`
          + (r.status === 403 ? ' — puede ser un freno momentáneo por hacer muchos pedidos seguidos. Se reintenta en la próxima corrida.' : ''),
      };
    }
    const html = await r.text();
    const info = informationDesdeHtml(html);

    // La descripción completa del listado es la materia prima. Si la página no
    // la trae, se usa la que ya estaba guardada.
    const descripcion = (info && quitarHtml(info.publicremarks_es || info.publicremarks_en))
      || propiedad.descripcion_original;
    if (!descripcion || descripcion.length < 40) {
      return { ok: false, id: propiedad.id, titulo: etiqueta, persistente: true,
        error: 'la página no trae descripción para reescribir' };
    }

    // 2) Escribir el texto nuevo.
    const copy = await generarCopyVenta({ ...propiedad, descripcion_original: descripcion }, info, apiKey);
    if (!copy.texto) return { ok: false, id: propiedad.id, titulo: etiqueta, error: copy.error };

    // 3) Guardar el texto viejo ANTES de pisarlo. Si esto falla, se corta acá:
    //    sin respaldo no se sobrescribe nada.
    const rResp = await fetch(`${SUPA_URL}/rest/v1/propiedades_copy_respaldo`, {
      method: 'POST',
      headers: { ...cabeceras(token), Prefer: 'return=minimal' },
      body: JSON.stringify({
        propiedad_id: propiedad.id,
        copy_venta: propiedad.copy_venta,
        motivo: MOTIVO_RELLENO,
      }),
    });
    if (!rResp.ok) {
      return { ok: false, id: propiedad.id, titulo: etiqueta,
        error: 'no se pudo guardar el respaldo, así que no se tocó la ficha: '
          + (await rResp.text()).slice(0, 200) };
    }

    // 4) Recién ahora, la ficha. Los datos duros de RE/MAX primero y el texto
    //    después; `datosDeInformation` solo devuelve lo que tiene valor, así
    //    que no pisa con null lo que Walter corrigió a mano.
    const cambios = { ...datosDeInformation(info), copy_venta: copy.texto };
    if (descripcion !== propiedad.descripcion_original) cambios.descripcion_original = descripcion;

    const rPatch = await fetch(`${SUPA_URL}/rest/v1/propiedades?id=eq.${propiedad.id}`, {
      method: 'PATCH',
      headers: { ...cabeceras(token), Prefer: 'return=minimal' },
      body: JSON.stringify(cambios),
    });
    if (!rPatch.ok) {
      return { ok: false, id: propiedad.id, titulo: etiqueta, error: 'no se pudo guardar la ficha: '
        + (await rPatch.text()).slice(0, 200) };
    }

    return {
      ok: true,
      id: propiedad.id,
      titulo: etiqueta,
      slug: propiedad.slug,
      largoAntes: (propiedad.copy_venta || '').length,
      largoDespues: copy.texto.length,
      vinetas: (copy.texto.match(/•/g) || []).length,
      costo: costoDeUso(copy.uso),
      uso: copy.uso || null,
    };
  } catch (e) {
    return { ok: false, id: propiedad.id, titulo: etiqueta, error: e.message };
  }
}

function quitarHtml(s) {
  if (!s) return null;
  const t = String(s)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return t || null;
}
