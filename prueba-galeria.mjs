// La foto grande de la ficha tiene srcset: si verFoto() no lo quita, el
// navegador ignora el src nuevo y las fotos se ven "congeladas".
// Correr con:  node prueba-galeria.mjs
import { render } from './api/propiedad.js';
const f = [1, 2, 3].map((i) => `https://images.remax-ccamls.com/x/${i}.jpg`);
const html = render({ id: 'x', slug: 'casa', titulo: 'Casa', precio: '$1', tipo_contrato: 'venta', ubicacion: 'X', fotos: f, tipo_propiedad_detalle: 'Casa' });
const fn = html.match(/function verFoto\(i\) \{[\s\S]*?\n        \}/)[0];
const attrs = { srcset: 'vieja', sizes: 'x' };
const hero = { style: {}, removeAttribute: (a) => { delete attrs[a]; } };
const doc = { getElementById: () => hero, querySelectorAll: () => [] };
new Function('document', 'window', 'FICHA_FOTOS', 'FICHA_ALT_BASE', `var FICHA_IDX;${fn};verFoto(2);`)(doc, {}, f, 'Casa');
const ok = !('srcset' in attrs) && hero.src === f[2] && /foto 3/.test(hero.alt);
console.log(ok ? 'OK    la foto grande cambia al tocar una miniatura' : 'FALLA la foto grande queda congelada');
process.exit(ok ? 0 : 1);
