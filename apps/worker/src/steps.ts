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
import { structuredCall, type CallUsage, type Send } from './claude.ts';
import { config } from './config.ts';
import { SCRIPT_SYSTEM, STAGING_SYSTEM, scriptUserMessage, stagingUserMessage } from './prompts.ts';

export interface StepOptions {
  send: Send;
  /** Option « qualité max » de l'offre Pro (§6) : Opus au lieu de Sonnet. */
  quality?: boolean;
}

/** Étape 1 : idée → script. */
export async function writeScript(input: ProjectInput, o: StepOptions): Promise<{ script: Script; attempts: number; usage: CallUsage[] }> {
  const r = await structuredCall({
    send: o.send,
    label: 'script',
    model: o.quality ? config.qualityModel : config.scriptModel,
    effort: config.scriptEffort,
    system: SCRIPT_SYSTEM,
    user: scriptUserMessage(input),
    wire: scriptSchema,
    check: (script) => ({ value: script, problems: checkScript(script, input) }),
    maxRetries: config.maxRetries,
  });
  return { script: r.value, attempts: r.attempts, usage: r.usage };
}

/** Étape 2 : script → plan de tournage validé contre le catalogue. */
export async function stageScript(
  script: Script,
  input: Pick<ProjectInput, 'recurring'>,
  o: StepOptions,
): Promise<{ cast: Record<string, CharacterStyle>; specs: ShotSpec[]; attempts: number; usage: CallUsage[] }> {
  const r = await structuredCall({
    send: o.send,
    label: 'staging',
    model: o.quality ? config.qualityModel : config.stagingModel,
    effort: config.stagingEffort,
    system: STAGING_SYSTEM,
    user: stagingUserMessage(script, input),
    wire: stagingWireSchema,
    check: (wire) => {
      const s = assembleStaging(wire, script, input);
      return { value: { cast: s.cast, specs: s.specs }, problems: s.problems };
    },
    maxRetries: config.maxRetries,
  });
  return { ...r.value, attempts: r.attempts, usage: r.usage };
}
