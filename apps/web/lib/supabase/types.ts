/**
 * Types de la base, écrits à la main d'après supabase/migrations/* (le schéma
 * RÉEL, pas le §8 du cahier des charges). À remplacer par
 * `supabase gen types typescript` dès qu'un projet Supabase est branché.
 *
 * Des `type` et non des `interface` : supabase-js exige que chaque ligne soit
 * assignable à Record<string, unknown>, ce qu'une interface n'est pas.
 */

export type PlanTier = 'free' | 'starter' | 'createur' | 'pro';
export type ProjectStatus = 'draft' | 'scripting' | 'storyboard' | 'rendering' | 'ready' | 'failed';
export type RenderStage = 'queued' | 'script' | 'voice' | 'shots' | 'render' | 'done' | 'failed';
export type CreditReason = 'subscription' | 'pack' | 'reserve' | 'refund' | 'adjustment';
export type ModerationVerdict = 'allowed' | 'refused';
export type AffiliateStatus = 'pending' | 'active' | 'suspended' | 'rejected';
export type CommissionStatus = 'pending' | 'approved' | 'paid' | 'cancelled';
export type PayoutStatus = 'draft' | 'sent' | 'failed';
export type ProspectStatus =
  | 'a_qualifier'
  | 'nouveau'
  | 'a_contacter'
  | 'contacte'
  | 'en_attente'
  | 'interesse'
  | 'accepte'
  | 'refuse'
  | 'sans_reponse';
export type ContactChannel = 'tiktok' | 'instagram' | 'email' | 'autre';
export type VoiceGender = 'homme' | 'femme' | 'neutre';
export type VoiceAge = 'jeune' | 'adulte' | 'age';
export type ProspectEventKind = 'created' | 'status' | 'contact' | 'note' | 'enrichment' | 'affiliate';
type Json = string | number | boolean | null | { [k: string]: Json | undefined } | Json[];

type Table<Row, Required extends keyof Row = never> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: [];
};

export type ProfileRow = {
  id: string;
  display_name: string | null;
  locale: string;
  plan: PlanTier;
  stripe_customer_id: string | null;
  birth_date: string | null;
  deleted_at: string | null;
  created_at: string;
};
export type CreditLedgerRow = {
  id: number;
  user_id: string;
  delta: number;
  reason: CreditReason;
  job_id: string | null;
  note: string | null;
  created_at: string;
};
export type SubscriptionRow = {
  id: string;
  user_id: string;
  stripe_subscription_id: string;
  price_id: string;
  status: string;
  current_period_end: string | null;
  updated_at: string;
};
export type CharacterRow = {
  id: string;
  user_id: string;
  name: string;
  skin: string;
  hair: string;
  hair_color: string;
  outfit_color: string;
  glasses: boolean;
  /** Costume : tshirt, hoodie, uniform, suit, dress, apron, sport. */
  outfit: string;
  /** Accessoire : none, cap, beanie, bag, sunglasses. */
  accessory: string;
  lashes: boolean;
  lipstick: boolean;
  /** Description libre, base du prompt image et des paramètres 3D. */
  description: string | null;
  /** « bucket/chemin » de la fiche illustrée courante. Bucket privé. */
  image_path: string | null;
  /** Identifiant ElevenLabs de la voix du personnage. */
  voice: string | null;
  /** Modèle du catalogue dont il est tiré. Null = décrit à la main. */
  catalog_id: string | null;
  created_at: string;
};
/**
 * Une entrée de la bibliothèque FIXE de personnages : image fournie par
 * l'éditeur, réglages 3D saisis une fois dans l'administration.
 */
export type CharacterCatalogRow = {
  id: string;
  slug: string;
  name: string;
  gender: 'fille' | 'garcon' | 'femme' | 'homme' | 'autre';
  age_bracket: 'enfant' | 'ado' | 'adulte' | 'senior';
  /** « bucket/chemin » dans le bucket PUBLIC `catalogue`. */
  image_path: string | null;
  /** {skin, hair, hairColor, outfitColor, glasses} — ce que le moteur dessine. */
  style: Record<string, unknown>;
  voice: string | null;
  active: boolean;
  position: number;
  created_at: string;
  updated_at: string;
};
/**
 * Une entrée de la bibliothèque FIXE de décors : elle HABILLE un décor que
 * le moteur sait déjà dessiner (`engine_set`), elle n'en crée pas.
 */
