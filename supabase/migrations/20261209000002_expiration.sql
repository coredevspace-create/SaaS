-- Suppression automatique des fichiers à 90 jours.
--
-- CE QUI EXISTAIT : la promesse. La FAQ, les conditions d'utilisation et la
-- politique de confidentialité annoncent toutes les trois que les vidéos sont
-- conservées 90 jours puis supprimées. Rien ne le faisait. Trois textes
-- publics affirmaient un comportement que le code n'avait pas.
--
-- CE QU'ON AJOUTE : de quoi suivre l'état d'un projet vis-à-vis de cette
-- échéance, et rien de plus. La suppression elle-même ne peut pas vivre en
-- SQL : effacer une ligne de `storage.objects` ne libère pas l'objet stocké,
-- il faut passer par l'API Storage. C'est donc une tâche planifiée côté
-- application (apps/web/app/api/cron/expiration) qui fait le travail, et ces
-- colonnes qui en gardent la trace.
--
-- POURQUOI DES COLONNES ET PAS UNE VALEUR D'ÉNUMÉRATION « expired ».
-- `projects.status` décrit où en est le PIPELINE : brouillon, écriture,
-- storyboard, rendu, prête, échec. L'expiration est orthogonale — un projet
-- en échec expire comme un autre, et un projet expiré reste « prête » du
-- point de vue du pipeline, avec son script lisible. Écraser son statut
-- perdrait cette information pour n'en gagner aucune. Au passage, ajouter une
-- valeur à une énumération PostgreSQL se fait hors transaction, ce qui est un
-- mauvais point de départ pour une migration.

alter table projects
  -- Horodatage de la purge. Null = les fichiers sont encore là.
  add column files_expired_at timestamptz,
  -- Horodatage de l'avertissement J-7, posé une seule fois. C'est lui qui
  -- empêche d'envoyer le même email tous les jours pendant une semaine.
  add column expiry_warned_at timestamptz;

comment on column projects.files_expired_at is
  'Date de suppression des fichiers (vidéo, audio, aperçus, SRT). Le projet et son script restent lisibles.';
comment on column projects.expiry_warned_at is
  'Date d''envoi de l''avertissement J-7. Posé une seule fois : il garantit qu''on n''avertit pas deux fois.';

-- Les deux balayages quotidiens lisent « les projets créés avant telle date
-- et pas encore traités ». Sans index, c'est un parcours complet de la table
-- chaque jour ; partiel, parce que seules les lignes NON traitées sont
-- intéressantes, et elles sont une minorité qui le reste.
create index projects_a_expirer on projects (created_at)
  where files_expired_at is null;

-- ---------- la rétention, en un seul endroit ----------
--
-- 90 jours est écrit dans trois textes publics et dans le code. Le chiffre
-- vit ici pour la base (fonction immuable, donc utilisable en index si besoin)
-- et dans apps/web/lib/retention/regle.ts pour l'application. Les deux sont
-- vérifiés par un test : si l'un bouge sans l'autre, le test tombe.
create function retention_days() returns integer
  language sql immutable as $$ select 90 $$;

comment on function retention_days() is
  'Durée de conservation des fichiers, en jours. Annoncée dans la FAQ, les CGU et la politique de confidentialité.';

-- ---------- ces colonnes ne sont pas au client ----------
--
-- La politique `projects_own` est « for all » : un compte peut modifier
-- n'importe quelle colonne de SES projets. C'était sans conséquence jusqu'ici.
-- Avec `files_expired_at`, ça en a une : un compte qui pose lui-même cette
-- date sort définitivement son projet du balayage, et ses fichiers ne sont
-- jamais supprimés. Même chose avec `created_at` : le repousser chaque mois
-- repousse l'échéance d'autant. La rétention annoncée publiquement
-- deviendrait facultative, au choix de chacun, et le stockage grossirait sans
-- limite.
--
-- On remet donc ces trois colonnes à leur valeur précédente pour tout rôle
-- soumis à la RLS. Le test est `rolbypassrls` plutôt qu'une liste de noms de
-- rôles : c'est exactement la question posée — « ce rôle est-il la tâche
-- planifiée, ou un visiteur ? » — et elle ne se périme pas si Supabase
-- renomme ses rôles.
--
-- Remise en place silencieuse, et non exception : l'application ne cherche
-- jamais à écrire ces colonnes, donc une erreur ne signalerait rien
-- d'utile ; elle casserait en revanche toute mise à jour envoyée avec la
-- ligne entière.
-- `security invoker` (le défaut) est ici une condition de fonctionnement, pas
-- une préférence : sous `security definer`, `current_user` vaut le
-- PROPRIÉTAIRE de la fonction, qui contourne la RLS — la condition ci-dessous
-- serait vraie pour tout le monde et le garde-fou ne garderait rien. Mesuré :
-- avec `security definer`, un compte authentifié posait bien lui-même sa date
-- d'expiration.
create function projects_garder_retention() returns trigger
  language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from pg_roles where rolname = current_user and rolbypassrls) then
    new.created_at       := old.created_at;
    new.files_expired_at := old.files_expired_at;
    new.expiry_warned_at := old.expiry_warned_at;
  end if;
  return new;
end $$;

create trigger projects_garder_retention
  before update on projects
  for each row execute function projects_garder_retention();

comment on function projects_garder_retention() is
  'Empêche un compte de repousser lui-même l''expiration de ses fichiers (created_at, files_expired_at, expiry_warned_at).';
