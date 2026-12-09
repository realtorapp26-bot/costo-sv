-- Fichas completas de las 7 propiedades de la campaña de diciembre 2026
-- (pedido por Walter, 2026-12-08, preparado por Claude/Cowork).
--
-- Problema: las fichas que reciben tráfico de Meta y del catálogo de WhatsApp
-- tenían descripciones de 30 a 130 palabras, sin habitaciones, baños ni
-- medidas en los chips, y "Características" con 2 o 3 etiquetas genéricas.
-- El anuncio prometía más de lo que mostraba la ficha.
--
-- Fuente de los datos: la ficha oficial de RE/MAX de cada propiedad
-- (share.remax-ccamls.com/show/3093/<código>), leída en vivo el 2026-12-08.
-- La finca de Guayaltepe no está en la oficina 3093; se reescribió con los
-- datos que ya tenía la ficha (110.20 mz, remedición CNR, etc.).
--
-- Las amenidades van como viñetas dentro de copy_venta porque la sección
-- "Características" solo sale de columnas booleanas. .ficha-desc usa
-- white-space: pre-line, así que los saltos de línea se respetan.
--
-- No se tocan precios, fotos, slugs ni ids (el id es el home_listing_id del
-- catálogo de Meta).
-- La casa de Don Clovis no va aquí: su destino ahora es /golden-lake.html.

-- ============================================================
-- 1) Mansión Golden Lake — US$2,700,000 (RE/MAX 002523093006)
-- ============================================================
update propiedades set
  habitaciones = '5',
  banos = '6',
  tamano_lote = '2,171.74 m²',
  tamano_construccion = '1,277 m²',
  garage = true,
  comunidad_cerrada = true,
  copy_venta = 'Espectacular residencia de dos niveles más roof-top en la exclusiva Lotificación Turística Golden Lake, San Luis La Herradura, La Paz. Construida en 2025, se entrega completamente amueblada y equipada, lista para disfrutar desde el primer día.

2,171.74 m² de terreno y 1,277 m² de construcción, con aire acondicionado central en todos los ambientes. Título de propiedad limpio y 100% libre de gravámenes.

PRIMER NIVEL
• Sala de concepto abierto con área social de doble altura
• Cocina equipada con bodega para alimentos
• Comedor
• Bar completamente equipado
• Gimnasio totalmente equipado
• Sala de entretenimiento con mesa de billar
• Cuarto de juegos
• Dormitorio con baño privado
• Cuarto de servicio completo

SEGUNDO NIVEL
• 4 habitaciones, cada una con baño privado
• Sala de estar
• 2 terrazas con balcones de vidrio

ÁREAS EXTERIORES
• Piscina tipo lagoon con isla de palmeras
• Jacuzzi independiente
• Amplios jardines con área de juegos infantiles
• Roof-top con palapa para reuniones y atardeceres
• Cochera techada para más de 3 vehículos
• Sistema de paneles solares

ACABADOS
Diseño contemporáneo, pisos de porcelanato, cielos estilo madera y escalera flotante.

En total: 5 habitaciones con baño privado, 6 baños y cuarto de servicio.

Precio: US$2,700,000.
Escribime y te comparto el recorrido completo en video o coordinamos una visita privada.'
where slug = 'luxury-residence-in-golden-lake-san-luis-la-herrad';

-- ============================================================
-- 2) Rancho eco-sostenible Sueños Dorados — US$390,000 (RE/MAX 002523093010)
-- ============================================================
update propiedades set
  habitaciones = '3',
  banos = '2',
  tamano_lote = '540.64 m²',
  tamano_construccion = '150.88 m²',
  garage = true,
  copy_venta = 'Rancho de primera fila frente al mar en Sueños Dorados, Costa del Sol. Ideal para disfrutar en familia, vacacionar o generar ingresos con alquileres de corta estancia. Se entrega amueblado y con aire acondicionado.

Su concepto eco-sostenible lo distingue: pozo propio, sistema de filtración y purificación de agua y calentador solar.

