import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avertir, bilanVide, fenetreAvertissement, grouper, purger, seuilPurge } from './purge.ts';
import type { Client } from './purge.ts';
import { RETENTION_DAYS, WARNING_DAYS, daysLeft, expiresAt, isExpired, isExpiringSoon } from './regle.ts';

/**
 * Une fausse base, assez fidèle pour que les tests disent quelque chose :
 * elle APPLIQUE les filtres `.is()`, `.lte()` et `.gt()` au lieu de rendre
 * tout le monde. Sans ça, le test « une deuxième exécution ne refait rien »
 * passerait même avec un code qui ne filtre pas.
 */
const JOUR = 86_400_000;
const MAINTENANT = new Date('2027-03-01T03:17:00Z');
const ilYA = (j: number) => new Date(MAINTENANT.getTime() - j * JOUR).toISOString();

type Ligne = Record<string, unknown>;

function fausseBase(tables: Record<string, Ligne[]>) {
  const supprimes: Record<string, string[]> = {};
  const maj: { table: string; patch: Ligne }[] = [];

  const requete = (nom: string) => {
    let lignes = [...(tables[nom] ?? [])];
    const api = {
      select: () => api,
      is: (col: string, v: null) => {
        lignes = lignes.filter((l) => (v === null ? l[col] === null || l[col] === undefined : l[col] === v));
        return api;
      },
      gt: (col: string, v: string) => {
        lignes = lignes.filter((l) => String(l[col]) > v);
        return api;
      },
      lte: (col: string, v: string) => {
        lignes = lignes.filter((l) => String(l[col]) <= v);
        return api;
      },
      eq: (col: string, v: unknown) => {
        lignes = lignes.filter((l) => l[col] === v);
        return api;
      },
      limit: () => Promise.resolve({ data: lignes, error: null }),
      update: (patch: Ligne) => {
        maj.push({ table: nom, patch });
        return {
          eq: (col: string, v: unknown) => {
            for (const l of tables[nom] ?? []) if (l[col] === v) Object.assign(l, patch);
            return Promise.resolve({ error: null });
          },
        };
      },
      then: (r: (x: { data: Ligne[]; error: null }) => unknown) => Promise.resolve({ data: lignes, error: null }).then(r),
    };
    return api;
  };

  return {
    db: {
      from: requete,
      storage: {
        from: (bucket: string) => ({
          remove: (chemins: string[]) => {
            supprimes[bucket] = [...(supprimes[bucket] ?? []), ...chemins];
            return Promise.resolve({ error: null });
          },
        }),
      },
    } as unknown as Client,
    supprimes,
    maj,
    tables,
  };
}

/* ------------------------------------------------------------------ */
/*  La règle elle-même                                                */
/* ------------------------------------------------------------------ */

test('la règle : 90 jours, avertissement à 7', () => {
  assert.equal(RETENTION_DAYS, 90);
  assert.equal(WARNING_DAYS, 7);
});

test('un projet de 89 jours n’est pas expiré, un de 90 l’est', () => {
  assert.equal(isExpired(ilYA(89), MAINTENANT), false);
  assert.equal(isExpired(ilYA(90), MAINTENANT), true);
});

test('les jours restants s’arrondissent vers le haut', () => {
  // À 23 h de l'échéance il reste « 1 jour », pas « 0 » : personne ne doit
  // lire « 0 jour » alors qu'il a encore le temps de télécharger.
  const presque = new Date(expiresAt(ilYA(0)).getTime() - 23 * 3_600_000);
  assert.equal(daysLeft(ilYA(0), presque), 1);
});

test('la fenêtre d’avertissement couvre bien les sept derniers jours', () => {
  assert.equal(isExpiringSoon(ilYA(82), MAINTENANT), false);
  assert.equal(isExpiringSoon(ilYA(83), MAINTENANT), true);
  assert.equal(isExpiringSoon(ilYA(89), MAINTENANT), true);
  // Déjà expiré : ce n'est plus un avertissement.
  assert.equal(isExpiringSoon(ilYA(90), MAINTENANT), false);
});

test('les bornes de requête correspondent à la règle', () => {
  const { debut, fin } = fenetreAvertissement(MAINTENANT);
  assert.equal(seuilPurge(MAINTENANT).toISOString(), debut.toISOString());
  assert.equal(fin.getTime() - debut.getTime(), WARNING_DAYS * JOUR);
});

/* ------------------------------------------------------------------ */
/*  Le regroupement par bucket                                        */
/* ------------------------------------------------------------------ */

