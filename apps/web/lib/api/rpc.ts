import 'server-only';
import { NextResponse } from 'next/server';
import type { PostgrestError } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { isFixtureMode, isSupabaseConfigured } from '@/lib/supabase/env';
import { generationConfiguree } from '@/lib/ia/disponibilite';
import { fail } from './respond';

/**
 * Les demandes au pipeline passent par des fonctions SQL `security definer`
 * (migration 4), appelées AU NOM de l'utilisateur : elles vérifient elles-mêmes
 * que le projet lui appartient. Le web n'a donc pas besoin de la clé service.
 *
 * Correspondance des codes d'erreur SQL vers HTTP.
 */
export function rpcFailure(e: PostgrestError) {
  switch (e.code) {
    case 'P0001':
      return fail(402, { error: 'insufficient_credits', message: 'Solde insuffisant pour ce rendu.' });
    case 'SB404':
      return fail(404, { error: 'not_found', message: 'Projet ou scène introuvable.' });
    case 'SB409':
      return fail(409, { error: 'conflict', message: e.message });
    case 'SB429':
      return fail(429, { error: 'limit_reached', message: 'Plafond de 5 régénérations atteint pour ce projet.' });
    case 'SB402':
      return fail(403, { error: 'forbidden', message: 'Le mode qualité max est réservé à l’offre Pro.' });
    default:
      console.error('rpc', e);
      return fail(500, { error: 'server_error', message: 'Le serveur n’a pas pu enregistrer la demande.' });
  }
}

/**
 * Client Supabase de l'utilisateur, ou la réponse à renvoyer si le pipeline
 * est inaccessible.
 *
 * `ia: true` exige en plus que les deux clés de génération soient posées
 * (OpenAI pour l'écriture, Anthropic pour la mise en scène et la modération).
 * Sans elles, la demande n'est pas mise en file : elle échouerait chez le
 * worker, après avoir fait patienter l'utilisateur devant une barre de
 * progression. Il lit « Bientôt disponible », et son projet reste en
 * brouillon — à relancer le jour où les clés sont là.
 */
export async function pipelineClient(opts: { ia?: boolean } = {}): Promise<{ ok: true; supabase: Awaited<ReturnType<typeof createClient>> } | { ok: false; res: NextResponse }> {
  if (opts.ia && !generationConfiguree()) {
    return {
      ok: false,
      res: fail(503, {
        error: 'not_configured',
        message: 'Bientôt disponible : la génération ouvre très bientôt. Ton projet est enregistré en brouillon.',
        needs: 'OPENAI_API_KEY et ANTHROPIC_API_KEY',
      }),
    };
  }
  if (isFixtureMode() || !isSupabaseConfigured()) {
    return {
      ok: false,
      res: fail(503, {
        error: 'not_configured',
        message: 'Mode aperçu : le pipeline n’est pas branché sur ce serveur (Supabase non configuré).',
        needs: 'NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY et un worker qui consomme pipeline_tasks',
      }),
    };
  }
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return { ok: false, res: fail(401, { error: 'unauthorized', message: 'connexion requise' }) };
  return { ok: true, supabase };
}
