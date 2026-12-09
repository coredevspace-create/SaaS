import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { balayer } from '@/lib/retention/purge';
import { createAdminClient } from '@/lib/supabase/admin';
import { RETENTION_DAYS } from '@/lib/retention/regle';

/**
 * LA TÂCHE PLANIFIÉE DES 90 JOURS. Une fois par jour, déclenchée par Vercel
 * Cron (vercel.json).
 *
 * POURQUOI ICI, ET PAS DANS POSTGRES (pg_cron).
 * Parce que la partie qui compte est la suppression des FICHIERS. Dans
 * Supabase, effacer une ligne de `storage.objects` ne libère pas l'objet
 * stocké : il faut passer par l'API Storage. Un pg_cron aurait donc vidé les
 * colonnes en laissant les fichiers — c'est-à-dire exactement l'inverse de ce
 * que les conditions d'utilisation promettent. Faire le travail là où on
 * peut appeler l'API Storage est la seule version qui tient.
 *
 * AUTHENTIFICATION. Vercel envoie `Authorization: Bearer $CRON_SECRET`. Sans
 * secret configuré, la route REFUSE — y compris en local. Une route qui
 * supprime des fichiers et qui s'ouvre quand sa configuration manque est une
 * mauvaise idée, même sur une préproduction.
 */

export const dynamic = 'force-dynamic';
/* 60 s : le plafond d'une fonction sur l'offre d'entrée de Vercel. Le
   balayage traite donc un lot borné (voir `limit` dans purge.ts) et reprend
   le lendemain s'il en reste — la route est rejouable, c'est tout l'intérêt.
   En cas de retard accumulé, un POST manuel la relance autant de fois qu'il
   faut. */
export const maxDuration = 60;

/* Comparaison à durée constante. `===` sur des chaînes s'arrête au premier
   caractère différent, ce qui laisse fuiter, caractère par caractère, de quoi
   reconstituer le secret par mesure du temps de réponse. L'attaque est
   difficile à travers un réseau, mais la parade tient en trois lignes et la
   route supprime des fichiers. */
function memeSecret(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

function autorise(req: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const entete = req.headers.get('authorization');
  return Boolean(entete) && memeSecret(entete!, `Bearer ${secret}`);
}

async function executer(req: Request) {
  if (!autorise(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const db = createAdminClient();
  if (!db) {
    return NextResponse.json(
      { error: 'not_configured', needs: 'SUPABASE_SECRET_KEY' },
      { status: 503 },
    );
  }

  const debut = Date.now();
  const bilan = await balayer(db);

  /* Le journal part dans les logs de la fonction : c'est le seul endroit où
     l'on verra, dans six mois, qu'un balayage a tourné et ce qu'il a fait. */
  console.info('[expiration]', JSON.stringify({ ...bilan, ms: Date.now() - debut, retentionDays: RETENTION_DAYS }));

  /* 200 même avec des erreurs partielles : les projets non traités seront
     repris demain, et un 500 ferait sonner une alerte pour un incident qui
     se résout tout seul. Les erreurs sont dans le corps et dans le journal. */
  return NextResponse.json({ ok: true, ...bilan, ms: Date.now() - debut });
}

/** Vercel Cron appelle en GET. */
export const GET = executer;
/** POST pour un déclenchement manuel depuis un terminal. */
export const POST = executer;
