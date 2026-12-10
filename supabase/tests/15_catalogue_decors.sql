-- Bibliothèque fixe de décors (migration 16).
--
-- Ce fichier teste les trois promesses que la table doit tenir, et rien de
-- décoratif :
--
--   1. UNE FICHE NE CRÉE PAS UN DÉCOR. `engine_set` n'accepte que les quatre
--      clés que le moteur connaît. Si demain quelqu'un ajoute « plage » dans
--      l'administration, la base refuse, au lieu de promettre à un
--      utilisateur une image que le rendu ne tiendra pas.
--   2. PAS DE FICHE ACTIVE SANS IMAGE. C'est la contrainte qui empêche de
--      publier un cadre vide, et elle doit mordre même quand on active une
--      fiche existante, pas seulement à l'insertion.
--   3. SUPPRIMER UNE FICHE NE CHANGE PAS UN RENDU. `projects.set_default`
--      porte la clé moteur ; la fiche n'est qu'un habillage. Une histoire
--      déjà tournée dans la salle de classe doit rester dans la salle de
--      classe après la disparition de la fiche.
--
-- Plus la RLS : le catalogue est public en lecture pour ses fiches actives,
-- et en écriture pour le seul administrateur.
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

-- ---------- les quatre fiches de départ ----------
select case when count(*) = 4 then 'PASS' else 'FAIL' end
       || ' · les quatre décors du moteur ont une fiche (' || count(*) || ')' from set_catalog;
select case when count(*) = 0 then 'PASS' else 'FAIL' end
       || ' · aucune n''est active, et aucune n''a d''image'
  from set_catalog where active or image_path is not null;
select case when count(*) = 4 then 'PASS' else 'FAIL' end
       || ' · chaque fiche pointe vers un décor connu du moteur'
  from set_catalog where engine_set in ('classroom_day','bedroom_night','corridor','street_day');

-- ---------- 1. une fiche ne crée pas un décor ----------
select t.fails(
  $$insert into set_catalog (slug, name, engine_set, category) values ('plage','Plage','beach_day','exterieur')$$,
  '23514', 'un décor inconnu du moteur est refusé');
select t.fails(
  $$insert into set_catalog (slug, name, engine_set, category) values ('Majuscules','X','corridor','autre')$$,
  '23514', 'un identifiant avec des majuscules est refusé');
select t.fails(
  $$insert into set_catalog (slug, name, engine_set, category) values ('salle-de-classe','Doublon','corridor','ecole')$$,
  '23505', 'deux fiches ne peuvent pas partager le même identifiant');
select t.fails(
  $$insert into set_catalog (slug, name, engine_set, category) values ('categorie-inventee','X','corridor','donjon')$$,
  '23514', 'une catégorie hors liste est refusée');

-- Le même décor moteur peut recevoir DEUX fiches : c'est voulu (deux
-- habillages, une seule scène 3D).
insert into set_catalog (slug, name, engine_set, category, position)
  values ('salle-de-classe-bis','Salle de classe, vide','classroom_day','ecole',9);
select case when count(*) = 2 then 'PASS' else 'FAIL' end
       || ' · deux fiches peuvent habiller le même décor du moteur'
  from set_catalog where engine_set = 'classroom_day';

-- ---------- 2. pas de fiche active sans image ----------
select t.fails(
  $$update set_catalog set active = true where slug = 'salle-de-classe'$$,
  '23514', 'activer une fiche sans image est refusé');
update set_catalog set image_path = 'catalogue/decors/salle-de-classe.webp' where slug = 'salle-de-classe';
update set_catalog set active = true where slug = 'salle-de-classe';
select case when count(*) = 1 then 'PASS' else 'FAIL' end
       || ' · avec son image, la fiche s''active' from set_catalog where active;
select t.fails(
  $$update set_catalog set image_path = null where slug = 'salle-de-classe'$$,
  '23514', 'retirer l''image d''une fiche active est refusé aussi');

