import { claimTask, completeTask, failTask, type TaskRow } from './db.ts';
import { HANDLERS, isRetryable, userMessage, type Deps } from './tasks.ts';

/**
 * Traite UNE tâche si la file en contient une. Renvoie la tâche traitée, ou
 * null si la file était vide.
 *
 * L'issue est toujours écrite en base : `complete_task` en cas de succès,
 * `fail_task` sinon — avec remise en file pour une erreur passagère, et pour un
 * rendu en échec définitif, remboursement des crédits dans la même transaction.
 */
export async function runOnce(d: Deps, worker: string): Promise<{ task: TaskRow; outcome: 'done' | 'queued' | 'failed' } | null> {
  const task = await claimTask(d.db, worker);
  if (!task) return null;
  const log = d.log ?? (() => {});
  log(`→ ${task.kind} ${task.project_id} (essai ${task.attempts}/${task.max_attempts})`);
  try {
    await HANDLERS[task.kind](task, d);
    await completeTask(d.db, task.id);
    return { task, outcome: 'done' };
  } catch (e) {
    const retry = isRetryable(e);
    // Le détail technique va dans les logs ; l'utilisateur lit un message clair.
    // Tronqué : certaines erreurs embarquent une URL ou un fichier entier.
    log(`✗ ${task.kind} ${task.project_id} : ${String((e as Error).stack ?? e).slice(0, 1500)}`);
    const outcome = await failTask(d.db, task.id, userMessage(e, task.kind), retry);
    return { task, outcome: outcome === 'queued' ? 'queued' : 'failed' };
  }
}

/** Boucle : vide la file, puis attend `idleMs` avant de regarder à nouveau. */
export async function runLoop(d: Deps, worker: string, opts: { idleMs?: number; signal?: AbortSignal } = {}) {
  const idle = opts.idleMs ?? 2000;
  while (!opts.signal?.aborted) {
    let r: Awaited<ReturnType<typeof runOnce>> = null;
    try {
      r = await runOnce(d, worker);
    } catch (e) {
      // Base injoignable : on attend et on réessaie plutôt que de mourir.
      d.log?.(`file illisible : ${(e as Error).message}`);
    }
    if (!r) await new Promise((res) => setTimeout(res, idle));
  }
}
