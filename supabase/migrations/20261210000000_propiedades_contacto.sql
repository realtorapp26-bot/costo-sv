-- ============================================================
--  Quién tiene cada propiedad: agente, oficina y teléfono
--
--  PARA QUÉ: el catálogo mezcla las captaciones propias de Walter con
--  listados de otras oficinas RE/MAX traídos por Connect. Cuando entra un
--  lead por una de esas, Walter necesita saber a quién llamar para
--  coordinar la visita. Hasta hoy el panel solo guardaba el link del
--  listado: había que abrirlo y buscar el dato a mano.
--
--  De las 96 propiedades publicadas con link, 92 traen el agente, la
--  oficina, el celular y el correo desde la propia página de RE/MAX
--  (comprobado contra producción el 2026-12-09). Las otras 4 tienen el
--  listado dado de baja en RE/MAX; esas se llenan a mano.
--
--  POR QUÉ UNA TABLA APARTE Y NO COLUMNAS EN `propiedades`:
--  `propiedades` se lee con la clave publishable, sin sesión — así funciona
--  el sitio público. Un teléfono guardado ahí queda a la vista de todo
--  internet, y PostgREST no filtra por columna: `select=*` las trae todas.
--  Esta tabla NO tiene ninguna política para `anon`, así que sin sesión del
--  panel devuelve 0 filas.
--
--  Dos clases de dato, a propósito en la misma fila:
--   - oficina / agente / agente_telefono / agente_correo: los trae el panel
--     solo, de la página del listado. Se pueden volver a traer cuando sea.
--   - propietario_nombre / propietario_telefono / notas: los escribe Walter.
--     RE/MAX no publica al dueño (y está bien que no lo haga). Para las
--     captaciones propias ese nombre ya está en el contrato de
--     comercialización. Traer los datos del agente NUNCA pisa estos campos.
-- ============================================================

create table if not exists propiedades_contacto (
    propiedad_id      uuid primary key references propiedades (id) on delete cascade,

    -- Lo que trae el panel desde la página de RE/MAX.
    oficina           text,
    agente            text,
    agente_telefono   text,
    agente_correo     text,
    traido_at         timestamptz,
    -- Por qué no se pudo traer la última vez (listado dado de baja, etc.).
    -- Se guarda para que el panel no vuelva a reintentar en vano y para que
    -- Walter vea el motivo en vez de un campo vacío sin explicación.
    traido_error      text,

    -- Lo que escribe Walter a mano.
    propietario_nombre    text,
    propietario_telefono  text,
    notas                 text,

    updated_at        timestamptz not null default now()
);

comment on table propiedades_contacto is
    'A quién llamar por cada propiedad. Agente/oficina los trae el panel de la página de RE/MAX; propietario_* los escribe Walter. Datos privados: sin política para anon.';

alter table propiedades_contacto enable row level security;

-- Solo el panel, con sesión. Sin política para `anon` a propósito: son
-- teléfonos y correos, no van al sitio público.
drop policy if exists "autenticados leen contacto de propiedades" on propiedades_contacto;
create policy "autenticados leen contacto de propiedades" on propiedades_contacto
    for select to authenticated using (true);

drop policy if exists "autenticados crean contacto de propiedades" on propiedades_contacto;
create policy "autenticados crean contacto de propiedades" on propiedades_contacto
    for insert to authenticated with check (true);

drop policy if exists "autenticados editan contacto de propiedades" on propiedades_contacto;
create policy "autenticados editan contacto de propiedades" on propiedades_contacto
    for update to authenticated using (true) with check (true);

drop policy if exists "autenticados borran contacto de propiedades" on propiedades_contacto;
create policy "autenticados borran contacto de propiedades" on propiedades_contacto
    for delete to authenticated using (true);

-- "Traerme las que todavía no tienen el agente" es la consulta que hace el
-- panel al rellenar en lote.
create index if not exists propiedades_contacto_sin_agente_idx
    on propiedades_contacto (propiedad_id)
 where agente is null;

-- ============================================================
--  Verificación. Tiene que salir una sola fila:
--    tabla                  politicas  roles_publicos  filas
--    propiedades_contacto   4          0               0
--
--  `roles_publicos` en 0 es lo importante: significa que ninguna política
--  deja leer sin sesión. Si sale 1 o más, la tabla quedó abierta a internet.
-- ============================================================
select 'propiedades_contacto'                                      as tabla,
       (select count(*) from pg_policies
         where tablename = 'propiedades_contacto')                  as politicas,
       (select count(*) from pg_policies
         where tablename = 'propiedades_contacto'
           and roles::text[] && array['anon', 'public'])            as roles_publicos,
       (select count(*) from propiedades_contacto)                  as filas;
