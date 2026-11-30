-- §13 : « un utilisateur ne peut lire ni modifier les projets d'un autre
-- (tests RLS automatisés dans la CI) ».
--
-- Note de méthode : une requête refusée AVORTE la transaction en cours. Les
-- assertions qui attendent un refus doivent donc être encadrées par un
-- savepoint, sinon tout ce qui suit est avalé — et on croit à tort que le
-- fichier est passé.
\set QUIET 1
\pset tuples_only on
\pset format unaligned

begin;
insert into auth.users (id,email) values
  ('aaaa1111-0000-0000-0000-000000000001','alice@storybloc.test'),
  ('bbbb2222-0000-0000-0000-000000000002','bob@storybloc.test');
insert into projects (id,user_id,idea,duration_s,tone,voice) values
  ('aaaa0000-0000-0000-0000-00000000000a','aaaa1111-0000-0000-0000-000000000001','projet alice',60,'drole','g'),
  ('bbbb0000-0000-0000-0000-00000000000b','bbbb2222-0000-0000-0000-000000000002','projet bob',60,'drole','g');
insert into credit_ledger (user_id,delta,reason) values ('bbbb2222-0000-0000-0000-000000000002',50,'pack');
insert into stripe_events (id,type) values ('evt_test','invoice.paid');

set local role authenticated;
set local request.jwt.claim.sub = 'aaaa1111-0000-0000-0000-000000000001';

select case when count(*)=1 then 'PASS' else 'FAIL' end
       || ' · Alice ne voit que son projet (' || count(*)::text || ')' from projects;

select case when count(*)=0 then 'PASS' else 'FAIL' end
       || ' · le projet de Bob est invisible pour Alice'
  from projects where id='bbbb0000-0000-0000-0000-00000000000b';

select case when count(*)=0 then 'PASS' else 'FAIL' end
       || ' · le registre de crédits de Bob est invisible pour Alice'
  from credit_ledger where user_id='bbbb2222-0000-0000-0000-000000000002';

-- Refus attendu : la table n'a aucun privilège pour `authenticated`.
savepoint sp_stripe;
\set ON_ERROR_STOP 0
select 'FAIL · stripe_events est lisible par un client !' from stripe_events limit 1;
\set ON_ERROR_STOP 1
rollback to savepoint sp_stripe;
select 'PASS · stripe_events est inaccessible au client';

-- Écriture sur le projet d'un autre : la RLS ne lève pas d'erreur, elle ne
-- trouve simplement aucune ligne. Le test porte donc sur l'effet, pas sur
-- l'exception.
savepoint sp_update;
update projects set idea='pirate' where id='bbbb0000-0000-0000-0000-00000000000b';
reset role;
select case when count(*)=0 then 'PASS' else 'FAIL' end
       || ' · Alice ne peut pas modifier le projet de Bob' from projects where idea='pirate';
rollback to savepoint sp_update;

-- S'auto-créditer : interdit, il n'existe aucune politique d'INSERT.
set local role authenticated;
set local request.jwt.claim.sub = 'aaaa1111-0000-0000-0000-000000000001';
savepoint sp_credit;
\set ON_ERROR_STOP 0
insert into credit_ledger (user_id,delta,reason)
  values ('aaaa1111-0000-0000-0000-000000000001',9999,'adjustment');
\set ON_ERROR_STOP 1
rollback to savepoint sp_credit;
reset role;
select case when credit_balance('aaaa1111-0000-0000-0000-000000000001')=0
       then 'PASS' else 'FAIL' end || ' · Alice ne peut pas se créditer elle-même';

rollback;