test('les références sont regroupées par bucket, sans doublon', () => {
  const m = grouper([
    'renders/p1/a.mp4',
    'renders/p1/a.srt',
    'renders/p1/a.mp4', // doublon
    'audio/p1/1.mp3',
    null,
    undefined,
    'https://exemple.test/ailleurs.mp4', // pas à nous
    'sansChemin',
  ]);
  assert.deepEqual([...m.keys()].sort(), ['audio', 'renders']);
  assert.deepEqual(m.get('renders'), ['p1/a.mp4', 'p1/a.srt']);
  assert.deepEqual(m.get('audio'), ['p1/1.mp3']);
});

/* ------------------------------------------------------------------ */
/*  La purge                                                          */
/* ------------------------------------------------------------------ */

const base = () =>
  fausseBase({
    projects: [
      { id: 'jeune', user_id: 'u', title: 'Jeune', idea: 'une idée', created_at: ilYA(89), files_expired_at: null, expiry_warned_at: null },
      { id: 'vieux', user_id: 'u', title: 'Vieux', idea: 'une idée', created_at: ilYA(90), files_expired_at: null, expiry_warned_at: null },
    ],
    render_jobs: [
      { id: 'j1', project_id: 'vieux', output_url: 'renders/vieux.mp4', srt_url: 'renders/vieux.srt', thumbnail_url: 'thumbnails/vieux.jpg' },
      { id: 'j2', project_id: 'jeune', output_url: 'renders/jeune.mp4', srt_url: null, thumbnail_url: null },
    ],
    scripts: [
      { id: 's1', project_id: 'vieux', audio_path: 'audio/vieux/1.mp3' },
      { id: 's2', project_id: 'jeune', audio_path: 'audio/jeune/1.mp3' },
    ],
    shots: [{ id: 'sh1', project_id: 'vieux', preview_url: 'thumbnails/vieux-s1.jpg' }],
  });

test('un projet de 89 jours est conservé, un de 90 jours est purgé', async () => {
  const f = base();
  const b = await purger(f.db, MAINTENANT);

  assert.equal(b.purges, 1);
  assert.equal(b.fichiersSupprimes, 5); // mp4 + srt + jpg + mp3 + aperçu
  // Rien du projet jeune n'a été touché.
  const tous = Object.values(f.supprimes).flat().join(' ');
  assert.ok(!tous.includes('jeune'), `le projet jeune a été touché : ${tous}`);
  assert.deepEqual(f.supprimes.renders?.sort(), ['vieux.mp4', 'vieux.srt']);
  assert.deepEqual(f.supprimes.audio, ['vieux/1.mp3']);

  const vieux = f.tables.projects!.find((p) => p.id === 'vieux')!;
  const jeune = f.tables.projects!.find((p) => p.id === 'jeune')!;
  assert.ok(vieux.files_expired_at, 'le projet purgé doit être marqué');
  assert.equal(jeune.files_expired_at, null);
});

test('une deuxième exécution ne refait rien', async () => {
  const f = base();
  await purger(f.db, MAINTENANT);
  const avant = Object.values(f.supprimes).flat().length;

  const b2 = await purger(f.db, MAINTENANT);
  assert.equal(b2.purges, 0);
  assert.equal(b2.fichiersSupprimes, 0);
  assert.equal(Object.values(f.supprimes).flat().length, avant);
});

test('un projet dont la suppression échoue n’est PAS marqué', async () => {
  const f = base();
  // Le bucket refuse : le fichier reste, donc le projet doit rester à faire.
  (f.db as unknown as { storage: { from: (b: string) => unknown } }).storage.from = () => ({
    remove: () => Promise.resolve({ error: { message: 'bucket indisponible' } }),
  });
  const b = await purger(f.db, MAINTENANT);
  assert.equal(b.purges, 0);
  assert.ok(b.erreurs.length > 0);
  assert.equal(f.tables.projects!.find((p) => p.id === 'vieux')!.files_expired_at, null);
});

/* ------------------------------------------------------------------ */
/*  L'avertissement                                                   */
/* ------------------------------------------------------------------ */

test('sans fournisseur d’emails, l’avertissement est compté mais rien n’est marqué', async () => {
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;
  const f = fausseBase({
    projects: [
      { id: 'bientot', user_id: 'u', title: 'Bientôt', idea: 'une idée', created_at: ilYA(85), files_expired_at: null, expiry_warned_at: null },
      { id: 'loin', user_id: 'u', title: 'Loin', idea: 'une idée', created_at: ilYA(10), files_expired_at: null, expiry_warned_at: null },
    ],
  });
  const b = await avertir(f.db, MAINTENANT);
  assert.equal(b.avertis, 0);
  assert.equal(b.avertissementsEnAttente, 1, 'seul le projet à J-5 est concerné');
  assert.equal(f.tables.projects!.find((p) => p.id === 'bientot')!.expiry_warned_at, null);
});

