/** URLs de téléchargement signées (MP4, SRT), valables une heure, générées côté serveur. */
import { NextResponse } from 'next/server';
import { requireProject } from '@/lib/api/guard';
import { fail } from '@/lib/api/respond';
import { getProject } from '@/lib/data/projects';
import { SIGNED_URL_TTL, signedUrl } from '@/lib/storage';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const guard = await requireProject(id); // l'appartenance est vérifiée AVANT de signer quoi que ce soit
  if (!guard.ok) return guard.res;
  const d = await getProject(id);
  if (!d?.job || d.job.stage !== 'done') return fail(404, { error: 'not_found', message: 'aucune vidéo prête pour ce projet' });
  const [mp4, srt] = await Promise.all([signedUrl(d.job.output_url, true), signedUrl(d.job.srt_url, true)]);
  return NextResponse.json({ mp4, srt, expiresIn: SIGNED_URL_TTL });
}
