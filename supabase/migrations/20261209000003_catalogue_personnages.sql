-- Bibliothèque FIXE de personnages.
--
-- CE QUI CHANGE, ET POURQUOI. Jusqu'ici, un personnage était décrit librement
-- par l'utilisateur, ses réglages 3D étaient déduits par un modèle, et son
-- image produite par Gemini à la demande. Trois dépendances payantes pour
-- fabriquer ce qui est, au fond, un choix dans une liste. Sans clé Gemini, la
-- chaîne entière s'arrête.
--
-- On la remplace par un catalogue tenu à la main : des personnages dessinés
-- une fois, dont les réglages 3D sont saisis une fois, et que les
-- utilisateurs CHOISISSENT puis renomment. Le même modèle peut servir à
-- plusieurs personnes, et plusieurs fois chez la même personne sous des noms
-- différents — c'est voulu : « le grand frère » et « le voisin » peuvent être
-- le même dessin.
--
-- CE QUE ÇA NE SUPPRIME PAS. Les colonnes de style de `characters` restent la
-- source de vérité du rendu : le moteur dessine toujours des personnages
-- procéduraux. Le catalogue dit seulement d'où viennent ces valeurs. Et le
-- chemin Gemini reste en place, derrière IMAGE_GENERATION_ENABLED, pour les
-- offres supérieures plus tard.

create table character_catalog (
  id          uuid primary key default gen_random_uuid(),
  -- Identifiant lisible, repris du nom de fichier fourni (voir
  -- docs/images-a-fournir.md). Il rend l'import rejouable : réimporter
  -- « ado-fille-01 » met à jour la même ligne au lieu d'en créer une seconde.
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  -- Nom par défaut, proposé à l'utilisateur, qui le remplace par le sien.
  name        text not null check (length(trim(name)) between 1 and 24),
  gender      text not null check (gender in ('fille', 'garcon', 'femme', 'homme', 'autre')),
  age_bracket text not null check (age_bracket in ('enfant', 'ado', 'adulte', 'senior')),
  -- « bucket/chemin » dans le bucket PUBLIC `catalogue`. Null tant que
  -- l'image n'est pas déposée : une entrée sans image existe, mais ne peut
  -- pas être activée (voir la contrainte plus bas).
  image_path  text,
  -- Les six paramètres que le moteur dessine : {skin, hair, hairColor,
  -- outfitColor, glasses}. Saisis UNE FOIS ici, par l'administrateur, à partir
  -- de l'image. Ils ne sont plus déduits à chaque utilisation : deux
  -- déductions successives sur la même description ne donnaient pas le même
  -- personnage, ce qui est exactement ce qu'un catalogue doit empêcher.
  style       jsonb not null,
  -- Voix suggérée (identifiant ElevenLabs), proposée à la sélection.
  -- Sans clé étrangère vers `voices`, comme characters.voice.
  voice       text,
  -- Un personnage sans image n'est pas montrable : la contrainte l'empêche
  -- plutôt que de compter sur l'écran d'administration pour y penser.
  active      boolean not null default false,
  constraint character_catalog_actif_a_une_image check (not active or image_path is not null),
  -- Ordre d'affichage, modifiable dans l'administration.
  position    integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index character_catalog_ordre on character_catalog (position, created_at) where active;

comment on table character_catalog is
  'Bibliothèque fixe de personnages : images fournies par l''éditeur, réglages 3D saisis une fois.';
comment on column character_catalog.style is
  'Réglages du moteur : {skin, hair, hairColor, outfitColor, glasses}. Saisis une fois ici, jamais déduits.';

create or replace function touch_character_catalog() returns trigger
  language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger character_catalog_touch before update on character_catalog
  for each row execute function touch_character_catalog();

-- ---------- RLS ----------
alter table character_catalog enable row level security;

-- Même raisonnement que pour `voices` : un catalogue n'est pas une donnée
-- personnelle. Tout le monde lit les entrées ACTIVES ; les autres ne sortent
-- que pour l'administrateur, qui les prépare.
create policy character_catalog_read_active on character_catalog
  for select to anon, authenticated using (active);

create policy character_catalog_admin_all on character_catalog
  for all to authenticated using (is_admin()) with check (is_admin());

-- ---------- d'où vient un personnage ----------
alter table characters
  add column catalog_id uuid references character_catalog(id) on delete set null;

comment on column characters.catalog_id is
  'Modèle du catalogue choisi. Null pour un personnage décrit à la main (ancien parcours). Pas unique : le même modèle peut servir plusieurs fois, sous des noms différents.';

create index characters_catalog on characters (catalog_id) where catalog_id is not null;

-- ---------- stockage des images du catalogue ----------
-- Bucket PUBLIC, pour la même raison que `voice-samples` : ces images sont
-- les mêmes pour tout le monde, la grille de sélection en affiche une
-- douzaine d'un coup, et rien de personnel n'y est déposé. En privé, il
-- faudrait signer douze URL à chaque chargement, sans aucun cache possible.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public)
    values ('catalogue', 'catalogue', true)
    on conflict (id) do nothing;
  end if;
end $$;

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'objects') then
    execute $p$
      create policy catalogue_admin_write on storage.objects
        for all to authenticated
        using (bucket_id = 'catalogue' and is_admin())
        with check (bucket_id = 'catalogue' and is_admin())
    $p$;
  end if;
exception
  when duplicate_object then null;
end $$;
