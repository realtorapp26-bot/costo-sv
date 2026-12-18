// ============================================================
//  Guerrero Properties — propiedades de playa en inglés
//  Página: beach-property-el-salvador.html
//  Igual que portada.js: el build (build-listado.mjs) deja el HTML escrito
//  para Google y el navegador lo repinta con los datos del momento. Los
//  títulos de las fichas están en español, así que acá se arma uno en inglés
//  SOLO con lo que dice la ficha (tipo, habitaciones, lugar, "frente al mar",
//  "amueblado"). Una propiedad nueva aparece sola. Necesita buscador.js.
// ============================================================
(function (raiz) {
  'use strict';
  var B = raiz.BuscadorGP, esc = B.esc;
  // De lo más específico a lo más general: gana el primero que aparezca.
  var LUGARES = [
    ['golden lake', 'Golden Lake, Costa del Sol'], ['suenos dorados', 'Sueños Dorados, Costa del Sol'], ['brisas del mar', 'Brisas del Mar, Costa del Sol'],
    ['san marcelino', 'San Marcelino, Costa del Sol'], ['amatecampo', 'Amatecampo, La Paz'], ['el pimental', 'El Pimental, La Paz'],
    ['las flores', 'Playa Las Flores, La Libertad'], ['toluca', 'Playa Toluca, La Libertad'], ['el zonte', 'El Zonte, Surf City'], ['el tunco', 'El Tunco, Surf City'],
    ['conchalio', 'Conchalío, Surf City'], ['palmarcito', 'El Palmarcito, La Libertad'], ['atami', 'Atami, Surf City'], ['los cobanos', 'Los Cóbanos, Acajutla'],
    ['salinitas', 'Salinitas, Acajutla'], ['metalio', 'Metalío, Sonsonate'], ['costa del sol', 'Costa del Sol'], ['surf city', 'Surf City'], ['acajutla', 'Acajutla'], ['la libertad', 'La Libertad'],
  ];
  var GRUPOS = { sol: 'Costa del Sol', surf: 'Surf City', oeste: 'Acajutla y Los Cóbanos' };

  var num = function (b) { return String(b || '').replace(/ y (\d+) medios?/, '.5'); };
  function lugar(x) { var l = LUGARES.filter(function (k) { return x.texto.indexOf(k[0]) >= 0; })[0]; return l ? l[1] : ''; }
  function titulo(x) {
    var t = x.texto, mar = /frente al (mar|oceano)/.test(t), esTerreno = x.tipos.indexOf('terreno') >= 0, n = x.hab, s;
    if (esTerreno) s = mar ? 'Oceanfront land' : /vista/.test(t) ? 'Land with a view' : 'Building lot';
    else {
      s = (/amueblad/.test(t) ? 'furnished ' : '') + (/eco.sostenible/.test(t) ? 'eco-friendly ' : '') + (mar ? 'beachfront house' : /cerca de playa/.test(t) ? 'house near the beach' : x.tipos.indexOf('casaplaya') >= 0 ? 'beach house' : 'house');
      s = n > 0 ? n + '-bedroom ' + s : s.charAt(0).toUpperCase() + s.slice(1);
    }
    var l = lugar(x); return s + (l ? ' in ' + l : '');
  }
  // "380 m²" -> "380 m² (4,090 sq ft)". Si no es un número en m², no se toca.
  function area(m2) {
    var m = String(m2 || '').trim().match(/^([\d,]+(?:\.\d+)?)\s*(m2|m²)?$/i); if (!m) return '';
    var n = parseFloat(m[1].replace(/,/g, '')); if (!(n > 0)) return '';
    return Math.round(n).toLocaleString('en-US') + ' m² (' + (Math.round(n * 10.7639 / 10) * 10).toLocaleString('en-US') + ' sq ft)';
  }
  // Muchos lotes traen la medida solo en el título ("Lote de 519 v²").
  function medida(p) {
    if (area(p.m2)) return area(p.m2);
    var m = String(p.titulo).match(/([\d,]+(?:\.\d+)?)\s*(m²|m2|v²|v2)/i); if (!m) return '';
    var n = parseFloat(m[1].replace(/,/g, '')); return area(String(/v/i.test(m[2]) ? n * 0.698896 : n));
  }
  function tarjeta(x, u) {
    var p = x.p, foto = (p.fotos || [])[0], t = titulo(x), precio = u.precio(p.precio, 'venta');
    var d = [x.hab ? x.hab + ' bed' : '', p.banos && p.banos !== '0' ? num(p.banos) + ' bath' : '', medida(p)].filter(Boolean).join(' · ');
    return '<article class="pc be-c"><a href="' + esc(B.ficha(p)) + '"><span class="pc-foto">' + (foto ? '<img src="' + esc(u.img(foto, 600, 70)) + '" data-otra="' + esc(foto) + '" alt="' + esc(t) + '" loading="lazy" decoding="async">' : '')
      + '</span><span class="pc-precio">' + esc(precio) + '</span><h3 class="pc-t">' + esc(t) + '</h3></a><span class="pc-d">' + esc(d) + '</span>'
      + '<a class="be-wa" data-whatsapp data-wa="' + esc('Hi Walter, I\'m interested in "' + t + '" (' + precio + '). Can you send me more information? ' + (u.sitio || '') + B.ficha(p)) + '" href="#">Ask about it in English</a></article>';
  }
  function elegir(propiedades) {
    var ix = propiedades.map(B.indexar), usadas = {}, h = {};
    Object.keys(GRUPOS).forEach(function (g) {
      h[g] = ix.filter(function (x) {
        if (x.op !== 'venta' || usadas[x.p.slug] || x.zonas.indexOf(GRUPOS[g]) < 0 || x.tipos.indexOf('comercial') >= 0) return false;
        if (x.texto.indexOf('zaragoza') >= 0 || B.ficha(x.p) === '/golden-lake.html') return false; // la casa en preventa tiene su propio bloque
        var ok = x.tipos.indexOf('casa') >= 0 || x.tipos.indexOf('terreno') >= 0; if (ok) usadas[x.p.slug] = 1; return ok;
      }).sort(function (a, b) { return (a.tipos.indexOf('terreno') >= 0) - (b.tipos.indexOf('terreno') >= 0); });
    });
    return h;
  }
  function armar(propiedades, u) {
    var g = elegir(propiedades), h = {}, todas = [];
    Object.keys(g).forEach(function (k) { h[k] = g[k].map(function (x) { return tarjeta(x, u); }).join(''); todas = todas.concat(g[k]); });
    var p = todas.map(function (x) { return x.precio; }).filter(Boolean);
    h.cuenta = todas.length ? todas.length + ' homes and lots for sale, from ' + B.dinero(Math.min.apply(null, p)) + ' to ' + B.dinero(Math.max.apply(null, p)) : '';
    return h;
  }
  raiz.PlayaEN = { armar: armar, elegir: elegir, titulo: titulo, area: area, medida: medida };
  if (typeof document === 'undefined' || !document.getElementById('be-sol')) return;

  document.addEventListener('error', function (e) {
    var im = e.target; if (im.tagName !== 'IMG' || !im.hasAttribute('data-otra')) return;
    var o = im.getAttribute('data-otra'); im.removeAttribute('data-otra'); if (o) im.src = o; else im.remove();
  }, true);
  document.querySelectorAll('[data-hasta]').forEach(function (el) { if (new Date() > new Date(el.getAttribute('data-hasta') + 'T23:59:59-06:00')) el.remove(); });
  var C = raiz.SITE_CONFIG || {};
  fetch(C.SUPABASE_URL + '/rest/v1/propiedades?select=id,slug,titulo,precio,tipo_contrato,ubicacion,habitaciones,banos,m2,fotos,tipo_propiedad_detalle&publicada=eq.true&order=captacion_propia.desc.nullslast,orden.asc.nullslast,created_at.desc', { headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY } })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (l) {
      if (!l.length) return;
      var h = armar(l, { img: raiz.imgOpt, precio: raiz.precioFmt, sitio: C.SITE_URL });
      Object.keys(h).forEach(function (k) {
        var el = document.getElementById('be-' + k); if (!el) return;
        if (k !== 'cuenta') { var s = el.closest('section'); if (s) s.hidden = !h[k]; }
        el.innerHTML = h[k]; if (raiz.CostoSVWhatsApp) raiz.CostoSVWhatsApp.procesarEnlacesWhatsapp(el);
      });
    }).catch(function (e) { console.error('Beach page: could not load listings', e); });
})(typeof window !== 'undefined' ? window : globalThis);
