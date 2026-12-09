-- ---------------------------------------------------------------------------
-- Import des abonnements TikTok : l'anti-doublon vit ICI.
--
-- Deux entrées alimentent le CRM (le fichier d'export officiel, le bouton du
-- navigateur) et l'ajout à la main existe toujours. Trois chemins vers la même
-- table : la règle « jamais deux fois le même compte » ne peut pas vivre dans
-- l'interface. Elle tient à un index unique et à une seule fonction de
-- normalisation, partagée par les trois.
--
-- Ce qui garantit l'unicité, même avec deux imports lancés en même temps :
--   1. normalize_tiktok_handle() est la SEULE définition du pseudo canonique ;
--   2. handle_normalized est une colonne GÉNÉRÉE : impossible de la
--      désynchroniser du pseudo, on ne peut pas l'écrire à la main ;
--   3. un index unique dessus, archivés compris ;
--   4. toutes les insertions de masse passent par
--      upsert_prospects_from_handles(), en « on conflict do nothing » — c'est
--      PostgreSQL qui arbitre la course, pas un SELECT puis un INSERT.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 1. Normalisation
-- ---------------------------------------------------------------------------

/**
 * Pseudo canonique d'un compte TikTok, ou NULL si l'entrée n'en est pas un.
 *
 * Accepte « pseudo », « @pseudo », « tiktok.com/@pseudo?lang=fr », une URL
 * complète, avec n'importe quelle casse et des espaces autour.
 *
 * Refuse les liens courts (vm.tiktok.com/XXXX) : ils ne contiennent pas le
 * pseudo, et le suivre demanderait une requête vers TikTok — ce que ni
 * l'import ni le bouton du navigateur n'ont le droit de faire.
 *
 * IMMUTABLE parce que handle_normalized en dépend. Conséquence à connaître :
 * changer ce corps ne recalcule PAS les lignes existantes ; il faudrait une
 * migration qui réécrive la colonne.
 */
create or replace function normalize_tiktok_handle(p_input text)
returns text
language sql
immutable
as $$
  with brut as (
    select lower(btrim(coalesce(p_input, ''))) as v
  ),
  -- Une URL de profil : on ne garde que ce qui suit « /@ ».
  sans_url as (
    select case when v ~ 'tiktok\.com/@' then regexp_replace(v, '^.*tiktok\.com/@', '') else v end as v
    from brut
  ),
  sans_arobase as (
    select regexp_replace(v, '^@+', '') as v from sans_url
  ),
  -- Tout ce qui suit un /, ?, # ou & n'est plus le pseudo. Les espaces, eux,
  -- ne sont PAS un séparateur : « deux mots » n'est pas le compte « deux ».
  -- Le motif final les rejette.
  coupe as (
    select regexp_replace(v, '[/?#&].*$', '') as v from sans_arobase
  )
  select case when v ~ '^[a-z0-9._]{1,24}$' then v end from coupe;
$$;

comment on function normalize_tiktok_handle(text) is
  'Pseudo TikTok canonique (minuscules, sans @, sans URL), ou NULL si ce n''en est pas un.';

-- ---------------------------------------------------------------------------
-- 2. La colonne, l'index, et les doublons déjà en base
-- ---------------------------------------------------------------------------

alter table prospects
  add column if not exists handle_normalized text
    generated always as (normalize_tiktok_handle(tiktok_handle)) stored;

-- Date à laquelle je me suis abonné, quand le fichier d'export la donne.
alter table prospects add column if not exists followed_at timestamptz;

/**
 * Les fiches qui désignent le même compte. Vide en temps normal : l'index
 * unique les interdit. Sert à voir ce qu'il y avait AVANT que l'index
 * n'existe, et à décider laquelle garder.
 */
