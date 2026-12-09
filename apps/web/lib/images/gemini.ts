import 'server-only';

/**
 * GÉNÉRATION D'IMAGES — API Gemini.
 *
 * Mêmes principes que le client ElevenLabs (lib/voices/elevenlabs.ts) :
 * les erreurs sont des VALEURS, pas des exceptions, et chacune porte un
 * message destiné à l'utilisateur. Une panne de quota ne doit pas produire
 * une trace de pile dans un écran de création.
 *
 * RELEVÉ SUR LA DOCUMENTATION GOOGLE LE 9 DÉCEMBRE 2026 (aistudio.google.com/docs,
 * où ai.google.dev/gemini-api/docs redirige), et confirmé en listant les
 * modèles sur l'API elle-même le même jour :
 *
 *   · modèles d'image disponibles : gemini-nano-banana-3 (recommandé),
 *     gemini-nano-banana-2.1, gemini-3.1-flash-image,
 *     gemini-3.1-flash-lite-image, gemini-3-pro-image, et
 *     gemini-2.5-flash-image (déprécié). Les modèles Imagen sont éteints ;
 *   · prix de gemini-nano-banana-3, palier payant : 30 $ par million de
 *     tokens d'image en sortie ; une image 1K coûte 1120 tokens, soit
 *     0,0336 $. 2K : 0,0504 $. 4K : 0,113 $ ;
 *   · le palier GRATUIT ne donne pas accès aux modèles d'image — « Not
 *     available » dans la grille tarifaire ;
 *   · toutes les images générées portent un filigrane SynthID.
 *
 * CONSÉQUENCE IMPORTANTE, dite ici parce que c'est le fichier qui appelle
 * l'API : la clé doit appartenir à un projet Cloud AVEC FACTURATION ACTIVE.
 * Au palier gratuit, Google utilise les requêtes pour améliorer ses produits
 * et des relecteurs humains peuvent les lire — ce que la politique de
 * confidentialité du site dit ne pas se produire. Le palier payant est donc
 * une obligation, pas une optimisation.
 */

export const BASE_URL = process.env.GEMINI_BASE_URL?.trim() || 'https://generativelanguage.googleapis.com';

/** Le modèle d'image. Changeable sans déploiement : la famille bouge vite. */
export const IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL?.trim() || 'gemini-nano-banana-3';

/**
 * Taille demandée. « 1K » (1024 px sur le grand côté) suffit pour une fiche
 * de personnage affichée dans une carte, et coûte trois fois moins qu'un 4K
 * que personne ne regardera en grand.
 */
export const IMAGE_SIZE = process.env.GEMINI_IMAGE_SIZE?.trim() || '1K';

/**
 * Prix d'une image, en dollars, pour le modèle et la taille ci-dessus.
 *
 * Relevé le 2026-12-09 sur la grille tarifaire. Il sert à renseigner
 * `api_usage` : une estimation annoncée comme telle, pas une facture. Le
 * jour où le prix change, cette variable d'environnement évite d'attendre un
 * déploiement pour que la comptabilité redevienne juste.
 */
export const USD_PAR_IMAGE = Number(process.env.GEMINI_USD_PER_IMAGE?.trim() || '0.0336');
export const EUR_PAR_USD = Number(process.env.STORYBLOC_EUR_PER_USD?.trim() || '0.92');
export const coutEur = (images: number) => images * USD_PAR_IMAGE * EUR_PAR_USD;

export const cleConfiguree = () => Boolean(process.env.GEMINI_API_KEY?.trim());

/**
 * La génération d'images par l'utilisateur est-elle ouverte ?
 *
 * DEUX conditions, et l'interrupteur compte autant que la clé. Les
 * personnages viennent désormais d'une bibliothèque fixe : plus personne
 * n'a besoin de générer une image pour créer un personnage. Tout ce code
 * reste en place pour les offres supérieures, plus tard, mais il est
 * FERMÉ PAR DÉFAUT — `IMAGE_GENERATION_ENABLED` doit valoir '1' ou 'true'
 * pour l'ouvrir.
 *
 * Fermé par défaut et non ouvert par défaut, parce que l'erreur coûte dans
 * un seul sens : une fonctionnalité ouverte par inadvertance dépense de
 * l'argent à chaque clic, une fonctionnalité fermée par inadvertance ne
 * fait rien du tout.
 *
 * CE QU'IL MANQUERA LE JOUR OÙ ON ROUVRE. `produireFiche` part de la
 * description écrite du personnage, et plus rien ne l'écrit : la
 * bibliothèque fixe a remplacé le champ de saisie. Rouvrir la génération
 * demandera donc de redonner une description au personnage — soit en la
 * reprenant du modèle de catalogue, soit en rendant le champ à
 * l'utilisateur. Poser la variable d'environnement seule ne suffira pas, et
 * mieux vaut le lire ici que le découvrir ce jour-là.
 */
export function generationActivee(): boolean {
  const v = process.env.IMAGE_GENERATION_ENABLED?.trim().toLowerCase();
  return (v === '1' || v === 'true') && cleConfiguree();
}

export type CodeErreur =
  /** Clé absente, refusée, ou projet sans facturation. */
  | 'cle'
  /** Quota épuisé — y compris « palier gratuit sans accès aux images ». */
  | 'quota'
  /** Trop d'appels en peu de temps. */
  | 'limite'
  /** Le modèle a refusé de produire l'image (filtres de sécurité Google). */
  | 'refus'
  /** Le modèle a répondu, mais sans image. */
  | 'vide'
  | 'reseau'
  | 'http';

