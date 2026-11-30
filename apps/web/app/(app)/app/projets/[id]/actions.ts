'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { BEATS, shotSpecSchema, type Beat } from '@storybloc/shared';
import { USER_EDIT_MODEL } from '@/lib/data/projects';
import { createClient } from '@/lib/supabase/server';
import { isFixtureMode } from '@/lib/supabase/env';

const saveInput = z.object({
  projectId: z.string().min(1),
  scenes: z.array(z.object({ id: z.string().min(1), spec: shotSpecSchema })).min(1).max(200),
});

export type SaveResult = { ok: true; fixture?: boolean } | { ok: false; message: string };

/**
 * Enregistre le storyboard édité. Tout passe par la RLS (shots_own,
 * scripts_own) : l'utilisateur ne peut écrire que dans ses projets.
 *
 * - chaque plan est revalidé par `shotSpecSchema` (catalogue fermé) ;
 * - l'ordre est réécrit en deux temps, l'index (project_id, idx) étant unique ;
 * - une nouvelle version de `scripts` reprend les répliques dans l'ordre,
 *   avec `model = 'user-edit'` pour ne pas compter comme une régénération.
 *
 * Les timings (start_ms, end_ms) ne sont PAS recalculés : ils dépendent de la
 * voix, qu'il faut régénérer après une modification du texte.
 */
export async function saveStoryboard(input: unknown): Promise<SaveResult> {
  const parsed = saveInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'storyboard invalide' };
  const { projectId, scenes } = parsed.data;
  if (isFixtureMode()) return { ok: true, fixture: true };

  const supabase = await createClient();
  const { data: project } = await supabase.from('projects').select('id').eq('id', projectId).maybeSingle();
  if (!project) return { ok: false, message: 'projet introuvable' };

  // 1. Index temporaires hors de la plage, puis index définitifs.
  for (const [phase, offset] of [['temp', 100000], ['final', 0]] as const) {
    for (const [i, s] of scenes.entries()) {
      const patch = phase === 'temp' ? { idx: offset + i } : { idx: i, spec: s.spec as never };
      const { error } = await supabase.from('shots').update(patch).eq('id', s.id).eq('project_id', projectId);
      if (error) return { ok: false, message: `plan ${i + 1} : ${error.message}` };
    }
  }

  // 2. Nouvelle version du script.
  const { data: last } = await supabase
    .from('scripts')
    .select('version, lines, hook, description, hashtags, voice_model')
    .eq('project_id', projectId)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();
  const oldBeats = new Map<string, Beat>(
    (Array.isArray(last?.lines) ? (last.lines as { text: string; beat: Beat }[]) : []).map((l) => [l.text, l.beat]),
  );
  const lines: { text: string; beat: Beat }[] = [];
  for (const s of scenes) {
    if (lines.at(-1)?.text !== s.spec.line) {
      lines.push({ text: s.spec.line, beat: oldBeats.get(s.spec.line) ?? lines.at(-1)?.beat ?? BEATS[0] });
    }
  }
  const { error } = await supabase.from('scripts').insert({
    project_id: projectId,
    version: (last?.version ?? 0) + 1,
    lines,
    hook: lines[0]?.text ?? null,
    description: last?.description ?? null,
    hashtags: last?.hashtags ?? null,
    model: USER_EDIT_MODEL,
    voice_model: last?.voice_model ?? null,
  });
  if (error) return { ok: false, message: error.message };

  revalidatePath(`/app/projets/${projectId}`);
  return { ok: true };
}
