// ============================================================
//  Costo SV - Pruebas de lib/contactoRemax.js
//
//  Correr con:  node prueba-contactos.mjs
//  No usa red. Los bloques de HTML son copias de paginas reales de RE/MAX.
//
//  POR QUE EXISTE: el panel muestra el telefono del agente que tiene cada
//  propiedad y Walter llama desde ahi. Si el parseo se rompe (RE/MAX cambia
//  una clave del bloque), el panel no se cae: muestra el dato vacio, que se
//  parece demasiado a "esta propiedad no tiene agente". Sin estas pruebas
//  eso solo se descubre cuando Walter necesita llamar y no puede.
// ============================================================

import { contactoDesdeHtml, telefonoLlamable, claveListado, linkParaLeer, hostPermitido } from './lib/contactoRemax.js';

let fallos = 0;
const chequear = (etiqueta, ok) => {
  if (!ok) fallos++;
  console.log((ok ? 'OK   ' : 'FALLA') + ' ' + etiqueta);
};

const ELITE = 'var information = {"videolink":null,"memberpublic":3093,"listingdate":"\\/Date(1796083200000)\\/","Member":"Walter Guerrero","officeID":"R0700252","office":"RE/MAX ELITE","mobile":"503 70381941","remaxemail":"walter.guerrero@remax-elite.com.sv","comments":null};';
const ALTIUS = 'var information = {"Member":"Karen Fuentes","officeID":"R0700338","office":"RE/MAX ALTIUS","mobile":"503 79201457","remaxemail":"karen.fuentes@remaxaltium.com"};';
const ACENTOS = 'var information = {"Member":"Claudia Ba\\u00f1os","office":"RE/MAX A\\u0026B","mobile":"503 7759-6450","remaxemail":"claudia@example.com"};';
const CENTRAL = 'var information = {"Member":"Juan Valle","office":"RE/MAX CENTRAL","mobile":"503 22230000","remaxemail":"juanjose.valle@remax-central.com.sv"};';
const PORTADA = '<html><body><h1>RE/MAX Central America</h1></body></html>';

console.log('=== Lee el agente de la pagina ===');
const e = contactoDesdeHtml(ELITE);
chequear('nombre del agente                  ', e.agente === 'Walter Guerrero');
chequear('oficina                            ', e.oficina === 'RE/MAX ELITE');
chequear('correo                             ', e.correo === 'walter.guerrero@remax-elite.com.sv');
chequear('telefono listo para llamar         ', e.telefono === '+50370381941');
chequear('y tambien como lo escribio RE/MAX  ', e.telefono_crudo === '503 70381941');

const a = contactoDesdeHtml(ALTIUS);
chequear('otra oficina, otro agente          ', a.agente === 'Karen Fuentes' && a.oficina === 'RE/MAX ALTIUS');

console.log('');
console.log('=== Texto escapado ===');
const ac = contactoDesdeHtml(ACENTOS);
chequear('la tilde escapada se desarma       ', ac.agente === 'Claudia Baños');
chequear('el & escapado tambien              ', ac.oficina === 'RE/MAX A&B');
chequear('telefono con guion                 ', ac.telefono === '+50377596450');

console.log('');
console.log('=== Lo que NO debe pasar ===');
// "remaxemail" termina en "email": buscar "email" no debe quedarse con el
// pedazo final de la otra clave y devolver un correo partido.
chequear('"email" no se come a "remaxemail"  ', contactoDesdeHtml(CENTRAL).correo === 'juanjose.valle@remax-central.com.sv');
chequear('la portada del portal no es ficha  ', contactoDesdeHtml(PORTADA) === null);
chequear('una pagina vacia tampoco           ', contactoDesdeHtml('') === null);
chequear('ni algo que no sea texto           ', contactoDesdeHtml(null) === null);

console.log('');
console.log('=== Telefono llamable ===');
chequear('ya con codigo de pais              ', telefonoLlamable('503 7038 1941') === '+50370381941');
chequear('sin codigo de pais se le agrega    ', telefonoLlamable('7038-1941') === '+50370381941');
chequear('un fijo de 8 cifras tambien        ', telefonoLlamable('2223-0000') === '+50322230000');
chequear('basura devuelve nada               ', telefonoLlamable('sin numero') === null);
chequear('vacio devuelve nada                ', telefonoLlamable(null) === null);

console.log('');
console.log('=== De que link se lee ===');
// El portal publico responde 403 al servidor; el host de share contesta
// siempre. Los dos links llevan la misma clave de listado al final.
chequear('clave del link de share            ', claveListado('https://share.remax-ccamls.com/show/3093/002523093010') === '002523093010');
chequear('clave del link del portal          ', claveListado('https://www.remax-centralamerica.com/el-salvador/ahuachapan/land-for-s-003093518033') === '003093518033');
chequear('un link del portal se lee por share',
  linkParaLeer('https://www.remax-centralamerica.com/el-salvador/ahuachapan/land-for-s-003093518033')
    === 'https://share.remax-ccamls.com/show/3093/003093518033');
chequear('uno de share se queda igual        ',
  linkParaLeer('https://share.remax-ccamls.com/show/3093/002523093010')
    === 'https://share.remax-ccamls.com/show/3093/002523093010');
chequear('sin clave no se inventa un link    ', linkParaLeer('https://share.remax-ccamls.com/s/pWoJsHQ') === 'https://share.remax-ccamls.com/s/pWoJsHQ');

console.log('');
console.log('=== Lista blanca de hosts ===');
// Sin esto la funcion del panel seria un proxy abierto a cualquier direccion.
chequear('share de RE/MAX, si                ', hostPermitido('https://share.remax-ccamls.com/show/3093/1') === true);
chequear('portal de RE/MAX, si               ', hostPermitido('https://www.remax-centralamerica.com/x') === true);
chequear('cualquier otro sitio, no           ', hostPermitido('https://ejemplo.com/x') === false);
chequear('un host que solo TERMINA parecido  ', hostPermitido('https://remax-ccamls.com.malo.net/x') === false);
chequear('file:// no                         ', hostPermitido('file:///etc/passwd') === false);
chequear('basura no                          ', hostPermitido('no es un link') === false);

console.log('');
console.log(fallos === 0 ? '>>> TODO PASA' : '>>> ' + fallos + ' FALLAS');
process.exit(fallos ? 1 : 0);
