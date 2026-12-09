'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { VOICE_ID_RE, characterStyleSchema } from '@storybloc/shared';
import { getViewer } from '@/lib/data/viewer';
import { voixActive } from '@/lib/data/voices';
import { produireFiche } from '@/lib/characters/fiche';
import { deduireParametres } from '@/lib/characters/deduire';
import { DESCRIPTION_MAX, DESCRIPTION_MIN } from '@/lib/characters/style';
import { moderer } from '@/lib/moderation';
import { CHARACTER_LIMIT } from '@/lib/pricing';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { isFixtureMode } from '@/lib/supabase/env';
import { listerImages } from '@/lib/data/characters';
import { signedUrl } from '@/lib/storage';
import type { Historique } from '@/lib/characters/types';
import { fr, t } from '@/messages/fr';

export type CharacterResult = { ok: true; fixture?: boolean } | { ok: false; message: string };

const description = z
  .string()
  .trim()
  .min(DESCRIPTION_MIN, 'Décris ton personnage en quelques mots.')
  .max(DESCRIPTION_MAX, `Description trop longue (${DESCRIPTION_MAX} caractères maximum).`);

const input = z.object({
  id: z.uuid().nullable(),
  style: characterStyleSchema,
  /** Null = le personnage n'a pas (ou plus) de description écrite. */
  description: description.nullable(),
  /** Null = pas de voix attribuée ; la voix du projet sera utilisée. */
  voice: z.string().trim().regex(VOICE_ID_RE).nullable(),
});

/**
 * Crée ou modifie un personnage récurrent.
 *
 * Les six paramètres de style restent la SOURCE DE VÉRITÉ du rendu : c'est
 * eux que le moteur dessine. La description et l'image de fiche s'ajoutent à
 * côté, elles ne les remplacent pas (cf. docs/personnages-images.md).
 *
 * La description passe par le filtre de modération ici aussi, et pas
 * seulement avant une génération d'image : rien n'oblige l'utilisateur à
 * générer une image, et un texte interdit ne doit pas pouvoir s'installer
 * dans la base par la porte « j'enregistre sans générer ».
 */
export async function saveCharacter(raw: unknown): Promise<CharacterResult> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? fr.characters.error };
  const { id, style, description: desc, voice } = parsed.data;

  if (voice && !(await voixActive(voice))) {
    return { ok: false, message: 'Cette voix n’est plus disponible. Choisis-en une autre.' };
  }
  if (isFixtureMode()) return { ok: true, fixture: true };

  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: fr.app.errorText };

  if (desc) {
    const verdict = await moderer(desc, 'character');
    if (!verdict.ok) return { ok: false, message: verdict.message };
  }

  const supabase = await createClient();
  const row = {
    name: style.name,
    skin: style.skin,
    hair: style.hair,
    hair_color: style.hairColor,
    outfit_color: style.outfitColor,
    glasses: style.glasses,
    description: desc,
    voice,
  };

  if (id) {
    const { error } = await supabase.from('characters').update(row).eq('id', id);
    if (error) return { ok: false, message: error.code === '23505' ? fr.characters.duplicate : fr.characters.error };
  } else {
    const limit = CHARACTER_LIMIT[viewer.plan];
    const { count } = await supabase.from('characters').select('id', { count: 'exact', head: true });
    if ((count ?? 0) >= limit) return { ok: false, message: t(fr.characters.limitReached, { n: limit }) };
    const { error } = await supabase.from('characters').insert({ ...row, user_id: viewer.id });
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

/**
 * Propose des paramètres 3D à partir d'une description, SANS rien
 * enregistrer. L'écran les applique aux pastilles, l'utilisateur les voit et
 * peut les changer avant d'enregistrer. Un échec n'est pas une erreur : on
 * renvoie null et les pastilles ne bougent pas.
 */
export type SuggestionResult =
  | { ok: true; style: Omit<z.infer<typeof characterStyleSchema>, 'name'> }
  | { ok: false; message: string };

export async function suggererStyle(desc: unknown): Promise<SuggestionResult> {
  const parsed = description.safeParse(desc);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? fr.characters.error };
  /* En aperçu on le DIT, au lieu de laisser croire que la lecture a échoué :
     il n'y a aucun modèle branché sur ce serveur. */
  if (isFixtureMode()) return { ok: false, message: fr.characters.sheetPreview };
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: fr.app.errorText };
  const verdict = await moderer(parsed.data, 'character');
  if (!verdict.ok) return { ok: false, message: verdict.message };
  const p = await deduireParametres(parsed.data);
  return p ? { ok: true, style: p } : { ok: false, message: fr.characters.suggestFailed };
}

export type FicheResult =
  | { ok: true; image: string }
  | { ok: false; message: string };

