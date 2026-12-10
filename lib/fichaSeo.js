// ============================================================
//  Costo SV — Datos de SEO derivados de una fila de `propiedades`
//
//  POR QUÉ EXISTE ESTE ARCHIVO
//  Tres consumidores necesitan exactamente los mismos textos derivados de
//  una propiedad, y antes cada uno los armaba a su manera:
//    - api/propiedad.js   -> <title>, og:title, JSON-LD, alt de las fotos
//    - build-listado.mjs  -> las tarjetas estáticas de propiedades.html
//    - (futuro) el feed de Meta, que pide ciudad/departamento separados
//  El repo ya se quemó cuatro veces con "dos copias de la misma lógica"
//  (títulos, precios, dominios de imagen, lectura de la respuesta de
//  Claude). Esta vez la lógica nace en un solo lugar.
//
//  REGLA DE ORO: acá NO se inventa nada. Todo sale de la fila. Si un dato
//  no está, la función devuelve null y el llamador omite el campo — nunca
//  rellena con un valor plausible.
// ============================================================
import { precioFmt } from './formato.js';

// Largo máximo del <title>. Google corta alrededor de los 580 px, que en la
// práctica son ~60 caracteres; más allá de eso la cola ("| RE/MAX") no se ve
// y la zona queda cortada a la mitad por el buscador en vez de por nosotros.
export const LARGO_TITULO = 60;

// `tipo_propiedad_detalle` viene del listado de RE/MAX y está poblado en las
// 99 propiedades publicadas, pero con etiquetas de sistema ("Lote/Terreno",
// "Apto/Condominio") que no se escriben así en un título. Acá se traducen a
// la palabra que usaría una persona.
const TIPO_CORTO = {
  'lote/terreno': 'Terreno',
  'lote': 'Terreno',
  'terreno': 'Terreno',
  'casa/villa': 'Casa',
  'casa': 'Casa',
  'villa': 'Casa',
  'apto/condominio': 'Apartamento',
  'apartamento': 'Apartamento',
  'condominio': 'Apartamento',
  'rancho': 'Rancho',
  'rancho de playa': 'Rancho de playa',
  'negocio': 'Local',
  'comercial': 'Local comercial',
  'local comercial': 'Local comercial',
  'oficina': 'Oficina',
  'bodega': 'Bodega',
  'edificio': 'Edificio',
  'multifamiliar': 'Edificio multifamiliar',
  'finca': 'Finca',
  'hacienda': 'Finca',
  'quinta': 'Quinta',
  'hotel': 'Hotel',
};

// Red de seguridad por si algún día entra una propiedad sin
// `tipo_propiedad_detalle`: se lee del propio título, que siempre existe.
const TIPO_EN_TITULO = [
  ['rancho de playa', 'Rancho de playa'],
  ['rancho', 'Rancho'],
  ['terreno', 'Terreno'],
  ['lote', 'Terreno'],
  ['apartamento', 'Apartamento'],
  ['apto', 'Apartamento'],
  ['finca', 'Finca'],
  ['quinta', 'Quinta'],
  ['local', 'Local comercial'],
  ['bodega', 'Bodega'],
  ['oficina', 'Oficina'],
  ['edificio', 'Edificio'],
  ['hotel', 'Hotel'],
  ['casa', 'Casa'],
];

// Los 14 departamentos de El Salvador. Sirven para partir `ubicacion` (que es
// texto libre, "Localidad, Departamento") en addressLocality + addressRegion
// sin tener que adivinar por posición: se busca cuál de los pedazos ES un
// departamento.
const DEPARTAMENTOS = [
  'Ahuachapán', 'Santa Ana', 'Sonsonate', 'La Libertad', 'Chalatenango',
  'Cuscatlán', 'San Salvador', 'La Paz', 'Cabañas', 'San Vicente',
  'Usulután', 'San Miguel', 'Morazán', 'La Unión',
];

