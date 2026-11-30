import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';
import { SUPABASE_URL } from './env';

/**
 * Client au rôle service : contourne la RLS. À n'utiliser QUE côté serveur,
 * pour ce qui relève de l'admin ou des URLs signées. `server-only` fait
 * échouer le build si ce module est importé dans un composant client.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!SUPABASE_URL || !key) return null;
  return createClient<Database>(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
