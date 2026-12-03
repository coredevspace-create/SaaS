import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, isFixtureMode, isSupabaseConfigured } from '@/lib/supabase/env';

/**
 * Proxy (ex-middleware, renommé dans Next 16).
 *
 * 1. Rafraîchit la session Supabase à chaque requête : les Server Components
 *    ne peuvent pas écrire de cookie, c'est ici que le jeton est renouvelé.
 * 2. Protège /app, /admin et /bienvenue : sans session, redirection vers
 *    /connexion avec la page d'origine en paramètre.
 *
 * L'identité est vérifiée par `getClaims()` (signature du JWT), pas par
 * `getSession()` qui lit le cookie sans le vérifier. Le contrôle fin (rôle
 * admin, date de naissance) est refait côté serveur dans chaque layout : le
 * proxy n'est qu'une première barrière.
 */
const PROTECTED = ['/app', '/admin', '/bienvenue'];
const isProtected = (path: string) => PROTECTED.some((p) => path === p || path.startsWith(p + '/'));

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  if (isFixtureMode()) return NextResponse.next();

  const toLogin = () => {
    const url = request.nextUrl.clone();
    url.pathname = '/connexion';
    url.search = '';
    url.searchParams.set('next', path + request.nextUrl.search);
    return NextResponse.redirect(url);
  };

  if (!isSupabaseConfigured()) return isProtected(path) ? toLogin() : NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  if (!signedIn && isProtected(path)) return toLogin();
  if (signedIn && path === '/connexion') {
    const url = request.nextUrl.clone();
    url.pathname = '/app';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  // Tout sauf les fichiers statiques : la landing reste servie sans détour.
  matcher: ['/app/:path*', '/admin/:path*', '/bienvenue', '/connexion', '/reinitialiser-mot-de-passe', '/auth/:path*'],
};
