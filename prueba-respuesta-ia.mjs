// ============================================================
//  Costo SV - Pruebas de textoDeRespuesta() (lib/fichaRemax.js)
//
//  Correr con:  node prueba-respuesta-ia.mjs
//  No usa red: son respuestas de la API de Claude armadas a mano.
//
//  POR QUE EXISTE: el 2026-12-09 la importacion por link empezo a fallar
//  con "La IA no devolvio un formato entendible". El servidor pedia bien y
//  Claude respondia bien; el codigo leia `content[0].text`, y en los
//  modelos actuales el razonamiento viene siempre activado y llega como un
//  bloque propio que puede ir PRIMERO y no tiene `.text`.
//
//  Lo peor del bug es como se ve desde afuera: falla a veces si y a veces
//  no, segun si el modelo razono en esa llamada. En el resumen de Telegram
//  ni siquiera fallaba -- mandaba el texto de respaldo como si nada.
//
//  Estaba copiado en cuatro archivos y solo dos tenian la version correcta.
//  Ahora hay una sola funcion; esto la cuida.
// ============================================================

import { textoDeRespuesta } from './lib/fichaRemax.js';

let fallos = 0;
const chequear = (etiqueta, ok) => {
  if (!ok) fallos++;
  console.log((ok ? 'OK   ' : 'FALLA') + ' ' + etiqueta);
};

console.log('=== El caso que rompio la importacion ===');
// Esta es la forma exacta que tumbaba a api/extraer-datos.js: el bloque 0
// es el razonamiento, no la respuesta.
const conThinking = {
  content: [
    { type: 'thinking', thinking: 'El usuario pego un listado de RE/MAX...' },
    { type: 'text', text: '{"titulo":"Casa en venta en Ataco"}' },
  ],
};
chequear('el texto se lee aunque piense primero',
  textoDeRespuesta(conThinking) === '{"titulo":"Casa en venta en Ataco"}');
chequear('y el JSON se puede parsear          ',
  JSON.parse(textoDeRespuesta(conThinking)).titulo === 'Casa en venta en Ataco');

console.log('');
console.log('=== Las otras formas que manda la API ===');
chequear('respuesta de solo texto             ',
  textoDeRespuesta({ content: [{ type: 'text', text: 'hola' }] }) === 'hola');
chequear('varios bloques de texto se unen     ',
  textoDeRespuesta({ content: [{ type: 'text', text: 'uno ' }, { type: 'text', text: 'dos' }] }) === 'uno dos');
chequear('los espacios de los bordes se van   ',
  textoDeRespuesta({ content: [{ type: 'text', text: '  hola  ' }] }) === 'hola');

console.log('');
console.log('=== Lo que no debe tirar ===');
// Si esto tirara, el error que ve Walter seria un 500 pelado en vez del
// mensaje que explica que paso.
chequear('solo razonamiento, sin texto        ',
  textoDeRespuesta({ content: [{ type: 'thinking', thinking: 'mmm' }] }) === '');
chequear('content vacio                       ', textoDeRespuesta({ content: [] }) === '');
chequear('sin content                         ', textoDeRespuesta({}) === '');
chequear('null                                ', textoDeRespuesta(null) === '');
chequear('un bloque nulo en el medio          ',
  textoDeRespuesta({ content: [null, { type: 'text', text: 'a' }] }) === 'a');
chequear('un tipo que todavia no existe       ',
  textoDeRespuesta({ content: [{ type: 'tool_use', id: 'x' }, { type: 'text', text: 'b' }] }) === 'b');

console.log('');
console.log(fallos === 0 ? '>>> TODO PASA' : '>>> ' + fallos + ' FALLAS');
process.exit(fallos ? 1 : 0);
