// ============================================================
//  Guerrero Properties — Buscador de propiedades
//  Lo usan index.html (barra de la portada) y propiedades.html (filtros).
//
//  Entiende lo que la persona escribe: operación, tipo, zona, precio y
//  habitaciones, sin importar tildes ni errores de una letra.
//    "casa en escalon menos de 400 mil"  ->  venta? casa, Escalón, max 400000
//  Las zonas se leen del título y la ubicación de cada propiedad, así que una
//  zona nueva aparece sola si su palabra está en ZONAS.
//  Pruebas: node prueba-buscador-web.mjs
// ============================================================
(function (raiz) {
  'use strict';

  var norm = function (s) {
    return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9ñ$.,+ ]+/g, ' ').replace(/\s+/g, ' ').trim();
  };

  // n = nombre visible · k = palabras que la identifican (normalizadas)
  var ZONAS = [
    { n: 'Golden Lake', k: ['golden lake'], b: ['goldenlake', 'golden leik', 'golden leyk', 'golden leic', 'golden lei', 'golden layk'] },
    { n: 'Costa del Sol', k: ['costa del sol', 'golden lake', 'la herradura', 'san marcelino', 'amatecampo', 'san luis la paz'] },
    { n: 'Colonia Escalón', k: ['escalon', 'torre jade', 'torre del mirador'] },
    { n: 'San Salvador', k: ['san salvador', 'escalon'] },
    { n: 'Santa Tecla', k: ['santa tecla'] },
    { n: 'Santa Elena', k: ['santa elena', 'madre selva'] },
    { n: 'Nuevo Cuscatlán', k: ['nuevo cuscatlan', 'huizucar'] },
    { n: 'Planes de Renderos', k: ['planes de renderos', 'los planes'] },
    { n: 'Mejicanos', k: ['mejicanos'] },
    { n: 'Nejapa', k: ['nejapa'] },
    { n: 'Surf City', k: ['surf city', 'el tunco', 'el zonte', 'atami', 'tamanique', 'taquillo', 'playa las flores', 'playa toluca'], b: ['surfcity', 'surf siti', 'surf sity', 'surf citi', 'sur city', 'surfsiti'] },
    { n: 'La Libertad', k: ['la libertad', 'surf city', 'santa tecla', 'zaragoza', 'nuevo cuscatlan'] },
    { n: 'Zaragoza', k: ['zaragoza'] },
    { n: 'San José Villanueva', k: ['san jose villanueva', 'torres floreli'] },
    { n: 'Lourdes, Colón', k: ['lourdes'] },
    { n: 'Ruta de las Flores', k: ['ruta de las flores', 'juayua', 'apaneca', 'ataco', 'nahuizalco'] },
    { n: 'Juayúa', k: ['juayua'] },
    { n: 'Apaneca', k: ['apaneca'] },
    { n: 'Concepción de Ataco', k: ['ataco'] },
    { n: 'Los Naranjos', k: ['los naranjos'] },
    { n: 'Sonsonate', k: ['sonsonate', 'acajutla'] },
    { n: 'Acajutla y Los Cóbanos', k: ['acajutla', 'salinitas', 'los cobanos', 'metalio'] },
    { n: 'Ahuachapán', k: ['ahuachapan', 'apaneca', 'ataco'], no: ['la palma'] },
    { n: 'Santa Ana', k: ['santa ana santa ana', 'arizona santa ana'] , b: ['santa ana'] },
    { n: 'San Miguel', k: ['san miguel san miguel', 'riverside park', 'agua fria san miguel'], b: ['san miguel'] },
    { n: 'La Unión', k: ['la union'] },
    { n: 'La Zunganera', k: ['zunganera'] },
    { n: 'La Paz', k: ['la paz', 'costa del sol', 'zunganera'] },
    { n: 'Chalatenango', k: ['chalatenango', 'la palma', 'san ignacio', 'miramundo'] },
    { n: 'La Palma', k: ['la palma', 'miramundo'] },
    { n: 'San Ignacio', k: ['san ignacio'] },
    { n: 'Suchitoto', k: ['suchitoto'] },
    // Agrupa las zonas más buscadas de la capital. Va al final para que la tarjeta muestre la zona propia.
    { n: 'Santa Elena, Escalón y San Benito', k: ['santa elena', 'madre selva', 'escalon', 'san benito', 'la mascota', 'maquilishuat', 'cumbres de cuscatlan', 'lomas de san francisco', 'lomas de altamira', 'colonia san francisco', 'loma linda', 'nuevo cuscatlan'] },
  ];

  var TIPOS = {
    casa:        { n: 'Casas', w: ['casa', 'casas', 'residencia', 'vivienda', 'house', 'houses', 'home', 'maison', 'maisons', 'villa', 'case', 'vila', 'vile'] },
    apartamento: { n: 'Apartamentos', w: ['apartamento', 'apartamentos', 'apto', 'aptos', 'departamento', 'condominio', 'condo', 'apartment', 'apartments', 'appartement', 'appartements', 'apartament', 'apartamente'] },
    terreno:     { n: 'Terrenos', w: ['terreno', 'terrenos', 'lote', 'lotes', 'parcela', 'land', 'lot', 'lots', 'terrain', 'terrains', 'teren', 'terenuri'] },
    casaplaya:   { n: 'Casas y ranchos de playa', w: ['rancho', 'ranchos'] },
    playa:       { n: 'Propiedades de playa', w: ['playa', 'mar', 'beach', 'plage', 'mer', 'plaja', 'mare'] },
    campo:       { n: 'Fincas y campo', w: ['finca', 'fincas', 'cabana', 'cabanas', 'quinta', 'quintas', 'campo', 'montana', 'farm', 'cabin', 'ferma', 'munte'] },
    comercial:   { n: 'Comerciales', w: ['local', 'locales', 'comercial', 'oficina', 'oficinas', 'edificio', 'negocio', 'bodega', 'hotel', 'commercial', 'office', 'birou', 'birouri', 'spatiu', 'depozit'] },
    // Lo más exclusivo del catálogo: en venta, desde ELITE_DESDE.
    elite:       { n: 'Colección Élite', w: ['elite', 'lujo', 'lujosa', 'lujoso', 'luxury', 'luxe', 'lux', 'premium', 'exclusiva', 'mansion'] },
  };
  var ELITE_DESDE = 950000;
  var OPS = {
    alquiler: ['alquiler', 'alquilar', 'alquilo', 'renta', 'rentar', 'rent', 'rental', 'louer', 'location', 'inchiriere', 'inchiriat', 'inchiriez', 'chirie'],
    venta: ['venta', 'vender', 'comprar', 'compra', 'compro', 'sale', 'buy', 'acheter', 'vente', 'vendre', 'vanzare', 'cumpar', 'cumparare'],
  };
  var VACIAS = ['en', 'de', 'del', 'la', 'el', 'los', 'las', 'con', 'para', 'por', 'un', 'una', 'y', 'a', 'que', 'busco', 'quiero', 'cerca', 'the', 'in', 'for', 'with', 'of', 'el salvador', 'colonia', 'col', 'zona', 'necesito', 'buscando', 'comprarme', 'bonita', 'bonito', 'barata', 'barato', 'baratas', 'baratos', 'economica', 'economico', 'propiedad', 'propiedades', 'algo', 'tienen', 'tenes', 'hay', 'dolares', 'usd', 'frente', 'al', 'dans', 'avec', 'pour', 'une', 'des', 'du', 'le', 'les', 'au', 'je', 'cherche', 'cu', 'si', 'pe', 'pentru', 'langa', 'caut', 'vreau'];

  var precioNum = function (p) {
    var m = String(p == null ? '' : p).replace(/,/g, '').match(/\d+(\.\d+)?/);
    return m ? Math.round(parseFloat(m[0])) : 0;
  };

  function distancia(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    var ant = [], i, j;
    for (j = 0; j <= b.length; j++) ant[j] = j;
    for (i = 1; i <= a.length; i++) {
      var fila = [i];
      for (j = 1; j <= b.length; j++) fila[j] = Math.min(ant[j] + 1, fila[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      ant = fila;
    }
    return ant[b.length];
  }

  // La casa de Golden Lake tiene su propia página (la preventa terminó en dic 2026).
  var CASA_GL = 'new-contemporary-home-for-sale-in-golden-lake-cost';
  function ajustar(p) {
    if (p.slug !== CASA_GL) return p;
    var c = {}; Object.keys(p).forEach(function (k) { c[k] = p[k]; });
    c.titulo = 'Casa nueva en Golden Lake, Costa del Sol';
    c.banos = '5 y 1 medio';
    return c;
  }
  function ficha(p) { return p.slug === CASA_GL ? '/golden-lake.html' : '/propiedad/' + encodeURIComponent(p.slug || p.id); }

  // Prepara una propiedad una sola vez: zonas, tipos, operación y precio.
  function indexar(p) {
    p = ajustar(p);
    aprender(p.titulo); aprender(p.ubicacion);
    var t = norm(p.titulo), u = norm(p.ubicacion), todo = (t + ' ' + u).replace(/[.,]/g, ' ').replace(/\s+/g, ' ');
    var det = norm(p.tipo_propiedad_detalle);
    var precio = precioNum(p.precio);
    var tipos = [];
    var esTerreno = /lote|terreno/.test(det);
    var esFinca = /\bfinca|cafetal/.test(t);
    var enAlquiler = norm(p.tipo_contrato) === 'alquiler';
    var esComercial = /edificio|negocio|oficina|bodega|^comercial$/.test(det) || /comercial|beach club|hotel|uso mixto|local /.test(t) || (enAlquiler && /oficina|clinica|bodega/.test(t));
    if (/apto|condominio|apartamento/.test(det) && !esComercial) tipos.push('apartamento');
    else if (esTerreno && !esFinca) tipos.push('terreno');
    else if (/casa|rancho|multifamiliar/.test(det) && !esFinca && !/^en renta propiedad comercial/.test(t)) tipos.push('casa');
    if (/playa|rancho|frente al mar|salinitas|cobanos|atami|brisas del mar|beach club/.test(todo)) tipos.push('playa');
    if (esFinca || /cabana|quinta con|casa de campo|centro de retiro/.test(todo)) tipos.push('campo');
    if (esComercial) tipos.push('comercial');
    // El título manda: hay fichas de alquiler cargadas como "venta".
    var op = /\balquil|\brenta\b/.test(t) ? 'alquiler' : (norm(p.tipo_contrato) === 'alquiler' ? 'alquiler' : 'venta');
    var zonas = ZONAS.filter(function (z) {
      if (z.no && z.no.some(function (k) { return todo.indexOf(k) >= 0; })) return false;
      return z.k.some(function (k) { return todo.indexOf(k) >= 0; });
    }).map(function (z) { return z.n; });
    if (tipos.indexOf('casa') >= 0 && tipos.indexOf('playa') >= 0) tipos.push('casaplaya');
    if (op === 'venta' && precio >= ELITE_DESDE) tipos.push('elite');
    return { p: p, texto: todo, precio: precio, tipos: tipos, op: op, zonas: zonas, hab: parseInt(p.habitaciones, 10) || 0 };
  }

  // ---------- qué se muestra primero ----------
  // Lo que Walter ve que se vende (30-dic-2026): playa; en la ciudad, lo caro o
  // lo muy barato, no lo de precio medio; y lejos de San Salvador solo si pasa
  // del millón. Ordena la lista, no esconde nada.
  // Minutos aproximados en carro desde San Salvador; gana el primero que calza.
  var MINUTOS = [
    [190, /la union|maculis|conchagua/], [150, /san miguel(?! de)/], [130, /barra de santiago/], [120, /chalatenango|la palma|san ignacio|miramundo|las pilas/],
    [110, /ahuachapan|apaneca|ataco/], [100, /juayua|nahuizalco|los naranjos|salcoatitan/], [95, /acajutla|cobanos|metalio|salinitas/], [80, /sonsonate|armenia/],
    [75, /costa del sol|golden lake|la herradura|san marcelino|jaltepeque|santa ana|suchitoto|zacatecoluca|santiago nonualco/],
    [60, /tamanique|el zonte|el tunco|sunzal|atami|palmarcito|toluca|taquillo|mizata/], [55, /san luis talpa|amatecampo|zunganera|pimental|las hojas|san juan talpa/],
    [45, /san diego|san blas|conchalio|las flores|la libertad la libertad|puerto de la libertad/], [40, /zaragoza|villanueva|lourdes|colon|tepecoyo|huizucar/],
  ];
  function minutos(x) { for (var i = 0; i < MINUTOS.length; i++) if (MINUTOS[i][1].test(x.texto)) return MINUTOS[i][0]; return 25; }
  // San Miguel y La Unión quedan lejos, pero Walter los ve como polo de desarrollo.
  var ORIENTE = /san miguel(?! de)|la union|conchagua/;
  function interes(x) {
    var es = function (t) { return x.tipos.indexOf(t) >= 0; }, n = 0, min = minutos(x);
    if (x.p.captacion_propia) n += 100;
    if (es('playa')) n += es('terreno') ? 30 : 50;
    else if (x.op === 'alquiler') n += es('comercial') && x.precio >= 2000 ? 25 : 10;
    else if (es('elite')) n += 35;
    else if (es('campo')) n += 15;
    else if (es('casa') || es('apartamento')) n += x.precio >= 450000 ? 30 : (x.precio <= 150000 ? 25 : 5);
    else n += 10;
    if (min <= 60) n += 15; else if (min <= 80) n += 8; else if (min > 95 && x.precio < 1000000 && !ORIENTE.test(x.texto)) n -= 25;
    return n;
  }
  function ordenar(lista) {
    return lista.map(function (x, i) { return { x: x, i: i, n: interes(x) }; }).sort(function (a, b) { return b.n - a.n || a.i - b.i; }).map(function (o) { return o.x; });
  }

  var VOCAB = [];
  Object.keys(TIPOS).forEach(function (k) { VOCAB = VOCAB.concat(TIPOS[k].w); });
  Object.keys(OPS).forEach(function (k) { VOCAB = VOCAB.concat(OPS[k]); });
  ZONAS.forEach(function (z) { z.k.concat(z.b || []).forEach(function (k) { VOCAB = VOCAB.concat(k.split(' ')); }); });
  VOCAB = VOCAB.filter(function (w, i, a) { return w.length >= 5 && a.indexOf(w) === i; });

  // Además de las zonas y los tipos, el buscador aprende las palabras de los
  // títulos y ubicaciones publicados: "sunganera" encuentra La Zunganera aunque
  // nadie la haya puesto en una lista. VISTAS guarda cómo se escriben bien.
  var VISTAS = {};
  function aprender(texto) {
    String(texto || '').split(/[^A-Za-zÀ-ÿ]+/).forEach(function (o) {
      var w = norm(o); if (w.length < 4) return;
      // Se prefiere la forma con tilde ("Juayúa" antes que "Juayua").
      if (!VISTAS[w] || (/[áéíóúñ]/i.test(o) && !/[áéíóúñ]/i.test(VISTAS[w]))) VISTAS[w] = o;
    });
  }
  // Cómo suena: así "sunganera", "sivar/zivar", "yano/llano" o "balle/valle" son iguales.
  function suena(w) {
    return w.replace(/ch/g, '#').replace(/h/g, '').replace(/qu(?=[ei])/g, 'k').replace(/c(?=[ei])/g, 's').replace(/[cq]/g, 'k')
      .replace(/z|x/g, 's').replace(/v|w/g, 'b').replace(/ll/g, 'y').replace(/g(?=[ei])/g, 'j').replace(/gu(?=[ei])/g, 'g').replace(/(.)\1+/g, '$1');
  }
  function corregir(w) {
    if (w === 'zol') return 'sol';
    if (w.length < 4 || VISTAS[w] || VOCAB.indexOf(w) >= 0 || VACIAS.indexOf(w) >= 0 || /\d/.test(w)) return w;
    var todas = VOCAB.concat(VACIAS.filter(function (v) { return v.length >= 5; }), Object.keys(VISTAS).filter(function (v) { return VOCAB.indexOf(v) < 0; }));
    if (todas.some(function (v) { return v.indexOf(w) === 0; })) return w; // todavía está escribiendo
    var s = suena(w), i;
    for (i = 0; i < todas.length; i++) if (suena(todas[i]) === s) return todas[i];
    if (s.length >= 5) for (i = 0; i < todas.length; i++) if (suena(todas[i]).indexOf(s) === 0) return todas[i];
    if (w.length < 5) return w;
    var mejor = w, d = w.length >= 8 ? 3 : 2;
    todas.forEach(function (v) { if (v.length < 4) return; var x = distancia(s, suena(v)); if (x < d) { d = x; mejor = v; } });
    return mejor;
  }
  // "¿Quisiste decir…?": la búsqueda bien escrita, o '' si no hacía falta corregir.
  function correccion(q) {
    var cambio = false;
    var r = String(q || '').trim().split(/\s+/).map(function (o) {
      var w = norm(o), c = corregir(w);
      if (!w || c === w) return o;
      cambio = true;
      return VISTAS[c] || c;
    }).join(' ');
    return cambio ? r : '';
  }

  // Texto libre -> filtros
  function entender(q) {
    var f = { op: '', tipo: '', zona: '', min: 0, max: 0, hab: 0, resto: [] };
    var s = ' ' + norm(q) + ' ';
    s = s.replace(/(\d+)\s*\+?\s*(habitacion(es)?|hab|habs|cuartos?|dormitorios?|recamaras?|bedrooms?|beds?|chambres?|camere|dormitoare)\b/g, function (_, n) { f.hab = +n; return ' '; });
    s = s.replace(/(menos de|hasta|maximo|max|bajo|under|moins de|jusqu.a|pana la|sub|peste|desde|mas de|minimo|over)?\s*\$?\s*(\d[\d.,]*)\s*(mille|mil|mii|k|milioane|milion|millions?|millon(?:es)?|m)?(?=\s)/g, function (todo, pre, num, suf) {
      var limpio = num.replace(/[.,]+$/, '');
      var n = suf ? parseFloat(limpio.replace(',', '.')) : parseFloat(limpio.replace(/[.,](?=\d{3}\b)/g, ''));
      if (suf) n *= (suf === 'mil' || suf === 'mille' || suf === 'mii' || suf === 'k') ? 1000 : 1000000;
      if (!n || (!suf && n < 300)) return todo;
      if (/desde|mas de|minimo|over|peste/.test(pre || '')) f.min = n; else f.max = n;
      return ' ';
    });
    var pal = s.replace(/[.,$+]/g, ' ').split(/\s+/).filter(Boolean).map(corregir);
    s = ' ' + pal.join(' ') + ' ';
    var tiposVistos = '';
    // Zona: gana la clave más larga
    var mejor = null, clave = '';
    ZONAS.forEach(function (z) {
      [norm(z.n).replace(/,/g, '')].concat(z.b || [], z.k).forEach(function (k) {
        if (s.indexOf(' ' + k + ' ') >= 0 && (k.length > clave.length || (k === clave && norm(z.n) === k))) { mejor = z; clave = k; }
      });
    });
    if (mejor) { f.zona = mejor.n; s = s.replace(' ' + clave + ' ', ' '); }
    s.split(' ').filter(Boolean).forEach(function (w) {
      var op = Object.keys(OPS).filter(function (k) { return OPS[k].indexOf(w) >= 0; })[0];
      if (op) { f.op = op; return; }
      var t = Object.keys(TIPOS).filter(function (k) { return TIPOS[k].w.indexOf(w) >= 0; })[0];
      if (t) {
        // "casa de lujo": es una casa, desde el precio de la Colección Élite
        if (f.tipo && f.tipo !== t && (t === 'elite' || f.tipo === 'elite')) { if (f.tipo === 'elite') f.tipo = t; if (!f.max || f.max > ELITE_DESDE) f.min = Math.max(f.min, ELITE_DESDE); if (t !== 'elite') tiposVistos += ' ' + t; return; }
        tiposVistos += ' ' + t; if (!f.tipo) f.tipo = t; else if (f.tipo !== t) f.resto.push(w); return; }
      if (VACIAS.indexOf(w) < 0) f.resto.push(w);
    });
    // "casa de playa", "rancho de playa", "beach house"
    if (/^(casa|casaplaya|playa)$/.test(f.tipo) && /casa|casaplaya/.test(tiposVistos) && /playa/.test(tiposVistos)) {
      f.tipo = 'casaplaya'; f.resto = f.resto.filter(function (w) { return TIPOS.casa.w.indexOf(w) < 0 && TIPOS.casaplaya.w.indexOf(w) < 0; });
      f.resto = f.resto.filter(function (w) { return TIPOS.playa.w.indexOf(w) < 0; });
    }
    return f;
  }

  function cumple(x, f) {
    if (f.op && x.op !== f.op) return false;
    // "hasta $150,000" sin decir más es una compra: un alquiler de $850 no va ahí.
    if (!f.op && x.op === 'alquiler' && (f.max >= 20000 || f.min >= 20000)) return false;
    if (f.tipo && x.tipos.indexOf(f.tipo) < 0) return false;
    if (f.zona && x.zonas.indexOf(f.zona) < 0) return false;
    if (f.max && (!x.precio || x.precio > f.max)) return false;
    if (f.min && x.precio < f.min) return false;
    if (f.hab && x.hab < f.hab) return false;
    return (f.resto || []).every(function (w) { return x.texto.indexOf(w) >= 0; });
  }
  function filtrar(indice, f) { return indice.filter(function (x) { return cumple(x, f); }); }

  var dinero = function (n) { return '$' + Number(n).toLocaleString('en-US'); };

  // Filtros -> frase: "Casas en venta en Costa del Sol hasta $300,000"
  function titulo(f) {
    var t = f.tipo ? TIPOS[f.tipo].n : 'Propiedades';
    if (f.op) t += f.op === 'alquiler' ? ' en alquiler' : ' en venta';
    if (f.zona) t += ' en ' + f.zona;
    if (f.hab) t += ', ' + f.hab + ' o más habitaciones';
    if (f.min) t += ' desde ' + dinero(f.min);
    if (f.max) t += ' hasta ' + dinero(f.max);
    if (f.resto && f.resto.length) t += ' con “' + f.resto.join(' ') + '”';
    return t;
  }
  function url(f) {
    var q = [];
    ['op', 'tipo', 'zona', 'min', 'max', 'hab'].forEach(function (k) { if (f[k]) q.push(k + '=' + encodeURIComponent(f[k])); });
    if (f.resto && f.resto.length) q.push('q=' + encodeURIComponent(f.resto.join(' ')));
    return 'propiedades.html' + (q.length ? '?' + q.join('&') : '');
  }
  function deUrl(search) {
    var u = new URLSearchParams(search), f = { op: '', tipo: '', zona: '', min: 0, max: 0, hab: 0, resto: [] };
    if (u.get('q')) f = entender(u.get('q'));
    if (OPS[u.get('op')]) f.op = u.get('op');
    if (TIPOS[u.get('tipo')]) f.tipo = u.get('tipo');
    if (ZONAS.some(function (z) { return z.n === u.get('zona'); })) f.zona = u.get('zona');
    ['min', 'max', 'hab'].forEach(function (k) { var n = parseInt(u.get(k), 10); if (n > 0) f[k] = n; });
    return f;
  }

  function contarZonas(lista) {
    var c = {};
    lista.forEach(function (x) { x.zonas.forEach(function (z) { c[z] = (c[z] || 0) + 1; }); });
    return Object.keys(c).map(function (z) { return { zona: z, n: c[z] }; }).sort(function (a, b) { return b.n - a.n; });
  }

  // Lo que se ofrece mientras escribe. base = filtros ya elegidos (op, tipo, max)
  function sugerir(indice, texto, base) {
    base = base || {};
    var junta = function (a) { var r = {}; ['op', 'tipo', 'zona', 'min', 'max', 'hab', 'resto'].forEach(function (k) { r[k] = a[k] || base[k] || (k === 'resto' ? [] : ''); }); return r; };
    var busquedas = [], vistos = {};
    var agrega = function (f) {
      f = junta(f); var n = filtrar(indice, f).length, t = titulo(f);
      if (n && !vistos[t]) { vistos[t] = 1; busquedas.push({ f: f, titulo: t, n: n }); }
    };
    var q = norm(texto);
    if (!q) {
      contarZonas(filtrar(indice, junta({}))).slice(0, 5).forEach(function (z) { agrega({ zona: z.zona }); });
      return { f: junta({}), busquedas: busquedas, propiedades: [], total: indice.length };
    }
    var f = entender(q), full = junta(f);
    var ult = corregir(q.split(' ').pop());
    // La última palabra puede estar a medias: se prueba como inicio de zona o tipo
    var sinUlt = f.resto.indexOf(ult) >= 0 ? f.resto.filter(function (w) { return w !== ult; }) : null;
    if (!sinUlt) agrega(f);
    var porZona = false;
    if (!f.zona) {
      var cola = q.split(' ').slice(-3), zs = [];
      for (var i = 0; i < cola.length; i++) {
        var frag = cola.slice(i).join(' '); if (frag.length < 2 || VACIAS.indexOf(frag) >= 0) continue;
        if (Object.keys(TIPOS).some(function (k) { return TIPOS[k].w.indexOf(corregir(frag)) >= 0; }) || Object.keys(OPS).some(function (k) { return OPS[k].indexOf(frag) >= 0; })) continue;
        ZONAS.forEach(function (z) {
          var claves = [norm(z.n)].concat(z.b || [], z.k);
          if (claves.some(function (k) { return k.indexOf(frag) === 0 || k.indexOf(' ' + frag) >= 0; }) && zs.indexOf(z.n) < 0) zs.push(z.n);
        });
        if (zs.length) break;
      }
      porZona = zs.length > 0;
      var usados = cola.slice(i);
      var resto = f.resto.filter(function (w) { return usados.map(corregir).indexOf(w) < 0; });
      var nombre = function (z) { return norm(z).indexOf(usados.join(' ')) === 0 ? 0 : 1; };
      zs.map(function (z) { return { z: z, n: filtrar(indice, junta({ op: f.op, tipo: f.tipo, zona: z, max: f.max, min: f.min, hab: f.hab, resto: resto })).length }; })
        .sort(function (a, b) { return nombre(a.z) - nombre(b.z) || b.n - a.n; }).slice(0, 5)
        .forEach(function (x) { agrega({ op: f.op, tipo: f.tipo, zona: x.z, max: f.max, min: f.min, hab: f.hab, resto: resto }); });
    }
    if (!f.tipo && sinUlt && ult.length >= 2) Object.keys(TIPOS).forEach(function (k) {
      if (TIPOS[k].w.some(function (w) { return w.indexOf(ult) === 0; })) agrega({ op: f.op, tipo: k, zona: f.zona, max: f.max, min: f.min, hab: f.hab, resto: sinUlt });
    });
    // Con una zona clara, se abre por tipo: "Terrenos en Costa del Sol"
    var zonaFoco = f.zona || (busquedas[0] && busquedas[0].f.zona);
    if (!f.tipo && !base.tipo && zonaFoco) Object.keys(TIPOS).map(function (k) {
      return { k: k, n: filtrar(indice, junta({ op: f.op, tipo: k, zona: zonaFoco, max: f.max, min: f.min, hab: f.hab })).length };
    }).sort(function (a, b) { return b.n - a.n; }).slice(0, 3).forEach(function (x) { agrega({ op: f.op, tipo: x.k, zona: zonaFoco, max: f.max, min: f.min, hab: f.hab }); });
    if (f.tipo && !f.zona && !porZona) contarZonas(filtrar(indice, junta(f))).slice(0, 4).forEach(function (z) { agrega({ op: f.op, tipo: f.tipo, zona: z.zona, max: f.max, min: f.min, hab: f.hab, resto: f.resto }); });

    var props = ordenar(filtrar(indice, full));
    if (!props.length && busquedas[0]) props = filtrar(indice, busquedas[0].f);
    // Nada con esas palabras: se ofrece lo mismo sin la palabra que nadie usa.
    if (!busquedas.length && f.resto.length && (f.tipo || f.zona)) { agrega({ op: f.op, tipo: f.tipo, zona: f.zona, max: f.max, min: f.min, hab: f.hab }); if (busquedas[0]) props = filtrar(indice, busquedas[0].f); }
    return { correccion: correccion(texto), f: full, busquedas: busquedas.slice(0, 6), propiedades: props.slice(0, 4).map(function (x) { return x.p; }), total: filtrar(indice, full).length };
  }

  // ---------- caja con sugerencias (combobox) ----------
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  function montar(op) {
    var input = op.input, lista = op.lista, activo = -1, ult = null;
    input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-controls', lista.id); input.setAttribute('autocomplete', 'off');
    lista.setAttribute('role', 'listbox');
    var cerrar = function () { lista.hidden = true; document.body.classList.remove('bq-abierta'); activo = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
    function pintar() {
      var indice = op.indice(); if (!indice) return;
      ult = sugerir(indice, input.value, op.base ? op.base() : {});
      var h = '', i = 0, vacio = !input.value.trim();
      if (ult.correccion) h += '<div class="bq-grupo">Quisiste decir: <strong translate="no">' + esc(ult.correccion) + '</strong></div>';
      if (ult.busquedas.length) h += '<div class="bq-grupo">' + (vacio ? 'Zonas con más propiedades' : 'Búsquedas sugeridas') + '</div>' + ult.busquedas.map(function (b) {
        return '<a role="option" class="bq-op" id="' + lista.id + '-' + (i++) + '" href="' + esc(url(b.f)) + '"><i class="fas ' + (b.f.zona ? 'fa-location-dot' : 'fa-magnifying-glass') + '" aria-hidden="true"></i><span>' + esc(b.titulo) + '</span><em>' + b.n + '</em></a>';
      }).join('');
      if (ult.propiedades.length) h += '<div class="bq-grupo">Propiedades</div>' + ult.propiedades.map(function (p) {
        var foto = (p.fotos || [])[0];
        return '<a role="option" class="bq-op bq-prop" id="' + lista.id + '-' + (i++) + '" href="' + esc(ficha(p)) + '">'
          + (foto ? '<img src="' + esc(raiz.imgOpt ? raiz.imgOpt(foto, 200, 70) : foto) + '" alt="" loading="lazy">' : '')
          + '<span>' + esc(p.titulo) + '<small>' + esc(p.ubicacion) + '</small></span><b>' + esc(raiz.precioFmt ? raiz.precioFmt(p.precio, indexar(p).op) : p.precio) + '</b></a>';
      }).join('');
      if (!ult.busquedas.length && !ult.propiedades.length) h += '<div class="bq-nada">No tenemos eso publicado hoy. <a href="' + esc(op.whatsapp('Hola Walter, busco: ' + input.value.trim() + '. ¿Me avisás si tenés algo así?')) + '" target="_blank" rel="noopener">Pedíselo a Walter por WhatsApp</a></div>';
      lista.innerHTML = h; lista.hidden = false; document.body.classList.add('bq-abierta'); activo = -1; input.setAttribute('aria-expanded', 'true');
    }
    function mover(d) {
      var ops = lista.querySelectorAll('.bq-op'); if (!ops.length) return;
      if (activo >= 0) ops[activo].setAttribute('aria-selected', 'false');
      activo = (activo + d + ops.length) % ops.length;
      ops[activo].setAttribute('aria-selected', 'true'); ops[activo].scrollIntoView({ block: 'nearest' });
      input.setAttribute('aria-activedescendant', ops[activo].id);
    }
    input.addEventListener('input', pintar);
    input.addEventListener('focus', pintar);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (lista.hidden) pintar(); else mover(e.key === 'ArrowDown' ? 1 : -1); }
      else if (e.key === 'Escape') cerrar();
      else if (e.key === 'Enter') { e.preventDefault(); if (activo >= 0) lista.querySelectorAll('.bq-op')[activo].click(); else { cerrar(); op.buscar(); } }
    });
    document.addEventListener('click', function (e) { if (!lista.contains(e.target) && e.target !== input) cerrar(); });
    return { cerrar: cerrar, pintar: pintar };
  }

  raiz.BuscadorGP = { norm: norm, ficha: ficha, esc: esc, dinero: dinero, indexar: indexar, entender: entender, correccion: correccion, filtrar: filtrar, ordenar: ordenar, interes: interes, minutos: minutos, sugerir: sugerir, titulo: titulo, url: url, deUrl: deUrl, contarZonas: contarZonas, montar: montar, TIPOS: TIPOS, ZONAS: ZONAS };
})(typeof window !== 'undefined' ? window : globalThis);
