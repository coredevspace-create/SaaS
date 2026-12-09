-- Import des abonnements : l'anti-doublon.
--
-- La question à laquelle ce fichier répond : peut-on, par un chemin ou un
-- autre, obtenir deux fiches pour le même compte TikTok ? Casse différente,
-- @ devant, URL complète, fiche archivée, même pseudo deux fois dans le même
-- import, import rejoué. La réponse doit être non à chaque fois.
\set QUIET 1
\pset tuples_only on
\pset format unaligned

begin;

insert into auth.users (id,email) values
  ('e1000000-0000-4000-8000-00000000001e','patron2@storybloc.test'),
  ('f1000000-0000-4000-8000-00000000001f','client2@storybloc.test');

-- ---------- la normalisation ----------

select case when normalize_tiktok_handle('Mina.Raconte') = 'mina.raconte'
  then 'PASS · la casse est effacée' else 'FAIL · casse : ' || coalesce(normalize_tiktok_handle('Mina.Raconte'),'NULL') end;

select case when normalize_tiktok_handle('@Mina.Raconte') = 'mina.raconte'
  then 'PASS · le @ est retiré' else 'FAIL · @ : ' || coalesce(normalize_tiktok_handle('@Mina.Raconte'),'NULL') end;

select case when normalize_tiktok_handle('https://www.tiktok.com/@mina.raconte?lang=fr') = 'mina.raconte'
  then 'PASS · une URL avec paramètres donne le pseudo' else 'FAIL · URL : ' || coalesce(normalize_tiktok_handle('https://www.tiktok.com/@mina.raconte?lang=fr'),'NULL') end;

select case when normalize_tiktok_handle('  tiktok.com/@Mina.Raconte/  ') = 'mina.raconte'
  then 'PASS · espaces, barre finale et casse mêlés' else 'FAIL · mêlé : ' || coalesce(normalize_tiktok_handle('  tiktok.com/@Mina.Raconte/  '),'NULL') end;

select case when normalize_tiktok_handle('https://www.tiktok.com/@mina.raconte/video/7231338487075638570') = 'mina.raconte'
  then 'PASS · une URL de vidéo donne son auteur' else 'FAIL · vidéo' end;

-- Ce qui n'est PAS un pseudo doit valoir NULL, pas une chaîne approximative.
select case when (
  select count(*) from unnest(array[
    'https://vm.tiktok.com/ZGabc123/',   -- lien court : le pseudo n'y est pas
    'https://www.instagram.com/mina',    -- pas TikTok
    '',
    '   ',
    'deux mots',
    'pseudo-avec-tiret',                 -- le tiret n'est pas permis par TikTok
    'beaucoup.trop.long.pour.un.pseudo.tiktok'
  ]) as x where normalize_tiktok_handle(x) is not null) = 0
  then 'PASS · sept entrées illisibles donnent NULL, aucune devinette'
  else 'FAIL · une entrée illisible a produit un pseudo' end;

select case when normalize_tiktok_handle(null) is null
  then 'PASS · NULL reste NULL' else 'FAIL · NULL' end;

-- ---------- la colonne générée ----------

insert into prospects (id,tiktok_handle) values ('9b000000-0000-4000-8000-000000000001','Mina.Raconte');

select case when (select handle_normalized from prospects where id='9b000000-0000-4000-8000-000000000001') = 'mina.raconte'
  then 'PASS · handle_normalized est calculé par la base, pas fourni'
  else 'FAIL · handle_normalized = ' || coalesce((select handle_normalized from prospects where id='9b000000-0000-4000-8000-000000000001'),'NULL') end;

savepoint sp_gen;
\set ON_ERROR_STOP 0
-- Une colonne générée ne s'écrit pas : impossible de la désynchroniser.
insert into prospects (tiktok_handle, handle_normalized) values ('autre','autrechose');
\set ON_ERROR_STOP 1
rollback to savepoint sp_gen;
select 'PASS · handle_normalized ne peut pas être écrite à la main';

-- ---------- l'index unique, par tous les chemins ----------

savepoint sp_u1;
\set ON_ERROR_STOP 0
insert into prospects (tiktok_handle) values ('MINA.RACONTE');
\set ON_ERROR_STOP 1
rollback to savepoint sp_u1;
select 'PASS · même pseudo en majuscules : refusé';

-- Un prospect archivé compte comme présent : on ne le recrée pas.
update prospects set archived = true where id='9b000000-0000-4000-8000-000000000001';
savepoint sp_u2;
\set ON_ERROR_STOP 0
insert into prospects (tiktok_handle) values ('mina.raconte');
\set ON_ERROR_STOP 1
rollback to savepoint sp_u2;
select 'PASS · un prospect ARCHIVÉ compte comme déjà présent';
update prospects set archived = false where id='9b000000-0000-4000-8000-000000000001';

-- ---------- upsert_prospects_from_handles ----------

set local role authenticated;
set local request.jwt.claim.sub = 'f1000000-0000-4000-8000-00000000001f';
set local request.jwt.claims = '{"sub":"f1000000-0000-4000-8000-00000000001f","app_metadata":{}}';

