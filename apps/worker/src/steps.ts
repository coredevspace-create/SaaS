import {
  assembleStaging,
  checkScript,
  scriptSchema,
  stagingWireSchema,
  type CharacterStyle,
  type ProjectInput,
  type Script,
  type ShotSpec,
} from '@storybloc/shared';
import { structuredCall, type Send } from './claude.ts';
import type { CallUsage } from './ia.ts';
import { structuredCall as openaiCall, type AskOpenAI } from './openai.ts';
import { config } from './config.ts';
import { SCRIPT_SYSTEM, STAGING_SYSTEM, USER_SCRIPT_SYSTEM, scriptUserMessage, stagingUserMessage, userScriptMessage } from './prompts.ts';

/**
 * LE PARTAGE DES RÔLES, ÉTAPE PAR ÉTAPE.
 *
 *   écriture (script)     → OpenAI   `ask`
 *   mise en scène (vidéo) → Claude   `send`
 *   modération            → Claude   (moderation.ts)
 *
 * Les deux clients sont passés séparément, et pas derrière une abstraction
 * commune : ce qui compte est justement de voir, à la lecture, quel
 * fournisseur fait quoi.
 */
export interface StepOptions {
  /** Claude : mise en scène. */
  send: Send;
  /** OpenAI : écriture. */
  ask: AskOpenAI;
  /** Option « qualité max » de l'offre Pro (§6) : le modèle phare des deux. */
  quality?: boolean;
}

/** Étape 1 : idée → script. Écrit par OpenAI. */
export async function writeScript(input: ProjectInput, o: StepOptions): Promise<{ script: Script; attempts: number; usage: CallUsage[] }> {
  const r = await openaiCall({
    ask: o.ask,
    label: 'script',
    model: o.quality ? config.openaiQualityModel : config.openaiScriptModel,
    system: SCRIPT_SYSTEM,
    user: scriptUserMessage(input),
    wire: scriptSchema,
    check: (script) => ({ value: script, problems: checkScript(script, input) }),
    maxRetries: config.maxRetries,
  });
  return { script: r.value, attempts: r.attempts, usage: r.usage };
}

/**
 * Étape 1 bis : script fourni par l'utilisateur (« j'ai déjà mon script »).
 * Le modèle le découpe et l'étiquette SANS le réécrire ; seules les règles de
 * forme s'appliquent (pas la fourchette de mots : c'est son texte).
 */
export async function structureUserScript(
  text: string,
  input: ProjectInput,
  o: StepOptions,
): Promise<{ script: Script; attempts: number; usage: CallUsage[] }> {
  const r = await openaiCall({
    ask: o.ask,
    label: 'script',
    model: o.quality ? config.openaiQualityModel : config.openaiScriptModel,
    system: USER_SCRIPT_SYSTEM,
    user: userScriptMessage(text, input),
    wire: scriptSchema,
    check: (script) => ({
      value: script,
      // La fourchette de durée ne s'impose pas au texte de l'utilisateur.
      problems: checkScript(script, { ...input, durationS: input.durationS }).filter((p) => !p.startsWith('le script fait')),
    }),
    maxRetries: config.maxRetries,
  });
  return { script: r.value, attempts: r.attempts, usage: r.usage };
}

/** Étape 2 : script → plan de tournage validé contre le catalogue. Par Claude. */
export async function stageScript(
  script: Script,
  input: Pick<ProjectInput, 'recurring'>,
  o: StepOptions & {
    /** Consigne ajoutée au message (régénération d'une scène). */
    extra?: string;
  },
): Promise<{ cast: Record<string, CharacterStyle>; specs: ShotSpec[]; attempts: number; usage: CallUsage[] }> {
  const r = await structuredCall({
    send: o.send,
    label: 'staging',
    model: o.quality ? config.qualityModel : config.stagingModel,
    effort: config.stagingEffort,
    system: STAGING_SYSTEM,
    user: stagingUserMessage(script, input) + (o.extra ? `\n\n${o.extra}` : ''),
    wire: stagingWireSchema,
    check: (wire) => {
      const s = assembleStaging(wire, script, input);
      return { value: { cast: s.cast, specs: s.specs }, problems: s.problems };
    },
    maxRetries: config.maxRetries,
  });
  return { ...r.value, attempts: r.attempts, usage: r.usage };
}
