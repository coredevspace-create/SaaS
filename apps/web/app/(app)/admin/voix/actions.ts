'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getViewer } from '@/lib/data/viewer';
import { createAdminClient } from '@/lib/supabase/admin';
import { isFixtureMode } from '@/lib/supabase/env';
import {
  PHRASE_ECHANTILLON,
  SAMPLE_MODEL,
  coutEur,
  lireVoix,
  synthetiser,
  type Age,
  type Genre,
} from '@/lib/voices/elevenlabs';

/**
 * Administration des voix.
 *
 * TOUTES les actions commencent par `admin()`. Masquer un bouton ne protège
 * rien : la décision se prend ici, et la RLS (`is_admin()`) refuserait de
 * toute façon l'écriture. On ne compte pas sur une seule barrière.
 *
 * En mode aperçu (STORYBLOC_FIXTURES=1) rien n'est écrit : les actions
 * rendent un refus explicite plutôt que de faire semblant d'avoir enregistré.
 * Un faux succès dans une démonstration est un mensonge qu'on découvre en
 * production.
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
  message: 'Mode aperçu : aucune écriture en base. Branche Supabase pour gérer les voix.',
};

function base() {
  const client = createAdminClient();
  return client;
}

/* ------------------------------------------------------------------ */
/*  1. Vérifier un identifiant collé par l'admin                       */
/* ------------------------------------------------------------------ */

export interface Trouvee {
  elevenlabsId: string;
  nom: string;
  genre: Genre;
  age: Age;
  description: string | null;
  langue: string;
  /** Vrai si cette voix est DÉJÀ dans le catalogue. */
  deja: boolean;
}

export type Verification = { ok: true; voix: Trouvee } | Echec;

/**
 * Demande à ElevenLabs si cet identifiant existe, et en rapporte les
 * informations. N'écrit rien : l'admin vérifie et corrige avant d'ajouter.
 *
 * C'est la seule chose qui sépare un catalogue juste d'une faute de frappe
 * découverte au premier rendu raté d'un client.
 */
export async function verifier(entree: string): Promise<Verification> {
  await admin();
  /* On accepte un identifiant collé seul ou une URL de la bibliothèque
     ElevenLabs : l'admin copie ce qu'il a sous la main, pas ce qui nous
     arrange. Un identifiant ElevenLabs est une suite de lettres et de
     chiffres ; on prend le dernier segment non vide. */
  const brut = String(entree ?? '').trim();
  const id = brut.split(/[/?#]/).filter(Boolean).pop() ?? '';
  if (!/^[A-Za-z0-9]{10,}$/.test(id)) {
    return { ok: false, message: 'Identifiant invalide. Colle l’identifiant de la voix, ou son lien ElevenLabs.' };
  }

  const r = await lireVoix(id);
  if (!r.ok) return { ok: false, message: r.message };

  const client = base();
  let deja = false;
  if (client) {
    const { data } = await client.from('voices').select('id').eq('elevenlabs_id', r.valeur.elevenlabsId).maybeSingle();
    deja = Boolean(data);
  }
  return { ok: true, voix: { ...r.valeur, deja } };
}

/* ------------------------------------------------------------------ */
/*  2. Ajouter / modifier                                              */
/* ------------------------------------------------------------------ */

const schema = z.object({
  elevenlabsId: z.string().trim().min(10, 'Identifiant manquant.'),
  nom: z.string().trim().min(1, 'Le nom est obligatoire.').max(60, 'Nom trop long.'),
  genre: z.enum(['homme', 'femme', 'neutre']),
  age: z.enum(['jeune', 'adulte', 'age']),
  description: z.string().trim().max(160, 'Description trop longue (160 caractères).').optional().or(z.literal('')),
  langue: z.string().trim().min(2).max(8).default('fr'),
});

const champs = (raw: unknown) => schema.safeParse(raw);

/**
 * Ajoute une voix au catalogue. L'identifiant a déjà été vérifié par
 * `verifier()`, mais on le revérifie ICI : entre la vérification et
 * l'enregistrement, l'admin a pu modifier le champ, et rien n'oblige
 * l'interface à être honnête.
 */
export async function ajouter(raw: unknown): Promise<Resultat> {
  await admin();
  if (isFixtureMode()) return APERCU;
  const v = champs(raw);
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? 'Formulaire invalide.' };

  const client = base();
  if (!client) return { ok: false, message: 'Supabase n’est pas configuré.' };

  const distante = await lireVoix(v.data.elevenlabsId);
  if (!distante.ok) return { ok: false, message: distante.message };

  /* La position : à la fin de la liste. Un `max(position) + 1` lu puis écrit
     n'est pas atomique, mais deux ajouts simultanés par le même
     administrateur n'arrivent pas — et le pire cas est deux voix à la même
     position, que l'ordre secondaire (created_at) départage. */
  const { data: derniere } = await client
    .from('voices')
    .select('position')
    .order('position', { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await client.from('voices').insert({
    elevenlabs_id: distante.valeur.elevenlabsId,
    name: v.data.nom,
    gender: v.data.genre,
    age_bracket: v.data.age,
    description: v.data.description?.trim() || null,
    language: v.data.langue,
    position: (derniere?.position ?? -1) + 1,
    active: true,
  });
  if (error) {
    if (error.code === '23505') return { ok: false, message: 'Cette voix est déjà dans le catalogue.' };
    return { ok: false, message: 'Enregistrement refusé : ' + error.message };
  }
  revalidatePath('/admin/voix');
  return { ok: true };
}

/** Modifie le nom, le genre, l'âge ou la description d'une voix déjà au catalogue. */
export async function modifier(id: string, raw: unknown): Promise<Resultat> {
  await admin();
  if (isFixtureMode()) return APERCU;
  const v = champs(raw);
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? 'Formulaire invalide.' };

  const client = base();
  if (!client) return { ok: false, message: 'Supabase n’est pas configuré.' };

  const { error } = await client
    .from('voices')
    .update({
      name: v.data.nom,
      gender: v.data.genre,
      age_bracket: v.data.age,
      description: v.data.description?.trim() || null,
      language: v.data.langue,
    })
    .eq('id', id);
  if (error) return { ok: false, message: 'Modification refusée : ' + error.message };
  revalidatePath('/admin/voix');
  return { ok: true };
}

/**
 * Active ou désactive une voix.
 *
 * Une voix désactivée disparaît du choix des créateurs mais RESTE en base :
 * les projets déjà faits avec elle gardent une référence qui veut dire
 * quelque chose, et on peut la rallumer.
 */
export async function basculer(id: string, active: boolean): Promise<Resultat> {
  await admin();
  if (isFixtureMode()) return APERCU;
  const client = base();
  if (!client) return { ok: false, message: 'Supabase n’est pas configuré.' };
  const { error } = await client.from('voices').update({ active }).eq('id', id);
  if (error) return { ok: false, message: 'Changement refusé : ' + error.message };
  revalidatePath('/admin/voix');
  return { ok: true };
}

/**
 * Déplace une voix d'un cran dans la liste.
 *
 * On échange les deux positions plutôt que de renuméroter toute la liste :
 * deux écritures au lieu de N, et l'ordre des autres voix ne bouge pas.
 */
export async function deplacer(id: string, sens: 'haut' | 'bas'): Promise<Resultat> {
  await admin();
  if (isFixtureMode()) return APERCU;
  const client = base();
  if (!client) return { ok: false, message: 'Supabase n’est pas configuré.' };

  const { data: toutes, error } = await client
    .from('voices')
    .select('id, position')
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });
  if (error || !toutes) return { ok: false, message: 'Liste illisible.' };

  const i = toutes.findIndex((v) => v.id === id);
  const j = sens === 'haut' ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= toutes.length) return { ok: true }; // déjà au bout : rien à faire

  const a = toutes[i]!;
  const b = toutes[j]!;
  /* Les positions peuvent être égales (voir `ajouter`) : on force alors un
     écart, sinon l'échange ne changerait rien. */
  const pa = a.position;
  const pb = b.position === pa ? pa + (sens === 'haut' ? -1 : 1) : b.position;

  const r1 = await client.from('voices').update({ position: pb }).eq('id', a.id);
  const r2 = await client.from('voices').update({ position: pa }).eq('id', b.id);
  if (r1.error || r2.error) return { ok: false, message: 'Réordonnancement refusé.' };
  revalidatePath('/admin/voix');
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/*  3. L'échantillon                                                   */
/* ------------------------------------------------------------------ */

