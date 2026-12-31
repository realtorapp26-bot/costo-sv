-- Corazones de noticias.html. Solo los toca el servidor (service_role).
create table if not exists noticias_me_gusta (
    id    text primary key,
    total integer not null default 0 check (total >= 0)
);
alter table noticias_me_gusta enable row level security;

create or replace function me_gusta_noticia(p_id text, p_suma integer)
returns integer language sql set search_path = public as $$
    insert into noticias_me_gusta as n (id, total)
    values (p_id, case when p_suma > 0 then 1 else 0 end)
    on conflict (id) do update
        set total = greatest(0, n.total + case when p_suma > 0 then 1 else -1 end)
    returning n.total;
$$;
revoke all on function me_gusta_noticia(text, integer) from public, anon, authenticated;
grant execute on function me_gusta_noticia(text, integer) to service_role;
grant select, insert, update on noticias_me_gusta to service_role;
notify pgrst, 'reload schema';

-- Tiene que salir: listo | 0
select 'listo' as tabla, count(*) as corazones from noticias_me_gusta;