export type SetCatalogRow = {
  id: string;
  slug: string;
  name: string;
  /** Clé du décor dans packages/shared/src/catalog.ts. */
  engine_set: 'classroom_day' | 'bedroom_night' | 'corridor' | 'street_day';
  category: 'ecole' | 'maison' | 'exterieur' | 'autre';
  blurb: string | null;
  /** « bucket/chemin » dans le bucket PUBLIC `catalogue`. Rendu 9:16 du lieu vide. */
  image_path: string | null;
  active: boolean;
  position: number;
  created_at: string;
  updated_at: string;
};
/** Quelles histoires utilisent quel personnage (écrit au lancement du
 *  storyboard, lu par la fiche du personnage). */
export type ProjectCharacterRow = {
  project_id: string;
  character_id: string;
  created_at: string;
};
/** Une image produite pour un personnage. On empile, on n'écrase jamais :
 *  chaque ligne a coûté un appel facturé (cf. la migration). */
export type CharacterImageRow = {
  id: string;
  character_id: string;
  user_id: string;
  path: string;
  prompt: string;
  instruction: string | null;
  model: string;
  style_version: number;
  created_at: string;
};
export type ProjectRow = {
  id: string;
  user_id: string;
  title: string | null;
  idea: string;
  duration_s: number;
  tone: string;
  voice: string;
  set_default: string | null;
  /** Fiche de décor choisie. La clé moteur qui REND reste set_default. */
  set_catalog_id: string | null;
  caption_style: string;
  status: ProjectStatus;
  catalog_version: number;
  /** Mode qualité max (Opus) — migration 4. */
  quality: boolean;
  /** Régénérations de scène consommées, 5 max (§9) — migration 4. */
  regenerations: number;
  /** Apparence des personnages de cette vidéo, par ref — migration 4. */
  cast_styles: Json;
  /** Date de purge des fichiers (90 jours). Null = ils sont encore là. */
  files_expired_at: string | null;
  /** Date de l'avertissement J-7, posé une seule fois. */
  expiry_warned_at: string | null;
  created_at: string;
};
export type ScriptRow = {
  id: string;
  project_id: string;
  version: number;
  lines: Json;
  hook: string | null;
  description: string | null;
  hashtags: string[] | null;
  model: string;
  voice_model: string | null;
  tokens_in: number | null;
  tokens_out: number | null;
  /** Narration « bucket/chemin » et timings mot à mot — migration 4. */
  audio_path: string | null;
  words: Json | null;
  created_at: string;
};
export type ShotRow = {
  id: string;
  project_id: string;
  idx: number;
  start_ms: number;
  end_ms: number;
  spec: Json;
  preview_url: string | null;
};
export type RenderJobRow = {
  id: string;
  project_id: string;
  stage: RenderStage;
  progress: number;
  attempt: number;
  error: string | null;
  credits_charged: number;
  cost_eur: number | null;
  output_url: string | null;
  srt_url: string | null;
  thumbnail_url: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
};
export type ApiUsageRow = {
  id: number;
  job_id: string | null;
  user_id: string | null;
  provider: string;
  model: string;
  units: number;
  cost_eur: number;
  created_at: string;
};
export type TaskKind = 'storyboard' | 'regenerate_scene' | 'voice' | 'render';
export type TaskStatus = 'queued' | 'running' | 'done' | 'failed';
export type PipelineTaskRow = {
  id: string;
  project_id: string;
  kind: TaskKind;
  payload: Json;
  status: TaskStatus;
  attempts: number;
  max_attempts: number;
  /** Message destiné à l'utilisateur en cas d'échec. */
  error: string | null;
  render_job_id: string | null;
  locked_by: string | null;
  locked_at: string | null;
  created_at: string;
  finished_at: string | null;
};
export type ModerationLogRow = {
  id: number;
  user_id: string | null;
  project_id: string | null;
  surface: 'idea' | 'script' | 'character' | 'background';
  verdict: ModerationVerdict;
  categories: string[] | null;
  excerpt: string | null;
  model: string | null;
  created_at: string;
};

