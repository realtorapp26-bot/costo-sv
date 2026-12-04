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

const CAMPOS_NOMBRE = ['full_name', 'first_name'];
const CAMPOS_TELEFONO = ['phone_number'];
const CAMPOS_CORREO = ['email'];

// Cada pregunta se reconoce si la clave contiene ALGUNO de estos grupos
// (un grupo acierta cuando todas sus palabras están presentes).
const PREGUNTAS = {
  proposito: [['proposito'], ['para', 'que', 'busca'], ['para', 'que', 'buscas'], ['uso']],
  presupuesto: [['presupuesto'], ['cuanto', 'invertir'], ['rango', 'precio'], ['monto']],
  plazo: [['plazo'], ['cuanto', 'tiempo'], ['cuando', 'compra'], ['cuando', 'piensa'], ['cuando']],
};

// Red de seguridad: si la redaccion de la pregunta cambia y ninguna palabra
// clave acierta, se mira la RESPUESTA. Las opciones de los formularios de
// Walter son fijas, asi que reconocerlas alcanza para saber que pregunta era.
// Sin esto, un cambio de redaccion manda el dato a `otras` y el lead se queda
// sin presupuesto, sin plazo y sin prioridad.
const RESPUESTAS_CONOCIDAS = {
  presupuesto: ['monto completo', 'credito ya aprobado', 'tramitar credito', 'aun no tengo', '130'],
  plazo: ['inmediat', '1 a 3', '3 a 6', 'explorando', 'solo mirando'],
};

function coincide(claveCampo, grupos) {
  return grupos.some((grupo) => grupo.every((palabra) => claveCampo.includes(palabra)));
}

export function valorDe(fieldData, nombres) {
  for (const f of fieldData || []) {
    if (nombres.includes(f.name) && f.values && f.values[0]) return f.values[0];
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
  const usados = new Set([...CAMPOS_NOMBRE, 'last_name', ...CAMPOS_TELEFONO, ...CAMPOS_CORREO]);
  const salida = { proposito: null, presupuesto: null, plazo: null, otras: [] };

  for (const f of datos) {
    if (usados.has(f.name)) continue;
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
//  Formulario anterior (2195350914711607): el presupuesto mas alto decia
//  "mas de 130 mil". Ninguna respuesta del formulario nuevo contiene ese
//  texto, asi que la regla del 130 sigue viva sin pisar las de abajo.
//
//  🔥 Caliente = tiene con que pagar YA (monto completo o credito aprobado)
//                y quiere comprar ya (inmediato o 1 a 3 meses).
//  ⚪ Frio     = lo dijo explicito: solo explora, o todavia no tiene el monto.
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

  if (t.includes('explorando') || t.includes('solo mirando')) return 'frio';
  if (p.includes('aun no tengo') || p.includes('no tengo el monto')) return 'frio';

  const puedePagar = p.includes('monto completo') || p.includes('credito ya aprobado');
  const quiereYa = t.includes('inmediat') || /\b1 a 3\b/.test(t);
  if (puedePagar && quiereYa) return 'caliente';

  return 'tibio';
}

export const PRIORIDAD_EMOJI = { caliente: '🔥', tibio: '🟡', frio: '⚪' };
export const PRIORIDAD_LABEL = { caliente: 'Caliente', tibio: 'Tibio', frio: 'Frío' };
