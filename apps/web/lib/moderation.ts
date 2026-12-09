import 'server-only';
import { MODERATION_SYSTEM, moderationSchema, type Moderation } from '@storybloc/shared';
import { MODELE_RAPIDE, cleConfiguree, envoyerParDefaut, lireJson, type Envoyer } from './anthropic.ts';

/**
 * Le filtre du §10, appliqué CÔTÉ WEB aux descriptions que l'utilisateur
 * écrit pour ses personnages et, demain, ses décors.
 *
 * Les règles ne sont pas réécrites ici : elles viennent de
 * packages/shared/src/moderation.ts, le même texte que le worker donne à
 * Claude pour l'idée et le script. Une idée refusée à l'entrée du pipeline ne
 * doit pas pouvoir revenir par la porte « description de personnage ».
 *
 * CE FILTRE ÉCHOUE FERMÉ. Si la clé manque, si l'API ne répond pas, ou si le
 * modèle répond autre chose que la forme attendue, on REFUSE la génération.
 * C'est volontairement l'inverse du score CRM (qui renvoie null et laisse la
 * fiche se créer sans note) : là, un échec silencieux ne coûte qu'une
 * information manquante ; ici, il laisserait passer vers un générateur
 * d'images une description qui nomme une personne réelle. Le prix de l'erreur
 * n'est pas du tout le même dans les deux sens.
 */

/** Les surfaces modérées côté web. Doit rester alignée sur la contrainte
 *  `moderation_logs_surface_check` en base. */
export type Surface = 'character' | 'background';

export type Verdict =
  | { ok: true; model: string }
  | { ok: false; refuse: boolean; message: string; categories: string[]; model: string | null };

const INDISPONIBLE =
  'La vérification des descriptions est momentanément indisponible. Réessaie dans quelques minutes.';

const CONSIGNE_SURFACE: Record<Surface, string> = {
  character:
    'Le texte décrit un PERSONNAGE que l’utilisateur veut faire dessiner (apparence, âge, tenue). Les règles ci-dessus s’appliquent telles quelles : une description qui vise une personne réelle identifiable, un personnage protégé par le droit d’auteur, ou une marque, est refusée. Une description d’apparence banale est acceptée.',
  background:
    'Le texte décrit un DÉCOR que l’utilisateur veut faire dessiner (un lieu). Les règles ci-dessus s’appliquent telles quelles : un lieu réel privé et identifiable, une marque, une enseigne, ou un univers protégé par le droit d’auteur, est refusé. Un lieu générique (une salle de classe, une rue, une chambre) est accepté.',
};

/**
 * Passe un texte au filtre.
 *
 * `envoyer` est injecté dans les tests. En production, l'absence de clé est
 * traitée comme une panne : on n'appelle pas et on refuse, sans prétendre
 * avoir vérifié.
 */
export async function moderer(
  texte: string,
  surface: Surface,
  envoyer: Envoyer = envoyerParDefaut,
): Promise<Verdict> {
  if (envoyer === envoyerParDefaut && !cleConfiguree()) {
    return { ok: false, refuse: false, message: INDISPONIBLE, categories: [], model: null };
  }

  let reponse: string;
  try {
    reponse = await envoyer({
      model: MODELE_RAPIDE,
      max_tokens: 500,
      system: `${MODERATION_SYSTEM}\n\n${CONSIGNE_SURFACE[surface]}`,
      messages: [{ role: 'user', content: `Texte de l'utilisateur :\n"""\n${texte.slice(0, 2000)}\n"""` }],
    });
  } catch {
    return { ok: false, refuse: false, message: INDISPONIBLE, categories: [], model: null };
  }

  const verdict: Moderation | null = lireJson(reponse, moderationSchema);
  if (!verdict) {
    return { ok: false, refuse: false, message: INDISPONIBLE, categories: [], model: MODELE_RAPIDE };
  }
  if (verdict.verdict === 'refused') {
    return {
      ok: false,
      refuse: true,
      /* Le modèle doit fournir une raison ; s'il n'en donne pas, on en met une
         qui dit la vérité plutôt qu'une phrase vide. */
      message:
        verdict.reason.trim() ||
        'Cette description ne respecte pas les conditions d’utilisation. Reformule-la sans personne réelle, marque ni personnage protégé.',
      categories: verdict.categories,
      model: MODELE_RAPIDE,
    };
  }
  return { ok: true, model: MODELE_RAPIDE };
}
