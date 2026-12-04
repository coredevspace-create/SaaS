'use server';

import { revalidatePath } from 'next/cache';
import { getViewer } from '@/lib/data/viewer';
import { getAffiliateSettings } from '@/lib/data/affiliation';
import { affiliateSchema } from '@/lib/forms';
import { createClient } from '@/lib/supabase/server';
import { isFixtureMode } from '@/lib/supabase/env';

export type Candidature = { ok: true; fixture?: boolean } | { ok: false; message: string };

/**
 * Candidature au programme d'affiliation.
 *
 * Le code est tiré par la base (generate_affiliate_code), pas par le client :
 * un code choisi côté navigateur serait devinable et contestable. Le statut
 * est 'pending' — la politique RLS laisse l'utilisateur créer SA ligne, mais
 * seul l'admin peut la passer à 'active' (promote_prospect, ou la page des
 * affiliés).
 */
export async function candidater(raw: unknown): Promise<Candidature> {
  const parsed = affiliateSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Formulaire incomplet.' };
  const f = parsed.data;

  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: 'Connexion requise.' };
  if (isFixtureMode()) return { ok: true, fixture: true };

  const supabase = await createClient();
  const settings = await getAffiliateSettings();

  const { data: code, error: erreurCode } = await supabase.rpc('generate_affiliate_code');
  if (erreurCode || !code) return { ok: false, message: 'Impossible de créer ton lien pour l’instant. Réessaie dans un instant.' };

  const socials = Object.fromEntries(
    (f.socials ?? '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 8)
      .map((l, i) => [reseau(l) ?? `lien${i + 1}`, l]),
  );

  const { error } = await supabase.from('affiliates').insert({
    user_id: viewer.id,
    code,
    status: 'pending',
    display_name: f.displayName,
    tiktok_handle: f.tiktok,
    socials,
    contact_email: f.email || viewer.email,
    payout_handle: f.payout || null,
    terms_version: settings.terms_version,
    terms_accepted_at: new Date().toISOString(),
  });

  // 23505 : il a déjà candidaté (unique sur user_id). Ce n'est pas une erreur
  // à montrer, la page affichera simplement son état.
  if (error && error.code !== '23505') return { ok: false, message: 'Envoi impossible. Réessaie dans un instant.' };

  revalidatePath('/app/affiliation');
  return { ok: true };
}

/** Reconnaît le réseau d'un lien pour en faire une clé lisible. */
function reseau(lien: string): string | null {
  const l = lien.toLowerCase();
  for (const n of ['instagram', 'youtube', 'twitch', 'twitter', 'x.com', 'facebook', 'snapchat', 'linkedin']) {
    if (l.includes(n)) return n === 'x.com' ? 'x' : n;
  }
  return null;
}
