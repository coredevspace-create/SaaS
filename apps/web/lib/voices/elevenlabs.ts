import 'server-only';

/**
 * Le peu d'ElevenLabs dont l'application web a besoin.
 *
 * Le worker a déjà son propre client (apps/worker/src/voice.ts) : lui
 * synthétise la narration d'un projet, avec les timings mot à mot. Ici, on ne
 * fait que deux choses, et seulement depuis l'administration :
 *
 *   1. VÉRIFIER qu'un identifiant collé par l'admin existe vraiment, et en
 *      rapporter le nom, le genre et l'âge. Sans cette vérification, une
 *      faute de frappe ne se verrait qu'au premier rendu raté d'un client ;
 *   2. SYNTHÉTISER l'échantillon d'écoute, UNE SEULE FOIS par voix. Le
 *      fichier part ensuite dans Supabase Storage et c'est lui qu'on écoute.
 *      Écouter une voix ne coûte donc rien — sans cela, une page de sélection
 *      avec douze voix et quelques visiteurs curieux devient une facture.
 *
 * LES ERREURS SONT DES VALEURS, pas des exceptions. Chaque appel rend un
 * `Resultat` dont le code dit quoi afficher : une clé absente, une voix
 * supprimée chez ElevenLabs et un quota dépassé n'appellent pas la même
 * phrase, et « une erreur est survenue » n'aide personne à s'en sortir.
 */

export const BASE_URL = process.env.ELEVENLABS_BASE_URL?.trim() || 'https://api.elevenlabs.io';

/**
 * Le modèle de synthèse des échantillons. Le même que le pipeline par défaut
 * (apps/worker/src/voice.ts) : l'échantillon doit ressembler à ce que le
 * client entendra, sinon il ne sert à rien.
 */
export const SAMPLE_MODEL = process.env.STORYBLOC_VOICE_MODEL?.trim() || 'eleven_multilingual_v2';

/**
 * La phrase de l'échantillon. LA MÊME POUR TOUTES LES VOIX — c'est ce qui
 * permet de les comparer : à phrase différente, on compare les textes, pas
 * les voix.
 *
 * Elle est écrite pour durer une dizaine de secondes, dans le ton du produit,
 * et elle ne promet rien. Sa valeur est stockée avec chaque échantillon
 * (`voices.sample_text`) : si on la change un jour, on saura quelles voix ont
 * été enregistrées avec l'ancienne.
 */
export const PHRASE_ECHANTILLON =
  "Bonjour ! Ici, je raconte des histoires en vidéo. Une idée au départ, une voix pour la porter, et tout le reste suit. C'est peut-être moi qui raconterai la tienne.";

/** Le genre et l'âge tels que le produit les montre. Miroir des énumérations SQL. */
import type { Age, Genre } from './types';

export type { Age, Genre } from './types';

export interface VoixDistante {
  elevenlabsId: string;
  nom: string;
  genre: Genre;
  age: Age;
  description: string | null;
  langue: string;
}

export type CodeErreur =
  /** Pas de clé, ou clé refusée. */
  | 'cle'
  /** L'identifiant n'existe pas (ou plus) chez ElevenLabs. */
  | 'introuvable'
  /** Crédits de synthèse épuisés sur le compte ElevenLabs. */
  | 'quota'
  /** Trop d'appels en peu de temps. */
  | 'limite'
  /** La requête n'est pas partie : réseau, DNS, proxy. */
  | 'reseau'
  /** Tout le reste, avec le code HTTP dans le message. */
  | 'http';

export type Resultat<T> = { ok: true; valeur: T } | { ok: false; code: CodeErreur; message: string };

/* ---------------------------------------------------------------------------
 * Traductions des étiquettes ElevenLabs.
 *
 * `labels.gender` vaut male | female | neutral, `labels.age` vaut young |
 * middle_aged | old (relevé sur l'API le 8 décembre 2026). Une valeur
 * inconnue ne fait PAS échouer l'ajout : elle retombe sur « neutre » et
 * « adulte », et l'admin corrige dans le formulaire. Une voix refusée pour
 * une étiquette inattendue serait un obstacle sans raison.
 * ------------------------------------------------------------------------- */
const GENRE_FR: Record<string, Genre> = { male: 'homme', female: 'femme', neutral: 'neutre', 'non-binary': 'neutre' };
const AGE_FR: Record<string, Age> = { young: 'jeune', middle_aged: 'adulte', 'middle aged': 'adulte', old: 'age' };

/** Les en-têtes. En session cloud un proxy injecte la clé ; en production elle vient de l'environnement. */
function entetes(extra: Record<string, string> = {}): Record<string, string> {
  const cle = process.env.ELEVENLABS_API_KEY?.trim();
  return { ...(cle ? { 'xi-api-key': cle } : {}), ...extra };
}

/**
 * Vrai si la variable d'environnement est posée.
 *
 * Sert UNIQUEMENT à afficher un avertissement dans l'administration. On ne
 * s'en sert jamais pour court-circuiter un appel : certains environnements
 * (la session de développement en nuage) injectent la clé dans le proxy sans
 * que la variable existe, et refuser d'appeler ferait croire à une panne.
 */
export const cleConfiguree = () => Boolean(process.env.ELEVENLABS_API_KEY?.trim());

