import { z } from 'zod';
import { estimateCostUsd } from './config.ts';
import {
  InvalidOutputError,
  MissingKeyError,
  RefusalError,
  correctionMessage,
  type CallUsage,
} from './ia.ts';

/**
 * CLIENT OPENAI — l'écriture (intrigue, script) et rien d'autre.
 *
 * Le partage est net : OpenAI écrit le texte, Claude fait la vidéo (mise en
 * scène) et la modération. Ce fichier ne sait donc rien du plan de tournage ni
 * du catalogue : il envoie un prompt système, un message, un schéma, et rend
 * une valeur validée.
 *
 * POURQUOI `fetch` ET PAS LE SDK. Deux appels, un schéma, pas de streaming :
 * le SDK n'apporterait que des mégaoctets et une version de plus à suivre. Le
 * worker parle déjà à ElevenLabs de cette façon.
 *
 * L'API UTILISÉE est l'API Responses (POST /v1/responses), avec les sorties
 * structurées : `text.format = { type: "json_schema", name, schema, strict }`.
 * Vérifié le 10 décembre 2026 sur la documentation officielle
 * (developers.openai.com/api/docs/guides/structured-outputs, où
 * platform.openai.com/docs/… redirige).
 *
 * LE MODÈLE N'EST PAS ÉCRIT EN DUR : il vient de `OPENAI_SCRIPT_MODEL`
 * (cf. config.ts, qui porte aussi le choix de la valeur par défaut et les
 * prix).
 */

/** Point d'injection : en test, une fausse API ; en production, `openaiSend`. */
export type AskOpenAI = (params: OpenAIRequest) => Promise<OpenAIResponse>;

export interface OpenAIRequest {
  model: string;
  /** Le prompt système, constant d'un projet à l'autre. */
  instructions: string;
  input: { role: 'user' | 'assistant'; content: string }[];
  text: { format: { type: 'json_schema'; name: string; schema: JsonSchema; strict: true } };
  max_output_tokens: number;
}

/**
 * La réponse, telle qu'on s'en sert. Volontairement permissive : on ne décrit
 * que les champs lus, pour qu'un ajout côté OpenAI ne casse rien.
 */
export interface OpenAIResponse {
  model?: string;
  status?: string;
  incomplete_details?: { reason?: string } | null;
  output?: {
    type?: string;
    content?: { type?: string; text?: string; refusal?: string }[];
  }[];
  /** Raccourci fourni par certains SDK ; accepté s'il est là. */
  output_text?: string;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    input_tokens_details?: { cached_tokens?: number } | null;
  } | null;
  error?: { message?: string; type?: string } | null;
}

export const BASE_URL = process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com';

export const cleConfiguree = () => Boolean(process.env.OPENAI_API_KEY?.trim());

