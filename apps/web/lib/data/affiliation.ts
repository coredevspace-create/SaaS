import 'server-only';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, isFixtureMode, isSupabaseConfigured } from '@/lib/supabase/env';
import type {
  AffiliatePayoutRow,
  AffiliateRow,
  AffiliateSettingsRow,
  AffiliateStats,
  CommissionRow,
  ReferralRow,
} from '@/lib/supabase/types';
import {
  FIXTURE_AFFILIATE,
  FIXTURE_AFFILIATE_SETTINGS,
  FIXTURE_AFFILIATE_STATS,
  FIXTURE_COMMISSIONS,
  FIXTURE_PAYOUTS,
  FIXTURE_REFERRALS,
} from './fixtures';

/** Réglages par défaut si la table n'a pas encore été lue (jamais affichés comme des faits). */
const REGLAGES_PAR_DEFAUT: AffiliateSettingsRow = {
  id: true,
  default_rate: 0.25,
  attribution_window_days: 30,
  commission_months: 12,
  min_payout_cents: 2000,
  hold_days: 30,
  terms_version: 1,
  updated_at: new Date(0).toISOString(),
};

/**
 * Réglages du programme.
 *
 * Lus SANS cookie, par un appel direct à PostgREST : la table est en lecture
 * publique (politique `using (true)`), et passer par le client à cookies
 * rendrait dynamique chacun des écrans qui les lit, alors qu'ils ne changent
 * presque jamais. Mise en cache 5 minutes, et invalidée tout de suite quand l'admin
 * change le taux (revalidatePath dans son action).
 */
export async function getAffiliateSettings(): Promise<AffiliateSettingsRow> {
  if (isFixtureMode()) return FIXTURE_AFFILIATE_SETTINGS;
  if (!isSupabaseConfigured()) return REGLAGES_PAR_DEFAUT;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/affiliate_settings?select=*&limit=1`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}` },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return REGLAGES_PAR_DEFAUT;
    const rows = (await res.json()) as AffiliateSettingsRow[];
    return rows[0] ?? REGLAGES_PAR_DEFAUT;
  } catch {
    return REGLAGES_PAR_DEFAUT;
  }
}

/**
 * En mode aperçu SEULEMENT, un cookie permet de voir les trois états de
 * l'écran (pas encore candidat, en attente, actif) sans base de données.
 * C'est ce qui rend les captures et les tests de parcours possibles ; en
 * production isFixtureMode() est faux et ce cookie n'est jamais lu.
 */
export const COOKIE_APERCU = 'sbloc_apercu_affilie';

async function apercuAffilie(): Promise<AffiliateRow | null> {
  const choix = (await cookies()).get(COOKIE_APERCU)?.value;
  if (choix === 'aucun') return null;
  if (choix === 'pending') return { ...FIXTURE_AFFILIATE, status: 'pending', approved_at: null };
  return FIXTURE_AFFILIATE;
}

/** La fiche affilié de l'utilisateur courant, ou null s'il n'a pas candidaté. */
export async function getAffiliate(): Promise<AffiliateRow | null> {
  if (isFixtureMode()) return apercuAffilie();
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  // La RLS limite déjà à sa propre ligne : pas besoin de filtrer sur user_id.
  const { data } = await supabase.from('affiliates').select('*').maybeSingle();
  return data ?? null;
}

export interface AffiliateDashboard {
  affiliate: AffiliateRow;
  settings: AffiliateSettingsRow;
  stats: AffiliateStats;
  commissions: CommissionRow[];
  referrals: ReferralRow[];
  payouts: AffiliatePayoutRow[];
}

