import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import type { Database } from './types';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './env';

/** Client Supabase côté serveur, au nom de l'utilisateur connecté (RLS appliquée). */
export async function createClient() {
  const store = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Appelé depuis un Server Component : impossible d'écrire un cookie.
          // Sans effet, le proxy rafraîchit la session à chaque requête.
        }
      },
    },
  });
}