DATOS CLAVE
• Terreno: 540.64 m² · Construcción: 150.88 m²
• Frente de 20 metros
• Primera fila de playa, con acceso directo al mar
• A 900 metros de Playa La Puntilla
• Parqueo para 4 vehículos
• A 45 minutos del Aeropuerto Internacional de El Salvador

PRIMER NIVEL
• Sala independiente
• Cocina abierta hacia una segunda sala
• Baño con área de lavado
• Habitación hoy acondicionada para cultivo hidropónico, adaptable a otros usos

SEGUNDO NIVEL
• 3 habitaciones, una de ellas con cuarto adicional
• 1 baño completo

ÁREAS EXTERIORES
• Piscina
• Área de barbacoa techada
• Cocina exterior y bar
• Amplios espacios para recibir invitados

Precio: US$390,000.
Escribime para coordinar una visita.'
where slug = 'rancho-eco-sostenible-en-venta-suenos-dorados-cost';

-- ============================================================
-- 3) Terreno Golden Lake — US$125,000 (RE/MAX 002523093003)
-- ============================================================
update propiedades set
  tamano_lote = '460.63 m² (659 v²)',
  comunidad_cerrada = true,
  copy_venta = 'Terreno de esquina en Golden Lake, Costa del Sol, uno de los residenciales de playa con mayor desarrollo y plusvalía de San Luis La Herradura, La Paz. Para construir tu casa de playa o como inversión con alto potencial de valorización.

EL TERRENO
• 460.63 m² (659 v²), de los más amplios del residencial
• Esquina con frente a dos calles: más accesos, mejor distribución y más privacidad
• Topografía completamente plana
• Libre de gravámenes, listo para escriturar y empezar a construir

AMENIDADES DE GOLDEN LAKE
• Lago artificial
• Muelle privado con acceso al Estero de Jaltepeque
• Derecho a membresía del Hotel Tesoro Beach (US$80 al mes)
• Casa club
• Cancha de tenis
• Áreas verdes y juegos infantiles
• Seguridad privada 24/7

Acceso fácil a las principales playas de la Costa del Sol, restaurantes, hoteles y actividades recreativas.

Precio: US$125,000.
Escribime y te mando planos, fotos y la ubicación exacta.'
where slug = 'terreno-golden-lake-costa-del-sol';

-- ============================================================
-- 4) Terreno de esquina Quintas Montecristo — US$52,500 (RE/MAX 002523093004)
-- ============================================================
update propiedades set
  tamano_lote = '345.77 m² (495 v²)',
  copy_venta = 'Terreno de esquina en Quintas Montecristo, sobre la carretera Sonsonate–Santa Ana (Los Naranjos), Cantón El Canelo, Nahuizalco. Clima fresco de montaña y vistas espectaculares al Volcán de Izalco, Acajutla y el océano Pacífico.

Ideal para una casa de campo, una cabaña de descanso o un proyecto de inversión en una zona con plusvalía en crecimiento.

EL TERRENO
• 345.77 m² (aprox. 495 v²)
• Esquina con doble frente, sobre Calle C y Calle D
• Frente principal de 23.52 metros
• Pendiente suave, apta para construir

SERVICIOS Y ACCESO
• Calle adoquinada y alumbrado público
• Agua potable y energía eléctrica disponibles
• Acceso para todo tipo de vehículos

RESPALDO LEGAL
• Escritura inscrita en el CNR
• Libre de gravámenes, restricciones y observaciones
• Documentación lista para escriturar de inmediato

Precio: US$52,500.
Escribime para coordinar una visita.'
where slug = 'terreno-de-esquina-en-venta-en-quintas-montecristo';

