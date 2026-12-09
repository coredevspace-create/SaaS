import { z } from 'zod';

/**
 * LE FILTRE DE CONTENU, À UN SEUL ENDROIT.
 *
 * Il est appliqué à DEUX moments, et c'est pour ça qu'il vit ici :
 *   · dans le worker, sur l'idée ou le script, avant le moindre appel payant
 *     (§10) ;
 *   · dans l'application web, sur la description d'un personnage ou d'un
 *     décor, avant de demander une image à Gemini.
 *
 * Deux copies de ces règles finiraient par diverger, et la divergence se
 * ferait toujours dans le même sens : celle qu'on oublie de mettre à jour
 * devient la porte d'entrée. Les règles sont celles des conditions
 * d'utilisation ; un refus est définitif et journalisé.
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
