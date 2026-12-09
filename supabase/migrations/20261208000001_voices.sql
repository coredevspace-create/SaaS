-- Catalogue des voix ElevenLabs, en base.
--
-- POURQUOI EN BASE ET PAS DANS LE CODE.
-- Jusqu'ici la liste des voix vivait dans packages/shared/src/catalog.ts, en
-- dur, avec une seule entrée. Ajouter une voix demandait un déploiement, et
-- le schéma Zod du projet enfermait l'identifiant dans un `z.enum` : une
-- vidéo créée avec une voix retirée du code devenait invalide
-- rétroactivement. Une liste qui change au rythme du catalogue ElevenLabs
-- n'est pas du code, c'est une donnée.
--
-- CE QUE LA TABLE GARANTIT.
--   · un identifiant ElevenLabs n'entre qu'une fois : `unique (elevenlabs_id)` ;
--   · l'ordre d'affichage est explicite (`position`), pas l'ordre d'insertion ;
--   · une voix retirée est DÉSACTIVÉE, jamais supprimée — les projets déjà
--     rendus gardent une référence qui veut encore dire quelque chose ;
--   · l'échantillon est généré UNE FOIS et son chemin est stocké. Écouter une
--     voix ne doit jamais coûter un appel à l'API : c'est le genre de détail
--     qui transforme une page de sélection en facture.

-- ---------- énumérations ----------
-- Deux axes de filtrage, et deux seulement : c'est ce qu'on sait dire d'une
-- voix sans l'avoir écoutée. Le reste est dans la description.
create type voice_gender as enum ('homme', 'femme', 'neutre');
create type voice_age    as enum ('jeune', 'adulte', 'age');

create table voices (
  id            uuid primary key default gen_random_uuid(),
  -- L'identifiant chez ElevenLabs. C'est LUI qui part dans l'appel de
  -- synthèse ; l'uuid ci-dessus n'est qu'une clé interne.
  elevenlabs_id text not null unique,
  -- Nom affiché. Repris de l'API à l'ajout, modifiable ensuite : le nom
  -- public d'une voix de la bibliothèque ElevenLabs n'est pas toujours celui
  -- qu'on veut montrer à un créateur francophone.
  name          text not null,
  gender        voice_gender not null,
  age_bracket   voice_age not null,
  -- Une phrase, pas un paragraphe : elle s'affiche sous le nom dans une carte.
  description   text,
  -- Code de langue ISO. `fr` pour tout le catalogue de départ ; la colonne
  -- existe pour le jour où le produit parlera une autre langue.
  language      text not null default 'fr',
  active        boolean not null default true,
  position      integer not null default 0,

  -- ---------- l'échantillon ----------
  -- « bucket/chemin » dans Supabase Storage, comme scripts.audio_path.
  sample_path   text,
  -- La phrase effectivement synthétisée, gardée avec le fichier : si on
  -- change la phrase de référence un jour, on saura quelles voix ont été
  -- enregistrées avec l'ancienne.
  sample_text   text,
  sample_model  text,
  sample_at     timestamptz,

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- L'ordre d'affichage, et rien d'autre : la liste est courte, c'est le seul
-- index dont elle a besoin.
create index voices_order_idx on voices (active, position, created_at);

create function touch_voice() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger voices_touch before update on voices
  for each row execute function touch_voice();

-- ---------- RLS ----------
alter table voices enable row level security;

-- Tout le monde lit les voix ACTIVES : c'est un catalogue, pas une donnée
-- personnelle. Les voix désactivées ne sortent que pour l'admin — mais une
-- vidéo déjà faite avec une voix désactivée reste lisible, parce que le
-- rendu ne relit pas cette table.
create policy voices_read_active on voices
  for select to anon, authenticated using (active);

create policy voices_admin_all on voices
  for all to authenticated using (is_admin()) with check (is_admin());

-- ---------- stockage des échantillons ----------
-- Bucket PUBLIC, contrairement à `audio` et `renders`.
--
-- C'est un choix, pas un oubli : un échantillon est une phrase neutre lue par
-- une voix du catalogue, identique pour tout le monde, et la page de sélection
-- en affiche une douzaine d'un coup. En privé, chaque affichage demanderait
-- autant d'URL signées, régénérées à chaque chargement, et le navigateur ne
-- pourrait rien mettre en cache. Rien de personnel n'y est déposé.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public)
    values ('voice-samples', 'voice-samples', true)
    on conflict (id) do nothing;
  end if;
end $$;

-- Seul l'admin dépose ou remplace un échantillon ; la lecture est publique
-- par le bucket lui-même.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'objects') then
    execute $p$
      create policy voice_samples_admin_write on storage.objects
        for all to authenticated
        using (bucket_id = 'voice-samples' and is_admin())
        with check (bucket_id = 'voice-samples' and is_admin())
    $p$;
  end if;
exception
  when duplicate_object then null;
end $$;

-- ---------- la voix d'un projet ----------
-- `projects.voice` reste un `text` libre : il porte l'identifiant ElevenLabs
-- au moment de la création. On n'y met PAS de clé étrangère vers `voices` —
-- une voix supprimée du catalogue rendrait alors impossible la lecture d'un
-- projet ancien, et c'est exactement ce qu'on veut éviter.
comment on column projects.voice is
  'Identifiant ElevenLabs de la voix choisie. Volontairement sans clé étrangère vers voices : un projet rendu garde sa voix même si elle quitte le catalogue.';

-- ---------- la voix déjà en production ----------
-- Ce n'est PAS un jeu de données d'exemple : c'est la seule voix qui était
-- écrite en dur dans packages/shared, celle avec laquelle les projets déjà
-- créés ont été rendus. Sans cette ligne, la table serait vide au premier
-- déploiement et plus personne ne pourrait lancer de vidéo.
--
-- `sample_path` pointe vers le fichier servi par l'application
-- (apps/web/public/voices/guillaume.mp3), pas vers le bucket : l'écoute
-- fonctionne dès le déploiement, avant que l'administration n'ait généré quoi
-- que ce soit. Au premier « Générer l'extrait », le chemin bascule sur
-- `voice-samples/…` et c'est le bucket qui sert.
insert into voices (elevenlabs_id, name, gender, age_bracket, description, language, position, sample_path, sample_text, sample_model, sample_at)
values (
  'N6vE6dp4ouYqQlMCBL5j',
  'Guillaume',
  'homme',
  'jeune',
  'Narration posée, ton intime',
  'fr',
  0,
  '/voices/guillaume.mp3',
  'Bonjour ! Ici, je raconte des histoires en vidéo. Une idée au départ, une voix pour la porter, et tout le reste suit. C''est peut-être moi qui raconterai la tienne.',
  'eleven_multilingual_v2',
  now()
)
on conflict (elevenlabs_id) do nothing;
