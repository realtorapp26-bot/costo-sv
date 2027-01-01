// ============================================================
//  Costo SV — Botón de idioma: español, inglés, francés y rumano
//  Lo carga app.js. Las traducciones salen de /api/traducir (lib/traducir.js).
//  Un anuncio puede abrir la página ya traducida: ?lang=fr o ?lang=en.
// ============================================================
(function () {
  var NOMBRES = { es: 'Español', en: 'English', fr: 'Français', ro: 'Română' };
  var idioma = window.GP_IDIOMA || 'es';
  var base = document.documentElement.lang === 'en' ? 'en' : 'es'; // hay una página escrita en inglés

  function normalizar(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function plantilla(t) {
    if (t.length > 60) return t;
    var n = t.match(/\d[\d.,]*\d|\d/g);
    return n && n.length === 1 ? t.replace(n[0], '#') : t;
  }

  // ---------- El botón ----------
  var estilo = document.createElement('style');
  estilo.textContent =
    '.idm{position:relative;margin-left:18px;flex:none}' +
    '.idm-b{display:flex;align-items:center;gap:7px;min-height:40px;padding:0 11px;border:1px solid rgba(255,255,255,.35);border-radius:9px;background:transparent;color:#fff;font-family:inherit;font-size:.9rem;font-weight:600;line-height:1;cursor:pointer}' +
    '.idm-b:hover,.idm-b[aria-expanded=true]{background:rgba(255,255,255,.12)}' +
    '.idm-b:focus-visible,.idm-m button:focus-visible{outline:2px solid #f6d98b;outline-offset:2px}' +
    '.idm-b svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.7}' +
    '.idm-m{position:absolute;right:0;top:calc(100% + 8px);min-width:160px;margin:0;padding:6px;list-style:none;background:#fff;border-radius:12px;box-shadow:0 14px 34px rgba(10,15,28,.28);z-index:1100}' +
    '.idm-m[hidden]{display:none}' +
    '.idm-m button{display:flex;justify-content:space-between;width:100%;padding:12px;border:0;border-radius:8px;background:none;color:#0a0f1c;font-family:inherit;font-size:1rem;font-weight:500;line-height:1.2;text-align:left;cursor:pointer}' +
    '.idm-m button:hover{background:#f1f5f9}.idm-m button[aria-current=true]{font-weight:700}' +
    '.idm-m button[aria-current=true]::after{content:"✓"}' +
    '.idm-e{position:fixed;left:50%;top:96px;transform:translateX(-50%);z-index:1200;padding:10px 18px;border-radius:999px;background:#0a0f1c;color:#fff;font-size:.92rem;box-shadow:0 10px 26px rgba(10,15,28,.3)}' +
    '@media(max-width:900px){.idm{position:absolute;left:16px;margin:0}.idm-m{left:0;right:auto}}' +
    '@media(max-width:360px){.idm-b svg{display:none}}' +
    '@media(min-width:901px){.nav-links a,.logo span{white-space:nowrap}}' +
    '@media(min-width:1241px) and (max-width:1440px){.nav-links{gap:1.25rem}.nav-links a{font-size:.92rem}.nav-links .btn{padding:10px 16px}}' +
    '@media(min-width:901px) and (max-width:1240px){.idm{margin-left:10px}.idm-b{padding:0 9px}}';
  document.head.appendChild(estilo);

  function elegir(l) {
    try { localStorage.setItem('gp_idioma', l); } catch (e) { /* sin almacenamiento: va en la dirección */ }
    var u = new URL(location.href);
    if (l === 'es') u.searchParams.delete('lang'); else u.searchParams.set('lang', l);
    if (l === 'es' && base === 'en') u = new URL('/propiedades.html', location.href);
    if (u.href === location.href) location.reload(); else location.href = u.href;
  }

  function ponerBoton() {
    var caja = document.querySelector('.navbar .container');
    if (!caja || caja.querySelector('.idm')) return;
    var div = document.createElement('div');
    div.className = 'idm';
    div.setAttribute('translate', 'no');
    div.innerHTML = '<button type="button" class="idm-b" aria-haspopup="true" aria-expanded="false" aria-label="Idioma / Language / Langue / Limbă">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>' + idioma.toUpperCase() + '</button>' +
      '<ul class="idm-m" hidden>' + Object.keys(NOMBRES).map(function (k) {
        return '<li><button type="button" lang="' + k + '" data-l="' + k + '"' + (k === idioma ? ' aria-current="true"' : '') + '>' + NOMBRES[k] + '</button></li>';
      }).join('') + '</ul>';
    var b = div.querySelector('.idm-b');
    var m = div.querySelector('.idm-m');
    function abrir(si) { m.hidden = !si; b.setAttribute('aria-expanded', String(si)); }
    b.addEventListener('click', function () { abrir(m.hidden); });
    m.addEventListener('click', function (e) { var x = e.target.closest('[data-l]'); if (x) elegir(x.dataset.l); });
    document.addEventListener('click', function (e) { if (!div.contains(e.target)) abrir(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !m.hidden) { abrir(false); b.focus(); } });
    caja.appendChild(div);
  }

  // ---------- La traducción ----------
  var textos = {};
  var originales = new WeakMap();
  var ATRIBUTOS = ['placeholder', 'aria-label', 'alt', 'title'];
  var SALTAR = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1 };

  // "Casas en venta en Surf City, 3 o más habitaciones hasta $200,000": lo arma
  // buscador.js con los filtros elegidos, así que se traduce por partes.
  function tituloBusqueda(t) {
    var P = { // piezas de la frase en cada idioma
      fr: [' sdb + ', ' WC', ' sur ', ' propriétés', 'Aucun résultat aujourd’hui pour cette recherche.', ' chambres ou plus', ' dès ', ' jusqu’à '],
      ro: [' băi + ', ' WC', ' din ', '', 'Niciun rezultat azi pentru această căutare.', ' sau mai multe dormitoare', ' de la ', ' până la '],
      en: [' baths + ', ' half', ' of ', ' properties', 'No matches for this search today.', ' or more bedrooms', ' from ', ' up to '],
    }[idioma];
    var b = t.match(/^(\d+) y (\d+) medios? [Bb]años$/);
    if (b) return b[1] + P[0] + b[2] + P[1];
    b = t.match(/^Mostrando (\d+)–(\d+) de (\d+) propiedades$/);
    if (b) return b[1] + '–' + b[2] + P[2] + b[3] + P[3];
    if (/^No tenemos hoy /.test(t)) return P[4];
    var m = t.match(/^(.{4,40}? en (?:venta|alquiler))(?: en ([^,“]{3,40}?))?(?:, (\d+) o más habitaciones)?(?: desde (\$[\d,]+))?(?: hasta (\$[\d,]+))?$/);
    if (!m || textos[m[1]] === undefined) return null;
    return textos[m[1]] + (m[2] ? ' – ' + m[2] : '') + (m[3] ? ', ' + m[3] + P[5] : '') +
      (m[4] ? P[6] + m[4] : '') + (m[5] ? P[7] + m[5] : '');
  }

  function tieneRenglones(crudo) {
    return /\S[ \t]*\n\s*•|\S[ \t]*\n[ \t]*\n\s*\S/.test(crudo);
  }

  function traducir(crudo) {
    if (tieneRenglones(crudo)) {
      var hubo = false;
      var r = crudo.split('\n').map(function (l) { var x = traducir(l); if (x !== null) hubo = true; return x === null ? l : x; }).join('\n');
      return hubo ? r : null;
    }
    var t = normalizar(crudo);
    if (!t) return null;
    var v = /^\d+ y \d+ medios? /.test(t) ? tituloBusqueda(t) : textos[t];
    if (v === null) v = textos[t];
    if (v === undefined) {
      var p = plantilla(t);
      if (p !== t && textos[p] !== undefined) v = textos[p].replace('#', t.match(/\d[\d.,]*\d|\d/)[0]);
      else v = tituloBusqueda(t);
      if (v === null) return null;
    }
    if (v === t) return null;
    return crudo.match(/^\s*/)[0] + v + crudo.match(/\s*$/)[0];
  }
  function excluido(el) { return !el || SALTAR[el.nodeName] || el.closest('[translate="no"],svg'); }
  function nodoTexto(n) {
    if (excluido(n.parentElement)) return;
    // Se guarda el original: si después llega una traducción mejor (o la página
    // se había traducido con la copia vieja) se rehace desde el español.
    var g = originales.get(n);
    var de = g && g.puesto === n.nodeValue ? g.original : n.nodeValue;
    var v = traducir(de);
    if (v !== null && v !== n.nodeValue) { originales.set(n, { original: de, puesto: v }); n.nodeValue = v; }
  }
  function atributos(el) {
    if (excluido(el) && el.nodeName !== 'TEXTAREA') return;
    ATRIBUTOS.forEach(function (a) {
      if (!el.hasAttribute(a)) return;
      var v = traducir(el.getAttribute(a));
      if (v !== null) el.setAttribute(a, v);
    });
  }
  function recorrer(raiz) {
    if (raiz.nodeType === 3) { nodoTexto(raiz); return; }
    if (raiz.nodeType !== 1) return;
    atributos(raiz);
    var w = document.createTreeWalker(raiz, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    var n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) nodoTexto(n); else atributos(n); }
  }
  function aplicar() {
    document.documentElement.lang = idioma;
    document.title = traducir(document.title) || document.title;
    recorrer(document.body);
  }

  function paginaActual() {
    var p = location.pathname;
    if (p === '/index.html') return '/';
    if (/^\/noticia\//.test(p)) return '/noticias.html'; // mismos textos: no se pagan otra vez
    return /^\/propiedad\/|^\/$|\.html$/.test(p) ? p : p + '.html';
  }

  function empezar() {
    ponerBoton();
    if (idioma === 'es' || idioma === base) return;
    var clave = 'gp_t2_' + idioma + paginaActual();
    try { textos = JSON.parse(sessionStorage.getItem(clave)) || {}; } catch (e) { textos = {}; }
    if (Object.keys(textos).length) aplicar();

    // Lo que la página agregue después (tarjetas, avisos) se traduce al entrar.
    new MutationObserver(function (cambios) {
      cambios.forEach(function (c) {
        if (c.type === 'characterData') nodoTexto(c.target);
        else c.addedNodes.forEach(recorrer);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });

    var aviso = null;
    var reloj = setTimeout(function () {
      aviso = document.createElement('div');
      aviso.className = 'idm-e';
      aviso.setAttribute('role', 'status');
      aviso.setAttribute('translate', 'no');
      aviso.textContent = { fr: 'Traduction en cours…', ro: 'Se traduce…' }[idioma] || 'Translating…';
      document.body.appendChild(aviso);
    }, 700);
    function pedir(quedan) {
      return fetch('/api/traducir?l=' + idioma + '&p=' + encodeURIComponent(paginaActual()))
      .then(function (r) { if (!r.ok) throw new Error('traducir ' + r.status); return r.json(); })
      .then(function (d) {
        textos = d.textos || {};
        try { sessionStorage.setItem(clave, JSON.stringify(textos)); } catch (e) { /* lleno: se pide de nuevo */ }
        aplicar();
        // Quedó a medias (mucha gente a la vez): se piden solo las que faltan.
        if (d.completa === false && quedan) return new Promise(function (s) { setTimeout(s, 4000); }).then(function () { return pedir(quedan - 1); });
      });
    }
    pedir(2)
      .catch(function (e) { console.error(e); })
      .then(function () { clearTimeout(reloj); if (aviso) aviso.remove(); });
  }

  // Para revisar: textos visibles que quedaron sin traducir.
  window.gpSinTraducir = function () {
    var hechos = {};
    Object.keys(textos).forEach(function (k) { hechos[textos[k]] = 1; hechos[plantilla(textos[k])] = 1; });
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var n; var faltan = {};
    while ((n = w.nextNode())) {
      var o = originales.get(n);
      if (o && o.puesto === n.nodeValue) continue;
      var t = normalizar(n.nodeValue);
      if (excluido(n.parentElement) || !/[A-Za-zÀ-ÿ]{2,}/.test(t)) continue;
      if (!hechos[t] && !hechos[plantilla(t)]) faltan[plantilla(t)] = 1;
    }
    return Object.keys(faltan);
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', empezar); else empezar();
})();
