-- ===========================================================================
-- Storybloc — RATTRAPAGE DE SCHÉMA, REJOUABLE
--
--   Dashboard → SQL Editor → New query → coller → Run
--
-- À QUOI ÇA SERT. Les migrations ont été appliquées à la main, de façon
-- incomplète : certaines sont passées, d'autres non, et personne ne sait
-- lesquelles. Ce script amène N'IMPORTE QUEL état intermédiaire au schéma
-- courant du dépôt, sans qu'on ait besoin de savoir où on en est.
--
-- CE QU'IL NE FAIT JAMAIS. Il ne supprime aucune table, aucune colonne,
-- aucune donnée. Chaque création est gardée (`if not exists`, `or replace`,
-- `drop policy if exists` avant `create policy`). Les deux seuls `drop` sont
-- un index remplacé par un meilleur (prospects_handle_uniq) et une contrainte
-- de vérification réécrite avec plus de valeurs permises
-- (moderation_logs_surface_check) : les deux étaient déjà dans les migrations.
--
-- TOUT OU RIEN. Le script est dans une transaction : s'il échoue en route,
-- la base reste exactement comme avant. `alter type … add value` est permis
-- dans une transaction depuis PostgreSQL 12 (vérifié sur 16.15), à condition
-- de ne pas utiliser la valeur ajoutée avant le commit — ce qu'on ne fait pas.
--
-- COMMENT IL EST VÉRIFIÉ. supabase/tests/apply-pending.sh le rejoue sur un
-- PostgreSQL jetable depuis neuf états de départ : base vide, schéma initial
-- seul, tout sauf les migrations des 7 derniers jours, l'état probable de la
-- production, un état en dents de scie (des fichiers posés dans le désordre,
-- comme à la main dans l'éditeur SQL), le catalogue sans ses personnages, et
-- tout déjà appliqué. Le même script vérifie en plus, sur des données
-- écrites avant l'échelle ×100, qu'un solde existant est multiplié par 100
-- une fois et une seule. Après chacun, il compare le schéma obtenu — dump à
-- dump — à celui qu'on obtient en rejouant les 18 migrations dans l'ordre, et
-- vérifie qu'une SECONDE exécution ne change plus rien.
--
-- L'ORDRE DES SECTIONS SUIT L'ORDRE DES MIGRATIONS, fichier par fichier :
-- c'est ce qui permet de relire ce script en face de supabase/migrations/ et
-- de voir qu'il ne s'en écarte pas. Les commentaires qui expliquent POURQUOI
-- chaque objet existe sont dans les migrations ; ils ne sont pas recopiés ici.
--
-- Le schéma `auth`, auth.uid() et les rôles anon / authenticated /
-- service_role sont fournis par Supabase : ils ne sont pas créés ici.
-- ===========================================================================

begin;


-- ═══ 20261130000001_schema.sql ═════════════════════════════════════════════

create extension if not exists "pgcrypto";

do $$
begin
  begin create type plan_tier          as enum ('free','starter','createur','pro'); exception when duplicate_object then null; end;
  begin create type project_status     as enum ('draft','scripting','storyboard','rendering','ready','failed'); exception when duplicate_object then null; end;
  begin create type render_stage       as enum ('queued','script','voice','shots','render','done','failed'); exception when duplicate_object then null; end;
  begin create type credit_reason      as enum ('subscription','pack','reserve','refund','adjustment'); exception when duplicate_object then null; end;
  begin create type moderation_verdict as enum ('allowed','refused'); exception when duplicate_object then null; end;
end $$;

create table if not exists profiles (
  id                 uuid primary key references auth.users(id) on delete cascade,
  display_name       text,
  locale             text not null default 'fr',
  plan               plan_tier not null default 'free',
  stripe_customer_id text unique,
  birth_date         date,
  deleted_at         timestamptz,
  created_at         timestamptz not null default now()
);

-- Remplacée par 20261203000001 plus bas : on crée ici la version d'origine
-- pour que le trigger qui suit ait une fonction à appeler, exactement comme
-- dans l'enchaînement des migrations.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)));
  return new;
end $$;

-- PostgreSQL 16 ne connaît pas `create trigger if not exists`.
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

create table if not exists credit_ledger (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references profiles(id) on delete cascade,
  delta      integer not null check (delta <> 0),
  reason     credit_reason not null,
  job_id     uuid,
  note       text,
  created_at timestamptz not null default now()
);

create index if not exists credit_ledger_user_idx on credit_ledger (user_id, id desc);

create unique index if not exists credit_ledger_job_reason_uniq
  on credit_ledger (job_id, reason)
  where job_id is not null and reason in ('reserve','refund');

create table if not exists subscriptions (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references profiles(id) on delete cascade,
  stripe_subscription_id text not null unique,
  price_id               text not null,
  status                 text not null,
  current_period_end     timestamptz,
  updated_at             timestamptz not null default now()
);

create index if not exists subscriptions_user_idx on subscriptions (user_id);

create table if not exists stripe_events (
  id           text primary key,
  type         text not null,
  processed_at timestamptz not null default now()
);

create table if not exists characters (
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

create table if not exists projects (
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
  catalog_version integer not null default 1,
  created_at      timestamptz not null default now()
);

create index if not exists projects_user_idx on projects (user_id, created_at desc);

create table if not exists scripts (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  version     integer not null,
  lines       jsonb not null,
  hook        text,
  description text,
  hashtags    text[],
  model       text not null,
  voice_model text,
  tokens_in   integer,
  tokens_out  integer,
  created_at  timestamptz not null default now(),
  unique (project_id, version)
);

create table if not exists shots (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects(id) on delete cascade,
  idx         integer not null,
  start_ms    integer not null,
  end_ms      integer not null,
  spec        jsonb not null,
  preview_url text,
  constraint shots_duration_positive check (end_ms > start_ms),
  unique (project_id, idx)
);

create table if not exists render_jobs (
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

create index if not exists render_jobs_project_idx on render_jobs (project_id, created_at desc);
create index if not exists render_jobs_stage_idx   on render_jobs (stage) where stage not in ('done','failed');

create table if not exists api_usage (
  id         bigint generated always as identity primary key,
  job_id     uuid references render_jobs(id) on delete set null,
  user_id    uuid references profiles(id) on delete set null,
  provider   text not null,
  model      text not null,
  units      numeric(12,2) not null,
  cost_eur   numeric(10,5) not null,
  created_at timestamptz not null default now()
);

create index if not exists api_usage_job_idx on api_usage (job_id);
create index if not exists api_usage_day_idx on api_usage (created_at desc);

create table if not exists moderation_logs (
  id         bigint generated always as identity primary key,
  user_id    uuid references profiles(id) on delete set null,
  project_id uuid references projects(id) on delete set null,
  surface    text not null check (surface in ('idea','script')),
  verdict    moderation_verdict not null,
  categories text[],
  excerpt    text,
  model      text,
  created_at timestamptz not null default now()
);

create index if not exists moderation_logs_user_idx on moderation_logs (user_id, created_at desc);


-- ═══ 20261130000002_rls_and_credits.sql ════════════════════════════════════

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

-- PostgreSQL 16 ne connaît pas `create policy if not exists` : on retire la
-- politique du même nom avant de la reposer. Entre les deux, la table n'est
-- jamais ouverte : la RLS reste active et une table sans politique ne laisse
-- rien passer.
drop policy if exists profiles_own on profiles;
create policy profiles_own on profiles
  for select using (id = auth.uid());
drop policy if exists profiles_update_own on profiles;
create policy profiles_update_own on profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists characters_own on characters;
create policy characters_own on characters
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists projects_own on projects;
create policy projects_own on projects
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists scripts_own on scripts;
create policy scripts_own on scripts
  for all
  using (exists (select 1 from projects p where p.id = scripts.project_id and p.user_id = auth.uid()))
  with check (exists (select 1 from projects p where p.id = scripts.project_id and p.user_id = auth.uid()));

drop policy if exists shots_own on shots;
create policy shots_own on shots
  for all
  using (exists (select 1 from projects p where p.id = shots.project_id and p.user_id = auth.uid()))
  with check (exists (select 1 from projects p where p.id = shots.project_id and p.user_id = auth.uid()));

drop policy if exists credit_ledger_read on credit_ledger;
create policy credit_ledger_read on credit_ledger
  for select using (user_id = auth.uid());

drop policy if exists subscriptions_read on subscriptions;
create policy subscriptions_read on subscriptions
  for select using (user_id = auth.uid());

drop policy if exists render_jobs_read on render_jobs;
create policy render_jobs_read on render_jobs
  for select
  using (exists (select 1 from projects p where p.id = render_jobs.project_id and p.user_id = auth.uid()));

drop policy if exists api_usage_read on api_usage;
create policy api_usage_read on api_usage
  for select using (user_id = auth.uid());

drop policy if exists moderation_logs_read on moderation_logs;
create policy moderation_logs_read on moderation_logs
  for select using (user_id = auth.uid());

create or replace function credit_balance(p_user uuid)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(delta), 0)::integer from credit_ledger where user_id = p_user;
$$;

-- Remplacée par 20261201000004 plus bas (passage de tone = 'quality_max' à la
-- colonne `quality`) : version d'origine conservée pour suivre l'ordre.
create or replace function credits_for_project(p_project uuid)
returns integer language sql stable security definer set search_path = public as $$
  select ceil((p.duration_s::numeric / 30) * case when p.tone = 'quality_max' then 1.5 else 1 end)::integer
  from projects p where p.id = p_project;
$$;

create or replace function reserve_credits(p_project uuid, p_job uuid)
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

create or replace function refund_credits(p_job uuid)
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

create or replace function credit_ledger_append_only() returns trigger
language plpgsql as $$
begin
  raise exception 'credit_ledger est en ajout seul : ni UPDATE ni DELETE';
end $$;

drop trigger if exists credit_ledger_no_update on credit_ledger;
create trigger credit_ledger_no_update
  before update or delete on credit_ledger
  for each row execute function credit_ledger_append_only();

revoke execute on function reserve_credits(uuid, uuid) from public, anon, authenticated;
revoke execute on function refund_credits(uuid)        from public, anon, authenticated;

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on
  projects, scripts, shots, characters
  to authenticated;

grant select on
  credit_ledger, subscriptions, render_jobs, api_usage, moderation_logs
  to authenticated;

grant select, update on profiles to authenticated;


-- ═══ 20261130000003_realtime_render_jobs.sql ═══════════════════════════════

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


-- ═══ 20261201000004_pipeline_tasks.sql ═════════════════════════════════════

alter table projects
  add column if not exists quality       boolean not null default false,
  add column if not exists regenerations integer not null default 0,
  add column if not exists cast_styles   jsonb   not null default '{}'::jsonb;

-- La contrainte de la colonne `regenerations` est posée à part : avec
-- `add column if not exists`, une contrainte en ligne sur une colonne déjà
-- présente ne serait jamais créée.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'projects_regenerations_check'
                   and conrelid = 'public.projects'::regclass) then
    alter table projects
      add constraint projects_regenerations_check check (regenerations between 0 and 5);
  end if;
end $$;

alter table scripts
  add column if not exists audio_path text,
  add column if not exists words      jsonb;

create or replace function credits_for_project(p_project uuid)
returns integer language sql stable security definer set search_path = public as $$
  select ceil((p.duration_s::numeric / 30) * case when p.quality then 1.5 else 1 end)::integer
  from projects p where p.id = p_project;
$$;

do $$
begin
  begin create type task_kind   as enum ('storyboard','regenerate_scene','voice','render'); exception when duplicate_object then null; end;
  begin create type task_status as enum ('queued','running','done','failed'); exception when duplicate_object then null; end;
end $$;

create table if not exists pipeline_tasks (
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

create index if not exists pipeline_tasks_pending_idx on pipeline_tasks (created_at) where status in ('queued','running');
create unique index if not exists pipeline_tasks_active_uniq on pipeline_tasks (project_id, kind) where status in ('queued','running');

alter table pipeline_tasks enable row level security;
drop policy if exists pipeline_tasks_read on pipeline_tasks;
create policy pipeline_tasks_read on pipeline_tasks
  for select using (exists (select 1 from projects p where p.id = pipeline_tasks.project_id and p.user_id = auth.uid()));
grant select on pipeline_tasks to authenticated;

create or replace function _own_project(p_project uuid) returns projects
language plpgsql stable security definer set search_path = public as $$
declare v projects;
begin
  select * into v from projects where id = p_project and user_id = auth.uid() and auth.uid() is not null;
  if v.id is null then
    raise exception 'projet introuvable' using errcode = 'SB404';
  end if;
  return v;
end $$;

create or replace function _enqueue(p_project uuid, p_kind task_kind, p_payload jsonb, p_job uuid default null)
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

create or replace function request_storyboard(p_project uuid, p_payload jsonb default '{}'::jsonb)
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

create or replace function request_scene_regeneration(p_project uuid, p_shot uuid, p_instruction text default null)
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

create or replace function request_voice(p_project uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v projects;
begin
  v := _own_project(p_project);
  if v.status <> 'storyboard' or not exists (select 1 from scripts where project_id = p_project) then
    raise exception 'pas de script à dire' using errcode = 'SB409';
  end if;
  return _enqueue(p_project, 'voice', '{}'::jsonb);
end $$;

create or replace function request_render(p_project uuid)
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

create or replace function claim_task(p_worker text)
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

create or replace function complete_task(p_task uuid)
returns void language sql security definer set search_path = public as $$
  update pipeline_tasks set status = 'done', finished_at = now(), locked_by = null where id = p_task;
$$;

create or replace function fail_task(p_task uuid, p_error text, p_retry boolean default false)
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

-- La migration d'origine ajoutait la table à la publication sans vérifier
-- qu'elle n'y était pas déjà : rejouée telle quelle, elle échouait sur
-- « relation is already member of publication ». C'est le seul endroit où ce
-- script est plus prudent que la migration, et non seulement mieux gardé.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pipeline_tasks'
     ) then
    alter publication supabase_realtime add table public.pipeline_tasks;
  end if;
end $$;

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public)
    values ('audio','audio',false), ('renders','renders',false), ('thumbnails','thumbnails',false)
    on conflict (id) do nothing;
  end if;
end $$;


-- ═══ 20261201000005_render_time_ratios.sql ═════════════════════════════════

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

revoke execute on function render_time_ratios() from public, anon;
grant execute on function render_time_ratios() to authenticated, service_role;


-- ═══ 20261203000001_display_name.sql ═══════════════════════════════════════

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


-- ═══ 20261204000001_affiliation_crm.sql ════════════════════════════════════

do $$
begin
  begin create type affiliate_status  as enum ('pending','active','suspended','rejected'); exception when duplicate_object then null; end;
  begin create type commission_status as enum ('pending','approved','paid','cancelled'); exception when duplicate_object then null; end;
  begin create type payout_status     as enum ('draft','sent','failed'); exception when duplicate_object then null; end;
  begin create type prospect_status   as enum ('nouveau','a_contacter','contacte','en_attente','interesse','accepte','refuse','sans_reponse'); exception when duplicate_object then null; end;
  begin create type contact_channel   as enum ('tiktok','instagram','email','autre'); exception when duplicate_object then null; end;
end $$;

create or replace function is_admin() returns boolean
language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb
      -> 'app_metadata' ->> 'role',
    ''
  ) = 'admin';
