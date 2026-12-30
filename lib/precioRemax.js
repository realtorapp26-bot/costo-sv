// ============================================================
//  Costo SV — Mantener los precios iguales a los de RE/MAX
//
//  Lo usa el cron api/chequear-disponibilidad.js, que ya abre una vez al día
//  la página pública de cada propiedad para saber si sigue activa. Esa misma
//  página trae el precio vigente en `var information` (ListPriceNumber), así
//  que se compara ahí mismo: ni una visita más, y sin usuario ni clave.
//
//  Pedido por Walter el 2026-12-30, después de encontrar ocho precios viejos.
//
//  QUÉ NO CAMBIA SOLO (solo avisa por Telegram):
//    - Las captaciones propias: ese precio lo decide Walter, no RE/MAX.
//    - Un salto mayor de SALTO_MAXIMO: casi siempre es un error de tipeo en
//      RE/MAX (un cero de más o de menos).
//    - Venta contra alquiler, u otra moneda que no sea dólares.
// ============================================================

import { precioANumero } from './formato.js';

export const SALTO_MAXIMO = 0.4;

const conComas = (n) => '$' + n.toLocaleString('en-US');

// Precio vigente según RE/MAX, o null si la página no lo trae claro.
export function precioDeInformation(info) {
  if (!info) return null;
  if (info.CurrencyListPrice && info.CurrencyListPrice !== 'USD') return null;
  const n = Math.round(Number(info.ListPriceNumber));
  if (!Number.isFinite(n) || n <= 0) return null;
  const c = String(info.Contracttype || '').toLowerCase();
  const contrato = /rent|lease/.test(c) ? 'alquiler' : /sale/.test(c) ? 'venta' : null;
  return { monto: n, contrato };
}

// Cambia el precio viejo por el nuevo dentro de un texto. Solo toca el monto
// exacto con signo de dólar: "$90,000" no debe alterar "$90,000,000".
export function reemplazarPrecioEnTexto(texto, viejo, nuevo) {
  if (!texto) return texto;
  const formas = [viejo.toLocaleString('en-US'), String(viejo)].join('|');
  return String(texto).replace(
    new RegExp(`(\\$\\s?)(?:${formas})(?:\\.00)?(?![\\d]|[.,]\\d)`, 'g'),
    (_, signo) => signo + nuevo.toLocaleString('en-US'),
  );
}

// null = no hay nada que hacer.
// { accion: 'cambiar', antes, ahora, campos } | { accion: 'avisar', antes, ahora, razon }
export function compararPrecio(propiedad, remax) {
  if (!remax) return null;
  const actual = precioANumero(String(propiedad.precio || '').replace(/\s*USD\s*$/i, ''));
  // "Desde $97,000" o "Precio a consultar" los escribió Walter a propósito.
  if (actual === null || actual <= 0 || actual === remax.monto) return null;

  const base = { antes: conComas(actual), ahora: conComas(remax.monto) };
  if (propiedad.captacion_propia) return { ...base, accion: 'avisar', razon: 'es captación propia' };
  if (remax.contrato && propiedad.tipo_contrato && remax.contrato !== propiedad.tipo_contrato) {
    return { ...base, accion: 'avisar', razon: 'en RE/MAX figura como ' + remax.contrato };
  }
  if (Math.abs(remax.monto - actual) / actual > SALTO_MAXIMO) {
    return { ...base, accion: 'avisar', razon: 'el cambio es muy grande, puede ser un error' };
  }

  const campos = { precio: base.ahora };
  for (const campo of ['copy_venta', 'descripcion_original']) {
    const nuevo = reemplazarPrecioEnTexto(propiedad[campo], actual, remax.monto);
    if (nuevo !== propiedad[campo]) campos[campo] = nuevo;
  }
  return { ...base, accion: 'cambiar', campos };
}
