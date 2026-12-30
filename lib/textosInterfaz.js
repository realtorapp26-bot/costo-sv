// Textos que NO están en el HTML porque los arma JavaScript en el navegador
// (tarjetas, filtros, avisos de WhatsApp). Se traducen una vez y sirven para
// todas las páginas. "#" es un número. Para ver si falta alguno: elegir FR en
// la web y correr gpSinTraducir() en la consola.
const TIPOS = ['Propiedades', 'Casas', 'Apartamentos', 'Terrenos', 'Casas de playa', 'Casas y ranchos de playa', 'Propiedades de playa', 'Fincas y campo', 'Comerciales',
  'Propiedades comerciales', 'Fincas y propiedades de campo'];
export const TEXTOS_INTERFAZ = [
  ...TIPOS, ...TIPOS.flatMap((t) => [`${t} en venta`, `${t} en alquiler`]),
  // Tarjetas
  'Casa', 'Casa de playa', 'Apartamento', 'Terreno', 'Lote', 'Local comercial', 'Edificio', 'Bodega', 'Oficina', 'Negocio', 'Multifamiliar', 'Propiedad',
  'Finca', 'Lote/Terreno', 'Casa/Villa', 'Apartamento/Condominio', 'Zona Rural', 'venta', 'alquiler', 'Venta', 'Alquiler', 'En venta', 'En alquiler',
  '# Hab', '# hab', '# Baños', '# baños', '# baño', '# habitaciones', '# habitación', 'Precio', 'Precio a consultar', 'A consultar', '$# /mes', '# y # medio Baños',
  'Trato directo', 'Walter representa directamente al propietario', 'Video', 'Ver ficha completa', 'Preguntar por WhatsApp', 'Foto anterior', 'Foto siguiente',
  // Filtros y paginado
  'Tipo', 'Zona', 'Hasta $#', '# propiedades', '# propiedad', 'Página anterior', 'Página siguiente', 'Página #', 'Quitar filtros', 'Todos', 'Sin límite',
  'Pedíselo a Walter por WhatsApp', 'o quitá algún filtro.', 'No pudimos cargar las propiedades en este momento. Recargá la página o escribinos por WhatsApp.',
  // WhatsApp y formularios
  'Cerrar', 'Se abrió WhatsApp con tu mensaje listo —', 'tocá Enviar', 'para mandarlo.', '¿No se abrió? Escribinos al', 'O dejame tu número y te escribo yo:', 'Enviar',
  'Dejanos tu número antes de abrir WhatsApp', '¿A qué número te escribo?',
  'Muchos chats se abren y nunca llegan a enviarse. Con tu número te escribo yo y no perdemos la consulta.', 'Continuar a WhatsApp', 'O escribinos al',
  'Escribí un número completo, con código de país si estás fuera de El Salvador.', '¡Gracias! Walter te escribe a ese número.', 'Enviando...',
  '¡Listo! Recibimos tus datos y Walter se pone en contacto con vos. Si querés hablar ahora mismo,', 'escribinos por WhatsApp', 'No pudimos enviar tu información.',
  'Escribinos por WhatsApp', 'y no perdés tu consulta.',
];
