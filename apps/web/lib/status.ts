import type { ProjectStatus, RenderStage } from '@/lib/supabase/types';

/**
 * Statut affiché d'une vidéo, dérivé du VRAI schéma : `projects.status` et le
 * `stage` du dernier `render_jobs`. Le job prime dès qu'il existe.
 */
export type DisplayStatus = 'draft' | 'scripting' | 'queued' | 'voice' | 'shots' | 'render' | 'ready' | 'failed';

export function displayStatus(project: ProjectStatus, job?: RenderStage | null): DisplayStatus {
  if (job) {
    switch (job) {
      case 'queued':
      case 'script':
        return 'queued';
      case 'voice':
        return 'voice';
      case 'shots':
        return 'shots';
      case 'render':
        return 'render';
      case 'done':
        return 'ready';
      case 'failed':
        return 'failed';
    }
  }
  if (project === 'scripting') return 'scripting';
  if (project === 'ready') return 'ready';
  if (project === 'failed') return 'failed';
  return 'draft'; // draft, storyboard, rendering sans job
}

export const STATUS_INFO: Record<DisplayStatus, { label: string; tone: 'neutral' | 'warn' | 'teal' | 'gain' | 'accent' }> = {
  draft: { label: 'Brouillon', tone: 'neutral' },
  scripting: { label: 'Écriture', tone: 'teal' },
  queued: { label: 'En file', tone: 'warn' },
  voice: { label: 'Voix', tone: 'teal' },
  shots: { label: 'Scènes', tone: 'teal' },
  render: { label: 'Rendu', tone: 'teal' },
  ready: { label: 'Prête', tone: 'gain' },
  failed: { label: 'Échec', tone: 'accent' },
};

export const IN_PROGRESS: DisplayStatus[] = ['scripting', 'queued', 'voice', 'shots', 'render'];

/** Étapes du rendu, dans l'ordre, pour l'écran « Rendu en cours ». */
export const RENDER_STEPS: { stage: RenderStage; label: string }[] = [
  { stage: 'queued', label: 'File d’attente' },
  { stage: 'voice', label: 'Voix' },
  { stage: 'shots', label: 'Scènes' },
  { stage: 'render', label: 'Assemblage' },
];
