-- Contador del crédito de la IA, en dólares.
-- `ia_credito` guarda lo que anota Walter: una recarga suma; un "saldo" es la
-- cifra real vista en la página de Claude y la cuenta arranca de nuevo ahí.
alter table uso_ia add column if not exists para text;
alter table uso_ia add column if not exists modelo text;

-- Cualquiera con la clave pública podía inventar gastos. Ahora solo los anota
-- el servidor (service_role).
drop policy if exists "anon registra uso de ia" on uso_ia;

create table if not exists ia_credito (
    id         uuid primary key default gen_random_uuid(),
    tipo       text not null check (tipo in ('recarga', 'saldo')),
    monto      numeric(8, 2) not null check (monto >= 0),
    created_at timestamptz not null default now()
);
alter table ia_credito enable row level security;
drop policy if exists "panel lee credito" on ia_credito;
create policy "panel lee credito" on ia_credito for select to authenticated using (true);
drop policy if exists "panel anota credito" on ia_credito;
create policy "panel anota credito" on ia_credito for insert to authenticated with check (true);

create or replace function ia_saldo() returns json
language sql stable set search_path = public as $$
    with base as (
        select coalesce(
            (select max(created_at) from ia_credito where tipo = 'saldo'),
            (select min(created_at) from ia_credito)) as desde
    ), puesto as (
        select coalesce(sum(c.monto), 0) as total, count(*) as n
          from ia_credito c, base where c.created_at >= base.desde
    ), gasto as (
        select coalesce(sum(u.costo_estimado), 0) as total
          from uso_ia u, base where u.created_at >= base.desde
    ), hoy as (
        select date_trunc('day', now() at time zone 'America/El_Salvador') at time zone 'America/El_Salvador' as dia,
               date_trunc('month', now() at time zone 'America/El_Salvador') at time zone 'America/El_Salvador' as mes
    )
    select json_build_object(
        'saldo', case when puesto.n > 0 then puesto.total - gasto.total end,
        'cargado', puesto.total,
        'gastado', gasto.total,
        'gastado_hoy', (select coalesce(sum(costo_estimado), 0) from uso_ia where created_at >= hoy.dia),
        'gastado_mes', (select coalesce(sum(costo_estimado), 0) from uso_ia where created_at >= hoy.mes),
        'por_uso', (select coalesce(json_agg(x order by x.costo desc), '[]'::json)
                      from (select coalesce(para, 'antes') as para, sum(costo_estimado) as costo
                              from uso_ia where created_at >= hoy.mes and costo_estimado > 0
                             group by 1) x),
        'sin_credito', coalesce((select max(created_at) from uso_ia where para = 'sin_credito')
                     > greatest((select max(created_at) from uso_ia where costo_estimado > 0),
                                (select max(created_at) from ia_credito)), false))
    from puesto, gasto, hoy;
$$;
revoke all on function ia_saldo() from public, anon;
grant execute on function ia_saldo() to authenticated, service_role;
notify pgrst, 'reload schema';

-- Tiene que salir: listo | 2 | 0
select 'listo' as contador,
       (select count(*) from pg_policies where tablename = 'ia_credito') as reglas,
       (select count(*) from pg_policies where tablename = 'uso_ia' and 'anon' = any(roles)) as abiertas;