export type AffiliateSettingsRow = {
  id: boolean;
  default_rate: number;
  attribution_window_days: number;
  commission_months: number;
  min_payout_cents: number;
  hold_days: number;
  terms_version: number;
  updated_at: string;
};
export type AffiliateRow = {
  id: string;
  user_id: string;
  code: string;
  status: AffiliateStatus;
  rate: number | null;
  display_name: string | null;
  tiktok_handle: string | null;
  socials: Json;
  contact_email: string | null;
  phone: string | null;
  country: string | null;
  payout_method: string | null;
  payout_handle: string | null;
  terms_version: number | null;
  terms_accepted_at: string | null;
  approved_at: string | null;
  approved_by: string | null;
  rejected_reason: string | null;
  admin_note: string | null;
  created_at: string;
};
export type ReferralClickRow = {
  id: number;
  affiliate_id: string;
  visitor_id: string;
  landing_path: string | null;
  referrer_host: string | null;
  created_at: string;
  day: string;
};
export type ReferralRow = {
  id: string;
  affiliate_id: string;
  user_id: string;
  visitor_id: string | null;
  clicked_at: string | null;
  signed_up_at: string;
  converted_at: string | null;
  created_at: string;
};
export type CommissionRow = {
  id: string;
  affiliate_id: string;
  referral_id: string;
  user_id: string;
  subscription_id: string | null;
  invoice_ref: string | null;
  base_cents: number;
  rate: number;
  amount_cents: number;
  currency: string;
  status: CommissionStatus;
  mature_at: string | null;
  approved_at: string | null;
  paid_at: string | null;
  payout_id: string | null;
  note: string | null;
  created_at: string;
};
export type AffiliatePayoutRow = {
  id: string;
  affiliate_id: string;
  amount_cents: number;
  currency: string;
  method: string | null;
  reference: string | null;
  status: PayoutStatus;
  paid_at: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
};
export type ProspectRow = {
  id: string;
  tiktok_handle: string;
  tiktok_url: string | null;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  followers: number | null;
  videos: number | null;
  likes: number | null;
  email: string | null;
  instagram: string | null;
  links: Json;
  niche: string | null;
  content_summary: string | null;
  fit_score: number | null;
  score_reason: string | null;
  score_model: string | null;
  scored_at: string | null;
  data_source: string | null;
  fetched_at: string | null;
  /** Date d'abonnement, quand le fichier d'export TikTok la donne. */
  followed_at: string | null;
  /** Pseudo canonique, CALCULÉ par la base (colonne générée). L'index unique
   *  porte dessus : c'est lui qui interdit les doublons. */
  handle_normalized: string | null;
  status: ProspectStatus;
  contact_channel: ContactChannel | null;
  first_contact_at: string | null;
  last_contact_at: string | null;
  archived: boolean;
  notes: string | null;
  created_by: string | null;
  affiliate_id: string | null;
  created_at: string;
  updated_at: string;
};
export type ProspectEventRow = {
  id: number;
  prospect_id: string;
  kind: ProspectEventKind;
  from_status: ProspectStatus | null;
  to_status: ProspectStatus | null;
  channel: ContactChannel | null;
  body: string | null;
  created_by: string | null;
  created_at: string;
};

/** Ce que renvoie `affiliate_stats()` : montants en CENTIMES entiers. */
export type AffiliateStats = {
  clicks: number;
  signups: number;
  customers: number;
  pending_cents: number;
  approved_cents: number;
  paid_cents: number;
  total_cents: number;
};

/**
 * Une ligne de `subscriber_costs()` : le coût serveur d'un compte sur la
 * fenêtre. Pas de marge ici — le prix des offres vit dans `lib/pricing.ts`,
 * et la marge se calcule au moment de l'affichage.
 */
export type SubscriberCostRow = {
  user_id: string;
  display_name: string | null;
  plan: PlanTier;
  member_since: string;
  videos: number;
  credits_spent: number;
  cost_writing: number;
  cost_staging: number;
  cost_voice: number;
  cost_render: number;
  cost_total: number;
};

