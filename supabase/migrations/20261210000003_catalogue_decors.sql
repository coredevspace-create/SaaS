-- Bibliothèque FIXE de décors.
--
-- CE QUI CHANGE, ET POURQUOI. Le moteur sait dessiner quatre décors, listés
-- une fois pour toutes dans packages/shared/src/catalog.ts. Jusqu'ici, les
-- écrans qui proposent un décor s'en tiraient avec deux dictionnaires écrits
-- en dur — SET_NAMES et SET_THUMBS dans new-video-form.tsx — dont la vignette
-- était, pour tous les décors, la même photo d'exemple. Autrement dit : on
-- montrait à l'utilisateur une image qui n'était pas le décor qu'il
-- choisissait.
--
-- Cette table donne à chaque décor une fiche tenue à la main : un nom, une
-- catégorie, et une VRAIE image 9:16 du décor vide, rendue par le moteur.
-- Même raisonnement que character_catalog : une donnée écrite une fois par
-- l'éditeur, lue des milliers de fois par les utilisateurs.
--
-- CE QUE ÇA NE CHANGE PAS. La liste des décors que le moteur sait dessiner
-- reste dans le code (SETS et SET_INFO.rendered), et nulle part ailleurs. Une
-- fiche ne crée pas un décor : elle habille un décor qui existe déjà. La
-- colonne engine_set est donc contrainte aux quatre clés connues, et les
-- écrans ne proposent que l'intersection « fiche active » ∩ RENDERED_SETS.
-- Si quelqu'un active la fiche d'un décor que le moteur ne dessine pas
-- encore, elle reste invisible côté utilisateur plutôt que de promettre une
-- image que le rendu ne tiendra pas.

