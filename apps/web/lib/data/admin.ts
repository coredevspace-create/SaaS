import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { isFixtureMode } from '@/lib/supabase/env';
import type { ModerationLogRow, RenderJobRow } from '@/lib/supabase/types';
import { FIXTURE_JOBS, FIXTURE_MODERATION, FIXTURE_PROJECTS, FIXTURE_USAGE } from './fixtures';

export interface FailedJob extends Pick<RenderJobRow, 'id' | 'project_id' | 'stage' | 'error' | 'attempt' | 'created_at'> {
  title: string;
}
/**
 * Le coût d'une vidéo, réparti par MÉTIER et non par fournisseur.
 *
 * Avant le 10/12/2026, OpenAI était compté dans la colonne « voix » : depuis
 * qu'il écrit les scripts, cette colonne additionnait des jetons d'écriture et
 * des caractères de synthèse. Quatre colonnes, quatre métiers : écriture,
 * mise en scène, voix, rendu.
 */
export interface JobCost {
  jobId: string;
  title: string;
  writing: number;
  staging: number;
  voice: number;
  render: number;
  total: number;
  date: string;
}

/**
 * Données de l'admin : TOUS les utilisateurs, donc rôle service obligatoire.
 * À n'appeler qu'après avoir vérifié le rôle admin côté serveur.
 */
export async function adminData(): Promise<{ failed: FailedJob[]; costs: JobCost[]; moderation: ModerationLogRow[] } | null> {
  if (isFixtureMode()) {
    const titles = new Map(FIXTURE_PROJECTS.map((p) => [p.id, p.title ?? p.idea]));
    const jobTitle = new Map(FIXTURE_JOBS.map((j) => [j.id, titles.get(j.project_id) ?? j.project_id]));
    return {
      failed: FIXTURE_JOBS.filter((j) => j.stage === 'failed').map((j) => ({ ...j, title: titles.get(j.project_id) ?? '' })),
      costs: aggregate(FIXTURE_USAGE, jobTitle),
      moderation: FIXTURE_MODERATION,
    };
  }
  const admin = createAdminClient();
  if (!admin) return null;
  const [{ data: failed }, { data: usage }, { data: moderation }] = await Promise.all([
    admin.from('render_jobs').select('id, project_id, stage, error, attempt, created_at').eq('stage', 'failed').order('created_at', { ascending: false }).limit(50),
    admin.from('api_usage').select('*').order('created_at', { ascending: false }).limit(1000),
    admin.from('moderation_logs').select('*').order('created_at', { ascending: false }).limit(50),
  ]);
  const projectIds = [...new Set((failed ?? []).map((j) => j.project_id))];
  const jobIds = [...new Set((usage ?? []).map((u) => u.job_id).filter(Boolean) as string[])];
  const [{ data: projects }, { data: jobs }] = await Promise.all([
    admin.from('projects').select('id, title, idea').in('id', projectIds.length ? projectIds : ['00000000-0000-0000-0000-000000000000']),
    admin.from('render_jobs').select('id, project_id').in('id', jobIds.length ? jobIds : ['00000000-0000-0000-0000-000000000000']),
  ]);
  const titles = new Map((projects ?? []).map((p) => [p.id, p.title ?? p.idea]));
  const jobTitle = new Map((jobs ?? []).map((j) => [j.id, titles.get(j.project_id) ?? j.project_id]));
  return {
    failed: (failed ?? []).map((j) => ({ ...j, title: titles.get(j.project_id) ?? j.project_id })),
    costs: aggregate(usage ?? [], jobTitle),
    moderation: moderation ?? [],
  };
}

function aggregate(rows: { job_id: string | null; provider: string; cost_eur: number; created_at: string }[], titles: Map<string, string>): JobCost[] {
  const m = new Map<string, JobCost>();
  for (const r of rows) {
    if (!r.job_id) continue;
    const c = m.get(r.job_id) ?? { jobId: r.job_id, title: titles.get(r.job_id) ?? r.job_id.slice(0, 8), writing: 0, staging: 0, voice: 0, render: 0, total: 0, date: r.created_at };
    const v = Number(r.cost_eur);
    if (r.provider === 'openai') c.writing += v;
    else if (r.provider === 'anthropic') c.staging += v;
    else if (r.provider === 'elevenlabs') c.voice += v;
    else c.render += v;
    c.total += v;
    m.set(r.job_id, c);
  }
  return [...m.values()].sort((a, b) => b.date.localeCompare(a.date));
}
