// ============================================================
//  Costo SV — Lectura de las respuestas de un formulario de Meta Lead Ads
//
//  Meta manda las respuestas en field_data, con una clave por pregunta que
//  arma a partir del texto de la pregunta (minúsculas, sin acentos, con
//  guiones bajos, y a veces recortada). Esa clave NO es estable: si Walter
//  edita la redacción de una pregunta, cambia. Por eso acá no se buscan
//  nombres exactos sino PALABRAS CLAVE dentro de la clave normalizada, y
//  siempre se guarda field_data completo en respuestas_raw: si un mapeo
//  falla, el dato no se perdió y se puede recuperar mirando el crudo.
// ============================================================

// NFKC convierte las letras decorativas Unicode (𝗠𝗔𝗨𝗥𝗜𝗖𝗜𝗢, 𝓜𝓪𝓻𝓲𝓪) en
// letras normales. Sin esto el nombre se ve raro en el panel y es
// imposible de buscar.
export function normalizarNombre(s) {
  return String(s || '').normalize('NFKC').replace(/\s+/g, ' ').trim();
}

// Para COMPARAR: además saca acentos y signos, y pasa a minúsculas.
function clave(s) {
  return String(s || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// QUE CLAVES MANDA META PARA NOMBRE / TELEFONO / CORREO.
//
// Cuando el formulario usa los campos PREHECHOS de Meta, las claves llegan en
// ingles (full_name, phone_number, email). Pero si Walter escribe la pregunta
// el mismo -- que es lo que hacen los formularios de Dic 2026 -- Meta manda la
// pregunta convertida en clave, o sea en español: `nombre_completo`,
// `número_de_teléfono`. Del 2026-12-04 al 2026-12-12 eso hizo que TODOS los
// leads entraran como "Lead de Facebook" sin telefono, porque aca solo estaban
// las inglesas.
//
// ESTA ES LA UNICA COPIA DE ESTAS LISTAS. `api/facebook-leadgen.js` las
// importa de aca; tenerlas dos veces fue lo que dejo el webhook a medio
// arreglar mas de una vez en este repo.
//
// La comparacion pasa por `clave()`, asi que no hace falta anotar cada
// variante de acentos, mayusculas ni signos: `número_de_teléfono`,
// `Numero de Telefono` y `numero-de-telefono` son la misma entrada.
export const CAMPOS_NOMBRE = ['full_name', 'first_name', 'nombre_completo', 'nombre'];
export const CAMPOS_TELEFONO = ['phone_number', 'número_de_teléfono', 'teléfono', 'número_de_whatsapp', 'whatsapp', 'celular'];
export const CAMPOS_CORREO = ['email', 'correo_electrónico', 'correo'];

// Cada pregunta se reconoce si la clave contiene ALGUNO de estos grupos
// (un grupo acierta cuando todas sus palabras están presentes).
// `presupuesto` guarda la capacidad de pago, sea compra o alquiler: en los
// formularios de alquiler la pregunta equivalente es "¿puedes dar depósito y
// primer mes de renta?". `plazo` guarda el cuándo: comprar o mudarse.
const PREGUNTAS = {
  proposito: [['proposito'], ['para', 'que', 'busca'], ['para', 'que', 'buscas'], ['uso']],
  presupuesto: [['presupuesto'], ['cuanto', 'invertir'], ['rango', 'precio'], ['monto'],
                ['deposito'], ['primer', 'mes']],
  plazo: [['plazo'], ['cuanto', 'tiempo'], ['cuando', 'compra'], ['cuando', 'piensa'],
          ['cuando'], ['mudarte'], ['mudarse']],
};

// Red de seguridad: si la redaccion de la pregunta cambia y ninguna palabra
// clave acierta, se mira la RESPUESTA. Las opciones de los formularios de
// Walter son fijas, asi que reconocerlas alcanza para saber que pregunta era.
// Sin esto, un cambio de redaccion manda el dato a `otras` y el lead se queda
// sin presupuesto, sin plazo y sin prioridad.
// OJO con el orden: se prueba `presupuesto` antes que `plazo`. "Sí, de
// inmediato" (depósito de alquiler) tiene que caer en presupuesto, no en plazo
// por la pista 'inmediat'. Por eso la pista de acá dice 'de inmediato' y no
// 'inmediat': "Inmediato (este mes)", que SÍ es un plazo, no la activa.
const RESPUESTAS_CONOCIDAS = {
  presupuesto: ['monto completo', 'credito ya aprobado', 'tramitar credito', 'aun no tengo', '130',
                'de inmediato', 'unas semanas', 'negociarlo', 'no por ahora'],
  plazo: ['inmediat', '1 a 3', '3 a 6', 'explorando', 'solo mirando',
          'este mes', '1 a 2', 'meses o mas', 'viendo opciones'],
};

function coincide(claveCampo, grupos) {
  return grupos.some((grupo) => grupo.every((palabra) => claveCampo.includes(palabra)));
}

// Compara por clave normalizada, no por el texto exacto: asi un cambio de
// redaccion de la pregunta (un acento, una mayuscula, un guion) no vuelve a
// dejar al lead sin telefono.
export function valorDe(fieldData, nombres) {
  const buscadas = new Set((nombres || []).map(clave));
  for (const f of fieldData || []) {
    if (buscadas.has(clave(f.name)) && f.values && f.values[0]) return f.values[0];
  }
  return '';
}

// Un lead de prueba de Meta trae literalmente "<test lead: ...>" en los valores.
export function esLeadDePrueba(fieldData) {
  return (fieldData || []).some((f) =>
    (f.values || []).some((v) => /^<test lead/i.test(String(v || '').trim())),
  );
}

export function mapearRespuestas(fieldData) {
  const datos = fieldData || [];
  // Normalizado igual que en `valorDe`: si aca se comparara el texto exacto,
  // un campo reconocido como telefono se guardaria ADEMAS en `otras` y el
  // numero terminaria repetido en las notas del lead.
  const usados = new Set(
    [...CAMPOS_NOMBRE, 'last_name', ...CAMPOS_TELEFONO, ...CAMPOS_CORREO].map(clave),
  );
  const salida = { proposito: null, presupuesto: null, plazo: null, otras: [] };

  for (const f of datos) {
    if (usados.has(clave(f.name))) continue;
    const valor = (f.values && f.values[0]) || '';
    if (!valor) continue;
    const k = clave(f.name);

    let asignada = null;
    for (const campo of Object.keys(PREGUNTAS)) {
      if (!salida[campo] && coincide(k, PREGUNTAS[campo])) { asignada = campo; break; }
    }
    if (!asignada) {
      const kv = clave(valor);
      for (const campo of Object.keys(RESPUESTAS_CONOCIDAS)) {
        if (salida[campo]) continue;
        if (RESPUESTAS_CONOCIDAS[campo].some((pista) => kv.includes(pista))) { asignada = campo; break; }
      }
    }
    if (asignada) salida[asignada] = valor;
    else salida.otras.push(`${f.name.replace(/_/g, ' ')}: ${valor}`);
  }
  return salida;
}

// ============================================================
//  Prioridad del lead (el 🔥/🟡/⚪ que ve Walter en el panel)
//
//  Dos formularios conviven, asi que las reglas se escriben sobre el TEXTO de
//  la respuesta, no sobre el id del formulario: si Walter duplica o edita un
//  formulario el id cambia, el texto de las opciones no.
//
//  Formulario nuevo — "Calificador general - Propiedades sin SMS (Dic 2026)"
//  (1658766205986413), el que usan los 7 anuncios de Lead Calificador:
//    Presupuesto: monto completo / credito ya aprobado / necesito tramitar
//                 credito / aun no tengo el monto
//    Plazo:       inmediato (este mes) / 1 a 3 meses / 3 a 6 meses /
//                 solo explorando
//
//  Formulario de ALQUILER — "Calificador alquiler - Casa San Gabriel sin SMS
//  (Dic 2026)" (1492651109403935), casa de Metropolis San Gabriel a $850/mes:
//    Deposito:  si de inmediato / si en unas semanas / necesito negociarlo /
//               no por ahora                    (va a `presupuesto`)
//    Mudanza:   este mes / en 1 a 2 meses / en 3 meses o mas /
//               solo estoy viendo opciones      (va a `plazo`)
//
//  Formulario anterior (2195350914711607): el presupuesto mas alto decia
//  "mas de 130 mil". Ninguna respuesta de los formularios nuevos contiene ese
//  texto, asi que la regla del 130 sigue viva sin pisar las de abajo.
//
//  La idea es la misma en compra y en alquiler, solo cambian las palabras:
//  🔥 Caliente = puede pagar YA  +  quiere entrar YA.
//                comprar:  monto completo / credito aprobado  +  inmediato / 1 a 3 meses
//                alquilar: deposito de inmediato / en semanas  +  este mes / 1 a 2 meses
//  ⚪ Frio     = lo dijo explicito. comprar: solo explora, o aun no tiene el
//                monto. alquilar: solo esta viendo opciones, o no puede dar
//                deposito por ahora.
//                Gana sobre caliente a proposito: quien tiene el dinero pero
//                solo esta mirando no es una llamada urgente.
//  🟡 Tibio    = contesto algo, pero no llega a caliente.
//  null        = no contesto ninguna de las dos; el panel no muestra etiqueta.
// ============================================================
export function calcularPrioridad({ presupuesto, plazo }) {
  const p = clave(presupuesto);
  const t = clave(plazo);
  if (!p && !t) return null;

  // Formulario anterior: el tope de la escala, caliente por si solo.
  if (/\b130\b/.test(p) && (p.includes('mas de') || p.includes('o mas'))) return 'caliente';

  // Frio explicito. Va antes que caliente a proposito (ver el comentario).
  if (t.includes('explorando') || t.includes('solo mirando') || t.includes('viendo opciones')) return 'frio';
  if (p.includes('aun no tengo') || p.includes('no tengo el monto') || p.includes('no por ahora')) return 'frio';

  const puedePagar = p.includes('monto completo') || p.includes('credito ya aprobado')
    || p.includes('de inmediato') || p.includes('unas semanas');
  // "este mes" cubre tanto "Inmediato (este mes)" de compra como "Este mes"
  // de la mudanza. "en 3 meses o mas" NO entra: /\b1 a 2\b/ no lo toca.
  const quiereYa = t.includes('inmediat') || t.includes('este mes')
    || /\b1 a 3\b/.test(t) || /\b1 a 2\b/.test(t);
  if (puedePagar && quiereYa) return 'caliente';

  return 'tibio';
}

export const PRIORIDAD_EMOJI = { caliente: '🔥', tibio: '🟡', frio: '⚪' };
export const PRIORIDAD_LABEL = { caliente: 'Caliente', tibio: 'Tibio', frio: 'Frío' };
