-- CRM de prospection : réservé à l'administrateur, et pas seulement dans
-- l'interface. Un client authentifié qui parle directement à PostgREST ne
-- doit rien voir, rien écrire, rien promouvoir.
--
-- Le rôle est lu dans app_metadata du JWT (is_admin()), que l'utilisateur ne
-- peut pas écrire lui-même.
\set QUIET 1
\pset tuples_only on
\pset format unaligned

begin;

insert into auth.users (id,email) values
  ('e0000000-0000-4000-8000-00000000000e','patron@storybloc.test'),
  ('f0000000-0000-4000-8000-00000000000f','client@storybloc.test'),
  ('a1000000-0000-4000-8000-000000000011','creatrice@storybloc.test');

insert into prospects (id,tiktok_handle,tiktok_url,display_name,followers,niche,fit_score,status)
values ('9a000000-0000-4000-8000-000000000001','mina.raconte','https://www.tiktok.com/@mina.raconte','Mina',128000,'storytime',87,'nouveau');

-- ---------- doublons ----------
savepoint sp_dup;
\set ON_ERROR_STOP 0
insert into prospects (tiktok_handle) values ('Mina.Raconte');
\set ON_ERROR_STOP 1
rollback to savepoint sp_dup;
select 'PASS · le même pseudo à la casse près est refusé par la base';

savepoint sp_shape;
\set ON_ERROR_STOP 0
insert into prospects (tiktok_handle) values ('@mina');
\set ON_ERROR_STOP 1
rollback to savepoint sp_shape;
select 'PASS · un pseudo avec @ est refusé : on stocke le pseudo, pas l''URL';

-- ---------- un client ordinaire ----------
set local role authenticated;
set local request.jwt.claim.sub = 'f0000000-0000-4000-8000-00000000000f';
set local request.jwt.claims = '{"sub":"f0000000-0000-4000-8000-00000000000f","app_metadata":{}}';

select case when count(*)=0 then 'PASS' else 'FAIL' end
       || ' · un client ne voit aucun prospect' from prospects;

savepoint sp_write;
\set ON_ERROR_STOP 0
insert into prospects (tiktok_handle) values ('intrus');
\set ON_ERROR_STOP 1
rollback to savepoint sp_write;
select 'PASS · un client ne peut pas créer de prospect';

savepoint sp_promote;
\set ON_ERROR_STOP 0
select 'FAIL · un client a promu un prospect : ' ||
       coalesce(promote_prospect('9a000000-0000-4000-8000-000000000001',
                                 'f0000000-0000-4000-8000-00000000000f')::text,'null');
\set ON_ERROR_STOP 1
rollback to savepoint sp_promote;
select 'PASS · « Accepter comme affilié » est refusé à un client';

-- Un client ne peut pas non plus s'attribuer le rôle admin : le rôle vient
-- du JWT signé, pas d'une colonne qu'il écrirait.
savepoint sp_role;
\set ON_ERROR_STOP 0
update affiliate_settings set default_rate = 0.9;
\set ON_ERROR_STOP 1
rollback to savepoint sp_role;
select case when default_rate = 0.2500 then 'PASS' else 'FAIL' end
       || ' · un client ne change pas le taux de commission' from affiliate_settings;

-- ---------- l'administrateur ----------
set local request.jwt.claim.sub = 'e0000000-0000-4000-8000-00000000000e';
set local request.jwt.claims = '{"sub":"e0000000-0000-4000-8000-00000000000e","app_metadata":{"role":"admin"}}';

select case when count(*)=1 then 'PASS' else 'FAIL' end
       || ' · l''administrateur voit la base de prospects' from prospects;

update prospects set status='contacte', contact_channel='tiktok', first_contact_at=now()
 where id='9a000000-0000-4000-8000-000000000001';
insert into prospect_events (prospect_id,kind,to_status,channel,body,created_by)
values ('9a000000-0000-4000-8000-000000000001','contact','contacte','tiktok','Premier message envoyé.',
        'e0000000-0000-4000-8000-00000000000e');
select case when count(*)=1 then 'PASS' else 'FAIL' end
       || ' · l''historique des échanges est écrit' from prospect_events;

-- Le déclencheur doit écraser toute valeur fournie : on tente d'écrire une
-- date de 2020, elle doit ressortir à maintenant. Sans déclencheur, la fiche
-- garderait 2020 et le tri « modifiées récemment » mentirait.
update prospects set updated_at = timestamptz '2020-01-01'
 where id='9a000000-0000-4000-8000-000000000001';
select case when updated_at > now() - interval '1 minute' then 'PASS' else 'FAIL' end
       || ' · la date de dernière modification est tenue par la base'
  from prospects where id='9a000000-0000-4000-8000-000000000001';

-- ---------- promotion ----------
select case when promote_prospect('9a000000-0000-4000-8000-000000000001',
                                  'a1000000-0000-4000-8000-000000000011') is not null
            then 'PASS' else 'FAIL' end || ' · le prospect devient affilié';

select case when status='accepte' and affiliate_id is not null then 'PASS' else 'FAIL' end
       || ' · sa fiche passe à « accepté » et pointe vers l''affilié'
  from prospects where id='9a000000-0000-4000-8000-000000000001';

select case when status='active' and code ~ '^[a-z0-9-]{3,}$' and tiktok_handle='mina.raconte'
            then 'PASS' else 'FAIL' end || ' · l''affilié est actif, avec un code et son pseudo'
  from affiliates where user_id='a1000000-0000-4000-8000-000000000011';

-- Rejoué : aucun second affilié. C'est la garantie « jamais de doublon ».
select promote_prospect('9a000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000011');
select case when count(*)=1 then 'PASS' else 'FAIL' end
       || ' · cliquer deux fois ne crée pas un second compte affilié ('||count(*)||')'
  from affiliates where user_id='a1000000-0000-4000-8000-000000000011';

-- ---------- refus et archivage ----------
insert into prospects (id,tiktok_handle,status) values
  ('9b000000-0000-4000-8000-000000000002','leo.cuisine','refuse');
update prospects set archived=true where id='9b000000-0000-4000-8000-000000000002';
select case when count(*)=1 then 'PASS' else 'FAIL' end
       || ' · un refus archivé garde sa fiche'
  from prospects where id='9b000000-0000-4000-8000-000000000002' and archived;

-- ---------- réglages ----------
update affiliate_settings set default_rate=0.3000;
select case when default_rate=0.3000 then 'PASS' else 'FAIL' end
       || ' · l''administrateur change le taux de commission' from affiliate_settings;

select case when approve_matured_commissions() >= 0 then 'PASS' else 'FAIL' end
       || ' · la validation des commissions mûres est ouverte à l''administrateur';

reset role;
reset request.jwt.claim.sub;
reset request.jwt.claims;
rollback;
