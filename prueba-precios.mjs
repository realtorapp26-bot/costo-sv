// Pruebas de lib/precioRemax.js y del cron. Correr: node prueba-precios.mjs (no usa red)
import { compararPrecio, precioDeInformation, reemplazarPrecioEnTexto } from './lib/precioRemax.js';
let fallos = 0;
const ver = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fallos++; console.log(ok ? 'OK   ' : 'FALLA', n, ok ? '' : JSON.stringify(a)); };
const info = { ListPriceNumber: 220000, CurrencyListPrice: 'USD', Contracttype: 'Sale' };
const rx = precioDeInformation(info);
const p = { precio: '$250,000', tipo_contrato: 'venta', copy_venta: 'Precio: US$250,000.', descripcion_original: null };
ver('lee precio', rx, { monto: 220000, contrato: 'venta' });
ver('otra moneda', precioDeInformation({ ...info, CurrencyListPrice: 'GTQ' }), null);
ver('sin precio', precioDeInformation({ ...info, ListPriceNumber: 0 }), null);
ver('cambia precio y texto', compararPrecio(p, rx).campos, { precio: '$220,000', copy_venta: 'Precio: US$220,000.' });
ver('igual con otro formato', compararPrecio({ ...p, precio: '$220000.00' }, rx), null);
ver('propia solo avisa', compararPrecio({ ...p, captacion_propia: true }, rx).accion, 'avisar');
ver('alquiler contra venta', compararPrecio({ ...p, tipo_contrato: 'alquiler' }, rx).accion, 'avisar');
ver('salto enorme', compararPrecio({ ...p, precio: '$2,200,000' }, rx).accion, 'avisar');
ver('texto a mano', compararPrecio({ ...p, precio: 'Desde $250,000' }, rx), null);
ver('con USD al final', compararPrecio({ ...p, precio: '$250,000 USD' }, rx).ahora, '$220,000');
ver('sin dato', compararPrecio(p, null), null);
ver('no toca otros montos', reemplazarPrecioEnTexto('$90,000,000 $1,090,000 $90,000 $90,000.00 $90000, 90,000', 90000, 75000), '$90,000,000 $1,090,000 $75,000 $75,000 $75,000, 90,000');

// Cron completo con la red simulada
Object.assign(process.env, { SUPABASE_SERVICE_ROLE_KEY: 'x', TELEGRAM_BOT_TOKEN: 'x', TELEGRAM_CHAT_ID: 'x' }); delete process.env.CRON_SECRET;
const base = { ...p, publicada: true, fotos: [], dias_sin_responder: 0 };
const props = [
  { ...base, id: 'a', titulo: 'A', slug: 'a', link_referencia: 'https://share.remax-ccamls.com/show/3093/1' },
  { ...base, id: 'b', titulo: 'B', slug: 'b', captacion_propia: true, link_referencia: 'https://share.remax-ccamls.com/show/3093/1' },
  { ...base, id: 'c', titulo: 'C', slug: 'c', link_referencia: 'https://share.remax-ccamls.com/show/3093/baja' },
  { ...base, id: 'd', titulo: 'D', slug: 'd', link_referencia: 'https://share.remax-ccamls.com/show/3093/escudo' },
  { ...base, id: 'e', titulo: 'E', slug: 'e', id_externo: '003093518033', link_referencia: 'https://www.remax-centralamerica.com/x' },
];
const patches = [], tg = [];
const R = (b, s = 200, h = {}) => new Response(typeof b === 'string' ? b : JSON.stringify(b), { status: s, headers: h });
const errorReal = console.error; console.error = () => {};
globalThis.fetch = async (u, o = {}) => {
  u = String(u);
  if (u.includes('telegram')) { tg.push(JSON.parse(o.body).text); return R({ ok: true }); }
  if (u.includes('/show/3093/baja')) return new Response(null, { status: 302, headers: { location: '/' } });
  if (u.includes('/show/3093/escudo')) return R('x', 403);
  if (u.includes('/show/3093/')) return R(`<script>var information = ${JSON.stringify(info)};</script>`);
  if (o.method === 'PATCH') { patches.push([u.split('id=eq.')[1], JSON.parse(o.body)]); return new Response(null, { status: 204 }); }
  if (u.includes('/propiedades?') && u.includes('dias_sin_responder')) return R(props);
  return R([]);
};
const { default: cron } = await import('./api/chequear-disponibilidad.js');
let cuerpo; await cron({ headers: {} }, { status() { return this; }, json(x) { cuerpo = x; } });
console.error = errorReal;
ver('cron: leidos', cuerpo.precios.leidos, 3);
ver('cron: cambia A y E', cuerpo.precios.cambiados.map((x) => x.titulo), ['A', 'E']);
ver('cron: B queda por revisar', cuerpo.precios.porRevisar.map((x) => x.titulo), ['B']);
ver('cron: precio guardado en A y E', patches.filter((x) => x[1].precio).map((x) => [x[0], x[1].precio]), [['a', '$220,000'], ['e', '$220,000']]);
ver('cron: C sigue contando dias', patches.find((x) => x[0] === 'c')[1], { dias_sin_responder: 1 });
ver('cron: D no se toca', patches.some((x) => x[0] === 'd'), false);
ver('cron: avisa el cambio', tg.some((t) => t.includes('$250,000 → $220,000')), true);
console.log(fallos ? `\n${fallos} FALLAS` : '\nTodo OK'); process.exit(fallos ? 1 : 0);
