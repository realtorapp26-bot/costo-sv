// ============================================================
//  Costo SV — Medidas tal como vienen de RE/MAX
//
//  RE/MAX escribe "1,098.25" y parseFloat() corta en la coma: el terreno de
//  1,098 m² se publicaba como "1 m²" (pasó en 20 fichas, 2026-12-30).
//  Unidades: "Mt2" son metros; "Vr2" y "Sq. Vr." son varas cuadradas.
// ============================================================
export function areaConUnidad(valor, unidadEtiqueta) {
  const n = parseFloat(String(valor == null ? '' : valor).replace(/,/g, ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  const etiqueta = String(unidadEtiqueta || '').replace(/<[^>]+>/g, '').trim();
  const unidad = /vr|vara/i.test(etiqueta) ? 'v²' : /mt|m2|m²|metro|sq\.?\s*m/i.test(etiqueta) ? 'm²' : etiqueta;
  return `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${unidad}`.trim();
}
