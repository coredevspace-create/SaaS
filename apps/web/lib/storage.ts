import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isFixtureMode } from '@/lib/supabase/env';

export const SIGNED_URL_TTL = 3600; // 1 heure (§8)

/**
 * URL signée d'un fichier de Supabase Storage, générée côté serveur.
 * Convention supposée (le schéma ne la fixe pas) : la colonne contient
 * « bucket/chemin ». Une URL http(s), ou un chemin public en aperçu, est
 * renvoyé tel quel. À n'appeler qu'APRÈS avoir vérifié que l'utilisateur
 * peut lire la ligne qui référence le fichier (RLS).
 */
export async function signedUrl(ref: string | null, download = false): Promise<string | null> {
  if (!ref) return null;
  if (/^https?:\/\//.test(ref) || (isFixtureMode() && ref.startsWith('/'))) return ref;
  const admin = createAdminClient();
  if (!admin) return null;
  const [bucket, ...rest] = ref.split('/');
  const { data } = await admin.storage.from(bucket!).createSignedUrl(rest.join('/'), SIGNED_URL_TTL, download ? { download: true } : undefined);
  return data?.signedUrl ?? null;
}
