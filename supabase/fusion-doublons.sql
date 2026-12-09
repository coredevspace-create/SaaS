-- ---------------------------------------------------------------------------
-- Fusionner des fiches qui désignent le même compte TikTok.
--
-- À quoi ça sert
--   La migration 20261205000001 crée un index unique sur handle_normalized.
--   Si la base contient DÉJÀ deux fiches pour le même compte, elle ne peut
--   pas le créer : elle refuse, écrit un avertissement, et ne supprime rien.
--   Ce fichier est la suite : il fusionne, puis l'index se crée.
--
-- Ce qu'il fait, et ce qu'il ne fait pas
--   · garde la fiche la PLUS ANCIENNE de chaque groupe (elle porte l'historique) ;
--   · y rapatrie les champs que seules les autres connaissaient (un e-mail
--     trouvé plus tard, un score, un contact) — jamais l'inverse : rien de
--     renseigné n'est écrasé ;
--   · déplace l'historique des échanges vers la fiche gardée ;
--   · inscrit la fusion dans cet historique : qui a été fusionné, quand, et
--     le contenu complet de la fiche absorbée, en texte ;
--   · puis SUPPRIME la ligne en trop.
--
--   Pourquoi la supprimer plutôt que l'archiver : l'index unique couvre AUSSI
--   les fiches archivées, pour qu'un compte refusé et archivé ne puisse pas
--   être recréé par un import. Une fiche archivée garde donc sa place, et
--   l'index ne pourrait jamais être créé. Rien n'est perdu pour autant : les
--   champs sont rapatriés sur la fiche gardée, les échanges y sont rattachés,
--   et la fiche absorbée est recopiée en entier dans son historique.
--
-- Comment l'utiliser
--   1. constat :   psql "$DATABASE_URL" -c 'select * from prospect_duplicates;'
--   2. fusion :    psql "$DATABASE_URL" -f supabase/fusion-doublons.sql
--   3. index :     rejouer la migration 20261205000001 (elle est idempotente).
--
--   La fusion est dans une transaction : en cas d'erreur, rien n'est changé.
--   Pour la répéter sans risque, elle ne touche que les groupes encore en
--   double, et une fiche déjà archivée par une fusion précédente est ignorée.
-- ---------------------------------------------------------------------------

begin;

-- Les groupes à fusionner, avec la fiche gardée et celles à ranger.
create temporary table fusion on commit drop as
  with groupes as (
    select
      handle_normalized,
      (array_agg(id order by created_at, id))[1]        as garde,
      (array_agg(id order by created_at, id))[2:]       as rangees
    from prospects
    where handle_normalized is not null and not archived
    group by handle_normalized
    having count(*) > 1
  )
  select g.handle_normalized, g.garde, unnest(g.rangees) as rangee from groupes g;

select count(*) || ' fiche(s) à fusionner, ' ||
       count(distinct handle_normalized) || ' compte(s) concerné(s)' as constat
  from fusion;

-- 1. Les champs que seule la fiche rangée connaissait. coalesce : on ne
--    remplit que les trous de la fiche gardée.
update prospects p set
  display_name     = coalesce(p.display_name, r.display_name),
  avatar_url       = coalesce(p.avatar_url, r.avatar_url),
  bio              = coalesce(p.bio, r.bio),
  followers        = coalesce(p.followers, r.followers),
  videos           = coalesce(p.videos, r.videos),
  likes            = coalesce(p.likes, r.likes),
  email            = coalesce(p.email, r.email),
  instagram        = coalesce(p.instagram, r.instagram),
  links            = coalesce(p.links, r.links),
  niche            = coalesce(p.niche, r.niche),
  content_summary  = coalesce(p.content_summary, r.content_summary),
  fit_score        = coalesce(p.fit_score, r.fit_score),
  score_reason     = coalesce(p.score_reason, r.score_reason),
  score_model      = coalesce(p.score_model, r.score_model),
  scored_at        = coalesce(p.scored_at, r.scored_at),
  data_source      = coalesce(p.data_source, r.data_source),
  fetched_at       = greatest(p.fetched_at, r.fetched_at),
  followed_at      = least(p.followed_at, r.followed_at),   -- la plus ancienne
  contact_channel  = coalesce(p.contact_channel, r.contact_channel),
  first_contact_at = least(p.first_contact_at, r.first_contact_at),
  last_contact_at  = greatest(p.last_contact_at, r.last_contact_at),
  affiliate_id     = coalesce(p.affiliate_id, r.affiliate_id),
  notes            = case
                       when coalesce(r.notes, '') = '' then p.notes
                       when coalesce(p.notes, '') = '' then r.notes
                       else p.notes || E'\n\n— fusionné depuis @' || r.tiktok_handle || E' —\n' || r.notes
                     end
from fusion f join prospects r on r.id = f.rangee
where p.id = f.garde;

-- 2. Le statut le plus avancé des deux l'emporte : une fiche déjà acceptée ne
--    doit pas redescendre à « à qualifier ».
--
--    L'ordre est écrit ici plutôt que pris sur l'énumération : dans le type,
--    « refuse » vient après « accepte », et une fiche acceptée ne doit pas
--    passer à refusée parce qu'un doublon oublié l'était.
create temporary table avancement on commit drop as
  select * from unnest(array['a_qualifier','nouveau','a_contacter','contacte',
                             'sans_reponse','en_attente','interesse','refuse','accepte']::text[])
                with ordinality as t(statut, rang);

update prospects p set status = r.status
from fusion f join prospects r on r.id = f.rangee
where p.id = f.garde
  and (select rang from avancement where statut = r.status::text)
    > (select rang from avancement where statut = p.status::text);

-- 3. L'historique des échanges suit la fiche gardée.
update prospect_events e set prospect_id = f.garde
from fusion f where e.prospect_id = f.rangee;

-- 4. La fiche absorbée est recopiée dans l'historique de la fiche gardée,
--    en entier, avant de disparaître. C'est la trace qui reste.
insert into prospect_events (prospect_id, kind, body)
select f.garde, 'note',
       'Fusion du doublon @' || r.tiktok_handle || ' (fiche ' || r.id || ', créée le '
       || to_char(r.created_at, 'DD/MM/YYYY') || ', statut « ' || r.status || ' »).' || E'\n'
       || 'Contenu de la fiche absorbée : ' || to_jsonb(r)::text
from fusion f join prospects r on r.id = f.rangee;

-- 5. Puis la ligne en trop s'en va : elle occupait la place du compte dans
--    l'index unique, archivée ou non.
delete from prospects p using fusion f where p.id = f.rangee;

select count(*) || ' fiche(s) fusionnée(s) puis retirée(s)' as resultat from fusion;
select case when count(*) = 0 then 'plus aucun doublon actif'
            else count(*) || ' groupe(s) encore en double — relancer' end as controle
  from (select 1 from prospects where handle_normalized is not null and not archived
         group by handle_normalized having count(*) > 1) x;

commit;
