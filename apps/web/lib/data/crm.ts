import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { isFixtureMode } from '@/lib/supabase/env';
import type { ProspectEventRow, ProspectRow, ProspectStatus } from '@/lib/supabase/types';
import { PROSPECT_STATUSES } from '@/lib/crm/statuses';
import { FIXTURE_PROSPECTS, FIXTURE_PROSPECT_EVENTS } from './fixtures';

export type ProspectSort = 'recent' | 'score' | 'followers';

export interface ProspectFilters {
  q?: string;
  status?: ProspectStatus | 'tous';
  niche?: string;
  sort?: ProspectSort;
  archived?: boolean;
}

export type StatusCounts = Record<ProspectStatus, number> & { total: number; archived: number };

const vides = (): StatusCounts =>
  ({ ...Object.fromEntries(PROSPECT_STATUSES.map((s) => [s, 0])), total: 0, archived: 0 }) as StatusCounts;

/**
 * La liste du CRM, ses compteurs et les niches connues, en deux requêtes.
 *
 * Le tri et les filtres sont faits par PostgreSQL, pas par le navigateur :
 * la table est faite pour des centaines de créateurs, et on ne rapatrie que
 * la page affichée. Les compteurs, eux, portent sur TOUTE la base — ils ne
 * doivent pas changer quand on filtre.
 */
export async function listProspects(f: ProspectFilters = {}): Promise<{
  rows: ProspectRow[];
  counts: StatusCounts;
  niches: string[];
}> {
  if (isFixtureMode()) {
    return { rows: filtrerEnMemoire(FIXTURE_PROSPECTS, f), counts: compter(FIXTURE_PROSPECTS), niches: niches(FIXTURE_PROSPECTS) };
  }
  const supabase = await createClient();

  let q = supabase.from('prospects').select('*').eq('archived', f.archived ?? false);
  if (f.status && f.status !== 'tous') q = q.eq('status', f.status);
  if (f.niche) q = q.ilike('niche', f.niche);
  if (f.q?.trim()) {
    const m = `%${f.q.trim().replace(/^@/, '')}%`;
    q = q.or(`tiktok_handle.ilike.${m},display_name.ilike.${m}`);
  }
  q =
    f.sort === 'score'
      ? q.order('fit_score', { ascending: false, nullsFirst: false })
      : f.sort === 'followers'
        ? q.order('followers', { ascending: false, nullsFirst: false })
        : q.order('created_at', { ascending: false });

  const [{ data: rows }, { data: tous }] = await Promise.all([
    q.limit(200),
    supabase.from('prospects').select('status, archived, niche'),
  ]);

  const legers = (tous ?? []) as Pick<ProspectRow, 'status' | 'archived' | 'niche'>[];
  return { rows: rows ?? [], counts: compter(legers), niches: niches(legers) };
}

export async function getProspect(id: string): Promise<{ prospect: ProspectRow; events: ProspectEventRow[] } | null> {
  if (isFixtureMode()) {
    const prospect = FIXTURE_PROSPECTS.find((p) => p.id === id);
    return prospect ? { prospect, events: FIXTURE_PROSPECT_EVENTS.filter((e) => e.prospect_id === id) } : null;
  }
  const supabase = await createClient();
  const { data: prospect } = await supabase.from('prospects').select('*').eq('id', id).maybeSingle();
  if (!prospect) return null;
  const { data: events } = await supabase
    .from('prospect_events')
    .select('*')
    .eq('prospect_id', id)
    .order('created_at', { ascending: false })
    .limit(100);
  return { prospect, events: events ?? [] };
}

/** Le pseudo existe-t-il déjà ? Doublon détecté avant d'appeler TikTok. */
export async function trouverParHandle(handle: string): Promise<ProspectRow | null> {
  if (isFixtureMode()) return FIXTURE_PROSPECTS.find((p) => p.tiktok_handle.toLowerCase() === handle.toLowerCase()) ?? null;
  const supabase = await createClient();
  const { data } = await supabase.from('prospects').select('*').ilike('tiktok_handle', handle).maybeSingle();
  return data ?? null;
}

/* ---------- utilitaires partagés avec le mode aperçu ---------- */

function compter(rows: Pick<ProspectRow, 'status' | 'archived'>[]): StatusCounts {
  const c = vides();
  for (const r of rows) {
    if (r.archived) {
      c.archived += 1;
      continue;
    }
    c.total += 1;
    c[r.status] += 1;
  }
  return c;
}

const niches = (rows: Pick<ProspectRow, 'niche'>[]) =>
  [...new Set(rows.map((r) => r.niche?.trim()).filter((n): n is string => Boolean(n)))].sort((a, b) => a.localeCompare(b, 'fr'));

function filtrerEnMemoire(rows: ProspectRow[], f: ProspectFilters) {
  const q = f.q?.trim().replace(/^@/, '').toLowerCase();
  const out = rows.filter(
    (r) =>
      r.archived === (f.archived ?? false) &&
      (!f.status || f.status === 'tous' || r.status === f.status) &&
      (!f.niche || r.niche?.toLowerCase() === f.niche.toLowerCase()) &&
      (!q || r.tiktok_handle.toLowerCase().includes(q) || (r.display_name ?? '').toLowerCase().includes(q)),
  );
  const n = (v: number | null) => v ?? -1;
  return out.sort((a, b) =>
    f.sort === 'score' ? n(b.fit_score) - n(a.fit_score) : f.sort === 'followers' ? n(b.followers) - n(a.followers) : b.created_at.localeCompare(a.created_at),
  );
}