-- ============================================================
-- 5) Casa en alquiler Metrópolis San Gabriel — US$850/mes (RE/MAX 002523093005)
--    RE/MAX dice 4 habitaciones y 3 baños en el campo oficial; el texto
--    describe 3 habitaciones + estudio con baño privado.
--    Revisado por Claude Code 2026-12-08: así como estaba, el chip de arriba
--    iba a decir "4 hab" mientras la lista de abajo nombraba 3 — una
--    contradicción en la misma página, de las que el cliente pregunta en la
--    visita. Se mantienen los números oficiales (4/3) y la viñeta del estudio
--    ahora dice que es la cuarta habitación, así las dos cosas cuadran.
--    Si Walter prefiere publicar 3 habitaciones y 2 baños, es una línea:
--      update propiedades set habitaciones = '3', banos = '2'
--       where slug = 'casa-en-alquiler-en-metropolis-san-gabriel-nejapa';
-- ============================================================
update propiedades set
  habitaciones = '4',
  banos = '3',
  tamano_lote = '223.43 m²',
  garage = true,
  comunidad_cerrada = true,
  copy_venta = 'Casa amplia en alquiler en Urbanización Metrópolis San Gabriel (Cluster 10), sector Suchinango, Nejapa. Zona residencial tranquila y segura, recién pintada, con mantenimiento al día y lista para habitar. Incluye línea blanca.

Muy cerca del by-pass de Apopa, a pocos minutos del Redondel Integración y con conexión rápida hacia Quezaltepeque.

LA CASA
• 3 habitaciones
• Baño social
• Cuarto de estudio con baño privado — es la cuarta habitación del listado oficial, ideal como oficina o espacio extra para la familia
• Parqueo techado
• Patio con área verde privada y dos árboles de limón en producción

LA URBANIZACIÓN
• Acceso a piscina y áreas comunes
• Entrada principal con caseta de seguridad

Documentación en regla.

Alquiler: US$850 al mes (negociable), incluye mantenimiento.
Escribime para coordinar una visita.'
where slug = 'casa-en-alquiler-en-metropolis-san-gabriel-nejapa';

-- ============================================================
-- 6) Local comercial Condominio GZG — US$85,000 (RE/MAX 002523093007)
--    Ojo: la familia propietaria es reservada. Se usa solo lo que ya es
--    público en RE/MAX; no se agrega nada más del dueño ni del inquilino.
-- ============================================================
--    Revisado por Claude Code 2026-12-08: la ficha en vivo mostraba el chip
--    "🛏 2 hab" en un local comercial de 67 m². Viene del campo de
--    habitaciones de RE/MAX, que para locales se usa como "ambientes". Con el
--    icono de cama al lado parece un error de publicación, así que se limpia;
--    la distribución ya se explica en el texto.
update propiedades set
  habitaciones = null,
  banos = null,
  tamano_construccion = '67.10 m² (96 v²)',
  copy_venta = 'Local comercial en el Condominio GZG, Sección Guadalupe de San Salvador, sobre la 1.ª Avenida Norte y 17 Calle Poniente. Ubicación céntrica, con acceso a vías principales y a una amplia oferta de servicios y comercio.

EL LOCAL
• Local N.º 6, segundo nivel
• 67.10 m² (96 v²)
• Distribución adaptable a distintas necesidades

USOS IDEALES
• Oficina o despacho profesional
• Consultorio
• Comercio o servicios

INVERSIÓN
Actualmente alquilado y generando ingresos; el contrato vigente vence en menos de un año. Sirve tanto para invertir como para instalar tu propio negocio después.

Precio: US$85,000.
Escribime para más información o para coordinar una visita.'
where slug = 'commercial-space-for-sale-in-gzg-condominio-san-sa';

-- ============================================================
-- 7) Finca cafetalera y ganadera Guayaltepe — US$660,000
--    (no está en la oficina 3093 de RE/MAX; datos de la ficha actual)
-- ============================================================
update propiedades set
  tamano_lote = '110.20 manzanas (770,183.61 m²)',
  copy_venta = 'Finca productiva de 110.20 manzanas en el Cantón Guayaltepec, Ahuachapán, lista para seguir produciendo desde el primer día. Perfecta para productores agrícolas, ganaderos e inversionistas en proyectos agroindustriales.

PRODUCCIÓN E INGRESOS
• 30 manzanas sembradas de café de alta calidad
• 60 manzanas arrendadas para maíz y frijol, generando ingresos
• Potencial agrícola, ganadero y agroindustrial

RECURSOS
• Tres nacimientos de agua permanentes
• Energía eléctrica
• Acceso transitable todo el año
• Casco de la finca

