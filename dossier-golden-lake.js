// ============================================================
//  Costo SV — Dossier de venta de Golden Lake (PDF, 5 páginas)
//  Se carga solo en golden-lake.html. Expone window.abrirDossierGL().
//
//  Flujo: botón "Descargar el dossier" -> formulario (nombre, correo,
//  teléfono) -> guarda el lead (/api/lead, dispara el aviso de Telegram),
//  descarga el PDF y abre WhatsApp como seguimiento.
//
//  El PDF es un archivo ya hecho (PDF_URL), el mismo dossier que Walter
//  manda a sus clientes. Para cambiarlo: reemplazar el archivo.
// ============================================================
(function () {
  'use strict';

  var D = window.GL_DOSSIER_DATA;
  if (!D) return;

  var PDF_URL = '/assets/golden-lake/dossier-golden-lake.pdf?v=400k2';
  var NAVY = '#0a0f1c';
  var GOLD = '#d4af37';

  // ---------- estilos del modal (la plantilla del PDF lleva estilos inline) ----------
  var css = document.createElement('style');
  css.textContent = [
    '.gldsr-overlay{position:fixed;inset:0;z-index:6000;background:rgba(5,8,15,.72);backdrop-filter:blur(3px);display:none;align-items:center;justify-content:center;padding:20px}',
    '.gldsr-overlay.show{display:flex}',
    '.gldsr-card{background:#fff;border-radius:18px;width:100%;max-width:420px;padding:30px 28px 26px;box-shadow:0 30px 70px rgba(0,0,0,.35);font-family:"Outfit",system-ui,sans-serif;position:relative;animation:gldsr-in .22s ease}',
    '@keyframes gldsr-in{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}',
    '.gldsr-x{position:absolute;top:14px;right:14px;width:34px;height:34px;border:0;border-radius:50%;background:#f1f5f9;color:#334155;font-size:1rem;cursor:pointer;line-height:34px}',
    '.gldsr-x:hover{background:#e2e8f0}',
    '.gldsr-eyebrow{font-size:.7rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:' + GOLD + '}',
    '.gldsr-title{font-family:"Playfair Display",Georgia,serif;font-size:1.4rem;color:' + NAVY + ';margin:6px 0 4px;line-height:1.25}',
    '.gldsr-sub{font-size:.86rem;color:#64748b;margin:0 0 20px}',
    '.gldsr-field{margin-bottom:14px}',
    '.gldsr-field label{display:block;font-size:.78rem;font-weight:600;color:#475569;margin-bottom:6px}',
    '.gldsr-field input{width:100%;padding:13px 15px;border:1.5px solid #e2e8f0;border-radius:11px;font:inherit;font-size:.95rem;color:' + NAVY + ';background:#f8fafc;transition:border-color .15s,background .15s;box-sizing:border-box}',
    '.gldsr-field input:focus{outline:0;border-color:' + NAVY + ';background:#fff;box-shadow:0 0 0 3px rgba(10,15,28,.1)}',
    '.gldsr-err{color:#dc1c2e;font-size:.8rem;margin:2px 0 10px;display:none}',
    '.gldsr-err.show{display:block}',
    '.gldsr-go{width:100%;margin-top:6px;padding:14px;border:0;border-radius:12px;background:' + NAVY + ';color:#fff;font:inherit;font-size:.98rem;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:9px}',
    '.gldsr-go:hover{background:#151c30}',
    '.gldsr-go:disabled{opacity:.7;cursor:progress}',
    '.gldsr-spin{width:16px;height:16px;border:2.5px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;animation:gldsr-rot .7s linear infinite;display:none}',
    '.gldsr-go.loading .gldsr-spin{display:block}',
    '@keyframes gldsr-rot{to{transform:rotate(360deg)}}',
    '.gldsr-nota{font-size:.72rem;color:#94a3b8;text-align:center;margin:14px 0 0}',
    '.gldsr-toast{position:fixed;left:50%;bottom:30px;transform:translateX(-50%) translateY(20px);background:' + NAVY + ';color:#fff;padding:13px 24px;border-radius:30px;font-family:"Outfit",sans-serif;font-size:.86rem;font-weight:600;box-shadow:0 12px 32px rgba(0,0,0,.3);opacity:0;pointer-events:none;transition:opacity .25s,transform .25s;z-index:6100}',
    '.gldsr-toast.show{opacity:1;transform:translateX(-50%) translateY(0)}',
  ].join('');
  document.head.appendChild(css);

  // ---------- modal ----------
  var overlay = document.createElement('div');
  overlay.className = 'gldsr-overlay';
  overlay.innerHTML =
    '<div class="gldsr-card" role="dialog" aria-modal="true" aria-label="Recibir la información de venta de Golden Lake">' +
      '<button class="gldsr-x" type="button" aria-label="Cerrar">&times;</button>' +
      '<div class="gldsr-eyebrow">Información de venta</div>' +
      '<h2 class="gldsr-title">Descargá el dossier de Golden Lake</h2>' +
      '<p class="gldsr-sub">La casa, la comunidad, el precio y los pasos para comprar, en un PDF de 5 páginas.</p>' +
      '<form id="gldsr-form" novalidate>' +
        '<div class="gldsr-field"><label for="gldsr-nombre">Nombre</label>' +
          '<input id="gldsr-nombre" name="nombre" type="text" autocomplete="name" required></div>' +
        '<div class="gldsr-field"><label for="gldsr-mail">Correo</label>' +
          '<input id="gldsr-mail" name="correo" type="email" autocomplete="email" placeholder="tucorreo@ejemplo.com" required></div>' +
        '<div class="gldsr-field"><label for="gldsr-tel">Teléfono</label>' +
          '<input id="gldsr-tel" name="telefono" type="tel" inputmode="tel" autocomplete="tel" placeholder="7000 0000" required></div>' +
        '<p class="gldsr-err" id="gldsr-err"></p>' +
        '<button class="gldsr-go" type="submit"><span class="gldsr-spin"></span><span class="gldsr-go-txt">Descargar el dossier</span></button>' +
        '<p class="gldsr-nota">Usamos tus datos solo para dar seguimiento sobre Golden Lake.</p>' +
      '</form>' +
    '</div>';
  document.body.appendChild(overlay);

  var toast = document.createElement('div');
  toast.className = 'gldsr-toast';
  document.body.appendChild(toast);

  var form = overlay.querySelector('#gldsr-form');
  var errBox = overlay.querySelector('#gldsr-err');
  var btn = overlay.querySelector('.gldsr-go');
  var btnTxt = overlay.querySelector('.gldsr-go-txt');

  overlay.querySelector('.gldsr-x').addEventListener('click', cerrar);
  overlay.addEventListener('click', function (e) { if (e.target === overlay) cerrar(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && overlay.classList.contains('show')) cerrar(); });

  window.abrirDossierGL = function () {
    overlay.classList.add('show');
    setTimeout(function () { var n = document.getElementById('gldsr-nombre'); if (n) n.focus(); }, 60);
  };
  function cerrar() { overlay.classList.remove('show'); }

  function mostrarToast(txt) {
    toast.textContent = txt;
    toast.classList.add('show');
    setTimeout(function () { toast.classList.remove('show'); }, 3600);
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    errBox.classList.remove('show');

    var nombre = form.nombre.value.trim();
    var correo = form.correo.value.trim();
    var telefono = form.telefono.value.trim();
    var digitos = telefono.replace(/\D/g, '');

    if (!nombre) return err('Escribí tu nombre.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return err('Escribí un correo válido.');
    if (digitos.length < 8) return err('Escribí un número de teléfono válido.');

    btn.disabled = true;
    btn.classList.add('loading');
    btnTxt.textContent = 'Descargando…';

    // El lead se guarda aunque el PDF falle; el PDF se genera aunque el lead falle.
    guardarLead(nombre, correo, telefono);

    try {
      await descargarPDF();
      abrirWhatsApp(nombre);
      cerrar();
      mostrarToast('Listo — revisá tu carpeta de descargas 📄');
      form.reset();
    } catch (ex) {
      console.error('dossier Golden Lake PDF:', ex);
      err('No se pudo descargar el PDF. Probá de nuevo o escribinos por WhatsApp.');
    } finally {
      btn.disabled = false;
      btn.classList.remove('loading');
      btnTxt.textContent = 'Descargar el dossier';
    }
  });

  function err(msg) { errBox.textContent = msg; errBox.classList.add('show'); }

  // ---------- lead ----------
  // Mismo endpoint que el resto del sitio (app.js, dossier.js, agendar-visita.js):
  // server-side con service_role, inmune a RLS, y dispara el aviso de Telegram.
  function guardarLead(nombre, correo, telefono) {
    fetch('/api/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: nombre,
        telefono: telefono,
        correo: correo,
        origen: 'formulario_web',
        interes: 'comprar',
        propiedad_referencia: 'Golden Lake',
        notas: 'Solicitó el dossier de venta de Golden Lake — ' + (D.url || ''),
      }),
    }).catch(function (ex) { console.error('lead dossier Golden Lake:', ex); });
  }

  function abrirWhatsApp(nombre) {
    var n = '50370381376';
    var msg = 'Hola Walter, soy ' + nombre + '. Descargué el dossier de Golden Lake y quiero más información.';
    var url = 'https://wa.me/' + n + '?text=' + encodeURIComponent(msg);
    if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      var appUrl = 'whatsapp://send?phone=' + n + '&text=' + encodeURIComponent(msg);
      var seFueLaApp = false;
      var marcar = function () { seFueLaApp = true; };
      document.addEventListener('visibilitychange', marcar, { once: true });
      window.location.href = appUrl;
      setTimeout(function () {
        document.removeEventListener('visibilitychange', marcar);
        if (!seFueLaApp) window.location.href = url;
      }, 1300);
    } else {
      window.open(url, '_blank', 'noopener');
    }
  }

  // ---------- descarga ----------
  // Enlace directo al archivo (mismo dominio): no depende de tener el PDF
  // entero en memoria antes de abrir WhatsApp.
  function descargarPDF() {
    var a = document.createElement('a');
    a.href = PDF_URL;
    a.download = 'dossier-golden-lake.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    return new Promise(function (ok) { setTimeout(ok, 400); });
  }
})();
