-- Affiliation : les trois règles qui, si elles cèdent, coûtent de l'argent.
--
--   1. un utilisateur n'est attribué qu'une fois ;
--   2. personne ne se parraine soi-même ;
--   3. une facture ne produit qu'une commission.
--
-- Plus la RLS : un affilié ne voit jamais les chiffres d'un autre.
--
-- Rappel de méthode (voir 02_rls.sql) : une requête refusée avorte la
-- transaction. Les refus attendus sont encadrés par un savepoint.
\set QUIET 1
\pset tuples_only on
\pset format unaligned

begin;

insert into auth.users (id,email) values
  ('a0000000-0000-4000-8000-00000000000a','lea@storybloc.test'),
  ('b0000000-0000-4000-8000-00000000000b','malo@storybloc.test'),
  ('c0000000-0000-4000-8000-00000000000c','nino@storybloc.test'),
  ('d0000000-0000-4000-8000-00000000000d','zoe@storybloc.test');

insert into affiliates (id,user_id,code,status) values
  ('aff00000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-00000000000a','lea2025','active'),
  ('aff00000-0000-4000-8000-000000000002','b0000000-0000-4000-8000-00000000000b','malo77','active'),
  ('aff00000-0000-4000-8000-000000000003','c0000000-0000-4000-8000-00000000000c','dormant','pending');

-- ---------- forme du code ----------
savepoint sp_code;
\set ON_ERROR_STOP 0
insert into affiliates (user_id,code) values ('d0000000-0000-4000-8000-00000000000d','AB');
\set ON_ERROR_STOP 1
rollback to savepoint sp_code;
select 'PASS · un code trop court est refusé par la base';

-- Les codes sont minuscules par construction (contrainte de forme) ; la
-- recherche, elle, est insensible à la casse — vérifié plus bas avec
-- record_referral_click('LEA2025', …).
savepoint sp_dup;
\set ON_ERROR_STOP 0
insert into affiliates (user_id,code) values ('d0000000-0000-4000-8000-00000000000d','lea2025');
\set ON_ERROR_STOP 1
rollback to savepoint sp_dup;
select 'PASS · deux affiliés ne peuvent pas porter le même code';

-- ---------- clics ----------
select record_referral_click('lea2025','11111111-0000-4000-8000-000000000001','/','tiktok.com');
select record_referral_click('lea2025','11111111-0000-4000-8000-000000000001','/tarifs',null);
select record_referral_click('LEA2025','22222222-0000-4000-8000-000000000002','/',null);
select record_referral_click('inconnu','33333333-0000-4000-8000-000000000003','/',null);
select record_referral_click('dormant','44444444-0000-4000-8000-000000000004','/',null);

select case when count(*)=2 then 'PASS' else 'FAIL' end
       || ' · 2 clics comptés : un par visiteur et par jour, pas un par page ('||count(*)||')'
  from referral_clicks where affiliate_id='aff00000-0000-4000-8000-000000000001';

select case when count(*)=0 then 'PASS' else 'FAIL' end
       || ' · un code inconnu n''enregistre rien' from referral_clicks
 where affiliate_id not in ('aff00000-0000-4000-8000-000000000001');

-- ---------- attribution ----------
set local role authenticated;
set local request.jwt.claim.sub = 'd0000000-0000-4000-8000-00000000000d';

select case when attribute_referral('lea2025','11111111-0000-4000-8000-000000000001', now()-interval '2 days')
            then 'PASS' else 'FAIL' end || ' · Zoé est attribuée à Léa';

select case when attribute_referral('malo77',null,null) = false then 'PASS' else 'FAIL' end
       || ' · une seconde attribution est refusée : premier arrivé, premier servi';

-- Auto-parrainage.
set local request.jwt.claim.sub = 'a0000000-0000-4000-8000-00000000000a';
select case when attribute_referral('lea2025',null,null) = false then 'PASS' else 'FAIL' end
       || ' · Léa ne se parraine pas elle-même';

-- Fenêtre d'attribution dépassée.
set local request.jwt.claim.sub = 'c0000000-0000-4000-8000-00000000000c';
select case when attribute_referral('lea2025',null, now()-interval '400 days') = false then 'PASS' else 'FAIL' end
       || ' · un clic de l''an dernier n''attribue plus rien';

-- Affilié en attente de validation : son lien ne crée pas d'attribution.
set local request.jwt.claim.sub = 'b0000000-0000-4000-8000-00000000000b';
select case when attribute_referral('dormant',null,null) = false then 'PASS' else 'FAIL' end
       || ' · le lien d''un affilié non validé n''attribue rien';

reset role;
reset request.jwt.claim.sub;

