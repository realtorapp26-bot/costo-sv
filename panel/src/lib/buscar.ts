// ============================================================
//  Buscador del panel
//
//  La caja de arriba ("Buscar cliente, propiedad...") estaba `disabled` con un
//  title que decia "llega en la proxima version": se veia como un buscador y
//  no hacia nada. Esto es lo que le faltaba.
//
//  Busca sobre lo que el panel YA tiene cargado en memoria (TanStack Query
//  guarda las listas de cada seccion), asi que no pega a la base ni suma
//  latencia. Con decenas o cientos de filas esto sobra; si el catalogo llega a
//  miles habra que pasarlo a una busqueda en el servidor.
// ============================================================

import { normalizar } from './format';
import type { Carta, ContratoComercializacion, KycSolicitud, LeadConContacto, Propiedad } from './types';

export type Seccion = 'Propiedades' | 'Leads' | 'KYC' | 'Contratos' | 'Cartas';

export interface Resultado {
  seccion: Seccion;
  titulo: string;
  detalle: string;
  /** Adonde ir al hacer clic, con el texto ya puesto para que la pagina filtre. */
  ruta: string;
  icono: string;
}

// Un resultado coincide si TODAS las palabras que escribio Walter aparecen en
// alguno de sus campos. Asi "casa escalon" encuentra la casa de la Escalon
// aunque las dos palabras esten en campos distintos, y el orden no importa.
function coincide(palabras: string[], campos: Array<string | null | undefined>): boolean {
  const texto = normalizar(campos.filter(Boolean).join(' '));
  return palabras.every((p) => texto.includes(p));
}

function partir(consulta: string): string[] {
  return normalizar(consulta).split(/\s+/).filter((p) => p.length >= 2);
}

const TOPE_POR_SECCION = 5;

export interface Datos {
  propiedades?: Propiedad[];
  leads?: LeadConContacto[];
  kyc?: KycSolicitud[];
  contratos?: ContratoComercializacion[];
  cartas?: Carta[];
}

export function buscarEnTodo(consulta: string, datos: Datos): Resultado[] {
  const palabras = partir(consulta);
  if (!palabras.length) return [];
  const fuera: Resultado[] = [];
  const q = encodeURIComponent(consulta.trim());

  for (const p of (datos.propiedades || [])) {
    if (fuera.filter((r) => r.seccion === 'Propiedades').length >= TOPE_POR_SECCION) break;
    if (!coincide(palabras, [p.titulo, p.ubicacion, p.precio, p.tipo_propiedad_detalle, p.slug])) continue;
    fuera.push({
      seccion: 'Propiedades',
      titulo: p.titulo,
      detalle: [p.ubicacion, p.precio].filter(Boolean).join(' · '),
      ruta: `/propiedades?q=${q}`,
      icono: 'fas fa-house',
    });
  }

  for (const l of (datos.leads || [])) {
    if (fuera.filter((r) => r.seccion === 'Leads').length >= TOPE_POR_SECCION) break;
    const c = l.contactos;
    if (!coincide(palabras, [c?.nombre, c?.telefono, c?.correo, l.propiedad_referencia, l.notas])) continue;
    fuera.push({
      seccion: 'Leads',
      titulo: c?.nombre || 'Sin nombre',
      detalle: [c?.telefono, c?.correo, l.propiedad_referencia].filter(Boolean).join(' · '),
      ruta: `/leads?q=${q}`,
      icono: 'fas fa-user',
    });
  }

  for (const k of (datos.kyc || [])) {
    if (fuera.filter((r) => r.seccion === 'KYC').length >= TOPE_POR_SECCION) break;
    if (!coincide(palabras, [k.cliente_nombre, k.cliente_correo, k.cliente_telefono,
      k.cliente_documento_numero, k.numero])) continue;
    fuera.push({
      seccion: 'KYC',
      titulo: k.cliente_nombre,
      detalle: [k.numero, k.cliente_telefono || k.cliente_correo].filter(Boolean).join(' · '),
      ruta: `/kyc?q=${q}`,
      icono: 'fas fa-id-card',
    });
  }

  for (const c of (datos.contratos || [])) {
    if (fuera.filter((r) => r.seccion === 'Contratos').length >= TOPE_POR_SECCION) break;
    if (!coincide(palabras, [c.vendedor_nombre, c.propiedad_descripcion, c.propiedad_direccion,
      c.numero, c.corredor_nombre])) continue;
    fuera.push({
      seccion: 'Contratos',
      titulo: c.vendedor_nombre,
      detalle: [c.numero, c.propiedad_descripcion].filter(Boolean).join(' · '),
      ruta: `/contratos?q=${q}`,
      icono: 'fas fa-file-signature',
    });
  }

  for (const c of (datos.cartas || [])) {
    if (fuera.filter((r) => r.seccion === 'Cartas').length >= TOPE_POR_SECCION) break;
    if (!coincide(palabras, [c.cliente_nombre, c.propietario_nombre, c.propiedad_direccion,
      c.propiedad_municipio, c.numero])) continue;
    fuera.push({
      seccion: 'Cartas',
      titulo: c.cliente_nombre || c.propietario_nombre || 'Sin nombre',
      detalle: [c.numero, c.propiedad_municipio].filter(Boolean).join(' · '),
      ruta: `/cartas?q=${q}`,
      icono: 'fas fa-envelope-open-text',
    });
  }

  return fuera;
}

/**
 * El filtro que usa cada pagina para quedarse solo con lo que coincide.
 * Se usa tanto con el `?q=` que deja el buscador de arriba como con la caja
 * de busqueda propia de la pagina.
 */
export function filtrarPorTexto<T>(
  filas: T[],
  consulta: string,
  campos: (fila: T) => Array<string | null | undefined>,
): T[] {
  const palabras = partir(consulta);
  if (!palabras.length) return filas;
  return filas.filter((f) => coincide(palabras, campos(f)));
}
