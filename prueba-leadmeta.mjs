// ============================================================
//  Costo SV — Pruebas de lib/leadMeta.js (la prioridad de los leads de Meta)
//
//  Correr con:  node prueba-leadmeta.mjs
//  No usa red, ni Supabase, ni claves. Tarda menos de un segundo.
//
//  POR QUÉ EXISTE: el 🔥/🟡/⚪ que Walter ve en el panel se calcula UNA sola
//  vez, cuando el lead entra por el webhook, y queda escrito en la fila. Si la
//  regla está mal, el error no se nota — el lead aparece en el panel con la
//  etiqueta equivocada y nadie se entera. Eso ya pasó: el formulario nuevo de
//  diciembre de 2026 cambió las opciones de presupuesto por frases sin cifras,
//  y la regla de "caliente" (que exigía "130" y "más de") dejó de poder
//  cumplirse para TODOS los leads.
//
//  Si se cambian las reglas o se agrega un formulario, agregar sus
//  combinaciones acá y correr esto ANTES de desplegar.
// ============================================================

import { calcularPrioridad, mapearRespuestas } from './lib/leadMeta.js';

let fallos = 0;
function chequear(etiqueta, obtenido, esperado) {
  const ok = obtenido === esperado;
  if (!ok) fallos++;
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${etiqueta}${ok ? '' : `  →  dio ${obtenido}, esperaba ${esperado}`}`);
}

// Así arma Meta el `name` de un campo a partir del texto de la pregunta, y
// así manda a veces el VALOR de una respuesta de opción múltiple.
const comoMeta = (s) =>
  String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

// ============================================================
//  Formulario "Calificador general - Propiedades sin SMS (Dic 2026)"
//  1658766205986413 — el de los 7 anuncios de Lead Calificador.
// ============================================================

const PRESUPUESTOS = [
  'Tengo el monto completo',
  'Con crédito ya aprobado',
  'Necesito tramitar crédito',
  'Aún no tengo el monto',
];
const PLAZOS = [
  'Inmediato (este mes)',
  '1 a 3 meses',
  '3 a 6 meses',
  'Solo explorando',
];

// Las 16 combinaciones, escritas a mano a propósito: si alguien cambia una
// regla, esta tabla es la que dice qué se rompió.
const ESPERADO = {
  'Tengo el monto completo|Inmediato (este mes)': 'caliente',
  'Tengo el monto completo|1 a 3 meses': 'caliente',
  'Tengo el monto completo|3 a 6 meses': 'tibio',
  'Tengo el monto completo|Solo explorando': 'frio',
  'Con crédito ya aprobado|Inmediato (este mes)': 'caliente',
  'Con crédito ya aprobado|1 a 3 meses': 'caliente',
  'Con crédito ya aprobado|3 a 6 meses': 'tibio',
  'Con crédito ya aprobado|Solo explorando': 'frio',
  'Necesito tramitar crédito|Inmediato (este mes)': 'tibio',
  'Necesito tramitar crédito|1 a 3 meses': 'tibio',
  'Necesito tramitar crédito|3 a 6 meses': 'tibio',
  'Necesito tramitar crédito|Solo explorando': 'frio',
  'Aún no tengo el monto|Inmediato (este mes)': 'frio',
  'Aún no tengo el monto|1 a 3 meses': 'frio',
  'Aún no tengo el monto|3 a 6 meses': 'frio',
  'Aún no tengo el monto|Solo explorando': 'frio',
};

console.log('=== Formulario 1658766205986413 — respuestas como las ve una persona ===');
for (const presupuesto of PRESUPUESTOS) {
  for (const plazo of PLAZOS) {
    chequear(
      `${presupuesto.padEnd(26)} + ${plazo.padEnd(21)}`,
      calcularPrioridad({ presupuesto, plazo }),
      ESPERADO[`${presupuesto}|${plazo}`],
    );
  }
}

console.log('\n=== Las mismas 16, con guiones bajos (Meta manda así a veces) ===');
for (const presupuesto of PRESUPUESTOS) {
  for (const plazo of PLAZOS) {
    chequear(
      `${comoMeta(presupuesto).padEnd(26)} + ${comoMeta(plazo).padEnd(21)}`,
      calcularPrioridad({ presupuesto: comoMeta(presupuesto), plazo: comoMeta(plazo) }),
      ESPERADO[`${presupuesto}|${plazo}`],
    );
  }
}

// ============================================================
//  Formulario anterior 2195350914711607 — no se debe romper.
//  Su presupuesto más alto decía "más de $130,000".
// ============================================================

console.log('\n=== Formulario anterior 2195350914711607 (no se debe romper) ===');
chequear('más de $130,000 + 1 a 3 meses    ', calcularPrioridad({ presupuesto: 'Más de $130,000', plazo: '1 a 3 meses' }), 'caliente');
chequear('más de $130,000 + solo explorando', calcularPrioridad({ presupuesto: 'Más de $130,000', plazo: 'Solo explorando' }), 'caliente');
chequear('$50,000 a $80,000 + 3 a 6 meses  ', calcularPrioridad({ presupuesto: '$50,000 a $80,000', plazo: '3 a 6 meses' }), 'tibio');
chequear('$50,000 a $80,000 + explorando   ', calcularPrioridad({ presupuesto: '$50,000 a $80,000', plazo: 'Solo explorando' }), 'frio');
// $1,300,000 contiene "130" pero no es el tope de esa escala: el límite de
// palabra (\b) tiene que impedir que lo tome por caliente.
chequear('$1,300,000 no se confunde con 130', calcularPrioridad({ presupuesto: '$1,300,000', plazo: '3 a 6 meses' }), 'tibio');

console.log('\n=== Respuestas incompletas ===');
chequear('no contestó ninguna de las dos   ', calcularPrioridad({ presupuesto: null, plazo: null }), null);
chequear('solo el plazo (inmediato)        ', calcularPrioridad({ presupuesto: null, plazo: 'Inmediato (este mes)' }), 'tibio');
chequear('solo el presupuesto (completo)   ', calcularPrioridad({ presupuesto: 'Tengo el monto completo', plazo: null }), 'tibio');

// ============================================================
//  mapearRespuestas: que las preguntas se reconozcan de verdad.
//  Si el mapeo falla, presupuesto y plazo llegan vacíos y la prioridad
//  sale null aunque las reglas de arriba estén perfectas.
// ============================================================

const PREGUNTAS_REALES = {
  proposito: '¿Para qué buscas la propiedad?',
  presupuesto: '¿Cómo está tu presupuesto para esta propiedad?',
  plazo: '¿En cuánto tiempo planeas comprar?',
};

console.log('\n=== mapearRespuestas con la redacción real del formulario ===');
const respuestasReales = mapearRespuestas([
  { name: 'full_name', values: ['Ana Rivas'] },
  { name: 'phone_number', values: ['+50371234567'] },
  { name: comoMeta(PREGUNTAS_REALES.proposito), values: ['Casa de descanso o playa'] },
  { name: comoMeta(PREGUNTAS_REALES.presupuesto), values: ['Tengo el monto completo'] },
  { name: comoMeta(PREGUNTAS_REALES.plazo), values: ['Inmediato (este mes)'] },
]);
chequear('reconoce el propósito            ', respuestasReales.proposito, 'Casa de descanso o playa');
chequear('reconoce el presupuesto          ', respuestasReales.presupuesto, 'Tengo el monto completo');
chequear('reconoce el plazo                ', respuestasReales.plazo, 'Inmediato (este mes)');
chequear('nada quedó suelto en `otras`     ', respuestasReales.otras.length, 0);
chequear('y la prioridad sale caliente     ', calcularPrioridad(respuestasReales), 'caliente');

// Meta recorta el `name` cuando la pregunta es larga.
console.log('\n=== Con el nombre del campo recortado por Meta ===');
const recortado = mapearRespuestas([
  { name: 'como_esta_tu_presupuesto_para_esta_', values: ['Necesito tramitar crédito'] },
  { name: 'en_cuanto_tiempo_planeas_comprar', values: ['3 a 6 meses'] },
]);
chequear('reconoce el presupuesto recortado', recortado.presupuesto, 'Necesito tramitar crédito');
chequear('y la prioridad sale tibia        ', calcularPrioridad(recortado), 'tibio');

// Red de seguridad: si Walter reescribe una pregunta y ninguna palabra clave
// acierta, se deduce por la RESPUESTA.
console.log('\n=== Red de seguridad: pregunta con redacción desconocida ===');
const desconocida = mapearRespuestas([
  { name: 'pregunta_que_nadie_previo', values: ['Tengo el monto completo'] },
  { name: 'otra_pregunta_rara', values: ['Inmediato (este mes)'] },
]);
chequear('rescata el presupuesto por su valor', desconocida.presupuesto, 'Tengo el monto completo');
chequear('rescata el plazo por su valor      ', desconocida.plazo, 'Inmediato (este mes)');
chequear('y la prioridad sale caliente       ', calcularPrioridad(desconocida), 'caliente');

console.log(fallos === 0 ? '\n>>> TODO PASA' : `\n>>> ${fallos} FALLAS`);
process.exit(fallos ? 1 : 0);
