import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';

/** Déconnexion en POST uniquement : un lien GET pourrait être déclenché par une image tierce. */
export async function POST() {
  if (isSupabaseConfigured()) await (await createClient()).auth.signOut();

  /* Location RELATIVE, et non `new URL('/', request.url)`.
     `request.url` porte l'hôte vu par le serveur Next, pas forcément celui
     tapé par le visiteur : en local, une requête vers 127.0.0.1 était
     redirigée vers localhost. Deux origines différentes pour le navigateur —
     les cookies effacés par signOut() l'auraient été sur la première, et la
     page d'arrivée aurait relu ceux de la seconde. Derrière un domaine
     apex/www mal aligné, la déconnexion aurait semblé ne rien faire.
     Une Location relative est valide (RFC 7231 §7.1.2) et reste sur l'origine
     d'où vient la requête. 303 : la suite se consulte en GET. */
  return new NextResponse(null, { status: 303, headers: { Location: '/' } });
}
