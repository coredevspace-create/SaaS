/**
 * Faux projet Supabase, le strict nécessaire pour éprouver /connexion.
 *
 * Pourquoi : les parcours mot de passe, inscription, oubli et code demandent
 * un compte, donc une ÉCRITURE dans un projet Supabase. Le seul projet
 * disponible ici est celui de PRODUCTION, et y créer des comptes de recette
 * n'est pas une chose à faire depuis une machine d'intégration.
 *
 * Ce serveur ne prouve donc pas le comportement de Supabase — il prouve
 * celui de NOTRE page : ce qu'elle envoie, et ce qu'elle affiche en retour.
 * Les codes d'erreur renvoyés ici sont ceux que GoTrue renvoie vraiment
 * (invalid_credentials, email_not_confirmed, over_request_rate_limit…).
 *
 *   node tests/faux-supabase.mjs        # écoute sur :54321
 */
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 54321);

/** Comptes de ce faux projet. */
export const COMPTES = {
  'lea@exemple.fr': { password: 'motdepasse8', confirme: true },
  'pasconfirme@exemple.fr': { password: 'motdepasse8', confirme: false },
};
const CODE_VALIDE = '424242';
/** Adresse qui déclenche un 429, pour voir le message « trop de tentatives ». */
const TROP = 'trop@exemple.fr';

/* La signature doit être un base64url de longueur valide : la bibliothèque
   décode les trois morceaux du jeton avant de décider quoi en faire, et un
   « signature-factice » la fait échouer bien avant tout appel réseau.
   L'algorithme annoncé est HS256 (symétrique) : auth-js sait alors qu'il ne
   peut pas vérifier la signature lui-même et demande /auth/v1/user — que ce
   faux serveur sert. C'est exactement ce que fait un projet Supabase qui
   utilise encore le secret JWT historique. */
const SIGNATURE = Buffer.alloc(32, 7).toString('base64url');
const session = (email) => ({
  access_token: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.${Buffer.from(
    JSON.stringify({ sub: 'u-faux', email, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }),
  ).toString('base64url')}.${SIGNATURE}`,
  refresh_token: 'refresh-factice',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: 'u-faux', email, app_metadata: { provider: 'email' }, user_metadata: {}, aud: 'authenticated' },
});

const lire = (req) =>
  new Promise((resolve) => {
    let brut = '';
    req.on('data', (c) => (brut += c));
    req.on('end', () => {
      try {
        resolve(JSON.parse(brut || '{}'));
      } catch {
        resolve({});
      }
    });
  });

export function demarrer(port = PORT) {
  const vues = [];
  const serveur = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const corps = req.method === 'POST' || req.method === 'PUT' ? await lire(req) : {};
    vues.push({ methode: req.method, chemin: url.pathname, requete: url.search, corps });

    const envoyer = (statut, donnees) => {
      res.writeHead(statut, {
        'content-type': 'application/json',
        'access-control-allow-origin': req.headers.origin ?? '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': '*',
        'access-control-allow-credentials': 'true',
      });
      res.end(JSON.stringify(donnees));
    };

    if (req.method === 'OPTIONS') return envoyer(200, {});

    // Réglages du projet : sert à griser le bouton Google.
    if (url.pathname === '/auth/v1/settings')
      return envoyer(200, { external: { google: process.env.FAUX_GOOGLE === '1' }, disable_signup: false });

    // Connexion par mot de passe.
    if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
      const { email, password } = corps;
      if (email === TROP)
        return envoyer(429, { code: 'over_request_rate_limit', error_code: 'over_request_rate_limit', msg: 'Request rate limit reached' });
      const compte = COMPTES[email];
      if (!compte || compte.password !== password)
        return envoyer(400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      if (!compte.confirme)
        return envoyer(400, { code: 'email_not_confirmed', error_code: 'email_not_confirmed', msg: 'Email not confirmed' });
      return envoyer(200, session(email));
    }

    // Inscription. Confirmation d'email activée : pas de session en retour.
    if (url.pathname === '/auth/v1/signup') {
      const { email } = corps;
      if (COMPTES[email])
        return envoyer(422, { code: 'user_already_exists', error_code: 'user_already_exists', msg: 'User already registered' });
      return envoyer(200, { id: 'u-neuf', email, confirmation_sent_at: new Date().toISOString(), user_metadata: {} });
    }

    // Envoi d'un code (ou d'un lien) par email.
    if (url.pathname === '/auth/v1/otp') {
      if (corps.email === TROP)
        return envoyer(429, { code: 'over_email_send_rate_limit', error_code: 'over_email_send_rate_limit', msg: 'For security purposes' });
      return envoyer(200, {});
    }

    // Vérification du code.
    if (url.pathname === '/auth/v1/verify') {
      if (corps.token !== CODE_VALIDE)
        return envoyer(403, { code: 'otp_expired', error_code: 'otp_expired', msg: 'Token has expired or is invalid' });
      return envoyer(200, session(corps.email ?? 'lea@exemple.fr'));
    }

    // Mot de passe oublié : GoTrue répond 200 même pour une adresse inconnue.
    if (url.pathname === '/auth/v1/recover') return envoyer(200, {});

    // Lecture / mise à jour du compte connecté.
    if (url.pathname === '/auth/v1/user') {
      if (req.method === 'PUT') {
        if ((corps.password ?? '').length < 6)
          return envoyer(422, { code: 'weak_password', error_code: 'weak_password', msg: 'Password is too weak' });
        return envoyer(200, session('lea@exemple.fr').user);
      }
      return envoyer(200, session('lea@exemple.fr').user);
    }

    // Rafraîchissement du jeton.
    if (url.pathname === '/auth/v1/token') return envoyer(200, session('lea@exemple.fr'));

    // Base de données : un profil sans date de naissance.
    if (url.pathname.startsWith('/rest/v1/profiles')) return envoyer(200, req.method === 'GET' ? [] : {});
    if (url.pathname.startsWith('/rest/v1/')) return envoyer(200, []);

    return envoyer(404, { msg: 'non géré par le faux Supabase : ' + url.pathname });
  });

  return new Promise((resolve) => {
    serveur.listen(port, '127.0.0.1', () => resolve({ serveur, vues, CODE_VALIDE, TROP }));
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serveur } = await demarrer();
  console.log(`faux Supabase sur http://127.0.0.1:${serveur.address().port}`);
}
