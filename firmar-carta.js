// ============================================================
//  Costo SV — Firma en línea de una carta ya redactada.
//  Link: /firmar-carta.html?doc=<id>#<clave>
//
//  El repo es PÚBLICO, así que firmas/<id>.json lleva la carta cifrada
//  (AES-256-GCM). La clave va solo en el link, después del "#": el navegador
//  nunca la manda al servidor. No subir la clave ni la carta en claro.
//
//  Al firmar se estampa la firma y la fecha real sobre el PDF original y se
//  archiva por /api/lead (rama "carta"): queda en el panel, en Cartas, y sale
//  el aviso de Telegram. No necesita función ni tabla nueva.
// ============================================================
(function () {
  'use strict';
  var el = function (id) { return document.getElementById(id); };
  var doc = null;
  var pad = el('pad'), ctx = pad.getContext('2d');
  var trazos = [], actual = null;

  function deB64(t) {
    var b = atob(t.replace(/-/g, '+').replace(/_/g, '/'));
    var a = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return a;
  }
  function aviso(en, es) {
    el('aviso').innerHTML = '<h2 style="margin:0"></h2><span class="es"></span>';
    el('aviso').querySelector('h2').textContent = en;
    el('aviso').querySelector('span').textContent = es;
    el('aviso').hidden = false;
  }
  function par(en, es) { return en + '<span class="es">' + es + '</span>'; }

  async function cargar() {
    var id = new URLSearchParams(location.search).get('doc') || '';
    var clave = location.hash.slice(1);
    try {
      if (!/^[a-z0-9-]+$/.test(id) || !clave) throw new Error('link incompleto');
      var r = await fetch('firmas/' + id + '.json', { cache: 'no-store' });
      if (!r.ok) throw new Error('no existe');
      var c = await r.json();
      var k = await crypto.subtle.importKey('raw', deB64(clave), 'AES-GCM', false, ['decrypt']);
      var claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(c.iv) }, k, deB64(c.datos));
      doc = JSON.parse(new TextDecoder().decode(claro));
    } catch (e) {
      console.error(e);
      el('titulo').textContent = 'Letter not found';
      aviso('This link is incomplete or no longer valid. Please ask Walter for a new one.',
        'Este enlace está incompleto o ya no es válido. Pedile uno nuevo a Walter.');
      return;
    }
    // El contenido lo escribe la agencia y viene autenticado por el cifrado.
    el('titulo').innerHTML = doc.titulo + '<span>' + doc.tituloEs + '</span>';
    el('datos').innerHTML = doc.datos.map(function (d) {
      return '<p class="dato"><b>' + d[0] + ':</b> ' + d[2] + '<span class="es"><b>' + d[1] + ':</b> ' + d[3] + '</span></p>';
    }).join('');
    el('intro').innerHTML = par(doc.intro, doc.introEs);
    var n = 0;
    el('secciones').innerHTML = doc.secciones.map(function (s) {
      return '<section class="card"><h2>' + par(s.en, s.es) + '</h2><ol>' + s.items.map(function (it) {
        n += 1;
        return '<li><i>' + n + '</i>' + par(it[0], it[1]) + '</li>';
      }).join('') + '</ol></section>';
    }).join('');
    el('firmante').textContent = doc.firmante;
    el('documento').textContent = doc.documento;
    el('verPdf').href = URL.createObjectURL(new Blob([deB64(doc.pdf)], { type: 'application/pdf' }));
    el('contenido').hidden = false;
    medir();
  }

  // ---------- firma: se guardan los trazos, así girar el teléfono no la borra ----------
  function medir() {
    var r = pad.getBoundingClientRect();
    if (!r.width) return;
    var d = window.devicePixelRatio || 1;
    pad.width = Math.round(r.width * d);
    pad.height = Math.round(r.height * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    dibujar(ctx, trazos, 0, 0);
  }
  function dibujar(c, lista, dx, dy) {
    c.lineWidth = 2.4; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#0b2d5c';
    lista.forEach(function (t) {
      c.beginPath();
      c.moveTo(t[0].x - dx, t[0].y - dy);
      t.forEach(function (p) { c.lineTo(p.x - dx, p.y - dy); });
      c.stroke();
    });
  }
  function punto(e) { var r = pad.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  pad.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    try { pad.setPointerCapture(e.pointerId); } catch (x) {}
    actual = [punto(e)]; trazos.push(actual);
  });
  pad.addEventListener('pointermove', function (e) {
    if (!actual) return;
    e.preventDefault();
    actual.push(punto(e));
    dibujar(ctx, [actual.slice(-2)], 0, 0);
  });
  ['pointerup', 'pointercancel'].forEach(function (ev) { pad.addEventListener(ev, function () { actual = null; }); });
  window.addEventListener('resize', medir);
  el('limpiar').addEventListener('click', function () { trazos = []; medir(); });

  function caja() {
    var ps = [].concat.apply([], trazos);
    if (ps.length < 8) return null;
    var xs = ps.map(function (p) { return p.x; }), ys = ps.map(function (p) { return p.y; });
    var x = Math.min.apply(null, xs) - 4, y = Math.min.apply(null, ys) - 4;
    var w = Math.max.apply(null, xs) + 4 - x, h = Math.max.apply(null, ys) + 4 - y;
    return Math.max(w, h) < 30 ? null : { x: x, y: y, w: w, h: h };
  }
  function firmaPng(b) {
    var c = document.createElement('canvas');
    c.width = Math.ceil(b.w * 3); c.height = Math.ceil(b.h * 3);
    var k = c.getContext('2d');
    k.scale(3, 3);
    dibujar(k, trazos, b.x, b.y);
    return c.toDataURL('image/png');
  }

  async function pdfFirmado(b) {
    var pdf = await PDFLib.PDFDocument.load(deB64(doc.pdf));
    var pag = pdf.getPages()[doc.pos.pagina];
    var img = await pdf.embedPng(firmaPng(b));
    var esc = Math.min(210 / b.w, 46 / b.h);
    pag.drawImage(img, { x: doc.pos.firmaX + 6, y: doc.pos.firmaY, width: b.w * esc, height: b.h * esc });
    var f = await pdf.embedFont(PDFLib.StandardFonts.Helvetica);
    // Fecha y hora de El Salvador, sin importar dónde esté quien firma.
    var ahora = new Date();
    var o = { timeZone: 'America/El_Salvador', year: 'numeric', month: 'long', day: 'numeric' };
    var hora = ahora.toLocaleTimeString('en-GB', { timeZone: 'America/El_Salvador', hour: '2-digit', minute: '2-digit' });
    pag.drawText(ahora.toLocaleDateString('en-US', o) + ' / ' + ahora.toLocaleDateString('es-SV', o), { x: doc.pos.fechaX, y: doc.pos.fechaY, size: 11, font: f });
    pag.drawText('Signed online at guerrero-properties.com, ' + hora + ' (El Salvador time) / Firmado en línea', { x: doc.pos.firmaX, y: doc.pos.firmaY - 32, size: 8, font: f });
    return pdf.saveAsBase64();
  }

  el('firmar').addEventListener('click', async function () {
    var btn = el('firmar'), err = el('error');
    err.hidden = true;
    var b = caja();
    if (!b) {
      err.textContent = 'Please draw your signature first. / Primero dibujá tu firma.';
      err.hidden = false;
      return;
    }
    btn.disabled = true;
    btn.textContent = 'Sending… / Enviando…';
    try {
      if (!window.PDFLib) throw new Error('the page did not load completely, please reload it');
      var b64 = await pdfFirmado(b);
      var r = await fetch('/api/lead', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ carta: doc.carta, pdf_base64: b64 }),
      });
      var res = await r.json().catch(function () { return {}; });
      if (!r.ok) throw new Error(res.error || 'error ' + r.status);
      el('contenido').hidden = true;
      if (res.pdfPath) {
        aviso('Thank you, ' + doc.firmante + '. Your signed letter was received.', 'Gracias. Tu carta firmada fue recibida.');
      } else {
        // La carta quedó registrada pero el archivo no subió.
        aviso('Your letter is signed, but the file was not saved. Please download it and send it to Walter.',
          'La carta está firmada, pero el archivo no se guardó. Descargala y mandásela a Walter.');
      }
      var a = document.createElement('a');
      a.className = 'btn main';
      a.href = URL.createObjectURL(new Blob([deB64(b64)], { type: 'application/pdf' }));
      a.download = doc.archivo;
      a.textContent = 'Download your copy / Descargar tu copia';
      el('aviso').appendChild(a);
      window.scrollTo(0, 0);
    } catch (e) {
      console.error(e);
      err.textContent = 'Could not send the signature: ' + e.message + '. Please try again. / No se pudo enviar la firma. Intentá de nuevo.';
      err.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign letter / Firmar carta';
    }
  });

  cargar();
})();
