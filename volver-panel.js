// ============================================================
//  Costo SV — Botón "Volver al panel" para las páginas de documentos
//  (carta de oferta, carta de respuesta, KYC y firma de contrato).
//
//  Walter abre estas páginas desde el panel, muchas veces desde el acceso
//  directo del teléfono: al terminar de firmar quedaba sin forma de volver
//  y tenía que cerrar toda la app. Esto agrega una barra arriba que lo
//  devuelve exactamente a donde estaba.
//
//  Solo aparece si la página se abrió DESDE el panel (o con ?agente=1).
//  El cliente que recibe el link por WhatsApp no tiene por qué ver un
//  acceso a la administración, así que para él la barra no existe.
// ============================================================
(function () {
  'use strict';

  var CLAVE = 'costosv_volver_panel';

  function esDelPanel(url) {
    if (!url) return false;
    try {
      var u = new URL(url, location.href);
      return u.origin === location.origin && /\/panel(\.html|\/|$)/.test(u.pathname);
    } catch (e) {
      return false;
    }
  }

  function leerGuardado() {
    try { return sessionStorage.getItem(CLAVE); } catch (e) { return null; }
  }
  function guardar(v) {
    try { sessionStorage.setItem(CLAVE, v); } catch (e) {}
  }

  // De dónde vino: el referrer es lo más preciso (vuelve a la misma
  // pantalla). Se guarda en la sesión porque al recargar la página el
  // referrer se pierde.
  var destino = null;
  if (esDelPanel(document.referrer)) {
    destino = document.referrer;
    guardar(destino);
  } else {
    destino = leerGuardado();
  }
  // Modo agente: aunque el link se haya pegado a mano, es Walter.
  if (!destino) {
    try {
      if (new URLSearchParams(window.location.search).get('agente') === '1') {
        var base = ((window.SITE_CONFIG || {}).SITE_URL || window.location.origin).replace(/\/$/, '');
        destino = base + '/panel.html';
        guardar(destino);
      }
    } catch (e) {}
  }
  if (!destino) return;

  function montar() {
    if (document.getElementById('volverPanelBar')) return;
    var barra = document.createElement('div');
    barra.id = 'volverPanelBar';
    barra.style.cssText = [
      'position:sticky', 'top:0', 'z-index:60',
      'background:#0b2d5c', 'padding:7px 14px',
      'box-shadow:0 1px 6px rgba(0,0,0,.18)',
    ].join(';');
    var a = document.createElement('a');
    a.href = destino;
    a.innerHTML = '&larr;&nbsp; Volver al panel';
    a.style.cssText = [
      'color:#fff', 'text-decoration:none',
      "font:600 .85rem/1.3 'Outfit',system-ui,sans-serif",
      'display:inline-block', 'padding:5px 2px',
    ].join(';');
    barra.appendChild(a);
    document.body.insertBefore(barra, document.body.firstChild);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', montar);
  } else {
    montar();
  }

  // ----------------------------------------------------------------
  //  La sesión del panel, para las páginas que necesitan LISTAR algo
  //  privado (hoy: el desplegable de borradores de carta-oferta.js y
  //  carta-respuesta.js). Antes esas listas se leían con la clave pública
  //  y quedaban expuestas a cualquiera; ahora piden sesión.
  //
  //  Hay DOS paneles conviviendo y cada uno guarda la sesión distinto:
  //    - Panel clásico (panel.html): sessionStorage, clave
  //      'costosv_admin_session', con expires_at en MILISEGUNDOS.
  //      Ojo: sessionStorage es por pestaña y el navegador solo la copia a
  //      una pestaña nueva si el enlace NO lleva rel="noopener" (está
  //      verificado). Por eso panel.html abre estas páginas con
  //      window.open y sin ese atributo.
  //    - Panel nuevo (panel/): localStorage, clave 'guerrero-panel-auth'
  //      (la que configura supabase-js), con expires_at en SEGUNDOS unix.
  //      localStorage sí se comparte entre pestañas, así que ahí da igual
  //      cómo se abra.
  //
  //  Devuelve el access_token, o null si no hay sesión válida. Nunca tira:
  //  en modo privado o con el almacenamiento bloqueado, simplemente no hay
  //  sesión y la página sigue funcionando sin el desplegable.
  // ----------------------------------------------------------------
  function vigente(token, expiraMs) {
    if (!token) return null;
    if (expiraMs && Date.now() >= expiraMs) return null;
    return token;
  }

  function tokenDelPanel() {
    try {
      var cl = JSON.parse(sessionStorage.getItem('costosv_admin_session'));
      if (cl) {
        var t = vigente(cl.access_token, cl.expires_at);
        if (t) return t;
      }
    } catch (e) { /* sin sesión del panel clásico */ }

    try {
      var nv = JSON.parse(localStorage.getItem('guerrero-panel-auth'));
      // supabase-js guarda expires_at en segundos unix, no milisegundos.
      if (nv) {
        var t2 = vigente(nv.access_token, nv.expires_at ? nv.expires_at * 1000 : 0);
        if (t2) return t2;
      }
    } catch (e) { /* sin sesión del panel nuevo */ }

    return null;
  }

  window.CostoSVPanel = { tokenDelPanel: tokenDelPanel };
})();
