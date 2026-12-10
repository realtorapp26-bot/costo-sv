-- ============================================================
--  Slugs nuevos sin palabras cortadas a la mitad
--
--  QUÉ PASA HOY
--  El slug se genera solo, desde el título, al insertar la propiedad
--  (20260902000000_propiedades_slug.sql). El título YA viene en español
--  —lo lee `lib/tituloRemax.js` del campo `listingtitle_es` de RE/MAX—,
--  pero el corte a 50 caracteres se hacía con `left(...)` a secas, o sea
--  en el carácter 50 caiga donde caiga. Resultado:
--      rancho-eco-sostenible-en-venta-suenos-dorados-cost   ("costa" cortada)
--      casa-en-venta-cerca-de-playa-san-marcelino-costa-d   ("del" cortada)
--      apartamento-con-vista-panoramica-en-colonia-escalo   ("escalón" cortada)
--  Una dirección así se lee mal cuando se comparte por WhatsApp y le dice
--  menos al buscador.
--
--  QUÉ CAMBIA
--  El corte pasa a 60 caracteres y SIEMPRE en un guion: nunca parte una
--  palabra. Si la palabra siguiente no entra, se queda afuera entera.
--
--  LOS SLUGS QUE YA EXISTEN NO SE TOCAN — a propósito.
--  Hay anuncios de Meta, links de WhatsApp y los redirects /p/gp-01..08 de
--  vercel.json apuntando a ellos; cambiarlos rompería tráfico ya pagado.
--  El trigger solo calcula el slug cuando la columna llega vacía, así que
--  esta migración afecta únicamente a las propiedades que se importen de
--  ahora en adelante.
--
--  CÓMO CORRERLA (Walter)
--  1. Entrá a supabase.com y abrí el proyecto.
--  2. En el menú de la izquierda, "SQL Editor".
--  3. Pegá TODO este archivo y dale "Run".
--  4. Abajo tiene que aparecer una tabla con tres columnas
--     (titulo / slug_viejo_50 / slug_nuevo_60) donde la columna de la
--     derecha no corta ninguna palabra.
-- ============================================================

-- La parte que arma el slug a partir del título sale del trigger y queda como
-- función propia: así se puede probar con un SELECT sin tener que insertar
-- una propiedad de verdad.
create or replace function propiedades_slug_base(titulo text, largo int default 60)
returns text
language plpgsql
immutable
as $$
declare
  base text;
begin
  base := lower(coalesce(titulo, 'propiedad'));
  base := translate(base,
    'áàäâãéèëêíìïîóòöôõúùüûñç',
    'aaaaaeeeeiiiiooooouuuunc');
  base := regexp_replace(base, '[^a-z0-9]+', '-', 'g');
  base := btrim(base, '-');

  if char_length(base) > largo then
    -- Si justo después del corte venía un guion, los primeros `largo`
    -- caracteres ya son palabras completas.
    if substr(base, largo + 1, 1) <> '-' then
      base := left(base, largo);
      -- Si no, se tira la última palabra (que quedó partida) completa.
      if strpos(base, '-') > 0 then
        base := left(base, char_length(base) - strpos(reverse(base), '-'));
      end if;
    else
      base := left(base, largo);
    end if;
  end if;

  base := btrim(base, '-');
  if base = '' then base := 'propiedad'; end if;
  return base;
end;
$$;

-- El trigger queda igual que antes en todo lo demás: solo calcula el slug si
-- llega vacío, y si ya existe uno igual le pega un sufijo numérico.
create or replace function propiedades_set_slug()
returns trigger
language plpgsql
as $$
declare
  base text;
  candidato text;
  n int := 0;
begin
  if new.slug is not null and btrim(new.slug) <> '' then
    return new;
  end if;

  base := propiedades_slug_base(new.titulo);

  candidato := base;
  while exists (select 1 from propiedades where slug = candidato and id <> new.id) loop
    n := n + 1;
    candidato := base || '-' || n;
  end loop;

  new.slug := candidato;
  return new;
end;
$$;

drop trigger if exists trg_propiedades_slug on propiedades;
create trigger trg_propiedades_slug
  before insert or update on propiedades
  for each row execute function propiedades_set_slug();

-- ⚠️ NO hay backfill a propósito: los slugs publicados se quedan como están.

-- Verificación: las propiedades cuyo slug actual quedó cortado, con el slug
-- que les habría tocado con la regla nueva. Tiene que ser la última consulta
-- del archivo, porque el editor de Supabase solo muestra el resultado de la
-- última.
select
  titulo,
  slug                                as slug_viejo_50,
  propiedades_slug_base(titulo)       as slug_nuevo_60
from propiedades
where publicada = true
  and char_length(slug) >= 49
order by titulo
limit 25;
