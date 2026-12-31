-- Captación: dueños que venden por su cuenta, guardados a mano por Walter
-- desde el panel. Datos privados: ninguna política para `anon`.
create table if not exists captacion (
    id            uuid primary key default gen_random_uuid(),
    dueno         text,
    telefono      text,
    propiedad     text not null,
    zona          text,
    precio        numeric,
    link          text,
    notas         text,
    estado        text not null default 'nuevo'
                  check (estado in ('nuevo','contactado','visita','captado','descartado')),
    proximo       date,
    contactado_at timestamptz,
    created_at    timestamptz not null default now()
);

alter table captacion enable row level security;

drop policy if exists "panel maneja captacion" on captacion;
create policy "panel maneja captacion" on captacion
    for all to authenticated using (true) with check (true);

-- Tiene que salir: captacion | 1
select 'captacion' as tabla, count(*) as politicas from pg_policies where tablename = 'captacion';
