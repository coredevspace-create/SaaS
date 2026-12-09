import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emailDeBio, instagramDeBio, liensDeBio, lireCible, recupererProfil } from './tiktok.ts';

/* ------------------------------------------------------------------ */
/*  Lecture de ce qu'on colle                                          */
/* ------------------------------------------------------------------ */

test('accepte les formes réellement collées', () => {
  const cas: [string, string, boolean][] = [
    ['https://www.tiktok.com/@mina.raconte', 'mina.raconte', false],
    ['https://www.tiktok.com/@mina.raconte?lang=fr', 'mina.raconte', false],
    ['https://tiktok.com/@mina.raconte/', 'mina.raconte', false],
    ['https://m.tiktok.com/@mina.raconte', 'mina.raconte', false],
    ['www.tiktok.com/@mina.raconte', 'mina.raconte', false],
    ['@mina.raconte', 'mina.raconte', false],
    ['mina.raconte', 'mina.raconte', false],
    ['  https://www.tiktok.com/@mina.raconte/video/7231338487075638570  ', 'mina.raconte', true],
  ];
  for (const [entree, handle, video] of cas) {
    const r = lireCible(entree);
    assert.equal(r.ok, true, entree);
    if (!r.ok) continue;
    assert.equal(r.cible.handle, handle, entree);
    assert.equal(r.cible.url, `https://www.tiktok.com/@${handle}`);
    assert.equal(r.cible.videoUrl !== null, video, entree);
  }
});

test('refuse ce qui n’est pas un profil TikTok, et dit pourquoi', () => {
  for (const mauvais of ['', 'https://www.instagram.com/mina', 'https://www.tiktok.com/discover', 'pas une url du tout /']) {
    const r = lireCible(mauvais);
    assert.equal(r.ok, false, mauvais);
    if (!r.ok) assert.ok(r.raison.length > 10, `message trop court pour « ${mauvais} »`);
  }
});

test('les liens courts sont refusés avec la marche à suivre', () => {
  const r = lireCible('https://vm.tiktok.com/ZGabc123/');
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.raison, /adresse du profil/);
});

/* ------------------------------------------------------------------ */
/*  Extraction depuis la bio                                           */
/* ------------------------------------------------------------------ */

test('l’email n’est lu que s’il est écrit', () => {
  assert.equal(emailDeBio('contact : Mina.Pro@Exemple.fr pour les collabs'), 'mina.pro@exemple.fr');
  assert.equal(emailDeBio('écris-moi en DM'), null);
  assert.equal(emailDeBio(null), null);
});

test('Instagram est reconnu dans le lien comme dans la bio', () => {
  assert.equal(instagramDeBio(null, 'https://www.instagram.com/mina.raconte/'), 'mina.raconte');
  assert.equal(instagramDeBio('IG : @mina_raconte', null), 'mina_raconte');
  assert.equal(instagramDeBio('insta mina.raconte', null), 'mina.raconte');
  assert.equal(instagramDeBio('rien ici', null), null);
});

test('les liens de la bio sont collectés, sans doublon et sans l’email', () => {
  const liens = liensDeBio('mon site monsite.fr et linktr.ee/mina — contact@monsite.fr', 'https://linktr.ee/mina');
  const hotes = liens.map((l) => l.label);
  assert.ok(hotes.includes('linktr.ee'));
  assert.ok(hotes.includes('monsite.fr'));
  assert.equal(liens.filter((l) => l.label === 'linktr.ee').length, 1, 'le lien de profil ne doit pas être compté deux fois');
  assert.ok(!liens.some((l) => l.url.includes('contact@')), 'une adresse email n’est pas un lien');
});

/* ------------------------------------------------------------------ */
/*  Chaîne de fournisseurs                                             */
/* ------------------------------------------------------------------ */

const PAGE = (data: unknown) =>
  `<!doctype html><html><head></head><body><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify(data)}</script></body></html>`;

const PROFIL = {
  __DEFAULT_SCOPE__: {
    'webapp.user-detail': {
      userInfo: {
        user: {
          uniqueId: 'mina.raconte',
          nickname: 'Mina',
          signature: 'Histoires vraies. contact : mina.pro@exemple.fr — instagram.com/mina.raconte',
          avatarLarger: 'https://exemple.cdn/avatar.jpg',
          bioLink: { link: 'https://linktr.ee/mina' },
        },
        stats: { followerCount: 128400, videoCount: 212, heartCount: 4100000 },
      },
    },
  },
};

