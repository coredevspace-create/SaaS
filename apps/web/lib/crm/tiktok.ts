import 'server-only';

/**
 * Récupération des informations publiques d'un créateur TikTok.
 *
 * CE QUI EST POSSIBLE, ET À QUEL PRIX — étudié avant d'écrire ce fichier :
 *
 *   1. oEmbed (https://www.tiktok.com/oembed) — officiel, documenté, sans
 *      clé. Ne répond que pour l'URL d'une VIDÉO, et ne donne que le pseudo,
 *      le nom affiché et la miniature de la vidéo. Rien sur les abonnés.
 *   2. Display API — officielle, mais elle demande que LE CRÉATEUR autorise
 *      l'application. Inutilisable pour prospecter quelqu'un qu'on n'a pas
 *      encore contacté.
 *   3. Research API — officielle, réservée aux chercheurs sur dossier.
 *      Hors de portée d'un SaaS commercial.
 *   4. Page publique du profil — TikTok y laisse un bloc JSON
 *      (__UNIVERSAL_DATA_FOR_REHYDRATION__) qui contient tout. Ce n'est pas
 *      une API : la structure peut changer du jour au lendemain, et les
 *      conditions d'utilisation de TikTok encadrent la collecte
 *      automatisée. On la lit SANS se faire passer pour un navigateur, sans
 *      compte, sans cookie, sans captcha et sans réessai en cas de blocage.
 *      Aucun compte TikTok n'est impliqué, donc aucun compte ne risque
 *      d'être bloqué.
 *   5. Fournisseur tiers (Apify et consorts) — payant, contractuel, stable.
 *      C'est la voie à prendre si le point 4 devient gênant ou cesse de
 *      marcher : une variable d'environnement suffit à basculer.
 *
 * D'où ce module : une interface, plusieurs fournisseurs, et la saisie
 * manuelle qui reste toujours possible. Rien n'est jamais inventé : un champ
 * non récupéré revient à null et l'interface affiche « Non disponible ».
 */

export interface TikTokProfile {
  handle: string;
  url: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  followers: number | null;
  videos: number | null;
  likes: number | null;
  email: string | null;
  instagram: string | null;
  links: { label: string; url: string }[];
}

export interface FetchOutcome {
  profile: TikTokProfile;
  /** Fournisseur qui a répondu : 'oembed', 'public-page', 'apify', ou 'manuel'. */
  source: string;
  /** Champs restés vides. L'interface les affiche « Non disponible ». */
  missing: (keyof TikTokProfile)[];
  /** Pourquoi la récupération est partielle, en français, ou null. */
  warning: string | null;
}

const vide = (handle: string, url: string): TikTokProfile => ({
  handle,
  url,
  displayName: null,
  avatarUrl: null,
  bio: null,
  followers: null,
  videos: null,
  likes: null,
  email: null,
  instagram: null,
  links: [],
});

/* ------------------------------------------------------------------ */
/*  Lecture de l'entrée                                                */
/* ------------------------------------------------------------------ */

export interface Cible {
  handle: string;
  url: string;
  /** Renseigné quand l'URL collée est celle d'une vidéo : oEmbed sait répondre. */
  videoUrl: string | null;
}

const HANDLE = /^[A-Za-z0-9._]{1,24}$/;

/**
 * Accepte ce qu'on colle vraiment : une URL de profil, une URL de vidéo,
 * « @pseudo », ou le pseudo seul. Refuse les liens courts (vm.tiktok.com) :
 * les suivre demanderait une requête de plus pour un gain nul, et on préfère
 * dire quoi coller plutôt que deviner.
 */
