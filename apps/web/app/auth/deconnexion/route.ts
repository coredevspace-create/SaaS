import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';

/** Déconnexion en POST uniquement : un lien GET pourrait être déclenché par une image tierce. */
export async function POST(request: NextRequest) {
  if (isSupabaseConfigured()) await (await createClient()).auth.signOut();
  return NextResponse.redirect(new URL('/', request.url), { status: 303 });
}
