import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { z } from 'zod';
import { estimateCostUsd, type Effort } from './config.ts';

type BetaMessage = Anthropic.Beta.Messages.BetaMessage;
type BetaParams = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;

/** Point d'injection : en test, une fausse API ; en production, le SDK. */
export type Send = (params: BetaParams) => Promise<BetaMessage>;

export function anthropicSend(client = new Anthropic()): Send {
  return (params) => client.beta.messages.stream(params).finalMessage();
}

export interface CallUsage {
  label: string;
  attempt: number;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens: number;
  cache_creation_input_tokens: number;
  cost_usd: number | null;
}

/** Claude a refusé la demande : on ne relance pas, c'est une décision de modération. */
export class RefusalError extends Error {
  readonly category: string | null;
  readonly usage: CallUsage[];
  constructor(category: string | null, usage: CallUsage[]) {
    super(`refus du modèle${category ? ` (${category})` : ''}`);
    this.category = category;
    this.usage = usage;
  }
}

/** Sortie toujours invalide après toutes les relances. */
export class InvalidOutputError extends Error {
  readonly problems: string[];
  readonly usage: CallUsage[];
  constructor(problems: string[], usage: CallUsage[]) {
    super(`sortie invalide après relances :\n- ${problems.slice(0, 12).join('\n- ')}`);
    this.problems = problems;
    this.usage = usage;
  }
}

/** Les catégories de refus pour lesquelles Anthropic propose un modèle de repli. */
const supportsFallback = (model: string) => /^claude-(sonnet|opus)-5-5/.test(model);

/**
 * Un appel Claude à sortie structurée, avec relance automatique.
 *
 * 1. La sortie est contrainte par `wire` (JSON Schema côté API) : elle est
 *    toujours du JSON bien formé, avec les bons types et les bonnes énumérations.
 * 2. `check` applique ensuite les règles que JSON Schema ne sait pas exprimer
 *    (catalogue croisé, durées, ordre narratif). Chaque problème est une phrase.
 * 3. S'il y en a, on renvoie ces phrases à Claude DANS LA MÊME CONVERSATION et
 *    il corrige — `maxRetries` fois au plus. Il voit ainsi sa propre réponse et
 *    ne refait que ce qui est faux.
 */
export async function structuredCall<W, R>(opts: {
  send: Send;
  label: string;
  model: string;
  effort: Effort;
  system: string;
  user: string;
  wire: z.ZodType<W>;
  check: (w: W) => { value: R; problems: string[] };
  maxRetries: number;
  maxTokens?: number;
}): Promise<{ value: R; attempts: number; usage: CallUsage[] }> {
  const usage: CallUsage[] = [];
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [{ role: 'user', content: opts.user }];
  let problems: string[] = [];

  for (let attempt = 1; attempt <= opts.maxRetries + 1; attempt++) {
    const res = await opts.send({
      model: opts.model,
      max_tokens: opts.maxTokens ?? 32000,
      // Le prompt système porte le catalogue : identique d'un projet à l'autre,
      // il est mis en cache (§11, premier levier de coût).
      system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }],
      messages,
      output_config: { effort: opts.effort, format: betaZodOutputFormat(opts.wire) },
      ...(supportsFallback(opts.model)
        ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }
        : {}),
    });

    usage.push({
      label: opts.label,
      attempt,
      model: res.model,
      input_tokens: res.usage.input_tokens,
      output_tokens: res.usage.output_tokens,
      cache_read_input_tokens: res.usage.cache_read_input_tokens ?? 0,
      cache_creation_input_tokens: res.usage.cache_creation_input_tokens ?? 0,
      cost_usd: estimateCostUsd(opts.model, res.usage),
    });

    if (res.stop_reason === 'refusal') {
      throw new RefusalError(res.stop_details?.category ?? null, usage);
    }
    if (res.stop_reason === 'max_tokens') {
      // Une sortie tronquée n'est pas réparable par une relance identique.
      throw new InvalidOutputError([`sortie tronquée à ${opts.maxTokens ?? 32000} jetons`], usage);
    }

    const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    problems = [];
    let wire: W | undefined;
    try {
      const parsed = opts.wire.safeParse(JSON.parse(text));
      if (parsed.success) wire = parsed.data;
      else problems = parsed.error.issues.map((i) => `${i.path.join('.') || '(racine)'} : ${i.message}`);
    } catch (e) {
      problems = [`JSON illisible : ${(e as Error).message}`];
    }

    if (wire !== undefined) {
      const checked = opts.check(wire);
      if (checked.problems.length === 0) return { value: checked.value, attempts: attempt, usage };
      problems = checked.problems;
    }

    messages.push({ role: 'assistant', content: res.content as Anthropic.Beta.Messages.BetaContentBlockParam[] });
    messages.push({
      role: 'user',
      content:
        `Ta réponse ne passe pas la validation (${problems.length} problème${problems.length > 1 ? 's' : ''}) :\n` +
        problems.map((p) => `- ${p}`).join('\n') +
        '\n\nCorrige uniquement ce qui est signalé et renvoie le JSON complet.',
    });
  }

  throw new InvalidOutputError(problems, usage);
}
