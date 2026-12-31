// ============================================================
//  Guerrero Properties — propiedades en vivo dentro de Comprar, Vender,
//  Invertir y Sobre mí, el buscador rápido de Comprar y la calculadora de
//  alquiler de Invertir. Necesita formato.js, app.js y buscador.js.
//  Los textos que arma este archivo están en lib/textosInterfaz.js (idiomas).
// ============================================================
(function (raiz) {
  'use strict';

  // Calculadora de alquiler: separada para poder probarla sin navegador.
  function rentabilidad(e) {
    var precio = Math.max(0, Number(e.precio) || 0);
    var renta = Math.max(0, Number(e.renta) || 0);
    var gastos = Math.max(0, Number(e.gastos) || 0);
    var vacios = Math.min(12, Math.max(0, Number(e.vacios) || 0));
    var anual = renta * (12 - vacios) - gastos * 12;
    return {
      bruto: precio ? renta * 12 / precio : 0,
      neto: precio ? anual / precio : 0,
      anual: anual,
      anios: anual > 0 && precio ? precio / anual : 0,
    };
  }
  raiz.ServiciosGP = { rentabilidad: rentabilidad };
  if (typeof document === 'undefined') return;

  var B = raiz.BuscadorGP, C = raiz.SITE_CONFIG || {};
  if (!B) return;
  var esc = B.esc, $ = function (id) { return document.getElementById(id); };
  var dinero = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  var pagina = (document.body.getAttribute('data-sv') || '');
  var indice = null;

  function tarjeta(x, conCalc) {
    var p = x.p, foto = (p.fotos || [])[0], precio = raiz.precioFmt ? raiz.precioFmt(p.precio, x.op) : dinero(p.precio);
    var d = [x.hab ? x.hab + ' Hab' : '', p.banos && p.banos !== '0' ? p.banos + ' Baños' : ''].filter(Boolean).map(function (t) { return '<span>' + esc(t) + '</span>'; }).join(' · ');
    return '<article class="pc be-c"><a href="' + esc(B.ficha(p)) + '"><span class="pc-foto">' + (foto ? '<img src="' + esc(raiz.imgOpt ? raiz.imgOpt(foto, 600, 70) : foto) + '" data-otra="' + esc(foto) + '" alt="' + esc(p.titulo) + '" loading="lazy" decoding="async">' : '')
      + (x.op === 'alquiler' ? '<em>Alquiler</em>' : '') + '</span><span class="pc-precio">' + esc(precio) + '</span><h3 class="pc-t">' + esc(p.titulo) + '</h3></a>'
      + (p.ubicacion ? '<span class="pc-u">' + esc(p.ubicacion) + '</span>' : '') + (d ? '<span class="pc-d">' + d + '</span>' : '')
      + (conCalc && x.precio > 0 && x.op === 'venta' ? '<button type="button" class="sv-usar" data-precio="' + x.precio + '">Usar este precio en la calculadora</button>' : '')
      + '<a class="be-wa" data-whatsapp data-wa="' + esc('Hola Walter, vi en tu web "' + p.titulo + '" (' + precio + '). ' + (C.SITE_URL || '') + B.ficha(p)) + '" href="#">Preguntar por WhatsApp</a></article>';
  }

  function pintar(id, lista, conCalc) {
    var el = $(id); if (!el) return;
    el.innerHTML = lista.map(function (x) { return tarjeta(x, conCalc); }).join('');
    if (raiz.CostoSVWhatsApp) raiz.CostoSVWhatsApp.procesarEnlacesWhatsapp(el);
  }
  function mostrar(id, si) { var el = $(id); if (el) el.hidden = !si; }

  // ---------- Comprar: "¿cuánto querés gastar y dónde?" ----------
  function filtrosComprar() {
    var f = { op: 'venta' };
    var max = +$('cq-max').value, zona = $('cq-zona').value, tipo = $('cq-tipo').value;
    if (max) f.max = max; if (zona) f.zona = zona; if (tipo) f.tipo = tipo;
    return f;
  }
  function actualizarComprar() {
    var f = filtrosComprar();
    var campo = document.querySelector('input[name=interes_inmobiliario]');
    if (campo) campo.value = B.titulo(f);
    $('cq-ver').href = B.url(f);
    if (!indice) return;
    var l = B.ordenar(B.filtrar(indice, f));
    mostrar('cq-cargando', false);
    var n = $('cq-n');
    n.hidden = false;
    n.textContent = l.length === 0 ? 'Hoy no tengo nada publicado con esos filtros. Escribime y te busco en todo el inventario de RE/MAX.'
      : l.length === 1 ? 'Tengo 1 propiedad publicada con esos filtros.' : 'Tengo ' + l.length + ' propiedades publicadas con esos filtros.';
    pintar('cq-lista', l.slice(0, 6));
    mostrar('cq-ver', l.length > 6);
  }

  // ---------- Invertir: calculadora ----------
  function actualizarCalc() {
    var r = rentabilidad({ precio: $('iv-precio').value, renta: $('iv-renta').value, gastos: $('iv-gastos').value, vacios: $('iv-vacios').value });
    var pct = function (n) { return (Math.round(n * 1000) / 10).toFixed(1) + ' %'; };
    $('iv-bruto').textContent = pct(r.bruto);
    $('iv-neto').textContent = pct(r.neto);
    $('iv-anual').textContent = dinero(r.anual);
    $('iv-anios').textContent = r.anios ? (Math.round(r.anios * 10) / 10).toFixed(1) : '—';
  }

  function conDatos() {
    if (pagina === 'comprar') return actualizarComprar();
    var venta = B.ordenar(B.filtrar(indice, { op: 'venta' }));
    var propias = venta.filter(function (x) { return x.p.captacion_propia; });
    var lista = (propias.length >= 3 ? propias : propias.concat(venta.filter(function (x) { return !x.p.captacion_propia; }))).slice(0, pagina === 'invertir' ? 6 : 3);
    mostrar('sv-cargando', false);
    pintar('sv-lista', lista, pagina === 'invertir');
  }

  function empezar() {
    document.addEventListener('error', function (ev) {
      var im = ev.target; if (im.tagName !== 'IMG' || !im.hasAttribute('data-otra')) return;
      var o = im.getAttribute('data-otra'); im.removeAttribute('data-otra'); if (o) im.src = o; else im.remove();
    }, true);

    if (pagina === 'comprar') {
      ['cq-max', 'cq-zona', 'cq-tipo'].forEach(function (id) { $(id).addEventListener('change', actualizarComprar); });
      $('cq').addEventListener('submit', function (e) { e.preventDefault(); actualizarComprar(); });
      actualizarComprar();
    }
    if (pagina === 'invertir') {
      ['iv-precio', 'iv-renta', 'iv-gastos', 'iv-vacios'].forEach(function (id) { $(id).addEventListener('input', actualizarCalc); });
      document.addEventListener('click', function (e) {
        var b = e.target.closest('.sv-usar'); if (!b) return;
        $('iv-precio').value = b.getAttribute('data-precio');
        actualizarCalc();
        $('calculadora').scrollIntoView({ behavior: 'smooth', block: 'start' });
        $('iv-renta').focus({ preventScroll: true });
      });
      actualizarCalc();
    }

    // Si la columna captacion_propia todavía no existe, PostgREST responde 400: se pide sin ella.
    var traer = function (extra) {
      return fetch(C.SUPABASE_URL + '/rest/v1/propiedades?select=id,slug,titulo,precio,tipo_contrato,categoria,ubicacion,habitaciones,banos,m2,fotos,tipo_propiedad_detalle,created_at' + extra + '&publicada=eq.true&order=orden.asc.nullslast,created_at.desc', { headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY } });
    };
    traer(',captacion_propia')
      .then(function (r) { return r.ok ? r : traer(''); })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (l) { indice = l.map(B.indexar); conDatos(); })
      .catch(function (err) {
        console.error('No se pudieron cargar las propiedades', err);
        mostrar('cq-cargando', false); mostrar('sv-cargando', false); mostrar('sv-error', true);
      });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', empezar); else empezar();
})(typeof window !== 'undefined' ? window : globalThis);
