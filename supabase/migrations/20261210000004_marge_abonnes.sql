-- ════════════════════════════════════════════════════════════════════════
-- MARGE PAR ABONNÉ — ce que chaque compte coûte vraiment, mois par mois.
--
-- Le produit vend des crédits. Un crédit n'a de sens que si ce qu'il achète
-- coûte moins que ce qu'il rapporte, et personne ne peut le vérifier à l'œil :
-- le coût réel d'un compte est éparpillé dans `api_usage`, une ligne par appel
-- de modèle, par narration et par rendu.
--
-- Cette migration ajoute UNE fonction d'agrégation, `subscriber_costs(days)`,
-- qui rassemble ces lignes par compte sur une fenêtre glissante. Elle ne
-- calcule PAS la marge : le prix des offres vit dans `apps/web/lib/pricing.ts`
-- et ne doit exister qu'à un seul endroit. La fonction rend le COÛT, le web y
-- ajoute le CHIFFRE D'AFFAIRES et en déduit la marge.
--
-- POURQUOI LES ADMINISTRATEURS SONT EXCLUS. Un compte administrateur a des
-- crédits illimités (migration 20261210000001) : il consomme sans jamais
-- payer. Le garder dans le calcul ferait plonger la marge moyenne pour une
-- raison qui n'a rien à voir avec la rentabilité du produit. La fonction les
-- écarte, et le web affiche séparément ce qu'ils ont coûté.
--
-- CE QUE LA FONCTION NE SAIT PAS. Elle ne lit que `api_usage`, donc elle ne
-- voit que ce que le worker a bien voulu y écrire. Un coût oublié par le
-- worker est un coût invisible ici : c'est pourquoi `cost_eur` du rendu ne
-- vaut plus 0 par défaut (voir apps/worker/src/config.ts).
-- ════════════════════════════════════════════════════════════════════════

-- ---------- qui est administrateur, en dehors du JWT courant ----------
-- `is_admin()` répond pour l'APPELANT, en lisant son jeton. Ici on a besoin
-- de la réponse pour UN AUTRE compte, celui de la ligne qu'on agrège. Le rôle
-- vit au même endroit que pour `is_admin()` — `app_metadata` de l'utilisateur,
-- que seul le rôle service peut écrire —, mais il faut aller le lire dans
-- `auth.users`, d'où le `security definer`.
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

-- ---------- le coût par compte ----------
-- `days` est une fenêtre glissante et non un mois calendaire : la marge se lit
-- en continu, pas le 1er du mois. 30 jours par défaut, soit la période d'un
-- abonnement mensuel.
--
-- Les quatre colonnes de coût suivent les quatre métiers de la chaîne, et non
-- les fournisseurs : si OpenAI écrivait un jour la mise en scène, c'est la
-- ligne `staging` qui changerait de fournisseur, pas le tableau de bord.
-- `provider` reste la clé de tri parce que c'est elle que le worker écrit.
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

-- ---------- ce que les administrateurs ont coûté ----------
-- Séparé du reste exprès : c'est un coût réel, qui doit rester visible, mais
-- qui n'entre dans aucune marge.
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
