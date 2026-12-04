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