export function lireCible(entree: string): { ok: true; cible: Cible } | { ok: false; raison: string } {
  const texte = entree.trim();
  if (!texte) return { ok: false, raison: 'Colle un lien TikTok ou un pseudo.' };

  if (/^https?:\/\/(vm|vt)\.tiktok\.com\//i.test(texte)) {
    return { ok: false, raison: 'Les liens courts (vm.tiktok.com) ne sont pas acceptés. Ouvre le lien et colle l’adresse du profil.' };
  }

  const brut = texte.replace(/^@/, '');
  if (HANDLE.test(brut) && !texte.includes('/')) {
    return { ok: true, cible: { handle: brut, url: `https://www.tiktok.com/@${brut}`, videoUrl: null } };
  }

  let u: URL;
  try {
    u = new URL(texte.startsWith('http') ? texte : `https://${texte}`);
  } catch {
    return { ok: false, raison: 'Ce n’est pas un lien valide.' };
  }
  if (!/(^|\.)tiktok\.com$/i.test(u.hostname)) {
    return { ok: false, raison: 'Ce lien n’est pas un lien TikTok.' };
  }

  const m = u.pathname.match(/^\/@([A-Za-z0-9._]{1,24})(?:\/video\/(\d+))?/);
  if (!m?.[1]) return { ok: false, raison: 'Le lien ne contient pas de pseudo (attendu : tiktok.com/@pseudo).' };

  const handle = m[1];
  return {
    ok: true,
    cible: {
      handle,
      url: `https://www.tiktok.com/@${handle}`,
      videoUrl: m[2] ? `https://www.tiktok.com/@${handle}/video/${m[2]}` : null,
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Fournisseurs                                                       */
/* ------------------------------------------------------------------ */

interface Fournisseur {
  id: string;
  /** Disponible dans cette configuration ? */
  pret(): boolean;
  /** Renvoie ce qu'il sait, ou null s'il n'a rien pu lire. */
  lire(cible: Cible): Promise<{ partiel: Partial<TikTokProfile>; avertissement?: string } | null>;
}

/** Identité annoncée : pas de déguisement en navigateur. */
const UA = process.env.TIKTOK_USER_AGENT?.trim() || 'StoryblocCRM/1.0 (+https://storybloc.fr)';
const DELAI_MS = 8000;

async function get(url: string, accept: string) {
  const res = await fetch(url, {
    headers: { 'user-agent': UA, accept },
    redirect: 'follow',
    signal: AbortSignal.timeout(DELAI_MS),
    cache: 'no-store',
  });
  return res;
}

/** oEmbed : officiel, mais seulement pour une URL de vidéo. */
const oembed: Fournisseur = {
  id: 'oembed',
  pret: () => true,
  async lire(cible) {
    if (!cible.videoUrl) return null;
    const res = await get(`https://www.tiktok.com/oembed?url=${encodeURIComponent(cible.videoUrl)}`, 'application/json');
    if (!res.ok) return null;
    const j = (await res.json()) as { author_name?: string; author_unique_id?: string; title?: string };
    if (!j.author_unique_id && !j.author_name) return null;
    return {
      partiel: { displayName: j.author_name?.trim() || null },
      avertissement: 'oEmbed ne donne que le pseudo et le nom affiché : les abonnés et la bio viennent d’ailleurs.',
    };
  },
};

/**
 * Page publique du profil. TikTok y dépose un bloc JSON destiné à
 * l'hydratation de sa propre interface ; on le lit tel quel.
 *
 * Attention aux URLs d'avatar : elles sont SIGNÉES et expirent (quelques
 * semaines). L'interface retombe sur les initiales quand l'image ne charge
 * plus — voir components/crm/avatar.tsx.
 */
const pagePublique: Fournisseur = {
  id: 'public-page',
  pret: () => true,
  async lire(cible) {
    const res = await get(cible.url, 'text/html');
    if (res.status === 404) return { partiel: {}, avertissement: 'Ce profil n’existe pas, ou il est privé.' };
    if (!res.ok) return { partiel: {}, avertissement: `TikTok a répondu ${res.status}. Complète la fiche à la main.` };

    const html = await res.text();
    const bloc = html.match(/<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
    if (!bloc) {
      // Page de vérification, ou structure changée. On ne contourne rien :
      // on le dit et on laisse la saisie manuelle prendre le relais.
      return { partiel: {}, avertissement: 'TikTok n’a pas servi les données du profil (vérification anti-robot, ou page changée). Complète à la main.' };
    }

    let detail: UserDetail | undefined;
    try {
      detail = (JSON.parse(bloc) as UniversalData).__DEFAULT_SCOPE__?.['webapp.user-detail'];
    } catch {
      return { partiel: {}, avertissement: 'Les données du profil sont illisibles. Complète à la main.' };
    }

    const u = detail?.userInfo?.user;
    const s = detail?.userInfo?.stats;
    if (!u) return { partiel: {}, avertissement: 'Profil introuvable dans la réponse de TikTok. Complète à la main.' };

    const bio = u.signature?.trim() || null;
    const liens = liensDeBio(bio, u.bioLink?.link ?? null);
    return {
      partiel: {
        displayName: u.nickname?.trim() || null,
        avatarUrl: u.avatarLarger || u.avatarMedium || null,
        bio,
        followers: nombre(s?.followerCount),
        videos: nombre(s?.videoCount),
        likes: nombre(s?.heartCount ?? s?.heart),
        email: emailDeBio(bio),
        instagram: instagramDeBio(bio, u.bioLink?.link ?? null),
        links: liens,
      },
    };
  },
};

/**
 * Fournisseur payant, activé par APIFY_TOKEN. L'acteur est configurable :
 * le jour où celui-ci disparaît, une variable suffit à en pointer un autre.
 * Rien n'est appelé tant que le jeton n'existe pas.
 */
const apify: Fournisseur = {
  id: 'apify',
  pret: () => Boolean(process.env.APIFY_TOKEN),
  async lire(cible) {
    const token = process.env.APIFY_TOKEN;
    if (!token) return null;
    const acteur = process.env.APIFY_TIKTOK_ACTOR?.trim() || 'clockworks~tiktok-profile-scraper';
    const res = await fetch(
      `https://api.apify.com/v2/acts/${encodeURIComponent(acteur)}/run-sync-get-dataset-items?token=${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ profiles: [cible.handle], resultsPerPage: 1, shouldDownloadVideos: false }),
        signal: AbortSignal.timeout(60_000),
        cache: 'no-store',
      },
    );
    if (!res.ok) return { partiel: {}, avertissement: `Apify a répondu ${res.status}.` };
    const items = (await res.json()) as ApifyItem[];
    const a = items.find((i) => i?.authorMeta)?.authorMeta ?? (items[0] as ApifyItem | undefined)?.authorMeta;
    if (!a) return { partiel: {}, avertissement: 'Apify n’a rien renvoyé pour ce profil.' };
    const bio = a.signature?.trim() || null;
    return {
      partiel: {
        displayName: a.nickName?.trim() || null,
        avatarUrl: a.avatar || null,
        bio,
        followers: nombre(a.fans),
        videos: nombre(a.video),
        likes: nombre(a.heart),
        email: emailDeBio(bio),
        instagram: instagramDeBio(bio, a.bioLink ?? null),
        links: liensDeBio(bio, a.bioLink ?? null),
      },
    };
  },
};

const FOURNISSEURS: Fournisseur[] = [apify, oembed, pagePublique];

/** Chaîne de fournisseurs, pilotée par TIKTOK_PROVIDER. */
function chaine(): Fournisseur[] {
  const choix = process.env.TIKTOK_PROVIDER?.trim().toLowerCase() || 'auto';
  if (choix === 'manuel') return [];
  if (choix === 'auto') return FOURNISSEURS.filter((f) => f.pret());
  const un = FOURNISSEURS.find((f) => f.id === choix);
  return un?.pret() ? [un] : [];
}

/** Les fournisseurs actifs, pour l'affichage dans l'interface. */
export const fournisseursActifs = () => chaine().map((f) => f.id);

/* ------------------------------------------------------------------ */
/*  Point d'entrée                                                     */
/* ------------------------------------------------------------------ */

/**
 * Récupère ce qui est récupérable. N'échoue JAMAIS : au pire la fiche
 * revient vide avec le pseudo, et l'admin la complète à la main.
 */
export async function recupererProfil(cible: Cible): Promise<FetchOutcome> {
  const profil = vide(cible.handle, cible.url);
  let source = 'manuel';
  let avertissement: string | null = null;

  for (const f of chaine()) {
    let r: Awaited<ReturnType<Fournisseur['lire']>> = null;
    try {
      r = await f.lire(cible);
    } catch (e) {
      avertissement ??= e instanceof Error && e.name === 'TimeoutError'
        ? 'TikTok n’a pas répondu à temps. Complète la fiche à la main.'
        : 'La récupération automatique a échoué. Complète la fiche à la main.';
      continue;
    }
    if (!r) continue;
    const avant = remplis(profil);
    fusionner(profil, r.partiel);
    if (remplis(profil) > avant) source = source === 'manuel' ? f.id : `${source}+${f.id}`;
    avertissement ??= r.avertissement ?? null;
    // Assez d'informations pour décider : on s'arrête là plutôt que
    // d'interroger un fournisseur payant pour rien.
    if (profil.followers !== null && profil.displayName) break;
  }

  if (chaine().length === 0) {
    avertissement = 'Récupération automatique désactivée (TIKTOK_PROVIDER=manuel). Saisis les informations à la main.';
  }

  return { profile: profil, source, missing: manquants(profil), warning: avertissement };
}

/* ------------------------------------------------------------------ */
/*  Extraction depuis la bio                                           */
/* ------------------------------------------------------------------ */

/** Email affiché publiquement dans la bio. On ne devine jamais une adresse. */
export function emailDeBio(bio: string | null): string | null {
  if (!bio) return null;
  const m = bio.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  return m ? m[0].toLowerCase() : null;
}

/** Compte Instagram cité dans la bio ou dans le lien de profil. */
export function instagramDeBio(bio: string | null, lien: string | null): string | null {
  // L'adresse complète est cherchée AVANT la mention en clair : une bio qui
  // écrit « instagram.com/mina » contient le mot « instagram », et la règle
  // de la mention y lirait « .com » comme pseudo.
  const url = (lien ?? '').match(/instagram\.com\/([A-Za-z0-9._]{1,30})/i)?.[1] ?? bio?.match(/instagram\.com\/([A-Za-z0-9._]{1,30})/i)?.[1];
  if (url) return url;
  if (!bio) return null;
  return bio.match(/(?:ig|insta(?:gram)?)\s*[:：-]?\s*@?([A-Za-z][A-Za-z0-9._]{1,29})/i)?.[1] ?? null;
}

/** Autres liens trouvés : celui du profil, et ceux écrits dans la bio. */
export function liensDeBio(bio: string | null, lien: string | null): { label: string; url: string }[] {
  const out = new Map<string, string>();
  const ajouter = (brut: string) => {
    const url = brut.startsWith('http') ? brut : `https://${brut}`;
    try {
      const h = new URL(url).hostname.replace(/^www\./, '');
      if (!out.has(url)) out.set(url, h);
    } catch {
      /* lien mal formé : ignoré */
    }
  };
  if (lien) ajouter(lien);
  for (const m of (bio ?? '').matchAll(/\b((?:https?:\/\/)?[a-z0-9-]+(?:\.[a-z0-9-]+)+\/?[^\s]*)/gi)) {
    if (m[1] && !/@/.test(m[1])) ajouter(m[1]);
  }
  return [...out.entries()].slice(0, 8).map(([url, label]) => ({ label, url }));
}

/* ------------------------------------------------------------------ */
/*  Utilitaires                                                        */
/* ------------------------------------------------------------------ */

const nombre = (n: unknown): number | null => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.round(n) : null);

const CHAMPS: (keyof TikTokProfile)[] = ['displayName', 'avatarUrl', 'bio', 'followers', 'videos', 'likes', 'email', 'instagram'];

const rempli = (v: unknown) => v !== null && v !== undefined && v !== '';
const remplis = (p: TikTokProfile) => CHAMPS.filter((c) => rempli(p[c])).length;
const manquants = (p: TikTokProfile) => CHAMPS.filter((c) => !rempli(p[c]));

/** Ne remplace jamais une valeur déjà obtenue : le premier fournisseur gagne. */
function fusionner(cible: TikTokProfile, partiel: Partial<TikTokProfile>) {
  for (const [cle, valeur] of Object.entries(partiel) as [keyof TikTokProfile, unknown][]) {
    if (!rempli(valeur)) continue;
    if (cle === 'links') {
      if (cible.links.length === 0) cible.links = valeur as { label: string; url: string }[];
      continue;
    }
    if (!rempli(cible[cle])) Object.assign(cible, { [cle]: valeur });
  }
}

/* ------------------------------------------------------------------ */
/*  Formes des réponses externes (ce qu'on lit, pas ce qui existe)     */
/* ------------------------------------------------------------------ */

interface UserDetail {
  userInfo?: {
    user?: { uniqueId?: string; nickname?: string; signature?: string; avatarLarger?: string; avatarMedium?: string; bioLink?: { link?: string } };
    stats?: { followerCount?: number; videoCount?: number; heartCount?: number; heart?: number };
  };
}
interface UniversalData {
  __DEFAULT_SCOPE__?: { 'webapp.user-detail'?: UserDetail };
}
interface ApifyItem {
  authorMeta?: { nickName?: string; avatar?: string; signature?: string; fans?: number; video?: number; heart?: number; bioLink?: string };
}
