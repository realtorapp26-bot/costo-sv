-- ============================================================
--  Cierra la lectura pública de los borradores de cartas
--
--  EL PROBLEMA (reportado 2026-11-17, confirmado el mismo día):
--  `oferta_borradores` se podía leer con la clave pública, sin sesión. Un
--  GET a /rest/v1/oferta_borradores?select=* devolvía la lista completa con
--  la dirección del inmueble, el precio de lista, las condiciones del dueño,
--  la forma de pago y el inventario. No hay nombres ni teléfonos de clientes
--  en el esquema de esta tabla, así que la fuga es de direcciones y
--  condiciones comerciales, no de datos personales.
--
--  La política "to anon" fue DELIBERADA el 2026-10-22: carta-oferta.html no
--  tiene login y el desplegable de borradores tenía que leerse sin sesión.
--  El problema es que después la tabla creció de 6 a 16 columnas, incluida
--  la dirección del inmueble, y el diseño original ("solo campos reusables,
--  nunca datos de un caso") dejó de cumplirse.
--
--  `respuesta_borradores` tiene la MISMA política abierta. La auditoría no
--  la marcó porque devolvía 0 filas, pero era por estar vacía, no por estar
--  cerrada: el primer borrador de respuesta que se cree queda expuesto igual.
--  Por eso van las dos acá.
--
--  ⚠️ EL ORDEN IMPORTA — ESTA MIGRACIÓN VA DESPUÉS DEL DESPLIEGUE DEL CÓDIGO.
--  El código nuevo ya no depende de la lectura anónima:
--    - El cliente abre su link ?borrador=<id> y la página pide SOLO ese
--      borrador a /api/lead?borrador_id=..., que lo lee del lado del
--      servidor con service_role (no pasa por RLS). Los links que ya estén
--      circulando siguen funcionando.
--    - El agente (?agente=1) lista los borradores con su sesión del panel.
--  Si esto se corre ANTES de que el código esté arriba, el desplegable y los
--  links de los clientes dejan de precargar hasta que el despliegue termine.
-- ============================================================

-- ---------- oferta_borradores ----------
drop policy if exists "cualquiera lee borradores de oferta" on oferta_borradores;

create policy "autenticados leen borradores de oferta" on oferta_borradores
    for select to authenticated using (true);

-- ---------- respuesta_borradores ----------
drop policy if exists "cualquiera lee borradores de respuesta" on respuesta_borradores;

create policy "autenticados leen borradores de respuesta" on respuesta_borradores
    for select to authenticated using (true);

-- Verificación: las dos tablas tienen que quedar SIN ninguna política de
-- select para el rol anon. Si alguna fila sale con roles = {anon}, algo
-- quedó abierto.
select tablename, policyname, cmd, roles
  from pg_policies
 where tablename in ('oferta_borradores', 'respuesta_borradores')
 order by tablename, cmd, policyname;
