-- Tests de la logique de crédits. Rejouables : tout est préfixé par un reset.
\set ON_ERROR_STOP 0
\set QUIET 1
\pset tuples_only on
\pset format unaligned

begin;



insert into auth.users (id,email) values ('11111111-1111-1111-1111-111111111111','a@storybloc.test');
update profiles set display_name='test_a' where id='11111111-1111-1111-1111-111111111111';
insert into credit_ledger (user_id,delta,reason) values ('11111111-1111-1111-1111-111111111111',2000,'subscription');
insert into projects (id,user_id,idea,duration_s,tone,voice)
  values ('22222222-2222-2222-2222-222222222222','11111111-1111-1111-1111-111111111111','idee',60,'emouvant','g');
insert into render_jobs (id,project_id) values ('33333333-3333-3333-3333-333333333333','22222222-2222-2222-2222-222222222222');

select case when credit_balance('11111111-1111-1111-1111-111111111111')=2000
       then 'PASS' else 'FAIL' end || ' · solde initial = 2000';
select case when credits_for_project('22222222-2222-2222-2222-222222222222')=200
       then 'PASS' else 'FAIL' end || ' · 60 s coûte 200 crédits';
select case when reserve_credits('22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333')=200
       then 'PASS' else 'FAIL' end || ' · réservation débite 200';
select case when credit_balance('11111111-1111-1111-1111-111111111111')=1800
       then 'PASS' else 'FAIL' end || ' · solde après réservation = 1800';
-- Le cas qui compte : un worker qui reprend un job après un crash.
select reserve_credits('22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333');
select case when credit_balance('11111111-1111-1111-1111-111111111111')=1800
       then 'PASS' else 'FAIL' end || ' · réserver deux fois le même job ne double pas le débit';
select case when refund_credits('33333333-3333-3333-3333-333333333333')=200
       then 'PASS' else 'FAIL' end || ' · remboursement rend exactement les 200 débités';
select case when credit_balance('11111111-1111-1111-1111-111111111111')=2000
       then 'PASS' else 'FAIL' end || ' · solde restauré = 2000';
select case when refund_credits('33333333-3333-3333-3333-333333333333')=0
       then 'PASS' else 'FAIL' end || ' · rembourser deux fois ne rend rien';
rollback;