/**
 * Génère l'échantillon d'écoute d'une voix, UNE FOIS.
 *
 * Le fichier part dans le bucket public `voice-samples` et son chemin est
 * enregistré. À partir de là, écouter cette voix ne coûte plus rien : c'est
 * tout l'intérêt. L'action refuse de regénérer un échantillon existant sauf
 * si on le lui demande explicitement (`remplacer`), parce qu'un bouton qui
 * rappelle l'API à chaque clic finit par se voir sur la facture.
 *
 * L'appel est enregistré dans `api_usage` : caractères envoyés et coût
 * estimé. C'est la seule façon de savoir, en fin de mois, ce que la
 * constitution du catalogue a coûté.
 */
export async function genererEchantillon(id: string, remplacer = false): Promise<Resultat> {
  const viewer = await admin();
  if (isFixtureMode()) return APERCU;
  const client = base();
  if (!client) return { ok: false, message: 'Supabase n’est pas configuré.' };

  const { data: voix } = await client
    .from('voices')
    .select('id, elevenlabs_id, sample_path')
    .eq('id', id)
    .maybeSingle();
  if (!voix) return { ok: false, message: 'Voix introuvable.' };
  if (voix.sample_path && !remplacer) return { ok: true };

  const synth = await synthetiser(voix.elevenlabs_id, PHRASE_ECHANTILLON);
  if (!synth.ok) return { ok: false, message: synth.message };

  /* Le nom du fichier porte l'identifiant ElevenLabs et rien d'autre : on
     remplace proprement un échantillon régénéré, sans laisser traîner
     l'ancien dans le bucket. */
  const chemin = `${voix.elevenlabs_id}.mp3`;
  const envoi = await client.storage
    .from('voice-samples')
    .upload(chemin, synth.valeur.audio, { contentType: 'audio/mpeg', upsert: true });
  if (envoi.error) return { ok: false, message: 'Dépôt du fichier refusé : ' + envoi.error.message };

  const { error } = await client
    .from('voices')
    .update({
      sample_path: `voice-samples/${chemin}`,
      sample_text: PHRASE_ECHANTILLON,
      sample_model: synth.valeur.modele,
      sample_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) return { ok: false, message: 'Enregistrement refusé : ' + error.message };

  /* L'appel est tracé, même s'il a servi à l'administration et pas à un
     client : il a été facturé par ElevenLabs comme les autres. */
  await client.from('api_usage').insert({
    user_id: viewer.id,
    provider: 'elevenlabs',
    model: `${synth.valeur.modele} (échantillon)`,
    units: synth.valeur.caracteres,
    cost_eur: Number(coutEur(synth.valeur.caracteres).toFixed(5)),
  });

  revalidatePath('/admin/voix');
  return { ok: true };
}

/** Le modèle et la phrase utilisés, pour les afficher dans l'administration. */
export async function reglagesEchantillon() {
  await admin();
  return { modele: SAMPLE_MODEL, phrase: PHRASE_ECHANTILLON };
}
