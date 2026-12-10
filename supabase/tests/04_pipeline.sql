-- File de tâches du pipeline (migration 4) : les demandes faites au nom de
-- l'utilisateur, et le cycle de vie côté worker.
\set QUIET 1
\pset tuples_only on
\pset format unaligned

begin;

-- Assertion « cet appel doit échouer avec tel code » sans avorter la
-- transaction : l'appel est fait dans un bloc qui attrape l'erreur.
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

insert into auth.users (id,email) values
  ('a0000000-0000-0000-0000-00000000000a','alice@pipe.test'),
  ('b0000000-0000-0000-0000-00000000000b','bob@pipe.test');
insert into projects (id,user_id,idea,duration_s,tone,voice,status) values
  ('a1000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-00000000000a','idée alice',60,'drole','g','draft'),
  ('a2000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-00000000000a','storyboard prêt',60,'drole','g','storyboard'),
  ('a3000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-00000000000a','qualité max',60,'drole','g','storyboard');
update projects set quality = true where id = 'a3000000-0000-0000-0000-000000000003';
insert into scripts (project_id,version,lines,model,audio_path) values
  ('a2000000-0000-0000-0000-000000000002',1,'[]','test','audio/x.mp3'),
  ('a3000000-0000-0000-0000-000000000003',1,'[]','test','audio/y.mp3');
insert into shots (id,project_id,idx,start_ms,end_ms,spec) values
  ('a2500000-0000-0000-0000-000000000001','a2000000-0000-0000-0000-000000000002',0,0,1000,'{}');

set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-00000000000a';

-- Storyboard
select case when request_storyboard('a1000000-0000-0000-0000-000000000001','{"quality":false}') is not null
       then 'PASS' else 'FAIL' end || ' · Alice met en file le storyboard de son projet';
select case when (select status from projects where id='a1000000-0000-0000-0000-000000000001')='scripting'
       then 'PASS' else 'FAIL' end || ' · le projet passe en écriture';
select request_storyboard('a1000000-0000-0000-0000-000000000001','{}');
select case when count(*)=1 then 'PASS' else 'FAIL' end || ' · un double clic ne crée pas deux tâches'
  from pipeline_tasks where project_id='a1000000-0000-0000-0000-000000000001';
select case when count(*)=1 then 'PASS' else 'FAIL' end || ' · Alice lit l''état de sa tâche (RLS)' from pipeline_tasks;

-- Rendu : crédits insuffisants → rien n'est créé.
select t.fails($$select request_render('a2000000-0000-0000-0000-000000000002')$$, 'P0001', 'rendu refusé sans crédits');
select case when count(*)=0 then 'PASS' else 'FAIL' end || ' · un rendu refusé ne laisse aucun job' from render_jobs;
select t.fails($$select request_render('a3000000-0000-0000-0000-000000000003')$$, 'SB402', 'qualité max refusée hors offre Pro');

-- Régénérations : 5 puis refus.
select request_scene_regeneration('a2000000-0000-0000-0000-000000000002','a2500000-0000-0000-0000-000000000001');
reset role;
-- Le worker termine la tâche, sinon l'index « une seule active » renvoie la même.
update pipeline_tasks set status='done' where kind='regenerate_scene';
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-00000000000a';
select request_scene_regeneration('a2000000-0000-0000-0000-000000000002','a2500000-0000-0000-0000-000000000001');
reset role; update pipeline_tasks set status='done' where kind='regenerate_scene'; set local role authenticated; set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-00000000000a';
select request_scene_regeneration('a2000000-0000-0000-0000-000000000002','a2500000-0000-0000-0000-000000000001');
reset role; update pipeline_tasks set status='done' where kind='regenerate_scene'; set local role authenticated; set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-00000000000a';
select request_scene_regeneration('a2000000-0000-0000-0000-000000000002','a2500000-0000-0000-0000-000000000001');
reset role; update pipeline_tasks set status='done' where kind='regenerate_scene'; set local role authenticated; set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-00000000000a';
select request_scene_regeneration('a2000000-0000-0000-0000-000000000002','a2500000-0000-0000-0000-000000000001');
select case when (select regenerations from projects where id='a2000000-0000-0000-0000-000000000002')=5
       then 'PASS' else 'FAIL' end || ' · 5 régénérations comptées';
select t.fails($$select request_scene_regeneration('a2000000-0000-0000-0000-000000000002','a2500000-0000-0000-0000-000000000001')$$, 'SB429', 'la 6e régénération est refusée');

-- Bob ne peut rien demander sur les projets d'Alice.
set local request.jwt.claim.sub = 'b0000000-0000-0000-0000-00000000000b';
select t.fails($$select request_storyboard('a2000000-0000-0000-0000-000000000002')$$, 'SB404', 'Bob ne lance pas le storyboard d''Alice');
select t.fails($$select request_render('a2000000-0000-0000-0000-000000000002')$$, 'SB404', 'Bob ne lance pas le rendu d''Alice');
select case when count(*)=0 then 'PASS' else 'FAIL' end || ' · Bob ne voit pas les tâches d''Alice' from pipeline_tasks;
select t.fails($$select * from claim_task('pirate')$$, '42501', 'un client ne peut pas prendre une tâche');

-- Rendu payé : job + réservation + tâche, ensemble.
reset role;
insert into credit_ledger (user_id,delta,reason) values ('a0000000-0000-0000-0000-00000000000a',1000,'pack');
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-00000000000a';
create temp table r on commit drop as select * from request_render('a2000000-0000-0000-0000-000000000002');
select case when (select credits from r)=200 and credit_balance('a0000000-0000-0000-0000-00000000000a')=800
       then 'PASS' else 'FAIL' end || ' · le rendu réserve 200 crédits';
select case when (select status from projects where id='a2000000-0000-0000-0000-000000000002')='rendering'
       then 'PASS' else 'FAIL' end || ' · le projet passe en rendu';

-- Côté worker.
reset role;
create temp table c1 on commit drop as select * from claim_task('w1');
create temp table c2 on commit drop as select * from claim_task('w2');
select case when (select count(*) from c1)=1 and (select count(*) from c2)=1 and (select id from c1)<>(select id from c2)
       then 'PASS' else 'FAIL' end || ' · deux workers ne prennent jamais la même tâche';
select case when (select kind from c1)='storyboard' then 'PASS' else 'FAIL' end || ' · la plus ancienne d''abord';

-- Échec passager → remis en file ; échec définitif d'un rendu → remboursement.
create temp table job on commit drop as select render_job_id as id, id as task from pipeline_tasks where kind='render';
update pipeline_tasks set status='running', attempts=1 where id=(select task from job);
select case when fail_task((select task from job),'réseau',true)='queued' then 'PASS' else 'FAIL' end || ' · erreur passagère : remise en file';
update pipeline_tasks set status='running', attempts=2 where id=(select task from job);
select case when fail_task((select task from job),'réseau',true)='failed' then 'PASS' else 'FAIL' end || ' · essais épuisés : échec définitif';
select case when credit_balance('a0000000-0000-0000-0000-00000000000a')=1000
       then 'PASS' else 'FAIL' end || ' · rendu échoué : crédits rendus';
select case when (select stage from render_jobs where id=(select id from job))='failed'
            and (select status from projects where id='a2000000-0000-0000-0000-000000000002')='storyboard'
       then 'PASS' else 'FAIL' end || ' · job en échec, storyboard de nouveau modifiable';
rollback;
