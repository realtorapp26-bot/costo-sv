-- ============================================================
--  Títulos en español de las 4 propiedades subidas el 27 y 28 de noviembre
--
--  POR QUÉ: las páginas de RE/MAX Connect se sirven en inglés al fetch del
--  servidor, así que estas 4 entraron con el título en inglés (igual que las
--  35 que se corrigieron el 2026-11-25). La CAUSA ya quedó arreglada en el
--  código -- api/traer-seleccion.js y api/extraer-datos.js ahora leen el
--  campo `listingtitle_es` de la propia página, ver lib/tituloRemax.js --
--  así que esta es la última corrección a mano que hace falta.
--
--  Los títulos de acá están escritos a mano, en minúscula de oración y con
--  tildes, para que combinen con los 35 ya corregidos. No agregan ninguna
--  afirmación que no esté en el anuncio original de RE/MAX.
--
--  EL SLUG SÍ SE TOCA en este caso (a diferencia del 2026-11-25): estas 4
--  tienen uno y dos días de publicadas, el sitio recibe 16 clics de Google
--  en 28 días y ninguna está indexada todavía, así que no hay links viejos
--  que romper. Poniendo slug = null, el trigger propiedades_set_slug lo
--  vuelve a calcular desde el título nuevo.
-- ============================================================

-- 1) antes: BEACH HOUSE FOR SALE IN LOS COBANOS
--    (RE/MAX en español: "CASA DE PLAYA EN VENTA A PUERTA CERRADA EN LOS
--     COBANOS" -- se deja afuera "a puerta cerrada" porque en un título
--     público se puede leer como venta reservada y no como lo que es)
update propiedades
   set titulo = 'Casa de playa en venta en Los Cóbanos, Acajutla',
       slug = null
 where id_externo = '001461961036';

-- 2) antes: Barrio San Antonio, Avenida loma La Gloria, Ahuachapan, Centro
--    El agente había puesto la DIRECCIÓN como título. Los 3 dormitorios
--    salen del propio registro (habitaciones = 3).
update propiedades
   set titulo = 'Casa de 3 habitaciones en venta en Barrio San Antonio, Ahuachapán',
       ubicacion = 'Barrio San Antonio, Ahuachapán',
       slug = null
 where id_externo = '002521693077';

-- 3) antes: MODERN AND ECOLOGICAL HOUSE FOR SALE IN QUINTAS DEL BOSQUE,
--           LOS PLANES, SAN SALVADOR.
--    La ubicación decía solo "San Salvador, San Salvador"; la dirección del
--    anuncio es Residencial Quintas del Bosque, Los Planes de Renderos.
update propiedades
   set titulo = 'Casa moderna y ecológica en venta en Quintas del Bosque, Planes de Renderos',
       ubicacion = 'Quintas del Bosque, Planes de Renderos, San Salvador',
       slug = null
 where id_externo = '001462845104';

-- 4) antes: LONG-TERM LAND FOR LEASE IN LOURDES-COLÓN
update propiedades
   set titulo = 'Terreno en alquiler a largo plazo en Lourdes, Colón',
       slug = null
 where id_externo = '002522473070';

-- Verificación: después de correr esto, las 4 filas tienen que mostrar el
-- título y el slug en español. Si alguna sale vacía, es que ese id_externo
-- cambió -- avisá antes de seguir.
select id_externo, titulo, slug
  from propiedades
 where id_externo in ('001461961036', '002521693077', '001462845104', '002522473070')
 order by titulo;
