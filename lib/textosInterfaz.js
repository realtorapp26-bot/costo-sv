// Textos que NO están en el HTML porque los arma JavaScript en el navegador
// (tarjetas, filtros, avisos de WhatsApp). Se traducen una vez y sirven para
// todas las páginas. "#" es un número. Para ver si falta alguno: elegir FR en
// la web y correr gpSinTraducir() en la consola.
const TIPOS = ['Propiedades', 'Casas', 'Apartamentos', 'Terrenos', 'Casas de playa', 'Casas y ranchos de playa', 'Propiedades de playa', 'Fincas y campo', 'Comerciales',
  'Propiedades comerciales', 'Fincas y propiedades de campo', 'Colección Élite'];
export const TEXTOS_INTERFAZ = [
  ...TIPOS, ...TIPOS.flatMap((t) => [`${t} en venta`, `${t} en alquiler`]),
  // Tarjetas
  'Casa', 'Casa de playa', 'Apartamento', 'Terreno', 'Lote', 'Local comercial', 'Edificio', 'Bodega', 'Oficina', 'Negocio', 'Multifamiliar', 'Propiedad',
  'Finca', 'Lote/Terreno', 'Casa/Villa', 'Apartamento/Condominio', 'Zona Rural', 'venta', 'alquiler', 'Venta', 'Alquiler', 'En venta', 'En alquiler',
  '# Hab', '# hab', '# Baños', '# baños', '# baño', '# habitaciones', '# habitación', 'Precio', 'Precio a consultar', 'A consultar', '$# /mes', '# y # medio Baños',
  'Trato directo', 'Walter representa directamente al propietario', 'Video', 'Ver ficha completa', 'Preguntar por WhatsApp', 'Foto anterior', 'Foto siguiente',
  // Filtros y paginado
  'Quisiste decir:', 'Búsquedas sugeridas', 'Zonas con más propiedades', 'No tenemos eso publicado hoy.',
  'Tipo', 'Zona', 'Hasta $#', '# propiedades', '# propiedad', 'Página anterior', 'Página siguiente', 'Página #', 'Quitar filtros', 'Todos', 'Sin límite',
  'Pedíselo a Walter por WhatsApp', 'o quitá algún filtro.', 'No pudimos cargar las propiedades en este momento. Recargá la página o escribinos por WhatsApp.',
  'Me gusta', 'Compartir', 'Enlace copiado', 'Todas las noticias', 'Esta noticia ya venció. Queda aquí solo como referencia.',
  // Comprar, Vender, Invertir y Sobre mí (servicios.js)
  'Usar este precio en la calculadora', 'Tengo # propiedad publicada con esos filtros.', 'Tengo # propiedades publicadas con esos filtros.',
  'Hoy no tengo nada publicado con esos filtros. Escribime y te busco en todo el inventario de RE/MAX.',
  // WhatsApp y formularios
  'Cerrar', 'Se abrió WhatsApp con tu mensaje listo —', 'tocá Enviar', 'para mandarlo.', '¿No se abrió? Escribinos al', 'O dejame tu número y te escribo yo:', 'Enviar',
  'Dejanos tu número antes de abrir WhatsApp', '¿A qué número te escribo?',
  'Muchos chats se abren y nunca llegan a enviarse. Con tu número te escribo yo y no perdemos la consulta.', 'Continuar a WhatsApp', 'O escribinos al',
  'Escribí un número completo, con código de país si estás fuera de El Salvador.', '¡Gracias! Walter te escribe a ese número.', 'Enviando...',
  '¡Listo! Recibimos tus datos y Walter se pone en contacto con vos. Si querés hablar ahora mismo,', 'escribinos por WhatsApp', 'No pudimos enviar tu información.',
  'Escribinos por WhatsApp', 'y no perdés tu consulta.',
  // Dossier y plano de Golden Lake
  'Dossier de la propiedad', 'Te enviamos la ficha completa en PDF', 'Nombre', 'Correo', 'WhatsApp', 'Teléfono', 'Descargar dossier PDF', 'Generando…', 'Descargando…',
  'Usamos tus datos solo para dar seguimiento a esta propiedad.', 'Escribí tu nombre.', 'Escribí un correo válido.', 'Escribí un número de WhatsApp válido.',
  'Escribí un número de teléfono válido.', 'Listo — revisá tu carpeta de descargas 📄', 'No se pudo generar el PDF. Probá de nuevo o escribinos por WhatsApp.',
  'No se pudo descargar el PDF. Probá de nuevo o escribinos por WhatsApp.', 'Descargar el dossier', 'Descargá el dossier de Golden Lake', 'Información de venta',
  'La casa, la comunidad, el precio y los pasos para comprar, en un PDF de 5 páginas.', 'Usamos tus datos solo para dar seguimiento sobre Golden Lake.',
  'Consulta si este lote está disponible o si hay una casa en venta en este polígono.',
  'En este momento no tengo propiedades publicadas en este polígono. Escribime y te aviso cuando haya una disponible.',
  'Estado', 'Frente a', 'Lotes', 'Medidas', 'Polígono #', 'Lote #', 'Ver las # fotos', 'Nivel #', 'Leer la descripción del nivel #', 'Vendida', 'Diciembre de #',
];

