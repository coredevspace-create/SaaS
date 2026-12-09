import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../supabase/types.ts';
import { RETENTION_DAYS, WARNING_DAYS, expiresAt, formatDate } from './regle.ts';
import { configure, envoyer } from '../email/envoyer.ts';

/**
 * LE BALAYAGE QUOTIDIEN DES 90 JOURS.
 *
 * Deux travaux indépendants, volontairement séparés : prévenir, et
 * supprimer. Si l'envoi d'emails tombe, la suppression continue — et
 * l'inverse aussi.
 *
 * Tout est écrit pour être REJOUABLE. Une tâche planifiée se rejoue : elle
 * double, elle reprend après un déploiement, on la déclenche à la main.
 * Chaque étape se termine par une marque en base (`files_expired_at`,
 * `expiry_warned_at`) et chaque requête exclut les lignes déjà marquées.
 * Une deuxième exécution ne fait donc rien, et ne renvoie aucun email.
 *
 * Le client est passé en paramètre plutôt que construit ici : les tests lui
 * donnent un faux, la route lui donne le client de service.
 */

export type Client = SupabaseClient<Database>;

/** Ce qu'un balayage a fait, pour le journal de la route et pour les tests. */
export interface Bilan {
  avertis: number;
  purges: number;
  fichiersSupprimes: number;
  /** Projets qu'il aurait fallu avertir, faute de fournisseur d'emails. */
  avertissementsEnAttente: number;
  erreurs: string[];
}

export const bilanVide = (): Bilan => ({
  avertis: 0,
  purges: 0,
  fichiersSupprimes: 0,
  avertissementsEnAttente: 0,
  erreurs: [],
});

const JOUR_MS = 86_400_000;

/** La date de création au-delà de laquelle un projet a dépassé sa rétention. */
export const seuilPurge = (now: Date) => new Date(now.getTime() - RETENTION_DAYS * JOUR_MS);

/**
 * La fenêtre d'avertissement, exprimée en dates de CRÉATION.
 *
 * Un projet doit être averti quand il lui reste 7 jours ou moins et qu'il
 * n'est pas déjà expiré. En dates de création : créé il y a plus de
 * (90 − 7) jours, et il y a moins de 90 jours.
 */
export const fenetreAvertissement = (now: Date) => ({
  debut: seuilPurge(now),
  fin: new Date(now.getTime() - (RETENTION_DAYS - WARNING_DAYS) * JOUR_MS),
});

const titre = (p: { title: string | null; idea: string }) =>
  p.title?.trim() || (p.idea.length > 60 ? p.idea.slice(0, 60).trimEnd() + '…' : p.idea);

/* ------------------------------------------------------------------ */
/*  1. Prévenir                                                       */
/* ------------------------------------------------------------------ */

export async function avertir(db: Client, now: Date = new Date(), bilan: Bilan = bilanVide()): Promise<Bilan> {
  const { debut, fin } = fenetreAvertissement(now);
  const { data, error } = await db
    .from('projects')
    .select('id, user_id, title, idea, created_at')
    .is('expiry_warned_at', null)
    .is('files_expired_at', null)
    .gt('created_at', debut.toISOString())
    .lte('created_at', fin.toISOString())
    .limit(500);
  if (error) {
    bilan.erreurs.push('lecture des projets à avertir : ' + error.message);
    return bilan;
  }
  if (!data?.length) return bilan;

  /* Sans fournisseur d'emails, on COMPTE et on s'arrête là. Rien n'est
     marqué : le jour où la clé arrive, ces projets seront avertis. En
     attendant, l'application affiche un bandeau sur chacun d'eux. Marquer
     « averti » sans avoir envoyé serait le pire des deux mondes — l'email ne
     partirait jamais et plus rien ne dirait qu'il manque. */
  if (!configure()) {
    bilan.avertissementsEnAttente = data.length;
    return bilan;
  }

  for (const p of data) {
    const email = await adresseDe(db, p.user_id);
    if (!email) {
      bilan.avertissementsEnAttente += 1;
      continue;
    }
    const date = formatDate(expiresAt(p.created_at));
    const res = await envoyer({
      to: email,
      subject: `Ta vidéo « ${titre(p)} » sera supprimée le ${date}`,
      text: [
        'Bonjour,',
        '',
        `La vidéo « ${titre(p)} » que tu as créée sur Storybloc sera supprimée le ${date}.`,
        `Les vidéos sont conservées ${RETENTION_DAYS} jours après leur création, puis leurs fichiers sont effacés.`,
        '',
        'Télécharge-la avant cette date :',
        `${process.env.NEXT_PUBLIC_SITE_URL ?? ''}/app/projets/${p.id}`,
        '',
        'Après cette date, l’histoire et son script resteront consultables dans ton espace ;',
        'seuls la vidéo, la voix et les aperçus disparaissent.',
        '',
        '— Storybloc',
      ].join('\n'),
    });
    if (!res.ok) {
      bilan.erreurs.push(`email ${p.id} : ${res.message}`);
      continue;
    }
    const { error: e2 } = await db.from('projects').update({ expiry_warned_at: now.toISOString() }).eq('id', p.id);
    if (e2) bilan.erreurs.push(`marquage averti ${p.id} : ${e2.message}`);
    else bilan.avertis += 1;
  }
  return bilan;
}

