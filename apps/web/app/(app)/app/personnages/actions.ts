'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { VOICE_ID_RE } from '@storybloc/shared';
import { getViewer } from '@/lib/data/viewer';
import { voixActive } from '@/lib/data/voices';
import { modeleActif } from '@/lib/catalogue/personnages';
import { CHARACTER_LIMIT } from '@/lib/pricing';
import { createClient } from '@/lib/supabase/server';
import { isFixtureMode } from '@/lib/supabase/env';
import { fr, t } from '@/messages/fr';

export type CharacterResult = { ok: true; fixture?: boolean } | { ok: false; message: string };

const input = z.object({
  id: z.uuid().nullable(),
  /**
   * Le modèle choisi dans la bibliothèque. C'est LUI qui porte les réglages.
   * Null uniquement à la MODIFICATION : renommer un personnage, ou changer
   * sa voix, ne doit pas obliger à repasser par la sélection — et resterait
   * impossible si son modèle a quitté le catalogue entre-temps.
   */
  catalogId: z.uuid().nullable(),
  /** Le nom que l'utilisateur donne à SON personnage. */
  name: z.string().trim().min(1, 'Donne un nom à ton personnage.').max(24),
  /** Null = pas de voix attribuée ; la voix du projet sera utilisée. */
  voice: z.string().trim().regex(VOICE_ID_RE).nullable(),
});

/**
 * Crée ou modifie un personnage récurrent, à partir d'un modèle du catalogue.
 *
 * LES RÉGLAGES NE VIENNENT PAS DU NAVIGATEUR. On relit le modèle côté
 * serveur et on recopie SES réglages. Les accepter depuis le formulaire
 * reviendrait à laisser n'importe qui poster les six valeurs de son choix,
 * et une « bibliothèque fixe » dont chacun fixe le contenu n'est plus une
 * bibliothèque. C'est aussi ce qui garantit qu'un modèle retouché dans
 * l'administration ne change pas les personnages déjà créés : la copie est
 * faite une fois, au moment du choix.
 *
 * PAS DE MODÉRATION ICI, et c'est délibéré. Le seul texte libre restant est
 * le prénom du personnage, qui ne PRODUIT rien par lui-même : ni image, ni
 * script, ni vidéo. Ce qui déclenche une production — l'idée et le script —
 * passe, lui, par le filtre, avant le moindre appel payant. Brancher la
 * modération sur le prénom rendrait en revanche la création impossible tant
 * que la clé Anthropic n'est pas posée, puisque le filtre est fermé par
 * défaut : on bloquerait tout le monde pour rien.
 */
export async function saveCharacter(raw: unknown): Promise<CharacterResult> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? fr.characters.error };
  const { id, catalogId, name, voice } = parsed.data;

  if (voice && !(await voixActive(voice))) {
    return { ok: false, message: 'Cette voix n’est plus disponible. Choisis-en une autre.' };
  }
  if (isFixtureMode()) return { ok: true, fixture: true };

  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: fr.app.errorText };

  /* Création sans modèle : impossible, il n'y aurait aucun réglage. */
  if (!id && !catalogId) return { ok: false, message: fr.characters.modelGone };

  const modele = catalogId ? await modeleActif(catalogId) : null;
  if (catalogId && !modele) return { ok: false, message: fr.characters.modelGone };

  const supabase = await createClient();
  /* Les réglages recopiés du modèle. Absents quand on ne fait que renommer
     ou changer la voix : les recopier à partir de rien écraserait
     l'apparence du personnage pour un changement de prénom. */
  const apparence = modele && {
    skin: modele.reglages.skin,
    hair: modele.reglages.hair,
    hair_color: modele.reglages.hairColor,
    outfit_color: modele.reglages.outfitColor,
    glasses: modele.reglages.glasses,
    outfit: modele.reglages.outfit,
    accessory: modele.reglages.accessory,
    lashes: modele.reglages.lashes,
    lipstick: modele.reglages.lipstick,
    catalog_id: modele.id,
  };

  if (id) {
    const { error } = await supabase.from('characters').update({ name, voice, ...apparence }).eq('id', id);
    if (error) return { ok: false, message: error.code === '23505' ? fr.characters.duplicate : fr.characters.error };
  } else {
    /* `apparence` est forcément là : la création sans modèle a été refusée
       plus haut. Le test rend la garantie lisible par le compilateur. */
    if (!apparence) return { ok: false, message: fr.characters.modelGone };
    const limit = CHARACTER_LIMIT[viewer.plan];
    const { count } = await supabase.from('characters').select('id', { count: 'exact', head: true });
    if ((count ?? 0) >= limit) return { ok: false, message: t(fr.characters.limitReached, { n: limit }) };
    const { error } = await supabase.from('characters').insert({ name, voice, ...apparence, user_id: viewer.id });
    // 23505 : contrainte unique (user_id, name).
    if (error) return { ok: false, message: error.code === '23505' ? fr.characters.duplicate : fr.characters.error };
  }
  revalidatePath('/app/personnages');
  return { ok: true };
}

export async function deleteCharacter(id: string): Promise<CharacterResult> {
  if (!z.uuid().safeParse(id).success) return { ok: false, message: fr.characters.error };
  if (isFixtureMode()) return { ok: true, fixture: true };
  const supabase = await createClient();
  const { error } = await supabase.from('characters').delete().eq('id', id);
  if (error) return { ok: false, message: fr.characters.error };
  revalidatePath('/app/personnages');
  return { ok: true };
}
