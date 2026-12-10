-- La marge par abonné : ce que `subscriber_costs()` rassemble, et surtout ce
-- qu'elle refuse de montrer.
--
-- Trois pièges sont vérifiés ici et nulle part ailleurs :
--
--   1. L'ADMINISTRATEUR EST EXCLU. Il a des crédits illimités : le garder
--      ferait plonger la marge moyenne pour une raison étrangère au produit.
--      Son coût reste lisible, mais par `admin_costs()`, séparément.
--
--   2. LA FENÊTRE EST GLISSANTE. Une ligne de coût plus vieille que `days`
--      ne compte pas. Sans ce test, une fonction qui ignorerait l'argument
--      passerait tous les autres.
--
--   3. UN NON-ADMINISTRATEUR NE VOIT RIEN. Les deux fonctions sont
--      `security definer` : sans le `where is_admin()`, elles livreraient le
--      coût de tous les comptes à n'importe quel utilisateur connecté.
\set ON_ERROR_STOP 0
\set QUIET 1
\pset tuples_only on
\pset format unaligned

begin;

create schema t;

-- ---------- trois comptes : un abonné, un autre abonné, un administrateur --
insert into auth.users (id, email, raw_app_meta_data) values
  ('a1000000-0000-0000-0000-0000000000a1', 'abonne1@storybloc.test', '{}'::jsonb),
  ('a2000000-0000-0000-0000-0000000000a2', 'abonne2@storybloc.test', '{}'::jsonb),
  ('a9000000-0000-0000-0000-0000000000a9', 'patron@storybloc.test',  '{"role":"admin"}'::jsonb);

update profiles set plan = 'pro'      where id = 'a1000000-0000-0000-0000-0000000000a1';
update profiles set plan = 'starter'  where id = 'a2000000-0000-0000-0000-0000000000a2';

select case when is_admin_user('a9000000-0000-0000-0000-0000000000a9')
            and not is_admin_user('a1000000-0000-0000-0000-0000000000a1')
       then 'PASS' else 'FAIL' end || ' · is_admin_user lit le rôle d''un AUTRE compte que l''appelant';

-- ---------- des coûts, par métier ----------
insert into api_usage (user_id, provider, model, units, cost_eur) values
  ('a1000000-0000-0000-0000-0000000000a1', 'openai',     'gpt-6.2-sol',       1200, 0.03000),
  ('a1000000-0000-0000-0000-0000000000a1', 'anthropic',  'claude-sonnet-5-5', 9000, 0.07000),
  ('a1000000-0000-0000-0000-0000000000a1', 'elevenlabs', 'eleven_multilingual_v2', 1024, 0.07500),
  ('a1000000-0000-0000-0000-0000000000a1', 'render',     'remotion-local',      60, 0.02700),
  ('a2000000-0000-0000-0000-0000000000a2', 'openai',     'gpt-6.2-sol',        600, 0.01500),
  ('a9000000-0000-0000-0000-0000000000a9', 'anthropic',  'claude-opus-5-5',  20000, 0.40000);

-- Une ligne hors fenêtre : 90 jours en arrière, pour le piège n° 2.
insert into api_usage (user_id, provider, model, units, cost_eur, created_at) values
  ('a1000000-0000-0000-0000-0000000000a1', 'render', 'remotion-local', 60, 9.99000, now() - interval '90 days');

-- ---------- des rendus et des débits de crédits ----------
insert into projects (id, user_id, idea, duration_s, tone, voice, status) values
  ('a1100000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-0000000000a1', 'une histoire', 60, 'drole', 'g', 'ready'),
  ('a9100000-0000-0000-0000-000000000001', 'a9000000-0000-0000-0000-0000000000a9', 'essai patron', 60, 'drole', 'g', 'ready');
insert into render_jobs (id, project_id, stage) values
  ('a1200000-0000-0000-0000-000000000001', 'a1100000-0000-0000-0000-000000000001', 'done'),
  ('a9200000-0000-0000-0000-000000000001', 'a9100000-0000-0000-0000-000000000001', 'done');
insert into credit_ledger (user_id, delta, reason) values
  ('a1000000-0000-0000-0000-0000000000a1', 10000, 'subscription'),
  ('a1000000-0000-0000-0000-0000000000a1',  -200, 'reserve'),
  ('a1000000-0000-0000-0000-0000000000a1',  -200, 'reserve'),
  ('a1000000-0000-0000-0000-0000000000a1',   200, 'refund');

-- ---------- lecture par l'administrateur ----------
set local request.jwt.claims = '{"sub":"a9000000-0000-0000-0000-0000000000a9","app_metadata":{"role":"admin"}}';