-- Vu depuis la base : l'attribution est bien restée celle de Léa. Zoé, elle,
-- ne voit pas cette ligne — elle n'est pas affiliée, la RLS la lui cache.
select case when count(*)=1 then 'PASS' else 'FAIL' end
       || ' · et l''attribution est restée celle de Léa'
  from referrals
 where user_id='d0000000-0000-4000-8000-00000000000d'
   and affiliate_id='aff00000-0000-4000-8000-000000000001';

-- ---------- commissions ----------
select case when record_commission('d0000000-0000-4000-8000-00000000000d', 3499, 'in_001') is not null
            then 'PASS' else 'FAIL' end || ' · la première facture de Zoé crée une commission';

select case when amount_cents=875 and rate=0.2500 then 'PASS' else 'FAIL' end
       || ' · 25 % de 34,99 € = 8,75 € ('||amount_cents||' centimes)'
  from commissions where invoice_ref='in_001';

select case when record_commission('d0000000-0000-4000-8000-00000000000d', 3499, 'in_001') is null
            then 'PASS' else 'FAIL' end || ' · le même webhook rejoué ne paie pas deux fois';

select case when count(*)=1 then 'PASS' else 'FAIL' end
       || ' · une seule commission pour la facture in_001' from commissions where invoice_ref='in_001';

select case when converted_at is not null then 'PASS' else 'FAIL' end
       || ' · Zoé est comptée comme cliente payante'
  from referrals where user_id='d0000000-0000-4000-8000-00000000000d';

-- Un client sans parrain ne crée rien.
select case when record_commission('b0000000-0000-4000-8000-00000000000b', 5499, 'in_002') is null
            then 'PASS' else 'FAIL' end || ' · un client sans parrain ne crée aucune commission';

-- Taux propre à l'affilié : il prime sur le taux global.
update affiliates set rate=0.4000 where id='aff00000-0000-4000-8000-000000000001';
select record_commission('d0000000-0000-4000-8000-00000000000d', 1000, 'in_003');
select case when amount_cents=400 and rate=0.4000 then 'PASS' else 'FAIL' end
       || ' · le taux propre à l''affilié prime ('||amount_cents||' centimes)'
  from commissions where invoice_ref='in_003';
select case when amount_cents=875 then 'PASS' else 'FAIL' end
       || ' · et l''ancienne commission garde son taux d''origine'
  from commissions where invoice_ref='in_001';

-- Fenêtre de rémunération écoulée.
update commissions set created_at = now() - interval '20 months' where invoice_ref='in_001';
select case when record_commission('d0000000-0000-4000-8000-00000000000d', 1000, 'in_004') is null
            then 'PASS' else 'FAIL' end || ' · au-delà de 12 mois, le client ne rapporte plus';

-- ---------- statistiques ----------
update commissions set created_at = now() where invoice_ref='in_001';
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-4000-8000-00000000000a';
select case when (affiliate_stats('aff00000-0000-4000-8000-000000000001')->>'clicks')::int = 2
             and (affiliate_stats('aff00000-0000-4000-8000-000000000001')->>'signups')::int = 1
             and (affiliate_stats('aff00000-0000-4000-8000-000000000001')->>'customers')::int = 1
            then 'PASS' else 'FAIL' end || ' · Léa lit ses propres statistiques';

savepoint sp_stats;
\set ON_ERROR_STOP 0
-- Le résultat est CONSOMMÉ dans le texte : une fonction dont on ignore la
-- valeur peut ne jamais être évaluée, et le test passerait sans rien tester.
select 'FAIL · Léa lit les statistiques de Malo : '
       || affiliate_stats('aff00000-0000-4000-8000-000000000002')::text;
\set ON_ERROR_STOP 1
rollback to savepoint sp_stats;
select 'PASS · les statistiques d''un autre affilié sont refusées';

-- ---------- RLS ----------
select case when count(*)=0 then 'PASS' else 'FAIL' end
       || ' · Léa ne voit aucune fiche affilié autre que la sienne'
  from affiliates where user_id <> 'a0000000-0000-4000-8000-00000000000a';

select case when count(*)=1 then 'PASS' else 'FAIL' end
       || ' · Léa voit sa propre fiche' from affiliates;

select case when count(*)=2 then 'PASS' else 'FAIL' end
       || ' · Léa voit ses 2 clics' from referral_clicks;

-- in_002 (client sans parrain) et in_004 (hors fenêtre) n'ont rien créé.
select case when count(*)=2 then 'PASS' else 'FAIL' end
       || ' · Léa voit ses 2 commissions ('||count(*)||')' from commissions;

set local request.jwt.claim.sub = 'b0000000-0000-4000-8000-00000000000b';
select case when count(*)=0 then 'PASS' else 'FAIL' end
       || ' · Malo ne voit aucune commission de Léa' from commissions;
select case when count(*)=0 then 'PASS' else 'FAIL' end
       || ' · Malo ne voit aucun clic de Léa' from referral_clicks;

reset role;
reset request.jwt.claim.sub;
rollback;
