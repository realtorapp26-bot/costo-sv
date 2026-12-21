// Limpieza y revisión de fichas: la regla vive en revisar-ficha.js, en la
// raíz del repo, porque la usan también el panel clásico y el servidor
// (importadores y resumen diario). Acá solo se re-exporta para el panel nuevo.
export { limpiarTitulo, revisarFicha, tieneGraves } from '../../../revisar-ficha.js';
export type { AvisoFicha } from '../../../revisar-ficha.js';
