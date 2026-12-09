import 'server-only';
import { cookies } from 'next/headers';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/types';
import { COOKIE_CLIC, COOKIE_REF, COOKIE_VISITEUR, normaliserCode } from './cookies';

/**
 * Rattache l'utilisateur QUI VIENT DE S'INSCRIRE à l'affilié dont il a suivi
 * le lien. Appelée depuis la route de callback et depuis l'onboarding : tout
 * nouveau compte passe par l'un ou l'autre.
 *
 * Toute la logique est dans attribute_referral() côté SQL — auto-parrainage,
 * fenêtre d'attribution, affilié inactif, double attribution. Ici on ne fait
 * que transmettre les cookies.
 *
 * Elle n'échoue jamais bruyamment : une attribution ratée ne doit pas
 * empêcher quelqu'un de créer son compte.
 */
export async function attribuerParrainage(supabase: SupabaseClient<Database>): Promise<boolean> {
  try {
    const jar = await cookies();
    const code = normaliserCode(jar.get(COOKIE_REF)?.value);
    if (!code) return false;
    const { data } = await supabase.rpc('attribute_referral', {
      p_code: code,
      p_visitor: jar.get(COOKIE_VISITEUR)?.value ?? null,
      p_clicked_at: jar.get(COOKIE_CLIC)?.value ?? null,
    });
    return data === true;
  } catch {
    return false;
  }
}
