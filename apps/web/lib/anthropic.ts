import 'server-only';
import type { z } from 'zod';

/**
 * L'appel à Claude, côté application web.
 *
 * Le worker a son propre client (apps/worker/src/claude.ts) avec cache de
 * prompt, relances et comptage de tokens : il fait des appels longs et
 * coûteux dans une file. L'application web, elle, fait des appels courts
 * pendant qu'un utilisateur attend devant un écran. Ce module est donc
 * volontairement minuscule, et partagé par tous ceux qui en ont besoin
 * (notation CRM, modération des descriptions, déduction des paramètres 3D)
 * plutôt que recopié dans chacun.
 *
 * Deux principes, les mêmes qu'ailleurs :
 *   · pas de clé, pas d'appel — et on le dit, on ne renvoie pas une réponse
 *     de repli qui ressemblerait à un vrai résultat ;
 *   · `envoyer` est injectable, pour que les tests n'appellent jamais l'API.
 */

/** Point d'injection : en test une fausse API, en production l'API Anthropic. */
export type Envoyer = (corps: unknown) => Promise<string>;

export const cleConfiguree = () => Boolean(process.env.ANTHROPIC_API_KEY?.trim());

/** Appel réel. Renvoie le texte concaténé des blocs de la réponse. */
export const envoyerParDefaut: Envoyer = async (corps) => {
  const cle = process.env.ANTHROPIC_API_KEY?.trim();
  if (!cle) throw new Error('ANTHROPIC_API_KEY absente');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': cle, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify(corps),
    signal: AbortSignal.timeout(30_000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Anthropic a répondu ${res.status}`);
  const j = (await res.json()) as { content?: { type: string; text?: string }[] };
  return (j.content ?? [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text ?? '')
    .join('');
};

/**
 * Extrait et valide l'objet JSON d'une réponse, même si le modèle l'a entouré
 * de texte ou d'un bloc ```. Renvoie null si rien d'exploitable : à l'appelant
 * de décider quoi en faire, jamais une valeur inventée ici.
 */
export function lireJson<T>(texte: string, schema: z.ZodType<T>): T | null {
  const debut = texte.indexOf('{');
  const fin = texte.lastIndexOf('}');
  if (debut < 0 || fin <= debut) return null;
  let brut: unknown;
  try {
    brut = JSON.parse(texte.slice(debut, fin + 1));
  } catch {
    return null;
  }
  const parsed = schema.safeParse(brut);
  return parsed.success ? parsed.data : null;
}

/** Le petit modèle, pour les appels courts de l'application web. */
export const MODELE_RAPIDE = process.env.STORYBLOC_WEB_MODEL?.trim() || 'claude-haiku-5-5';
