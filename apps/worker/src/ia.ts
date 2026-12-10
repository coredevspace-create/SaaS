/**
 * Ce que les deux fournisseurs de texte ont en commun.
 *
 * Depuis le passage d'OpenAI sur l'écriture (intrigue et script) et de Claude
 * sur la vidéo (mise en scène) et la modération, deux clients cohabitent. Ils
 * n'ont pas la même API, mais ils rendent la même chose : une valeur validée,
 * un nombre d'essais, et une ligne de consommation par appel. Ces types-là
 * sont donc ici, et pas dans l'un des deux clients — sinon `openai.ts`
 * importerait `claude.ts` pour une définition d'erreur, ce qui ne veut rien
 * dire.
 */

export type Provider = 'anthropic' | 'openai';

export interface CallUsage {
  /** `provider` d'`api_usage` : c'est lui qui sépare les coûts par fournisseur. */
  provider: Provider;
  label: string;
  attempt: number;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens: number;
  cache_creation_input_tokens: number;
  cost_usd: number | null;
}

/** Le modèle a refusé : on ne relance pas, c'est une décision de modération. */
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

/**
 * Clé absente. Elle n'est PAS passagère : relancer la tâche n'y changera
 * rien tant que personne n'a posé la variable. Le message est celui que
 * l'utilisateur lira — « bientôt disponible », pas « erreur 401 ».
 */
export class MissingKeyError extends Error {
  readonly variable: string;
  constructor(variable: string) {
    super('Cette étape est bientôt disponible.');
    this.variable = variable;
  }
}

/**
 * Le texte attendu dans la réponse : une des phrases que la relance renvoie
 * au modèle. Factorisé parce que les deux clients disent exactement la même
 * chose, et qu'elle doit rester identique d'un fournisseur à l'autre.
 */
export function correctionMessage(problems: string[]): string {
  return (
    `Ta réponse ne passe pas la validation (${problems.length} problème${problems.length > 1 ? 's' : ''}) :\n` +
    problems.map((p) => `- ${p}`).join('\n') +
    '\n\nCorrige uniquement ce qui est signalé et renvoie le JSON complet.'
  );
}
