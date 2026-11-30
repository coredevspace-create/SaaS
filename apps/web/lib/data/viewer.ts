import 'server-only';
import { cache } from 'react';
import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isFixtureMode, isSupabaseConfigured } from '@/lib/supabase/env';
import type { PlanTier } from '@/lib/supabase/types';
import { FIXTURE_VIEWER } from './fixtures';

export interface Viewer {
  id: string;
  email: string | null;
  displayName: string;
  plan: PlanTier;
  birthDate: string | null;
  balance: number;
  /** Rôle lu dans `app_metadata` du JWT vérifié : l'utilisateur ne peut pas le modifier. */
  isAdmin: boolean;
  fixture: boolean;
}

/**
 * L'utilisateur courant, ou null. Mis en cache pour la durée d'une requête :
 * le layout et la page qui l'appellent tous les deux ne font qu'un aller-retour.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  // Toujours à la requête : sans cet appel, une page dont l'accès dépend de
  // l'utilisateur pourrait être pré-rendue au build avec « pas d'utilisateur »
  // (c'est arrivé à /admin quand Supabase n'était pas configuré au build).
  await connection();
  if (isFixtureMode()) return FIXTURE_VIEWER;
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const [{ data: profile }, { data: balance }] = await Promise.all([
    supabase.from('profiles').select('display_name, plan, birth_date').eq('id', claims.sub).maybeSingle(),
    supabase.rpc('credit_balance', { p_user: claims.sub }),
  ]);

  const appMeta = (claims.app_metadata ?? {}) as { role?: string };
  return {
    id: claims.sub,
    email: (claims.email as string | undefined) ?? null,
    displayName: profile?.display_name ?? 'toi',
    plan: profile?.plan ?? 'free',
    birthDate: profile?.birth_date ?? null,
    balance: balance ?? 0,
    isAdmin: appMeta.role === 'admin',
    fixture: false,
  };
});

/** Prénom pour « Salut {prénom} » : le premier mot du nom affiché. */
export const firstName = (v: Viewer) => v.displayName.split(/\s+/)[0] || 'toi';
