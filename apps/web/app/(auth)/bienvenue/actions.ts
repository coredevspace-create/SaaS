'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isFixtureMode } from '@/lib/supabase/env';
import { MIN_AGE, ageOn } from '@/lib/age';
import { onboardingSchema } from '@/lib/forms';
import { safeNext } from '@/lib/safe-next';
import { attribuerParrainage } from '@/lib/affiliation/attribution';

export type OnboardingState = { status: 'idle' | 'error' | 'under15'; message?: string };

/**
 * Enregistre la date de naissance. Sous 15 ans : rien n'est écrit et la
 * session est fermée — on ne conserve pas les données d'un mineur de moins de
 * 15 ans sans accord parental.
 */
export async function saveOnboarding(input: unknown, nextRaw: string): Promise<OnboardingState> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return { status: 'error', message: parsed.error.issues[0]?.message };
  const { displayName, birthDate } = parsed.data;
  const next = safeNext(nextRaw);

  if (ageOn(birthDate) < MIN_AGE) {
    if (!isFixtureMode()) await (await createClient()).auth.signOut();
    return { status: 'under15' };
  }
  if (isFixtureMode()) redirect(next);

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) redirect('/connexion');

  // La RLS (profiles_update_own) limite déjà l'écriture à sa propre ligne.
  const { error } = await supabase.from('profiles').update({ display_name: displayName, birth_date: birthDate }).eq('id', uid);
  if (error) return { status: 'error' };

  // Deuxième point de rattrapage du parrainage, après la route de callback :
  // une inscription par mot de passe sans confirmation d'email n'y passe pas,
  // mais tout nouveau compte passe par ici. L'appel est idempotent.
  await attribuerParrainage(supabase);
  redirect(next);
}
