import 'server-only';
import { HAIRSTYLES, characterStyleSchema, type CharacterStyle } from '@storybloc/shared';
import { MODELE_RAPIDE, cleConfiguree, envoyerParDefaut, lireJson, type Envoyer } from '../anthropic.ts';

/**
 * De la description écrite aux PARAMÈTRES 3D.
 *
 * C'est la pièce qui empêche la bibliothèque de personnages d'être un
 * trompe-l'œil. L'image de Gemini est une fiche : belle, mais elle ne
 * s'anime pas. Ce qui apparaît dans la vidéo, c'est le personnage
 * procédural, décrit par six champs (characterStyleSchema). Si on se
 * contentait de générer l'image, l'utilisateur verrait un personnage à
 * l'écran de création et un AUTRE dans sa vidéo.
 *
 * Donc : la même description sert aux deux. Claude la traduit en teinte de
 * peau, coiffure, couleurs — dans le catalogue FERMÉ que le moteur sait
 * dessiner. Pas de nouvelle coiffure inventée : le schéma partagé rejette.
 *
 * Si le modèle n'est pas configuré ou échoue, on renvoie null et l'appelant
 * garde les valeurs par défaut de l'écran. Un personnage sans paramètres
 * déduits reste modifiable à la main : rien n'est perdu, contrairement à une
 * description refusée par la modération.
 */

const CONSIGNE = `Tu convertis la description d'un personnage en paramètres pour un moteur de rendu 3D très simple, qui dessine des personnages en blocs.

Tu réponds en JSON, et rien d'autre :
{"skin":"#rrggbb","hair":"...","hairColor":"#rrggbb","outfitColor":"#rrggbb","glasses":false}

- skin : teinte de peau, couleur hexadécimale à 6 chiffres.
- hair : UNE valeur parmi exactement : ${HAIRSTYLES.join(', ')}. Rien d'autre n'existe dans le moteur.
- hairColor : couleur des cheveux, hexadécimale.
- outfitColor : couleur dominante de la tenue, hexadécimale.
- glasses : true seulement si la description mentionne des lunettes.

Règles :
- Choisis la valeur de hair la plus proche. Une coupe « rasée » est buzz, des tresses ou un chignon sont bob, des cheveux longs attachés sont ponytail, des cheveux longs libres ou bouclés sont curly, tout le reste est short.
- Si la description ne dit rien d'une couleur, choisis une valeur plausible et neutre plutôt que de laisser vide.
- Des couleurs franches et un peu saturées : le rendu est cartoon, pas photoréaliste.
- Réponds uniquement par l'objet JSON.`;

/* Les six champs sans le nom : le nom est saisi par l'utilisateur, jamais
   deviné par le modèle. */
const schema = characterStyleSchema.omit({ name: true });

export type Parametres = Omit<CharacterStyle, 'name'>;

export async function deduireParametres(
  description: string,
  envoyer: Envoyer = envoyerParDefaut,
): Promise<Parametres | null> {
  if (envoyer === envoyerParDefaut && !cleConfiguree()) return null;
  let texte: string;
  try {
    texte = await envoyer({
      model: MODELE_RAPIDE,
      max_tokens: 400,
      system: CONSIGNE,
      messages: [{ role: 'user', content: description.trim().slice(0, 600) }],
    });
  } catch {
    return null;
  }
  return lireJson(texte, schema);
}
