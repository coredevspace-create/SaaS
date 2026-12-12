'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ACCESSORIES, HAIRSTYLES, OUTFITS, VOICE_ID_RE } from '@storybloc/shared';
import { getViewer } from '@/lib/data/viewer';
import { createAdminClient } from '@/lib/supabase/admin';
import { isFixtureMode } from '@/lib/supabase/env';
import { TYPE_MIME, controler } from '@/lib/catalogue/image-regles';
import { AGES, GENRES } from '@/lib/catalogue/types';

/**
 * Administration de la bibliothèque de personnages.
 *
 * Comme pour les voix : toutes les actions commencent par `admin()`, et la
 * RLS (`is_admin()`) refuserait de toute façon l'écriture. Masquer un bouton
 * ne protège rien.
 */
async function admin() {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) throw new Error('réservé à l’administrateur');
  return viewer;
}

export type Echec = { ok: false; message: string };
export type Resultat = { ok: true } | Echec;

const APERCU: Echec = {
  ok: false,
  message: 'Mode aperçu : aucune écriture en base. Branche Supabase pour gérer le catalogue.',
};

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'couleur hex attendue, ex #e8b89b');

const reglages = z.object({
  skin: hex,
  hair: z.enum(HAIRSTYLES),
  hairColor: hex,
  outfitColor: hex,
  glasses: z.boolean(),
  outfit: z.enum(OUTFITS),
  accessory: z.enum(ACCESSORIES),
  lashes: z.boolean(),
  lipstick: z.boolean(),
});

