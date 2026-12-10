import { MODERATION_SYSTEM, moderationSchema, type Moderation, type Script } from '@storybloc/shared';
import { structuredCall, type Send } from './claude.ts';
import type { CallUsage } from './ia.ts';
import { config } from './config.ts';

/* Les règles elles-mêmes sont dans @storybloc/shared : l'application web
   applique le MÊME filtre aux descriptions de personnages et de décors. */
export { MODERATION_SYSTEM, moderationSchema, type Moderation };

export interface Verdict {
  result: Moderation;
  usage: CallUsage[];
  model: string;
}

/**
 * La modération est faite par CLAUDE, des deux côtés du texte :
 *
 *   `moderate`       l'entrée  — l'idée, ou le script que l'utilisateur colle,
 *                   AVANT le moindre appel payant (§10) ;
 *   `moderateScript` la sortie — le script écrit par OpenAI, AVANT qu'il ne
 *                   soit enregistré.
 *
 * Le second n'est pas un doublon du premier. Une idée anodine peut produire
 * un texte qui ne l'est pas, et c'est le texte qui sera lu, mis en voix et
 * publié. Le filtrer après l'écriture coûte un appel au plus petit modèle, et
 * évite d'enregistrer puis de mettre en voix une histoire qu'il aurait fallu
 * refuser. Le relire avec un fournisseur différent de celui qui l'a écrit
 * n'est pas un hasard non plus : un modèle est mauvais juge de sa propre
 * sortie.
 */
async function juger(label: string, texte: string, send: Send): Promise<Verdict> {
  const r = await structuredCall({
    send,
    label,
    model: config.moderationModel,
    effort: config.moderationEffort,
    system: MODERATION_SYSTEM,
    user: `Texte de l'utilisateur :\n"""\n${texte.slice(0, 5000)}\n"""`,
    wire: moderationSchema,
    check: (m) => ({ value: m, problems: m.verdict === 'refused' && !m.reason.trim() ? ['reason est obligatoire pour un refus'] : [] }),
    maxRetries: 1,
    maxTokens: 2000,
  });
  return { result: r.value, usage: r.usage, model: config.moderationModel };
}

/** Filtre d'entrée du §10, AVANT tout appel coûteux. Refus définitif. */
export const moderate = (text: string, send: Send): Promise<Verdict> => juger('moderation', text, send);

/**
 * Relecture du script écrit par OpenAI, avant enregistrement.
 *
 * On soumet le texte réellement produit — les répliques, le titre et la
 * description — et pas l'idée de départ, qui a déjà été jugée.
 */
export function moderateScript(script: Script, send: Send): Promise<Verdict> {
  const texte = [script.title, ...script.lines.map((l) => l.text), script.description].join('\n');
  return juger('moderation_script', texte, send);
}
