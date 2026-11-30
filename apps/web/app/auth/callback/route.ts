import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/safe-next';

/**
 * Retour de Google ou du lien magique (flux PKCE) : échange le code contre une
 * session, puis envoie vers l'onboarding si la date de naissance manque.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const next = safeNext(searchParams.get('next'));

  if (!code) return NextResponse.redirect(`${origin}/connexion?erreur=1`);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(`${origin}/connexion?erreur=1&next=${encodeURIComponent(next)}`);

  const { data: profile } = await supabase.from('profiles').select('birth_date').eq('id', data.user.id).maybeSingle();
  if (!profile?.birth_date) return NextResponse.redirect(`${origin}/bienvenue?next=${encodeURIComponent(next)}`);
  return NextResponse.redirect(`${origin}${next}`);
}