-- On compte les comptes de CE fichier et pas toutes les lignes : les tests
-- en `.sh` laissent des données derrière eux, un total global serait un test
-- fragile qui dirait autre chose que ce qu'il annonce.
select case when (select count(*) from subscriber_costs(30)
                  where user_id in ('a1000000-0000-0000-0000-0000000000a1',
                                    'a2000000-0000-0000-0000-0000000000a2',
                                    'a9000000-0000-0000-0000-0000000000a9')) = 2
       then 'PASS' else 'FAIL' end || ' · les deux abonnés sont listés, l''administrateur exclu';

select case when (select count(*) from subscriber_costs(30)
                  where user_id = 'a9000000-0000-0000-0000-0000000000a9') = 0
       then 'PASS' else 'FAIL' end || ' · le compte administrateur n''apparaît dans aucune ligne';

select case when (select round(cost_total, 5) from subscriber_costs(30)
                  where user_id = 'a1000000-0000-0000-0000-0000000000a1') = 0.20200
       then 'PASS' else 'FAIL' end || ' · coût total de l''abonné : 0,202 € (la ligne vieille de 90 jours est hors fenêtre)';

select case when (select round(cost_writing, 5) from subscriber_costs(30)
                  where user_id = 'a1000000-0000-0000-0000-0000000000a1') = 0.03000
            and (select round(cost_staging, 5) from subscriber_costs(30)
                  where user_id = 'a1000000-0000-0000-0000-0000000000a1') = 0.07000
            and (select round(cost_voice, 5) from subscriber_costs(30)
                  where user_id = 'a1000000-0000-0000-0000-0000000000a1') = 0.07500
            and (select round(cost_render, 5) from subscriber_costs(30)
                  where user_id = 'a1000000-0000-0000-0000-0000000000a1') = 0.02700
       then 'PASS' else 'FAIL' end || ' · écriture, mise en scène, voix et rendu sont séparés';

-- Le piège n° 2 : la même fonction sur 120 jours ramasse la vieille ligne.
select case when (select round(cost_total, 5) from subscriber_costs(120)
                  where user_id = 'a1000000-0000-0000-0000-0000000000a1') = 10.19200
       then 'PASS' else 'FAIL' end || ' · sur 120 jours, la vieille ligne compte : la fenêtre est bien glissante';

select case when (select videos from subscriber_costs(30)
                  where user_id = 'a1000000-0000-0000-0000-0000000000a1') = 1
       then 'PASS' else 'FAIL' end || ' · une vidéo terminée comptée pour l''abonné';

select case when (select credits_spent from subscriber_costs(30)
                  where user_id = 'a1000000-0000-0000-0000-0000000000a1') = 200
       then 'PASS' else 'FAIL' end || ' · 200 + 200 réservés moins 200 remboursés = 200 crédits dépensés';

select case when (select plan from subscriber_costs(30)
                  where user_id = 'a1000000-0000-0000-0000-0000000000a1') = 'pro'
       then 'PASS' else 'FAIL' end || ' · l''offre remonte avec la ligne (le prix, lui, reste dans le code)';

-- Un compte sans aucune activité sur la fenêtre n'apprend rien : il est tu.
insert into auth.users (id, email) values ('a3000000-0000-0000-0000-0000000000a3', 'dormeur@storybloc.test');
select case when (select count(*) from subscriber_costs(30)
                  where user_id = 'a3000000-0000-0000-0000-0000000000a3') = 0
       then 'PASS' else 'FAIL' end || ' · un compte sans coût, sans rendu et sans débit n''est pas listé';

-- ---------- le coût de l'administrateur, visible mais à part ----------
select case when (select round(cost_total, 5) from admin_costs(30)) = 0.40000
            and (select videos from admin_costs(30)) = 1
       then 'PASS' else 'FAIL' end || ' · admin_costs rend le coût et les vidéos des administrateurs';

-- ---------- un compte supprimé disparaît ----------
update profiles set deleted_at = now() where id = 'a2000000-0000-0000-0000-0000000000a2';
select case when (select count(*) from subscriber_costs(30)
                  where user_id = 'a2000000-0000-0000-0000-0000000000a2') = 0
       then 'PASS' else 'FAIL' end || ' · un compte supprimé n''est plus compté dans la marge';

-- ---------- lecture par un simple utilisateur ----------
set local request.jwt.claims = '{"sub":"a1000000-0000-0000-0000-0000000000a1","app_metadata":{}}';

select case when (select count(*) from subscriber_costs(30)) = 0
       then 'PASS' else 'FAIL' end || ' · un utilisateur ordinaire ne voit aucune ligne de coût';
select case when (select count(*) from admin_costs(30)) = 0
       then 'PASS' else 'FAIL' end || ' · un utilisateur ordinaire ne voit pas non plus le coût des administrateurs';

rollback;
