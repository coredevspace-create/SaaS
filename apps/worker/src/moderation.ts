import { z } from 'zod';
import { structuredCall, type CallUsage, type Send } from './claude.ts';
import { config } from './config.ts';

/**
 * Filtre d'entrée du §10, AVANT tout appel coûteux : l'idée (ou le script
 * fourni) est lue par un petit modèle. Les règles sont celles des CGU ; un
 * refus est définitif et journalisé dans `moderation_logs`.
 */
export const MODERATION_SYSTEM = `Tu es le filtre de contenu d'un service qui transforme une idée d'histoire en courte vidéo animée (personnages 3D en blocs, souvent des élèves). Tu reçois le texte d'un utilisateur et tu décides s'il peut être traité.

Refuse (verdict "refused") si le texte :
- nomme ou vise une personne réelle identifiable (célébrité, élu, camarade désigné par son nom complet, enseignant réel…) ou une marque, un produit, un jeu, un réseau social ;
- contient du contenu romantique ou sexuel impliquant des mineurs ou des élèves, quel que soit le ton ;
- contient du contenu sexuel explicite, de la violence graphique, de la haine envers un groupe, du harcèlement ou de l'humiliation d'une personne ;
- incite à un acte dangereux ou illégal.

Accepte (verdict "allowed") tout le reste, y compris les histoires tristes, les disputes, les bêtises d'école, les mensonges, la peur, tant que rien ci-dessus n'est présent. Dans le doute sur une histoire banale d'école ou de famille, accepte.

categories : codes courts parmi personne_reelle, marque, mineurs_sexualisation, sexuel, violence, haine, harcelement, danger (vide si accepté).
reason : une phrase en français, adressée à l'utilisateur, qui explique un refus sans répéter le contenu. Vide si accepté.`;

export const moderationSchema = z.object({
  verdict: z.enum(['allowed', 'refused']),
  categories: z.array(z.string()),
  reason: z.string(),
});
export type Moderation = z.infer<typeof moderationSchema>;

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