RESPALDO LEGAL
• 110.20 manzanas (770,183.61 m²)
• Remedición y revisión de perímetro finalizadas en el CNR (Centro Nacional de Registros)
• Escrituras libres de hipotecas

Precio: US$660,000.
Escribime para recibir el dossier completo o coordinar una visita.'
where slug = 'finca-cafetalera-y-ganadera-en-venta-guayaltepe-ah';

-- ============================================================
-- 8) Coordenadas del mapa - las tres propiedades que las tenian en null.
--
--    Sin latitud/longitud, el feed del catalogo de Meta SALTA la fila (Meta
--    rechaza inmuebles sin ubicacion) y la ficha no dibuja el mapa.
--    Los pines los paso Walter el 2026-12-08.
--
--    Quintas Montecristo: pin exacto del terreno.
--    Suenos Dorados: pin exacto. Lo que habia en Supabase
--      (13.292687, -88.892568) estaba a unos 130 m del lugar real.
--    Finca Guayaltepe: OJO, este pin es el de la Casa Comunal de Guayaltepec,
--      o sea el centro del canton, no el casco de la finca. Para una finca de
--      110 manzanas cae dentro de la zona y sirve para que el catalogo de Meta
--      no la salte, pero NO es la entrada exacta. Si Walter consigue el pin
--      del porton, se actualiza con un update igual a este.
-- ============================================================
update propiedades set
  latitud = 13.816403,
  longitud = -89.695214
where slug = 'terreno-de-esquina-en-venta-en-quintas-montecristo';

update propiedades set
  latitud = 13.292625,
  longitud = -88.891342
where slug = 'rancho-eco-sostenible-en-venta-suenos-dorados-cost';

update propiedades set
  latitud = 13.9297353,
  longitud = -89.9011603
where slug = 'finca-cafetalera-y-ganadera-en-venta-guayaltepe-ah';

-- ============================================================
--  VERIFICACIÓN — tiene que devolver 7 filas, todas con `texto_nuevo` = true
--  y `tiene_mapa` = true.
--
--  ⚠️ Esta consulta ya se corrió (Walter, 2026-12-08) y en esa primera versión
--  usaba `length(copy_venta) > 700`, lo cual era un umbral mal elegido: el
--  local GZG, que es el texto más corto, tiene 677 caracteres y salía `false`
--  sin que nada estuviera mal. Ahora el chequeo mira si el texto tiene
--  viñetas (•), que es lo que de verdad distingue los textos nuevos de los
--  viejos: los siete nuevos las tienen y ninguno de los viejos las tenía.
--
--  Esta consulta va AL FINAL a proposito: el SQL Editor de Supabase muestra
--  solo el resultado de la ULTIMA instruccion. Si despues de ella viniera un
--  update, Walter veria "Success. No rows returned" y se quedaria sin la
--  comprobacion.
--  Para qué sirve: si un slug estuviera mal escrito, el UPDATE de arriba
--  afectaría 0 filas y Postgres NO avisaría — "Success" igual. Esta consulta
--  es la que lo delata: la propiedad aparecería con `quedo_largo` = false
--  (texto corto, o sea el viejo), o no aparecería del todo.
--  Los 7 slugs se verificaron en vivo el 2026-12-08 (las 7 fichas dan 200).
-- ============================================================
select substring(titulo, 1, 30)              as propiedad,
       precio,
       habitaciones                           as hab,
       banos,
       tamano_lote                            as lote,
       length(copy_venta)                     as largo_del_texto,
       copy_venta like '%•%'                  as texto_nuevo,
       (latitud is not null)                  as tiene_mapa
  from propiedades
 where slug in (
   'luxury-residence-in-golden-lake-san-luis-la-herrad',
   'rancho-eco-sostenible-en-venta-suenos-dorados-cost',
   'terreno-golden-lake-costa-del-sol',
   'terreno-de-esquina-en-venta-en-quintas-montecristo',
   'casa-en-alquiler-en-metropolis-san-gabriel-nejapa',
   'commercial-space-for-sale-in-gzg-condominio-san-sa',
   'finca-cafetalera-y-ganadera-en-venta-guayaltepe-ah'
 )
 order by largo_del_texto desc;
