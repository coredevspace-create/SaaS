import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { readRenderConfig, type Timeline } from '@storybloc/shared';

/**
 * Rendu MP4 depuis le worker (plan B du §7 : workers Docker). Même entrée,
 * même composition et même configuration que packages/renderer/scripts/
 * render.mjs ; Remotion Lambda reste à brancher (il faut un compte AWS).
 */
const ENTRY = join(dirname(fileURLToPath(import.meta.url)), '../../../packages/renderer/src/index.ts');
const BROWSER = process.env.REMOTION_BROWSER_EXECUTABLE || undefined;

/**
 * Même configuration que celle que lit l'interface pour estimer la durée
 * (apps/web/lib/estimate.ts). Les deux doivent décrire la MÊME architecture :
 * une estimation calculée sur Lambda alors que le worker rend en local serait
 * fausse d'un facteur six.
 */
const RENDER = readRenderConfig();
if (RENDER.mode === 'lambda') {
  // Échouer au démarrage plutôt que rendre en local en laissant l'interface
  // promettre des délais Lambda.
  throw new Error(
    'RENDER_MODE=lambda demandé, mais Remotion Lambda n\'est pas branché dans ce worker. ' +
    'Retire la variable ou implémente le chemin Lambda avant de la poser.',
  );
}

let bundled: Promise<string> | null = null;
/** Le bundle Webpack est construit une fois par processus. */
const serveUrl = () => (bundled ??= bundle({ entryPoint: ENTRY, onProgress: () => {} }));

export interface RenderInput {
  timeline: Timeline;
  captionStyle: 'reference' | 'karaoke';
  /** 1 = 1080×1920 ; 2/3 = 720×1280 (offre Essai, §9). */
  scale: number;
  onProgress?: (fraction: number) => void;
}
export interface RenderOutput {
  mp4: Buffer;
  thumbnail: Buffer;
  /** Temps mur du rendu, en secondes. Pour les journaux, pas pour le prix. */
  seconds: number;
  /**
   * Durée de la VIDÉO produite, en secondes.
   *
   * C'est elle qui est facturée : le prix du rendu (`couts.ts`) est un prix
   * par seconde de vidéo, pas par seconde de machine. Les confondre revenait
   * à facturer 229 s pour une vidéo de 29 s, soit huit fois trop.
   */
  videoSeconds: number;
}
export type RenderVideo = (input: RenderInput) => Promise<RenderOutput>;

export const renderVideo: RenderVideo = async ({ timeline, captionStyle, scale, onProgress }) => {
  const t0 = Date.now();
  const url = await serveUrl();
  const inputProps = { timeline, kind: 'lambert', shadows: true, extrasMode: 'instanced', antialias: false, captionStyle };
  const composition = await selectComposition({ serveUrl: url, id: 'story', inputProps, browserExecutable: BROWSER });
  const dir = mkdtempSync(join(tmpdir(), 'storybloc-render-'));
  try {
    const out = join(dir, 'video.mp4');
    await renderMedia({
      serveUrl: url,
      composition,
      inputProps,
      codec: 'h264',
      audioCodec: 'aac',
      outputLocation: out,
      scale,
      browserExecutable: BROWSER,
      chromiumOptions: { gl: 'swangle' },
      concurrency: RENDER.concurrency,
      onProgress: ({ progress }) => onProgress?.(progress),
    });
    const thumb = join(dir, 'thumb.jpeg');
    await renderStill({
      serveUrl: url,
      composition,
      inputProps,
      frame: Math.min(30, composition.durationInFrames - 1),
      output: thumb,
      imageFormat: 'jpeg',
      jpegQuality: 80,
      scale: 0.5,
      browserExecutable: BROWSER,
      chromiumOptions: { gl: 'swangle' },
    });
    return {
      mp4: readFileSync(out),
      thumbnail: readFileSync(thumb),
      seconds: (Date.now() - t0) / 1000,
      videoSeconds: composition.durationInFrames / composition.fps,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};