/** Traduit un code HTTP en code d'erreur et en phrase affichable. */
async function echec(res: Response): Promise<{ ok: false; code: CodeErreur; message: string }> {
  const corps = await res.text().catch(() => '');
  const extrait = corps.slice(0, 300);
  /* ElevenLabs renvoie 401 aussi bien pour une clé absente que pour une clé
     refusée, et le message détaillé est dans le corps. On ne cherche pas à
     distinguer les deux : la réponse de l'administrateur est la même. */
  if (res.status === 401 || res.status === 403) {
    return { ok: false, code: 'cle', message: `ElevenLabs refuse la clé (HTTP ${res.status}). ${extrait}` };
  }
  /* Relevé en appelant l'API le 2026-12-08 : un identifiant inconnu ne donne
     PAS un 404, mais un 400 portant `voice_not_found` dans le corps. On se fie
     donc au corps autant qu'au code, sinon l'admin lit « HTTP 400 » là où il
     faut lire « cette voix n'existe pas ». */
  if (res.status === 404 || /voice_not_found|not_found/i.test(extrait)) {
    return { ok: false, code: 'introuvable', message: 'Cette voix n’existe pas chez ElevenLabs. Vérifie l’identifiant.' };
  }
  if (res.status === 429) return { ok: false, code: 'limite', message: 'Trop d’appels à ElevenLabs en peu de temps.' };
  /* 402 : plus de crédits. ElevenLabs renvoie aussi 400 avec
     `quota_exceeded` dans le corps selon les points d'entrée — d'où la
     recherche dans le texte, en plus du code. */
  if (res.status === 402 || /quota/i.test(extrait)) {
    return { ok: false, code: 'quota', message: 'Les crédits de synthèse ElevenLabs sont épuisés.' };
  }
  return { ok: false, code: 'http', message: `ElevenLabs : HTTP ${res.status}. ${extrait}` };
}

/** Un appel réseau qui ne jette pas : une panne de DNS est un résultat, pas un crash. */
async function appeler(url: string, init: RequestInit): Promise<Resultat<Response>> {
  try {
    const res = await fetch(url, init);
    if (!res.ok) return await echec(res);
    return { ok: true, valeur: res };
  } catch (e) {
    return { ok: false, code: 'reseau', message: `ElevenLabs injoignable : ${(e as Error).message}` };
  }
}

/**
 * Lit une voix chez ElevenLabs. Appelée quand l'admin colle un identifiant :
 * c'est la vérification qui remplace la confiance.
 */
export async function lireVoix(elevenlabsId: string): Promise<Resultat<VoixDistante>> {
  const id = elevenlabsId.trim();
  if (!id) return { ok: false, code: 'introuvable', message: 'Aucun identifiant fourni.' };

  const r = await appeler(`${BASE_URL}/v1/voices/${encodeURIComponent(id)}`, {
    headers: entetes({ accept: 'application/json' }),
    cache: 'no-store',
  });
  if (!r.ok) return r;

  const j = (await r.valeur.json()) as {
    voice_id?: string;
    name?: string;
    description?: string | null;
    labels?: Record<string, string> | null;
  };
  const labels = j.labels ?? {};
  return {
    ok: true,
    valeur: {
      elevenlabsId: j.voice_id ?? id,
      nom: j.name?.trim() || id,
      genre: GENRE_FR[labels.gender ?? ''] ?? 'neutre',
      age: AGE_FR[labels.age ?? ''] ?? 'adulte',
      /* La description d'ElevenLabs est en anglais et finit souvent par un
         retour à la ligne. On la nettoie et on la propose à l'admin, qui la
         réécrit : c'est un point de départ, pas un texte à publier tel quel. */
      description: j.description?.trim().replace(/\s+/g, ' ') || null,
      langue: labels.language?.trim() || 'fr',
    },
  };
}

export interface Synthese {
  audio: Buffer;
  /** Unité de facturation d'ElevenLabs, pour `api_usage`. */
  caracteres: number;
  modele: string;
}

/**
 * Synthétise un texte avec une voix. Sert à l'échantillon, et à rien d'autre
 * côté web : la narration des projets passe par le worker.
 */
export async function synthetiser(
  elevenlabsId: string,
  texte: string,
  modele = SAMPLE_MODEL,
): Promise<Resultat<Synthese>> {
  const r = await appeler(
    `${BASE_URL}/v1/text-to-speech/${encodeURIComponent(elevenlabsId)}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: entetes({ 'Content-Type': 'application/json', accept: 'audio/mpeg' }),
      body: JSON.stringify({
        text: texte,
        model_id: modele,
        /* Les mêmes réglages que le pipeline (apps/worker/src/voice.ts) :
           un échantillon enregistré avec d'autres réglages ne dirait pas la
           vérité sur ce que le client obtiendra. */
        voice_settings: { stability: 0.45, similarity_boost: 0.75, style: 0.25 },
      }),
      cache: 'no-store',
    },
  );
  if (!r.ok) return r;

  const audio = Buffer.from(await r.valeur.arrayBuffer());
  if (audio.byteLength === 0) {
    return { ok: false, code: 'http', message: 'ElevenLabs a répondu un fichier vide.' };
  }
  return { ok: true, valeur: { audio, caracteres: texte.length, modele } };
}

/**
 * Coût estimé d'une synthèse, en euros, pour `api_usage`.
 *
 * Les deux constantes sont les mêmes que celles du worker
 * (apps/worker/src/config.ts) et restent surchargeables par l'environnement :
 * le prix au caractère dépend du palier ElevenLabs souscrit, et la facture
 * fait foi. Ce n'est qu'une estimation, et elle est écrite comme telle.
 */
export const USD_PAR_CARACTERE = Number(process.env.STORYBLOC_VOICE_USD_PER_CHAR?.trim() || '0.000165');
export const EUR_PAR_USD = Number(process.env.STORYBLOC_EUR_PER_USD?.trim() || '0.92');
export const coutEur = (caracteres: number) => caracteres * USD_PAR_CARACTERE * EUR_PAR_USD;
