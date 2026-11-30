-- Schéma initial Storybloc — §8 du cahier des charges, avec les manques
-- relevés à l'analyse :
--   * `stripe_events` : annoncée au §9 pour l'idempotence, absente des 9 tables.
--   * `moderation_logs` : le §10 promet un journal des refus, sans table.
--   * réservation de crédits : le §9 parle de crédits « réservés puis débités »,
--     mais le registre n'avait aucune notion de réservation — c'est là que se
--     loge le double débit quand un worker reprend un job après un crash.
--   * `catalog_version` : un décor qui évolue ne doit pas changer le rendu
--     d'un projet déjà livré.
--   * `voice_model` : mesuré au spike, 1671 ms d'écart de timing entre deux
--     modèles de voix. Changer de modèle invalide la timeline, il faut donc
--     savoir avec lequel un script a été calé.

create extension if not exists "pgcrypto";

-- ---------- énumérations ----------
create type plan_tier       as enum ('free','starter','createur','pro');
create type project_status  as enum ('draft','scripting','storyboard','rendering','ready','failed');
create type render_stage    as enum ('queued','script','voice','shots','render','done','failed');
create type credit_reason   as enum ('subscription','pack','reserve','refund','adjustment');
create type moderation_verdict as enum ('allowed','refused');

-- ---------- profils ----------
create table profiles (
  id                 uuid primary key references auth.users(id) on delete cascade,
  display_name       text,
  locale             text not null default 'fr',
  plan               plan_tier not null default 'free',
  stripe_customer_id text unique,
  -- Majorité numérique à 15 ans en France, et Stripe exige 18 ans pour payer.
  -- Sans cette date on ne peut ni facturer ni justifier la base légale RGPD.
  birth_date         date,
  deleted_at         timestamptz,
  created_at         timestamptz not null default now()
);

-- Créé automatiquement à l'inscription.
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ---------- crédits ----------
-- Registre strictement en ajout : jamais d'UPDATE, jamais de DELETE.
-- Le solde est la somme des deltas.
create table credit_ledger (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references profiles(id) on delete cascade,
  delta      integer not null check (delta <> 0),
  reason     credit_reason not null,
  job_id     uuid,
  note       text,
  created_at timestamptz not null default now()
);

create index credit_ledger_user_idx on credit_ledger (user_id, id desc);

-- CLÉ DE VOÛTE DE L'IDEMPOTENCE : un job ne peut réserver qu'une fois et ne
-- peut être remboursé qu'une fois. Un worker qui reprend un job après un
-- crash se heurte à cette contrainte au lieu de débiter deux fois.
create unique index credit_ledger_job_reason_uniq
  on credit_ledger (job_id, reason)
  where job_id is not null and reason in ('reserve','refund');

create table subscriptions (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references profiles(id) on delete cascade,
  stripe_subscription_id text not null unique,
  price_id               text not null,
  status                 text not null,
  current_period_end     timestamptz,
  updated_at             timestamptz not null default now()
);

create index subscriptions_user_idx on subscriptions (user_id);

-- Idempotence des webhooks Stripe : annoncée au §9, elle a besoin d'une table.
create table stripe_events (
  id           text primary key,          -- l'id de l'événement Stripe
  type         text not null,
  processed_at timestamptz not null default now()
);

-- ---------- contenu ----------
create table characters (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references profiles(id) on delete cascade,
  name         text not null,
  skin         text not null,
  hair         text not null,
  hair_color   text not null,
  outfit_color text not null,
  glasses      boolean not null default false,
  created_at   timestamptz not null default now(),
  unique (user_id, name)
);

create table projects (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references profiles(id) on delete cascade,
  title           text,
  idea            text not null,
  duration_s      integer not null check (duration_s in (30,60,90,120)),
  tone            text not null,
  voice           text not null,
  set_default     text,
  caption_style   text not null default 'reference',
  status          project_status not null default 'draft',
  -- Fige la version du catalogue d'assets : un décor qui évolue ne doit pas
  -- changer le rendu d'un projet déjà livré.
  catalog_version integer not null default 1,
  created_at      timestamptz not null default now()
);

create index projects_user_idx on projects (user_id, created_at desc);

create table scripts (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  version     integer not null,
  lines       jsonb not null,
  hook        text,
  description text,
  hashtags    text[],
  model       text not null,
  -- Le modèle de voix fait partie de l'identité du script : les timings mot à
  -- mot en dépendent, donc la timeline aussi.
  voice_model text,
  tokens_in   integer,
  tokens_out  integer,
  created_at  timestamptz not null default now(),
  unique (project_id, version)
);

create table shots (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  idx         integer not null,
  start_ms    integer not null,
  end_ms      integer not null,
  spec        jsonb not null,            -- validé par Zod avant insertion
  preview_url text,
  constraint shots_duration_positive check (end_ms > start_ms),
  unique (project_id, idx)
);

create table render_jobs (
  id              uuid primary key default gen_random_uuid(),
  project_id      uuid not null references projects(id) on delete cascade,
  stage           render_stage not null default 'queued',
  progress        numeric(5,2) not null default 0,
  attempt         integer not null default 0,
  error           text,
  credits_charged integer not null default 0,
  cost_eur        numeric(10,4),
  output_url      text,
  srt_url         text,
  thumbnail_url   text,
  started_at      timestamptz,
  finished_at     timestamptz,
  created_at      timestamptz not null default now()
);

create index render_jobs_project_idx on render_jobs (project_id, created_at desc);
create index render_jobs_stage_idx   on render_jobs (stage) where stage not in ('done','failed');

create table api_usage (
  id         bigint generated always as identity primary key,
  job_id     uuid references render_jobs(id) on delete set null,
  user_id    uuid references profiles(id) on delete set null,
  provider   text not null,              -- anthropic | elevenlabs | aws
  model      text not null,
  units      numeric(12,2) not null,     -- jetons, caractères, ou CPU-s
  cost_eur   numeric(10,5) not null,
  created_at timestamptz not null default now()
);

create index api_usage_job_idx on api_usage (job_id);
create index api_usage_day_idx on api_usage (created_at desc);

-- Journal des refus, promis au §10.
create table moderation_logs (
  id         bigint generated always as identity primary key,
  user_id    uuid references profiles(id) on delete set null,
  project_id uuid references projects(id) on delete set null,
  -- « idea » pour le filtre d'entrée, « script » pour le script FINAL édité.
  -- Le second manquait : l'utilisateur peut réécrire librement chaque réplique
  -- dans l'éditeur après avoir passé le filtre d'entrée.
  surface    text not null check (surface in ('idea','script')),
  verdict    moderation_verdict not null,
  categories text[],
  excerpt    text,
  model      text,
  created_at timestamptz not null default now()
);

create index moderation_logs_user_idx on moderation_logs (user_id, created_at desc);