export type Resultat<T> = { ok: true; valeur: T } | { ok: false; code: CodeErreur; message: string };

export interface Image {
  donnees: Buffer;
  mime: string;
  modele: string;
  /** Tokens d'image facturés, quand l'API les rapporte. */
  tokens: number | null;
}

/** Les proportions acceptées par les modèles d'image de la famille. */
export type Ratio = '1:1' | '2:3' | '3:2' | '3:4' | '4:3' | '4:5' | '5:4' | '9:16' | '16:9';

function entetes() {
  const cle = process.env.GEMINI_API_KEY?.trim();
  return {
    'content-type': 'application/json',
    /* La clé n'est envoyée que si elle existe : en session cloud, un proxy
       l'injecte, et un en-tête vide ferait échouer un appel qui marcherait. */
    ...(cle ? { 'x-goog-api-key': cle } : {}),
  };
}

function echec(status: number, corps: string): { ok: false; code: CodeErreur; message: string } {
  const extrait = corps.slice(0, 400);
  if (status === 401 || status === 403) {
    return { ok: false, code: 'cle', message: 'La génération d’images est mal configurée de notre côté. Réessaie plus tard.' };
  }
  if (status === 429) {
    /* Google répond 429 pour deux situations très différentes : « trop vite »
       et « plus de quota du tout » (notamment un projet sans facturation, où
       les modèles d'image ne sont pas disponibles). Le corps les distingue. */
    const quota = /quota|billing|exceeded/i.test(extrait);
    return quota
      ? { ok: false, code: 'quota', message: 'Notre réserve de génération d’images est épuisée. On la recharge, réessaie un peu plus tard.' }
      : { ok: false, code: 'limite', message: 'Trop d’images demandées en même temps. Réessaie dans quelques secondes.' };
  }
  if (status === 400 && /safety|blocked|prohibited/i.test(extrait)) {
    return { ok: false, code: 'refus', message: 'Cette description a été refusée par le générateur d’images. Reformule-la.' };
  }
  return { ok: false, code: 'http', message: `L’image n’a pas pu être générée (HTTP ${status}).` };
}

/** Une image fournie en entrée, pour une retouche. */
export interface Source {
  donnees: Buffer;
  mime: string;
}

/**
 * Demande une image.
 *
 * `ratio` est transmis tel quel : la famille de modèles accepte une liste de
 * proportions, et on ne découpe jamais l'image après coup — un recadrage
 * côté serveur couperait la tête du personnage une fois sur trois.
 *
 * `sources` sert aux retouches : les modèles de la famille acceptent une ou
 * plusieurs images en entrée et renvoient une image modifiée. Les images
 * passent AVANT le texte, comme dans les exemples de Google : le modèle lit
 * alors l'instruction en sachant déjà sur quoi elle porte.
 */
export async function genererImage(
  prompt: string,
  options: { ratio?: Ratio; taille?: string; modele?: string; sources?: Source[] } = {},
): Promise<Resultat<Image>> {
  const modele = options.modele?.trim() || IMAGE_MODEL;
  const parts = [
    ...(options.sources ?? []).map((s) => ({
      inlineData: { mimeType: s.mime, data: s.donnees.toString('base64') },
    })),
    { text: prompt },
  ];
  const corps = {
    contents: [{ parts }],
    generationConfig: {
      responseModalities: ['IMAGE'],
      imageConfig: {
        aspectRatio: options.ratio ?? '3:4',
        imageSize: options.taille ?? IMAGE_SIZE,
      },
    },
  };

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/v1beta/models/${encodeURIComponent(modele)}:generateContent`, {
      method: 'POST',
      headers: entetes(),
      body: JSON.stringify(corps),
      cache: 'no-store',
      /* Une image met plusieurs secondes ; au-delà d'une minute, c'est que
         quelque chose ne va pas et l'utilisateur attend devant un écran. */
      signal: AbortSignal.timeout(90_000),
    });
  } catch (e) {
    return { ok: false, code: 'reseau', message: `Le générateur d’images est injoignable : ${(e as Error).message}` };
  }

  if (!res.ok) return echec(res.status, await res.text().catch(() => ''));

  const j = (await res.json().catch(() => null)) as {
    candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] }; finishReason?: string }[];
    usageMetadata?: { candidatesTokenCount?: number };
  } | null;

  const candidat = j?.candidates?.[0];
  const part = candidat?.content?.parts?.find((p) => p.inlineData?.data);

  if (!part?.inlineData?.data) {
    /* Pas d'image : soit les filtres de sécurité ont bloqué, soit le modèle a
       répondu du texte. Les deux cas méritent des phrases différentes. */
    if (candidat?.finishReason && /safety|prohibited|blocked/i.test(candidat.finishReason)) {
      return { ok: false, code: 'refus', message: 'Cette description a été refusée par le générateur d’images. Reformule-la.' };
    }
    return { ok: false, code: 'vide', message: 'Le générateur n’a pas renvoyé d’image. Reformule ta description et réessaie.' };
  }

  return {
    ok: true,
    valeur: {
      donnees: Buffer.from(part.inlineData.data, 'base64'),
      mime: part.inlineData.mimeType ?? 'image/png',
      modele,
      tokens: j?.usageMetadata?.candidatesTokenCount ?? null,
    },
  };
}