const ficheInput = z.object({
  id: z.uuid(),
  instruction: z.string().trim().max(300).optional(),
});

/**
 * Génère (ou retouche) l'image de fiche d'un personnage ENREGISTRÉ.
 *
 * Pourquoi « enregistré » : l'image vit dans un dossier nommé par
 * l'identifiant du personnage, et son historique y est rattaché. Générer
 * avant d'enregistrer obligerait à déplacer des fichiers après coup, pour
 * gagner un clic.
 *
 * Une retouche part de l'image COURANTE, qui est renvoyée au modèle. Sans
 * image courante, l'instruction est ignorée et on fait une première
 * génération — plutôt que de refuser un bouton sur lequel on vient de
 * cliquer.
 */
export async function genererFiche(raw: unknown): Promise<FicheResult> {
  const parsed = ficheInput.safeParse(raw);
  if (!parsed.success) return { ok: false, message: fr.characters.error };
  const { id, instruction } = parsed.data;

  if (isFixtureMode()) {
    return { ok: false, message: fr.characters.sheetPreview };
  }

  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: fr.app.errorText };

  const supabase = await createClient();
  /* Lecture sous RLS : si la ligne n'est pas à lui, elle n'existe pas pour
     lui, et on n'a pas eu besoin de comparer un user_id à la main. */
  const { data: perso } = await supabase
    .from('characters')
    .select('id, name, description, image_path')
    .eq('id', id)
    .maybeSingle();
  if (!perso) return { ok: false, message: fr.characters.error };
  if (!perso.description?.trim()) return { ok: false, message: fr.characters.sheetNeedsDescription };

  /* L'image courante, pour une retouche. On la retélécharge au lieu de la
     garder en session : une URL signée expire, et un navigateur qui renvoie
     des octets n'est pas une source de confiance. */
  let source: { donnees: Buffer; mime: string } | undefined;
  if (instruction && perso.image_path) {
    const admin = createAdminClient();
    const [bucket, ...rest] = perso.image_path.split('/');
    const telecharge = admin ? await admin.storage.from(bucket!).download(rest.join('/')) : null;
    if (telecharge?.data) {
      source = {
        donnees: Buffer.from(await telecharge.data.arrayBuffer()),
        mime: telecharge.data.type || 'image/png',
      };
    }
  }

  const res = await produireFiche({
    userId: viewer.id,
    plan: viewer.plan,
    characterId: perso.id,
    description: perso.description,
    instruction: source ? instruction : undefined,
    source,
  });
  if (!res.ok) return { ok: false, message: res.message };

  /* Enregistrement sous l'identité de l'utilisateur : l'historique et la
     fiche sont SES données, la RLS doit continuer de s'appliquer. */
  await supabase.from('character_images').insert({
    character_id: perso.id,
    user_id: viewer.id,
    path: res.chemin,
    prompt: res.prompt,
    instruction: source ? (instruction ?? null) : null,
    model: res.modele,
    style_version: res.styleVersion,
  });
  const { error } = await supabase.from('characters').update({ image_path: res.chemin }).eq('id', perso.id);
  if (error) return { ok: false, message: fr.characters.error };

  const url = await signedUrl(res.chemin);
  revalidatePath('/app/personnages');
  return url ? { ok: true, image: url } : { ok: false, message: fr.characters.error };
}

/**
 * Remet en avant une image déjà produite. Aucun appel payant : c'est
 * exactement la raison pour laquelle l'historique existe.
 */
export async function choisirImage(raw: unknown): Promise<FicheResult> {
  const parsed = z.object({ id: z.uuid(), imageId: z.uuid() }).safeParse(raw);
  if (!parsed.success) return { ok: false, message: fr.characters.error };
  if (isFixtureMode()) return { ok: false, message: fr.characters.sheetPreview };
  const supabase = await createClient();
  const { data: image } = await supabase
    .from('character_images')
    .select('path, character_id')
    .eq('id', parsed.data.imageId)
    .eq('character_id', parsed.data.id)
    .maybeSingle();
  if (!image) return { ok: false, message: fr.characters.error };
  const { error } = await supabase.from('characters').update({ image_path: image.path }).eq('id', parsed.data.id);
  if (error) return { ok: false, message: fr.characters.error };
  const url = await signedUrl(image.path);
  revalidatePath('/app/personnages');
  return url ? { ok: true, image: url } : { ok: false, message: fr.characters.error };
}

/**
 * L'historique des images d'un personnage, pour le panneau de la fiche.
 * Chargé à la demande : la liste des personnages n'a pas besoin de porter
 * douze URL signées par carte.
 */
export async function historique(id: string): Promise<Historique[]> {
  if (!z.uuid().safeParse(id).success) return [];
  return listerImages(id);
}
