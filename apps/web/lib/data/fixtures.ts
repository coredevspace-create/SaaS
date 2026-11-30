import 'server-only';
import type { ShotSpec } from '@storybloc/shared';
import type {
  ApiUsageRow,
  CharacterRow,
  CreditLedgerRow,
  ModerationLogRow,
  ProjectRow,
  RenderJobRow,
  ScriptRow,
  ShotRow,
  SubscriptionRow,
} from '@/lib/supabase/types';
import type { Viewer } from './viewer';
import timeline from './fixture-timeline.json';
import script from './fixture-script.json';

/**
 * Données du MODE APERÇU (STORYBLOC_FIXTURES=1, Supabase non configuré).
 * Elles servent à voir et tester l'interface sans backend ; un bandeau le
 * signale sur chaque page. Aucune écriture n'aboutit dans ce mode.
 *
 * Le projet « cheval » reprend une vraie sortie du pipeline (voix, timeline)
 * sur le script de test d'apps/worker.
 */
const U = '00000000-0000-4000-8000-000000000001';
const day = (n: number) => new Date(Date.UTC(2026, 10, 30 - n, 15, 20)).toISOString();

export const FIXTURE_VIEWER: Viewer = {
  id: U,
  email: 'lea@exemple.fr',
  displayName: 'Léa Martin',
  plan: 'createur',
  birthDate: '2001-04-12',
  balance: 14,
  isAdmin: true,
  fixture: true,
};

const base = { user_id: U, voice: 'N6vE6dp4ouYqQlMCBL5j', caption_style: 'reference', catalog_version: 1, set_default: 'classroom_day', quality: false, regenerations: 0, cast_styles: {} };

export const FIXTURE_PROJECTS: ProjectRow[] = [
  { ...base, regenerations: 1, cast_styles: timeline.cast, id: 'p-cheval', title: 'Le cheval imaginaire', idea: "Un élève ment en disant qu'il a un cheval, et toute la classe finit par le croire.", duration_s: 30, tone: 'drole', status: 'ready', created_at: day(0) },
  { ...base, id: 'p-cantine', title: 'Le secret de la cantine', idea: 'La dame de la cantine connaît le prénom de chaque élève, sauf le mien.', duration_s: 60, tone: 'emouvant', status: 'rendering', created_at: day(0) },
  { ...base, cast_styles: timeline.cast, id: 'p-photo', title: 'La photo de classe', idea: 'Le jour de la photo de classe, je me suis endormi juste avant le flash.', duration_s: 60, tone: 'drole', status: 'storyboard', created_at: day(1) },
  { ...base, id: 'p-devoir', title: 'Le devoir oublié', idea: "J'ai inventé une excuse incroyable pour un devoir oublié, et la prof l'a vérifiée.", duration_s: 90, tone: 'revelation', status: 'failed', created_at: day(2) },
  { ...base, id: 'p-voisin', title: null, idea: 'Mon voisin de table parle à son stylo pendant les contrôles.', duration_s: 30, tone: 'mystere', status: 'draft', created_at: day(4) },
  { ...base, id: 'p-meteo', title: 'Le jour de neige', idea: 'Le seul jour de neige de l’année, j’étais malade.', duration_s: 60, tone: 'lecon_de_vie', status: 'ready', created_at: day(6) },
];

const job = (id: string, project_id: string, stage: RenderJobRow['stage'], progress: number, extra: Partial<RenderJobRow> = {}): RenderJobRow => ({
  id, project_id, stage, progress, attempt: 1, error: null, credits_charged: 2, cost_eur: null,
  output_url: null, srt_url: null, thumbnail_url: null, started_at: day(0), finished_at: null, created_at: day(0), ...extra,
});

export const FIXTURE_JOBS: RenderJobRow[] = [
  job('j-cheval', 'p-cheval', 'done', 100, { credits_charged: 1, cost_eur: 0.31, output_url: '/examples/cheval-imaginaire.mp4', thumbnail_url: '/examples/large.jpg', finished_at: day(0) }),
  job('j-cantine', 'p-cantine', 'shots', 46),
  job('j-devoir', 'p-devoir', 'failed', 62, { credits_charged: 3, error: 'Le rendu a échoué sur la scène 7.', finished_at: day(2) }),
  job('j-meteo', 'p-meteo', 'done', 100, { thumbnail_url: '/examples/texte-flottant.jpg', output_url: '/examples/cheval-imaginaire.mp4', cost_eur: 0.42, finished_at: day(6) }),
];

export const FIXTURE_THUMBS: Record<string, string> = { 'p-photo': '/examples/gros-plan.jpg', 'p-cantine': '/examples/plan-large.jpg' };

const previews = ['/examples/large.jpg', null, '/examples/gros-plan.jpg', '/examples/plan-large.jpg', '/examples/ecran-reve.jpg', null, null, null, '/examples/texte-flottant.jpg'];

