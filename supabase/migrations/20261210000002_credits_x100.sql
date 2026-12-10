-- ÉCHELLE DES CRÉDITS : ×100, d'un seul coup, base comprise.
--
-- Un bloc de 30 s de vidéo coûtait 1 crédit ; il en coûte 100. Rien ne change
-- de valeur : toutes les quantités déjà écrites sont multipliées par 100 en
-- même temps que la fonction de tarification, et aucun multiplicateur
-- d'affichage n'existe nulle part — ni dans l'interface, ni ici. Un solde de
-- 14 crédits devient 1 400, une vidéo de 60 s coûte 200 au lieu de 2.
--
-- Pourquoi : « 2 crédits » pour une vidéo laissait croire qu'il ne restait
-- presque rien, et interdisait tout tarif plus fin qu'une demi-vidéo.
--
-- L'ARRONDI RESTE AU BLOC DE 30 s : `ceil(...)` d'abord, `* 100` ensuite.
-- C'est ce qui garantit qu'aucun prix ne bouge. Une vidéo de 45 s coûtait
-- 2 crédits ; elle coûte 200, et non 150. Mettre le `* 100` à l'intérieur du
-- `ceil` aurait baissé le prix de toutes les durées non multiples de 30 s —
-- une remise déguisée, sous couvert de changement d'échelle.
--
-- DEUX CHOSES À SAVOIR SUR LA PARTIE DONNÉES :
--
--   1. `credit_ledger` est en ajout seul, imposé par un déclencheur. Le
--      recalage de l'échelle est précisément le seul cas où le registre doit
--      être réécrit : le déclencheur est donc désactivé le temps de l'UPDATE,
--      puis remis. Il n'y a pas d'autre moyen honnête — ajouter des lignes
--      d'ajustement ×99 fausserait l'historique des mouvements, qui est ce
--      que le client lit sur sa page Abonnement.
--
--   2. Multiplier deux fois donnerait ×10 000. La garde est une ligne dans
--      `data_migrations` : une table de marque, pour les migrations qui
--      touchent aux DONNÉES et ne peuvent pas se deviner depuis le schéma.
--      `create table if not exists` ne protège que les structures ; un
--      `update ... * 100` n'a, lui, aucune trace visible dans le schéma.
--      C'est ce qui rend `supabase/apply-pending.sql` rejouable sans risque.

create table if not exists data_migrations (
  name       text primary key,
  applied_at timestamptz not null default now()
);

comment on table data_migrations is
  'Marques des migrations qui réécrivent des DONNÉES (et non le schéma), pour qu''une seconde exécution du script de rattrapage ne les rejoue pas.';

-- Jamais exposée au client : aucune politique, donc aucun accès pour
-- `authenticated`. Seuls les rôles d'administration de la base y touchent.
alter table data_migrations enable row level security;

do $$
begin
  if exists (select 1 from data_migrations where name = 'credits_x100') then
    return;
  end if;

  alter table credit_ledger disable trigger credit_ledger_no_update;
  update credit_ledger set delta = delta * 100;
  alter table credit_ledger enable trigger credit_ledger_no_update;

  update render_jobs set credits_charged = credits_charged * 100 where credits_charged <> 0;

  insert into data_migrations (name) values ('credits_x100');
end $$;

-- Coût d'un projet, en crédits. 100 crédits = 30 s (§9), arrondi au bloc.
-- Le mode qualité maximale (Opus) consomme 1,5 fois plus : mesuré, Opus 5.5
-- coûte environ le double de Sonnet 5.5 sur l'étape script + mise en scène.
create or replace function credits_for_project(p_project uuid)
returns integer language sql stable security definer set search_path = public as $$
  select (ceil((p.duration_s::numeric / 30) * case when p.quality then 1.5 else 1 end) * 100)::integer
  from projects p where p.id = p_project;
$$;

comment on function credits_for_project(uuid) is
  'Coût d''un rendu en crédits : ceil(durée / 30 × qualité) × 100. L''arrondi porte sur les blocs de 30 s, le ×100 vient après.';
