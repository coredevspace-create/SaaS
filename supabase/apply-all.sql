-- ============================================================================
-- Storybloc — schéma complet, à coller dans l'éditeur SQL de Supabase.
--
--   Dashboard → SQL Editor → New query → coller → Run
--
-- Généré depuis supabase/migrations/ ; ne pas modifier ce fichier à la main,
-- regénérer avec : supabase/build-apply-all.sh
--
-- Le schéma `auth`, la fonction auth.uid() et les rôles anon / authenticated /
-- service_role sont fournis par Supabase : ils ne sont pas créés ici.
--
-- Rejouable : les migrations utilisent create extension if not exists et
-- create or replace. En revanche un `create table` sur une table existante
-- échouera — c'est voulu, pour ne pas écraser des données en silence.
-- ============================================================================


-- ─── 20261130000001_schema.sql ───────────────────────────────────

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


-- ─── 20261130000002_rls_and_credits.sql ──────────────────────────

-- RLS et logique de crédits.
--
-- Principe du §8 : lecture et écriture limitées au propriétaire pour le
-- contenu ; registre de crédits, abonnements, jobs et usage API en lecture
-- seule pour le propriétaire, écriture réservée au rôle service (worker et
-- webhooks). Dans Supabase, `service_role` contourne la RLS : il suffit donc
-- de NE PAS créer de politique d'écriture pour `authenticated`.

alter table profiles        enable row level security;
alter table credit_ledger   enable row level security;
alter table subscriptions   enable row level security;
alter table stripe_events   enable row level security;
alter table characters      enable row level security;
alter table projects        enable row level security;
alter table scripts         enable row level security;
alter table shots           enable row level security;
alter table render_jobs     enable row level security;
alter table api_usage       enable row level security;
alter table moderation_logs enable row level security;

-- ---------- contenu : le propriétaire lit et écrit ----------
create policy profiles_own on profiles
  for select using (id = auth.uid());
create policy profiles_update_own on profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

create policy characters_own on characters
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy projects_own on projects
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Scripts et plans n'ont pas de user_id : l'appartenance passe par le projet.
create policy scripts_own on scripts
  for all
  using (exists (select 1 from projects p where p.id = scripts.project_id and p.user_id = auth.uid()))
  with check (exists (select 1 from projects p where p.id = scripts.project_id and p.user_id = auth.uid()));

create policy shots_own on shots
  for all
  using (exists (select 1 from projects p where p.id = shots.project_id and p.user_id = auth.uid()))
  with check (exists (select 1 from projects p where p.id = shots.project_id and p.user_id = auth.uid()));

-- ---------- lecture seule : écriture réservée au rôle service ----------
create policy credit_ledger_read on credit_ledger
  for select using (user_id = auth.uid());

create policy subscriptions_read on subscriptions
  for select using (user_id = auth.uid());

create policy render_jobs_read on render_jobs
  for select
  using (exists (select 1 from projects p where p.id = render_jobs.project_id and p.user_id = auth.uid()));

create policy api_usage_read on api_usage
  for select using (user_id = auth.uid());

create policy moderation_logs_read on moderation_logs
  for select using (user_id = auth.uid());

-- `stripe_events` ne concerne jamais le client : aucune politique, donc aucun
-- accès pour `authenticated`. Seul le rôle service y touche.

-- ---------- solde ----------
create function credit_balance(p_user uuid)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(delta), 0)::integer from credit_ledger where user_id = p_user;
$$;

-- Coût d'un projet, en crédits. 1 crédit = 30 s (§9).
-- Le mode qualité maximale (Opus) consomme 1,5 fois plus : mesuré, Opus 5.5
-- coûte environ le double de Sonnet 5.5 sur l'étape script + mise en scène.
create function credits_for_project(p_project uuid)
returns integer language sql stable security definer set search_path = public as $$
  select ceil((p.duration_s::numeric / 30) * case when p.tone = 'quality_max' then 1.5 else 1 end)::integer
  from projects p where p.id = p_project;
$$;

