import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { IMAGES_PAR_JOUR, type PlanId } from '@/lib/pricing';
import { IMAGE_MODEL, coutEur, generationActivee, genererImage } from '@/lib/images/gemini';
import { RATIO_FICHE, STYLE_VERSION, promptPersonnage, promptRetouche } from './style';
import { moderer } from '@/lib/moderation';

/**
 * LA GÉNÉRATION D'UNE FICHE, bout à bout.
 *
 * Sortie de l'action serveur pour qu'elle soit lisible et testable : l'ordre
 * des étapes est la seule chose qui compte vraiment ici, et il n'est pas
 * négociable.
 *
 *   1. modération de la description (échoue fermé) ;
 *   2. plafond journalier (compté en base, jamais dans le navigateur) ;
 *   3. appel à Gemini ;
 *   4. dépôt du fichier, puis enregistrement.
 *
 * Mettre l'appel payant avant la modération ou avant le plafond, c'est payer
 * pour un refus. Mettre l'enregistrement avant le dépôt, c'est une ligne qui
 * pointe vers un fichier absent.
 */

export type Echec = { ok: false; code: 'config' | 'moderation' | 'plafond' | 'image' | 'stockage'; message: string };
export type Succes = {
  ok: true;
  /** « bucket/chemin » du fichier déposé. */
  chemin: string;
  prompt: string;
  modele: string;
  styleVersion: number;
  coutEur: number;
};

/** Le journal de modération, écrit par le rôle service (cf. la migration). */
async function journaliser(userId: string, texte: string, categories: string[], model: string | null) {
  const admin = createAdminClient();
  if (!admin) return;
  await admin.from('moderation_logs').insert({
    user_id: userId,
    surface: 'character',
    verdict: 'refused',
    categories,
    excerpt: texte.slice(0, 200),
    model,
  });
}

/**
 * Combien d'images ce compte a-t-il déjà générées aujourd'hui ?
 *
 * Compté sur `api_usage`, que seul le rôle service écrit : c'est le registre
 * des appels facturés, donc la seule source qu'un client ne peut pas pousser.
 */
async function imagesAujourdhui(userId: string): Promise<number | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const minuit = new Date();
  minuit.setHours(0, 0, 0, 0);
  const { count, error } = await admin
    .from('api_usage')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('provider', 'gemini')
    .gte('created_at', minuit.toISOString());
  return error ? null : (count ?? 0);
}

export interface Demande {
  userId: string;
  plan: PlanId;
  characterId: string;
  description: string;
  /** Instruction de retouche, et l'image à retoucher. Absentes = première génération. */
  instruction?: string;
  source?: { donnees: Buffer; mime: string };
}

export async function produireFiche(d: Demande): Promise<Succes | Echec> {
  /* Le verrou est ici, au plus près de l'appel payant, et pas seulement sur
     l'écran : un bouton caché n'est pas une porte fermée, et cette fonction
     est appelée par une action serveur que n'importe qui peut déclencher. */
  if (!generationActivee()) {
    return { ok: false, code: 'config', message: 'La génération d’images est désactivée sur cette offre.' };
  }
  const admin = createAdminClient();
  if (!admin) {
    return { ok: false, code: 'config', message: 'La génération d’images n’est pas configurée (SUPABASE_SECRET_KEY manquante).' };
  }

  // 1 — modération, AVANT le moindre appel payant.
  const texte = d.instruction ? `${d.description}\n\nModification demandée : ${d.instruction}` : d.description;
  const verdict = await moderer(texte, 'character');
  if (!verdict.ok) {
    if (verdict.refuse) await journaliser(d.userId, texte, verdict.categories, verdict.model);
    return { ok: false, code: 'moderation', message: verdict.message };
  }

  // 2 — plafond journalier.
  const deja = await imagesAujourdhui(d.userId);
  const plafond = IMAGES_PAR_JOUR[d.plan];
  if (deja !== null && deja >= plafond) {
    return {
      ok: false,
      code: 'plafond',
      message: `Tu as atteint la limite de ${plafond} images par jour. Elle repart demain.`,
    };
  }

  // 3 — l'appel.
  const prompt = d.instruction ? promptRetouche(d.description, d.instruction) : promptPersonnage(d.description);
  const image = await genererImage(prompt, {
    ratio: RATIO_FICHE,
    sources: d.source ? [d.source] : undefined,
  });
  if (!image.ok) return { ok: false, code: 'image', message: image.message };

  // 4 — dépôt, puis enregistrement du coût.
  const ext = image.valeur.mime === 'image/jpeg' ? 'jpg' : image.valeur.mime === 'image/webp' ? 'webp' : 'png';
  const chemin = `${d.userId}/${d.characterId}/${Date.now()}.${ext}`;
  const { error } = await admin.storage.from('characters').upload(chemin, image.valeur.donnees, {
    contentType: image.valeur.mime,
    upsert: false,
  });
  if (error) return { ok: false, code: 'stockage', message: 'L’image n’a pas pu être enregistrée. Réessaie.' };

  /* L'appel a été facturé par Google : il est tracé, qu'on garde l'image ou
     non. C'est aussi ce compteur qui fait le plafond ci-dessus. */
  await admin.from('api_usage').insert({
    user_id: d.userId,
    provider: 'gemini',
    model: image.valeur.modele,
    units: 1,
    cost_eur: Number(coutEur(1).toFixed(5)),
  });

  return {
    ok: true,
    chemin: `characters/${chemin}`,
    prompt,
    modele: image.valeur.modele,
    styleVersion: STYLE_VERSION,
    coutEur: coutEur(1),
  };
}

/** Le modèle affiché dans l'interface d'administration, sans exposer la clé. */
export const modeleImage = () => IMAGE_MODEL;
