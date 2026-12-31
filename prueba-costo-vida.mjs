// Pruebas de la calculadora de Costo de Vida (costo-vida.js). Correr: node prueba-costo-vida.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['buscador.js', 'costo-vida.js']) vm.runInContext(readFileSync(new URL('./' + f, import.meta.url), 'utf8'), ctx, { filename: f });
const { calcular, elegir, DATOS } = ctx.CostoVidaGP;
const B = ctx.BuscadorGP;

// Los datos oficiales de la página y del código tienen que ser los mismos.
const html = readFileSync(new URL('./costo-vida.html', import.meta.url), 'utf8');
const enPagina = (attr) => parseFloat((html.match(new RegExp(attr + '[^>]*>\\$?([\\d.,]+)')) || [])[1].replace(/,/g, ''));
assert.equal(enPagina('data-canasta="urbana"'), DATOS.canastaUrbana, 'canasta urbana distinta en la página');
assert.equal(enPagina('data-canasta="rural"'), DATOS.canastaRural, 'canasta rural distinta en la página');
assert.equal(enPagina('data-gasolina'), DATOS.gasolina, 'gasolina distinta en la página');
assert.equal(enPagina('data-tasa'), +(DATOS.tasa * 100).toFixed(2), 'tasa distinta en la página');

// Una familia de 3 con $2,000 en la zona alta.
let r = calcular({ ingreso: 2000, personas: 3, zona: 'alta', prima: 20000 });
assert.ok(r.total > 700 && r.total < 1200, 'gasto razonable: ' + r.total);
assert.equal(Math.round(r.comida), Math.round(270.07 / 3.73 * 3 * 2.2));
assert.ok(r.cuota <= 600 + 1e-9, 'no más del 30 % del ingreso');
assert.ok(r.precio > 0 && r.precio % 1000 === 0);
assert.ok(!r.limitaPrima || r.precio === Math.floor(20000 / 0.1 / 1000) * 1000);

// Con poca prima, la prima pone el límite.
r = calcular({ ingreso: 5000, personas: 2, zona: 'media', prima: 10000 });
assert.ok(r.limitaPrima);
assert.equal(r.precio, 100000);
assert.ok(r.porCuota > r.precio);

// Sin ingreso no alcanza para nada y no truena.
r = calcular({ ingreso: 0, personas: 4, zona: 'campo', prima: 0 });
assert.equal(r.precio, 0); assert.equal(r.renta, 0); assert.ok(r.falta);

// El campo usa la canasta rural.
assert.equal(Math.round(calcular({ ingreso: 1000, personas: 1, zona: 'campo' }).comida), Math.round(192.30 / 4.26 * 1.8));

// Propiedades: solo casas y apartamentos, del tipo de operación, dentro del tope.
const indice = JSON.parse(readFileSync(process.argv[2] || new URL('./prueba-costo-vida.json', import.meta.url), 'utf8')).map(B.indexar);
let e = elegir(indice, 'alta', 'venta', 300000);
assert.ok(e.lista.length > 0 && !e.otraZona);
e.lista.forEach((x) => { assert.ok(x.precio <= 300000); assert.equal(x.op, 'venta'); assert.ok(x.tipos.includes('casa') || x.tipos.includes('apartamento')); });
assert.ok(!e.lista.some((x) => x.tipos.includes('terreno')));
e = elegir(indice, 'playa', 'venta', 300000);
assert.ok(e.lista.every((x) => x.tipos.includes('playa') || x.zonas.some((z) => ['Costa del Sol', 'Surf City'].includes(z))));
e = elegir(indice, 'alta', 'alquiler', 1000);
assert.ok(e.otraZona, 'sin alquileres en la zona alta se ofrecen otras zonas');
assert.ok(e.lista.every((x) => x.op === 'alquiler' && !x.tipos.includes('comercial')));
assert.equal(elegir(indice, 'todo', 'venta', 50000).lista.length, 0);

console.log('prueba-costo-vida: todo bien');
