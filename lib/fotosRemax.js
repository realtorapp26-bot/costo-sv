// ============================================================
//  Costo SV — Qué fotos de una página de RE/MAX son de la propiedad
//
//  Antes se descartaba todo lo que dijera "logo" en la dirección. Pero hay
//  agentes que suben sus fotos con la marca de agua y el archivo se llama
//  "IMG_8868-logo_….jpg": la finca Casa Grande ($6M) salía con cero fotos
//  (2026-12-30). La carpeta con el código de la propiedad manda sobre el nombre.
// ============================================================
const DE_LA_PROPIEDAD = /^https?:\/\/images\.remax-ccamls\.com\/\d{7,12}\//i;
const DECORACION = /logo|favicon|icon|avatar|userfiles|profile/i;

export function fotosDePagina(html) {
  const vistas = new Set();
  const fotos = [];
  // Entre comillas se permite el espacio (hay archivos "Foto ataco 1.jpg").
  for (const m of String(html || '').matchAll(/(?:src|href)="(https?:\/\/[^"]+\.(?:jpg|jpeg|png|webp))"/gi)) {
    const u = m[1].replace(/ /g, '%20');
    if (!DE_LA_PROPIEDAD.test(u) && DECORACION.test(u)) continue;
    // La misma foto subida dos veces: mismo nombre y mismo final de código.
    const clave = u.replace(/_[0-9a-f]{20,34}([0-9a-f]{8,20}\.\w+)$/i, '_$1');
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    fotos.push(u);
  }
  return fotos;
}
