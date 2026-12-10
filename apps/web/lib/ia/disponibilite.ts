import 'server-only';

/**
 * LA GÉNÉRATION EST-ELLE OUVERTE ?
 *
 * Deux fournisseurs, deux clés, et il faut les deux : OpenAI écrit le script,
 * Claude le relit et le met en scène. Sans l'une des deux, la chaîne ne va pas
 * jusqu'au bout.
 *
 * Ce que ça change pour l'utilisateur : il lit « Bientôt disponible », pas une
 * erreur. Un service qui n'a pas encore ouvert n'est pas un service en panne,
 * et un projet enregistré en brouillon n'est pas un projet perdu.
 *
 * Les clés sont lues dans l'environnement et ne sortent jamais d'ici : ces
 * fonctions ne renvoient qu'un booléen. Le worker fait la même vérification de
 * son côté, parce que c'est lui qui appelle vraiment — ici on évite un aller
 * simple vers un échec, on ne garde pas une porte.
 */
export const ecritureConfiguree = () => Boolean(process.env.OPENAI_API_KEY?.trim());
export const miseEnSceneConfiguree = () => Boolean(process.env.ANTHROPIC_API_KEY?.trim());
export const generationConfiguree = () => ecritureConfiguree() && miseEnSceneConfiguree();
