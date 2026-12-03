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
