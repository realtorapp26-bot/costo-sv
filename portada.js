// ============================================================
//  Guerrero Properties — contenido vivo de la portada
//  Mismo código en dos lugares: el build (build-listado.mjs) lo usa para dejar
//  el HTML ya escrito para los buscadores, y el navegador lo vuelve a pintar
//  con los datos del momento. Necesita buscador.js.
// ============================================================
(function (raiz) {
  'use strict';
  var B = raiz.BuscadorGP, esc = B.esc;
  var ICONO = { casa: 'fa-house', apartamento: 'fa-building', terreno: 'fa-mountain-sun', casaplaya: 'fa-umbrella-beach', campo: 'fa-tree', comercial: 'fa-store', elite: 'fa-gem' };
  var NOMBRE = { casaplaya: 'Casas de playa' };
  // Zonas de la cuadrícula: solo se muestran las que tienen propiedades hoy.
  var ZONAS = ['Costa del Sol', 'Ruta de las Flores', 'Surf City', 'Colonia Escalón', 'San Salvador', 'La Palma', 'Los Naranjos', 'Acajutla y Los Cóbanos'];

  function tarjeta(x, u) {
    var p = x.p, foto = (p.fotos || [])[0];
    var d = [p.habitaciones && p.habitaciones !== '0' ? esc(p.habitaciones) + ' hab.' : '', p.banos && p.banos !== '0' ? esc(p.banos).replace(/ y (\d+) medios?/, '.5') + ' baños' : '', p.m2 ? esc(u.area(p.m2)) : ''].filter(Boolean);
    return '<a class="pc" href="' + esc(B.ficha(p)) + '"><span class="pc-foto">' + (foto ? '<img src="' + esc(u.img(foto, 600, 70)) + '" data-otra="' + esc(foto) + '" alt="' + esc(p.titulo) + '" loading="lazy" decoding="async">' : '')
      + (x.op === 'alquiler' ? '<em>Alquiler</em>' : '') + '</span><span class="pc-precio">' + esc(u.precio(p.precio, x.op)) + '</span>'
      + '<span class="pc-t">' + esc(p.titulo) + '</span><span class="pc-u">' + esc(x.zonas[0] || p.ubicacion) + '</span>'
      + '<span class="pc-d">' + d.join(' · ') + '</span></a>';
  }

  function armar(propiedades, u) {
    var ix = propiedades.map(B.indexar), F = function (f) { return B.filtrar(ix, f); }, usadas = {}, h = {};
    h.tipos = Object.keys(ICONO).map(function (k) {
      var n = F({ tipo: k }).length;
      return n ? '<a' + (k === 'elite' ? ' class="pt-elite"' : '') + ' href="' + esc(B.url({ tipo: k })) + '"><i class="fas ' + ICONO[k] + '" aria-hidden="true"></i><span>' + (NOMBRE[k] || B.TIPOS[k].n) + '</span><small>' + n + '</small></a>' : '';
    }).join('');
    h.zonas = ZONAS.map(function (z) {
      var l = F({ zona: z }); if (!l.length) return '';
      // Una foto distinta por zona, de una propiedad que está ahí.
      var con = l.filter(function (x) { return (x.p.fotos || [])[0] && !usadas[x.p.fotos[0]]; });
      var e = con.filter(function (x) { return x.tipos.indexOf('terreno') < 0; })[0] || con[0] || l[0];
      var foto = (e.p.fotos || [])[0]; usadas[foto] = 1;
      return '<a href="' + esc(B.url({ zona: z })) + '">' + (foto ? '<img src="' + esc(u.img(foto, 600, 70)) + '" data-otra="' + esc(foto) + '" alt="" loading="lazy" decoding="async">' : '') + '<span><b>' + esc(z) + '</b>' + l.length + (l.length === 1 ? ' propiedad' : ' propiedades') + '</span></a>';
    }).join('');
    var fila = function (l, n) { return l.slice(0, n || 10).map(function (x) { return tarjeta(x, u); }).join(''); };
    h.nuevas = fila(ix.slice().sort(function (a, b) { return String(b.p.created_at).localeCompare(String(a.p.created_at)); }));
    h.playa = fila(F({ tipo: 'casaplaya' })); h.casas = fila(F({ op: 'venta', tipo: 'casa', zona: 'San Salvador', min: 100000, max: 200000 })); h.premium = fila(F({ op: 'venta', tipo: 'casa', zona: 'Santa Elena, Escalón y San Benito', min: 200000, max: 600000 })); h.renta = fila(F({ op: 'alquiler', tipo: 'comercial', min: 2000 })); h.aptos = fila(F({ op: 'venta', tipo: 'apartamento' })); h.terrenos = fila(F({ op: 'venta', tipo: 'terreno' }));
    h.enlaces = ['casa', 'terreno', 'apartamento', 'casaplaya'].map(function (k) {
      var l = F({ tipo: k, op: 'venta' });
      return '<div><h3>' + B.TIPOS[k].n + ' en venta</h3><ul>' + B.contarZonas(l).slice(0, 7).map(function (z) {
        return '<li><a href="' + esc(B.url({ op: 'venta', tipo: k, zona: z.zona })) + '">' + esc(z.zona) + '</a> <small>' + z.n + '</small></li>';
      }).join('') + '</ul></div>';
    }).join('');
    return h;
  }
  raiz.PortadaGP = { armar: armar };
  if (typeof document === 'undefined' || !document.getElementById('bq')) return;

  // ---------- navegador ----------
  // El optimizador de Vercel devuelve algunas fotos dañadas aunque la original
  // abra bien: se prueba la original y, si tampoco, se quita la imagen.
  document.addEventListener('error', function (e) {
    var im = e.target;
    if (im.tagName !== 'IMG' || !im.hasAttribute('data-otra')) return;
    var otra = im.getAttribute('data-otra'); im.removeAttribute('data-otra');
    if (otra) im.src = otra; else im.remove();
  }, true);
  var $ = function (id) { return document.getElementById(id); };
  var form = $('bq'), q = $('bq-q'), tipo = $('bq-tipo'), max = $('bq-max'), indice = null;
  var op = function () { return form.querySelector('input[name=op]:checked').value; };
  function precios() {
    var l = op() === 'alquiler' ? [1000, 2000, 3000, 5000] : [75000, 100000, 150000, 200000, 300000, 400000, 600000, 1000000];
    max.innerHTML = '<option value="">Sin límite</option>' + l.map(function (n) { return '<option value="' + n + '">' + B.dinero(n) + (op() === 'alquiler' ? ' al mes' : '') + '</option>'; }).join('');
  }
  var base = function () { return { op: op(), tipo: tipo.value, max: +max.value || 0 }; };
  function buscar() {
    var b = base(), f = B.entender(q.value);
    if (f.op) b.op = f.op; // "alquiler en Escalón" escrito a mano manda sobre la pestaña
    ['tipo', 'max'].forEach(function (k) { if (f[k]) b[k] = f[k]; });
    b.zona = f.zona; b.min = f.min; b.hab = f.hab; b.resto = f.resto;
    raiz.location.href = B.url(b);
  }
  precios();
  form.querySelectorAll('input[name=op]').forEach(function (r) { r.addEventListener('change', precios); });
  form.addEventListener('submit', function (e) { e.preventDefault(); buscar(); });
  var wa = String((raiz.SITE_CONFIG || {}).WHATSAPP_NUMBER || '').replace(/\D/g, '');
  B.montar({ input: q, lista: $('bq-lista'), indice: function () { return indice; }, base: base, buscar: buscar, whatsapp: function (t) { return 'https://wa.me/' + wa + '?text=' + encodeURIComponent(t); } });
  document.querySelectorAll('[data-ej]').forEach(function (b) { b.addEventListener('click', function () { q.value = b.getAttribute('data-ej'); q.focus(); q.dispatchEvent(new Event('input')); }); });
  document.querySelectorAll('[data-hasta]').forEach(function (el) { if (new Date() > new Date(el.getAttribute('data-hasta') + 'T23:59:59-06:00')) el.remove(); });

  var C = raiz.SITE_CONFIG || {};
  var campos = 'id,slug,titulo,precio,tipo_contrato,categoria,ubicacion,habitaciones,banos,m2,fotos,captacion_propia,tipo_propiedad_detalle,created_at';
  fetch(C.SUPABASE_URL + '/rest/v1/propiedades?select=' + campos + '&publicada=eq.true&order=captacion_propia.desc.nullslast,orden.asc.nullslast,created_at.desc', { headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY } })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (l) {
      if (!l.length) return;
      indice = l.map(B.indexar);
      var h = armar(l, { img: raiz.imgOpt || function (x) { return x; }, precio: raiz.precioFmt, area: raiz.areaFmt });
      Object.keys(h).forEach(function (k) { var el = $('p-' + k); if (el && h[k]) el.innerHTML = h[k]; });
      if (document.activeElement === q) q.dispatchEvent(new Event('input'));
    })
    .catch(function (e) { console.error('Portada: no se pudieron cargar las propiedades', e); });
})(typeof window !== 'undefined' ? window : globalThis);
