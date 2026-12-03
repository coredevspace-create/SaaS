/**
 * Second volet de la non-régression « Se déconnecter ».
 *
 * deconnexion.mjs prouve, en mode aperçu, que le clic part bien en POST et que
 * le navigateur atterrit sur /. Il ne peut pas prouver l'effet sur la session :
 * le mode aperçu n'a pas de Supabase.
 *
 * Celui-ci tourne avec Supabase CONFIGURÉ et vérifie les deux maillons
 * restants, sans avoir besoin d'un compte :
 *   1. la route efface le cookie de session (Set-Cookie d'expiration) ;
 *   2. sans cookie, /app renvoie vers /connexion — l'état d'après-déconnexion.
 *
 * Ce qu'il ne prouve PAS : qu'une session RÉELLE est révoquée côté Supabase.
 * Il faudrait un compte de recette, donc une écriture dans le projet.
 *
 *   pnpm start   (avec .env.local)
 *   ORIGIN=http://127.0.0.1:3000 node tests/deconnexion-proxy.mjs
 */
const ORIGIN = process.env.ORIGIN ?? 'http://127.0.0.1:3000';
const REF = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').match(/https:\/\/([^.]+)\./)?.[1];

let echecs = 0;
const verifie = (quoi, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'NON '} ${quoi}${detail ? ` — ${detail}` : ''}`);
  if (!ok) echecs++;
};

if (!REF) {
  console.log('NEXT_PUBLIC_SUPABASE_URL absente : ce volet exige Supabase configuré.');
  process.exit(1);
}

// 1. La route efface le cookie de session.
const nom = `sb-${REF}-auth-token`;
const sortie = await fetch(`${ORIGIN}/auth/deconnexion`, {
  method: 'POST',
  redirect: 'manual',
  headers: { cookie: `${nom}=base64-eyJmYXV4Ijp0cnVlfQ` },
});
const setCookie = sortie.headers.getSetCookie?.() ?? [];
const effacement = setCookie.filter((c) => c.startsWith(nom) && /Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(c));

verifie('la route répond 303', sortie.status === 303, `reçu ${sortie.status}`);
verifie('elle redirige vers / sans changer d’origine', sortie.headers.get('location') === '/', sortie.headers.get('location') ?? '(aucune)');
verifie('elle efface le cookie de session', effacement.length > 0, effacement[0]?.slice(0, 60) ?? (setCookie.join(' | ').slice(0, 120) || '(aucun Set-Cookie)'));

// 2. Sans cookie, /app renvoie vers /connexion : l'état d'après-déconnexion.
const app = await fetch(`${ORIGIN}/app`, { redirect: 'manual' });
const vers = app.headers.get('location') ?? '';
verifie('sans session, /app renvoie vers /connexion', [307, 302, 303].includes(app.status) && vers.includes('/connexion'), `${app.status} ${vers}`);

console.log(echecs === 0 ? '\nTOUT PASSE' : `\n${echecs} ÉCHEC(S)`);
process.exit(echecs === 0 ? 0 : 1);
