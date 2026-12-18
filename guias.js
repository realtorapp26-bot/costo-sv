// ============================================================
//  Guerrero Properties — propiedades dentro de las guías
//  Página: que-casa-comprar-en-el-salvador.html
//  Igual que portada.js y playa-en.js: el build (build-listado.mjs) deja el
//  HTML escrito para Google y el navegador lo repinta con los precios de hoy.
//  Necesita buscador.js.
// ============================================================
(function (raiz) {
  'use strict';
  var B = raiz.BuscadorGP, esc = B.esc;
  var RANGOS = { r1: [0, 100000], r2: [100000, 200000], r3: [200000, 350000] };
  var MAX = 6, POR_ZONA = 2;
  var num = function (b) { return String(b || '').replace(/ y (\d+) medios?/, '.5'); };

  function enRango(x, r) { return x.precio > r[0] && x.precio <= r[1]; }
  function esVivienda(x) {
    return x.op === 'venta' && x.precio > 0 && (x.tipos.indexOf('casa') >= 0 || x.tipos.indexOf('apartamento') >= 0)
      && x.tipos.indexOf('comercial') < 0 && B.ficha(x.p) !== '/golden-lake.html'; // la casa en preventa tiene su propia página
  }
  // Variedad: no más de dos por departamento, para que no salgan todas juntas.
  function variadas(l) {
    var z = {}, a = [], resto = [];
    l.forEach(function (x) { var d = String(x.p.ubicacion || '').replace(/,?\s*El Salvador\s*$/, '').split(',').pop().trim(); z[d] = (z[d] || 0) + 1; (z[d] <= POR_ZONA ? a : resto).push(x); });
    return a.concat(resto).slice(0, MAX).sort(function (m, n) { return m.precio - n.precio; });
  }
  function tarjeta(x, u) {
    var p = x.p, foto = (p.fotos || [])[0], precio = u.precio(p.precio, 'venta');
    var d = [x.hab ? x.hab + ' hab.' : '', p.banos && p.banos !== '0' ? num(p.banos) + ' baños' : '', p.m2 ? u.area(p.m2) : ''].filter(Boolean).join(' · ').replace(/(^| )1 baños/, '$11 baño');
    return '<article class="pc be-c"><a href="' + esc(B.ficha(p)) + '"><span class="pc-foto">' + (foto ? '<img src="' + esc(u.img(foto, 600, 70)) + '" data-otra="' + esc(foto) + '" alt="' + esc(p.titulo) + '" loading="lazy" decoding="async">' : '')
      + '</span><span class="pc-precio">' + esc(precio) + '</span><h3 class="pc-t">' + esc(p.titulo) + '</h3></a><span class="pc-d">' + esc(d) + '</span>'
      + '<a class="be-wa" data-whatsapp data-wa="' + esc('Hola Walter, leí tu guía de precios y me interesa "' + p.titulo + '" (' + precio + '). ' + (u.sitio || '') + B.ficha(p)) + '" href="#">Preguntar por esta</a></article>';
  }
  function armar(propiedades, u) {
    var ix = propiedades.map(B.indexar), h = {};
    Object.keys(RANGOS).forEach(function (k) {
      var r = RANGOS[k], v = ix.filter(function (x) { return esVivienda(x) && enRango(x, r); });
      var t = ix.filter(function (x) { return x.op === 'venta' && x.tipos.indexOf('terreno') >= 0 && enRango(x, r); }).length;
      h[k] = variadas(v).map(function (x) { return tarjeta(x, u); }).join('');
      h[k + 'n'] = v.length ? 'Hoy hay ' + v.length + (v.length === 1 ? ' casa o apartamento publicado' : ' casas y apartamentos publicados') + ' en este precio' + (t ? ' y ' + t + (t === 1 ? ' terreno' : ' terrenos') : '') + '.' : '';
    });
    return h;
  }
  raiz.GuiasGP = { armar: armar };
  if (typeof document === 'undefined' || !document.getElementById('g-r1')) return;

  document.addEventListener('error', function (e) {
    var im = e.target; if (im.tagName !== 'IMG' || !im.hasAttribute('data-otra')) return;
    var o = im.getAttribute('data-otra'); im.removeAttribute('data-otra'); if (o) im.src = o; else im.remove();
  }, true);
  var C = raiz.SITE_CONFIG || {};
  fetch(C.SUPABASE_URL + '/rest/v1/propiedades?select=id,slug,titulo,precio,tipo_contrato,ubicacion,habitaciones,banos,m2,fotos,tipo_propiedad_detalle&publicada=eq.true&order=captacion_propia.desc.nullslast,orden.asc.nullslast,created_at.desc', { headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY } })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (l) {
      if (!l.length) return;
      var h = armar(l, { img: raiz.imgOpt, precio: raiz.precioFmt, area: raiz.areaFmt, sitio: C.SITE_URL });
      Object.keys(h).forEach(function (k) { var el = document.getElementById('g-' + k); if (!el) return; el.innerHTML = h[k]; if (raiz.CostoSVWhatsApp) raiz.CostoSVWhatsApp.procesarEnlacesWhatsapp(el); });
    }).catch(function (e) { console.error('Guía: no se pudieron cargar las propiedades', e); });
})(typeof window !== 'undefined' ? window : globalThis);
