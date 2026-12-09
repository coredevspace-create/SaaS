import { NextResponse, after, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, isFixtureMode, isSupabaseConfigured } from '@/lib/supabase/env';
import { COOKIE_CLIC, COOKIE_REF, COOKIE_VISITEUR, JOURS_ATTRIBUTION, normaliserCode } from '@/lib/affiliation/cookies';

/**
 * Proxy (ex-middleware, renommé dans Next 16).
 *
 * 1. Repère `?ref=code` sur n'importe quelle page, pose les cookies de
 *    parrainage et enregistre le clic.
 * 2. Rafraîchit la session Supabase : les Server Components ne peuvent pas
 *    écrire de cookie, c'est ici que le jeton est renouvelé.
 * 3. Protège /app, /admin et /bienvenue : sans session, redirection vers
 *    /connexion avec la page d'origine en paramètre.
 *
 * L'identité est vérifiée par `getClaims()` (signature du JWT), pas par
 * `getSession()` qui lit le cookie sans le vérifier. Le contrôle fin (rôle
 * admin, date de naissance) est refait côté serveur dans chaque layout : le
 * proxy n'est qu'une première barrière.
 *
 * Le proxy tourne désormais sur TOUTES les pages — il fallait bien ça pour
 * voir passer `?ref=` sur la landing. Il sort donc tout de suite quand la
 * page n'a besoin ni de session ni de parrainage : aucun appel réseau n'est
 * fait pour servir la page d'accueil.
 */
const PROTECTED = ['/app', '/admin', '/bienvenue'];
const isProtected = (path: string) => PROTECTED.some((p) => path === p || path.startsWith(p + '/'));
/** Pages qui ont besoin de connaître la session (protégées, ou qui redirigent si connecté). */
const besoinSession = (path: string) => isProtected(path) || path === '/connexion' || path === '/reinitialiser-mot-de-passe' || path.startsWith('/auth/');

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  let response = NextResponse.next({ request });

  // ---------- 1. parrainage ----------
  const code = normaliserCode(request.nextUrl.searchParams.get('ref'));
  if (code) response = marquerParrainage(request, response, code);

  if (isFixtureMode()) return response;

  const toLogin = () => {
    const url = request.nextUrl.clone();
    url.pathname = '/connexion';
    url.search = '';
    url.searchParams.set('next', path + request.nextUrl.search);
    return NextResponse.redirect(url);
  };

  if (!besoinSession(path)) return response;
  if (!isSupabaseConfigured()) return isProtected(path) ? toLogin() : response;

  // ---------- 2. session ----------
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        const suite = NextResponse.next({ request });
        // Les cookies de parrainage posés plus haut vivent sur `response` :
        // on les reporte, sinon un clic sur un lien d'affiliation suivi d'un
        // rafraîchissement de session perdrait l'attribution.
        for (const c of response.cookies.getAll()) suite.cookies.set(c);
        response = suite;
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

/**
 * Pose les cookies de parrainage et enregistre le clic.
 *
 * Le premier lien suivi gagne : si un cookie existe déjà, on n'écrase rien.
 * C'est la règle annoncée aux affiliés, et c'est aussi ce que fait
 * attribute_referral() en base — les deux doivent dire la même chose.
 *
 * L'enregistrement part dans `after()` : la page n'attend pas la base de
 * données pour s'afficher.
 */
function marquerParrainage(request: NextRequest, response: NextResponse, code: string): NextResponse {
  const dejaVu = request.cookies.get(COOKIE_REF)?.value;
  if (dejaVu && normaliserCode(dejaVu)) return response;

  const visiteur = request.cookies.get(COOKIE_VISITEUR)?.value ?? crypto.randomUUID();
  const options = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: request.nextUrl.protocol === 'https:',
    path: '/',
    maxAge: JOURS_ATTRIBUTION * 24 * 60 * 60,
  };
  response.cookies.set(COOKIE_REF, code, options);
  response.cookies.set(COOKIE_VISITEUR, visiteur, options);
  response.cookies.set(COOKIE_CLIC, new Date().toISOString(), options);

  if (!isSupabaseConfigured()) return response;

  const referent = request.headers.get('referer');
  let hote: string | null = null;
  try {
    hote = referent ? new URL(referent).hostname : null;
  } catch {
    hote = null;
  }

  after(async () => {
    try {
      // Appel direct à PostgREST : la fonction est SECURITY DEFINER et
      // ouverte à `anon`, elle ne révèle rien (elle ne répond jamais qu'un
      // code existe). Pas de client supabase-js ici, pour ne rien charger de
      // plus sur le chemin de la landing.
      await fetch(`${SUPABASE_URL}/rest/v1/rpc/record_referral_click`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY, authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}` },
        body: JSON.stringify({ p_code: code, p_visitor: visiteur, p_path: request.nextUrl.pathname, p_referrer_host: hote }),
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      // Un clic non compté ne doit jamais casser une page.
    }
  });

  return response;
}

export const config = {
  // Toutes les pages, sauf les fichiers servis tels quels : `?ref=` peut
  // arriver n'importe où. Les pages sans session sortent immédiatement.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|mp4|webm|txt|xml|json|webmanifest)$).*)'],
};
