// ============================================================
//  Guerrero Properties — calculadora de Costo de Vida (costo-vida.html)
//  La persona pone ingreso, cuántos son, zona y si compra o alquila. Se
//  calcula el gasto del mes sin la vivienda, lo que queda para la vivienda y
//  qué propiedades publicadas le alcanzan. Necesita formato.js y buscador.js.
//  Pruebas: node prueba-costo-vida.mjs
//
//  Para actualizar los datos oficiales, cambiar DATOS y los números de la
//  sección "Datos oficiales de este mes" en costo-vida.html (son los mismos).
// ============================================================
(function (raiz) {
  'use strict';

  var DATOS = {
    // ONEC/BCR, Canasta Básica Alimentaria, noviembre de 2026 (consultado el 31-dic-2026).
    canastaUrbana: 270.07, personasUrbana: 3.73,
    canastaRural: 192.30, personasRural: 4.26,
    // DGEHM, gasolina regular zona central, 22-dic-2026 al 4-ene-2027.
    gasolina: 4.59,
    // BCR, tasa promedio para adquisición de vivienda, septiembre de 2026.
    tasa: 0.077, anios: 25,
    primaMinima: 0.10,      // lo que suelen pedir los bancos
    parteVivienda: 0.30,    // no más de esta parte del ingreso para la vivienda
  };

  // comida = cuántas veces la canasta oficial se gasta de verdad (súper y salir a comer).
  // luz = base del hogar; la playa lleva aire acondicionado. galones = carro al mes.
  var ZONAS = {
    alta:     { canasta: 'u', comida: 2.2, luz: 55, galones: 25, zonas: ['Santa Elena, Escalón y San Benito'], filtro: { zona: 'Santa Elena, Escalón y San Benito' } },
    media:    { canasta: 'u', comida: 1.8, luz: 45, galones: 30, zonas: ['Santa Tecla', 'Nuevo Cuscatlán', 'San Salvador', 'Lourdes, Colón', 'Zaragoza', 'Planes de Renderos', 'San José Villanueva', 'Mejicanos', 'Nejapa'], filtro: {} },
    playa:    { canasta: 'u', comida: 1.9, luz: 75, galones: 35, zonas: ['Costa del Sol', 'Surf City', 'Acajutla y Los Cóbanos', 'Golden Lake'], tipo: 'playa', filtro: { tipo: 'playa' } },
    interior: { canasta: 'u', comida: 1.6, luz: 45, galones: 25, zonas: ['Santa Ana', 'San Miguel', 'Sonsonate', 'Ahuachapán', 'La Unión'], filtro: {} },
    campo:    { canasta: 'r', comida: 1.8, luz: 30, galones: 30, zonas: ['Ruta de las Flores', 'Chalatenango', 'Suchitoto', 'La Palma', 'San Ignacio'], filtro: {} },
    todo:     { canasta: 'u', comida: 1.8, luz: 45, galones: 30, zonas: null, filtro: {} },
  };
  var MAX_CASAS = 6;

  function calcular(e) {
    var z = ZONAS[e.zona] || ZONAS.todo;
    var n = Math.min(8, Math.max(1, parseInt(e.personas, 10) || 1));
    var porPersona = z.canasta === 'r' ? DATOS.canastaRural / DATOS.personasRural : DATOS.canastaUrbana / DATOS.personasUrbana;
    var comida = porPersona * n * z.comida;
    var servicios = (z.luz + 10 * n) + (10 + 4 * n) + 35 + 15 * Math.min(n, 4);
    var transporte = z.galones * DATOS.gasolina + 60;
    var otros = 0.15 * (comida + servicios + transporte);
    var total = comida + servicios + transporte + otros;
    var ingreso = Math.max(0, Number(e.ingreso) || 0);
    var queda = ingreso - total;
    var vivienda = Math.max(0, Math.min(ingreso * DATOS.parteVivienda, queda));
    var r = DATOS.tasa / 12, meses = DATOS.anios * 12;
    var prestamo = vivienda * (1 - Math.pow(1 + r, -meses)) / r;
    var prima = Math.max(0, Number(e.prima) || 0);
    var porCuota = vivienda > 0 ? prestamo + prima : 0;
    var limitaPrima = porCuota > 0 && prima < DATOS.primaMinima * porCuota;
    var precio = limitaPrima ? prima / DATOS.primaMinima : porCuota;
    return {
      comida: comida, servicios: servicios, transporte: transporte, otros: otros, total: total,
      ingreso: ingreso, queda: queda, vivienda: vivienda, cuota: vivienda,
      porCuota: Math.floor(porCuota / 1000) * 1000,
      precio: Math.floor(precio / 1000) * 1000,
      limitaPrima: limitaPrima,
      renta: Math.floor(vivienda / 10) * 10,
      falta: queda < ingreso * 0.1,
    };
  }

  function esVivienda(x, op) {
    return x.op === op && x.precio > 0 && (x.tipos.indexOf('casa') >= 0 || x.tipos.indexOf('apartamento') >= 0) && x.tipos.indexOf('comercial') < 0;
  }
  function enZona(x, z) {
    if (!z.zonas) return true;
    if (z.tipo && x.tipos.indexOf(z.tipo) >= 0) return true;
    return x.zonas.some(function (n) { return z.zonas.indexOf(n) >= 0; });
  }
  // Las que le alcanzan, las más cercanas a su tope primero; las de Walter van antes.
  function elegir(indice, zona, op, tope) {
    var z = ZONAS[zona] || ZONAS.todo;
    var sirven = indice.filter(function (x) { return esVivienda(x, op) && x.precio <= tope; });
    var orden = function (a, b) { return (b.p.captacion_propia ? 1 : 0) - (a.p.captacion_propia ? 1 : 0) || b.precio - a.precio; };
    var enLaZona = sirven.filter(function (x) { return enZona(x, z); }).sort(orden);
    if (enLaZona.length || !z.zonas) return { lista: enLaZona.slice(0, MAX_CASAS), total: enLaZona.length, otraZona: false };
    sirven.sort(orden);
    return { lista: sirven.slice(0, MAX_CASAS), total: sirven.length, otraZona: true };
  }

  raiz.CostoVidaGP = { DATOS: DATOS, ZONAS: ZONAS, calcular: calcular, elegir: elegir };
  if (typeof document === 'undefined' || !document.getElementById('cv-form')) return;

  // ---------- página ----------
  var B = raiz.BuscadorGP, esc = B.esc, C = raiz.SITE_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var dinero = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  var indice = null, modo = 'comprar', presupuestoEscrito = false;

  function tarjeta(x, op) {
    var p = x.p, foto = (p.fotos || [])[0], precio = raiz.precioFmt(p.precio, op);
    var d = [x.hab ? x.hab + ' Hab' : '', p.banos && p.banos !== '0' ? p.banos + ' Baños' : ''].filter(Boolean).map(function (t) { return '<span>' + esc(t) + '</span>'; }).join(' · ');
    return '<article class="pc be-c"><a href="' + esc(B.ficha(p)) + '"><span class="pc-foto">' + (foto ? '<img src="' + esc(raiz.imgOpt ? raiz.imgOpt(foto, 600, 70) : foto) + '" data-otra="' + esc(foto) + '" alt="' + esc(p.titulo) + '" loading="lazy" decoding="async">' : '')
      + '</span><span class="pc-precio">' + esc(precio) + '</span><h3 class="pc-t">' + esc(p.titulo) + '</h3></a>'
      + (p.ubicacion ? '<span class="pc-u">' + esc(p.ubicacion) + '</span>' : '') + (d ? '<span class="pc-d">' + d + '</span>' : '')
      + '<a class="be-wa" data-whatsapp data-wa="' + esc('Hola Walter, usé tu calculadora de Costo de Vida y me interesa "' + p.titulo + '" (' + precio + '). ' + (C.SITE_URL || '') + B.ficha(p)) + '" href="#">Preguntar por WhatsApp</a></article>';
  }

  function mostrar(id, si) { var el = $(id); if (el) el.hidden = !si; }

  function actualizar() {
    var e = { ingreso: $('cv-ingreso').value, personas: $('cv-personas').value, zona: $('cv-zona').value, prima: $('cv-prima').value };
    var r = calcular(e);
    $('cv-gastos').textContent = dinero(r.total);
    $('cv-queda').textContent = dinero(Math.max(0, r.queda));
    $('cv-queda-c').className = r.falta ? 'cv-mal' : 'cv-ok';
    $('cv-l-comida').textContent = dinero(r.comida);
    $('cv-l-servicios').textContent = dinero(r.servicios);
    $('cv-l-transporte').textContent = dinero(r.transporte);
    $('cv-l-otros').textContent = dinero(r.otros);
    $('cv-l-total').textContent = dinero(r.total);
    mostrar('cv-aviso-falta', r.falta);

    var compra = modo === 'comprar';
    mostrar('cv-prima-c', compra);
    mostrar('cv-tope-comprar', compra);
    mostrar('cv-tope-alquilar', !compra);
    $('cv-precio').textContent = dinero(r.precio);
    $('cv-cuota').textContent = dinero(r.cuota);
    $('cv-por-cuota').textContent = dinero(r.porCuota);
    mostrar('cv-aviso-prima', compra && r.limitaPrima);
    $('cv-renta').textContent = dinero(r.renta);

    if (!presupuestoEscrito && r.ingreso) $('cv-form-presupuesto').value = dinero(r.ingreso) + ' al mes';

    // Sin prima se muestran igual las casas que paga su cuota, con el aviso de la prima.
    var op = compra ? 'venta' : 'alquiler';
    var tope = compra ? (r.precio || r.porCuota) : r.renta;
    var zona = ZONAS[e.zona] || ZONAS.todo;
    var f = { op: op, max: tope };
    Object.keys(zona.filtro).forEach(function (k) { f[k] = zona.filtro[k]; });
    $('cv-ver-todas').href = B.url(f);

    var sel = $('cv-zona'), lugar = sel.options[sel.selectedIndex].text;
    var msg = 'Hola Walter, usé tu calculadora de Costo de Vida. Somos ' + e.personas + ', ganamos ' + dinero(r.ingreso) + ' al mes y queremos '
      + (compra ? 'comprar' : 'alquilar') + ' (' + lugar + '). Según la calculadora nos alcanza hasta ' + dinero(tope) + (compra ? '' : ' al mes') + '. ¿Me ayudás a buscar?';
    var viejo = $('cv-wa'), nuevo = viejo.cloneNode(true);
    delete nuevo.dataset.waListo;
    nuevo.setAttribute('data-wa', msg);
    viejo.parentNode.replaceChild(nuevo, viejo);
    if (raiz.CostoSVWhatsApp) raiz.CostoSVWhatsApp.procesarEnlacesWhatsapp($('cv-acciones'));

    if (!indice) return;
    mostrar('cv-casas-cargando', false);
    var el = tope > 0 ? elegir(indice, e.zona, op, tope) : { lista: [], total: 0, otraZona: false };
    mostrar('cv-casas-txt', el.lista.length && !el.otraZona);
    mostrar('cv-casas-otras', el.lista.length && el.otraZona);
    mostrar('cv-casas-nada', !el.lista.length);
    mostrar('cv-ver-todas', el.lista.length > 0);
    var lista = $('cv-lista');
    lista.innerHTML = el.lista.map(function (x) { return tarjeta(x, op); }).join('');
    if (raiz.CostoSVWhatsApp) raiz.CostoSVWhatsApp.procesarEnlacesWhatsapp(lista);
  }

  var reloj = null;
  function pronto() { clearTimeout(reloj); reloj = setTimeout(actualizar, 150); }

  function empezar() {
    ['cv-ingreso', 'cv-prima'].forEach(function (id) { $(id).addEventListener('input', pronto); });
    ['cv-personas', 'cv-zona'].forEach(function (id) { $(id).addEventListener('change', actualizar); });
    $('cv-form-presupuesto').addEventListener('input', function () { presupuestoEscrito = true; });
    document.querySelectorAll('.cv-modo button').forEach(function (b) {
      b.addEventListener('click', function () {
        modo = b.getAttribute('data-modo');
        document.querySelectorAll('.cv-modo button').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        actualizar();
      });
    });
    document.addEventListener('error', function (ev) {
      var im = ev.target; if (im.tagName !== 'IMG' || !im.hasAttribute('data-otra')) return;
      var o = im.getAttribute('data-otra'); im.removeAttribute('data-otra'); if (o) im.src = o; else im.remove();
    }, true);
    actualizar();

    // Si la columna captacion_propia todavía no existe, PostgREST responde 400: se pide sin ella.
    var traer = function (campos) {
      return fetch(C.SUPABASE_URL + '/rest/v1/propiedades?select=id,slug,titulo,precio,tipo_contrato,ubicacion,habitaciones,banos,m2,fotos,tipo_propiedad_detalle' + campos + '&publicada=eq.true&order=orden.asc.nullslast,created_at.desc', { headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY } });
    };
    traer(',captacion_propia')
      .then(function (r) { return r.ok ? r : traer(''); })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (l) { indice = l.map(B.indexar); actualizar(); })
      .catch(function (err) {
        console.error('Costo de Vida: no se pudieron cargar las propiedades', err);
        mostrar('cv-casas-cargando', false); mostrar('cv-casas-txt', false); mostrar('cv-casas-nada', true); mostrar('cv-ver-todas', false);
      });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', empezar); else empezar();
})(typeof window !== 'undefined' ? window : globalThis);