/** Le tableau de bord complet d'un affilié, en un seul aller-retour groupé. */
export async function getAffiliateDashboard(): Promise<AffiliateDashboard | null> {
  const [affiliate, settings] = await Promise.all([getAffiliate(), getAffiliateSettings()]);
  if (!affiliate) return null;

  if (isFixtureMode()) {
    return {
      affiliate,
      settings,
      stats: FIXTURE_AFFILIATE_STATS,
      commissions: FIXTURE_COMMISSIONS,
      referrals: FIXTURE_REFERRALS,
      payouts: FIXTURE_PAYOUTS,
    };
  }

  const supabase = await createClient();
  const [{ data: stats }, { data: commissions }, { data: referrals }, { data: payouts }] = await Promise.all([
    // Un seul appel plutôt que six comptages : voir affiliate_stats() en SQL.
    supabase.rpc('affiliate_stats', { p_affiliate: affiliate.id }),
    supabase.from('commissions').select('*').order('created_at', { ascending: false }).limit(200),
    supabase.from('referrals').select('*').order('signed_up_at', { ascending: false }).limit(200),
    supabase.from('affiliate_payouts').select('*').order('created_at', { ascending: false }).limit(50),
  ]);

  return {
    affiliate,
    settings,
    stats: stats ?? { clicks: 0, signups: 0, customers: 0, pending_cents: 0, approved_cents: 0, paid_cents: 0, total_cents: 0 },
    commissions: commissions ?? [],
    referrals: referrals ?? [],
    payouts: payouts ?? [],
  };
}

/* ------------------------------------------------------------------ */
/*  Vue administrateur                                                 */
/* ------------------------------------------------------------------ */

export interface AffiliateLigne extends AffiliateRow {
  stats: { signups: number; customers: number; due_cents: number; paid_cents: number };
}

/**
 * Tous les affiliés, avec ce qu'on leur doit. Lecture faite au nom de
 * l'admin : la RLS l'autorise par is_admin(), sans clé de service.
 */
export async function listAffiliates(): Promise<AffiliateLigne[]> {
  if (isFixtureMode()) {
    return [
      {
        ...FIXTURE_AFFILIATE,
        stats: {
          signups: FIXTURE_AFFILIATE_STATS.signups,
          customers: FIXTURE_AFFILIATE_STATS.customers,
          due_cents: FIXTURE_AFFILIATE_STATS.approved_cents,
          paid_cents: FIXTURE_AFFILIATE_STATS.paid_cents,
        },
      },
    ];
  }
  const supabase = await createClient();
  const [{ data: rows }, { data: commissions }, { data: referrals }] = await Promise.all([
    supabase.from('affiliates').select('*').order('created_at', { ascending: false }).limit(200),
    supabase.from('commissions').select('affiliate_id, amount_cents, status'),
    supabase.from('referrals').select('affiliate_id, converted_at'),
  ]);

  const par = new Map<string, AffiliateLigne['stats']>();
  const prendre = (id: string) => par.get(id) ?? { signups: 0, customers: 0, due_cents: 0, paid_cents: 0 };
  for (const r of referrals ?? []) {
    const s = prendre(r.affiliate_id);
    s.signups += 1;
    if (r.converted_at) s.customers += 1;
    par.set(r.affiliate_id, s);
  }
  for (const c of commissions ?? []) {
    const s = prendre(c.affiliate_id);
    if (c.status === 'approved') s.due_cents += c.amount_cents;
    if (c.status === 'paid') s.paid_cents += c.amount_cents;
    par.set(c.affiliate_id, s);
  }
  return (rows ?? []).map((a) => ({ ...a, stats: prendre(a.id) }));
}

/* ------------------------------------------------------------------ */
/*  Formatage                                                          */
/* ------------------------------------------------------------------ */

/** Montants stockés en centimes entiers ; affichés en euros, en français. */
export const euros = (cents: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(cents / 100);

/** « 25 % », « 12,5 % ». */
export const pourcent = (taux: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 }).format(taux);

/** Le lien à partager. L'origine vient de la requête : les aperçus marchent aussi. */
export const lienAffilie = (origin: string, code: string) => `${origin.replace(/\/$/, '')}/?ref=${code}`;
