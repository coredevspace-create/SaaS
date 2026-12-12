-- ---------------------------------------------------------------------------
-- QUELLES MIGRATIONS SONT DÉJÀ PASSÉES ?
--
-- À coller dans l'éditeur SQL de Supabase (Dashboard → SQL Editor → Run).
-- Ne modifie RIEN : que des lectures de catalogue système.
--
-- Chaque ligne teste l'existence de L'OBJET QUE CETTE MIGRATION CRÉE — la
-- table, la colonne ou la fonction qui n'existe nulle part ailleurs. C'est
-- plus fiable qu'une table d'historique, qui peut avoir été remplie à la main.
--
-- Lecture du résultat : toute ligne « MANQUANTE » sera appliquée par
-- supabase/apply-pending.sql. Les trous au milieu ne sont pas un problème,
-- ce script-là rattrape n'importe quel état intermédiaire.
-- ---------------------------------------------------------------------------

select
  m.ordre,
  m.fichier,
  m.objet_teste,
  case when m.presente then 'appliquée'
       when m.presente is null then 'sans objet (pas de publication supabase_realtime)'
       else 'MANQUANTE' end as etat
from (
  values
    ( 1, '20261130000001_schema.sql',               'table moderation_logs',
          to_regclass('public.moderation_logs') is not null),
    ( 2, '20261130000002_rls_and_credits.sql',      'fonction refund_credits(uuid)',
          to_regproc('public.refund_credits') is not null),
    -- Seule ligne dont la réponse dépend de Supabase : sur un PostgreSQL nu,
    -- la publication n'existe pas et la migration est un no-op.
    ( 3, '20261130000003_realtime_render_jobs.sql', 'render_jobs dans la publication supabase_realtime',
          case when not exists (select 1 from pg_publication where pubname = 'supabase_realtime')
               then null
               else exists (select 1 from pg_publication_tables
                             where pubname = 'supabase_realtime'
                               and schemaname = 'public' and tablename = 'render_jobs')
          end),
    ( 4, '20261201000004_pipeline_tasks.sql',       'table pipeline_tasks',
          to_regclass('public.pipeline_tasks') is not null),
    ( 5, '20261201000005_render_time_ratios.sql',   'fonction render_time_ratios()',
          to_regproc('public.render_time_ratios') is not null),
    ( 6, '20261203000001_display_name.sql',         'handle_new_user() ne lit plus l''email',
          exists (select 1 from pg_proc
                   where proname = 'handle_new_user' and prosrc like '%given_name%')),
    ( 7, '20261204000001_affiliation_crm.sql',      'table prospect_events',
          to_regclass('public.prospect_events') is not null),
    ( 8, '20261205000001_import_abonnements.sql',   'colonne prospects.handle_normalized',
          exists (select 1 from information_schema.columns
                   where table_schema = 'public' and table_name = 'prospects'
                     and column_name = 'handle_normalized')),
    ( 9, '20261208000001_voices.sql',               'table voices',
          to_regclass('public.voices') is not null),
    (10, '20261209000001_characters_images.sql',    'table project_characters',
          to_regclass('public.project_characters') is not null),
    (11, '20261209000002_expiration.sql',           'fonction retention_days()',
          to_regproc('public.retention_days') is not null),
    (12, '20261209000003_catalogue_personnages.sql','table character_catalog',
          to_regclass('public.character_catalog') is not null),
    (13, '20261209000004_catalogue_depart.sql',     'les 12 personnages de départ',
          case when to_regclass('public.character_catalog') is null then false
               else coalesce((xpath('/row/c/text()',
                      query_to_xml('select count(*) as c from public.character_catalog',
                                   false, true, '')))[1]::text::bigint, 0) >= 12
          end),
    -- Pas une table ni une colonne : une migration qui ne fait que redéfinir
    -- une fonction. On cherche donc la marque qu'elle laisse DANS le corps de
    -- `reserve_credits` — l'appel à is_admin(), absent de la version d'avant.
    (14, '20261210000001_credits_admin.sql',        'reserve_credits() laisse passer l''administrateur',
          exists (select 1 from pg_proc
                   where proname = 'reserve_credits' and prosrc like '%is_admin()%')),
    -- Migration de DONNÉES : elle multiplie par 100 les crédits déjà écrits.
    -- Elle ne laisse donc rien de reconnaissable dans le schéma, sinon sa
    -- propre marque — c'est précisément à quoi sert `data_migrations`.
    (15, '20261210000002_credits_x100.sql',         'échelle ×100 des crédits (marque credits_x100)',
          case when to_regclass('public.data_migrations') is null then false
               else coalesce((xpath('/row/c/text()',
                      query_to_xml('select count(*) as c from public.data_migrations'
                                   || ' where name = ''credits_x100''',
                                   false, true, '')))[1]::text::bigint, 0) = 1
          end),
    (16, '20261210000003_catalogue_decors.sql',     'table set_catalog (bibliothèque de décors)',
          to_regclass('public.set_catalog') is not null),
    (17, '20261210000004_marge_abonnes.sql',        'fonction subscriber_costs() (marge par abonné)',
          exists (select 1 from pg_proc where proname = 'subscriber_costs')),
    (18, '20261212000001_personnages_tenues.sql',   'colonnes outfit/accessory/lashes/lipstick sur characters',
          exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'characters' and column_name = 'outfit'))
) as m(ordre, fichier, objet_teste, presente)
order by m.ordre;
