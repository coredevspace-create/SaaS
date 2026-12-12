import 'server-only';
import type { ShotSpec } from '@storybloc/shared';
import type {
  AffiliatePayoutRow,
  AffiliateRow,
  AffiliateSettingsRow,
  AffiliateStats,
  ApiUsageRow,
  CharacterCatalogRow,
  CharacterRow,
  CommissionRow,
  CreditLedgerRow,
  ModerationLogRow,
  ProjectRow,
  ProspectEventRow,
  ProspectRow,
  ReferralRow,
  RenderJobRow,
  ScriptRow,
  SetCatalogRow,
  ShotRow,
  SubscriberCostRow,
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
  balance: 1400,
  isAdmin: true,
  fixture: true,
};

/**
 * Relatif à MAINTENANT, et non à une date fixe comme `day()`.
 *
 * Les états d'expiration se calculent par rapport au jour où l'écran est
 * affiché : avec une date figée, les deux projets ci-dessous changeraient
 * d'état tout seuls au fil des semaines et les captures ne montreraient plus
 * ce qu'elles sont censées montrer.
 */
const ilYa = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

const base = { user_id: U, voice: 'N6vE6dp4ouYqQlMCBL5j', caption_style: 'reference', catalog_version: 1, set_default: 'classroom_day', set_catalog_id: 'dec-salle-de-classe', quality: false, regenerations: 0, cast_styles: {}, files_expired_at: null, expiry_warned_at: null };

export const FIXTURE_PROJECTS: ProjectRow[] = [
  { ...base, regenerations: 1, cast_styles: timeline.cast, id: 'p-cheval', title: 'Le cheval imaginaire', idea: "Un élève ment en disant qu'il a un cheval, et toute la classe finit par le croire.", duration_s: 30, tone: 'drole', status: 'ready', created_at: day(0) },
  { ...base, id: 'p-cantine', title: 'Le secret de la cantine', idea: 'La dame de la cantine connaît le prénom de chaque élève, sauf le mien.', duration_s: 60, tone: 'emouvant', status: 'rendering', created_at: day(0) },
  { ...base, cast_styles: timeline.cast, id: 'p-photo', title: 'La photo de classe', idea: 'Le jour de la photo de classe, je me suis endormi juste avant le flash.', duration_s: 60, tone: 'drole', status: 'storyboard', created_at: day(1) },
  { ...base, id: 'p-devoir', title: 'Le devoir oublié', idea: "J'ai inventé une excuse incroyable pour un devoir oublié, et la prof l'a vérifiée.", duration_s: 90, tone: 'revelation', status: 'failed', created_at: day(2) },
  { ...base, id: 'p-voisin', title: null, idea: 'Mon voisin de table parle à son stylo pendant les contrôles.', duration_s: 30, tone: 'mystere', status: 'draft', created_at: day(4) },
  { ...base, id: 'p-meteo', title: 'Le jour de neige', idea: 'Le seul jour de neige de l’année, j’étais malade.', duration_s: 60, tone: 'lecon_de_vie', status: 'ready', created_at: day(6) },
  /* Les deux états d'expiration, pour qu'on puisse les voir en mode aperçu
     sans attendre quatre-vingt-dix jours. */
  { ...base, id: 'p-echeance', title: 'Le pari du préau', idea: 'J’ai parié que je pouvais traverser le préau les yeux fermés.', duration_s: 30, tone: 'drole', status: 'ready', created_at: ilYa(85), expiry_warned_at: ilYa(0) },
  { ...base, id: 'p-expire', title: 'La rentrée en retard', idea: 'Je suis arrivé un jour en avance à la rentrée, tout seul dans la cour.', duration_s: 60, tone: 'emouvant', status: 'ready', created_at: ilYa(95), expiry_warned_at: ilYa(12), files_expired_at: ilYa(5) },
];