/** Appel réel. 60 s : l'écriture d'un script est courte, mais pas instantanée. */
export function openaiSend(timeoutMs = 60_000): AskOpenAI {
  return async (params) => {
    const cle = process.env.OPENAI_API_KEY?.trim();
    if (!cle) throw new MissingKeyError('OPENAI_API_KEY');
    const res = await fetch(`${BASE_URL}/v1/responses`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${cle}` },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const body = (await res.json().catch(() => null)) as OpenAIResponse | null;
    if (!res.ok) {
      // 401 : la clé est refusée. Ce n'est pas passager non plus, et relancer
      // la tâche trois fois ne fera que retarder le message.
      if (res.status === 401 || res.status === 403) throw new MissingKeyError('OPENAI_API_KEY');
      throw new OpenAIHttpError(res.status, body?.error?.message ?? `HTTP ${res.status}`);
    }
    if (!body) throw new OpenAIHttpError(res.status, 'réponse illisible');
    return body;
  };
}

/** Erreur HTTP d'OpenAI, avec son code : c'est lui qui dit si on réessaie. */
export class OpenAIHttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(`OpenAI ${status} : ${message}`);
    this.status = status;
  }
}

// --------------------------------------------------------------- le schéma

export type JsonSchema = Record<string, unknown>;

/**
 * Les mots-clés que le mode `strict` d'OpenAI n'accepte PAS.
 *
 * En mode strict, l'API garantit que la sortie suit le schéma — mais elle ne
 * prend qu'un sous-ensemble de JSON Schema. Les contraintes de taille et de
 * forme (`minLength`, `pattern`, `minItems`…) en sont exclues : un schéma qui
 * les contient est refusé d'emblée, avant même la génération.
 *
 * On ne les perd pas pour autant. `relaxer` les retire du schéma et les
 * recopie en toutes lettres dans `description`, que le modèle lit. La
 * vérification, elle, reste faite par Zod à la réception : c'est elle qui fait
 * foi, et c'est elle qui déclenche la relance. Le schéma sert à obtenir du
 * JSON bien formé du premier coup, pas à valider.
 */
const NON_STRICT = [
  'minLength', 'maxLength', 'pattern', 'format',
  'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf',
  'minItems', 'maxItems', 'uniqueItems',
  'minProperties', 'maxProperties', 'patternProperties', 'propertyNames',
  'default', 'examples', 'contentEncoding', 'contentMediaType',
] as const;

const PHRASE: Record<string, (v: unknown) => string> = {
  minLength: (v) => `au moins ${v} caractère(s)`,
  maxLength: (v) => `au plus ${v} caractère(s)`,
  pattern: (v) => `doit correspondre à l'expression régulière ${v}`,
  minItems: (v) => `au moins ${v} élément(s)`,
  maxItems: (v) => `au plus ${v} élément(s)`,
  minimum: (v) => `au moins ${v}`,
  maximum: (v) => `au plus ${v}`,
};

function relaxer(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(relaxer);
  if (node === null || typeof node !== 'object') return node;

  const src = node as JsonSchema;
  const out: JsonSchema = {};
  const dites: string[] = [];

  for (const [k, v] of Object.entries(src)) {
    if ((NON_STRICT as readonly string[]).includes(k)) {
      const dire = PHRASE[k];
      if (dire) dites.push(dire(v));
      continue;
    }
    if (k === '$schema') continue;
    out[k] = relaxer(v);
  }

  if (dites.length) {
    const avant = typeof out.description === 'string' ? `${out.description} ` : '';
    out.description = `${avant}(${dites.join(', ')})`;
  }
  // Exigé par le mode strict : tout objet ferme ses propriétés et les déclare
  // toutes obligatoires. `z.toJSONSchema` le fait déjà pour nos schémas ; on
  // le réaffirme pour qu'un schéma écrit autrement ne passe pas au travers.
  if (out.type === 'object' && out.properties && typeof out.properties === 'object') {
    out.additionalProperties = false;
    out.required = Object.keys(out.properties as object);
  }
  return out;
}

/** Schéma Zod → JSON Schema accepté par le mode `strict` d'OpenAI. */
export function schemaStrict(wire: z.ZodType): JsonSchema {
  return relaxer(z.toJSONSchema(wire, { io: 'output', target: 'draft-2020-12' })) as JsonSchema;
}

// ----------------------------------------------------------------- l'appel

/** Le texte de la réponse, ou le refus si le modèle en a opposé un. */
function lire(res: OpenAIResponse): { text: string } | { refusal: string } {
  const parts = (res.output ?? []).flatMap((o) => o.content ?? []);
  const refus = parts.find((p) => p.type === 'refusal' || typeof p.refusal === 'string');
  if (refus) return { refusal: refus.refusal ?? 'refus sans motif' };
  const textes = parts.flatMap((p) => (typeof p.text === 'string' ? [p.text] : []));
  if (textes.length) return { text: textes.join('') };
  if (typeof res.output_text === 'string') return { text: res.output_text };
  return { text: '' };
}

/**
 * Un appel OpenAI à sortie structurée, avec relance automatique.
 *
 * Même contrat que `structuredCall` côté Claude, et pour une raison : les
 * deux étapes du pipeline doivent se comporter pareil en cas de sortie
 * fautive, sinon le jour où l'une des deux change de fournisseur, le
 * comportement visible change avec elle.
 *
 * 1. `wire` contraint la sortie côté API : du JSON bien formé.
 * 2. `check` applique ensuite les règles que JSON Schema ne sait pas dire
 *    (fourchette de mots, chute présente, personnages cohérents).
 * 3. S'il reste des problèmes, on les renvoie DANS LA MÊME CONVERSATION —
 *    le modèle voit sa propre réponse et ne corrige que ce qui est faux.
 *    `maxRetries` fois au plus (2 par défaut, §6).
 */
export async function structuredCall<W, R>(opts: {
  ask: AskOpenAI;
  label: string;
  model: string;
  system: string;
  user: string;
  wire: z.ZodType<W>;
  check: (w: W) => { value: R; problems: string[] };
  maxRetries: number;
  maxTokens?: number;
}): Promise<{ value: R; attempts: number; usage: CallUsage[] }> {
  const usage: CallUsage[] = [];
  const input: OpenAIRequest['input'] = [{ role: 'user', content: opts.user }];
  const schema = schemaStrict(opts.wire);
  const maxTokens = opts.maxTokens ?? 8000;
  let problems: string[] = [];

  for (let attempt = 1; attempt <= opts.maxRetries + 1; attempt++) {
    const res = await opts.ask({
      model: opts.model,
      instructions: opts.system,
      input: [...input],
      text: { format: { type: 'json_schema', name: opts.label, schema, strict: true } },
      max_output_tokens: maxTokens,
    });

    const u = res.usage ?? {};
    const cached = u.input_tokens_details?.cached_tokens ?? 0;
    usage.push({
      provider: 'openai',
      label: opts.label,
      attempt,
      model: res.model ?? opts.model,
      // `input_tokens` inclut déjà les jetons lus en cache : on les sort du
      // total pour que le calcul de coût ne les facture pas au plein tarif.
      input_tokens: Math.max(0, (u.input_tokens ?? 0) - cached),
      output_tokens: u.output_tokens ?? 0,
      cache_read_input_tokens: cached,
      cache_creation_input_tokens: 0,
      cost_usd: estimateCostUsd(res.model ?? opts.model, {
        input_tokens: Math.max(0, (u.input_tokens ?? 0) - cached),
        output_tokens: u.output_tokens ?? 0,
        cache_read_input_tokens: cached,
      }),
    });

    if (res.incomplete_details?.reason === 'max_output_tokens') {
      // Une sortie tronquée n'est pas réparable par une relance identique.
      throw new InvalidOutputError([`sortie tronquée à ${maxTokens} jetons`], usage);
    }

    const lu = lire(res);
    if ('refusal' in lu) throw new RefusalError(lu.refusal.slice(0, 120), usage);

    problems = [];
    let valeur: W | undefined;
    try {
      const parsed = opts.wire.safeParse(JSON.parse(lu.text));
      if (parsed.success) valeur = parsed.data;
      else problems = parsed.error.issues.map((i) => `${i.path.join('.') || '(racine)'} : ${i.message}`);
    } catch (e) {
      problems = [`JSON illisible : ${(e as Error).message}`];
    }

    if (valeur !== undefined) {
      const checked = opts.check(valeur);
      if (checked.problems.length === 0) return { value: checked.value, attempts: attempt, usage };
      problems = checked.problems;
    }

    input.push({ role: 'assistant', content: lu.text });
    input.push({ role: 'user', content: correctionMessage(problems) });
  }

  throw new InvalidOutputError(problems, usage);
}
