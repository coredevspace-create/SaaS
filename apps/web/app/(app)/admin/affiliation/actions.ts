'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getViewer } from '@/lib/data/viewer';
import { createClient } from '@/lib/supabase/server';
import { isFixtureMode } from '@/lib/supabase/env';

/** Comme dans le CRM : le rôle est revérifié ici, pas seulement en base. */
async function admin() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) throw new Error('réservé à l’administrateur');
  return viewer;
}

export type Resultat = { ok: true; message?: string } | { ok: false; message: string };

/* ---------- réglages du programme ---------- */

const reglagesSchema = z.object({
  // Saisi en pourcentage (25), stocké en fraction (0.25) : personne ne tape
  // « 0,25 » quand on lui demande un taux de commission.
  rate: z.coerce.number().min(0).max(100),
  window: z.coerce.number().int().min(1).max(365),
  months: z.coerce.number().int().min(1).max(120),
  hold: z.coerce.number().int().min(0).max(180),
  minPayout: z.coerce.number().min(0).max(100000),
});

export async function enregistrerReglages(raw: unknown): Promise<Resultat> {
  await admin();
  const parsed = reglagesSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Réglages invalides.' };
  const r = parsed.data;
  if (isFixtureMode()) return { ok: true, message: 'Mode aperçu : rien n’a été écrit.' };

  const supabase = await createClient();
  const { error } = await supabase
    .from('affiliate_settings')
    .update({
      default_rate: r.rate / 100,
      attribution_window_days: r.window,
      commission_months: r.months,
      hold_days: r.hold,
      min_payout_cents: Math.round(r.minPayout * 100),
      updated_at: new Date().toISOString(),
    })
    .eq('id', true);
  if (error) return { ok: false, message: 'Enregistrement impossible.' };

  // Le taux est annoncé sur la page publique : elle doit changer avec lui.
  revalidatePath('/affiliation');
  revalidatePath('/admin/affiliation');
  revalidatePath('/app/affiliation');
  return { ok: true, message: 'Réglages enregistrés.' };
}

/* ---------- statut d'un affilié ---------- */

const statutSchema = z.object({
  id: z.uuid(),
  status: z.enum(['pending', 'active', 'suspended', 'rejected']),
  reason: z.string().trim().max(300).optional(),
});

export async function changerStatutAffilie(raw: unknown): Promise<Resultat> {
  const viewer = await admin();
  const parsed = statutSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: 'Statut inconnu.' };
  const { id, status, reason } = parsed.data;
  if (isFixtureMode()) return { ok: true, message: 'Mode aperçu : rien n’a été écrit.' };

  const supabase = await createClient();
  const { error } = await supabase
    .from('affiliates')
    .update({
      status,
      rejected_reason: status === 'rejected' ? (reason ?? null) : null,
      approved_at: status === 'active' ? new Date().toISOString() : null,
      approved_by: status === 'active' ? viewer.id : null,
    })
    .eq('id', id);
  if (error) return { ok: false, message: 'Modification impossible.' };
  revalidatePath('/admin/affiliation');
  return { ok: true };
}

/* ---------- commissions ---------- */

/**
 * Valide d'un coup toutes les commissions dont le délai de remboursement est
 * passé. La décision est prise en SQL (approve_matured_commissions), qui
 * revérifie le rôle : le bouton ne fait que la déclencher.
 */
export async function validerCommissionsMures(): Promise<Resultat> {
  await admin();
  if (isFixtureMode()) return { ok: true, message: 'Mode aperçu : rien n’a été écrit.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('approve_matured_commissions');
  if (error) return { ok: false, message: error.message };
  revalidatePath('/admin/affiliation');
  return { ok: true, message: data === 0 ? 'Aucune commission à valider pour l’instant.' : `${data} commission(s) validée(s).` };
}

const versementSchema = z.object({
  affiliateId: z.uuid(),
  method: z.string().trim().max(60).optional(),
  reference: z.string().trim().max(120).optional(),
});

/**
 * Enregistre un versement : toutes les commissions VALIDÉES de cet affilié
 * passent à « payée » et pointent vers le versement.
 *
 * Le montant n'est pas saisi à la main — il est la somme de ce qui est dû.
 * Un montant tapé serait un montant faux un jour sur dix.
 */
export async function enregistrerVersement(raw: unknown): Promise<Resultat> {
  const viewer = await admin();
  const parsed = versementSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: 'Versement invalide.' };
  const { affiliateId, method, reference } = parsed.data;
  if (isFixtureMode()) return { ok: true, message: 'Mode aperçu : rien n’a été écrit.' };

  const supabase = await createClient();
  const { data: dues } = await supabase.from('commissions').select('id, amount_cents').eq('affiliate_id', affiliateId).eq('status', 'approved');
  if (!dues?.length) return { ok: false, message: 'Rien à verser : aucune commission validée.' };

  const total = dues.reduce((n, c) => n + c.amount_cents, 0);
  const paye = new Date().toISOString();

  const { data: versement, error } = await supabase
    .from('affiliate_payouts')
    .insert({ affiliate_id: affiliateId, amount_cents: total, method: method || null, reference: reference || null, status: 'sent', paid_at: paye, created_by: viewer.id })
    .select('id')
    .single();
  if (error || !versement) return { ok: false, message: 'Enregistrement impossible.' };

  // Les lignes sont rattachées APRÈS la création du versement : si cette
  // seconde écriture échoue, il reste un versement visible et des
  // commissions encore dues — un écart qui se voit, plutôt qu'un paiement
  // silencieusement perdu.
  const { error: erreurLignes } = await supabase
    .from('commissions')
    .update({ status: 'paid', paid_at: paye, payout_id: versement.id })
    .in('id', dues.map((c) => c.id));
  if (erreurLignes) return { ok: false, message: 'Versement créé, mais les commissions n’ont pas pu être marquées payées. Vérifie avant de recommencer.' };

  revalidatePath('/admin/affiliation');
  revalidatePath('/app/affiliation');
  return { ok: true, message: `Versement de ${(total / 100).toFixed(2)} € enregistré.` };
}
