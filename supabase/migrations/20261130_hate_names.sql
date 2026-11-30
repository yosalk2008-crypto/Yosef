-- Name block for Nazi words, the N-word, racist slurs and hateful public figures (user's wish, 30.11.2026).
-- Same patterns as lib/data/hassnamen.ts. Ordinary swear words stay allowed.
create or replace function public.name_is_hateful(p_name text) returns boolean
language sql immutable set search_path = '' as $$
  with f as (
    select
      regexp_replace(
        translate(replace(replace(replace(replace(lower(p_name), 'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss'), '01345@$7', 'oieasast'),
        '[^a-z]', '', 'g') as l,
      regexp_replace(lower(p_name), '[^a-z0-9]', '', 'g') as d
  )
  select exists (select 1 from f, unnest(array['hitler', 'nazi(?![mrfl])', 'siegheil', 'heilh', 'hakenkreuz', 'swastika', 'gestapo', 'waffenss', 'nsdap', 'reichsfuehrer', 'fuehrer', 'fuhrer', 'holocaust', 'auschwitz', 'gaskammer', 'zyklonb', 'endloesung', 'untermensch', 'arier', 'whitepower', 'whitepride', 'kukluxklan', 'kkk', 'judenraus', 'judensau', 'sieghei', 'n+i+g{2,}', 'nigg', 'n+e+g+e+r', 'negro', 'kanake', 'kanacke', 'zigeuner', 'bimbo', 'schlitzauge', 'kameltreiber', 'polacke', 'musel', 'kike', 'chink', 'wetback', 'sandnig', 'himmler', 'goebbels', 'goering', 'mengele', 'eichmann', 'heydrich', 'mussolini', 'stalin(?!grad)', 'polpot', 'breivik', 'binladen', 'baghdadi', 'zarqawi']) p where f.l ~ p)
      or exists (select 1 from f, unnest(array['1488', 'hh88', '88hh', '14words']) p where f.d ~ p)
$$;

drop policy "anyone can add today's score" on public.scores;
create policy "anyone can add today's score" on public.scores for insert to anon, authenticated
  with check (day between current_date - 1 and current_date + 1 and not public.name_is_hateful(name));

-- earlier wish: the renamed player is called "manuellsen nrw"
update public.scores set name = 'manuellsen nrw' where name = 'manuellsen';
