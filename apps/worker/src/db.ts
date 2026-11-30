import pg from 'pg';

/**
 * Connexion directe à Postgres (chaîne DATABASE_URL du projet Supabase, rôle
 * postgres). Le worker est un service de confiance : il contourne la RLS,
 * comme le rôle service. Une connexion directe plutôt que l'API REST :
 * transactions réelles (le storyboard s'écrit tout ou rien) et `SKIP LOCKED`.
 */
export type Db = pg.Pool;

export function connect(url = process.env.DATABASE_URL): Db {
  if (!url) throw new Error('DATABASE_URL manquante');
  return new pg.Pool({ connectionString: url, max: 4 });
}

/** Exécute `fn` dans une transaction ; annule tout en cas d'erreur. */
export async function tx<T>(db: Db, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await db.connect();
  try {
    await c.query('begin');
    const out = await fn(c);
    await c.query('commit');
    return out;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

export interface TaskRow {
  id: string;
  project_id: string;
  kind: 'storyboard' | 'regenerate_scene' | 'voice' | 'render';
  payload: Record<string, unknown>;
  attempts: number;
  max_attempts: number;
  render_job_id: string | null;
}

export async function claimTask(db: Db, worker: string): Promise<TaskRow | null> {
  const { rows } = await db.query<TaskRow>('select * from claim_task($1)', [worker]);
  return rows[0] ?? null;
}

export const completeTask = (db: Db, id: string) => db.query('select complete_task($1)', [id]);

export async function failTask(db: Db, id: string, error: string, retry: boolean): Promise<string> {
  const { rows } = await db.query<{ fail_task: string }>('select fail_task($1, $2, $3)', [id, error.slice(0, 2000), retry]);
  return rows[0]?.fail_task ?? 'failed';
}