$$;

create table if not exists affiliate_settings (
  id                      boolean primary key default true check (id),
  default_rate            numeric(5,4) not null default 0.2500 check (default_rate >= 0 and default_rate <= 1),
  attribution_window_days integer not null default 30 check (attribution_window_days between 1 and 365),
  commission_months       integer not null default 12 check (commission_months between 1 and 120),
  min_payout_cents        integer not null default 2000 check (min_payout_cents >= 0),
  hold_days               integer not null default 30 check (hold_days between 0 and 180),
  terms_version           integer not null default 1,
  updated_at              timestamptz not null default now()
);

-- La ligne unique de réglages. `do nothing` : si elle existe, on ne remet
-- surtout pas les valeurs par défaut par-dessus un taux déjà ajusté.
insert into affiliate_settings (id) values (true) on conflict (id) do nothing;

create table if not exists affiliates (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null unique references profiles(id) on delete cascade,
  code           text not null,
  status         affiliate_status not null default 'pending',
  rate           numeric(5,4) check (rate >= 0 and rate <= 1),
  display_name   text,
  tiktok_handle  text,
  socials        jsonb not null default '{}'::jsonb,
  contact_email  text,
  phone          text,
  country        text,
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

create unique index if not exists affiliates_code_uniq on affiliates (lower(code));
create index if not exists affiliates_status_idx on affiliates (status, created_at desc);

create table if not exists referral_clicks (
  id           bigint generated always as identity primary key,
  affiliate_id uuid not null references affiliates(id) on delete cascade,
  visitor_id   uuid not null,
  landing_path text,
  referrer_host text,
  created_at   timestamptz not null default now(),
  day          date not null default (now() at time zone 'utc')::date
);

create unique index if not exists referral_clicks_uniq on referral_clicks (affiliate_id, visitor_id, day);
create index if not exists referral_clicks_affiliate_idx on referral_clicks (affiliate_id, created_at desc);

create table if not exists referrals (
  id           uuid primary key default gen_random_uuid(),
  affiliate_id uuid not null references affiliates(id) on delete cascade,
  user_id      uuid not null unique references profiles(id) on delete cascade,
  visitor_id   uuid,
  clicked_at   timestamptz,
  signed_up_at timestamptz not null default now(),
  converted_at timestamptz,
  created_at   timestamptz not null default now()
);

create index if not exists referrals_affiliate_idx on referrals (affiliate_id, signed_up_at desc);

create table if not exists commissions (
  id             uuid primary key default gen_random_uuid(),
  affiliate_id   uuid not null references affiliates(id) on delete cascade,
  referral_id    uuid not null references referrals(id) on delete cascade,
  user_id        uuid not null references profiles(id) on delete cascade,
  subscription_id uuid references subscriptions(id) on delete set null,
  invoice_ref    text,
  base_cents     integer not null check (base_cents >= 0),
  rate           numeric(5,4) not null check (rate >= 0 and rate <= 1),
  amount_cents   integer not null check (amount_cents >= 0),
  currency       text not null default 'EUR',
  status         commission_status not null default 'pending',
  mature_at      timestamptz,
  approved_at    timestamptz,
  paid_at        timestamptz,
  payout_id      uuid,
  note           text,
  created_at     timestamptz not null default now()
);

create unique index if not exists commissions_invoice_uniq on commissions (invoice_ref) where invoice_ref is not null;
create index if not exists commissions_affiliate_idx on commissions (affiliate_id, created_at desc);
create index if not exists commissions_status_idx on commissions (status) where status in ('pending','approved');

create table if not exists affiliate_payouts (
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

create index if not exists affiliate_payouts_affiliate_idx on affiliate_payouts (affiliate_id, created_at desc);

-- Clé étrangère circulaire (commissions → affiliate_payouts → affiliates) :
-- elle ne peut pas être posée en ligne, et PostgreSQL n'a pas
-- `add constraint if not exists`.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'commissions_payout_fk'
                   and conrelid = 'public.commissions'::regclass) then
    alter table commissions
      add constraint commissions_payout_fk foreign key (payout_id) references affiliate_payouts(id) on delete set null;
  end if;
end $$;

create table if not exists prospects (
  id              uuid primary key default gen_random_uuid(),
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
  links           jsonb not null default '[]'::jsonb,
  niche           text,
  content_summary text,
  fit_score       integer check (fit_score between 0 and 100),
  score_reason    text,
  score_model     text,
  scored_at       timestamptz,
  data_source     text,
  fetched_at      timestamptz,
  status          prospect_status not null default 'nouveau',
  contact_channel contact_channel,
  first_contact_at timestamptz,
  last_contact_at timestamptz,
  archived        boolean not null default false,
  notes           text,
  created_by      uuid references profiles(id) on delete set null,
  affiliate_id    uuid unique references affiliates(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint prospects_handle_shape check (tiktok_handle ~ '^[A-Za-z0-9._]{1,24}$')
);

-- L'index d'origine, remplacé par prospects_handle_normalized_uniq dans la
-- section suivante. On ne le recrée pas si son remplaçant est déjà là : sur
-- une table qui a des lignes, le construire pour le détruire dix lignes plus
-- bas coûte un verrou et un parcours complet pour rien.
do $$
begin
  if to_regclass('public.prospects_handle_normalized_uniq') is null then
    create unique index if not exists prospects_handle_uniq on prospects (lower(tiktok_handle));
  end if;
end $$;
create index if not exists prospects_status_idx    on prospects (status, created_at desc);
create index if not exists prospects_score_idx     on prospects (fit_score desc nulls last);
create index if not exists prospects_followers_idx on prospects (followers desc nulls last);
create index if not exists prospects_niche_idx     on prospects (lower(niche));

create table if not exists prospect_events (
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

create index if not exists prospect_events_prospect_idx on prospect_events (prospect_id, created_at desc);

create or replace function touch_prospect() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists prospects_touch on prospects;
create trigger prospects_touch before update on prospects
  for each row execute function touch_prospect();

create or replace function generate_affiliate_code() returns text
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

create or replace function affiliate_rate(p_affiliate uuid) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(a.rate, s.default_rate)
  from affiliates a cross join affiliate_settings s
  where a.id = p_affiliate;
$$;

create or replace function record_referral_click(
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

create or replace function attribute_referral(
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

create or replace function record_commission(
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

create or replace function approve_matured_commissions() returns integer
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

create or replace function affiliate_stats(p_affiliate uuid) returns json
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

create or replace function promote_prospect(p_prospect uuid, p_user uuid default null) returns uuid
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

alter table affiliate_settings enable row level security;
alter table affiliates         enable row level security;
alter table referral_clicks    enable row level security;
alter table referrals          enable row level security;
alter table commissions        enable row level security;
alter table affiliate_payouts  enable row level security;
alter table prospects          enable row level security;
alter table prospect_events    enable row level security;

drop policy if exists affiliate_settings_read on affiliate_settings;
create policy affiliate_settings_read on affiliate_settings for select using (true);
drop policy if exists affiliate_settings_admin on affiliate_settings;
create policy affiliate_settings_admin on affiliate_settings for update using (is_admin()) with check (is_admin());

drop policy if exists affiliates_own on affiliates;
create policy affiliates_own on affiliates
  for select using (user_id = auth.uid() or is_admin());
drop policy if exists affiliates_insert_self on affiliates;
create policy affiliates_insert_self on affiliates
  for insert with check (user_id = auth.uid());
drop policy if exists affiliates_update_self on affiliates;
create policy affiliates_update_self on affiliates
  for update using (user_id = auth.uid() or is_admin())
  with check (user_id = auth.uid() or is_admin());

drop policy if exists referral_clicks_own on referral_clicks;
create policy referral_clicks_own on referral_clicks
  for select using (is_admin() or affiliate_id in (select id from affiliates where user_id = auth.uid()));

drop policy if exists referrals_own on referrals;
create policy referrals_own on referrals
  for select using (is_admin() or affiliate_id in (select id from affiliates where user_id = auth.uid()));

drop policy if exists commissions_own on commissions;
create policy commissions_own on commissions
  for select using (is_admin() or affiliate_id in (select id from affiliates where user_id = auth.uid()));

drop policy if exists affiliate_payouts_own on affiliate_payouts;
create policy affiliate_payouts_own on affiliate_payouts
  for select using (is_admin() or affiliate_id in (select id from affiliates where user_id = auth.uid()));

drop policy if exists commissions_admin_write on commissions;
create policy commissions_admin_write on commissions
  for update using (is_admin()) with check (is_admin());
drop policy if exists affiliate_payouts_admin_write on affiliate_payouts;
create policy affiliate_payouts_admin_write on affiliate_payouts
  for all using (is_admin()) with check (is_admin());

drop policy if exists prospects_admin on prospects;
create policy prospects_admin on prospects for all using (is_admin()) with check (is_admin());
drop policy if exists prospect_events_admin on prospect_events;
create policy prospect_events_admin on prospect_events for all using (is_admin()) with check (is_admin());

grant select on affiliate_settings, referral_clicks, referrals, commissions, affiliate_payouts to authenticated;
grant update on affiliate_settings to authenticated;
grant select, insert, update on affiliates to authenticated;
grant select, insert, update, delete on prospects, prospect_events to authenticated;

grant execute on function record_referral_click(text, uuid, text, text) to anon, authenticated;
grant execute on function attribute_referral(text, uuid, timestamptz) to authenticated;
grant execute on function affiliate_stats(uuid) to authenticated;
grant execute on function promote_prospect(uuid, uuid) to authenticated;
grant execute on function approve_matured_commissions() to authenticated;

revoke execute on function record_commission(uuid, integer, text, uuid, text) from public, anon, authenticated;
revoke execute on function generate_affiliate_code() from public, anon;


-- ═══ 20261205000001_import_abonnements.sql ═════════════════════════════════
-- Déjà rejouable dans la migration d'origine : repris tel quel.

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

alter table prospects
  add column if not exists handle_normalized text
    generated always as (normalize_tiktok_handle(tiktok_handle)) stored;

alter table prospects add column if not exists followed_at timestamptz;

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
  select count(*) into v_sans_pseudo from prospects where handle_normalized is null;
  if v_sans_pseudo > 0 then
    raise warning 'import_abonnements : % fiche(s) au pseudo illisible, hors du contrôle de doublon. Requête : select id, tiktok_handle from prospects where handle_normalized is null;', v_sans_pseudo;
  end if;

  select count(*), string_agg(handle_normalized || ' (' || fiches || ')', ', ')
    into v_doublons, v_liste
    from prospect_duplicates;

  if coalesce(v_doublons, 0) > 0 then
    raise warning 'import_abonnements : % compte(s) en double, index unique NON créé : %. Constat : select * from prospect_duplicates; fusion : psql -f supabase/fusion-doublons.sql, puis rejouer ce script.', v_doublons, v_liste;
  else
    drop index if exists prospects_handle_uniq;
    create unique index if not exists prospects_handle_normalized_uniq
      on prospects (handle_normalized);
  end if;
end
$$;

-- Permis dans une transaction depuis PostgreSQL 12, tant que la valeur
-- ajoutée n'est pas utilisée avant le commit — et elle ne l'est pas :
-- upsert_prospects_from_handles() caste du texte à l'exécution.
alter type prospect_status add value if not exists 'a_qualifier' before 'nouveau';

create or replace function upsert_prospects_from_handles(
  p_handles     text[],
  p_source      text default 'import',
  p_followed_at timestamptz[] default null,
  p_status      text default 'a_qualifier'
)
returns jsonb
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

revoke execute on function upsert_prospects_from_handles(text[], text, timestamptz[], text) from public, anon;
grant  execute on function upsert_prospects_from_handles(text[], text, timestamptz[], text) to authenticated;
grant  select on prospect_duplicates to authenticated;


-- ═══ 20261208000001_voices.sql ═════════════════════════════════════════════

do $$
begin
  begin create type voice_gender as enum ('homme', 'femme', 'neutre'); exception when duplicate_object then null; end;
  begin create type voice_age    as enum ('jeune', 'adulte', 'age'); exception when duplicate_object then null; end;
end $$;

create table if not exists voices (
  id            uuid primary key default gen_random_uuid(),
  elevenlabs_id text not null unique,
  name          text not null,
  gender        voice_gender not null,
  age_bracket   voice_age not null,
  description   text,
  language      text not null default 'fr',
  active        boolean not null default true,
  position      integer not null default 0,
  sample_path   text,
  sample_text   text,
  sample_model  text,
  sample_at     timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists voices_order_idx on voices (active, position, created_at);

create or replace function touch_voice() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists voices_touch on voices;
create trigger voices_touch before update on voices
  for each row execute function touch_voice();

alter table voices enable row level security;

drop policy if exists voices_read_active on voices;
create policy voices_read_active on voices
  for select to anon, authenticated using (active);

drop policy if exists voices_admin_all on voices;
create policy voices_admin_all on voices
  for all to authenticated using (is_admin()) with check (is_admin());

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public)
    values ('voice-samples', 'voice-samples', true)
    on conflict (id) do nothing;
  end if;
end $$;

-- Les politiques de storage.objects gardent le motif de la migration
-- d'origine (exception sur duplicate_object) plutôt qu'un `drop policy` :
-- supprimer une politique sur une table du schéma `storage` demande d'en
-- être propriétaire, ce que le rôle de l'éditeur SQL n'est pas toujours.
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

comment on column projects.voice is
  'Identifiant ElevenLabs de la voix choisie. Volontairement sans clé étrangère vers voices : un projet rendu garde sa voix même si elle quitte le catalogue.';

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


-- ═══ 20261209000001_characters_images.sql ══════════════════════════════════

alter table characters
  add column if not exists description text,
  add column if not exists image_path   text,
  add column if not exists voice        text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'characters_description_check'
                   and conrelid = 'public.characters'::regclass) then
    alter table characters
      add constraint characters_description_check
      check (description is null or length(description) <= 600);
  end if;
end $$;

comment on column characters.description is
  'Description libre saisie par l''utilisateur. Sert de base au prompt image et à la déduction des paramètres 3D.';
comment on column characters.image_path is
  'Image de référence courante (bucket/chemin). Ne participe PAS au rendu : voir docs/personnages-images.md.';
comment on column characters.voice is
  'Identifiant ElevenLabs de la voix du personnage. Sans clé étrangère : un personnage garde sa voix même si elle quitte le catalogue.';

create table if not exists character_images (
  id           uuid primary key default gen_random_uuid(),
  character_id uuid not null references characters(id) on delete cascade,
  user_id      uuid not null references profiles(id) on delete cascade,
  path         text not null,
  prompt       text not null,
  instruction  text,
  model        text not null,
  style_version integer not null default 1,
  created_at   timestamptz not null default now()
);

create index if not exists character_images_par_personnage on character_images (character_id, created_at desc);

alter table character_images enable row level security;

drop policy if exists character_images_own on character_images;
create policy character_images_own on character_images
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public)
    values ('characters', 'characters', false)
    on conflict (id) do nothing;
  end if;
end $$;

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

grant select, insert, update, delete on character_images to authenticated;

-- La contrainte d'origine n'autorisait que ('idea','script'). On la remplace
-- par celle à quatre valeurs, qu'elle existe déjà sous une forme ou l'autre.
alter table moderation_logs drop constraint if exists moderation_logs_surface_check;
alter table moderation_logs add constraint moderation_logs_surface_check
  check (surface in ('idea','script','character','background'));

create table if not exists project_characters (
  project_id   uuid not null references projects(id) on delete cascade,
  character_id uuid not null references characters(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (project_id, character_id)
);

create index if not exists project_characters_par_personnage on project_characters (character_id);

alter table project_characters enable row level security;

drop policy if exists project_characters_own on project_characters;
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


-- ═══ 20261209000002_expiration.sql ═════════════════════════════════════════

alter table projects
  add column if not exists files_expired_at timestamptz,
  add column if not exists expiry_warned_at timestamptz;

comment on column projects.files_expired_at is
  'Date de suppression des fichiers (vidéo, audio, aperçus, SRT). Le projet et son script restent lisibles.';
comment on column projects.expiry_warned_at is
  'Date d''envoi de l''avertissement J-7. Posé une seule fois : il garantit qu''on n''avertit pas deux fois.';

create index if not exists projects_a_expirer on projects (created_at)
  where files_expired_at is null;

create or replace function retention_days() returns integer
  language sql immutable as $$ select 90 $$;

comment on function retention_days() is
  'Durée de conservation des fichiers, en jours. Annoncée dans la FAQ, les CGU et la politique de confidentialité.';

-- `security invoker` (le défaut) est une condition de fonctionnement et pas
-- une préférence : sous `security definer`, current_user vaut le propriétaire
-- de la fonction, qui contourne la RLS, et le garde-fou ne garde plus rien.
create or replace function projects_garder_retention() returns trigger
  language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from pg_roles where rolname = current_user and rolbypassrls) then
    new.created_at       := old.created_at;
    new.files_expired_at := old.files_expired_at;
    new.expiry_warned_at := old.expiry_warned_at;
  end if;
  return new;
end $$;

drop trigger if exists projects_garder_retention on projects;
create trigger projects_garder_retention
  before update on projects
  for each row execute function projects_garder_retention();

comment on function projects_garder_retention() is
  'Empêche un compte de repousser lui-même l''expiration de ses fichiers (created_at, files_expired_at, expiry_warned_at).';


-- ═══ 20261209000003_catalogue_personnages.sql ══════════════════════════════

create table if not exists character_catalog (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  name        text not null check (length(trim(name)) between 1 and 24),
  gender      text not null check (gender in ('fille', 'garcon', 'femme', 'homme', 'autre')),
  age_bracket text not null check (age_bracket in ('enfant', 'ado', 'adulte', 'senior')),
  image_path  text,
  style       jsonb not null,
  voice       text,
  active      boolean not null default false,
  constraint character_catalog_actif_a_une_image check (not active or image_path is not null),
  position    integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists character_catalog_ordre on character_catalog (position, created_at) where active;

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

drop trigger if exists character_catalog_touch on character_catalog;
create trigger character_catalog_touch before update on character_catalog
  for each row execute function touch_character_catalog();

alter table character_catalog enable row level security;

drop policy if exists character_catalog_read_active on character_catalog;
create policy character_catalog_read_active on character_catalog
  for select to anon, authenticated using (active);

drop policy if exists character_catalog_admin_all on character_catalog;
create policy character_catalog_admin_all on character_catalog
  for all to authenticated using (is_admin()) with check (is_admin());

alter table characters
  add column if not exists catalog_id uuid references character_catalog(id) on delete set null;

comment on column characters.catalog_id is
  'Modèle du catalogue choisi. Null pour un personnage décrit à la main (ancien parcours). Pas unique : le même modèle peut servir plusieurs fois, sous des noms différents.';

create index if not exists characters_catalog on characters (catalog_id) where catalog_id is not null;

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


-- ═══ 20261209000004_catalogue_depart.sql ═══════════════════════════════════
-- `do nothing` : n'écrase jamais un réglage déjà corrigé dans l'administration.

insert into character_catalog (slug, name, gender, age_bracket, style, position) values
  ('ado-fille-01',    'Léa',        'fille',  'ado',    '{"skin":"#e8b89b","hair":"ponytail","hairColor":"#3a2a22","outfitColor":"#3f7fe8","glasses":false}', 1),
  ('ado-garcon-01',   'Noah',       'garcon', 'ado',    '{"skin":"#c98f63","hair":"short","hairColor":"#1f1a17","outfitColor":"#e8573f","glasses":false}',    2),
  ('ado-fille-02',    'Inès',       'fille',  'ado',    '{"skin":"#8d5a3b","hair":"curly","hairColor":"#241a14","outfitColor":"#2fae6d","glasses":true}',     3),
  ('ado-garcon-02',   'Mathis',     'garcon', 'ado',    '{"skin":"#f0c39b","hair":"curly","hairColor":"#6b4423","outfitColor":"#f2a63b","glasses":false}',    4),
  ('enfant-fille-01', 'Jade',       'fille',  'enfant', '{"skin":"#e8b89b","hair":"bob","hairColor":"#8a5a2b","outfitColor":"#d95ba0","glasses":false}',      5),
  ('enfant-garcon-01','Sacha',      'garcon', 'enfant', '{"skin":"#c98f63","hair":"buzz","hairColor":"#2b2b33","outfitColor":"#4fc3d9","glasses":false}',     6),
  ('prof-femme-01',   'Mme Roux',   'femme',  'adulte', '{"skin":"#e8b89b","hair":"bob","hairColor":"#2b2b33","outfitColor":"#2f6f5e","glasses":true}',       7),
  ('prof-homme-01',   'M. Bernard', 'homme',  'adulte', '{"skin":"#8d5a3b","hair":"buzz","hairColor":"#1a1a1a","outfitColor":"#36506e","glasses":true}',      8),
  ('mere-01',         'Maman',      'femme',  'adulte', '{"skin":"#f0c39b","hair":"ponytail","hairColor":"#7a4a28","outfitColor":"#b4523f","glasses":false}', 9),
  ('pere-01',         'Papa',       'homme',  'adulte', '{"skin":"#e8b89b","hair":"short","hairColor":"#4a3326","outfitColor":"#2f3f52","glasses":false}',   10),
  ('senior-femme-01', 'Mamie',      'femme',  'senior', '{"skin":"#f0c39b","hair":"bob","hairColor":"#c9c4bd","outfitColor":"#8a6ea8","glasses":true}',      11),
  ('senior-homme-01', 'Papi',       'homme',  'senior', '{"skin":"#e8b89b","hair":"short","hairColor":"#b9b4ad","outfitColor":"#6b6256","glasses":true}',    12)
on conflict (slug) do nothing;


-- ═══ 20261210000001_credits_admin.sql ═════════════════════════════════════
-- `reserve_credits` redéfinie : l'administrateur (app_metadata.role dans le
-- jeton) passe sans contrôle de solde et sans ligne au registre. Le `create
-- or replace` plus haut l'a déjà posée dans sa version précédente ; celui-ci
-- la remplace, exactement comme les migrations jouées dans l'ordre.

create or replace function reserve_credits(p_project uuid, p_job uuid)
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

  -- Administrateur : illimité. Rien n'est écrit au registre, et
  -- `credits_charged` reste à 0 — ce rendu n'a coûté aucun crédit.
  if is_admin() then
    update render_jobs set credits_charged = 0 where id = p_job;
    return 0;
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

comment on function reserve_credits(uuid, uuid) is
  'Réserve les crédits d''un rendu. L''administrateur passe sans débit ni ligne au registre ; son coût réel est dans api_usage.';


-- ═══ 20261210000002_credits_x100.sql ═══════════════════════════════════════

-- Table de MARQUE des migrations de données. Un `update … * 100` ne laisse
-- aucune trace dans le schéma : sans cette marque, une seconde exécution de
-- ce script multiplierait les soldes par 10 000.
create table if not exists data_migrations (
  name       text primary key,
  applied_at timestamptz not null default now()
);

comment on table data_migrations is
  'Marques des migrations qui réécrivent des DONNÉES (et non le schéma), pour qu''une seconde exécution du script de rattrapage ne les rejoue pas.';

alter table data_migrations enable row level security;

do $$
begin
  if exists (select 1 from data_migrations where name = 'credits_x100') then
    return;
  end if;

  -- `credit_ledger` est en ajout seul, imposé par un déclencheur. Le recalage
  -- de l'échelle est le seul cas où le registre doit être réécrit : ajouter
  -- des lignes d'ajustement ×99 fausserait l'historique que le client lit.
  alter table credit_ledger disable trigger credit_ledger_no_update;
  update credit_ledger set delta = delta * 100;
  alter table credit_ledger enable trigger credit_ledger_no_update;

  update render_jobs set credits_charged = credits_charged * 100 where credits_charged <> 0;

  insert into data_migrations (name) values ('credits_x100');
end $$;

-- L'arrondi porte sur les blocs de 30 s ; le × 100 vient après. Le mettre
-- dans le ceil() baisserait le prix de toutes les durées non multiples de 30.
create or replace function credits_for_project(p_project uuid)
returns integer language sql stable security definer set search_path = public as $$
  select (ceil((p.duration_s::numeric / 30) * case when p.quality then 1.5 else 1 end) * 100)::integer
  from projects p where p.id = p_project;
$$;

comment on function credits_for_project(uuid) is
  'Coût d''un rendu en crédits : ceil(durée / 30 × qualité) × 100. L''arrondi porte sur les blocs de 30 s, le ×100 vient après.';


-- ═══ 20261210000003_catalogue_decors.sql ═══════════════════════════════════

create table if not exists set_catalog (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  name        text not null check (length(trim(name)) between 1 and 40),
  engine_set  text not null check (engine_set in ('classroom_day', 'bedroom_night', 'corridor', 'street_day')),
  category    text not null check (category in ('ecole', 'maison', 'exterieur', 'autre')),
  blurb       text check (blurb is null or length(trim(blurb)) between 1 and 120),
  image_path  text,
  active      boolean not null default false,
  constraint set_catalog_actif_a_une_image check (not active or image_path is not null),
  position    integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists set_catalog_ordre on set_catalog (position, created_at) where active;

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

drop trigger if exists set_catalog_touch on set_catalog;
create trigger set_catalog_touch before update on set_catalog
  for each row execute function touch_set_catalog();

alter table set_catalog enable row level security;

drop policy if exists set_catalog_read_active on set_catalog;
create policy set_catalog_read_active on set_catalog
  for select to anon, authenticated using (active);

drop policy if exists set_catalog_admin_all on set_catalog;
create policy set_catalog_admin_all on set_catalog
  for all to authenticated using (is_admin()) with check (is_admin());

-- Droits de table. La RLS filtre les lignes, elle ne donne pas le droit
-- d'interroger la table. `voices` et `character_catalog` tenaient jusqu'ici
-- sur les privilèges par défaut d'un projet Supabase : on l'écrit.
grant select on set_catalog to anon, authenticated;
grant insert, update, delete on set_catalog to authenticated;
grant select on voices, character_catalog to anon, authenticated;
grant insert, update, delete on voices, character_catalog to authenticated;

alter table projects
  add column if not exists set_catalog_id uuid references set_catalog(id) on delete set null;

comment on column projects.set_catalog_id is
  'Fiche de décor choisie. Null pour un projet créé avant le catalogue, ou quand l''IA choisit. La clé moteur reste dans set_default : c''est elle qui rend.';

create index if not exists projects_set_catalog on projects (set_catalog_id) where set_catalog_id is not null;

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

insert into set_catalog (slug, name, engine_set, category, blurb, position) values
  ('salle-de-classe', 'Salle de classe', 'classroom_day', 'ecole',     'Pupitres en rangées, grand tableau, fenêtres à gauche.', 1),
  ('chambre-nuit',    'Chambre de nuit', 'bedroom_night',  'maison',    'Lumière bleue, lit, bureau avec console.',              2),
  ('couloir',         'Couloir',         'corridor',       'ecole',     'Couloir du collège, casiers des deux côtés.',           3),
  ('rue',             'Rue',             'street_day',     'exterieur', 'Rue de ville en journée.',                              4)
on conflict (slug) do nothing;


-- ═══ 20261210000004_marge_abonnes.sql ══════════════════════════════════════
-- Trois fonctions de lecture, toutes réservées à l'administrateur. Aucune
-- table, aucune donnée : rejouer ce bloc ne peut rien casser.

create or replace function is_admin_user(p_user uuid) returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select coalesce(u.raw_app_meta_data ->> 'role', '') = 'admin'
  from auth.users u
  where u.id = p_user
$$;

comment on function is_admin_user(uuid) is
  'Le compte donné est-il administrateur ? Même règle que is_admin(), mais pour un autre compte que l''appelant.';

revoke all on function is_admin_user(uuid) from public;
grant execute on function is_admin_user(uuid) to authenticated;

create or replace function subscriber_costs(days integer default 30)
returns table (
  user_id        uuid,
  display_name   text,
  plan           plan_tier,
  member_since   timestamptz,
  videos         bigint,
  credits_spent  bigint,
  cost_writing   numeric,
  cost_staging   numeric,
  cost_voice     numeric,
  cost_render    numeric,
  cost_total     numeric
)
language sql
stable
security definer
set search_path = public
as $$
  with fenetre as (select now() - make_interval(days => greatest(days, 1)) as debut),
  couts as (
    select u.user_id,
           sum(u.cost_eur) filter (where u.provider = 'openai')                      as writing,
           sum(u.cost_eur) filter (where u.provider = 'anthropic')                   as staging,
           sum(u.cost_eur) filter (where u.provider = 'elevenlabs')                  as voice,
           sum(u.cost_eur) filter (where u.provider not in ('openai','anthropic','elevenlabs')) as render,
           sum(u.cost_eur)                                                           as total
    from api_usage u, fenetre f
    where u.user_id is not null and u.created_at >= f.debut
    group by u.user_id
  ),
  rendus as (
    select p.user_id, count(*) as n
    from render_jobs j join projects p on p.id = j.project_id, fenetre f
    where j.stage = 'done' and j.created_at >= f.debut
    group by p.user_id
  ),
  debits as (
    -- Les réservations sont négatives, les remboursements positifs : la somme
    -- des deux est ce que le compte a réellement dépensé.
    select l.user_id, -sum(l.delta) as n
    from credit_ledger l, fenetre f
    where l.reason in ('reserve','refund') and l.created_at >= f.debut
    group by l.user_id
  )
  select pr.id,
         pr.display_name,
         pr.plan,
         pr.created_at,
         coalesce(r.n, 0),
         greatest(coalesce(d.n, 0), 0),
         coalesce(c.writing, 0),
         coalesce(c.staging, 0),
         coalesce(c.voice, 0),
         coalesce(c.render, 0),
         coalesce(c.total, 0)
  from profiles pr
  left join couts  c on c.user_id  = pr.id
  left join rendus r on r.user_id  = pr.id
  left join debits d on d.user_id  = pr.id
  where is_admin()
    and pr.deleted_at is null
    and not is_admin_user(pr.id)
    -- Un compte qui n'a ni consommé ni rendu sur la fenêtre n'apprend rien
    -- sur la rentabilité : on ne le fait pas figurer.
    and (c.total is not null or r.n is not null or d.n is not null)
  order by coalesce(c.total, 0) desc
$$;

comment on function subscriber_costs(integer) is
  'Coût serveur réel par compte sur une fenêtre glissante, administrateurs exclus. Ne calcule pas la marge : le prix des offres vit dans le code applicatif.';

revoke all on function subscriber_costs(integer) from public;
grant execute on function subscriber_costs(integer) to authenticated;

create or replace function admin_costs(days integer default 30)
returns table (cost_total numeric, videos bigint)
language sql
stable
security definer
set search_path = public
as $$
  with fenetre as (select now() - make_interval(days => greatest(days, 1)) as debut)
  select coalesce((
           select sum(u.cost_eur) from api_usage u, fenetre f
           where u.created_at >= f.debut and u.user_id is not null and is_admin_user(u.user_id)
         ), 0),
         coalesce((
           select count(*) from render_jobs j join projects p on p.id = j.project_id, fenetre f
           where j.stage = 'done' and j.created_at >= f.debut and is_admin_user(p.user_id)
         ), 0)
  where is_admin()
$$;

comment on function admin_costs(integer) is
  'Coût serveur des comptes administrateurs sur la fenêtre. Visible, mais hors marge.';

revoke all on function admin_costs(integer) from public;
grant execute on function admin_costs(integer) to authenticated;


-- ═══ 20261212000001_personnages_tenues.sql ════════════════════════════════
-- Costumes, accessoires, cils et rouge à lèvres. Les personnages existants
-- gardent leur apparence : t-shirt, aucun accessoire, pas de maquillage.

alter table characters
  add column if not exists outfit    text    not null default 'tshirt',
  add column if not exists accessory text    not null default 'none',
  add column if not exists lashes    boolean not null default false,
  add column if not exists lipstick  boolean not null default false;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'characters_outfit_check') then
    alter table characters add constraint characters_outfit_check
      check (outfit in ('tshirt', 'hoodie', 'uniform', 'suit', 'dress', 'apron', 'sport'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'characters_accessory_check') then
    alter table characters add constraint characters_accessory_check
      check (accessory in ('none', 'cap', 'beanie', 'bag', 'sunglasses'));
  end if;
end $$;

comment on column characters.outfit is
  'Costume dessiné par le moteur : tshirt, hoodie, uniform, suit, dress, apron, sport.';
comment on column characters.accessory is
  'Accessoire porté : none, cap, beanie, bag, sunglasses. La casquette et le bonnet cachent la coiffure.';
comment on column characters.lashes is 'Cils dessinés sur le visage.';
comment on column characters.lipstick is 'Bouche repassée en rouge à lèvres.';

-- Habillage du catalogue de départ, une seule fois : la garde
-- `not style ? 'outfit'` protège toute tenue déjà corrigée à la main.
update character_catalog set style = style || '{"outfit":"hoodie","accessory":"bag"}'::jsonb         where slug = 'ado-fille-01'     and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"sport"}'::jsonb                            where slug = 'ado-garcon-01'    and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"tshirt","accessory":"bag"}'::jsonb         where slug = 'ado-fille-02'     and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"hoodie","accessory":"cap"}'::jsonb         where slug = 'ado-garcon-02'    and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"dress"}'::jsonb                            where slug = 'enfant-fille-01'  and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"tshirt"}'::jsonb                           where slug = 'enfant-garcon-01' and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"dress","lashes":true,"lipstick":true}'::jsonb where slug = 'prof-femme-01'  and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"suit"}'::jsonb                             where slug = 'prof-homme-01'    and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"apron","lashes":true}'::jsonb              where slug = 'mere-01'          and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"uniform"}'::jsonb                          where slug = 'pere-01'          and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"dress","lipstick":true}'::jsonb            where slug = 'senior-femme-01'  and not style ? 'outfit';
update character_catalog set style = style || '{"outfit":"suit","accessory":"beanie"}'::jsonb        where slug = 'senior-homme-01'  and not style ? 'outfit';

update character_catalog set style = style || '{"outfit":"tshirt"}'::jsonb where not style ? 'outfit';


-- ═══ FIN ═══════════════════════════════════════════════════════════════════
-- PostgREST garde en mémoire le schéma qu'il a lu au démarrage. Sans cette
-- notification, une table créée à l'instant répond encore « Could not find
-- the table 'public.…' in the schema cache ». Émise au commit.
notify pgrst, 'reload schema';

commit;
