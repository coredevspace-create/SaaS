import 'server-only';
import { z } from 'zod';
import type { TikTokProfile } from './tiktok';

/**
 * Score de pertinence d'un créateur pour Storybloc, par Claude.
 *
 * Ce que le modèle fait : LIRE ce qui a été récupéré (pseudo, nom, bio,
 * abonnés, liens) et en tirer une niche, un résumé et une note sur 100 avec
 * sa raison. Ce qu'il ne fait pas : inventer des chiffres. Les abonnés, les
 * vues et les likes viennent du fournisseur de données, jamais du modèle —
 * et on le lui dit dans la consigne.
 *
 * Sans ANTHROPIC_API_KEY, la fonction renvoie null : la fiche se crée quand
 * même, sans score. Jamais de note inventée pour faire joli.
 */

export const NoteSchema = z.object({
  niche: z.string().min(2).max(40),
  resume: z.string().min(10).max(400),
  score: z.number().int().min(0).max(100),
  raison: z.string().min(10).max(400),
});
export type Note = z.infer<typeof NoteSchema>;

export interface Notation extends Note {
  model: string;
}

/** Point d'injection : en test une fausse API, en production l'API Anthropic. */
export type Envoyer = (corps: unknown) => Promise<string>;

const MODELE = process.env.STORYBLOC_CRM_MODEL?.trim() || 'claude-sonnet-5-5';

export const notationConfiguree = () => Boolean(process.env.ANTHROPIC_API_KEY);

const CONSIGNE = `Tu aides l'équipe de Storybloc à repérer des créateurs TikTok à qui proposer un programme d'affiliation.

Storybloc transforme une idée écrite en une vidéo verticale 3D animée, avec voix off et sous-titres, prête à poster sur TikTok, Reels et Shorts. Ses utilisateurs sont surtout des créateurs qui publient beaucoup, sans montrer leur visage : histoires, anecdotes, faits insolites, quiz, vulgarisation, humour animé.

On te donne les informations PUBLIQUES d'un créateur. Tu réponds en JSON, et rien d'autre :
{"niche":"...","resume":"...","score":0,"raison":"..."}

- niche : deux ou trois mots, en français, minuscules (ex. « storytime », « faits insolites », « humour animé »).
- resume : une ou deux phrases sur ce qu'il publie, d'après ce qu'on te donne.
- score : 0 à 100. Proximité de sa niche avec Storybloc (le plus lourd), type de contenu, pertinence de son audience, et régularité SI l'information est fournie.
- raison : une ou deux phrases qui expliquent la note, en français.

Règles :
- N'invente aucun chiffre et ne cite que ce qu'on t'a donné. Si la bio est vide, dis-le dans la raison et baisse ta confiance plutôt que de broder.
- Un créateur qui montre son visage et parle en caméra n'est pas disqualifié, mais il est moins proche : Storybloc sert surtout le format sans visage.
- Une très grosse audience sans rapport avec la niche vaut moins qu'une audience moyenne parfaitement alignée.
- Réponds uniquement par l'objet JSON.`;

function fiche(p: TikTokProfile): string {
  const l = (k: string, v: unknown) => (v === null || v === undefined || v === '' ? null : `${k} : ${v}`);
  const lignes = [
    l('Pseudo', `@${p.handle}`),
    l('Nom affiché', p.displayName),
    l('Abonnés', p.followers?.toLocaleString('fr-FR')),
    l('Vidéos publiées', p.videos?.toLocaleString('fr-FR')),
    l('Likes cumulés', p.likes?.toLocaleString('fr-FR')),
    l('Bio', p.bio),
    l('Liens', p.links.map((x) => x.label).join(', ')),
  ].filter(Boolean) as string[];
  // Le pseudo est toujours là ; s'il est SEUL, on le dit au modèle au lieu de
  // le laisser noter un profil sur son seul nom.
  if (lignes.length <= 1) lignes.push('(aucune autre information récupérée)');
  return lignes.join('\n');
}

/** Appel réel à l'API Anthropic. */
const envoyerParDefaut: Envoyer = async (corps) => {
  const cle = process.env.ANTHROPIC_API_KEY;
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
 * Note un profil. Renvoie null si le modèle n'est pas configuré, s'il
 * échoue, ou s'il répond autre chose que la forme attendue — jamais une
 * note de repli, qui serait un chiffre inventé présenté comme une analyse.
 */
export async function noterProfil(profil: TikTokProfile, envoyer: Envoyer = envoyerParDefaut): Promise<Notation | null> {
  if (envoyer === envoyerParDefaut && !notationConfiguree()) return null;
  let texte: string;
  try {
    texte = await envoyer({
      model: MODELE,
      max_tokens: 600,
      system: CONSIGNE,
      messages: [{ role: 'user', content: fiche(profil) }],
    });
  } catch {
    return null;
  }
  const note = lireNote(texte);
  return note ? { ...note, model: MODELE } : null;
}

/** Extrait l'objet JSON même si le modèle l'a entouré de texte ou d'un bloc ```. */
export function lireNote(texte: string): Note | null {
  const debut = texte.indexOf('{');
  const fin = texte.lastIndexOf('}');
  if (debut < 0 || fin <= debut) return null;
  let brut: unknown;
  try {
    brut = JSON.parse(texte.slice(debut, fin + 1));
  } catch {
    return null;
  }
  const parsed = NoteSchema.safeParse(brut);
  return parsed.success ? parsed.data : null;
}
