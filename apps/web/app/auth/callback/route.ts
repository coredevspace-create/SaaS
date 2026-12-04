import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safe-next';
import { attribuerParrainage } from '@/lib/affiliation/attribution';

/** Redirection RELATIVE : voir app/auth/deconnexion/route.ts. L'hôte vu par
 *  le serveur Next n'est pas forcément celui tapé par le visiteur, et changer
 *  d'origine en route ferait perdre les cookies qu'on vient de poser. */
const vers = (chemin: string) => new NextResponse(null, { status: 303, headers: { Location: chemin } });

const RESET = '/reinitialiser-mot-de-passe';

/** Prénom fourni par Google, s'il y en a un. */
function nomFourni(meta: Record<string, unknown> | undefined): string | null {
  for (const cle of ['full_name', 'name', 'given_name']) {
    const valeur = meta?.[cle];
    if (typeof valeur === 'string' && valeur.trim()) return valeur.trim();
  }
  return null;
}

/**
 * Retour de Google, du lien magique ou du lien de réinitialisation.
 *
 * Deux formes possibles selon le modèle d'email du projet :
 *   ?code=…                      — flux PKCE (le défaut avec @supabase/ssr) ;
 *   ?token_hash=…&type=…         — ancien format, encore produit par certains
 *                                  modèles d'email personnalisés.
 * Les deux sont acceptées : le propriétaire peut modifier ses modèles sans
 * casser la connexion.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = safeNext(searchParams.get('next'));

  // Google renvoie l'échec dans l'URL plutôt qu'en HTTP : provider pas encore
  // activé, consentement refusé, compte bloqué.
  if (searchParams.get('error') || searchParams.get('error_code')) {
    const refus = searchParams.get('error') === 'access_denied';
    return vers(`/connexion?erreur=${refus ? '1' : 'google'}&next=${encodeURIComponent(next)}`);
  }

  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type');
  if (!code && !tokenHash) return vers('/connexion?erreur=1');

  const supabase = await createClient();
  const { data, error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : await supabase.auth.verifyOtp({
        token_hash: tokenHash as string,
        type: (type as 'email' | 'recovery' | 'invite' | 'magiclink' | 'signup') ?? 'email',
      });

  if (error || !data.user) return vers(`/connexion?erreur=1&next=${encodeURIComponent(next)}`);

  // Réinitialisation : on va choisir le mot de passe, pas remplir un profil.
  if (next === RESET || type === 'recovery') return vers(RESET);

  // Parrainage : rattache ce compte à l'affilié dont il a suivi le lien.
  // Idempotent en base, donc sans effet pour quelqu'un qui se reconnecte.
  await attribuerParrainage(supabase);

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, birth_date')
    .eq('id', data.user.id)
    .maybeSingle();

  // Prénom donné par Google : on ne le pose que si la place est libre, pour
  // ne jamais écraser un nom choisi à la main.
  if (!profile?.display_name) {
    const nom = nomFourni(data.user.user_metadata);
    if (nom) await supabase.from('profiles').update({ display_name: nom }).eq('id', data.user.id);
  }

  if (!profile?.birth_date) return vers(`/bienvenue?next=${encodeURIComponent(next)}`);
  return vers(next);
}
