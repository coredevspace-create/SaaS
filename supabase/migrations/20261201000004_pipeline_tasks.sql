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
