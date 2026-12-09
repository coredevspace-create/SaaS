import { MODERATION_SYSTEM, moderationSchema, type Moderation } from '@storybloc/shared';
import { structuredCall, type CallUsage, type Send } from './claude.ts';
import { config } from './config.ts';

/* Les règles elles-mêmes sont dans @storybloc/shared : l'application web
   applique le MÊME filtre aux descriptions de personnages et de décors. */
export { MODERATION_SYSTEM, moderationSchema, type Moderation };

/**
 * Filtre d'entrée du §10, AVANT tout appel coûteux : l'idée (ou le script
 * fourni) est lue par un petit modèle. Un refus est définitif et journalisé
 * dans `moderation_logs`.
 */
export async function moderate(text: string, send: Send): Promise<{ result: Moderation; usage: CallUsage[]; model: string }> {
  const r = await structuredCall({
    send,
    label: 'moderation',
    model: config.moderationModel,
    effort: config.moderationEffort,
    system: MODERATION_SYSTEM,
    user: `Texte de l'utilisateur :\n"""\n${text.slice(0, 5000)}\n"""`,
    wire: moderationSchema,
    check: (m) => ({ value: m, problems: m.verdict === 'refused' && !m.reason.trim() ? ['reason est obligatoire pour un refus'] : [] }),
    maxRetries: 1,
    maxTokens: 2000,
  });
  return { result: r.value, usage: r.usage, model: config.moderationModel };
}
