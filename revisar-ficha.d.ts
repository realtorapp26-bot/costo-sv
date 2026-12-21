// Tipos de revisar-ficha.js para el panel nuevo (TypeScript). El archivo
// .js es la única fuente; esto solo describe lo que exporta.
export interface AvisoFicha {
  nivel: 'grave' | 'aviso';
  campo: string;
  mensaje: string;
}
export function limpiarTitulo(crudo: string | null | undefined): string;
export function revisarFicha(p: Record<string, unknown> | null | undefined): AvisoFicha[];
export function tieneGraves(avisos: AvisoFicha[] | null | undefined): boolean;