/** Le catalogue des voix (migration 20261208000001). */
export type VoiceRow = {
  id: string;
  elevenlabs_id: string;
  name: string;
  gender: VoiceGender;
  age_bracket: VoiceAge;
  description: string | null;
  language: string;
  active: boolean;
  position: number;
  sample_path: string | null;
  sample_text: string | null;
  sample_model: string | null;
  sample_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<ProfileRow, 'id'>;
      credit_ledger: Table<CreditLedgerRow, 'user_id' | 'delta' | 'reason'>;
      subscriptions: Table<SubscriptionRow, 'user_id' | 'stripe_subscription_id' | 'price_id' | 'status'>;
      characters: Table<CharacterRow, 'user_id' | 'name' | 'skin' | 'hair' | 'hair_color' | 'outfit_color'>;
      character_images: Table<CharacterImageRow, 'character_id' | 'user_id' | 'path' | 'prompt' | 'model'>;
      character_catalog: Table<CharacterCatalogRow, 'slug' | 'name' | 'gender' | 'age_bracket' | 'style'>;
      set_catalog: Table<SetCatalogRow, 'slug' | 'name' | 'engine_set' | 'category'>;
      project_characters: Table<ProjectCharacterRow, 'project_id' | 'character_id'>;
      projects: Table<ProjectRow, 'user_id' | 'idea' | 'duration_s' | 'tone' | 'voice'>;
      scripts: Table<ScriptRow, 'project_id' | 'version' | 'lines' | 'model'>;
      shots: Table<ShotRow, 'project_id' | 'idx' | 'start_ms' | 'end_ms' | 'spec'>;
      render_jobs: Table<RenderJobRow, 'project_id'>;
      api_usage: Table<ApiUsageRow, 'provider' | 'model' | 'units' | 'cost_eur'>;
      moderation_logs: Table<ModerationLogRow, 'surface' | 'verdict'>;
      pipeline_tasks: Table<PipelineTaskRow, 'project_id' | 'kind'>;
      affiliate_settings: Table<AffiliateSettingsRow, 'id'>;
      affiliates: Table<AffiliateRow, 'user_id' | 'code'>;
      referral_clicks: Table<ReferralClickRow, 'affiliate_id' | 'visitor_id'>;
      referrals: Table<ReferralRow, 'affiliate_id' | 'user_id'>;
      commissions: Table<CommissionRow, 'affiliate_id' | 'referral_id' | 'user_id' | 'base_cents' | 'rate' | 'amount_cents'>;
      affiliate_payouts: Table<AffiliatePayoutRow, 'affiliate_id' | 'amount_cents'>;
      prospects: Table<ProspectRow, 'tiktok_handle'>;
      prospect_events: Table<ProspectEventRow, 'prospect_id' | 'kind'>;
      voices: Table<VoiceRow, 'elevenlabs_id' | 'name' | 'gender' | 'age_bracket'>;
    };
    Views: Record<string, never>;
    Functions: {
      credit_balance: { Args: { p_user: string }; Returns: number };
      /** Agrégat seul : aucune ligne de render_jobs ne sort (security definer). */
      render_time_ratios: { Args: Record<string, never>; Returns: { p50: number | null; p90: number | null; n: number }[] };
      credits_for_project: { Args: { p_project: string }; Returns: number };
      request_storyboard: { Args: { p_project: string; p_payload?: Json }; Returns: string };
      request_scene_regeneration: { Args: { p_project: string; p_shot: string; p_instruction?: string | null }; Returns: string };
      request_voice: { Args: { p_project: string }; Returns: string };
      request_render: { Args: { p_project: string }; Returns: { job_id: string; credits: number; task_id: string }[] };
      /** Enregistre un clic sur un lien d'affiliation. Muette par construction. */
      record_referral_click: { Args: { p_code: string; p_visitor: string; p_path?: string | null; p_referrer_host?: string | null }; Returns: null };
      /** Attribue l'utilisateur COURANT (auth.uid()) à un affilié. */
      attribute_referral: { Args: { p_code: string; p_visitor?: string | null; p_clicked_at?: string | null }; Returns: boolean };
      affiliate_stats: { Args: { p_affiliate: string }; Returns: AffiliateStats };
      promote_prospect: { Args: { p_prospect: string; p_user?: string | null }; Returns: string | null };
      approve_matured_commissions: { Args: Record<string, never>; Returns: number };
      generate_affiliate_code: { Args: Record<string, never>; Returns: string };
      /** Seule porte des créations en masse de prospects. Tient l'anti-doublon. */
      upsert_prospects_from_handles: {
        Args: { p_handles: string[]; p_source?: string; p_followed_at?: (string | null)[] | null; p_status?: string };
        Returns: { created: string[]; existing: string[]; invalid: string[] };
      };
      normalize_tiktok_handle: { Args: { p_input: string }; Returns: string | null };
      /** Nombre d'histoires par fiche de décor. Vide pour un non-administrateur. */
      set_catalog_usage: { Args: Record<string, never>; Returns: { set_catalog_id: string; stories: number }[] };
      /** Coût serveur par compte sur une fenêtre glissante. Vide pour un non-administrateur. */
      subscriber_costs: { Args: { days?: number }; Returns: SubscriberCostRow[] };
      /** Ce que les comptes administrateurs ont coûté. Hors marge, mais visible. */
      admin_costs: { Args: { days?: number }; Returns: { cost_total: number; videos: number }[] };
    };
    Enums: {
      plan_tier: PlanTier;
      project_status: ProjectStatus;
      render_stage: RenderStage;
      credit_reason: CreditReason;
      moderation_verdict: ModerationVerdict;
      affiliate_status: AffiliateStatus;
      commission_status: CommissionStatus;
      payout_status: PayoutStatus;
      prospect_status: ProspectStatus;
      contact_channel: ContactChannel;
      task_kind: TaskKind;
      task_status: TaskStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
