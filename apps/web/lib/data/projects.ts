import 'server-only';
import { scriptSchema, shotSpecSchema, type ShotSpec } from '@storybloc/shared';
import { createClient } from '@/lib/supabase/server';
import { isFixtureEmpty, isFixtureMode } from '@/lib/supabase/env';
import type { CharacterRow, ProjectRow, RenderJobRow, ScriptRow, ShotRow } from '@/lib/supabase/types';
import { displayStatus, type DisplayStatus } from '@/lib/status';
import * as F from './fixtures';

/** Valeur de `scripts.model` pour une version écrite à la main dans l'éditeur. */
export const USER_EDIT_MODEL = 'user-edit';

export interface ProjectCard {
  id: string;
  title: string;
  durationS: number;
  createdAt: string;
  status: DisplayStatus;
  progress: number;
  thumbnail: string | null;
}

const titleOf = (p: ProjectRow) => p.title?.trim() || p.idea.slice(0, 60) + (p.idea.length > 60 ? '…' : '');

/** Dernier job de chaque projet (le plus récent par created_at). */
function latestJobs(jobs: RenderJobRow[]) {
  const m = new Map<string, RenderJobRow>();
  for (const j of jobs) {
    const cur = m.get(j.project_id);
    if (!cur || j.created_at > cur.created_at) m.set(j.project_id, j);
  }
  return m;
}

function toCard(p: ProjectRow, j: RenderJobRow | undefined, thumb?: string | null): ProjectCard {
  return {
    id: p.id,
    title: titleOf(p),
    durationS: p.duration_s,
    createdAt: p.created_at,
    status: displayStatus(p.status, j?.stage),
    progress: Number(j?.progress ?? 0),
    thumbnail: j?.thumbnail_url ?? thumb ?? null,
  };
}

export async function listProjects(): Promise<ProjectCard[]> {
  if (isFixtureEmpty()) return [];
  if (isFixtureMode()) {
    const jobs = latestJobs(F.FIXTURE_JOBS);
    return F.FIXTURE_PROJECTS.map((p) => toCard(p, jobs.get(p.id), F.FIXTURE_THUMBS[p.id]));
  }
  const supabase = await createClient();
  const { data: projects, error } = await supabase
    .from('projects')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error('projets illisibles : ' + error.message);
  if (!projects.length) return [];
  const { data: jobs } = await supabase
    .from('render_jobs')
    .select('*')
    .in('project_id', projects.map((p) => p.id));
  const latest = latestJobs(jobs ?? []);
  return projects.map((p) => toCard(p, latest.get(p.id)));
}

export interface Scene {
  id: string;
  idx: number;
  startMs: number;
  endMs: number;
  spec: ShotSpec;
  previewUrl: string | null;
}

export interface ProjectDetail {
  project: ProjectRow;
  title: string;
  script: ScriptRow | null;
  /** Lignes du script validées par le schéma partagé, ou null si absentes/illisibles. */
  lines: { text: string; beat: string }[] | null;
  scenes: Scene[];
  job: RenderJobRow | null;
  status: DisplayStatus;
  /** Nombre de régénérations déjà faites (versions de script au-delà de la première). */
  regenerations: number;
}

/** Les plans en base sont validés par Zod à l'insertion ; on revalide à la lecture. */
function toScenes(rows: ShotRow[]): Scene[] {
  return rows
    .sort((a, b) => a.idx - b.idx)
    .flatMap((r) => {
      const spec = shotSpecSchema.safeParse(r.spec);
      return spec.success ? [{ id: r.id, idx: r.idx, startMs: r.start_ms, endMs: r.end_ms, spec: spec.data, previewUrl: r.preview_url }] : [];
    });
}

function linesOf(script: ScriptRow | null) {
  if (!script) return null;
  const parsed = scriptSchema.shape.lines.safeParse(script.lines);
  return parsed.success ? parsed.data : null;
}

export async function getProject(id: string): Promise<ProjectDetail | null> {
  if (isFixtureMode()) {
    const project = F.FIXTURE_PROJECTS.find((p) => p.id === id);
    if (!project) return null;
    const job = latestJobs(F.FIXTURE_JOBS).get(id) ?? null;
    const isCheval = id === 'p-cheval' || project.status === 'storyboard';
    const script = isCheval ? { ...F.FIXTURE_SCRIPT, project_id: id } : null;
    return {
      project,
      title: titleOf(project),
      script,
      lines: linesOf(script),
      scenes: isCheval ? toScenes(F.FIXTURE_SHOTS.map((s) => ({ ...s, project_id: id }))) : [],
      job,
      status: displayStatus(project.status, job?.stage),
      regenerations: isCheval ? 1 : 0,
    };
  }

  const supabase = await createClient();
  const { data: project } = await supabase.from('projects').select('*').eq('id', id).maybeSingle();
  if (!project) return null; // inexistant OU appartenant à un autre (RLS)
  const [{ data: scripts }, { data: versions }, { data: shots }, { data: jobs }] = await Promise.all([
    supabase.from('scripts').select('*').eq('project_id', id).order('version', { ascending: false }).limit(1),
    supabase.from('scripts').select('model').eq('project_id', id),
    supabase.from('shots').select('*').eq('project_id', id),
    supabase.from('render_jobs').select('*').eq('project_id', id).order('created_at', { ascending: false }).limit(1),
  ]);
  const script = scripts?.[0] ?? null;
  const job = jobs?.[0] ?? null;
  return {
    project,
    title: titleOf(project),
    script,
    lines: linesOf(script),
    scenes: toScenes(shots ?? []),
    job,
    status: displayStatus(project.status, job?.stage),
    // Les versions enregistrées depuis l'éditeur (model 'user-edit') ne sont
    // pas des régénérations : seules comptent celles écrites par le pipeline.
    regenerations: Math.max(0, (versions ?? []).filter((v) => v.model !== USER_EDIT_MODEL).length - 1),
  };
}

/** Casting du projet pour l'éditeur (apparences). En aperçu : celui de la vraie timeline. */
export function fixtureCast() {
  return F.FIXTURE_CAST;
}

export async function listCharacters(): Promise<CharacterRow[]> {
  if (isFixtureEmpty()) return [];
  if (isFixtureMode()) return F.FIXTURE_CHARACTERS;
  const supabase = await createClient();
  const { data, error } = await supabase.from('characters').select('*').order('created_at');
  if (error) throw new Error('personnages illisibles : ' + error.message);
  return data;
}
