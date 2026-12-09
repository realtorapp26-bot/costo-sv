-- ============================================================
--  Preparación para rehacer las fichas de todo el catálogo
--  (pendiente 13, pedido de Walter 2026-12-08)
--
--  Esta migración NO cambia ninguna ficha. Hace dos cosas:
--
--  1) GUARDA una copia de las descripciones actuales. Rehacer las ~80 fichas
--     sobrescribe `copy_venta`, y eso no tiene vuelta atrás: si alguna sale
--     peor que la que había, sin respaldo no hay forma de recuperarla. Con
--     esta tabla se puede devolver una sola propiedad o todas.
--
--  2) AGREGA tres columnas que la página de RE/MAX ya trae y el importador
--     estaba tirando a la basura. Se verificó leyendo una ficha real
--     (share.remax-ccamls.com, bloque `var information`): de 109 campos
--     disponibles el importador usaba 6.
--       garagespaces → parqueos          (ej. 4)
--       stories      → plantas           (ej. 2)
--       yearbuilt    → anio_construccion (ej. 2025)
--
--  Son `text` igual que `habitaciones`, `banos`, `tamano_lote` y
--  `tamano_construccion`: el panel y la ficha tratan estos datos como texto
--  libre porque de RE/MAX llegan escritos de formas distintas.
-- ============================================================

-- ---------- 1) Respaldo de las descripciones ----------
create table if not exists propiedades_copy_respaldo (
    id            uuid primary key default gen_random_uuid(),
    propiedad_id  uuid not null references propiedades(id) on delete cascade,
    copy_venta    text,
    motivo        text not null default 'antes de rehacer las fichas (pendiente 13)',
    guardado_en   timestamptz not null default now()
);

create index if not exists propiedades_copy_respaldo_propiedad_idx
    on propiedades_copy_respaldo(propiedad_id, guardado_en desc);

alter table propiedades_copy_respaldo enable row level security;

-- Solo con sesión del panel. Acá hay texto de venta, no datos de clientes,
-- pero no hay ninguna razón para que se lea sin login: la ficha pública
-- muestra `propiedades.copy_venta`, nunca esta tabla.
drop policy if exists "respaldo copy solo autenticados" on propiedades_copy_respaldo;
create policy "respaldo copy solo autenticados"
    on propiedades_copy_respaldo for all
    to authenticated
    using (true) with check (true);

-- Guarda la descripción actual de TODA propiedad que tenga una. Se corre una
-- sola vez; si se repitiera, `where not exists` evita duplicar el respaldo
-- original (los respaldos posteriores los hace el relleno con su propio
-- motivo).
insert into propiedades_copy_respaldo (propiedad_id, copy_venta)
select p.id, p.copy_venta
  from propiedades p
 where p.copy_venta is not null
   and p.copy_venta <> ''
   and not exists (
     select 1 from propiedades_copy_respaldo r
      where r.propiedad_id = p.id
        and r.motivo = 'antes de rehacer las fichas (pendiente 13)'
   );

-- ---------- 2) Campos que RE/MAX ya daba y se perdían ----------
alter table propiedades add column if not exists parqueos text;
alter table propiedades add column if not exists plantas text;
alter table propiedades add column if not exists anio_construccion text;

comment on column propiedades.parqueos is
  'Espacios para vehículo. Viene de `garagespaces` del bloque information de RE/MAX.';
comment on column propiedades.plantas is
  'Niveles de la construcción. Viene de `stories`.';
comment on column propiedades.anio_construccion is
  'Año de construcción. Viene de `yearbuilt`.';

-- ============================================================
--  VERIFICACIÓN — tiene que devolver UNA fila.
--
--  `respaldadas` es cuántas descripciones quedaron guardadas (debería andar
--  por las 80, una por cada propiedad que hoy tiene texto). Si diera 0,
--  el insert no encontró nada y hay que avisar antes de rehacer nada.
--  Las tres columnas nuevas tienen que decir true.
-- ============================================================
select (select count(*) from propiedades_copy_respaldo
         where motivo = 'antes de rehacer las fichas (pendiente 13)')   as respaldadas,
       (select count(*) from propiedades where copy_venta is not null
                                          and copy_venta <> '')          as con_texto_hoy,
       (select count(*) from propiedades)                               as propiedades_en_total,
       exists (select 1 from information_schema.columns
                where table_name = 'propiedades' and column_name = 'parqueos')          as col_parqueos,
       exists (select 1 from information_schema.columns
                where table_name = 'propiedades' and column_name = 'plantas')           as col_plantas,
       exists (select 1 from information_schema.columns
                where table_name = 'propiedades' and column_name = 'anio_construccion') as col_anio;
