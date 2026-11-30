import { NextResponse } from 'next/server';
import { requireProject } from '@/lib/api/guard';
import { fail } from '@/lib/api/respond';
import { getProject } from '@/lib/data/projects';
import { createAdminClient } from '@/lib/supabase/admin';
import { isFixtureMode } from '@/lib/supabase/env';

const TTL = 3600; // URL signée valable 1 heure (§8)

/**
 * URLs de téléchargement signées, générées côté serveur.
 * Convention supposée (le schéma ne la fixe pas) : `output_url` et `srt_url`
 * contiennent « bucket/chemin » dans Supabase Storage. Une URL http(s) est
 * renvoyée telle quelle.
 */
async function sign(ref: string | null): Promise<string | null> {
  if (!ref) return null;
  if (/^https?:\/\//.test(ref) || isFixtureMode()) return ref;
  const admin = createAdminClient();
  if (!admin) return null;
  const [bucket, ...rest] = ref.split('/');
  const { data } = await admin.storage.from(bucket!).createSignedUrl(rest.join('/'), TTL, { download: true });
  return data?.signedUrl ?? null;
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const guard = await requireProject(id); // l'appartenance est vérifiée AVANT de signer quoi que ce soit
  if (!guard.ok) return guard.res;
  const d = await getProject(id);
  if (!d?.job || d.job.stage !== 'done') return fail(404, { error: 'not_found', message: 'aucune vidéo prête pour ce projet' });
  const [mp4, srt] = await Promise.all([sign(d.job.output_url), sign(d.job.srt_url)]);
  return NextResponse.json({ mp4, srt, expiresIn: TTL });
}