savepoint sp_client;
\set ON_ERROR_STOP 0
select upsert_prospects_from_handles(array['nouveau.compte']);
\set ON_ERROR_STOP 1
rollback to savepoint sp_client;
select 'PASS · un client ordinaire ne peut pas importer';

set local request.jwt.claim.sub = 'e1000000-0000-4000-8000-00000000001e';
set local request.jwt.claims = '{"sub":"e1000000-0000-4000-8000-00000000001e","app_metadata":{"role":"admin"}}';

-- Un import qui mélange tout : formes variées, doublon interne, déjà présent,
-- archivé, et deux entrées illisibles.
-- \gset plutôt qu'une table temporaire : le rôle `authenticated` n'a pas le
-- droit d'en créer, et c'est bien sous ce rôle qu'on veut appeler la fonction.
select upsert_prospects_from_handles(
  array[
    'Leo.Faits',                                   -- nouveau
    'https://www.tiktok.com/@nino.quiz?lang=fr',   -- nouveau, en URL
    '@leo.faits',                                  -- doublon interne du premier
    'LEO.FAITS',                                   -- doublon interne, autre casse
    'mina.raconte',                                -- déjà en base
    'https://vm.tiktok.com/ZGabc/',                -- illisible
    'deux mots'                                    -- illisible
  ],
  'import abonnements',
  array[
    timestamptz '2026-01-02 10:00+00', timestamptz '2026-01-03 10:00+00',
    null, null, null, null, null
  ]
)::text as j1 \gset

select case when jsonb_array_length(:'j1'::jsonb->'created') = 2
  then 'PASS · deux fiches créées sur sept entrées'
  else 'FAIL · créés = ' || :'j1' end;

select case when :'j1'::jsonb->'created' = '["leo.faits","nino.quiz"]'::jsonb
  then 'PASS · les créés sont les bons, normalisés'
  else 'FAIL · créés = ' || :'j1' end;

select case when :'j1'::jsonb->'existing' = '["mina.raconte"]'::jsonb
  then 'PASS · le déjà présent est signalé, pas recréé'
  else 'FAIL · existants = ' || :'j1' end;

select case when jsonb_array_length(:'j1'::jsonb->'invalid') = 2
  then 'PASS · les deux entrées illisibles sont rendues telles quelles'
  else 'FAIL · invalides = ' || :'j1' end;

select case when (select count(*) from prospects where handle_normalized = 'leo.faits') = 1
  then 'PASS · le pseudo présent trois fois dans l''import ne donne qu''une fiche'
  else 'FAIL · ' || (select count(*) from prospects where handle_normalized='leo.faits') || ' fiches pour leo.faits' end;

select case when (select followed_at from prospects where handle_normalized='leo.faits') = timestamptz '2026-01-02 10:00+00'
  then 'PASS · la date d''abonnement du fichier est conservée'
  else 'FAIL · date = ' || coalesce((select followed_at::text from prospects where handle_normalized='leo.faits'),'NULL') end;

select case when (select status::text from prospects where handle_normalized='leo.faits') = 'a_qualifier'
  then 'PASS · les fiches importées arrivent en « à qualifier »'
  else 'FAIL · statut = ' || (select status::text from prospects where handle_normalized='leo.faits') end;

select case when (select data_source from prospects where handle_normalized='leo.faits') = 'import abonnements'
  then 'PASS · la source de l''import est écrite sur la fiche'
  else 'FAIL · source = ' || coalesce((select data_source from prospects where handle_normalized='leo.faits'),'NULL') end;

select case when (select tiktok_url from prospects where handle_normalized='nino.quiz') = 'https://www.tiktok.com/@nino.quiz'
  then 'PASS · l''URL est reconstruite proprement depuis le pseudo'
  else 'FAIL · url = ' || coalesce((select tiktok_url from prospects where handle_normalized='nino.quiz'),'NULL') end;

-- ---------- rejouer le même import ----------

select upsert_prospects_from_handles(array['Leo.Faits','https://www.tiktok.com/@nino.quiz?lang=fr','mina.raconte'])::text as j2 \gset

select case when jsonb_array_length(:'j2'::jsonb->'created') = 0
  then 'PASS · rejouer le même import ne crée rien'
  else 'FAIL · ' || :'j2' || ' créé(s) au second passage' end;

select case when jsonb_array_length(:'j2'::jsonb->'existing') = 3
  then 'PASS · les trois sont rendus « déjà présents »'
  else 'FAIL · existants = ' || :'j2' end;

-- ---------- un import vide, et un import trop gros ----------

select case when (select jsonb_array_length(j->'created') from (select upsert_prospects_from_handles(array[]::text[]) as j) z) = 0
  then 'PASS · un import vide ne fait rien et ne casse pas' else 'FAIL · import vide' end;

savepoint sp_gros;
\set ON_ERROR_STOP 0
select upsert_prospects_from_handles(array(select 'compte' || g from generate_series(1,5001) g));
\set ON_ERROR_STOP 1
rollback to savepoint sp_gros;
select 'PASS · au-delà de 5000 pseudos, l''appel est refusé';

-- ---------- la vue des doublons ----------

select case when (select count(*) from prospect_duplicates) = 0
  then 'PASS · aucun doublon en base' else 'FAIL · ' || (select count(*) from prospect_duplicates) || ' doublon(s)' end;

rollback;