-- security_invoker : la vue doit obéir à la RLS de `prospects` (réservée à
-- l'administrateur). Sans cette option, une vue s'exécute avec les droits de
-- son propriétaire et contournerait la politique.
create or replace view prospect_duplicates with (security_invoker = true) as
  select
    p.handle_normalized,
    count(*)                                              as fiches,
    array_agg(p.id order by p.created_at)                 as ids,
    array_agg(p.tiktok_handle order by p.created_at)      as pseudos,
    min(p.created_at)                                     as premiere,
    max(p.created_at)                                     as derniere
  from prospects p
  where p.handle_normalized is not null
  group by p.handle_normalized
  having count(*) > 1;

comment on view prospect_duplicates is
  'Fiches désignant le même compte TikTok. Doit rester vide ; sert au constat avant fusion.';

do $$
declare
  v_doublons integer;
  v_liste    text;
  v_sans_pseudo integer;
begin
  -- Un pseudo que la normalisation refuse n'est pas dédoublonnable : on le
  -- signale au lieu de faire comme si de rien n'était.
  select count(*) into v_sans_pseudo from prospects where handle_normalized is null;
  if v_sans_pseudo > 0 then
    raise warning 'import_abonnements : % fiche(s) au pseudo illisible, hors du contrôle de doublon. Requête : select id, tiktok_handle from prospects where handle_normalized is null;', v_sans_pseudo;
  end if;

  select count(*), string_agg(handle_normalized || ' (' || fiches || ')', ', ')
    into v_doublons, v_liste
    from prospect_duplicates;

  if coalesce(v_doublons, 0) > 0 then
    -- On ne supprime RIEN et on ne fait pas échouer le déploiement : l'index
    -- unique n'est pas créé, la vue montre quoi fusionner, et le message dit
    -- quoi faire. Relancer cette migration après fusion crée l'index.
    raise warning 'import_abonnements : % compte(s) en double, index unique NON créé : %. Constat : select * from prospect_duplicates; fusion : psql -f supabase/fusion-doublons.sql, puis rejouer cette migration.', v_doublons, v_liste;
  else
    -- L'ancien index portait sur lower(tiktok_handle) ; celui-ci couvre aussi
    -- les pseudos collés sous forme d'URL ou avec un @.
    drop index if exists prospects_handle_uniq;
    create unique index if not exists prospects_handle_normalized_uniq
      on prospects (handle_normalized);
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 3. Un statut pour ce qui arrive en masse
-- ---------------------------------------------------------------------------

-- « À qualifier » : importé, pas encore regardé. Distinct de « Nouveau »,
-- qui vient d'un ajout délibéré, fiche par fiche.
alter type prospect_status add value if not exists 'a_qualifier' before 'nouveau';

-- ---------------------------------------------------------------------------
-- 4. La seule porte d'entrée des créations en masse
-- ---------------------------------------------------------------------------

/**
 * Crée les fiches manquantes pour une liste de pseudos, et dit ce qu'elle a
 * fait. Trois listes en retour :
 *
 *   { "created": [...], "existing": [...], "invalid": [...] }
 *
 *   created  : fiches réellement créées par CET appel ;
 *   existing : comptes déjà présents — y compris ceux arrivés entre le calcul
 *              de l'aperçu et la validation, et y compris les ARCHIVÉS ;
 *   invalid  : entrées qui ne désignent pas un compte TikTok, rendues telles
 *              qu'elles ont été reçues pour que l'interface puisse les montrer.
 *
 * Les doublons internes à l'appel sont fusionnés avant insertion (le premier
 * gagne, avec sa date d'abonnement).
 *
 * `on conflict do nothing` plutôt que « SELECT puis INSERT » : entre les deux,
 * un autre import peut insérer la même ligne. Ici c'est PostgreSQL qui tranche.
 *
 * `p_status` est du texte casté à l'exécution, et non la valeur d'énumération
 * écrite en dur : une valeur d'énumération ajoutée dans la même transaction ne
 * peut pas être employée par le validateur de corps de fonction.
 */
create or replace function upsert_prospects_from_handles(
  p_handles     text[],
  p_source      text default 'import',
  p_followed_at timestamptz[] default null,
  p_status      text default 'a_qualifier'
)
returns jsonb
-- security definer, comme promote_prospect() : la fonction a besoin de
-- auth.uid(), que le rôle `authenticated` n'atteint pas seul. La barrière
-- n'est donc pas la RLS mais le test is_admin() ci-dessous, et le test SQL
-- vérifie qu'un client ordinaire est refusé.
language plpgsql security definer set search_path = public as $$
declare
  v_resultat jsonb;
begin
  if not is_admin() then
    raise exception 'réservé à l''administrateur' using errcode = '42501';
  end if;

  if p_handles is null or cardinality(p_handles) = 0 then
    return jsonb_build_object('created', '[]'::jsonb, 'existing', '[]'::jsonb, 'invalid', '[]'::jsonb);
  end if;

  -- Garde-fou : un import d'abonnements se compte en centaines, pas en
  -- centaines de milliers. Au-delà, c'est une erreur d'appel.
  if cardinality(p_handles) > 5000 then
    raise exception 'trop de pseudos en une fois (% reçus, maximum 5000)', cardinality(p_handles)
      using errcode = '22023';
  end if;

  with entrees as (
    select
      e.brut,
      e.i,
      normalize_tiktok_handle(e.brut) as handle,
      case
        when p_followed_at is null or coalesce(array_length(p_followed_at, 1), 0) < e.i then null
        else p_followed_at[e.i]
      end as suivi_le
    from unnest(p_handles) with ordinality as e(brut, i)
  ),
  -- Doublons internes fusionnés : le premier de la liste garde sa date.
  uniques as (
    select distinct on (handle) handle, suivi_le
    from entrees
    where handle is not null
    order by handle, i
  ),
  inseres as (
    insert into prospects (tiktok_handle, tiktok_url, status, data_source, followed_at, created_by)
    select
      u.handle,
      'https://www.tiktok.com/@' || u.handle,
      p_status::prospect_status,
      left(coalesce(p_source, 'import'), 40),
      u.suivi_le,
      auth.uid()
    from uniques u
    on conflict (handle_normalized) do nothing
    returning tiktok_handle
  )
  select jsonb_build_object(
    'created',  coalesce((select jsonb_agg(i.tiktok_handle order by i.tiktok_handle) from inseres i), '[]'::jsonb),
    'existing', coalesce((
      select jsonb_agg(u.handle order by u.handle)
      from uniques u
      where not exists (select 1 from inseres i where i.tiktok_handle = u.handle)
    ), '[]'::jsonb),
    'invalid',  coalesce((select jsonb_agg(e.brut order by e.i) from entrees e where e.handle is null), '[]'::jsonb)
  )
  into v_resultat;

  return v_resultat;
end
$$;

comment on function upsert_prospects_from_handles(text[], text, timestamptz[], text) is
  'Crée les fiches manquantes et renvoie {created, existing, invalid}. Seule porte des créations en masse.';

-- Réservée à l'administrateur par le test interne ET par la RLS de prospects.
revoke execute on function upsert_prospects_from_handles(text[], text, timestamptz[], text) from public, anon;
grant  execute on function upsert_prospects_from_handles(text[], text, timestamptz[], text) to authenticated;
grant  select on prospect_duplicates to authenticated;  -- filtré par la RLS de prospects