/** Plans du projet « cheval » : la vraie timeline du pipeline. */
export const FIXTURE_SHOTS: ShotRow[] = (timeline.shots as { spec: ShotSpec; startMs: number; endMs: number }[]).map((s, i) => ({
  id: `shot-${i}`,
  project_id: 'p-cheval',
  idx: i,
  start_ms: s.startMs,
  end_ms: s.endMs,
  spec: s.spec as unknown as ShotRow['spec'],
  preview_url: previews[i] ?? null,
}));

export const FIXTURE_CAST = timeline.cast;

export const FIXTURE_SCRIPT: ScriptRow = {
  id: 'script-cheval',
  project_id: 'p-cheval',
  version: 2,
  lines: script.lines,
  hook: script.lines[0]?.text ?? null,
  description: script.description,
  hashtags: script.hashtags,
  model: 'claude-sonnet-5-5',
  voice_model: 'eleven_multilingual_v2',
  tokens_in: null,
  tokens_out: null,
  // Chemin public en aperçu ; « bucket/chemin » dans Storage en vrai.
  audio_path: '/examples/narration-cheval.mp3',
  words: null,
  created_at: day(0),
};

export const FIXTURE_CHARACTERS: CharacterRow[] = [
  { id: '6f1c2a40-0000-4000-8000-000000000001', user_id: U, name: 'Moi', skin: '#e8b89b', hair: 'short', hair_color: '#3a2a22', outfit_color: '#3f7fe8', glasses: false, created_at: day(10) },
  { id: '6f1c2a40-0000-4000-8000-000000000002', user_id: U, name: 'Mathis', skin: '#f0c39b', hair: 'curly', hair_color: '#6b4423', outfit_color: '#e8573f', glasses: false, created_at: day(9) },
  { id: '6f1c2a40-0000-4000-8000-000000000003', user_id: U, name: 'Mme Roux', skin: '#c98f63', hair: 'bob', hair_color: '#2b2b33', outfit_color: '#2fae6d', glasses: true, created_at: day(8) },
];

let n = 0;
const led = (delta: number, reason: CreditLedgerRow['reason'], d: number, note: string, job_id: string | null = null): CreditLedgerRow => ({
  id: ++n, user_id: U, delta, reason, job_id, note, created_at: day(d),
});
export const FIXTURE_LEDGER: CreditLedgerRow[] = [
  led(-1, 'reserve', 0, 'rendu p-cheval', 'j-cheval'),
  led(-2, 'reserve', 0, 'rendu p-cantine', 'j-cantine'),
  led(3, 'refund', 2, 'échec du rendu', 'j-devoir'),
  led(-3, 'reserve', 2, 'rendu p-devoir', 'j-devoir'),
  led(-2, 'reserve', 6, 'rendu p-meteo', 'j-meteo'),
  led(60, 'subscription', 9, 'Créateur, décembre'),
  led(-41, 'reserve', 12, 'rendus de novembre'),
].reverse() as CreditLedgerRow[];

export const FIXTURE_SUBSCRIPTION: SubscriptionRow = {
  id: 'sub-1', user_id: U, stripe_subscription_id: 'sub_exemple', price_id: 'price_createur', status: 'active',
  current_period_end: new Date(Date.UTC(2026, 11, 21)).toISOString(), updated_at: day(9),
};

export const FIXTURE_USAGE: ApiUsageRow[] = [
  { id: 1, job_id: 'j-cheval', user_id: U, provider: 'anthropic', model: 'claude-sonnet-5-5', units: 21400, cost_eur: 0.18, created_at: day(0) },
  { id: 2, job_id: 'j-cheval', user_id: U, provider: 'elevenlabs', model: 'eleven_multilingual_v2', units: 451, cost_eur: 0.07, created_at: day(0) },
  { id: 3, job_id: 'j-cheval', user_id: U, provider: 'aws', model: 'remotion-lambda', units: 885, cost_eur: 0.06, created_at: day(0) },
  { id: 4, job_id: 'j-meteo', user_id: U, provider: 'anthropic', model: 'claude-sonnet-5-5', units: 33800, cost_eur: 0.27, created_at: day(6) },
  { id: 5, job_id: 'j-meteo', user_id: U, provider: 'elevenlabs', model: 'eleven_multilingual_v2', units: 902, cost_eur: 0.15, created_at: day(6) },
];

export const FIXTURE_MODERATION: ModerationLogRow[] = [
  { id: 1, user_id: U, project_id: null, surface: 'idea', verdict: 'refused', categories: ['personne_reelle'], excerpt: 'Une histoire sur [nom d’une célébrité] qui…', model: 'claude-haiku-5-5', created_at: day(3) },
  { id: 2, user_id: U, project_id: 'p-photo', surface: 'script', verdict: 'allowed', categories: [], excerpt: 'Le jour de la photo de classe…', model: 'claude-haiku-5-5', created_at: day(1) },
];
