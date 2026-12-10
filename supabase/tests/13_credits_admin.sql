-- Crédits illimités pour le compte d'administration (migration 14).
--
-- Trois questions, et une seule réponse acceptable pour chacune :
--   1. un admin à zéro crédit lance un rendu → ça passe, et le registre de
--      crédits ne bouge pas d'une ligne ;
--   2. un utilisateur ordinaire à zéro crédit → refusé ;
--   3. un utilisateur ne peut pas se donner le rôle. Ce qu'un test SQL peut
--      prouver, et qui est exactement le point sensible : `is_admin()` ne lit
--      que `app_metadata` (écrivable par le seul rôle service) et ignore
--      `user_metadata`, que le client modifie lui-même avec
--      `supabase.auth.updateUser`.
\set QUIET 1
\pset tuples_only on
\pset format unaligned

begin;

create schema t;
grant usage on schema t to authenticated;
create function t.fails(p_sql text, p_code text, p_label text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'FAIL · ' || p_label || ' (aucune erreur)';
exception when others then
  return case when sqlstate = p_code then 'PASS · ' else 'FAIL · ' end || p_label
         || case when sqlstate = p_code then '' else ' (code ' || sqlstate || ' : ' || sqlerrm || ')' end;
end $$;
grant execute on function t.fails(text, text, text) to authenticated;

-- Symétrique de `t.fails` : « cet appel doit RÉUSSIR ». Sans elle, un
-- `request_render` qui échoue avorte la transaction, les assertions suivantes
-- ne produisent plus une ligne, et le fichier se termine en silence sur neuf
-- PASS — vert alors que la fonctionnalité n'existe pas. Vérifié : en retirant
-- la migration, c'est exactement ce qui se passait.
create temp table rendu (job_id uuid, credits integer, task_id uuid);
grant select on rendu to authenticated;
create function t.render(p_project uuid, p_label text) returns text
language plpgsql security definer as $$
declare j uuid; c integer; k uuid;
begin
  select job_id, credits, task_id into j, c, k from public.request_render(p_project);
  insert into rendu values (j, c, k);
  return 'PASS · ' || p_label;
exception when others then
  return 'FAIL · ' || p_label || ' (code ' || sqlstate || ' : ' || sqlerrm || ')';
end $$;
grant execute on function t.render(uuid, text) to authenticated;

insert into auth.users (id,email) values
  ('ad000000-0000-0000-0000-0000000000ad','admin@storybloc.test'),
  ('c0000000-0000-0000-0000-0000000000c0','client@storybloc.test');

-- Deux projets prêts à rendre pour l'admin, un pour le client. Même durée,
-- donc même coût : 60 s = 2 crédits (avant l'étape ×100).
insert into projects (id,user_id,idea,duration_s,tone,voice,status) values
  ('ad100000-0000-0000-0000-000000000001','ad000000-0000-0000-0000-0000000000ad','essai admin',60,'drole','g','storyboard'),
  ('ad200000-0000-0000-0000-000000000002','ad000000-0000-0000-0000-0000000000ad','qualité max admin',60,'drole','g','storyboard'),
  ('c0100000-0000-0000-0000-000000000001','c0000000-0000-0000-0000-0000000000c0','essai client',60,'drole','g','storyboard');
update projects set quality = true where id = 'ad200000-0000-0000-0000-000000000002';
insert into scripts (project_id,version,lines,model,audio_path) values
  ('ad100000-0000-0000-0000-000000000001',1,'[]','test','audio/a.mp3'),
  ('ad200000-0000-0000-0000-000000000002',1,'[]','test','audio/b.mp3'),
  ('c0100000-0000-0000-0000-000000000001',1,'[]','test','audio/c.mp3');

-- Aucun des deux comptes n'a jamais été crédité : les deux soldes sont à zéro.
select case when credit_balance('ad000000-0000-0000-0000-0000000000ad') = 0
             and credit_balance('c0000000-0000-0000-0000-0000000000c0') = 0
       then 'PASS' else 'FAIL' end || ' · les deux comptes partent à zéro crédit';

-- ---------- 3. le rôle vient du jeton, et d'une seule place ----------
set local role authenticated;

set local "request.jwt.claims" = '{"sub":"c0000000-0000-0000-0000-0000000000c0","role":"authenticated","app_metadata":{},"user_metadata":{}}';
select case when is_admin() = false then 'PASS' else 'FAIL' end
       || ' · un jeton ordinaire n''est pas admin';

-- Ce que le client PEUT écrire lui-même : user_metadata. Doit rester sans effet.
set local "request.jwt.claims" = '{"sub":"c0000000-0000-0000-0000-0000000000c0","role":"authenticated","app_metadata":{},"user_metadata":{"role":"admin"}}';
select case when is_admin() = false then 'PASS' else 'FAIL' end
       || ' · role=admin dans user_metadata (modifiable par le client) ne donne rien';

-- Un rôle posé à la racine du jeton non plus : seul app_metadata compte.
set local "request.jwt.claims" = '{"sub":"c0000000-0000-0000-0000-0000000000c0","role":"admin","app_metadata":{},"user_metadata":{}}';
select case when is_admin() = false then 'PASS' else 'FAIL' end
       || ' · role=admin à la racine du jeton ne donne rien';

-- Le jeton du rôle service (worker, webhooks Stripe) n'est pas « admin ».
set local "request.jwt.claims" = '{"role":"service_role"}';
select case when is_admin() = false then 'PASS' else 'FAIL' end
       || ' · le rôle service n''est pas administrateur';

-- La seule place qui compte.
set local "request.jwt.claims" = '{"sub":"ad000000-0000-0000-0000-0000000000ad","role":"authenticated","app_metadata":{"role":"admin"},"user_metadata":{}}';
select case when is_admin() = true then 'PASS' else 'FAIL' end
       || ' · role=admin dans app_metadata (rôle service seul) donne l''accès';

-- ---------- 2. un client à zéro crédit est refusé ----------
set local "request.jwt.claims" = '{"sub":"c0000000-0000-0000-0000-0000000000c0","role":"authenticated","app_metadata":{},"user_metadata":{"role":"admin"}}';
set local request.jwt.claim.sub = 'c0000000-0000-0000-0000-0000000000c0';
select t.fails($$select request_render('c0100000-0000-0000-0000-000000000001')$$, 'P0001',
               'client à zéro crédit : rendu refusé, même avec user_metadata.role=admin');
select case when count(*) = 0 then 'PASS' else 'FAIL' end
       || ' · le rendu refusé ne laisse aucun job' from render_jobs;
select case when (select status from projects where id='c0100000-0000-0000-0000-000000000001') = 'storyboard'
       then 'PASS' else 'FAIL' end || ' · le projet du client reste au storyboard';

-- ---------- 1. l'admin à zéro crédit passe, sans débit ----------
set local "request.jwt.claims" = '{"sub":"ad000000-0000-0000-0000-0000000000ad","role":"authenticated","app_metadata":{"role":"admin"},"user_metadata":{}}';
set local request.jwt.claim.sub = 'ad000000-0000-0000-0000-0000000000ad';

select t.render('ad100000-0000-0000-0000-000000000001',
                'admin à zéro crédit : le rendu est accepté');
select case when (select count(*) from rendu) = 1 and (select job_id from rendu) is not null
       then 'PASS' else 'FAIL' end || ' · un job de rendu a bien été créé';
select case when (select credits from rendu) = 0 then 'PASS' else 'FAIL' end
       || ' · le rendu de l''admin est annoncé à 0 crédit';
select case when (select task_id from rendu) is not null then 'PASS' else 'FAIL' end
       || ' · la tâche de rendu est bien mise en file';
select case when (select status from projects where id='ad100000-0000-0000-0000-000000000001') = 'rendering'
       then 'PASS' else 'FAIL' end || ' · le projet de l''admin passe en rendu';

-- Le point de tout l'exercice : le registre n'a pas bougé. On nomme les deux
-- comptes : d'autres fichiers de test laissent des lignes derrière eux, et un
-- `count(*)` nu mesurerait la base entière.
select case when count(*) = 0 then 'PASS' else 'FAIL' end
       || ' · aucune ligne écrite au registre de crédits (' || count(*)::text || ')'
  from credit_ledger
 where user_id = 'ad000000-0000-0000-0000-0000000000ad';
select case when credit_balance('ad000000-0000-0000-0000-0000000000ad') = 0
       then 'PASS' else 'FAIL' end || ' · le solde de l''admin est toujours 0, pas un faux solde géant';
select case when (select credits_charged from render_jobs where id = (select job_id from rendu)) = 0
       then 'PASS' else 'FAIL' end || ' · credits_charged = 0 sur le job de l''admin';

-- Le coût réel, lui, se verra : api_usage est écrite par le worker sans
-- regarder qui est l'utilisateur. Rien ne l'exclut de la table.
select case when count(*) = 0 then 'PASS' else 'FAIL' end
       || ' · aucune politique ni contrainte n''exempte l''admin d''api_usage'
  from pg_policies where tablename = 'api_usage' and qual like '%is_admin%' and cmd = 'INSERT';

-- La porte « qualité max réservée au Pro » n'est pas une affaire de crédits :
-- elle reste fermée pour l'admin aussi (son offre est 'free').
select t.fails($$select request_render('ad200000-0000-0000-0000-000000000002')$$, 'SB402',
               'la qualité max reste réservée à l''offre Pro, admin compris');

-- ---------- un rendu d'admin qui échoue ne rembourse rien ----------
reset role;
update pipeline_tasks set status = 'running', attempts = 2 where render_job_id = (select job_id from rendu);
select case when fail_task((select id from pipeline_tasks where render_job_id = (select job_id from rendu)),
                           'panne', true) = 'failed'
       then 'PASS' else 'FAIL' end || ' · le rendu de l''admin peut échouer définitivement';
select case when count(*) = 0 then 'PASS' else 'FAIL' end
       || ' · échec d''un rendu d''admin : toujours aucune ligne au registre (rien n''avait été débité)'
  from credit_ledger
 where user_id in ('ad000000-0000-0000-0000-0000000000ad',
                   'c0000000-0000-0000-0000-0000000000c0');

-- ---------- l'admin ne débite pas davantage un projet qui n'est pas le sien ----------
-- `request_render` passe par `_own_project` : l'admin n'obtient la gratuité
-- que sur SES projets. Sur celui du client, il reçoit un SB404 comme
-- n'importe qui — pas un rendu gratuit facturé à personne.
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"ad000000-0000-0000-0000-0000000000ad","role":"authenticated","app_metadata":{"role":"admin"},"user_metadata":{}}';
set local request.jwt.claim.sub = 'ad000000-0000-0000-0000-0000000000ad';
select t.fails($$select request_render('c0100000-0000-0000-0000-000000000001')$$, 'SB404',
               'l''admin ne lance pas le rendu du projet d''un client');

rollback;
