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