const fiche = z.object({
  id: z.uuid().nullable(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Identifiant : minuscules, chiffres et tirets seulement.')
    .max(60),
  name: z.string().trim().min(1, 'Donne un nom par défaut.').max(24),
  gender: z.enum(GENRES),
  age_bracket: z.enum(AGES),
  style: reglages,
  voice: z.string().trim().regex(VOICE_ID_RE).nullable(),
});

/** Crée ou met à jour une fiche du catalogue. L'image se dépose à part. */
export async function enregistrerModele(raw: unknown): Promise<Resultat> {
  await admin();
  const parsed = fiche.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Fiche invalide.' };
  if (isFixtureMode()) return APERCU;
  const client = createAdminClient();
  if (!client) return { ok: false, message: 'Supabase n’est pas configuré.' };

  const { id, ...row } = parsed.data;
  if (id) {
    const { error } = await client.from('character_catalog').update(row).eq('id', id);
    if (error) return { ok: false, message: messageErreur(error) };
  } else {
    /* La position par défaut met la nouvelle fiche à la fin, pas au début :
       l'ordre existant a été choisi, on ne le bouscule pas. */
    const { data: dernier } = await client
      .from('character_catalog')
      .select('position')
      .order('position', { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error } = await client
      .from('character_catalog')
      .insert({ ...row, position: (dernier?.position ?? 0) + 1 });
    if (error) return { ok: false, message: messageErreur(error) };
  }
  revalidatePath('/admin/catalogue/personnages');
  revalidatePath('/app/personnages');
  return { ok: true };
}

function messageErreur(e: { code?: string; message: string }): string {
  return e.code === '23505'
    ? 'Cet identifiant est déjà pris par une autre fiche.'
    : 'Enregistrement refusé : ' + e.message;
}

/* ------------------------------------------------------------------ */
/*  L'image                                                            */
/* ------------------------------------------------------------------ */


/**
 * Dépose (ou remplace) l'illustration d'une fiche.
 *
 * Les vérifications sont faites sur les OCTETS, pas sur ce que le navigateur
 * déclare : `file.type` est une chaîne envoyée par le client, et un fichier
 * nommé `.webp` n'est pas un WebP. On lit l'en-tête, on en tire le format
 * réel et les dimensions, et on refuse tout ce qui n'est pas une image qu'on
 * sait lire — dont le format serait de toute façon inconnu du navigateur
 * d'en face.
 */
export async function deposerImage(id: string, form: FormData): Promise<Resultat> {
  await admin();
  if (!z.uuid().safeParse(id).success) return { ok: false, message: 'Fiche introuvable.' };
  const fichier = form.get('image');
  if (!(fichier instanceof File) || fichier.size === 0) return { ok: false, message: 'Choisis un fichier.' };
  if (isFixtureMode()) return APERCU;

  const octets = new Uint8Array(await fichier.arrayBuffer());
  const d = controler(octets, fichier.size);
  if (!d.ok) return d;

  const client = createAdminClient();
  if (!client) return { ok: false, message: 'Supabase n’est pas configuré.' };
  const { data: modele } = await client.from('character_catalog').select('slug').eq('id', id).maybeSingle();
  if (!modele) return { ok: false, message: 'Fiche introuvable.' };

  /* Le nom du fichier porte le slug : déposer une nouvelle image REMPLACE
     l'ancienne au lieu d'en accumuler douze versions dans le bucket. Le
     changement de format change l'extension, donc on nettoie l'ancienne. */
  const chemin = `personnages/${modele.slug}.${d.format === 'jpeg' ? 'jpg' : d.format}`;
  const envoi = await client.storage.from('catalogue').upload(chemin, octets, {
    contentType: TYPE_MIME[d.format]!,
    upsert: true,
    cacheControl: '604800',
  });
  if (envoi.error) return { ok: false, message: 'Dépôt refusé : ' + envoi.error.message };

  const anciennes = ['webp', 'png', 'jpg']
    .filter((e) => !chemin.endsWith('.' + e))
    .map((e) => `personnages/${modele.slug}.${e}`);
  await client.storage.from('catalogue').remove(anciennes);

  const { error } = await client
    .from('character_catalog')
    .update({ image_path: `catalogue/${chemin}` })
    .eq('id', id);
  if (error) return { ok: false, message: 'Enregistrement refusé : ' + error.message };

  revalidatePath('/admin/catalogue/personnages');
  revalidatePath('/app/personnages');
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/*  Activer, ordonner, supprimer                                       */
/* ------------------------------------------------------------------ */

export async function basculerActif(id: string, active: boolean): Promise<Resultat> {
  await admin();
  if (!z.uuid().safeParse(id).success) return { ok: false, message: 'Fiche introuvable.' };
  if (isFixtureMode()) return APERCU;
  const client = createAdminClient();
  if (!client) return { ok: false, message: 'Supabase n’est pas configuré.' };
  const { error } = await client.from('character_catalog').update({ active }).eq('id', id);
  /* 23514 : la contrainte « une fiche active a une image ». On traduit, parce
     que « violates check constraint » n'apprend rien à personne. */
  if (error) {
    return {
      ok: false,
      message: error.code === '23514' ? 'Dépose d’abord son image : une fiche sans illustration ne peut pas être publiée.' : 'Refusé : ' + error.message,
    };
  }
  revalidatePath('/admin/catalogue/personnages');
  revalidatePath('/app/personnages');
  return { ok: true };
}

/**
 * Monte ou descend une fiche d'un cran, en échangeant sa position avec sa
 * voisine. Deux écritures plutôt qu'une renumérotation complète : si la
 * seconde échoue, deux fiches partagent une position, ce que l'ordre
 * secondaire (`created_at`) départage. Une renumérotation interrompue
 * laisserait, elle, la moitié de la liste dans le désordre.
 */
export async function deplacer(id: string, sens: 'haut' | 'bas'): Promise<Resultat> {
  await admin();
  if (!z.uuid().safeParse(id).success) return { ok: false, message: 'Fiche introuvable.' };
  if (isFixtureMode()) return APERCU;
  const client = createAdminClient();
  if (!client) return { ok: false, message: 'Supabase n’est pas configuré.' };

  const { data: toutes } = await client
    .from('character_catalog')
    .select('id, position')
    .order('position')
    .order('created_at');
  if (!toutes?.length) return { ok: false, message: 'Fiche introuvable.' };

  const i = toutes.findIndex((m) => m.id === id);
  const j = sens === 'haut' ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= toutes.length) return { ok: true }; // déjà en bout de liste

  const a = toutes[i]!;
  const b = toutes[j]!;
  /* Deux fiches peuvent partager une position (import, égalité) : dans ce cas
     l'échange ne changerait rien. On décale alors d'un cran franc. */
  const posA = a.position === b.position ? (sens === 'haut' ? b.position - 1 : b.position + 1) : b.position;
  await client.from('character_catalog').update({ position: posA }).eq('id', a.id);
  if (a.position !== b.position) {
    await client.from('character_catalog').update({ position: a.position }).eq('id', b.id);
  }
  revalidatePath('/admin/catalogue/personnages');
  revalidatePath('/app/personnages');
  return { ok: true };
}

/**
 * Supprime une fiche du catalogue.
 *
 * Les personnages déjà créés à partir d'elle ne sont PAS supprimés : la clé
 * étrangère est en `on delete set null`, et leurs réglages ont été recopiés
 * au moment du choix. Quelqu'un qui a nommé son personnage « Moi » le garde,
 * avec son apparence, même si le modèle quitte le catalogue.
 */
export async function supprimerModele(id: string): Promise<Resultat> {
  await admin();
  if (!z.uuid().safeParse(id).success) return { ok: false, message: 'Fiche introuvable.' };
  if (isFixtureMode()) return APERCU;
  const client = createAdminClient();
  if (!client) return { ok: false, message: 'Supabase n’est pas configuré.' };

  const { data: modele } = await client.from('character_catalog').select('slug').eq('id', id).maybeSingle();
  const { error } = await client.from('character_catalog').delete().eq('id', id);
  if (error) return { ok: false, message: 'Suppression refusée : ' + error.message };
  /* L'image part avec la fiche : la garder ne servirait qu'à occuper le
     bucket, puisque plus rien ne la désigne. */
  if (modele) {
    await client.storage.from('catalogue').remove(['webp', 'png', 'jpg'].map((e) => `personnages/${modele.slug}.${e}`));
  }
  revalidatePath('/admin/catalogue/personnages');
  revalidatePath('/app/personnages');
  return { ok: true };
}
