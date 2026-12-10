-- Crédits illimités pour le compte d'administration.
--
-- CE QU'ON NE FAIT PAS, ET POURQUOI. On ne crédite pas l'admin d'un solde
-- géant. Un faux solde se promène partout : il s'affiche, il entre dans les
-- sommes, il fausse la marge par abonné, et le jour où on cherche « combien
-- de crédits ont été vendus » il faut se souvenir de le retrancher. Le
-- registre `credit_ledger` doit rester la somme exacte de ce que des clients
-- ont payé et consommé, sans ligne de complaisance.
--
-- CE QU'ON FAIT. La fonction qui réserve et débite, `reserve_credits`,
-- reconnaît l'administrateur et le laisse passer sans rien écrire. Pas de
-- contrôle de solde, pas de ligne au registre, `credits_charged` à 0 :
-- l'opération réussit, et le registre ne la mentionne jamais. C'est la seule
-- fonction qui écrive un débit (`refund_credits` est l'inverse, et personne
-- d'autre n'insère dans `credit_ledger`).
--
-- OÙ LE COÛT RÉEL EST QUAND MÊME ENREGISTRÉ. Dans `api_usage`, écrite par le
-- worker à chaque appel facturé (Claude, OpenAI, ElevenLabs, rendu), sans
-- regarder qui est l'utilisateur. Les tests de l'administrateur coûtent de
-- l'argent réel et doivent se voir ; ce sont les CRÉDITS, monnaie interne,
-- qui ne s'appliquent pas à lui.
--
-- OÙ LE RÔLE EST LU. Dans `is_admin()`, c'est-à-dire
-- `request.jwt.claims -> app_metadata ->> 'role'`. Trois propriétés qui
-- comptent :
--   · `app_metadata` n'est écrivable que par le rôle service : un utilisateur
--     ne peut pas s'y donner 'admin'. `user_metadata`, lui, est modifiable
--     par le client (supabase.auth.updateUser) — et n'est PAS lu ici ;
--   · le contrôle est en base, dans la fonction qui décide. Une interface qui
--     cacherait le bouton ne protégerait rien : PostgREST est joignable
--     directement ;
--   · le test porte sur l'APPELANT, pas sur le propriétaire du projet.
--     `request_render` a déjà vérifié via `_own_project()` que le projet
--     appartient à `auth.uid()`. Un admin ne rend donc gratuits que SES
--     projets, et le rôle service (worker, webhooks Stripe) n'est jamais
--     « admin » : son jeton porte `role: service_role` à la racine, pas dans
--     `app_metadata`. `is_admin()` est `stable`, pas `security definer` : le
--     GUC `request.jwt.claims` est une variable de session, que
--     `reserve_credits` (security definer) ne change pas.
--
-- `refund_credits` n'a pas besoin de changer : elle cherche la ligne
-- 'reserve' du job et renvoie 0 quand il n'y en a pas. Un rendu d'admin qui
-- échoue ne rembourse donc rien, ce qui est exact — rien n'avait été débité.
--
-- `request_render` non plus : son seul garde-fou de solde est l'appel à
-- `reserve_credits`. Sa porte « qualité max réservée au Pro » n'est pas une
-- question de crédits et reste fermée pour tout le monde.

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