/** Remplace fetch le temps d'un test, et le rend quoi qu'il arrive. */
async function avecFetch(faux: typeof fetch, fn: () => Promise<void>) {
  const vrai = globalThis.fetch;
  globalThis.fetch = faux;
  try {
    await fn();
  } finally {
    globalThis.fetch = vrai;
  }
}

const cible = { handle: 'mina.raconte', url: 'https://www.tiktok.com/@mina.raconte', videoUrl: null };

test('la page publique renseigne la fiche, email et Instagram compris', async () => {
  await avecFetch(async () => new Response(PAGE(PROFIL), { status: 200 }), async () => {
    const r = await recupererProfil(cible);
    assert.equal(r.source, 'public-page');
    assert.equal(r.profile.displayName, 'Mina');
    assert.equal(r.profile.followers, 128400);
    assert.equal(r.profile.videos, 212);
    assert.equal(r.profile.likes, 4100000);
    assert.equal(r.profile.email, 'mina.pro@exemple.fr');
    assert.equal(r.profile.instagram, 'mina.raconte');
    assert.ok(r.profile.links.some((l) => l.label === 'linktr.ee'));
    assert.equal(r.missing.length, 0, `champs manquants : ${r.missing.join(', ')}`);
  });
});

test('une page de vérification ne casse rien : fiche vide et message clair', async () => {
  await avecFetch(async () => new Response('<html><body>captcha</body></html>', { status: 200 }), async () => {
    const r = await recupererProfil(cible);
    assert.equal(r.profile.handle, 'mina.raconte');
    assert.equal(r.profile.followers, null);
    assert.ok(r.warning && /main/.test(r.warning), 'doit inviter à compléter à la main');
    assert.ok(r.missing.includes('followers'));
  });
});

test('un profil inexistant est annoncé comme tel', async () => {
  await avecFetch(async () => new Response('', { status: 404 }), async () => {
    const r = await recupererProfil(cible);
    assert.match(r.warning ?? '', /n’existe pas|privé/);
  });
});

test('une erreur réseau n’empêche jamais la création de la fiche', async () => {
  await avecFetch(async () => {
    throw new Error('réseau coupé');
  }, async () => {
    const r = await recupererProfil(cible);
    assert.equal(r.profile.handle, 'mina.raconte');
    assert.equal(r.source, 'manuel');
    assert.ok(r.warning);
  });
});

test('TIKTOK_PROVIDER=manuel n’appelle personne', async () => {
  // Remettre `undefined` dans process.env y écrirait la CHAÎNE « undefined ».
  const avant = process.env.TIKTOK_PROVIDER;
  process.env.TIKTOK_PROVIDER = 'manuel';
  let appels = 0;
  await avecFetch(async () => {
    appels += 1;
    return new Response(PAGE(PROFIL), { status: 200 });
  }, async () => {
    const r = await recupererProfil(cible);
    assert.equal(appels, 0, 'aucun appel réseau ne doit partir');
    assert.equal(r.source, 'manuel');
    assert.match(r.warning ?? '', /désactivée/);
  });
  if (avant === undefined) delete process.env.TIKTOK_PROVIDER;
  else process.env.TIKTOK_PROVIDER = avant;
});

test('oEmbed répond pour une vidéo, et la page complète le reste', async () => {
  const vus: string[] = [];
  await avecFetch(async (url) => {
    const u = String(url);
    vus.push(u);
    if (u.includes('/oembed')) return new Response(JSON.stringify({ author_name: 'Mina', author_unique_id: 'mina.raconte' }), { status: 200 });
    return new Response(PAGE(PROFIL), { status: 200 });
  }, async () => {
    const r = await recupererProfil({ ...cible, videoUrl: 'https://www.tiktok.com/@mina.raconte/video/123' });
    assert.ok(vus.some((u) => u.includes('/oembed')), 'oEmbed doit être interrogé en premier');
    assert.equal(r.profile.displayName, 'Mina');
    assert.equal(r.profile.followers, 128400, 'les abonnés viennent de la page, oEmbed ne les donne pas');
    assert.match(r.source, /oembed/);
  });
});
