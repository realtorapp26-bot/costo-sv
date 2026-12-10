// ============================================================
//  De qué propiedad es este lead
//
//  Los leads no tienen una referencia dura a `propiedades`: guardan texto
//  libre (`propiedad_referencia`) y la página donde convirtieron
//  (`pagina`). Para poder mostrar "a quién llamo por este lead" hay que
//  emparejarlos, y hay cuatro formas distintas en que se llenó ese texto:
//
//   · Clic de WhatsApp en una ficha  -> el título entre comillas del mensaje
//   · Formulario de la ficha         -> el tipo de propiedad, NO el título
//   · Meta Lead Ads                  -> `ad_name` o `adset_name` del anuncio
//   · Dossiers                       -> un nombre fijo ("Golden Lake")
//
//  REGLA DE ORO: emparejar mal es PEOR que no emparejar. Si el panel
//  muestra al agente equivocado, Walter llama a la persona equivocada por
//  una propiedad que no es. Así que ante cualquier ambigüedad se devuelve
//  null y el panel muestra un guion. Nada de "la más parecida".
//
//  El orden va de la señal más dura a la más blanda:
//   1. `pagina` contra el slug. `app.js` guarda
//      `location.pathname.split('/').pop()`, así que para /propiedad/<slug>
//      la página ES el slug. Esto no se puede confundir con nada.
//   2. El texto, igual al título.
//   3. El texto contenido en un título (o al revés) y UNA sola candidata.
// ============================================================

import type { LeadConContacto, Propiedad } from './types';

export function normalizarTexto(s: string | null | undefined): string {
  return (s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Páginas que NO son una ficha: la portada, el listado, los dossiers. Si se
// las dejara pasar, cualquier lead de la portada se emparejaría con la
// propiedad cuyo slug fuera "index".
const PAGINAS_QUE_NO_SON_FICHA = new Set([
  'index', 'index html', 'propiedades html', 'propiedades',
  'franquicias html', 'contacto html', 'golden lake html',
  'dossier html', 'agendar visita html', '',
]);

// Texto demasiado general para identificar una propiedad: es lo que manda
// el formulario de la ficha (`payload.tipo_propiedad`) y emparejaría con
// decenas de títulos a la vez.
const TEXTO_DEMASIADO_GENERAL = new Set([
  'casa', 'casas', 'apartamento', 'apartamentos', 'terreno', 'terrenos',
  'lote', 'lotes', 'local', 'locales', 'bodega', 'bodegas', 'finca',
  'fincas', 'oficina', 'oficinas', 'comprar', 'vender', 'alquilar',
  'invertir', 'otro', 'venta', 'alquiler',
]);

const MINIMO_PARA_BUSCAR_PARECIDO = 8; // caracteres ya normalizados

export function emparejarPropiedad(
  lead: Pick<LeadConContacto, 'propiedad_referencia' | 'pagina'>,
  propiedades: Propiedad[],
): Propiedad | null {
  if (!propiedades.length) return null;

  // 1. La página donde convirtió. Es el slug de la ficha, tal cual.
  const pagina = normalizarTexto(lead.pagina).replace(/ html$/, '');
  if (pagina && !PAGINAS_QUE_NO_SON_FICHA.has(pagina) && !PAGINAS_QUE_NO_SON_FICHA.has(pagina + ' html')) {
    const porSlug = propiedades.filter((p) => normalizarTexto(p.slug) === pagina);
    if (porSlug.length === 1) return porSlug[0];
  }

  const texto = normalizarTexto(lead.propiedad_referencia);
  if (!texto || TEXTO_DEMASIADO_GENERAL.has(texto)) return null;

  // 2. Igual al título.
  const exactas = propiedades.filter((p) => normalizarTexto(p.titulo) === texto);
  if (exactas.length === 1) return exactas[0];
  if (exactas.length > 1) return null; // dos títulos iguales: no se puede decidir

  // 3. Uno contenido en el otro, y solo si queda UNA candidata. Los nombres
  //    de anuncio de Meta suelen ser un recorte del título, o al revés.
  if (texto.length < MINIMO_PARA_BUSCAR_PARECIDO) return null;
  const parecidas = propiedades.filter((p) => {
    const t = normalizarTexto(p.titulo);
    if (!t) return false;
    return t.includes(texto) || texto.includes(t);
  });
  return parecidas.length === 1 ? parecidas[0] : null;
}