export function normalizar(texto) {
  return String(texto == null ? '' : texto)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const DEPTOS_NORM = new Map(DEPARTAMENTOS.map((d) => [normalizar(d), d]));

// "Lote/Terreno" -> "Terreno". Nunca devuelve vacío.
export function tipoCorto(p) {
  const detalle = normalizar(p && p.tipo_propiedad_detalle);
  if (detalle && TIPO_CORTO[detalle]) return TIPO_CORTO[detalle];

  const titulo = normalizar(p && p.titulo);
  for (const [clave, bonito] of TIPO_EN_TITULO) {
    if (titulo.includes(clave)) return bonito;
  }
  // Si el detalle existe pero no está en la tabla, se respeta tal cual con la
  // primera letra en mayúscula: es un dato real, solo que desconocido acá.
  const crudo = String((p && p.tipo_propiedad_detalle) || '').trim();
  if (crudo) return crudo.charAt(0).toUpperCase() + crudo.slice(1);
  return 'Propiedad';
}

// `ubicacion` partida en pedazos, de lo más específico a lo más general, ya
// sin el país (que no aporta nada en un título ni en una zona).
export function zonaPartes(ubicacion) {
  return String(ubicacion == null ? '' : ubicacion)
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .filter((t) => normalizar(t) !== 'el salvador');
}

// addressLocality / addressRegion / addressCountry a partir del texto libre.
// Devuelve { locality, region } y `region` puede ser null cuando la ubicación
// no nombra ningún departamento (p. ej. "Los Cóbanos").
export function direccionPartes(ubicacion) {
  const partes = zonaPartes(ubicacion);
  if (!partes.length) return { locality: null, region: null };

  // El ÚLTIMO pedazo que sea un departamento es el departamento: en
  // "San Salvador, Centro Histórico" el primero también lo es por nombre,
  // pero lo que manda es el de más abajo en la jerarquía escrita.
  let idx = -1;
  for (let i = partes.length - 1; i >= 0; i--) {
    if (DEPTOS_NORM.has(normalizar(partes[i]))) { idx = i; break; }
  }
  if (idx === -1) return { locality: partes.join(', '), region: null };

  const region = DEPTOS_NORM.get(normalizar(partes[idx]));
  const resto = partes.filter((_, i) => i !== idx);
  return { locality: resto.length ? resto.join(', ') : region, region };
}

// "Terreno en Golden Lake, Costa del Sol" recortado para que lo que venga
// después (el precio, o "— foto 3") entre en el largo disponible.
// Se recorta tirando los pedazos MÁS GENERALES primero: el departamento se
// sobreentiende, el nombre del residencial no.
export function tipoZona(p, largoMax) {
  const tipo = tipoCorto(p);
  const partes = zonaPartes(p && p.ubicacion);
  if (!partes.length) return tipo;

  // Se prueba quedarse con el tramo más específico que entre: primero
  // "Golden Lake, Costa del Sol, La Herradura, La Paz", después sin el
  // departamento, y así. Si el pedazo más específico es tan largo que no
  // entra ni solo (pasa con direcciones tipo "5a Avenida Sur y Pasaje…"),
  // se baja un nivel y se usa el municipio: "Casa en Nejapa, San Salvador"
  // se lee bien y "Casa en Urbanización Metrópolis San Ga…" no.
  for (let i = 0; i < partes.length; i++) {
    for (let j = partes.length; j > i; j--) {
      const texto = `${tipo} en ${partes.slice(i, j).join(', ')}`;
      if (texto.length <= largoMax) return texto;
    }
  }
  // Nada entra ni de a un pedazo: recién acá se corta con puntos suspensivos.
  // `${tipo} en ` son tipo.length + 4 caracteres, y el "…" suma 1 más.
  const espacio = largoMax - (tipo.length + 5);
  if (espacio <= 0) return tipo;
  const corto = partes.reduce((a, b) => (b.length < a.length ? b : a));
  return `${tipo} en ${corto.slice(0, espacio).trim()}…`;
}

// El <title> de la ficha: "<Tipo> en <Zona> — $<precio> | RE/MAX", ≤ 60.
// El <h1> NO usa esto: ahí sigue el título completo que escribió el agente.
export function tituloCortoFicha(p) {
  const precio = (p && p.precio) ? precioFmt(p.precio, p.tipo_contrato) : '';
  const etiqueta = precio || (p && p.tipo_contrato === 'alquiler' ? 'Alquiler' : 'Venta');
  const cola = ` — ${etiqueta} | RE/MAX`;
  return tipoZona(p, LARGO_TITULO - cola.length) + cola;
}

// alt de cada foto: "Terreno en Golden Lake, Costa del Sol — foto 3".
// Corto a propósito: un alt que repite el título largo entero es ruido para
// un lector de pantalla y no describe la foto.
export function altFoto(p, numero) {
  const cola = numero ? ` — foto ${numero}` : '';
  return tipoZona(p, 45) + cola;
}

// Área en metros cuadrados como NÚMERO, o null.
// Se usa para floorSize/lotSize del JSON-LD, que llevan unitCode MTK: si el
// dato está en varas cuadradas o en manzanas, declararlo como m² sería
// publicar una medida falsa, así que se devuelve null y el campo se omite.
// La ficha sigue mostrando el texto original tal cual lo cargó el agente.
export function areaM2(crudo) {
  const t = String(crudo == null ? '' : crudo).trim();
  if (!t) return null;
  // Rangos ("245-380 m²") no son una medida única: no van al JSON-LD.
  if (/\d\s*[-–]\s*\d/.test(t)) return null;
  const enMetros = /m\s*(2|²)/i.test(t);
  const otraUnidad = /(v\s*(2|²)|vr\s*2|vara|manzana|hect|acre|pie|ft)/i.test(t);
  // Sin unidad escrita se asume m², que es lo que carga el panel.
  if (!enMetros && otraUnidad) return null;
  const m = t.match(/\d[\d.,]*/);
  if (!m) return null;
  const n = parseFloat(m[0].replace(/,/g, ''));
  if (!isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

// Tipo de schema.org que corresponde al inmueble, o null si ninguno aplica.
//
// POR QUÉ IMPORTA Y NO ES COSMÉTICO: las propiedades `floorSize`,
// `numberOfRooms` y `numberOfBathroomsTotal` solo son válidas sobre
// `Accommodation` y sus subtipos (comprobado contra el vocabulario oficial de
// schema.org el 2026-12-10; con `Residence` el validador las marca como
// campo desconocido y las ignora). Y un terreno o un local NO son
// alojamiento: ahí no se declara ninguno de esos campos, porque sería
// afirmar que el lote tiene habitaciones.
const TIPO_SCHEMA = {
  'Casa': 'House',
  'Rancho': 'House',
  'Rancho de playa': 'House',
  'Quinta': 'House',
  'Apartamento': 'Apartment',
  'Edificio': 'Accommodation',
  'Edificio multifamiliar': 'Accommodation',
  'Hotel': 'Accommodation',
};

export function tipoAlojamientoSchema(p) {
  return TIPO_SCHEMA[tipoCorto(p)] || null;
}

// Habitaciones/baños llegan como texto ("3", "2.5", "3 a 4"). Solo pasa al
// JSON-LD lo que es un número limpio.
export function numeroLimpio(crudo) {
  const t = String(crudo == null ? '' : crudo).trim();
  if (!t || !/^\d+([.,]\d+)?$/.test(t)) return null;
  const n = parseFloat(t.replace(',', '.'));
  return isFinite(n) && n > 0 ? n : null;
}
