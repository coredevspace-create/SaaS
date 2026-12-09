/**
 * Mode de rendu — lu à l'identique par le worker et par l'interface.
 *
 * C'est la seule façon d'éviter que l'estimation affichée décrive une
 * architecture que le worker n'utilise pas. Aujourd'hui `apps/worker/src/render.ts`
 * appelle `renderMedia` en local : Remotion Lambda n'est branché nulle part, et
 * une estimation calculée sur 20 Lambdas serait fausse d'un facteur six.
 */

export type RenderMode = 'local' | 'lambda';

export type RenderConfig = {
  mode: RenderMode;
  /** Valeur passée à `concurrency` de renderMedia, ou nombre de Lambdas. */
  concurrency: number;
};

export const DEFAULT_RENDER_CONFIG: RenderConfig = { mode: 'local', concurrency: 4 };

export function readRenderConfig(
  env: Record<string, string | undefined> = typeof process === 'undefined' ? {} : process.env,
): RenderConfig {
  const mode: RenderMode = env.RENDER_MODE === 'lambda' ? 'lambda' : 'local';
  const raw = Number(env.RENDER_CONCURRENCY);
  const fallback = mode === 'lambda' ? 20 : DEFAULT_RENDER_CONFIG.concurrency;
  const concurrency = Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : fallback;
  return { mode, concurrency };
}
