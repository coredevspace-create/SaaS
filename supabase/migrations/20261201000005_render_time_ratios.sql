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
