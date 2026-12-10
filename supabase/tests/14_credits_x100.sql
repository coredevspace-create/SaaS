-- L'échelle ×100 : ce que coûte une vidéo, et ce qu'un remboursement rend.
--
-- Deux choses sont vérifiées ici et nulle part ailleurs :
--
--   1. L'ARRONDI PORTE SUR LES BLOCS DE 30 s, pas sur les crédits. Comme la
--      base n'accepte que 30, 60, 90 et 120 secondes, le cas qui sépare les
--      deux formules est la QUALITÉ MAX : 30 s en qualité max font 1,5 bloc,
--      donc 2 blocs dus, donc 200 crédits. Pousser le × 100 dans le ceil()
--      donnerait 150 — une baisse de prix silencieuse déguisée en changement
--      d'échelle. C'est ce que ce fichier interdit.
--
--   2. UN REMBOURSEMENT REND EXACTEMENT CE QUI A ÉTÉ DÉBITÉ, même si la
--      tarification change entre la réservation et l'échec : `refund_credits`
--      relit la ligne du registre, il ne recalcule rien.
\set ON_ERROR_STOP 0
\set QUIET 1
\pset tuples_only on
\pset format unaligned

begin;

-- Chaque fichier de test monte son propre schéma `t` : les transactions sont
-- indépendantes et annulées à la fin.
create schema t;
create function t.fails(p_sql text, p_code text, p_label text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'FAIL · ' || p_label || ' (aucune erreur)';
exception when others then
  return case when sqlstate = p_code then 'PASS · ' else 'FAIL · ' end || p_label
         || case when sqlstate = p_code then '' else ' (code ' || sqlstate || ' : ' || sqlerrm || ')' end;
end $$;

insert into auth.users (id,email) values ('e1000000-0000-0000-0000-0000000000e1','echelle@storybloc.test');
insert into credit_ledger (user_id,delta,reason)
  values ('e1000000-0000-0000-0000-0000000000e1',1000,'subscription');

-- Les quatre durées que la base accepte, puis les deux cas de qualité max
-- qui tombent sur un demi-bloc.
insert into projects (id,user_id,idea,duration_s,tone,voice,quality,status) values
  ('e1100000-0000-0000-0000-000000000030','e1000000-0000-0000-0000-0000000000e1','30 s',30,'drole','g',false,'storyboard'),
  ('e1100000-0000-0000-0000-000000000060','e1000000-0000-0000-0000-0000000000e1','60 s',60,'drole','g',false,'storyboard'),
  ('e1100000-0000-0000-0000-000000000090','e1000000-0000-0000-0000-0000000000e1','90 s',90,'drole','g',false,'storyboard'),
  ('e1100000-0000-0000-0000-000000000120','e1000000-0000-0000-0000-0000000000e1','120 s',120,'drole','g',false,'storyboard'),
  ('e1100000-0000-0000-0000-000000000031','e1000000-0000-0000-0000-0000000000e1','30 s max',30,'drole','g',true,'storyboard'),
  ('e1100000-0000-0000-0000-000000000091','e1000000-0000-0000-0000-0000000000e1','90 s max',90,'drole','g',true,'storyboard');

select case when credits_for_project('e1100000-0000-0000-0000-000000000030') = 100
       then 'PASS' else 'FAIL' end || ' · 30 s coûte 100 crédits';
select case when credits_for_project('e1100000-0000-0000-0000-000000000060') = 200
       then 'PASS' else 'FAIL' end || ' · 60 s coûte 200 crédits';
select case when credits_for_project('e1100000-0000-0000-0000-000000000090') = 300
       then 'PASS' else 'FAIL' end || ' · 90 s coûte 300 crédits';
select case when credits_for_project('e1100000-0000-0000-0000-000000000120') = 400
       then 'PASS' else 'FAIL' end || ' · 120 s coûte 400 crédits';
-- Les deux tests qui mordent : 150 et 450 seraient la version « × 100 dans
-- le ceil », c'est-à-dire un arrondi au crédit au lieu du bloc.
select case when credits_for_project('e1100000-0000-0000-0000-000000000031') = 200
       then 'PASS' else 'FAIL' end || ' · 30 s en qualité max coûte 200 crédits (1,5 bloc → 2), pas 150';
select case when credits_for_project('e1100000-0000-0000-0000-000000000091') = 500
       then 'PASS' else 'FAIL' end || ' · 90 s en qualité max coûte 500 crédits (4,5 blocs → 5), pas 450';

-- ---------- réservation puis remboursement, au crédit près ----------
insert into render_jobs (id,project_id)
  values ('e1200000-0000-0000-0000-000000000060','e1100000-0000-0000-0000-000000000060');

select case when reserve_credits('e1100000-0000-0000-0000-000000000060','e1200000-0000-0000-0000-000000000060') = 200
       then 'PASS' else 'FAIL' end || ' · la réservation débite 200';
select case when credit_balance('e1000000-0000-0000-0000-0000000000e1') = 800
       then 'PASS' else 'FAIL' end || ' · solde 1000 − 200 = 800';
select case when (select credits_charged from render_jobs where id='e1200000-0000-0000-0000-000000000060') = 200
       then 'PASS' else 'FAIL' end || ' · credits_charged = 200 sur le job';

-- Le tarif change APRÈS la réservation : le remboursement doit ignorer le
-- nouveau tarif et rendre les 200 réellement débités.
update projects set duration_s = 120 where id = 'e1100000-0000-0000-0000-000000000060';
select case when refund_credits('e1200000-0000-0000-0000-000000000060') = 200
       then 'PASS' else 'FAIL' end || ' · le remboursement rend les 200 débités, pas les 400 du nouveau tarif';
select case when credit_balance('e1000000-0000-0000-0000-0000000000e1') = 1000
       then 'PASS' else 'FAIL' end || ' · solde revenu à 1000, au crédit près';

-- ---------- le seuil de refus est bien à l'échelle ----------
-- 199 crédits ne paient pas une vidéo de 60 s : le refus doit tomber. Sans
-- l'échelle ×100, 199 aurait payé 99 vidéos.
insert into auth.users (id,email) values ('e2000000-0000-0000-0000-0000000000e2','juste@storybloc.test');
insert into credit_ledger (user_id,delta,reason)
  values ('e2000000-0000-0000-0000-0000000000e2',199,'adjustment');
insert into projects (id,user_id,idea,duration_s,tone,voice,status)
  values ('e2100000-0000-0000-0000-000000000060','e2000000-0000-0000-0000-0000000000e2','60 s',60,'drole','g','storyboard');
insert into render_jobs (id,project_id)
  values ('e2200000-0000-0000-0000-000000000060','e2100000-0000-0000-0000-000000000060');

select t.fails(
  $$select reserve_credits('e2100000-0000-0000-0000-000000000060','e2200000-0000-0000-0000-000000000060')$$,
  'P0001', '199 crédits ne paient pas une vidéo de 60 s');

-- ---------- la marque de migration existe, et une seule fois ----------
select case when (select count(*) from data_migrations where name = 'credits_x100') = 1
       then 'PASS' else 'FAIL' end || ' · la marque credits_x100 est posée une seule fois';

rollback;
