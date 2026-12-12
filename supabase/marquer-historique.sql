-- ---------------------------------------------------------------------------
-- DIRE À LA CLI SUPABASE QUE LES 16 MIGRATIONS SONT DÉJÀ PASSÉES
--
-- À lancer UNE SEULE FOIS, dans l'éditeur SQL, APRÈS apply-pending.sql et
-- AVANT que GitHub Actions ne pousse quoi que ce soit.
--
-- POURQUOI. `supabase db push` compare supabase/migrations/ à la table
-- supabase_migrations.schema_migrations et rejoue tout ce qui n'y figure pas.
-- Les migrations ayant été appliquées à la main dans l'éditeur SQL, cette
-- table est vide : au premier passage, l'action essaierait de rejouer les 16
-- fichiers et tomberait sur « type plan_tier already exists ». Ce script
-- enregistre l'historique sans rejouer une ligne de SQL — c'est exactement ce
-- que fait `supabase migration repair --status applied`, en SQL, pour ne pas
-- avoir besoin de la CLI en local.
--
-- CE QU'IL NE FAIT PAS. Il ne crée, ne modifie et ne supprime aucun objet du
-- schéma `public`. Il n'écrit que dans la table d'historique de la CLI.
--
-- La définition de la table est celle que la CLI crée elle-même (vérifié avec
-- supabase 3.5.0 : version text primary key, statements text[], name text).
-- `on conflict do nothing` : rejouable, et n'écrase pas un enregistrement
-- qu'un `migration repair` aurait déjà posé.
-- ---------------------------------------------------------------------------

begin;

create schema if not exists supabase_migrations;

create table if not exists supabase_migrations.schema_migrations (
  version    text not null primary key,
  statements text[],
  name       text
);

insert into supabase_migrations.schema_migrations (version, name) values
  ('20261130000001', 'schema'),
  ('20261130000002', 'rls_and_credits'),
  ('20261130000003', 'realtime_render_jobs'),
  ('20261201000004', 'pipeline_tasks'),
  ('20261201000005', 'render_time_ratios'),
  ('20261203000001', 'display_name'),
  ('20261204000001', 'affiliation_crm'),
  ('20261205000001', 'import_abonnements'),
  ('20261208000001', 'voices'),
  ('20261209000001', 'characters_images'),
  ('20261209000002', 'expiration'),
  ('20261209000003', 'catalogue_personnages'),
  ('20261209000004', 'catalogue_depart'),
  ('20261210000001', 'credits_admin'),
  ('20261210000002', 'credits_x100'),
  ('20261210000003', 'catalogue_decors'),
  ('20261210000004', 'marge_abonnes')
on conflict (version) do nothing;

-- Ce que la CLI verra au prochain `supabase db push` : ces 17 lignes, donc
-- rien à rejouer parmi elles. Les migrations écrites APRÈS (la première est
-- 20261212000001_personnages_tenues.sql) ne sont pas marquées ici : c'est la
-- CLI qui les applique, par le workflow migrations.yml. Vérification :
--   select version, name from supabase_migrations.schema_migrations order by version;

commit;
