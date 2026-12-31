// ============================================================
//  Guerrero Properties — favoritos y comparador (sin cuentas)
//  La persona toca el ♥ de una casa y queda guardada en ESTE teléfono o
//  computadora (localStorage, nada se sube a ningún lado). Abajo a la
//  izquierda aparece "♥ Guardadas": ahí ve su lista, marca 2 o 3 para
//  compararlas lado a lado y le manda la lista a Walter por WhatsApp (pasa
//  por app.js, así que se pide el número y queda el lead como cualquier otro
//  botón de WhatsApp).
//
//  No hace falta tocar las tarjetas: lee los datos de lo que ya está pintado
//  (.prop-card del inventario, .pc de la portada) y le agrega el corazón,
//  también a las que se pintan después (paginado, filtros). En la ficha
//  (api/propiedad.js) hay un botón [data-fav-ficha] con los datos en data-*.
//
//  Textos: van acá en los 4 idiomas (window.GP_IDIOMA) y con translate="no",
//  porque los mensajes de WhatsApp también se arman en el idioma de la
//  persona y app.js los deja tal cual (data-wa-tal-cual).
// ============================================================
(function () {
  'use strict';
  if (window.FavoritosGP) return;

  var CLAVE = 'gp_favoritos_v1';
  var MAX_COMPARAR = 3;
  var MAX_GUARDADAS = 40;

  var T = {
    es: {
      guardar: 'Guardar en favoritos', quitarFav: 'Quitar de favoritos', guardarCorto: 'Guardar', guardada: 'Guardada',
      aviso: 'Guardada. Tus casas quedan en el botón ♥ de abajo.', pill: 'Guardadas', titulo: 'Tus casas guardadas',
      vacia: 'Todavía no guardaste ninguna. Tocá el ♥ de una casa para guardarla.',
      sub: 'Quedan guardadas solo en este teléfono o computadora. Marcá 2 o 3 para compararlas.',
      comparar: 'Comparar', compararN: 'Comparar #', marca: 'Marcá 2 o 3 para comparar', tope: 'Podés comparar hasta 3 a la vez.',
      quitar: 'Quitar', enviarLista: 'Enviar mi lista a Walter', comparacion: 'Comparación', volver: 'Volver a la lista',
      enviarComp: 'Enviar esta comparación a Walter', verFicha: 'Ver ficha', cerrar: 'Cerrar', lleno: 'Llegaste al máximo de 40 guardadas. Quitá alguna para guardar otra.',
      precio: 'Precio', tipo: 'Tipo', zona: 'Zona', hab: 'Habitaciones', habC: 'Hab.', banos: 'Baños', banosC: 'Baños', area: 'Área', areaC: 'Área',
      msgLista: 'Hola Walter, guardé estas propiedades en tu web y quiero más información:',
      msgComp: 'Hola Walter, estoy comparando estas propiedades y me gustaría tu opinión:',
    },
    en: {
      guardar: 'Save to favorites', quitarFav: 'Remove from favorites', guardarCorto: 'Save', guardada: 'Saved',
      aviso: 'Saved. Your homes are in the ♥ button below.', pill: 'Saved', titulo: 'Your saved homes',
      vacia: "You haven't saved any yet. Tap a home's ♥ to save it.",
      sub: 'They are saved only on this phone or computer. Tick 2 or 3 to compare them.',
      comparar: 'Compare', compararN: 'Compare #', marca: 'Tick 2 or 3 to compare', tope: 'You can compare up to 3 at a time.',
      quitar: 'Remove', enviarLista: 'Send my list to Walter', comparacion: 'Comparison', volver: 'Back to the list',
      enviarComp: 'Send this comparison to Walter', verFicha: 'View listing', cerrar: 'Close', lleno: 'You reached the limit of 40 saved. Remove one to save another.',
      precio: 'Price', tipo: 'Type', zona: 'Area', hab: 'Bedrooms', habC: 'Beds', banos: 'Bathrooms', banosC: 'Baths', area: 'Size', areaC: 'Size',
      msgLista: "Hi Walter, I saved these properties on your website and I'd like more information:",
      msgComp: "Hi Walter, I'm comparing these properties and I'd like your opinion:",
    },
    fr: {
      guardar: 'Ajouter aux favoris', quitarFav: 'Retirer des favoris', guardarCorto: 'Enregistrer', guardada: 'Enregistrée',
      aviso: 'Enregistrée. Vos biens sont dans le bouton ♥ en bas.', pill: 'Favoris', titulo: 'Vos biens enregistrés',
      vacia: "Vous n'avez encore rien enregistré. Touchez le ♥ d'un bien pour l'enregistrer.",
      sub: 'Ils sont enregistrés uniquement sur ce téléphone ou cet ordinateur. Cochez-en 2 ou 3 pour les comparer.',
      comparar: 'Comparer', compararN: 'Comparer #', marca: 'Cochez-en 2 ou 3 pour comparer', tope: "Vous pouvez en comparer jusqu'à 3 à la fois.",
      quitar: 'Retirer', enviarLista: 'Envoyer ma liste à Walter', comparacion: 'Comparaison', volver: 'Retour à la liste',
      enviarComp: 'Envoyer cette comparaison à Walter', verFicha: 'Voir la fiche', cerrar: 'Fermer', lleno: 'Vous avez atteint la limite de 40. Retirez-en un pour en ajouter un autre.',
      precio: 'Prix', tipo: 'Type', zona: 'Zone', hab: 'Chambres', habC: 'Ch.', banos: 'Salles de bain', banosC: 'SdB', area: 'Surface', areaC: 'Surf.',
      msgLista: "Bonjour Walter, j'ai enregistré ces biens sur votre site et je souhaite plus d'informations :",
      msgComp: "Bonjour Walter, je compare ces biens et j'aimerais votre avis :",
    },
    ro: {
      guardar: 'Salvează la favorite', quitarFav: 'Scoate de la favorite', guardarCorto: 'Salvează', guardada: 'Salvată',
      aviso: 'Salvată. Casele tale sunt în butonul ♥ de jos.', pill: 'Salvate', titulo: 'Casele tale salvate',
      vacia: 'Încă nu ai salvat nimic. Atinge ♥ la o casă ca s-o salvezi.',
      sub: 'Sunt salvate doar pe acest telefon sau calculator. Bifează 2 sau 3 ca să le compari.',
      comparar: 'Compară', compararN: 'Compară #', marca: 'Bifează 2 sau 3 ca să compari', tope: 'Poți compara până la 3 deodată.',
      quitar: 'Scoate', enviarLista: 'Trimite lista mea lui Walter', comparacion: 'Comparație', volver: 'Înapoi la listă',
      enviarComp: 'Trimite comparația lui Walter', verFicha: 'Vezi anunțul', cerrar: 'Închide', lleno: 'Ai ajuns la limita de 40. Scoate una ca să salvezi alta.',
      precio: 'Preț', tipo: 'Tip', zona: 'Zonă', hab: 'Dormitoare', habC: 'Dorm.', banos: 'Băi', banosC: 'Băi', area: 'Suprafață', areaC: 'Supr.',
      msgLista: 'Bună ziua, Walter! Am salvat aceste proprietăți pe site-ul tău și aș dori mai multe informații:',
      msgComp: 'Bună ziua, Walter! Compar aceste proprietăți și aș vrea părerea ta:',
    },
  };
  function idioma() { var l = window.GP_IDIOMA; return T[l] ? l : 'es'; }
  function t(k, n) { var s = T[idioma()][k] || T.es[k]; return n == null ? s : s.replace('#', n); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function limpio(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  // ---- Guardado ----
  var memoria = null; // respaldo si el navegador no deja usar localStorage (modo privado viejo)
  function leer() {
    try { var v = JSON.parse(localStorage.getItem(CLAVE)); return Array.isArray(v) ? v.filter(function (x) { return x && x.id; }) : []; }
    catch (e) { return memoria || []; }
  }
  function escribir(lista) {
    memoria = lista;
    try { localStorage.setItem(CLAVE, JSON.stringify(lista)); } catch (e) { /* sin espacio o bloqueado: queda en memoria */ }
    pintarTodo();
  }
  function esta(id) { return leer().some(function (x) { return x.id === id; }); }
  function alternar(dato) {
    var lista = leer();
    var i = lista.findIndex(function (x) { return x.id === dato.id; });
    if (i >= 0) { lista.splice(i, 1); escribir(lista); return false; }
    if (lista.length >= MAX_GUARDADAS) { avisar(t('lleno')); return false; }
    dato.c = false; dato.ts = Date.now();
    var primera = !lista.length;
    lista.unshift(dato);
    escribir(lista);
    if (primera || !sessionStorage.getItem('gp_fav_aviso')) {
      try { sessionStorage.setItem('gp_fav_aviso', '1'); } catch (e) { /* nada */ }
      avisar(t('aviso'));
    }
    metrica('favorito_guardado', dato.t);
    return true;
  }
  function metrica(tipo, detalle) {
    try { if (window.CostoSVMetricas) window.CostoSVMetricas.registrarEvento(tipo, detalle); } catch (e) { /* nada */ }
  }

  // ---- Leer los datos de una tarjeta ya pintada ----
  function slugDe(href) {
    var m = String(href || '').match(/\/propiedad\/([^/?#]+)/);
    if (m) return decodeURIComponent(m[1]);
    if (/golden-lake/.test(href)) return 'golden-lake';
    return '';
  }
  function absoluta(href) { try { return new URL(href, location.origin).href; } catch (e) { return href; } }
  function numero(s) { var m = String(s || '').match(/\d+(?:[.,]\d+)?/); return m ? m[0].replace(',', '.') : ''; }

  // La misma foto que ya muestra la tarjeta (la versión optimizada de Vercel):
  // la original de RE/MAX a veces no carga fuera de la tarjeta, y pedir otro
  // tamaño gastaría otra transformación del plan.
  function fotoDe(img) {
    if (!img) return '';
    var s = img.currentSrc || img.src || '';
    if (!s || /unsplash\.com/.test(s)) s = img.getAttribute('data-orig') || img.getAttribute('data-otra') || s;
    return s;
  }
  function datoDeTarjeta(card) {
    var a = card.querySelector('.prop-title a');
    var img = card.querySelector('.prop-img img');
    var href = a ? a.getAttribute('href') : '';
    var meta = function (icono) { var i = card.querySelector('.prop-meta .' + icono); return i && i.parentElement ? limpio(i.parentElement.textContent) : ''; };
    return {
      id: card.id || slugDe(href) || limpio(a && a.textContent),
      t: limpio(a && a.textContent),
      p: limpio((card.querySelector('.prop-price') || {}).textContent),
      u: absoluta(href),
      f: fotoDe(img),
      z: limpio((card.querySelector('.prop-ubicacion') || {}).textContent),
      tp: limpio((card.querySelector('.prop-badge') || {}).textContent),
      h: numero(meta('fa-bed')), b: numero(meta('fa-bath')), a: meta('fa-vector-square'),
    };
  }
  function datoDePortada(pc) {
    var href = pc.getAttribute('href') || '';
    var img = pc.querySelector('img');
    var d = limpio((pc.querySelector('.pc-d') || {}).textContent).split(' · ');
    var dato = {
      id: slugDe(href) || href, t: limpio((pc.querySelector('.pc-t') || {}).textContent), p: limpio((pc.querySelector('.pc-precio') || {}).textContent),
      u: absoluta(href), f: fotoDe(img), z: limpio((pc.querySelector('.pc-u') || {}).textContent), tp: '', h: '', b: '', a: '',
    };
    // "3 hab. · 2 baños · 250 m²" (portada.js), en el orden en que vengan.
    d.forEach(function (x) {
      if (/hab|ch\.|dorm|bed/i.test(x)) dato.h = numero(x);
      else if (/baño|sdb|băi|baie|bath/i.test(x)) dato.b = numero(x);
      else if (x) dato.a = x;
    });
    return dato;
  }
  function datoDeFicha(btn) {
    var g = function (k) { return btn.getAttribute('data-fav-' + k) || ''; };
    return { id: g('id'), t: g('titulo'), p: g('precio'), u: absoluta(g('url') || location.pathname), f: g('foto'), z: g('zona'), tp: g('tipo'), h: numero(g('hab')), b: numero(g('banos')), a: g('area') };
  }

  // ---- Corazones ----
  var SVG = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.1 5.2 3 1.6-1.9 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z"/></svg>';
  function crearCorazon(dato, clase) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'gpf-corazon ' + (clase || '');
    b.setAttribute('translate', 'no');
    b.setAttribute('data-fav-id', dato.id);
    b.innerHTML = SVG;
    return b;
  }
  function marcar(b) {
    var on = esta(b.getAttribute('data-fav-id'));
    b.classList.toggle('activo', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (b.hasAttribute('data-fav-ficha')) {
      var txt = b.querySelector('.gpf-txt');
      if (txt) txt.textContent = on ? t('guardada') : t('guardarCorto');
      b.setAttribute('aria-label', on ? t('quitarFav') : t('guardar'));
    } else {
      b.setAttribute('aria-label', on ? t('quitarFav') : t('guardar'));
      b.title = on ? t('quitarFav') : t('guardar');
    }
  }
  function equipar(raiz) {
    (raiz || document).querySelectorAll('.prop-card:not(.prop-skel)').forEach(function (card) {
      var cont = card.querySelector('.prop-img');
      if (!cont || cont.querySelector('.gpf-corazon')) return;
      var dato = datoDeTarjeta(card);
      if (!dato.id || !dato.t) return;
      cont.classList.add('gpf-con');
      var b = crearCorazon(dato, 'gpf-en-tarjeta');
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); alternar(datoDeTarjeta(card)); });
      cont.appendChild(b); marcar(b);
    });
    (raiz || document).querySelectorAll('a.pc').forEach(function (pc) {
      var cont = pc.querySelector('.pc-foto');
      if (!cont || cont.querySelector('.gpf-corazon')) return;
      var dato = datoDePortada(pc);
      if (!dato.id || !dato.t) return;
      var b = crearCorazon(dato, 'gpf-en-portada');
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); alternar(datoDePortada(pc)); });
      cont.appendChild(b); marcar(b);
    });
    (raiz || document).querySelectorAll('[data-fav-ficha]').forEach(function (b) {
      if (b.dataset.gpfListo) return;
      b.dataset.gpfListo = '1';
      b.addEventListener('click', function (e) { e.preventDefault(); alternar(datoDeFicha(b)); });
      marcar(b);
    });
  }

  // ---- Estilos (van acá para no tocar el <head> de cada página) ----
  var CSS = ''
    + '.gpf-corazon{display:inline-flex;align-items:center;justify-content:center;border:0;cursor:pointer;font:inherit;-webkit-tap-highlight-color:transparent}'
    + '.gpf-corazon svg{fill:none;stroke:#0a0f1c;stroke-width:2;transition:transform .2s ease,fill .2s ease}'
    + '.gpf-corazon.activo svg{fill:#dc2626;stroke:#dc2626}'
    + '.gpf-corazon:active svg{transform:scale(.85)}'
    + '.gpf-en-tarjeta,.gpf-en-portada{position:absolute;z-index:4;top:14px;right:14px;width:42px;height:42px;border-radius:50%;background:rgba(255,255,255,.94);box-shadow:0 3px 12px rgba(10,15,28,.22)}'
    + '.gpf-en-portada{top:10px;right:10px;width:38px;height:38px}'
    + '.gpf-con .prop-badge-estado{right:66px}'
    + '.gpf-ficha{gap:8px;padding:12px 18px;min-height:48px;border-radius:10px;background:#fff;color:#0a0f1c;border:1.5px solid #cbd5e1;font-weight:600;font-size:.98rem}'
    + '.gpf-ficha.activo{border-color:#dc2626;color:#b91c1c}'
    + '.gpf-pill{position:fixed;left:18px;bottom:24px;z-index:1001;display:inline-flex;align-items:center;gap:8px;padding:11px 16px 11px 14px;border:0;border-radius:999px;background:#0a0f1c;color:#fff;font:600 .95rem/1 Inter,system-ui,sans-serif;box-shadow:0 10px 26px rgba(10,15,28,.32);cursor:pointer}'
    + '.gpf-pill[hidden]{display:none}'
    + '.gpf-pill svg{fill:#dc2626;stroke:#dc2626;stroke-width:2;width:20px;height:20px}'
    + '.gpf-pill b{min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:#d4af37;color:#1f1703;display:inline-flex;align-items:center;justify-content:center;font-size:.82rem}'
    + '.gpf-tostada{position:fixed;left:50%;bottom:90px;z-index:4100;max-width:min(92vw,420px);transform:translate(-50%,20px);opacity:0;pointer-events:none;padding:12px 18px;border-radius:12px;background:#0a0f1c;color:#fff;font:500 .93rem/1.4 Inter,system-ui,sans-serif;text-align:center;box-shadow:0 10px 26px rgba(10,15,28,.3);transition:opacity .25s,transform .25s}'
    + '.gpf-tostada.ver{opacity:1;transform:translate(-50%,0)}'
    + '.gpf-sin-scroll,.gpf-sin-scroll body{overflow:hidden}'
    + '.gpf-fondo{position:fixed;inset:0;z-index:4000;display:none;align-items:flex-end;justify-content:center;background:rgba(10,15,28,.55)}'
    + '.gpf-fondo.abierto{display:flex}'
    + '.gpf-panel{display:flex;flex-direction:column;width:100%;max-width:520px;max-height:88vh;background:#fff;color:#334155;border-radius:18px 18px 0 0;box-shadow:0 -10px 40px rgba(10,15,28,.3);font-family:Inter,system-ui,sans-serif}'
    + '.gpf-panel.gpf-ancho{max-width:860px}'
    + '@media (min-width:700px){.gpf-fondo{align-items:center}.gpf-panel{border-radius:18px;max-height:84vh}}'
    + '.gpf-cab{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px 12px;border-bottom:1px solid #e2e8f0}'
    + '.gpf-cab h2{margin:0;font:600 1.25rem/1.2 "Playfair Display",Georgia,serif;color:#0a0f1c}'
    + '.gpf-x{width:40px;height:40px;border:0;border-radius:50%;background:#f1f5f9;color:#0a0f1c;font-size:1.6rem;line-height:1;cursor:pointer}'
    + '.gpf-cuerpo{overflow-y:auto;padding:14px 18px calc(18px + env(safe-area-inset-bottom));-webkit-overflow-scrolling:touch}'
    + '.gpf-sub,.gpf-vacia{margin:0 0 12px;font-size:.9rem;color:#64748b;line-height:1.45}'
    + '.gpf-vacia{padding:24px 0;text-align:center;font-size:1rem}'
    + '.gpf-lista{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:10px}'
    + '.gpf-item{display:flex;gap:12px;padding:10px;border:1.5px solid #e2e8f0;border-radius:12px}'
    + '.gpf-item.elegida{border-color:#d4af37;background:#fffbeb}'
    + '.gpf-foto{flex:0 0 96px;height:78px;border-radius:9px;overflow:hidden;background:#e2e8f0}'
    + '.gpf-foto img{width:100%;height:100%;object-fit:cover}'
    + '.gpf-datos{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}'
    + '.gpf-nombre{color:#0a0f1c;font-weight:600;font-size:.95rem;line-height:1.3;text-decoration:none;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}'
    + '.gpf-precio{color:#0a0f1c;font-weight:700;font-size:.95rem}'
    + '.gpf-zona{font-size:.82rem;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.gpf-fila{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px}'
    + '.gpf-chk{display:inline-flex;align-items:center;gap:6px;font-size:.88rem;font-weight:600;color:#0a0f1c;cursor:pointer;padding:4px 0}'
    + '.gpf-chk input{width:20px;height:20px;accent-color:#0a0f1c;margin:0}'
    + '.gpf-quitar{border:0;background:none;color:#b91c1c;font-size:.85rem;font-weight:600;cursor:pointer;padding:6px 2px}'
    + '.gpf-tope{margin:10px 0 0;font-size:.88rem;color:#b45309;font-weight:600}'
    + '.gpf-acciones{display:flex;flex-direction:column;gap:10px;margin-top:16px}'
    + '.gpf-prim,.gpf-sec,.gpf-wa{display:flex;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;width:100%;min-height:50px;padding:12px 16px;border-radius:10px;font:700 1rem/1.2 Inter,system-ui,sans-serif;text-decoration:none;cursor:pointer}'
    + '.gpf-prim{border:0;background:#0a0f1c;color:#fff}'
    + '.gpf-prim:disabled{background:#e2e8f0;color:#64748b;cursor:default}'
    + '.gpf-sec{border:1.5px solid #cbd5e1;background:#fff;color:#0a0f1c}'
    + '.gpf-wa{border:0;background:#25D366;color:#fff}'
    + '.gpf-wa i{font-size:1.25rem}'
    + '.gpf-tabla-cont{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:0 -4px}'
    + '.gpf-tabla{width:100%;border-collapse:collapse;table-layout:fixed;font-size:.9rem}.gpf-c{display:none}'
    + '.gpf-tabla td:first-child,.gpf-tabla th[scope=row]{width:118px}'
    + '.gpf-tabla th,.gpf-tabla td{padding:9px 6px;border-bottom:1px solid #e2e8f0;text-align:left;vertical-align:top;word-wrap:break-word}'
    + '.gpf-tabla th[scope=row]{color:#64748b;font-weight:600;font-size:.82rem}'
    + '.gpf-tabla thead th a{display:flex;flex-direction:column;gap:6px;color:#0a0f1c;text-decoration:none;font-weight:600;font-size:.86rem;line-height:1.3}'
    + '.gpf-tabla thead img{width:100%;aspect-ratio:4/3;max-height:170px;object-fit:cover;border-radius:8px;background:#e2e8f0}'
    + '.gpf-tabla tbody tr:first-child td{font-weight:700;color:#0a0f1c}'
    + '.gpf-ver{color:#b91c1c;font-weight:600;text-decoration:underline}'
    + '@media (max-width:520px){.gpf-pill{left:12px;bottom:18px;padding:10px 14px 10px 12px}.gpf-cuerpo{padding-left:12px;padding-right:12px}.gpf-tabla{font-size:.82rem}.gpf-tabla td:first-child,.gpf-tabla th[scope=row]{width:56px}.gpf-tabla th,.gpf-tabla td{padding:8px 4px}.gpf-tabla thead th a{font-size:.8rem}.gpf-l{display:none}.gpf-c{display:inline}}';

  // ---- Botón flotante y panel ----
  var pill, fondo, panel, vista = 'lista', tostada, relojTostada;
  function crearUI() {
    var st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'gpf-pill';
    pill.setAttribute('translate', 'no');
    pill.addEventListener('click', function () { abrir('lista'); });
    document.body.appendChild(pill);

    fondo = document.createElement('div');
    fondo.className = 'gpf-fondo';
    fondo.setAttribute('translate', 'no');
    fondo.innerHTML = '<div class="gpf-panel" role="dialog" aria-modal="true" aria-labelledby="gpf-titulo"></div>';
    panel = fondo.firstChild;
    fondo.addEventListener('click', function (e) { if (e.target === fondo) cerrar(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && fondo.classList.contains('abierto')) cerrar(); });
    document.body.appendChild(fondo);

    tostada = document.createElement('div');
    tostada.className = 'gpf-tostada';
    tostada.setAttribute('role', 'status');
    tostada.setAttribute('translate', 'no');
    document.body.appendChild(tostada);
  }
  function avisar(txt) {
    if (!tostada) return;
    tostada.textContent = txt;
    // Siempre por encima del botón "Guardadas" (que en la ficha sube sobre la barra de WhatsApp).
    tostada.style.bottom = ((parseInt(pill.style.bottom, 10) || 24) + 66) + 'px';
    tostada.classList.add('ver');
    clearTimeout(relojTostada);
    relojTostada = setTimeout(function () { tostada.classList.remove('ver'); }, 3200);
  }
  // En la ficha, en celular, abajo hay una barra fija de WhatsApp: el botón va encima.
  function ubicarPill() {
    var barra = document.querySelector('.ficha-barra-wa');
    var alto = barra && getComputedStyle(barra).display !== 'none' ? barra.offsetHeight : 0;
    pill.style.bottom = alto ? (alto + 12) + 'px' : '';
  }
  function pintarPill() {
    var n = leer().length;
    pill.hidden = !n;
    pill.innerHTML = SVG + '<span>' + esc(t('pill')) + '</span><b>' + n + '</b>';
    pill.setAttribute('aria-label', t('pill') + ': ' + n);
    ubicarPill();
  }

  function abrir(v) {
    vista = v || 'lista';
    if (tostada) tostada.classList.remove('ver');
    pintarPanel();
    fondo.classList.add('abierto');
    document.documentElement.classList.add('gpf-sin-scroll');
    var x = panel.querySelector('.gpf-x'); if (x) x.focus();
    metrica('favoritos_abiertos', String(leer().length));
  }
  function cerrar() {
    fondo.classList.remove('abierto');
    document.documentElement.classList.remove('gpf-sin-scroll');
    pill.focus();
  }

  function mensaje(lista, clave) {
    return t(clave) + '\n' + lista.map(function (x, i) {
      return (i + 1) + '. ' + x.t + (x.p ? ' — ' + x.p : '') + '\n' + x.u;
    }).join('\n');
  }
  // El enlace se crea nuevo cada vez: app.js engancha cada <a data-whatsapp>
  // una sola vez, y el mensaje cambia cuando cambia la lista.
  function botonWa(lista, clave, texto) {
    return '<a href="#" class="gpf-wa" data-whatsapp data-wa-tal-cual data-wa="' + esc(mensaje(lista, clave)) + '">'
      + '<i class="fab fa-whatsapp" aria-hidden="true"></i> ' + esc(texto) + '</a>';
  }

  function pintarPanel() {
    var lista = leer();
    var elegidas = lista.filter(function (x) { return x.c; });
    if (vista === 'comparar' && elegidas.length < 2) vista = 'lista';
    var cab = '<div class="gpf-cab"><h2 id="gpf-titulo">' + esc(vista === 'comparar' ? t('comparacion') : t('titulo')) + '</h2>'
      + '<button type="button" class="gpf-x" aria-label="' + esc(t('cerrar')) + '">&times;</button></div>';
    var cuerpo;
    if (!lista.length) {
      cuerpo = '<p class="gpf-vacia">' + esc(t('vacia')) + '</p>';
    } else if (vista === 'comparar') {
      cuerpo = tablaComparar(elegidas)
        + '<div class="gpf-acciones">' + botonWa(elegidas, 'msgComp', t('enviarComp'))
        + '<button type="button" class="gpf-sec" data-gpf="volver">' + esc(t('volver')) + '</button></div>';
    } else {
      cuerpo = '<p class="gpf-sub">' + esc(t('sub')) + '</p><ul class="gpf-lista">' + lista.map(function (x) {
        return '<li class="gpf-item' + (x.c ? ' elegida' : '') + '">'
          + '<a class="gpf-foto" href="' + esc(x.u) + '">' + (x.f ? '<img src="' + esc(x.f) + '" alt="" loading="lazy" decoding="async">' : '') + '</a>'
          + '<div class="gpf-datos"><a class="gpf-nombre" href="' + esc(x.u) + '">' + esc(x.t) + '</a>'
          + (x.p ? '<span class="gpf-precio">' + esc(x.p) + '</span>' : '')
          + (x.z ? '<span class="gpf-zona">' + esc(x.z) + '</span>' : '')
          + '<div class="gpf-fila"><label class="gpf-chk"><input type="checkbox" data-gpf="elegir" data-id="' + esc(x.id) + '"' + (x.c ? ' checked' : '') + '> ' + esc(t('comparar')) + '</label>'
          + '<button type="button" class="gpf-quitar" data-gpf="quitar" data-id="' + esc(x.id) + '">' + esc(t('quitar')) + '</button></div></div></li>';
      }).join('') + '</ul>'
        + '<p class="gpf-tope" hidden>' + esc(t('tope')) + '</p>'
        + '<div class="gpf-acciones">'
        + '<button type="button" class="gpf-prim" data-gpf="comparar"' + (elegidas.length < 2 ? ' disabled' : '') + '>'
        + esc(elegidas.length < 2 ? t('marca') : t('compararN', elegidas.length)) + '</button>'
        + botonWa(lista, 'msgLista', t('enviarLista')) + '</div>';
    }
    panel.innerHTML = cab + '<div class="gpf-cuerpo">' + cuerpo + '</div>';
    panel.classList.toggle('gpf-ancho', vista === 'comparar');
    if (window.CostoSVWhatsApp) window.CostoSVWhatsApp.procesarEnlacesWhatsapp(panel);
  }

  function tablaComparar(el) {
    var fila = function (etq, f, corta) {
      var vals = el.map(f);
      if (!vals.some(Boolean)) return '';
      var th = corta && corta !== etq ? '<span class="gpf-l">' + esc(etq) + '</span><span class="gpf-c">' + esc(corta) + '</span>' : esc(etq);
      return '<tr><th scope="row">' + th + '</th>' + vals.map(function (v) { return '<td>' + (v ? esc(v) : '—') + '</td>'; }).join('') + '</tr>';
    };
    return '<div class="gpf-tabla-cont"><table class="gpf-tabla"><thead><tr><td></td>' + el.map(function (x) {
      return '<th scope="col"><a href="' + esc(x.u) + '">' + (x.f ? '<img src="' + esc(x.f) + '" alt="" loading="lazy" decoding="async">' : '') + '<span>' + esc(x.t) + '</span></a></th>';
    }).join('') + '</tr></thead><tbody>'
      + fila(t('precio'), function (x) { return x.p; })
      + fila(t('tipo'), function (x) { return x.tp; })
      + fila(t('zona'), function (x) { return x.z; })
      + fila(t('hab'), function (x) { return x.h; }, t('habC'))
      + fila(t('banos'), function (x) { return x.b; }, t('banosC'))
      + fila(t('area'), function (x) { return x.a; }, t('areaC'))
      + '<tr><th scope="row"></th>' + el.map(function (x) { return '<td><a class="gpf-ver" href="' + esc(x.u) + '">' + esc(t('verFicha')) + '</a></td>'; }).join('') + '</tr>'
      + '</tbody></table></div>';
  }

  function clicPanel(e) {
    var el = e.target.closest('[data-gpf], .gpf-x');
    if (!el) return;
    if (el.classList.contains('gpf-x')) { cerrar(); return; }
    var acc = el.getAttribute('data-gpf');
    var lista = leer();
    if (acc === 'quitar') {
      escribir(lista.filter(function (x) { return x.id !== el.getAttribute('data-id'); }));
    } else if (acc === 'comparar') {
      vista = 'comparar'; pintarPanel(); metrica('favoritos_comparados', String(lista.filter(function (x) { return x.c; }).length));
      panel.querySelector('.gpf-cuerpo').scrollTop = 0;
    } else if (acc === 'volver') {
      vista = 'lista'; pintarPanel();
    }
  }
  function cambioPanel(e) {
    var el = e.target;
    if (el.getAttribute('data-gpf') !== 'elegir') return;
    var lista = leer();
    var n = lista.filter(function (x) { return x.c; }).length;
    var x = lista.find(function (y) { return y.id === el.getAttribute('data-id'); });
    if (!x) return;
    if (el.checked && n >= MAX_COMPARAR) {
      el.checked = false;
      var tope = panel.querySelector('.gpf-tope'); if (tope) tope.hidden = false;
      return;
    }
    x.c = el.checked;
    var arriba = panel.querySelector('.gpf-cuerpo').scrollTop;
    escribir(lista);
    panel.querySelector('.gpf-cuerpo').scrollTop = arriba;
  }

  function pintarTodo() {
    document.querySelectorAll('.gpf-corazon').forEach(marcar);
    if (pill) pintarPill();
    if (fondo && fondo.classList.contains('abierto')) {
      var c = panel.querySelector('.gpf-cuerpo'), arriba = c ? c.scrollTop : 0;
      pintarPanel();
      c = panel.querySelector('.gpf-cuerpo'); if (c) c.scrollTop = arriba;
    }
  }

  function empezar() {
    crearUI();
    panel.addEventListener('click', clicPanel);
    panel.addEventListener('change', cambioPanel);
    equipar(document);
    pintarPill();
    // Tarjetas que se pintan después (paginado, filtros, portada con datos frescos).
    new MutationObserver(function (cambios) {
      cambios.forEach(function (c) { c.addedNodes.forEach(function (n) { if (n.nodeType === 1 && !n.closest('.gpf-fondo')) equipar(n.parentElement || n); }); });
    }).observe(document.body, { childList: true, subtree: true });
    // Otra pestaña cambió la lista.
    window.addEventListener('storage', function (e) { if (e.key === CLAVE) pintarTodo(); });
    window.addEventListener('resize', ubicarPill);
  }

  window.FavoritosGP = { leer: leer, alternar: alternar, abrir: function () { abrir('lista'); }, _mensaje: mensaje, _T: T };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', empezar); else empezar();
})();