test('un projet déjà averti n’est pas repris', async () => {
  const f = fausseBase({
    projects: [
      { id: 'deja', user_id: 'u', title: 'Déjà', idea: 'une idée', created_at: ilYA(85), files_expired_at: null, expiry_warned_at: ilYA(1) },
    ],
  });
  const b = await avertir(f.db, MAINTENANT, bilanVide());
  assert.equal(b.avertis, 0);
  assert.equal(b.avertissementsEnAttente, 0);
});

test('avec un fournisseur, l’avertissement part une fois à J-7 et pas deux', async () => {
  process.env.RESEND_API_KEY = 'cle-de-test';
  process.env.EMAIL_FROM = 'Storybloc <envoi@exemple.test>';
  const envois: { to: string; subject: string }[] = [];
  const vraiFetch = globalThis.fetch;
  globalThis.fetch = (async (_u: string, init: { body: string }) => {
    const corps = JSON.parse(init.body) as { to: string[]; subject: string };
    envois.push({ to: corps.to[0]!, subject: corps.subject });
    return new Response('{"id":"x"}', { status: 200 });
  }) as unknown as typeof fetch;

  try {
    const f = fausseBase({
      projects: [
        // J-7 pile : créé il y a 83 jours.
        { id: 'j7', user_id: 'u', title: 'Le chat qui parle', idea: 'une idée', created_at: ilYA(83), files_expired_at: null, expiry_warned_at: null },
        // Encore 8 jours : trop tôt.
        { id: 'j8', user_id: 'u', title: 'Trop tôt', idea: 'une idée', created_at: ilYA(82), files_expired_at: null, expiry_warned_at: null },
      ],
    });
    (f.db as unknown as { auth: unknown }).auth = {
      admin: { getUserById: async () => ({ data: { user: { email: 'destinataire@exemple.test' } } }) },
    };

    const b1 = await avertir(f.db, MAINTENANT);
    assert.equal(b1.avertis, 1, 'seul le projet à J-7 est averti');
    assert.equal(b1.avertissementsEnAttente, 0);
    assert.equal(envois.length, 1);
    assert.match(envois[0]!.subject, /Le chat qui parle/);
    // La date annoncée est bien celle de l'expiration, pas celle du jour.
    assert.match(envois[0]!.subject, /sera supprimée le /);
    assert.ok(f.tables.projects!.find((p) => p.id === 'j7')!.expiry_warned_at);

    const b2 = await avertir(f.db, MAINTENANT);
    assert.equal(b2.avertis, 0, 'une deuxième exécution ne renvoie rien');
    assert.equal(envois.length, 1);
  } finally {
    globalThis.fetch = vraiFetch;
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
  }
});

test('un email qui échoue ne marque pas le projet comme averti', async () => {
  process.env.RESEND_API_KEY = 'cle-de-test';
  process.env.EMAIL_FROM = 'Storybloc <envoi@exemple.test>';
  const vraiFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response('rate limited', { status: 429 })) as unknown as typeof fetch;
  try {
    const f = fausseBase({
      projects: [{ id: 'j7', user_id: 'u', title: 'Raté', idea: 'une idée', created_at: ilYA(85), files_expired_at: null, expiry_warned_at: null }],
    });
    (f.db as unknown as { auth: unknown }).auth = {
      admin: { getUserById: async () => ({ data: { user: { email: 'destinataire@exemple.test' } } }) },
    };
    const b = await avertir(f.db, MAINTENANT);
    assert.equal(b.avertis, 0);
    assert.equal(b.erreurs.length, 1);
    assert.equal(f.tables.projects!.find((p) => p.id === 'j7')!.expiry_warned_at, null, 'il sera repris demain');
  } finally {
    globalThis.fetch = vraiFetch;
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
  }
});

test('la durée du code et celle de la base disent la même chose', async () => {
  // Deux endroits portent le 90 : la constante TypeScript et la fonction SQL
  // retention_days(). Si l'un change sans l'autre, l'application et la base
  // ne parlent plus du même délai — et c'est le genre d'écart qu'on ne voit
  // jamais en lisant le code.
  const { readFile } = await import('node:fs/promises');
  const sql = await readFile(new URL('../../../../supabase/migrations/20261209000002_expiration.sql', import.meta.url), 'utf8');
  const m = sql.match(/create (?:or replace )?function retention_days[\s\S]*?select\s+(\d+)/i);
  assert.ok(m, 'retention_days() introuvable dans la migration');
  assert.equal(Number(m![1]), RETENTION_DAYS);
});