/** L'adresse d'un compte, lue dans `auth`. Jamais écrite dans le dépôt. */
async function adresseDe(db: Client, userId: string): Promise<string | null> {
  const admin = (
    db as unknown as {
      auth?: { admin?: { getUserById?: (id: string) => Promise<{ data: { user: { email?: string | null } | null } }> } };
    }
  ).auth?.admin;
  if (!admin?.getUserById) return null;
  try {
    const { data } = await admin.getUserById(userId);
    return data.user?.email ?? null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/*  2. Supprimer                                                      */
/* ------------------------------------------------------------------ */

/**
 * Les fichiers d'un projet, regroupés par bucket.
 *
 * Une référence est « bucket/chemin » (convention de lib/storage.ts). On
 * regroupe parce que l'API Storage supprime par bucket, et qu'un appel par
 * fichier sur quelques centaines de projets serait absurde. Les URL absolues
 * sont ignorées : elles ne désignent pas un objet de notre Storage.
 */
export function grouper(refs: (string | null | undefined)[]): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const ref of refs) {
    if (!ref || /^https?:\/\//.test(ref)) continue;
    const [bucket, ...rest] = ref.split('/');
    const chemin = rest.join('/');
    if (!bucket || !chemin) continue;
    const liste = m.get(bucket) ?? [];
    if (!liste.includes(chemin)) liste.push(chemin);
    m.set(bucket, liste);
  }
  return m;
}

export async function purger(db: Client, now: Date = new Date(), bilan: Bilan = bilanVide()): Promise<Bilan> {
  const { data, error } = await db
    .from('projects')
    .select('id')
    .is('files_expired_at', null)
    .lte('created_at', seuilPurge(now).toISOString())
    /* Lot borné : la fonction a 60 s. Ce qui dépasse est repris demain. */
    .limit(100);
  if (error) {
    bilan.erreurs.push('lecture des projets à purger : ' + error.message);
    return bilan;
  }
  if (!data?.length) return bilan;

  for (const p of data) {
    const [jobs, scripts, shots] = await Promise.all([
      db.from('render_jobs').select('id, output_url, srt_url, thumbnail_url').eq('project_id', p.id),
      db.from('scripts').select('id, audio_path').eq('project_id', p.id),
      db.from('shots').select('id, preview_url').eq('project_id', p.id),
    ]);

    const refs = [
      ...(jobs.data ?? []).flatMap((j) => [j.output_url, j.srt_url, j.thumbnail_url]),
      ...(scripts.data ?? []).map((s) => s.audio_path),
      ...(shots.data ?? []).map((s) => s.preview_url),
    ];

    let echec = false;
    for (const [bucket, chemins] of grouper(refs)) {
      const { error: e } = await db.storage.from(bucket).remove(chemins);
      if (e) {
        bilan.erreurs.push(`suppression ${bucket} (projet ${p.id}) : ${e.message}`);
        echec = true;
      } else {
        bilan.fichiersSupprimes += chemins.length;
      }
    }

    /* Un projet dont un fichier n'a pas pu être supprimé n'est PAS marqué :
       le balayage de demain réessaiera. Le marquer malgré l'échec laisserait
       un fichier orphelin que plus rien ne viendrait chercher. */
    if (echec) continue;

    /* Les colonnes sont vidées en même temps que les fichiers. Une URL qui
       pointe vers un objet supprimé produit un écran cassé ; une colonne
       nulle produit un écran qui dit « fichiers supprimés », ce qui est la
       vérité. */
    await Promise.all([
      db.from('render_jobs').update({ output_url: null, srt_url: null, thumbnail_url: null }).eq('project_id', p.id),
      db.from('scripts').update({ audio_path: null }).eq('project_id', p.id),
      db.from('shots').update({ preview_url: null }).eq('project_id', p.id),
    ]);

    const { error: e3 } = await db.from('projects').update({ files_expired_at: now.toISOString() }).eq('id', p.id);
    if (e3) bilan.erreurs.push(`marquage expiré ${p.id} : ${e3.message}`);
    else bilan.purges += 1;
  }
  return bilan;
}

/** Les deux travaux, dans l'ordre : prévenir d'abord, supprimer ensuite. */
export async function balayer(db: Client, now: Date = new Date()): Promise<Bilan> {
  const bilan = bilanVide();
  await avertir(db, now, bilan);
  await purger(db, now, bilan);
  return bilan;
}