-- ---------- réservation ----------
-- Appelée au lancement du rendu. Transactionnelle, et refuse si le solde est
-- insuffisant (§8).
--
-- Deux protections contre le double débit :
--   1. le verrou sur la ligne `profiles` sérialise les appels concurrents du
--      même utilisateur — sans lui, deux rendus lancés en même temps lisent
--      le même solde et le font passer en négatif ;
--   2. l'index unique (job_id, reason) rejette une seconde réservation pour
--      le même job, par exemple quand un worker reprend après un crash.
create function reserve_credits(p_project uuid, p_job uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_user    uuid;
  v_cost    integer;
  v_balance integer;
begin
  select user_id into v_user from projects where id = p_project;
  if v_user is null then
    raise exception 'projet introuvable: %', p_project using errcode = 'P0002';
  end if;

  -- Sérialise les réservations concurrentes de cet utilisateur.
  perform 1 from profiles where id = v_user for update;

  v_cost := credits_for_project(p_project);
  v_balance := credit_balance(v_user);

  if v_balance < v_cost then
    raise exception 'crédits insuffisants: % requis, % disponibles', v_cost, v_balance
      using errcode = 'P0001';
  end if;

  insert into credit_ledger (user_id, delta, reason, job_id, note)
  values (v_user, -v_cost, 'reserve', p_job, 'rendu ' || p_project);

  update render_jobs set credits_charged = v_cost where id = p_job;
  return v_cost;
exception
  when unique_violation then
    -- Déjà réservé pour ce job : on ne débite pas deux fois.
    return (select -delta from credit_ledger
            where job_id = p_job and reason = 'reserve' limit 1);
end $$;

-- Remboursement automatique si le rendu échoue (§9).
create function refund_credits(p_job uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_user uuid;
  v_cost integer;
begin
  select user_id, -delta into v_user, v_cost
  from credit_ledger where job_id = p_job and reason = 'reserve' limit 1;

  if v_user is null then
    return 0;  -- rien n'avait été réservé
  end if;

  insert into credit_ledger (user_id, delta, reason, job_id, note)
  values (v_user, v_cost, 'refund', p_job, 'échec du rendu');

  return v_cost;
exception
  when unique_violation then
    return 0;  -- déjà remboursé
end $$;

-- Le registre est strictement en ajout : on l'impose plutôt que de l'espérer.
create function credit_ledger_append_only() returns trigger
language plpgsql as $$
begin
  raise exception 'credit_ledger est en ajout seul : ni UPDATE ni DELETE';
end $$;

create trigger credit_ledger_no_update
  before update or delete on credit_ledger
  for each row execute function credit_ledger_append_only();

revoke execute on function reserve_credits(uuid, uuid) from public, anon, authenticated;
revoke execute on function refund_credits(uuid)        from public, anon, authenticated;

-- ---------- privilèges de table ----------
-- La RLS filtre les LIGNES ; elle ne donne aucun accès à la TABLE. Sans ces
-- GRANT, un client authentifié se heurte à « permission denied » avant même
-- que les politiques s'appliquent.
--
-- Un projet Supabase accorde ces droits automatiquement via ses privilèges
-- par défaut, donc l'oubli ne se voit pas en production — mais il rend le
-- schéma intestable ailleurs et casse dès qu'on crée une table hors du rôle
-- attendu. On l'écrit donc explicitement.
grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on
  projects, scripts, shots, characters
  to authenticated;

grant select on
  credit_ledger, subscriptions, render_jobs, api_usage, moderation_logs
  to authenticated;

grant select, update on profiles to authenticated;

-- `stripe_events` ne reçoit RIEN : seul le rôle service y accède.


-- ─── 20261130000003_realtime_render_jobs.sql ─────────────────────

-- Temps réel sur l'avancement des rendus (§4 : « suivi en temps réel »).
--
-- Supabase Realtime ne diffuse que les tables de la publication
-- `supabase_realtime`, et aucune migration ne l'ajoutait : l'écran « Rendu en
-- cours » n'aurait jamais reçu un seul événement. Les changements diffusés
-- passent par la RLS (`render_jobs_read`) : un utilisateur ne reçoit que les
-- jobs de ses propres projets.
--
-- La publication n'existe que sur un projet Supabase : on ne l'exige pas,
-- pour que les migrations rejouent sur le Postgres nu des tests.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'render_jobs'
     ) then
    alter publication supabase_realtime add table public.render_jobs;
  end if;
end $$;


-- ─── 20261201000004_pipeline_tasks.sql ───────────────────────────

-- File de tâches du pipeline, et colonnes qui manquaient pour le brancher.
--
-- Pourquoi une table plutôt que pgmq (Supabase Queues) :
--   * la réservation des crédits, la création du render_job et la mise en
--     file doivent réussir ou échouer ENSEMBLE : ici c'est une transaction ;
--   * l'utilisateur lit l'état de ses tâches par la RLS, sans autre canal ;
--   * c'est testable sur le Postgres nu de supabase/tests, pgmq ne l'est pas.
-- Le worker prend les tâches avec `FOR UPDATE SKIP LOCKED` : plusieurs
-- workers peuvent tourner sans jamais prendre la même.

-- ---------- colonnes manquantes ----------
alter table projects
  -- Mode qualité max (Opus). Avant : détourné dans `tone = 'quality_max'`,
  -- ce qui écrasait le vrai ton de la vidéo.
  add column quality boolean not null default false,
  -- Régénérations de scène (§9 : 5 gratuites par projet). Incrémenté par le
  -- service, jamais par le client : le plafond n'est pas contournable.
  add column regenerations integer not null default 0 check (regenerations between 0 and 5),
  -- Apparence des personnages de CETTE vidéo (ref → style). Sans elle, les
  -- personnages non récurrents n'étaient stockés nulle part.
  add column cast_styles jsonb not null default '{}'::jsonb;

alter table scripts
  -- Narration (« bucket/chemin » dans Storage) et timings mot à mot : la
  -- timeline du rendu en dépend, ils vont avec la version du script.
  add column audio_path text,
  add column words jsonb;

create or replace function credits_for_project(p_project uuid)
returns integer language sql stable security definer set search_path = public as $$
  select ceil((p.duration_s::numeric / 30) * case when p.quality then 1.5 else 1 end)::integer
  from projects p where p.id = p_project;
$$;

-- ---------- file ----------
create type task_kind   as enum ('storyboard','regenerate_scene','voice','render');
create type task_status as enum ('queued','running','done','failed');

create table pipeline_tasks (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references projects(id) on delete cascade,
  kind          task_kind not null,
  payload       jsonb not null default '{}'::jsonb,
  status        task_status not null default 'queued',
  attempts      integer not null default 0,
  max_attempts  integer not null default 2,
  error         text,
  render_job_id uuid references render_jobs(id) on delete set null,
  locked_by     text,
  locked_at     timestamptz,
  created_at    timestamptz not null default now(),
  finished_at   timestamptz
);

create index pipeline_tasks_pending_idx on pipeline_tasks (created_at) where status in ('queued','running');
-- Un double clic ne crée pas deux tâches : une seule active par projet et par type.
create unique index pipeline_tasks_active_uniq on pipeline_tasks (project_id, kind) where status in ('queued','running');

alter table pipeline_tasks enable row level security;
create policy pipeline_tasks_read on pipeline_tasks
  for select using (exists (select 1 from projects p where p.id = pipeline_tasks.project_id and p.user_id = auth.uid()));
grant select on pipeline_tasks to authenticated;

-- ---------- côté client : demandes ----------
-- Fonctions `security definer` appelées par le web AU NOM de l'utilisateur :
-- elles vérifient elles-mêmes que le projet lui appartient (auth.uid()), puis
-- écrivent ce que la RLS interdit au client (tâches, jobs, crédits).
-- Codes d'erreur, lus par le web pour choisir le statut HTTP :
--   SB404 projet introuvable (ou pas à toi)   SB409 état incompatible
--   SB429 plafond de régénérations            SB402 qualité max hors offre Pro
--   P0001 crédits insuffisants (reserve_credits)

create function _own_project(p_project uuid) returns projects
language plpgsql stable security definer set search_path = public as $$
declare v projects;
begin
  select * into v from projects where id = p_project and user_id = auth.uid() and auth.uid() is not null;
  if v.id is null then
    raise exception 'projet introuvable' using errcode = 'SB404';
  end if;
  return v;
end $$;

create function _enqueue(p_project uuid, p_kind task_kind, p_payload jsonb, p_job uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  insert into pipeline_tasks (project_id, kind, payload, render_job_id)
  values (p_project, p_kind, coalesce(p_payload, '{}'::jsonb), p_job)
  returning id into v_id;
  return v_id;
exception when unique_violation then
  -- Déjà en file ou en cours : on renvoie la tâche existante.
  select id into v_id from pipeline_tasks
   where project_id = p_project and kind = p_kind and status in ('queued','running');
  return v_id;
end $$;

-- Étapes 1 à 3 : script, mise en scène, voix.
create function request_storyboard(p_project uuid, p_payload jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v projects;
begin
  v := _own_project(p_project);
  if v.status not in ('draft','storyboard','failed','scripting') then
    raise exception 'storyboard impossible pendant un rendu' using errcode = 'SB409';
  end if;
  update projects set status = 'scripting' where id = p_project;
  return _enqueue(p_project, 'storyboard', p_payload);
end $$;

create function request_scene_regeneration(p_project uuid, p_shot uuid, p_instruction text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v projects;
begin
  v := _own_project(p_project);
  if v.status <> 'storyboard' then
    raise exception 'pas de storyboard à modifier' using errcode = 'SB409';
  end if;
  if not exists (select 1 from shots where id = p_shot and project_id = p_project) then
    raise exception 'scène introuvable' using errcode = 'SB404';
  end if;
  -- Incrément conditionnel : deux demandes simultanées ne passent pas le plafond.
  update projects set regenerations = regenerations + 1
   where id = p_project and regenerations < 5;
  if not found then
    raise exception 'plafond de 5 régénérations atteint' using errcode = 'SB429';
  end if;
  return _enqueue(p_project, 'regenerate_scene',
                  jsonb_build_object('shotId', p_shot, 'instruction', p_instruction));
end $$;

create function request_voice(p_project uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v projects;
begin
  v := _own_project(p_project);
  if v.status <> 'storyboard' or not exists (select 1 from scripts where project_id = p_project) then
    raise exception 'pas de script à dire' using errcode = 'SB409';
  end if;
  return _enqueue(p_project, 'voice', '{}'::jsonb);
end $$;

-- Rendu : job + réservation des crédits + mise en file, tout ou rien.
create function request_render(p_project uuid)
returns table (job_id uuid, credits integer, task_id uuid)
language plpgsql security definer set search_path = public as $$
declare
  v projects;
  v_job uuid;
  v_cost integer;
begin
  v := _own_project(p_project);
  if v.status <> 'storyboard' then
    raise exception 'le storyboard n''est pas prêt' using errcode = 'SB409';
  end if;
  if v.quality and (select plan from profiles where id = v.user_id) <> 'pro' then
    raise exception 'qualité max réservée à l''offre Pro' using errcode = 'SB402';
  end if;
  -- La DERNIÈRE version doit avoir sa voix : un texte modifié sans régénérer
  -- la voix donnerait des sous-titres et une narration qui ne collent pas.
  if (select audio_path from scripts where project_id = p_project order by version desc limit 1) is null then
    raise exception 'la voix n''est pas à jour : régénère-la' using errcode = 'SB409';
  end if;

  insert into render_jobs (project_id) values (p_project) returning id into v_job;
  -- Lève P0001 si le solde manque : la transaction entière est annulée,
  -- le job ci-dessus disparaît avec elle.
  v_cost := reserve_credits(p_project, v_job);
  update projects set status = 'rendering' where id = p_project;
  return query select v_job, v_cost, _enqueue(p_project, 'render', '{}'::jsonb, v_job);
end $$;

-- ---------- côté worker ----------
-- Prend la tâche la plus ancienne. Une tâche « running » dont le verrou a plus
-- de 15 minutes est considérée comme abandonnée (worker mort) et reprise.
create function claim_task(p_worker text)
returns setof pipeline_tasks language plpgsql security definer set search_path = public as $$
begin
  return query
  update pipeline_tasks t
     set status = 'running', attempts = t.attempts + 1, locked_by = p_worker, locked_at = now(), error = null
   where t.id = (
     select id from pipeline_tasks
      where (status = 'queued')
         or (status = 'running' and locked_at < now() - interval '15 minutes' and attempts < max_attempts)
      order by created_at
      for update skip locked
      limit 1)
  returning t.*;
end $$;

create function complete_task(p_task uuid)
returns void language sql security definer set search_path = public as $$
  update pipeline_tasks set status = 'done', finished_at = now(), locked_by = null where id = p_task;
$$;

-- Échec. `p_retry` : erreur passagère, on remet en file tant qu'il reste des
-- essais. Sinon l'échec est définitif et ses effets sont appliqués ICI, dans la
-- même transaction : un rendu raté rembourse toujours ses crédits (§9).
create function fail_task(p_task uuid, p_error text, p_retry boolean default false)
returns task_status language plpgsql security definer set search_path = public as $$
declare t pipeline_tasks;
begin
  select * into t from pipeline_tasks where id = p_task for update;
  if t.id is null then return null; end if;

  if p_retry and t.attempts < t.max_attempts then
    update pipeline_tasks set status = 'queued', error = p_error, locked_by = null, locked_at = null where id = p_task;
    return 'queued';
  end if;

  update pipeline_tasks set status = 'failed', error = p_error, finished_at = now(), locked_by = null where id = p_task;

  if t.kind = 'render' then
    update render_jobs set stage = 'failed', error = p_error, finished_at = now() where id = t.render_job_id;
    perform refund_credits(t.render_job_id);
    -- Le storyboard reste valide : l'utilisateur peut relancer le rendu.
    update projects set status = 'storyboard' where id = t.project_id;
  elsif t.kind = 'storyboard' then
    update projects set status = case when exists (select 1 from shots where project_id = t.project_id)
                                      then 'storyboard'::project_status else 'draft'::project_status end
     where id = t.project_id;
  elsif t.kind = 'regenerate_scene' then
    -- Une régénération ratée n'est pas décomptée.
    update projects set regenerations = greatest(0, regenerations - 1) where id = t.project_id;
  end if;
  return 'failed';
end $$;

revoke execute on function _own_project(uuid), _enqueue(uuid, task_kind, jsonb, uuid) from public, anon, authenticated;
revoke execute on function claim_task(text), complete_task(uuid), fail_task(uuid, text, boolean) from public, anon, authenticated;
revoke execute on function request_storyboard(uuid, jsonb), request_scene_regeneration(uuid, uuid, text),
                           request_voice(uuid), request_render(uuid) from public, anon;
grant execute on function request_storyboard(uuid, jsonb), request_scene_regeneration(uuid, uuid, text),
                          request_voice(uuid), request_render(uuid) to authenticated;
grant execute on function claim_task(text), complete_task(uuid), fail_task(uuid, text, boolean) to service_role;

-- Suivi en direct des tâches (écran de génération), comme render_jobs.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.pipeline_tasks;
  end if;
end $$;

-- ---------- stockage ----------
-- Buckets PRIVÉS où le worker dépose ses fichiers (« bucket/chemin » dans
-- scripts.audio_path et render_jobs.*_url). Le navigateur n'y accède que par
-- des URL signées d'une heure, générées côté serveur après lecture RLS (§8).
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public)
    values ('audio','audio',false), ('renders','renders',false), ('thumbnails','thumbnails',false)
    on conflict (id) do nothing;
  end if;
end $$;


-- ─── 20261201000005_render_time_ratios.sql ───────────────────────

-- Statistiques de durée de rendu, agrégées sur TOUS les comptes.
--
-- Problème résolu : l'estimation affichée se calculait sur les rendus de
-- l'utilisateur, lus à travers la RLS. Un nouvel inscrit n'a aucun historique
-- et voyait donc toujours le modèle théorique — c'est-à-dire exactement la
-- personne pour qui une estimation juste compte le plus.
--
-- La fonction est `security definer` pour franchir la RLS, mais elle ne
-- renvoie QUE trois nombres : deux quantiles et un effectif. Aucune ligne
-- individuelle, aucun identifiant, aucun titre de projet ne sort. Un
-- utilisateur ne peut donc rien apprendre d'un rendu particulier.
--
-- `search_path` est figé : sans ça, un schéma créé par l'appelant pourrait
-- détourner `render_jobs` ou `projects` et faire lire au propriétaire de la
-- fonction des tables qu'il ne devrait pas lire.

create or replace function render_time_ratios()
returns table (p50 numeric, p90 numeric, n integer)
language sql
stable
security definer
set search_path = public
as $$
  with recent as (
    select extract(epoch from (j.finished_at - j.started_at)) / p.duration_s as ratio
    from render_jobs j
    join projects p on p.id = j.project_id
    where j.stage = 'done'
      and j.started_at is not null
      and j.finished_at is not null
      and j.finished_at > j.started_at
      and p.duration_s > 0
      -- Un rendu de plus d'une heure est un job resté bloqué, pas une mesure :
      -- il décalerait le p90 vers une valeur que personne n'observe.
      and j.finished_at - j.started_at < interval '1 hour'
    order by j.finished_at desc
    limit 200
  )
  select
    percentile_cont(0.5) within group (order by ratio)::numeric,
    percentile_cont(0.9) within group (order by ratio)::numeric,
    count(*)::integer
  from recent;
$$;

comment on function render_time_ratios() is
  'Quantiles du rapport (durée de rendu / durée de vidéo) sur les 200 derniers '
  'rendus réussis, tous comptes confondus. Agrégat seul : aucune ligne ne sort.';

-- Le client authentifié peut appeler la fonction ; il ne gagne aucun accès aux
-- tables sous-jacentes, qui restent protégées par leur RLS.
revoke execute on function render_time_ratios() from public, anon;
grant execute on function render_time_ratios() to authenticated, service_role;


-- ─── 20261203000001_display_name.sql ─────────────────────────────

-- Le nom affiché ne doit plus être déduit de l'adresse email.
--
-- handle_new_user() remplissait display_name avec split_part(email,'@',1).
-- Deux conséquences : le tableau de bord affichait « Salut core.dev.space »,
-- et un morceau de l'adresse se retrouvait recopié dans une table lue par
-- l'interface alors que l'adresse a déjà sa place dans auth.users.
--
-- Désormais : le nom vient du fournisseur d'identité quand il en donne un
-- (Google renseigne full_name, parfois seulement name ou given_name), sinon
-- display_name reste NULL et l'interface s'adapte.
--
-- Les lignes DÉJÀ créées ne sont pas modifiées : cette migration ne touche
-- aucune donnée. Côté application, un display_name égal à la partie locale
-- de l'adresse est ignoré à l'affichage (voir lib/data/viewer.ts), ce qui
-- rattrape les comptes existants sans rien écraser.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(trim(coalesce(
      new.raw_user_meta_data->>'full_name',
      new.raw_user_meta_data->>'name',
      new.raw_user_meta_data->>'given_name',
      ''
    )), '')
  );
  return new;
end $$;


-- ─── 20261204000001_affiliation_crm.sql ──────────────────────────

-- Affiliation (créateurs) et CRM de prospection (admin).
--
-- Deux domaines, un seul fil : un créateur repéré dans le CRM devient
-- affilié, son lien amène des visiteurs, certains s'inscrivent, certains
-- paient, et chaque paiement produit une commission.
--
-- Trois règles tiennent tout le reste, et elles sont dans la base, pas dans
-- l'interface :
--   1. un utilisateur n'est attribué QU'UNE FOIS, pour toujours
--      → unique (user_id) sur `referrals` ;
--   2. personne ne se parraine soi-même
--      → vérifié dans attribute_referral(), et contrainte sur la table ;
--   3. une facture ne produit QU'UNE commission
--      → unique (stripe_invoice_id) sur `commissions`.
-- Sans ces trois index, un rechargement de page ou une reprise de webhook
-- suffit à payer deux fois.
--
-- Les montants sont en CENTIMES entiers. Jamais de float pour de l'argent :
-- 0.1 + 0.2 ne fait pas 0.3, et une commission fausse d'un centime est une
-- réclamation.

-- ---------- énumérations ----------
create type affiliate_status  as enum ('pending','active','suspended','rejected');
create type commission_status as enum ('pending','approved','paid','cancelled');
create type payout_status     as enum ('draft','sent','failed');
create type prospect_status   as enum ('nouveau','a_contacter','contacte','en_attente','interesse','accepte','refuse','sans_reponse');
create type contact_channel   as enum ('tiktok','instagram','email','autre');

-- ---------- qui est admin ----------
-- Le rôle vit dans app_metadata du JWT : l'utilisateur ne peut pas l'écrire
-- (seul le rôle service le peut), contrairement à user_metadata. C'est déjà
-- la règle côté application (lib/data/viewer.ts) ; on la redit ici pour que
-- la RLS protège même un client qui parlerait directement à PostgREST.
create function is_admin() returns boolean
language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb
      -> 'app_metadata' ->> 'role',
    ''
  ) = 'admin';
$$;

-- ---------- réglages du programme ----------
-- Une seule ligne, imposée par la contrainte sur `id`. Les réglages sont en
-- base et non dans le code : changer le taux ne doit pas demander un
-- redéploiement, et l'historique des commissions garde le taux appliqué au
-- moment du calcul (colonne `rate` de `commissions`).
create table affiliate_settings (
  id                      boolean primary key default true check (id),
  -- 0.25 = 25 %. Modifiable par l'admin.
  default_rate            numeric(5,4) not null default 0.2500 check (default_rate >= 0 and default_rate <= 1),
  -- Durée entre le clic et l'inscription au-delà de laquelle on n'attribue
  -- plus. 30 jours : c'est aussi la durée de vie du cookie.
  attribution_window_days integer not null default 30 check (attribution_window_days between 1 and 365),
  -- Pendant combien de mois après le premier paiement un client rapporte des
  -- commissions. 12 mois : une règle finie, annoncée, et qui borne la dette.
  commission_months       integer not null default 12 check (commission_months between 1 and 120),
  -- Seuil de versement, en centimes.
  min_payout_cents        integer not null default 2000 check (min_payout_cents >= 0),
  -- Délai avant qu'une commission passe de « en attente » à « validée » :
  -- couvre la fenêtre de remboursement Stripe.
  hold_days               integer not null default 30 check (hold_days between 0 and 180),
  terms_version           integer not null default 1,
  updated_at              timestamptz not null default now()
);

insert into affiliate_settings (id) values (true);

-- ---------- affiliés ----------
create table affiliates (
  id             uuid primary key default gen_random_uuid(),
  -- Un compte Storybloc = au plus un affilié. C'est ce qui rend
  -- « Accepter comme affilié » rejouable sans créer de doublon.
  user_id        uuid not null unique references profiles(id) on delete cascade,
  -- Identifiant public du lien : storybloc.fr/?ref=CODE. Insensible à la
  -- casse (les gens recopient à la main), d'où l'index sur lower().
  code           text not null,
  status         affiliate_status not null default 'pending',
  -- Taux propre à cet affilié, ou NULL pour suivre le taux global.
  rate           numeric(5,4) check (rate >= 0 and rate <= 1),
  display_name   text,
  tiktok_handle  text,
  -- { "instagram": "...", "youtube": "...", ... } — libre, mais validé par
  -- Zod côté application avant écriture.
  socials        jsonb not null default '{}'::jsonb,
  contact_email  text,
  phone          text,
  country        text,
  -- Comment on le paie. Pas d'IBAN ici : le virement se fait hors ligne, on
  -- ne stocke qu'un moyen de contact de paiement (PayPal, Wise…).
  payout_method  text,
  payout_handle  text,
  terms_version  integer,
  terms_accepted_at timestamptz,
  approved_at    timestamptz,
  approved_by    uuid references profiles(id) on delete set null,
  rejected_reason text,
  admin_note     text,
  created_at     timestamptz not null default now(),
  constraint affiliates_code_shape check (code ~ '^[a-z0-9][a-z0-9-]{2,31}$')
);

create unique index affiliates_code_uniq on affiliates (lower(code));
create index affiliates_status_idx on affiliates (status, created_at desc);

-- ---------- clics ----------
-- Pas d'adresse IP, pas d'empreinte de navigateur : un identifiant de
-- visiteur posé en cookie première partie, le chemin d'arrivée et le
-- domaine référent. C'est assez pour compter, et ça tient dans la politique
-- de confidentialité déjà publiée.
create table referral_clicks (
  id           bigint generated always as identity primary key,
  affiliate_id uuid not null references affiliates(id) on delete cascade,
  visitor_id   uuid not null,
  landing_path text,
  referrer_host text,
  created_at   timestamptz not null default now(),
  -- Un même visiteur ne gonfle pas le compteur en rechargeant la page.
  day          date not null default (now() at time zone 'utc')::date
);

create unique index referral_clicks_uniq on referral_clicks (affiliate_id, visitor_id, day);
create index referral_clicks_affiliate_idx on referral_clicks (affiliate_id, created_at desc);

-- ---------- attributions ----------
create table referrals (
  id           uuid primary key default gen_random_uuid(),
  affiliate_id uuid not null references affiliates(id) on delete cascade,
  -- UNIQUE : c'est toute la protection contre la double attribution. Un
  -- utilisateur appartient à un affilié, une fois, définitivement.
  user_id      uuid not null unique references profiles(id) on delete cascade,
  visitor_id   uuid,
  clicked_at   timestamptz,
  signed_up_at timestamptz not null default now(),
  -- Passe à true au premier paiement : c'est le compteur « clients payants ».
  converted_at timestamptz,
  created_at   timestamptz not null default now()
);

create index referrals_affiliate_idx on referrals (affiliate_id, signed_up_at desc);

-- ---------- commissions ----------
create table commissions (
  id             uuid primary key default gen_random_uuid(),
  affiliate_id   uuid not null references affiliates(id) on delete cascade,
  referral_id    uuid not null references referrals(id) on delete cascade,
  user_id        uuid not null references profiles(id) on delete cascade,
  subscription_id uuid references subscriptions(id) on delete set null,
  -- Idempotence : l'identifiant de la facture Stripe. Un webhook rejoué ne
  -- crée pas une seconde commission.
  invoice_ref    text,
  -- Montant encaissé HORS TAXES sur lequel on commissionne, en centimes.
  base_cents     integer not null check (base_cents >= 0),
  -- Taux appliqué, figé : changer le taux global ne réécrit pas le passé.
  rate           numeric(5,4) not null check (rate >= 0 and rate <= 1),
  amount_cents   integer not null check (amount_cents >= 0),
  currency       text not null default 'EUR',
  status         commission_status not null default 'pending',
  -- Date à partir de laquelle la commission peut être validée (fenêtre de
  -- remboursement passée).
  mature_at      timestamptz,
  approved_at    timestamptz,
  paid_at        timestamptz,
  payout_id      uuid,
  note           text,
  created_at     timestamptz not null default now()
);

create unique index commissions_invoice_uniq on commissions (invoice_ref) where invoice_ref is not null;
create index commissions_affiliate_idx on commissions (affiliate_id, created_at desc);
create index commissions_status_idx on commissions (status) where status in ('pending','approved');

-- ---------- versements ----------
create table affiliate_payouts (
  id           uuid primary key default gen_random_uuid(),
  affiliate_id uuid not null references affiliates(id) on delete cascade,
  amount_cents integer not null check (amount_cents > 0),
  currency     text not null default 'EUR',
  method       text,
  reference    text,
  status       payout_status not null default 'draft',
  paid_at      timestamptz,
  note         text,
  created_by   uuid references profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);

create index affiliate_payouts_affiliate_idx on affiliate_payouts (affiliate_id, created_at desc);

alter table commissions
  add constraint commissions_payout_fk foreign key (payout_id) references affiliate_payouts(id) on delete set null;

-- ---------- CRM : prospects ----------
create table prospects (
  id              uuid primary key default gen_random_uuid(),
  -- Sans le @. L'index sur lower() est la détection de doublon demandée :
  -- deux ajouts du même créateur se heurtent à la base, pas à un contrôle
  -- d'interface qu'on peut contourner.
  tiktok_handle   text not null,
  tiktok_url      text,
  display_name    text,
  avatar_url      text,
  bio             text,
  followers       integer check (followers >= 0),
  videos          integer check (videos >= 0),
  likes           bigint check (likes >= 0),
  email           text,
  instagram       text,
  -- Autres liens trouvés dans la bio : [{ "label": "...", "url": "..." }]
  links           jsonb not null default '[]'::jsonb,
  niche           text,
  content_summary text,
  fit_score       integer check (fit_score between 0 and 100),
  score_reason    text,
  score_model     text,
  scored_at       timestamptz,
  -- D'où viennent les données : 'manuel', 'oembed', 'public-page', 'apify'…
  -- Sert à savoir ce qui est vérifié et ce qui est saisi à la main.
  data_source     text,
  fetched_at      timestamptz,
  status          prospect_status not null default 'nouveau',
  contact_channel contact_channel,
  first_contact_at timestamptz,
  last_contact_at timestamptz,
  -- On archive, on ne supprime pas : un refus garde sa fiche et son
  -- historique (demandé explicitement).
  archived        boolean not null default false,
  notes           text,
  created_by      uuid references profiles(id) on delete set null,
  -- Rempli quand le prospect devient affilié.
  affiliate_id    uuid unique references affiliates(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint prospects_handle_shape check (tiktok_handle ~ '^[A-Za-z0-9._]{1,24}$')
);

create unique index prospects_handle_uniq on prospects (lower(tiktok_handle));
create index prospects_status_idx    on prospects (status, created_at desc);
create index prospects_score_idx     on prospects (fit_score desc nulls last);
create index prospects_followers_idx on prospects (followers desc nulls last);
create index prospects_niche_idx     on prospects (lower(niche));

-- Historique : chaque changement de statut, chaque message, chaque note
-- datée. Append-only par usage ; on ne l'impose pas par trigger car l'admin
-- doit pouvoir corriger une faute de frappe dans une note.
create table prospect_events (
  id          bigint generated always as identity primary key,
  prospect_id uuid not null references prospects(id) on delete cascade,
  kind        text not null check (kind in ('created','status','contact','note','enrichment','affiliate')),
  from_status prospect_status,
  to_status   prospect_status,
  channel     contact_channel,
  body        text,
  created_by  uuid references profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index prospect_events_prospect_idx on prospect_events (prospect_id, created_at desc);

create function touch_prospect() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger prospects_touch before update on prospects
  for each row execute function touch_prospect();

-- ======================================================================
--  Fonctions
-- ======================================================================

-- Code public d'un affilié : lisible, dictable au téléphone, sans les
-- caractères qu'on confond (0/o, 1/l/i). Tiré au sort plutôt que dérivé du
-- pseudo : un code ne doit pas révéler qui est derrière.
create function generate_affiliate_code() returns text
language plpgsql volatile as $$
declare
  v_alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  v_code text;
  i integer;
begin
  for attempt in 1..20 loop
    v_code := '';
    for i in 1..8 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    if not exists (select 1 from affiliates where lower(code) = v_code) then
      return v_code;
    end if;
  end loop;
  raise exception 'impossible de tirer un code d''affiliation libre';
end $$;

-- Taux applicable : celui de l'affilié s'il en a un, sinon le taux global.
create function affiliate_rate(p_affiliate uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(a.rate, s.default_rate)
  from affiliates a cross join affiliate_settings s
  where a.id = p_affiliate;
$$;

-- ---------- clic ----------
-- Appelée par le proxy, au nom du visiteur anonyme. Volontairement muette :
-- elle ne dit jamais si un code existe, sinon le point d'entrée devient un
-- moyen d'énumérer les affiliés.
create function record_referral_click(
  p_code text,
  p_visitor uuid,
  p_path text default null,
  p_referrer_host text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_affiliate uuid;
begin
  if p_code is null or p_visitor is null then
    return;
  end if;
  select id into v_affiliate
  from affiliates
  where lower(code) = lower(trim(p_code)) and status = 'active';
  if v_affiliate is null then
    return;
  end if;
  insert into referral_clicks (affiliate_id, visitor_id, landing_path, referrer_host)
  values (v_affiliate, p_visitor, left(p_path, 200), left(p_referrer_host, 100))
  on conflict (affiliate_id, visitor_id, day) do nothing;
end $$;

-- ---------- attribution ----------
-- Appelée côté serveur juste après l'inscription, au nom de l'utilisateur
-- qui vient d'être créé. Elle lit auth.uid() elle-même : personne ne peut
-- attribuer quelqu'un d'autre, même en appelant PostgREST à la main.
--
-- Renvoie true seulement si une attribution A ÉTÉ créée par cet appel.
create function attribute_referral(
  p_code text,
  p_visitor uuid default null,
  p_clicked_at timestamptz default null
) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_user      uuid := auth.uid();
  v_affiliate uuid;
  v_owner     uuid;
  v_window    integer;
begin
  if v_user is null or p_code is null then
    return false;
  end if;

  -- Déjà attribué : on ne change jamais d'affilié. Premier arrivé, premier
  -- servi — règle annoncée, et la seule qui ne crée pas de litige.
  if exists (select 1 from referrals where user_id = v_user) then
    return false;
  end if;

  select id, user_id into v_affiliate, v_owner
  from affiliates
  where lower(code) = lower(trim(p_code)) and status = 'active';

  if v_affiliate is null then
    return false;
  end if;

  -- Auto-parrainage : refusé.
  if v_owner = v_user then
    return false;
  end if;

  select attribution_window_days into v_window from affiliate_settings;
  if p_clicked_at is not null and p_clicked_at < now() - make_interval(days => v_window) then
    return false;
  end if;

  insert into referrals (affiliate_id, user_id, visitor_id, clicked_at)
  values (v_affiliate, v_user, p_visitor, p_clicked_at)
  on conflict (user_id) do nothing;

  return found;
end $$;

-- ---------- commission ----------
-- Appelée par le webhook Stripe, avec le rôle service, à chaque facture
-- payée. Le montant commissionnable est fourni par l'appelant (hors taxes,
-- en centimes) : la base ne devine pas ce que Stripe a encaissé.
--
-- Idempotente par `invoice_ref`. Renvoie l'id de la commission, ou NULL si
-- rien n'était dû (pas d'attribution, hors fenêtre, affilié inactif).
create function record_commission(
  p_user uuid,
  p_base_cents integer,
  p_invoice_ref text default null,
  p_subscription uuid default null,
  p_currency text default 'EUR'
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_ref        referrals%rowtype;
  v_status     affiliate_status;
  v_rate       numeric;
  v_first_paid timestamptz;
  v_months     integer;
  v_hold       integer;
  v_id         uuid;
begin
  if p_base_cents is null or p_base_cents <= 0 then
    return null;
  end if;

  select * into v_ref from referrals where user_id = p_user;
  if v_ref.id is null then
    return null;
  end if;

  select status into v_status from affiliates where id = v_ref.affiliate_id;
  if v_status <> 'active' then
    return null;
  end if;

  select commission_months, hold_days into v_months, v_hold from affiliate_settings;

  -- Fenêtre de rémunération : N mois à partir de la PREMIÈRE facture payée
  -- par ce client. Bornée, donc chiffrable.
  select min(created_at) into v_first_paid from commissions where referral_id = v_ref.id;
  if v_first_paid is not null and now() > v_first_paid + make_interval(months => v_months) then
    return null;
  end if;

  v_rate := affiliate_rate(v_ref.affiliate_id);

  insert into commissions (
    affiliate_id, referral_id, user_id, subscription_id, invoice_ref,
    base_cents, rate, amount_cents, currency, mature_at
  ) values (
    v_ref.affiliate_id, v_ref.id, p_user, p_subscription, p_invoice_ref,
    p_base_cents, v_rate, round(p_base_cents * v_rate)::integer, p_currency,
    now() + make_interval(days => v_hold)
  )
  on conflict (invoice_ref) where invoice_ref is not null do nothing
  returning id into v_id;

  if v_id is not null and v_ref.converted_at is null then
    update referrals set converted_at = now() where id = v_ref.id;
  end if;

  return v_id;
end $$;

-- Passe en « validée » tout ce qui a dépassé la fenêtre de remboursement.
-- À appeler par une tâche planifiée ; sans elle l'admin valide à la main.
create function approve_matured_commissions() returns integer
language plpgsql security definer set search_path = public as $$
declare v_n integer;
begin
  if not is_admin() then
    raise exception 'réservé à l''administrateur' using errcode = '42501';
  end if;
  update commissions
     set status = 'approved', approved_at = now()
   where status = 'pending' and mature_at is not null and mature_at <= now();
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- ---------- statistiques d'un affilié ----------
-- Un seul aller-retour plutôt que six comptages : le tableau de bord d'un
-- affilié qui a des milliers de clics ne doit pas rapatrier ses clics.
create function affiliate_stats(p_affiliate uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare
  v_owner uuid;
  v_out   json;
begin
  select user_id into v_owner from affiliates where id = p_affiliate;
  if v_owner is null then
    return null;
  end if;
  if v_owner <> auth.uid() and not is_admin() then
    raise exception 'accès refusé' using errcode = '42501';
  end if;

  select json_build_object(
    'clicks',        (select count(*) from referral_clicks where affiliate_id = p_affiliate),
    'signups',       (select count(*) from referrals where affiliate_id = p_affiliate),
    'customers',     (select count(*) from referrals where affiliate_id = p_affiliate and converted_at is not null),
    'pending_cents', (select coalesce(sum(amount_cents),0) from commissions where affiliate_id = p_affiliate and status = 'pending'),
    'approved_cents',(select coalesce(sum(amount_cents),0) from commissions where affiliate_id = p_affiliate and status = 'approved'),
    'paid_cents',    (select coalesce(sum(amount_cents),0) from commissions where affiliate_id = p_affiliate and status = 'paid'),
    'total_cents',   (select coalesce(sum(amount_cents),0) from commissions where affiliate_id = p_affiliate and status <> 'cancelled')
  ) into v_out;
  return v_out;
end $$;

-- ---------- CRM → affiliation ----------
-- « Accepter comme affilié ». Rejouable : si le prospect a déjà un affilié,
-- on le réactive au lieu d'en créer un second.
--
-- p_user : le compte Storybloc du créateur. NULL tant qu'il n'en a pas —
-- la fiche est alors marquée « acceptée » et l'affilié sera rattaché à
-- l'inscription (voir claim_affiliate_by_email).
create function promote_prospect(p_prospect uuid, p_user uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_p         prospects%rowtype;
  v_affiliate uuid;
  v_me        uuid := auth.uid();
begin
  if not is_admin() then
    raise exception 'réservé à l''administrateur' using errcode = '42501';
  end if;

  select * into v_p from prospects where id = p_prospect;
  if v_p.id is null then
    raise exception 'prospect introuvable' using errcode = 'P0002';
  end if;

  -- Déjà promu : on ne recrée rien.
  if v_p.affiliate_id is not null then
    v_affiliate := v_p.affiliate_id;
    update affiliates
       set status = 'active', approved_at = coalesce(approved_at, now()), approved_by = coalesce(approved_by, v_me)
     where id = v_affiliate;
  elsif p_user is not null then
    -- Le compte a peut-être déjà un affilié (il s'est inscrit tout seul).
    select id into v_affiliate from affiliates where user_id = p_user;
    if v_affiliate is null then
      insert into affiliates (user_id, code, status, display_name, tiktok_handle, contact_email, approved_at, approved_by)
      values (p_user, generate_affiliate_code(), 'active', v_p.display_name, v_p.tiktok_handle, v_p.email, now(), v_me)
      returning id into v_affiliate;
    else
      update affiliates
         set status = 'active', approved_at = coalesce(approved_at, now()), approved_by = coalesce(approved_by, v_me),
             tiktok_handle = coalesce(tiktok_handle, v_p.tiktok_handle)
       where id = v_affiliate;
    end if;
    update prospects set affiliate_id = v_affiliate where id = p_prospect;
  end if;

  update prospects set status = 'accepte', archived = false where id = p_prospect;

  insert into prospect_events (prospect_id, kind, to_status, body, created_by)
  values (p_prospect, 'affiliate', 'accepte',
          case when v_affiliate is null
               then 'Accepté. Compte Storybloc pas encore créé : l''affiliation sera activée à son inscription.'
               else 'Accepté comme affilié.' end,
          v_me);

  return v_affiliate;
end $$;

-- ======================================================================
--  RLS
-- ======================================================================
alter table affiliate_settings enable row level security;
alter table affiliates         enable row level security;
alter table referral_clicks    enable row level security;
alter table referrals          enable row level security;
alter table commissions        enable row level security;
alter table affiliate_payouts  enable row level security;
alter table prospects          enable row level security;
alter table prospect_events    enable row level security;

-- Les réglages sont publics en LECTURE : l'affilié doit pouvoir lire le taux
-- et les conditions qu'il accepte. Écriture réservée à l'admin.
create policy affiliate_settings_read on affiliate_settings for select using (true);
create policy affiliate_settings_admin on affiliate_settings for update using (is_admin()) with check (is_admin());

-- Un affilié voit SA fiche, et rien de celle des autres.
create policy affiliates_own on affiliates
  for select using (user_id = auth.uid() or is_admin());
-- Il crée sa propre candidature (statut 'pending' imposé par le WITH CHECK
-- sur user_id ; le passage à 'active' est le fait de l'admin, via RPC).
create policy affiliates_insert_self on affiliates
  for insert with check (user_id = auth.uid());
create policy affiliates_update_self on affiliates
  for update using (user_id = auth.uid() or is_admin())
  with check (user_id = auth.uid() or is_admin());

-- Clics, attributions, commissions, versements : lecture seule, et seulement
-- les siens. Aucune politique d'écriture pour `authenticated` : tout passe
-- par les fonctions ci-dessus ou par le rôle service.
create policy referral_clicks_own on referral_clicks
  for select using (is_admin() or affiliate_id in (select id from affiliates where user_id = auth.uid()));

create policy referrals_own on referrals
  for select using (is_admin() or affiliate_id in (select id from affiliates where user_id = auth.uid()));

create policy commissions_own on commissions
  for select using (is_admin() or affiliate_id in (select id from affiliates where user_id = auth.uid()));

create policy affiliate_payouts_own on affiliate_payouts
  for select using (is_admin() or affiliate_id in (select id from affiliates where user_id = auth.uid()));

create policy commissions_admin_write on commissions
  for update using (is_admin()) with check (is_admin());
create policy affiliate_payouts_admin_write on affiliate_payouts
  for all using (is_admin()) with check (is_admin());

-- CRM : admin, et personne d'autre. Pas de politique pour les autres rôles,
-- donc pas d'accès — y compris en lecture, y compris en devinant une URL.
create policy prospects_admin on prospects for all using (is_admin()) with check (is_admin());
create policy prospect_events_admin on prospect_events for all using (is_admin()) with check (is_admin());

-- ======================================================================
--  Privilèges de table
-- ======================================================================
-- La RLS filtre les lignes ; le GRANT ouvre la table. Les deux sont
-- nécessaires (voir le commentaire de la migration 2).
grant select on affiliate_settings, referral_clicks, referrals, commissions, affiliate_payouts to authenticated;
grant update on affiliate_settings to authenticated;          -- filtré par is_admin()
grant select, insert, update on affiliates to authenticated;
grant select, insert, update, delete on prospects, prospect_events to authenticated;  -- filtré par is_admin()

-- Le clic est enregistré avant toute connexion.
grant execute on function record_referral_click(text, uuid, text, text) to anon, authenticated;
grant execute on function attribute_referral(text, uuid, timestamptz) to authenticated;
grant execute on function affiliate_stats(uuid) to authenticated;
grant execute on function promote_prospect(uuid, uuid) to authenticated;        -- is_admin() à l'intérieur
grant execute on function approve_matured_commissions() to authenticated;       -- is_admin() à l'intérieur

-- `record_commission` appartient au webhook Stripe : jamais au client.
revoke execute on function record_commission(uuid, integer, text, uuid, text) from public, anon, authenticated;
revoke execute on function generate_affiliate_code() from public, anon;


-- ─── 20261205000001_import_abonnements.sql ───────────────────────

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
