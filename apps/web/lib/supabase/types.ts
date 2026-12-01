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
  caption_style: string;
  status: ProjectStatus;
  catalog_version: number;
  /** Mode qualité max (Opus) — migration 4. */
  quality: boolean;
  /** Régénérations de scène consommées, 5 max (§9) — migration 4. */
  regenerations: number;
  /** Apparence des personnages de cette vidéo, par ref — migration 4. */
  cast_styles: Json;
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
  surface: 'idea' | 'script';
  verdict: ModerationVerdict;
  categories: string[] | null;
  excerpt: string | null;
  model: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<ProfileRow, 'id'>;
      credit_ledger: Table<CreditLedgerRow, 'user_id' | 'delta' | 'reason'>;
      subscriptions: Table<SubscriptionRow, 'user_id' | 'stripe_subscription_id' | 'price_id' | 'status'>;
      characters: Table<CharacterRow, 'user_id' | 'name' | 'skin' | 'hair' | 'hair_color' | 'outfit_color'>;
      projects: Table<ProjectRow, 'user_id' | 'idea' | 'duration_s' | 'tone' | 'voice'>;
      scripts: Table<ScriptRow, 'project_id' | 'version' | 'lines' | 'model'>;
      shots: Table<ShotRow, 'project_id' | 'idx' | 'start_ms' | 'end_ms' | 'spec'>;
      render_jobs: Table<RenderJobRow, 'project_id'>;
      api_usage: Table<ApiUsageRow, 'provider' | 'model' | 'units' | 'cost_eur'>;
      moderation_logs: Table<ModerationLogRow, 'surface' | 'verdict'>;
      pipeline_tasks: Table<PipelineTaskRow, 'project_id' | 'kind'>;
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
    };
    Enums: {
      plan_tier: PlanTier;
      project_status: ProjectStatus;
      render_stage: RenderStage;
      credit_reason: CreditReason;
      moderation_verdict: ModerationVerdict;
      task_kind: TaskKind;
      task_status: TaskStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
