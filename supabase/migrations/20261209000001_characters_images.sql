-- Bibliothèque de personnages : la fiche illustrée.
--
-- CE QUI EXISTAIT. `characters` ne portait que les paramètres du personnage
-- 3D en blocs : teinte de peau, coiffure, couleurs, lunettes. C'est ce que le
-- moteur de rendu sait dessiner, et ça ne change pas ici.
--
-- CE QU'ON AJOUTE. Une FICHE : une description en français, une image de
-- référence produite par Gemini, la voix qui porte le personnage, et
-- l'historique des images générées pour lui.
--
-- CE QUE ÇA NE FAIT PAS. L'image de Gemini n'entre PAS dans le rendu. Le
-- moteur dessine des personnages procéduraux ; une image fixe ne s'anime pas,
-- ne tourne pas, ne change pas de pose. La fiche sert à voir son personnage,
-- à le retrouver, et à décider plus tard (docs/personnages-images.md) ce
-- qu'on fait de ces images dans les vidéos. Les colonnes de style restent
-- donc la source de vérité du rendu.

alter table characters
  -- La description libre saisie par l'utilisateur, telle quelle. C'est elle
  -- qui a servi à produire l'image ET à déduire les paramètres 3D.
  add column description   text check (description is null or length(description) <= 600),
  -- « bucket/chemin » de l'image courante, comme scripts.audio_path. Bucket
  -- PRIVÉ : une fiche de personnage appartient à son auteur.
  add column image_path    text,
  -- La voix du personnage, identifiant ElevenLabs. Volontairement sans clé
  -- étrangère vers `voices`, pour la même raison que projects.voice.
  add column voice         text;

comment on column characters.description is
  'Description libre saisie par l''utilisateur. Sert de base au prompt image et à la déduction des paramètres 3D.';
comment on column characters.image_path is
  'Image de référence courante (bucket/chemin). Ne participe PAS au rendu : voir docs/personnages-images.md.';
comment on column characters.voice is
  'Identifiant ElevenLabs de la voix du personnage. Sans clé étrangère : un personnage garde sa voix même si elle quitte le catalogue.';

-- ---------- l'historique des images ----------
--
-- Une ligne par image produite. Régénérer ou retoucher n'écrase rien : on
-- empile, et `characters.image_path` désigne celle qui est affichée. Deux
-- raisons, et la seconde compte autant que la première :
--   · une retouche peut être moins bonne que l'image d'avant, et il faut
--     pouvoir y revenir sans la repayer ;
--   · chaque image a coûté un appel facturé. Les jeter en silence, c'est
--     jeter de l'argent déjà dépensé.
create table character_images (
  id           uuid primary key default gen_random_uuid(),
  character_id uuid not null references characters(id) on delete cascade,
  user_id      uuid not null references profiles(id) on delete cascade,
  -- « bucket/chemin » dans le Storage.
  path         text not null,
  -- Le prompt COMPLET envoyé au modèle, style maître compris. C'est ce qui
  -- permet de comprendre, six mois plus tard, pourquoi une image ressemble à
  -- ce qu'elle est — et de rejouer exactement la même demande.
  prompt       text not null,
  -- L'instruction de retouche, si cette image vient d'une retouche.
  instruction  text,
  model        text not null,
  -- Version du style maître (lib/characters/style.ts). Quand le style
  -- change, on sait quelles fiches ont été produites avec l'ancien.
  style_version integer not null default 1,
  created_at   timestamptz not null default now()
);

create index character_images_par_personnage on character_images (character_id, created_at desc);

alter table character_images enable row level security;

create policy character_images_own on character_images
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------- le bucket ----------
-- PRIVÉ, contrairement aux échantillons de voix : une fiche de personnage est
-- la création d'un utilisateur, pas un catalogue public. Les images sont
-- servies par URL signée d'une heure (lib/storage.ts).
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public)
    values ('characters', 'characters', false)
    on conflict (id) do nothing;
  end if;
end $$;

-- Chacun n'écrit et ne lit que dans son propre dossier, nommé par son
-- identifiant : `characters/<user_id>/<character_id>/<horodatage>.png`.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'objects') then
    execute $p$
      create policy characters_bucket_own on storage.objects
        for all to authenticated
        using (bucket_id = 'characters' and (storage.foldername(name))[1] = auth.uid()::text)
        with check (bucket_id = 'characters' and (storage.foldername(name))[1] = auth.uid()::text)
    $p$;
  end if;
exception
  when duplicate_object then null;
end $$;

-- Sans ce droit, la politique ci-dessus ne sert à rien : `authenticated` n'a
-- aucun privilège par défaut sur une table nouvelle (cf. la liste de grants
-- de 20261130000002).
grant select, insert, update, delete on character_images to authenticated;

-- ---------- le journal de modération s'ouvre aux descriptions ----------
-- Le §10 ne connaissait que l'idée et le script. Une description de
-- personnage passe par le MÊME filtre (packages/shared/src/moderation.ts) :
-- ses refus doivent atterrir dans le même journal, sinon ils ne sont nulle
-- part. « background » est ajouté dès maintenant pour que la bibliothèque de
-- décors n'ait pas à retoucher cette contrainte.
alter table moderation_logs drop constraint moderation_logs_surface_check;
alter table moderation_logs add constraint moderation_logs_surface_check
  check (surface in ('idea','script','character','background'));

-- Le journal reste écrit par le rôle SERVICE, comme avant, même quand c'est
-- l'application web qui le remplit. Donner le droit d'insérer à
-- `authenticated` rendrait ce journal falsifiable : n'importe quel client
-- pourrait y poser des lignes « allowed » à son nom. Un registre de refus
-- qu'on peut écrire soi-même ne prouve rien.

-- ---------- quelles histoires utilisent quel personnage ----------
--
-- La fiche doit dire « il apparaît dans ces histoires ». Cette information
-- n'existait nulle part : les personnages choisis à la création partaient
-- dans le payload de la tâche de pipeline (`characterIds`), qui est une file
-- de travail, pas un registre. Un payload purgé emportait le lien avec lui.
--
-- D'où cette table : deux colonnes, écrites au lancement du storyboard,
-- lues par la fiche. `on delete cascade` des deux côtés — supprimer un
-- personnage ne doit pas laisser de lien mort, supprimer un projet non plus.
create table project_characters (
  project_id   uuid not null references projects(id) on delete cascade,
  character_id uuid not null references characters(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (project_id, character_id)
);

create index project_characters_par_personnage on project_characters (character_id);

alter table project_characters enable row level security;

-- Le lien n'est visible et écrivable que si le projet ET le personnage
-- appartiennent à l'utilisateur. On passe par les deux tables plutôt que de
-- recopier un user_id ici : une colonne dupliquée finit par mentir.
--
-- Les DEUX conditions, et pas seulement le projet : vérifié sur un Postgres
-- jetable, une politique qui ne regardait que le projet laissait un compte
-- poser un lien vers le personnage d'un autre. Le contrôle de clé étrangère,
-- lui, ne passe pas par la RLS — il voit toutes les lignes.
create policy project_characters_own on project_characters
  for all to authenticated
  using (
    exists (select 1 from projects p where p.id = project_id and p.user_id = auth.uid())
    and exists (select 1 from characters c where c.id = character_id and c.user_id = auth.uid())
  )
  with check (
    exists (select 1 from projects p where p.id = project_id and p.user_id = auth.uid())
    and exists (select 1 from characters c where c.id = character_id and c.user_id = auth.uid())
  );

grant select, insert, delete on project_characters to authenticated;
