-- pgTAP : render_time_ratios() rend l'agrégat à tout le monde, et rien d'autre.
--
-- Le point à prouver est double :
--   1. un utilisateur SANS aucun rendu obtient quand même les quantiles — c'est
--      tout l'intérêt de la fonction, un nouvel inscrit est précisément celui
--      qui n'a pas d'historique ;
--   2. ce même utilisateur ne peut toujours lire AUCUN job d'un autre compte.
--      Une fonction security definer qui fuite des lignes serait pire que pas
--      de fonction du tout.
\set QUIET 1
\pset tuples_only on
\pset format unaligned

create extension if not exists pgtap;

begin;
select plan(11);

-- ---- jeu d'essai : deux comptes, des rendus seulement chez Bob ----
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-00000000000a', 'alice-ratios@storybloc.test'),
  ('b0000000-0000-0000-0000-00000000000b', 'bob-ratios@storybloc.test');

insert into projects (id, user_id, idea, duration_s, tone, voice) values
  ('a1000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000a', 'projet alice', 60, 'drole', 'g'),
  ('b1000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-00000000000b', 'projet bob 1', 60, 'drole', 'g'),
  ('b1000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-00000000000b', 'projet bob 2', 30, 'drole', 'g');

-- Six rendus chez Bob : ratios 3,0 à 5,5 s de rendu par seconde de vidéo.
insert into render_jobs (project_id, stage, progress, started_at, finished_at)
select p, 'done', 100, now() - make_interval(secs => s), now() - make_interval(secs => s - d)
from (values
  ('b1000000-0000-0000-0000-000000000001'::uuid, 1000, 180.0),
  ('b1000000-0000-0000-0000-000000000001'::uuid,  900, 198.0),
  ('b1000000-0000-0000-0000-000000000001'::uuid,  800, 210.0),
  ('b1000000-0000-0000-0000-000000000002'::uuid,  700,  96.0),
  ('b1000000-0000-0000-0000-000000000002'::uuid,  600, 105.0),
  ('b1000000-0000-0000-0000-000000000001'::uuid,  500, 330.0)
) as v(p, s, d);

-- Bruit à exclure : un job bloqué de 2 h, et un job encore en cours.
insert into render_jobs (project_id, stage, progress, started_at, finished_at) values
  ('b1000000-0000-0000-0000-000000000001', 'done', 100, now() - interval '3 hours', now() - interval '1 hour'),
  ('b1000000-0000-0000-0000-000000000001', 'render', 40, now() - interval '2 minutes', null);

-- ---- 1. l'agrégat est correct côté propriétaire des données ----
select is((select n from render_time_ratios()), 6,
  'seuls les 6 rendus valides sont comptés (job bloqué et job en cours exclus)');
select cmp_ok((select p50 from render_time_ratios()), '>', 3.0::numeric,
  'le p50 dépasse le ratio le plus bas');
select cmp_ok((select p50 from render_time_ratios()), '<', (select p90 from render_time_ratios()),
  'le p50 est inférieur au p90');
select cmp_ok((select p90 from render_time_ratios()), '<=', 5.5::numeric,
  'le p90 ne dépasse pas le ratio le plus haut observé');

-- ---- 2. Alice n'a AUCUN rendu, et obtient quand même l'agrégat ----
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-00000000000a';

select is((select count(*)::int from render_jobs), 0,
  'Alice ne voit directement aucun job : la RLS tient');
select is((select count(*)::int from projects), 1,
  'Alice ne voit que son propre projet');
select is((select n from render_time_ratios()), 6,
  'Alice obtient l’agrégat alors qu’elle n’a jamais rendu — c’est le but');
select ok((select p50 from render_time_ratios()) > 0,
  'et le quantile est exploitable, pas nul');

-- ---- 3. la fonction ne doit rien laisser filtrer d'individuel ----
reset role;

-- Le type de retour EST le contrat de confidentialité : trois nombres, aucun
-- identifiant, aucun horodatage. Si quelqu'un y ajoute une colonne un jour,
-- ce test tombe.
select is(
  pg_get_function_result('render_time_ratios()'::regprocedure),
  'TABLE(p50 numeric, p90 numeric, n integer)',
  'la fonction ne renvoie que p50, p90 et n');

-- security definer sans search_path figé est une faille classique : un schéma
-- créé par l'appelant détournerait render_jobs et ferait lire au propriétaire
-- des tables qu'il ne devrait pas lire.
select ok(
  (select prosecdef from pg_proc where proname = 'render_time_ratios'),
  'la fonction est bien security definer');
select ok(
  (select proconfig from pg_proc where proname = 'render_time_ratios') @> array['search_path=public'],
  'et son search_path est figé');

select * from finish();
rollback;
