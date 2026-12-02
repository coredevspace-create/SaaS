/**
 * Donne le rôle admin à un compte existant.
 *
 *     pnpm grant-admin <email>
 *
 * L'adresse est passée en ARGUMENT, jamais écrite dans le dépôt : celui-ci
 * est public, et une adresse en clair dans un fichier versionné y reste même
 * après suppression, dans l'historique git.
 *
 * Le rôle est posé dans `app_metadata`, que seul le rôle service peut écrire.
 * C'est ce qui rend la garde de /admin fiable : un utilisateur ne peut pas
 * s'auto-promouvoir en modifiant son profil, contrairement à `user_metadata`.
 *
 * Idempotent : relancer sur un compte déjà admin ne change rien et le dit.
 */
import { createClient } from '@supabase/supabase-js';

const email = process.argv[2]?.trim().toLowerCase();

function die(message: string, hint?: string): never {
  console.error(`✗ ${message}`);
  if (hint) console.error(`  ${hint}`);
  process.exit(1);
}

if (!email) {
  die('aucune adresse email fournie.', 'Usage : pnpm grant-admin <email>');
}
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  die(`« ${email} » n'est pas une adresse email valide.`);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url) die('NEXT_PUBLIC_SUPABASE_URL manquante.', 'Ajoute-la dans .env.local ou exporte-la.');
if (!secret) {
  die(
    'SUPABASE_SECRET_KEY manquante.',
    "C'est la clé SECRÈTE (sb_secret_…), pas la clé publiable. Elle ne doit jamais atteindre le navigateur.",
  );
}

const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

/** L'API admin ne cherche pas par email : on pagine jusqu'à trouver. */
async function findByEmail(target: string) {
  const PER_PAGE = 200;
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: PER_PAGE });
    if (error) die(`lecture des comptes impossible : ${error.message}`);
    const hit = data.users.find((u) => u.email?.toLowerCase() === target);
    if (hit) return hit;
    if (data.users.length < PER_PAGE) return null;
  }
  return null;
}

const user = await findByEmail(email);

if (!user) {
  die(
    `aucun compte pour « ${email} ».`,
    "Connecte-toi d'abord une fois sur le site avec cette adresse : le compte est créé à la première connexion, pas par ce script.",
  );
}

if (!user.email_confirmed_at) {
  die(
    `le compte « ${email} » existe mais son adresse n'est pas confirmée.`,
    'Ouvre le lien de connexion reçu par email, puis relance ce script.',
  );
}

const current = (user.app_metadata ?? {}) as { role?: string };
if (current.role === 'admin') {
  console.log(`✓ « ${email} » est déjà admin. Rien à faire.`);
  process.exit(0);
}

const { error } = await admin.auth.admin.updateUserById(user.id, {
  // On fusionne : écraser app_metadata effacerait le fournisseur d'identité.
  app_metadata: { ...current, role: 'admin' },
});
if (error) die(`mise à jour impossible : ${error.message}`);

console.log(`✓ « ${email} » est maintenant admin.`);
console.log('  Le rôle est lu dans le JWT : il faut se déconnecter et se reconnecter pour qu’il prenne effet.');