-- `updated_at` suit : l'administration affiche la date de dernière retouche.
select case when (select updated_at > created_at from set_catalog where slug = 'salle-de-classe')
       then 'PASS' else 'FAIL' end || ' · updated_at est remis à jour par le déclencheur';

-- ---------- 3. supprimer une fiche ne change pas un rendu ----------
insert into auth.users (id,email) values
  ('dc000000-0000-0000-0000-0000000000dc','decors@storybloc.test'),
  ('da000000-0000-0000-0000-0000000000da','admin-decors@storybloc.test');

insert into projects (id,user_id,idea,duration_s,tone,voice,set_default,set_catalog_id)
  select 'dc100000-0000-0000-0000-000000000001','dc000000-0000-0000-0000-0000000000dc',
         'une histoire en classe',60,'drole','g','classroom_day', id
    from set_catalog where slug = 'salle-de-classe';

select case when count(*) = 1 then 'PASS' else 'FAIL' end
       || ' · le projet référence bien la fiche'
  from projects where set_catalog_id is not null;

delete from set_catalog where slug = 'salle-de-classe';
select case when set_catalog_id is null and set_default = 'classroom_day' then 'PASS' else 'FAIL' end
       || ' · fiche supprimée : la référence tombe, la clé moteur du rendu reste'
  from projects where id = 'dc100000-0000-0000-0000-000000000001';

-- ---------- la RLS ----------
-- On remet une fiche active et une inactive pour tester la lecture.
update set_catalog set image_path = 'catalogue/decors/couloir.webp', active = true where slug = 'couloir';

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"dc000000-0000-0000-0000-0000000000dc","role":"authenticated","app_metadata":{},"user_metadata":{"role":"admin"}}';
set local request.jwt.claim.sub = 'dc000000-0000-0000-0000-0000000000dc';

select case when count(*) = 1 then 'PASS' else 'FAIL' end
       || ' · un utilisateur ordinaire ne voit que les fiches actives (' || count(*) || ')'
  from set_catalog;
select t.fails(
  $$insert into set_catalog (slug, name, engine_set, category) values ('pirate','Pirate','corridor','autre')$$,
  '42501', 'un utilisateur ordinaire ne peut pas écrire dans le catalogue');
-- Renommer ne lève PAS d'erreur : sous RLS, un UPDATE sans politique qui
-- l'autorise ne trouve simplement aucune ligne à modifier. Le test porte donc
-- sur l'effet, pas sur le code d'erreur — c'est l'effet qui compte, et une
-- assertion qui attendrait un refus bruyant serait verte pour la mauvaise
-- raison le jour où quelqu'un ajouterait une politique d'écriture trop large.
update set_catalog set name = 'Détourné' where slug = 'couloir';
select case when name = 'Couloir' then 'PASS' else 'FAIL' end
       || ' · son renommage ne modifie aucune ligne (nom resté « ' || name || ' »)'
  from set_catalog where slug = 'couloir';
select case when count(*) = 0 then 'PASS' else 'FAIL' end
       || ' · set_catalog_usage() ne répond rien à un non-administrateur'
  from set_catalog_usage();

set local "request.jwt.claims" = '{"sub":"da000000-0000-0000-0000-0000000000da","role":"authenticated","app_metadata":{"role":"admin"},"user_metadata":{}}';
set local request.jwt.claim.sub = 'da000000-0000-0000-0000-0000000000da';

select case when count(*) = 4 then 'PASS' else 'FAIL' end
       || ' · l''administrateur voit toutes les fiches, actives ou non (' || count(*) || ')'
  from set_catalog;
select case when count(*) = 4 then 'PASS' else 'FAIL' end
       || ' · set_catalog_usage() rend une ligne par fiche pour l''administrateur'
  from set_catalog_usage();
select case when coalesce(sum(stories), 0) = 0 then 'PASS' else 'FAIL' end
       || ' · plus aucune histoire n''est rattachée depuis la suppression'
  from set_catalog_usage();

rollback;
