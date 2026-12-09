import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { isFixtureMode, isSupabaseConfigured } from '@/lib/supabase/env';
import { FIXTURE_PROJECTS } from '@/lib/data/fixtures';
import { fail } from './respond';

/**
 * Vérifie que l'appelant est connecté et peut LIRE le projet. La RLS fait le
 * vrai travail : un projet d'un autre utilisateur est simplement introuvable.
 */
export async function requireProject(id: string) {
  if (isFixtureMode()) {
    return FIXTURE_PROJECTS.some((p) => p.id === id) ? { ok: true as const, uid: 'fixture' } : { ok: false as const, res: fail(404, { error: 'not_found', message: 'projet introuvable' }) };
  }
  if (!isSupabaseConfigured()) return { ok: false as const, res: fail(503, { error: 'not_configured', message: 'Supabase non configuré' }) };
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return { ok: false as const, res: fail(401, { error: 'unauthorized', message: 'connexion requise' }) };
  const { data: project } = await supabase.from('projects').select('id').eq('id', id).maybeSingle();
  if (!project) return { ok: false as const, res: fail(404, { error: 'not_found', message: 'projet introuvable' }) };
  return { ok: true as const, uid: data.claims.sub };
}