const job = (id: string, project_id: string, stage: RenderJobRow['stage'], progress: number, extra: Partial<RenderJobRow> = {}): RenderJobRow => ({
  id, project_id, stage, progress, attempt: 1, error: null, credits_charged: 200, cost_eur: null,
  output_url: null, srt_url: null, thumbnail_url: null, started_at: day(0), finished_at: null, created_at: day(0), ...extra,
});

export const FIXTURE_JOBS: RenderJobRow[] = [
  job('j-cheval', 'p-cheval', 'done', 100, { credits_charged: 100, cost_eur: 0.31, output_url: '/examples/cheval-imaginaire.mp4', thumbnail_url: '/examples/large.jpg', finished_at: day(0) }),
  job('j-cantine', 'p-cantine', 'shots', 46),
  job('j-devoir', 'p-devoir', 'failed', 62, { credits_charged: 300, error: 'Le rendu a échoué sur la scène 7.', finished_at: day(2) }),
  job('j-meteo', 'p-meteo', 'done', 100, { thumbnail_url: '/examples/texte-flottant.jpg', output_url: '/examples/cheval-imaginaire.mp4', cost_eur: 0.42, finished_at: day(6) }),
  job('j-echeance', 'p-echeance', 'done', 100, { output_url: '/examples/cheval-imaginaire.mp4', thumbnail_url: '/examples/ecran-reve.jpg', cost_eur: 0.29, finished_at: ilYa(85) }),
  /* Rendu terminé, colonnes vidées par le balayage : c'est exactement l'état
     d'un projet purgé. */
  job('j-expire', 'p-expire', 'done', 100, { cost_eur: 0.33, finished_at: ilYa(95) }),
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

/* `image_path` est volontairement null partout : les personnages viennent
   d'une bibliothèque fixe, et la fiche affiche le personnage procédural. Plus
   aucune image n'est produite à la demande — c'est l'état réel d'un compte,
   pas seulement de l'aperçu. */
/* ------------------------------------------------------------------ */
/*  La bibliothèque fixe de personnages                                */
/* ------------------------------------------------------------------ */

/**
 * Les douze entrées de départ, telles qu'elles existent AUJOURD'HUI :
 * préparées, sans image, donc inactives.
 *
 * Ce n'est pas un raccourci d'aperçu, c'est l'état réel du catalogue tant que
 * les illustrations ne sont pas fournies (docs/images-a-fournir.md). L'écran
 * des personnages affiche donc « les personnages arrivent bientôt », et
 * l'administration montre les douze fiches prêtes à recevoir leur image.
 *
 * La même liste est insérée en base par la migration
 * 20261209000004_catalogue_depart.sql. Un test compare les deux : si l'une
 * bouge sans l'autre, l'aperçu ne montre plus la production.
 */
const modele = (
  slug: string,
  name: string,
  gender: CharacterCatalogRow['gender'],
  age_bracket: CharacterCatalogRow['age_bracket'],
  style: Record<string, unknown>,
  position: number,
): CharacterCatalogRow => ({
  id: `cat-${slug}`,
  slug,
  name,
  gender,
  age_bracket,
  image_path: null,
  style,
  voice: null,
  active: false,
  position,
  created_at: day(30),
  updated_at: day(30),
});

export const FIXTURE_CATALOG: CharacterCatalogRow[] = [
  modele('ado-fille-01', 'Léa', 'fille', 'ado', { skin: '#e8b89b', hair: 'ponytail', hairColor: '#3a2a22', outfitColor: '#3f7fe8', glasses: false, outfit: 'hoodie', accessory: 'bag', lashes: false, lipstick: false }, 1),
  modele('ado-garcon-01', 'Noah', 'garcon', 'ado', { skin: '#c98f63', hair: 'short', hairColor: '#1f1a17', outfitColor: '#e8573f', glasses: false, outfit: 'sport', accessory: 'none', lashes: false, lipstick: false }, 2),
  modele('ado-fille-02', 'Inès', 'fille', 'ado', { skin: '#8d5a3b', hair: 'curly', hairColor: '#241a14', outfitColor: '#2fae6d', glasses: true, outfit: 'tshirt', accessory: 'bag', lashes: false, lipstick: false }, 3),
  modele('ado-garcon-02', 'Mathis', 'garcon', 'ado', { skin: '#f0c39b', hair: 'curly', hairColor: '#6b4423', outfitColor: '#f2a63b', glasses: false, outfit: 'hoodie', accessory: 'cap', lashes: false, lipstick: false }, 4),
  modele('enfant-fille-01', 'Jade', 'fille', 'enfant', { skin: '#e8b89b', hair: 'bob', hairColor: '#8a5a2b', outfitColor: '#d95ba0', glasses: false, outfit: 'dress', accessory: 'none', lashes: false, lipstick: false }, 5),
  modele('enfant-garcon-01', 'Sacha', 'garcon', 'enfant', { skin: '#c98f63', hair: 'buzz', hairColor: '#2b2b33', outfitColor: '#4fc3d9', glasses: false, outfit: 'tshirt', accessory: 'none', lashes: false, lipstick: false }, 6),
  modele('prof-femme-01', 'Mme Roux', 'femme', 'adulte', { skin: '#e8b89b', hair: 'bob', hairColor: '#2b2b33', outfitColor: '#2f6f5e', glasses: true, outfit: 'dress', accessory: 'none', lashes: true, lipstick: true }, 7),
  modele('prof-homme-01', 'M. Bernard', 'homme', 'adulte', { skin: '#8d5a3b', hair: 'buzz', hairColor: '#1a1a1a', outfitColor: '#36506e', glasses: true, outfit: 'suit', accessory: 'none', lashes: false, lipstick: false }, 8),
  modele('mere-01', 'Maman', 'femme', 'adulte', { skin: '#f0c39b', hair: 'ponytail', hairColor: '#7a4a28', outfitColor: '#b4523f', glasses: false, outfit: 'apron', accessory: 'none', lashes: true, lipstick: false }, 9),
  modele('pere-01', 'Papa', 'homme', 'adulte', { skin: '#e8b89b', hair: 'short', hairColor: '#4a3326', outfitColor: '#2f3f52', glasses: false, outfit: 'uniform', accessory: 'none', lashes: false, lipstick: false }, 10),
  modele('senior-femme-01', 'Mamie', 'femme', 'senior', { skin: '#f0c39b', hair: 'bob', hairColor: '#c9c4bd', outfitColor: '#8a6ea8', glasses: true, outfit: 'dress', accessory: 'none', lashes: false, lipstick: true }, 11),
  modele('senior-homme-01', 'Papi', 'homme', 'senior', { skin: '#e8b89b', hair: 'short', hairColor: '#b9b4ad', outfitColor: '#6b6256', glasses: true, outfit: 'suit', accessory: 'beanie', lashes: false, lipstick: false }, 12),
];

/* ------------------------------------------------------------------ */
/*  Les décors                                                         */
/* ------------------------------------------------------------------ */

/**
 * Les quatre fiches de décor, dans l'état EXACT où la migration les pose :
 * sans image, et donc inactives.
 *
 * Tentation écartée : montrer « salle-de-classe » publiée et illustrée pour
 * que la grille d'aperçu ait meilleure allure. L'image n'existe pas encore
 * (aucun rendu n'a été déposé), et en mode aperçu il n'y a pas de bucket
 * public d'où la servir : la fiche s'affichait « Publiée » et « Image
 * manquante » en même temps. L'aperçu montre donc ce que l'administrateur
 * verra vraiment en ouvrant l'écran : une liste à remplir.
 */
const decor = (
  slug: string,
  name: string,
  engine_set: SetCatalogRow['engine_set'],
  category: SetCatalogRow['category'],
  blurb: string,
  position: number,
): SetCatalogRow => ({
  id: `dec-${slug}`,
  slug,
  name,
  engine_set,
  category,
  blurb,
  image_path: null,
  active: false,
  position,
  created_at: day(30),
  updated_at: day(30),
});

export const FIXTURE_DECORS: SetCatalogRow[] = [
  decor('salle-de-classe', 'Salle de classe', 'classroom_day', 'ecole', 'Pupitres en rangées, grand tableau, fenêtres à gauche.', 1),
  decor('chambre-nuit', 'Chambre de nuit', 'bedroom_night', 'maison', 'Lumière bleue, lit, bureau avec console.', 2),
  decor('couloir', 'Couloir', 'corridor', 'ecole', 'Couloir du collège, casiers des deux côtés.', 3),
  decor('rue', 'Rue', 'street_day', 'exterieur', 'Rue de ville en journée.', 4),
];


export const FIXTURE_CHARACTERS: CharacterRow[] = [
  { id: '6f1c2a40-0000-4000-8000-000000000001', user_id: U, name: 'Moi', skin: '#e8b89b', hair: 'short', hair_color: '#3a2a22', outfit_color: '#3f7fe8', glasses: false, outfit: 'hoodie', accessory: 'none', lashes: false, lipstick: false, description: 'un ado, mince, en tenue d’école : jean et sweat à capuche', image_path: null, voice: 'N6vE6dp4ouYqQlMCBL5j', catalog_id: 'cat-ado-garcon-01', created_at: day(10) },
  { id: '6f1c2a40-0000-4000-8000-000000000002', user_id: U, name: 'Mathis', skin: '#f0c39b', hair: 'curly', hair_color: '#6b4423', outfit_color: '#e8573f', glasses: false, outfit: 'hoodie', accessory: 'cap', lashes: false, lipstick: false, description: 'un ado aux cheveux bouclés châtains, en sweat rouge', image_path: null, voice: null, catalog_id: 'cat-ado-garcon-02', created_at: day(9) },
  { id: '6f1c2a40-0000-4000-8000-000000000003', user_id: U, name: 'Mme Roux', skin: '#c98f63', hair: 'bob', hair_color: '#2b2b33', outfit_color: '#2fae6d', glasses: true, outfit: 'dress', accessory: 'none', lashes: true, lipstick: true, description: 'une adulte, carré brun, lunettes, veste verte', image_path: null, voice: 'apercu-femme-adulte', catalog_id: 'cat-prof-femme-01', created_at: day(8) },
];

let n = 0;
const led = (delta: number, reason: CreditLedgerRow['reason'], d: number, note: string, job_id: string | null = null): CreditLedgerRow => ({
  id: ++n, user_id: U, delta, reason, job_id, note, created_at: day(d),
});
export const FIXTURE_LEDGER: CreditLedgerRow[] = [
  led(-100, 'reserve', 0, 'rendu p-cheval', 'j-cheval'),
  led(-200, 'reserve', 0, 'rendu p-cantine', 'j-cantine'),
  led(300, 'refund', 2, 'échec du rendu', 'j-devoir'),
  led(-300, 'reserve', 2, 'rendu p-devoir', 'j-devoir'),
  led(-200, 'reserve', 6, 'rendu p-meteo', 'j-meteo'),
  led(6000, 'subscription', 9, 'Créateur, décembre'),
  led(-4100, 'reserve', 12, 'rendus de novembre'),
].reverse() as CreditLedgerRow[];

export const FIXTURE_SUBSCRIPTION: SubscriptionRow = {
  id: 'sub-1', user_id: U, stripe_subscription_id: 'sub_exemple', price_id: 'price_createur', status: 'active',
  current_period_end: new Date(Date.UTC(2026, 11, 21)).toISOString(), updated_at: day(9),
};

/**
 * Consommation d'API d'aperçu. Les quatre métiers sont représentés — OpenAI
 * écrit, Claude met en scène, ElevenLabs dit, Remotion rend —, sans quoi
 * l'écran des coûts montrerait trois colonnes sur quatre.
 */
export const FIXTURE_USAGE: ApiUsageRow[] = [
  { id: 1, job_id: 'j-cheval', user_id: U, provider: 'openai', model: 'gpt-6.2-sol', units: 4200, cost_eur: 0.04, created_at: day(0) },
  { id: 2, job_id: 'j-cheval', user_id: U, provider: 'anthropic', model: 'claude-sonnet-5-5', units: 21400, cost_eur: 0.18, created_at: day(0) },
  { id: 3, job_id: 'j-cheval', user_id: U, provider: 'elevenlabs', model: 'eleven_multilingual_v2', units: 451, cost_eur: 0.07, created_at: day(0) },
  { id: 4, job_id: 'j-cheval', user_id: U, provider: 'render', model: 'remotion-lambda', units: 885, cost_eur: 0.06, created_at: day(0) },
  { id: 5, job_id: 'j-meteo', user_id: U, provider: 'openai', model: 'gpt-6.2-sol', units: 5100, cost_eur: 0.05, created_at: day(6) },
  { id: 6, job_id: 'j-meteo', user_id: U, provider: 'anthropic', model: 'claude-sonnet-5-5', units: 33800, cost_eur: 0.27, created_at: day(6) },
  { id: 7, job_id: 'j-meteo', user_id: U, provider: 'elevenlabs', model: 'eleven_multilingual_v2', units: 902, cost_eur: 0.15, created_at: day(6) },
];

/**
 * Ce que `subscriber_costs(30)` rendrait en aperçu. Les montants ne sont PAS
 * saisis à la main : ils sont additionnés depuis FIXTURE_USAGE ci-dessus, par
 * métier, comme le ferait la fonction SQL. Un écran d'administration qui
 * montre des chiffres sans provenance est exactement ce qu'on veut éviter,
 * même en aperçu.
 */
const parMetier = (provider: string) =>
  Number(FIXTURE_USAGE.filter((u) => u.provider === provider).reduce((s, u) => s + u.cost_eur, 0).toFixed(5));

export const FIXTURE_SUBSCRIBER_COSTS: SubscriberCostRow[] = [
  {
    user_id: U,
    display_name: FIXTURE_VIEWER.displayName,
    plan: 'createur',
    member_since: day(60),
    videos: FIXTURE_JOBS.filter((j) => j.stage === 'done').length,
    credits_spent: FIXTURE_LEDGER.filter((l) => l.reason === 'reserve' || l.reason === 'refund').reduce((s, l) => s - l.delta, 0),
    cost_writing: parMetier('openai'),
    cost_staging: parMetier('anthropic'),
    cost_voice: parMetier('elevenlabs'),
    cost_render: parMetier('render'),
    cost_total: Number(FIXTURE_USAGE.reduce((s, u) => s + u.cost_eur, 0).toFixed(5)),
  },
];

/** L'aperçu n'a pas de compte administrateur distinct : rien à montrer. */
export const FIXTURE_ADMIN_COST = { cout: 0, videos: 0 };

export const FIXTURE_MODERATION: ModerationLogRow[] = [
  { id: 1, user_id: U, project_id: null, surface: 'idea', verdict: 'refused', categories: ['personne_reelle'], excerpt: 'Une histoire sur [nom d’une célébrité] qui…', model: 'claude-haiku-5-5', created_at: day(3) },
  { id: 2, user_id: U, project_id: 'p-photo', surface: 'script', verdict: 'allowed', categories: [], excerpt: 'Le jour de la photo de classe…', model: 'claude-haiku-5-5', created_at: day(1) },
];

/* ------------------------------------------------------------------ */
/*  Affiliation et CRM de prospection                                  */
/* ------------------------------------------------------------------ */

const AFF = 'af000000-0000-4000-8000-000000000001';

export const FIXTURE_AFFILIATE: AffiliateRow = {
  id: AFF,
  user_id: U,
  code: 'lea7k2qd',
  status: 'active',
  rate: null,
  display_name: 'Léa Martin',
  tiktok_handle: 'lea.raconte',
  socials: { instagram: 'lea.raconte', youtube: '@learaconte' },
  contact_email: 'lea@exemple.fr',
  phone: null,
  country: 'FR',
  payout_method: 'PayPal',
  payout_handle: 'lea@exemple.fr',
  terms_version: 1,
  terms_accepted_at: day(40),
  approved_at: day(38),
  approved_by: null,
  rejected_reason: null,
  admin_note: null,
  created_at: day(40),
};

export const FIXTURE_AFFILIATE_SETTINGS: AffiliateSettingsRow = {
  id: true,
  default_rate: 0.25,
  attribution_window_days: 30,
  commission_months: 12,
  min_payout_cents: 2000,
  hold_days: 30,
  terms_version: 1,
  updated_at: day(40),
};

export const FIXTURE_AFFILIATE_STATS: AffiliateStats = {
  clicks: 412,
  signups: 37,
  customers: 11,
  pending_cents: 2622,
  approved_cents: 5247,
  paid_cents: 8745,
  total_cents: 16614,
};

const commission = (i: number, status: CommissionRow['status'], base: number, jours: number): CommissionRow => ({
  id: `com-${i}`,
  affiliate_id: AFF,
  // Quatre filleuls seulement, qui repaient chaque mois : c'est ce que donne
  // un abonnement, et aucune commission ne pointe ainsi vers un filleul absent.
  referral_id: `ref-${((i - 1) % 4) + 1}`,
  user_id: `u-${((i - 1) % 4) + 1}`,
  subscription_id: null,
  invoice_ref: `in_fixture_${i}`,
  base_cents: base,
  rate: 0.25,
  amount_cents: Math.round(base * 0.25),
  currency: 'EUR',
  status,
  mature_at: day(jours - 30),
  approved_at: status === 'pending' ? null : day(jours - 30),
  paid_at: status === 'paid' ? day(jours - 35) : null,
  payout_id: null,
  note: null,
  created_at: day(jours),
});

export const FIXTURE_COMMISSIONS: CommissionRow[] = [
  commission(1, 'pending', 3499, 3),
  commission(2, 'pending', 1799, 9),
  commission(3, 'approved', 5499, 34),
  commission(4, 'approved', 3499, 41),
  commission(5, 'approved', 1799, 48),
  commission(6, 'paid', 3499, 70),
  commission(7, 'paid', 5499, 77),
  commission(8, 'paid', 3499, 84),
  commission(9, 'paid', 5499, 91),
];

export const FIXTURE_PAYOUTS: AffiliatePayoutRow[] = [
  { id: 'pay-1', affiliate_id: AFF, amount_cents: 4374, currency: 'EUR', method: 'PayPal', reference: 'PP-8831', status: 'sent', paid_at: day(60), note: null, created_by: null, created_at: day(60) },
  { id: 'pay-2', affiliate_id: AFF, amount_cents: 4371, currency: 'EUR', method: 'PayPal', reference: 'PP-9142', status: 'sent', paid_at: day(30), note: null, created_by: null, created_at: day(30) },
];

export const FIXTURE_REFERRALS: ReferralRow[] = [
  { id: 'ref-1', affiliate_id: AFF, user_id: 'u-1', visitor_id: null, clicked_at: day(4), signed_up_at: day(3), converted_at: day(3), created_at: day(3) },
  { id: 'ref-2', affiliate_id: AFF, user_id: 'u-2', visitor_id: null, clicked_at: day(10), signed_up_at: day(9), converted_at: day(9), created_at: day(9) },
  { id: 'ref-3', affiliate_id: AFF, user_id: 'u-3', visitor_id: null, clicked_at: day(12), signed_up_at: day(12), converted_at: null, created_at: day(12) },
  { id: 'ref-4', affiliate_id: AFF, user_id: 'u-4', visitor_id: null, clicked_at: day(18), signed_up_at: day(17), converted_at: null, created_at: day(17) },
];

const prospect = (p: Partial<ProspectRow> & Pick<ProspectRow, 'id' | 'tiktok_handle'>): ProspectRow => ({
  tiktok_url: `https://www.tiktok.com/@${p.tiktok_handle}`,
  display_name: null,
  avatar_url: null,
  bio: null,
  followers: null,
  videos: null,
  likes: null,
  email: null,
  instagram: null,
  links: [],
  niche: null,
  content_summary: null,
  fit_score: null,
  score_reason: null,
  score_model: null,
  scored_at: null,
  data_source: 'public-page',
  fetched_at: day(5),
  followed_at: null,
  handle_normalized: p.tiktok_handle.toLowerCase(),
  status: 'nouveau',
  contact_channel: null,
  first_contact_at: null,
  last_contact_at: null,
  archived: false,
  notes: null,
  created_by: U,
  affiliate_id: null,
  created_at: day(5),
  updated_at: day(5),
  ...p,
});

export const FIXTURE_PROSPECTS: ProspectRow[] = [
  prospect({
    id: 'pr-mina',
    tiktok_handle: 'mina.raconte',
    display_name: 'Mina',
    bio: 'Des histoires vraies qui finissent mal 😬 contact : mina.pro@exemple.fr',
    followers: 128400,
    videos: 212,
    likes: 4100000,
    email: 'mina.pro@exemple.fr',
    instagram: 'mina.raconte',
    links: [{ label: 'linktr.ee', url: 'https://linktr.ee/minaraconte' }],
    niche: 'storytime',
    content_summary: 'Des récits à la première personne, montés serré, avec sous-titres plein écran et aucune apparition face caméra.',
    fit_score: 91,
    score_reason: 'Format sans visage, récits scénarisés et rythme de publication soutenu : c’est exactement le contenu que Storybloc produit.',
    score_model: 'claude-sonnet-5-5',
    scored_at: day(5),
    status: 'interesse',
    contact_channel: 'tiktok',
    first_contact_at: day(4),
    last_contact_at: day(2),
    notes: 'Demande à voir une vidéo faite avec l’outil avant de se décider.',
    created_at: day(5),
  }),
  prospect({
    id: 'pr-leo',
    tiktok_handle: 'leo.faits',
    display_name: 'Léo · Faits insolites',
    bio: '3 faits que personne ne connaît, tous les jours.',
    followers: 54200,
    videos: 480,
    likes: 980000,
    niche: 'faits insolites',
    content_summary: 'Trois anecdotes par vidéo, voix off et images d’archive, publication quotidienne.',
    fit_score: 84,
    score_reason: 'Publication quotidienne et format court sans visage. La niche demande des images d’illustration, ce que Storybloc fait en 3D.',
    score_model: 'claude-sonnet-5-5',
    scored_at: day(6),
    status: 'contacte',
    contact_channel: 'instagram',
    instagram: 'leo.faits',
    first_contact_at: day(3),
    created_at: day(6),
  }),
  prospect({
    id: 'pr-sarah',
    tiktok_handle: 'sarahcode',
    display_name: 'Sarah',
    bio: 'Dev freelance. Je montre mon écran, pas ma tête.',
    followers: 31800,
    videos: 96,
    likes: 410000,
    email: 'hello@sarahcode.exemple',
    niche: 'tech',
    content_summary: 'Astuces de développement filmées à l’écran, ton pédagogique.',
    fit_score: 46,
    score_reason: 'Audience de qualité mais niche éloignée : ses vidéos montrent du code réel, que Storybloc ne sait pas mettre en scène.',
    score_model: 'claude-sonnet-5-5',
    scored_at: day(8),
    status: 'a_contacter',
    created_at: day(8),
  }),
  prospect({
    id: 'pr-nino',
    tiktok_handle: 'nino.quiz',
    display_name: 'Nino',
    followers: 212000,
    videos: 340,
    likes: 7800000,
    niche: 'quiz',
    content_summary: 'Quiz de culture générale en 20 secondes, sous-titres animés.',
    fit_score: 88,
    score_reason: 'Format répétitif et industrialisable, exactement le cas d’usage de la génération par lot.',
    score_model: 'claude-sonnet-5-5',
    scored_at: day(9),
    status: 'accepte',
    contact_channel: 'email',
    email: 'nino@exemple.fr',
    first_contact_at: day(9),
    last_contact_at: day(7),
    affiliate_id: AFF,
    created_at: day(9),
  }),
  prospect({
    id: 'pr-cam',
    tiktok_handle: 'camille.vlog',
    display_name: 'Camille',
    followers: 9800,
    videos: 61,
    niche: 'lifestyle',
    content_summary: 'Vlogs du quotidien, face caméra.',
    fit_score: 22,
    score_reason: 'Contenu entièrement face caméra et audience généraliste : peu de recouvrement avec un outil de vidéo animée.',
    score_model: 'claude-sonnet-5-5',
    scored_at: day(11),
    status: 'sans_reponse',
    contact_channel: 'tiktok',
    first_contact_at: day(10),
    created_at: day(11),
  }),
  prospect({
    id: 'pr-tom',
    tiktok_handle: 'tom.histoires',
    display_name: 'Tom',
    followers: 76500,
    videos: 150,
    likes: 2200000,
    status: 'nouveau',
    data_source: 'manuel',
    created_at: day(1),
  }),
  // Deux fiches tout juste importées : pseudo seul, rien de récupéré encore.
  // C'est l'état dans lequel l'import les laisse quand l'enrichissement n'a
  // pas encore tourné — et ce que l'écran « à compléter » doit montrer.
  prospect({
    id: 'pr-anais',
    tiktok_handle: 'anais.explique',
    status: 'a_qualifier',
    data_source: 'import abonnements',
    fetched_at: null,
    followed_at: day(120),
    created_at: day(0),
  }),
  prospect({
    id: 'pr-yanis',
    tiktok_handle: 'yanis.3d',
    status: 'a_qualifier',
    data_source: 'bouton navigateur',
    fetched_at: null,
    created_at: day(0),
  }),
];

export const FIXTURE_PROSPECT_EVENTS: ProspectEventRow[] = [
  { id: 1, prospect_id: 'pr-mina', kind: 'created', from_status: null, to_status: 'nouveau', channel: null, body: 'Fiche créée depuis le lien TikTok.', created_by: U, created_at: day(5) },
  { id: 2, prospect_id: 'pr-mina', kind: 'enrichment', from_status: null, to_status: null, channel: null, body: 'Score 91/100 — niche « storytime » (claude-sonnet-5-5).', created_by: U, created_at: day(5) },
  { id: 3, prospect_id: 'pr-mina', kind: 'contact', from_status: 'a_contacter', to_status: 'contacte', channel: 'tiktok', body: 'Message envoyé en DM TikTok avec le lien d’exemple.', created_by: U, created_at: day(4) },
  { id: 4, prospect_id: 'pr-mina', kind: 'status', from_status: 'contacte', to_status: 'interesse', channel: null, body: null, created_by: U, created_at: day(2) },
  { id: 5, prospect_id: 'pr-mina', kind: 'note', from_status: null, to_status: null, channel: null, body: 'Demande à voir une vidéo faite avec l’outil avant de se décider.', created_by: U, created_at: day(2) },
];
