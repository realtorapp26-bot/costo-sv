// Corazón de cada noticia. El conteo vive en Supabase (lib/meGusta.js); el
// navegador solo recuerda cuáles tocó esta persona. Si el conteo no responde,
// el botón no aparece.
(function () {
  var CLAVE = 'gp_noticias_me_gusta';
  var mios = {};
  try { mios = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { mios = {}; }

  function poner(nota, total) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'no-mg';
    b.innerHTML = '<i aria-hidden="true"></i><span>Me gusta</span><span translate="no"></span>';
    function pintar() {
      var si = !!mios[nota.id];
      b.setAttribute('aria-pressed', String(si));
      b.firstChild.className = (si ? 'fas' : 'far') + ' fa-heart';
      b.lastChild.textContent = total > 0 ? total : '';
    }
    b.onclick = function () {
      var quitar = !!mios[nota.id];
      var antes = total;
      function marcar(si) {
        if (si) mios[nota.id] = 1; else delete mios[nota.id];
        try { localStorage.setItem(CLAVE, JSON.stringify(mios)); } catch (e) { /* sin almacenamiento */ }
      }
      b.disabled = true;
      marcar(!quitar);
      total = Math.max(0, total + (quitar ? -1 : 1));
      pintar();
      fetch('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ me_gusta: nota.id, quitar: quitar }) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) { total = d.total; })
        .catch(function () { marcar(quitar); total = antes; })
        .then(function () { b.disabled = false; pintar(); });
    };
    pintar();
    nota.appendChild(b);
  }

  fetch('/api/lead?me_gusta=1')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (t) { document.querySelectorAll('.no-i[id]').forEach(function (n) { poner(n, t[n.id] || 0); }); })
    .catch(function () { /* sin conteo no hay botón */ });
})();
