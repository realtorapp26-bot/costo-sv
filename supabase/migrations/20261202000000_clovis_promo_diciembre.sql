-- ============================================================
--  Casa nueva de Golden Lake (la de don Clovis): precio y texto
--  alineados con el catálogo de WhatsApp.
--
--  Qué cambia y por qué:
--  El copy decía "desde $350,000" y "completamente amueblada y equipada"
--  como si fueran características de la casa. No lo son: $350,000 es el
--  precio EN PLANO de la promoción de diciembre, y los muebles van
--  incluidos SOLO a ese precio. Terminada cuesta $400,000 y no los
--  incluye. El "desde" además sugería que hay versiones más baratas.
--
--  Se cambia solo `copy_venta`, que es lo que muestra la ficha
--  (api/propiedad.js:291 usa copy_venta y cae a descripcion_original solo
--  si está vacío). `descripcion_original` se deja intacta a propósito:
--  es el texto original del listado, no una descripción nuestra.
--
--  ⚠️ EL PRECIO SIGUE EN $350,000. Es correcto durante diciembre de 2026.
--  Cuando termine la promoción hay que cambiarlo a $400,000 y quitar el
--  bloque de la promoción, acá y en el código (index.html,
--  golden-lake.html, plano-golden-lake.js). Está anotado en
--  ESTADO-COMPARTIDO.md.
-- ============================================================

update propiedades
   set copy_venta = 'Residencia contemporánea nueva en Golden Lake, Costa del Sol: 5 dormitorios, 6 baños completos, piscina privada, 4 terrazas y espacios de doble altura, dentro de la comunidad cerrada de Golden Lake, con acceso a los lagos, al muelle sobre el estero de Jaltepeque y membresía a Tesoro Beach incluida.

PROMOCIÓN SOLO EN DICIEMBRE: $350,000 comprando en plano (preventa). A ese precio la casa se entrega amueblada y se reserva con el 30%. La construcción inicia al reservar y la entrega está proyectada para septiembre de 2027.

Comprada ya terminada, el precio es $400,000 y no incluye los muebles.'
 where slug = 'new-contemporary-home-for-sale-in-golden-lake-cost';

-- Verificación: tiene que decir 1 fila, con el texto nuevo y sin rastros
-- de "desde $350,000" ni de "completamente amueblada".
select titulo,
       precio,
       copy_venta like '%PROMOCIÓN SOLO EN DICIEMBRE%' as tiene_la_promo,
       copy_venta like '%desde $350,000%'              as quedo_el_desde,
       copy_venta like '%completamente amueblada%'     as quedo_el_amueblada
  from propiedades
 where slug = 'new-contemporary-home-for-sale-in-golden-lake-cost';