create table set_catalog (
  id          uuid primary key default gen_random_uuid(),
  -- Identifiant lisible, repris du nom de fichier fourni (voir
  -- docs/images-a-fournir.md). Il rend l'import rejouable.
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  name        text not null check (length(trim(name)) between 1 and 40),
  -- Le décor du moteur que cette fiche habille. Volontairement NON unique :
  -- « Salle de classe » et « Salle de classe, le soir » pourront un jour
  -- pointer vers le même décor avec deux réglages de lumière.
  engine_set  text not null check (engine_set in ('classroom_day', 'bedroom_night', 'corridor', 'street_day')),
  category    text not null check (category in ('ecole', 'maison', 'exterieur', 'autre')),
  -- Phrase montrée sous le nom, à la sélection. Courte : c'est une légende,
  -- pas la description que lit Claude (celle-là est dans SET_INFO).
  blurb       text check (blurb is null or length(trim(blurb)) between 1 and 120),
  -- « bucket/chemin » dans le bucket PUBLIC `catalogue`. L'image est un rendu
  -- 9:16 du décor VIDE : aucun personnage, sinon l'utilisateur croit choisir
  -- une scène alors qu'il choisit un lieu.
  image_path  text,
  active      boolean not null default false,
  constraint set_catalog_actif_a_une_image check (not active or image_path is not null),
  position    integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index set_catalog_ordre on set_catalog (position, created_at) where active;

comment on table set_catalog is
  'Bibliothèque fixe de décors : habille les décors du moteur (SETS) d''un nom, d''une catégorie et d''une image 9:16 du lieu vide.';
comment on column set_catalog.engine_set is
  'Clé du décor dans packages/shared/src/catalog.ts. La table ne crée aucun décor : elle en présente un qui existe.';
comment on column set_catalog.image_path is
  'Rendu 9:16 du décor SANS personnage. Avec un personnage, la vignette promettrait une scène.';

create or replace function touch_set_catalog() returns trigger
  language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger set_catalog_touch before update on set_catalog
  for each row execute function touch_set_catalog();

-- ---------- RLS ----------
alter table set_catalog enable row level security;

-- Même raisonnement que character_catalog : un catalogue n'est pas une
-- donnée personnelle. Tout le monde lit les fiches ACTIVES ; les autres ne
-- sortent que pour l'administrateur, qui les prépare.
create policy set_catalog_read_active on set_catalog
  for select to anon, authenticated using (active);

create policy set_catalog_admin_all on set_catalog
  for all to authenticated using (is_admin()) with check (is_admin());

-- ---------- droits de table ----------
-- La RLS filtre les LIGNES ; elle ne donne pas le droit d'interroger la
-- table. Sans `grant`, `authenticated` reçoit « permission denied for table »
-- avant même que la politique soit consultée.
--
-- En production, un projet Supabase pose des privilèges par défaut qui
-- couvrent les tables créées ensuite par `postgres`, et c'est ce qui faisait
-- tenir `voices` et `character_catalog`, qui n'ont jamais accordé ces droits.
-- C'est une dépendance invisible : elle ne se voit nulle part dans le dépôt,
-- et un harnais Postgres nu (supabase/tests) ne la reproduit pas — raison
-- pour laquelle aucun test SQL ne couvrait ces deux tables. On l'écrit donc
-- noir sur blanc ici, pour les trois tables de catalogue. Un `grant` qui
-- répète un privilège déjà donné ne change rien.
grant select on set_catalog to anon, authenticated;
grant insert, update, delete on set_catalog to authenticated;   -- filtré par is_admin()
grant select on voices, character_catalog to anon, authenticated;
grant insert, update, delete on voices, character_catalog to authenticated;  -- filtré par is_admin()

-- ---------- quelles histoires utilisent ce décor ----------
-- projects.set_default porte déjà la CLÉ MOTEUR du décor choisi, et c'est
-- elle que lit le rendu. On ajoute la fiche séparément : si la fiche est
-- renommée, recatégorisée ou supprimée plus tard, le rendu d'un projet déjà
-- livré ne bouge pas d'un pixel.
alter table projects
  add column set_catalog_id uuid references set_catalog(id) on delete set null;

comment on column projects.set_catalog_id is
  'Fiche de décor choisie. Null pour un projet créé avant le catalogue, ou quand l''IA choisit. La clé moteur reste dans set_default : c''est elle qui rend.';

create index projects_set_catalog on projects (set_catalog_id) where set_catalog_id is not null;

-- Combien d'histoires utilisent chaque fiche. Agrégée en base plutôt que
-- comptée écran par écran : l'administration en affiche une ligne par fiche,
-- et une requête par ligne serait une requête de trop.
create or replace function set_catalog_usage()
returns table (set_catalog_id uuid, stories bigint)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, count(p.id)
  from set_catalog c
  left join projects p on p.set_catalog_id = c.id
  where is_admin()
  group by c.id
$$;

comment on function set_catalog_usage() is
  'Nombre d''histoires par fiche de décor. security definer pour traverser la RLS de projects, mais ne renvoie rien si l''appelant n''est pas administrateur.';

revoke all on function set_catalog_usage() from public;
grant execute on function set_catalog_usage() to authenticated;

-- ---------- les quatre fiches de départ ----------
-- Une fiche par décor du moteur, INACTIVES et SANS IMAGE : c'est l'état vrai
-- tant que les rendus 9:16 n'ont pas été produits (docs/images-a-fournir.md
-- dit exactement lesquels). La contrainte `set_catalog_actif_a_une_image`
-- interdit d'ailleurs de les activer avant.
--
-- Les saisir ici plutôt qu'à la main : taper quatre fois un nom et une
-- catégorie dans un formulaire est un travail de copie. La décision — quelle
-- image, et la légende qui lui correspond — reste dans l'administration.
insert into set_catalog (slug, name, engine_set, category, blurb, position) values
  ('salle-de-classe', 'Salle de classe', 'classroom_day', 'ecole',     'Pupitres en rangées, grand tableau, fenêtres à gauche.', 1),
  ('chambre-nuit',    'Chambre de nuit', 'bedroom_night',  'maison',    'Lumière bleue, lit, bureau avec console.',              2),
  ('couloir',         'Couloir',         'corridor',       'ecole',     'Couloir du collège, casiers des deux côtés.',           3),
  ('rue',             'Rue',             'street_day',     'exterieur', 'Rue de ville en journée.',                              4)
on conflict (slug) do nothing;
