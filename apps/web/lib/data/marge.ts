import 'server-only';
import { BUDGET_IA_EUR_PAR_VIDEO_60, MARGE_ALERTE_POURCENT, coutVideoEur, htDepuisAffiche } from '@storybloc/shared';
import { PLANS, creditsFor, planById } from '@/lib/pricing';
import { createAdminClient } from '@/lib/supabase/admin';
import { isFixtureMode } from '@/lib/supabase/env';
import type { SubscriberCostRow } from '@/lib/supabase/types';
import { FIXTURE_ADMIN_COST, FIXTURE_SUBSCRIBER_COSTS } from './fixtures';

export interface Abonne extends SubscriberCostRow {
  /** Nom de l'offre, ou `null` pour un compte sans abonnement. */
  offre: string | null;
  /** Chiffre d'affaires hors taxes que ce compte rapporte sur la fenêtre. */
  ca: number;
  /**
   * Marge brute en pourcentage, ou `null` quand le compte ne rapporte rien :
   * sans chiffre d'affaires, une marge n'a pas de valeur, et afficher
   * « −∞ % » ferait croire à une perte là où il n'y a qu'une absence de vente.
   */
  marge: number | null;
  /** La marge est-elle sous le seuil d'alerte ? */
  alerte: boolean;
}

export interface Marge {
  abonnes: Abonne[];
  /** Fenêtre d'observation, en jours. */
  jours: number;
  caTotal: number;
  coutTotal: number;
  margeGlobale: number | null;
  /** Ce que les comptes administrateurs ont coûté — hors marge, mais réel. */
  admin: { cout: number; videos: number };
}

/**
 * La marge par abonné.
 *
 * LE PARTAGE DU TRAVAIL. La base rend le COÛT, parce qu'elle seule a les
 * lignes de `api_usage`. Le code rend le CHIFFRE D'AFFAIRES, parce que lui
 * seul a le prix des offres — qui ne doit exister que dans `lib/pricing.ts`.
 * La marge est le quotient des deux, calculé ici et stocké nulle part.
 *
 * AUCUN CHIFFRE D'EXEMPLE EN PRODUCTION. Hors mode aperçu, tout vient de
 * `subscriber_costs()` et `admin_costs()`. Si la clé service manque, la
 * fonction rend `null` et l'écran le dit, plutôt que d'inventer un tableau.
 */
export async function margeAbonnes(jours = 30): Promise<Marge | null> {
  const rows = await lignes(jours);
  if (!rows) return null;
  const abonnes = rows.abonnes.map(enrichir);
  const caTotal = abonnes.reduce((s, a) => s + a.ca, 0);
  const coutTotal = abonnes.reduce((s, a) => s + Number(a.cost_total), 0);
  return {
    abonnes,
    jours,
    caTotal,
    coutTotal,
    margeGlobale: caTotal > 0 ? (1 - coutTotal / caTotal) * 100 : null,
    admin: rows.admin,
  };
}

async function lignes(jours: number): Promise<{ abonnes: SubscriberCostRow[]; admin: { cout: number; videos: number } } | null> {
  if (isFixtureMode()) return { abonnes: FIXTURE_SUBSCRIBER_COSTS, admin: FIXTURE_ADMIN_COST };
  const admin = createAdminClient();
  if (!admin) return null;
  const [{ data: abonnes }, { data: cadmin }] = await Promise.all([
    admin.rpc('subscriber_costs', { days: jours }),
    admin.rpc('admin_costs', { days: jours }),
  ]);
  return {
    abonnes: abonnes ?? [],
    admin: { cout: Number(cadmin?.[0]?.cost_total ?? 0), videos: Number(cadmin?.[0]?.videos ?? 0) },
  };
}

function enrichir(r: SubscriberCostRow): Abonne {
  const plan = planById(r.plan);
  const ca = plan ? htDepuisAffiche(plan.monthly) : 0;
  const cout = Number(r.cost_total);
  const marge = ca > 0 ? (1 - cout / ca) * 100 : null;
  return { ...r, offre: plan?.name ?? null, ca, marge, alerte: marge !== null && marge < MARGE_ALERTE_POURCENT };
}

/**
 * La grille de crédits telle qu'elle se tient aujourd'hui : pour chaque
 * offre, ce qu'un abonné qui consomme TOUT coûte et rapporte. C'est le pire
 * cas, et c'est celui qui décide si un prix tient.
 */
export interface LigneGrille {
  offre: string;
  ca: number;
  videos: number;
  cout: number;
  marge: number;
}

export function grilleCredits(secondes = 60, qualite = false): LigneGrille[] {
  const parVideo = coutVideoEur(secondes, qualite);
  return PLANS.map((p) => {
    const ca = htDepuisAffiche(p.monthly);
    const videos = Math.floor(p.credits / creditsFor(secondes, qualite));
    const cout = videos * parVideo.total;
    return { offre: p.name, ca, videos, cout, marge: (1 - cout / ca) * 100 };
  });
}

/** Le budget IA affiché à côté du tableau, pour qu'on sache ce qu'il pèse. */
export const BUDGET_IA = BUDGET_IA_EUR_PAR_VIDEO_60;