// Traducciones escritas a mano: mandan sobre las de la IA. Sirven para que el
// menú diga lo mismo en todas las páginas y para corregir una frase puntual.
export const FIJAS = {
  fr: {
    Noticias: 'Actualités',
    'Colección Élite': 'Collection Élite', 'Colección Élite en venta': 'Collection Élite à vendre', 'Colección Élite en alquiler': 'Collection Élite à louer',
    Inicio: 'Accueil', Propiedades: 'Propriétés', Comprar: 'Acheter', Vender: 'Vendre', Invertir: 'Investir', 'Costo de Vida': 'Coût de la vie',
    'Sobre mí': 'À propos', Contactar: 'Contact', 'Trato directo': 'En direct', '# Hab': '# ch.', '# hab': '# ch.', '# Baños': '# sdb', '# baños': '# sdb', '# baño': '# sdb',
    'Que este año les traiga salud, trabajo y un hogar lleno de alegría. Un abrazo, Walter Guerrero.':
      'Que cette année vous apporte santé, réussite et un foyer plein de joie. Bien à vous, Walter Guerrero.',
  },
  ro: {
    Noticias: 'Știri',
    Inicio: 'Acasă', Propiedades: 'Proprietăți', Comprar: 'Cumpărați', Vender: 'Vindeți', Invertir: 'Investiți', 'Costo de Vida': 'Costul vieții',
    'Sobre mí': 'Despre mine', Contactar: 'Contact', 'Trato directo': 'Direct', '# Hab': '# dorm.', '# hab': '# dorm.', '# Baños': '# băi', '# baños': '# băi', '# baño': '# baie',
    // "20 de proprietăți" pero "5 proprietăți": así sirve para cualquier número.
    '# propiedades': 'Proprietăți: #', '# propiedad': '# proprietate',
    Comerciales: 'Comerciale', 'Casas de playa': 'Case la mare', 'casa de playa': 'casă la mare', 'Casa de playa': 'Casă la mare', Todos: 'Toate', Precio: 'Preț', Zona: 'Zonă', Tipo: 'Tip', venta: 'de vânzare', alquiler: 'de închiriat',
    'Colección Élite': 'Colecția Elite', 'Colección Élite en venta': 'Colecția Elite de vânzare', 'Colección Élite en alquiler': 'Colecția Elite de închiriat',
    'Que este año les traiga salud, trabajo y un hogar lleno de alegría. Un abrazo, Walter Guerrero.':
      'Fie ca acest an să vă aducă sănătate, spor la muncă și un cămin plin de bucurie. Cu drag, Walter Guerrero.',
  },
  en: {
    Noticias: 'News',
    'Colección Élite': 'Elite Collection', 'Colección Élite en venta': 'Elite Collection for sale', 'Colección Élite en alquiler': 'Elite Collection for rent',
    Inicio: 'Home', Propiedades: 'Properties', Comprar: 'Buy', Vender: 'Sell', Invertir: 'Invest', 'Costo de Vida': 'Cost of Living',
    'Sobre mí': 'About', Contactar: 'Contact', 'Trato directo': 'Direct listing', '# Hab': '# beds', '# hab': '# beds', '# Baños': '# baths', '# baños': '# baths', '# baño': '# bath',
    'Que este año les traiga salud, trabajo y un hogar lleno de alegría. Un abrazo, Walter Guerrero.':
      'May this year bring you health, good work and a home full of joy. Warm regards, Walter Guerrero.',
  },
};
