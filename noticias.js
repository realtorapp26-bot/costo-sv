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
    fila(nota).insertBefore(b, fila(nota).firstChild);
  }

  // Los dos botones van juntos en una fila, debajo de la fuente.
  function fila(nota) {
    var f = nota.querySelector('.no-bt');
    if (!f) {
      f = document.createElement('div');
      f.className = 'no-bt';
      f.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px';
      nota.appendChild(f);
    }
    return f;
  }

  // Compartir: cada noticia tiene su página (/noticia/<id>.html, la arma
  // build-noticias.mjs), así sale con su propia foto y su título.
  function compartir(nota) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'no-mg';
    b.innerHTML = '<i class="fas fa-share-nodes" aria-hidden="true"></i><span>Compartir</span>';
    b.onclick = function () {
      var url = 'https://guerrero-properties.com/noticia/' + nota.id + '.html';
      var titulo = nota.querySelector('h1, h3').textContent;
      if (navigator.share) { navigator.share({ title: titulo, url: url }).catch(function () { /* la persona cerró el menú */ }); return; }
      if (!navigator.clipboard) { window.prompt('', url); return; }
      navigator.clipboard.writeText(url).then(function () {
        var t = b.lastChild;
        t.textContent = 'Enlace copiado';
        setTimeout(function () { t.textContent = 'Compartir'; }, 2500);
      }, function () { window.prompt('', url); });
    };
    fila(nota).appendChild(b);
  }
  document.querySelectorAll('.no-i[id]').forEach(compartir);

  fetch('/api/lead?me_gusta=1')
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (t) { document.querySelectorAll('.no-i[id]').forEach(function (n) { poner(n, t[n.id] || 0); }); })
    .catch(function () { /* sin conteo no hay botón */ });
})();
