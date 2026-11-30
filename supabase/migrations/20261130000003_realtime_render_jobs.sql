-- Temps réel sur l'avancement des rendus (§4 : « suivi en temps réel »).
--
-- Supabase Realtime ne diffuse que les tables de la publication
-- `supabase_realtime`, et aucune migration ne l'ajoutait : l'écran « Rendu en
-- cours » n'aurait jamais reçu un seul événement. Les changements diffusés
-- passent par la RLS (`render_jobs_read`) : un utilisateur ne reçoit que les
-- jobs de ses propres projets.
--
-- La publication n'existe que sur un projet Supabase : on ne l'exige pas,
-- pour que les migrations rejouent sur le Postgres nu des tests.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'render_jobs'
     ) then
    alter publication supabase_realtime add table public.render_jobs;
  end if;
end $$;
