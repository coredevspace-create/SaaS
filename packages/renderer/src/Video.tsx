import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import type { Timeline } from '@storybloc/shared';
import { Shot } from './scene/Shot.tsx';
import { Captions } from './Captions.tsx';
import type { MaterialKind } from './scene/Character.tsx';

export type VideoProps = {
  timeline: Timeline;
  /** Variables du bench — en production ce seront des constantes. */
  kind: MaterialKind;
  shadows: boolean;
  extrasMode: 'instanced' | 'naive';
  antialias: boolean;
  /**
   * Taille RÉELLE du canvas WebGL, en fraction de la composition.
   * 1 = 1080x1920 ; 2/3 = 720x1280 remonté en CSS.
   * Attention : passer `scale` à renderMedia ne suffit PAS — ThreeCanvas prend
   * sa taille de useVideoConfig(), donc le canvas resterait en pleine
   * résolution et seule l'image finale serait réduite.
   */
  canvasScale?: number;
};

export const StoryblocVideo: React.FC<VideoProps> = ({
  timeline,
  kind,
  shadows,
  extrasMode,
  antialias,
  canvasScale = 1,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const tMs = (frame / fps) * 1000;

  // Un seul plan visible à la fois. Recherche pure, sans état : la même image
  // donne toujours le même plan, sur n'importe quelle machine.
  const idx = Math.max(
    0,
    timeline.shots.findIndex((s) => tMs >= s.startMs && tMs < s.endMs),
  );
  const shot = timeline.shots[idx] ?? timeline.shots[timeline.shots.length - 1]!;
  const progress = Math.min(1, Math.max(0, (tMs - shot.startMs) / (shot.endMs - shot.startMs)));

  return (
    <AbsoluteFill style={{ backgroundColor: '#1b1a24', filter: 'saturate(1.1) contrast(1.06)' }}>
      <ThreeCanvas
        width={Math.round(width * canvasScale)}
        height={Math.round(height * canvasScale)}
        // le canvas est rendu plus petit puis étiré en CSS : c'est le seul
        // moyen de réduire réellement le travail de rastérisation
        style={{ width: '100%', height: '100%' }}
        // antialias OFF : en WebGL logiciel c'est un des postes les plus chers
        // pour un gain quasi nul sur des aplats. Mesuré dans le bench.
        gl={{ antialias, powerPreference: 'high-performance' }}
        dpr={1}
        shadows={shadows ? 'soft' : false}
        flat
      >
        <Shot
          spec={shot.spec}
          cast={timeline.cast}
          progress={progress}
          kind={kind}
          shadows={shadows}
          extrasMode={extrasMode}
        />
      </ThreeCanvas>

      {/* Étalonnage et vignette : deux calques CSS par-dessus le canvas.
          Coût de rendu nul (c'est le compositeur du navigateur qui travaille)
          et c'est ce qui fait passer une image de "sortie de moteur 3D" à
          "image filmée". */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(120% 80% at 50% 42%, rgba(0,0,0,0) 38%, rgba(10,6,20,0.26) 78%, rgba(8,4,16,0.5) 100%)',
          pointerEvents: 'none',
        }}
      />
      <AbsoluteFill
        style={{
          background: 'linear-gradient(180deg, rgba(255,214,150,0.10) 0%, rgba(255,255,255,0) 45%, rgba(70,110,180,0.09) 100%)',
          mixBlendMode: 'overlay',
          pointerEvents: 'none',
        }}
      />

      {/* Les sous-titres sont du HTML PAR-DESSUS le canvas, pas de la 3D.
          C'est ce qui permet le contour épais, les polices système et un coût
          de rastérisation négligeable. */}
      <Captions words={timeline.words} />
    </AbsoluteFill>
  );
};
