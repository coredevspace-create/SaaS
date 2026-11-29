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
};

export const StoryblocVideo: React.FC<VideoProps> = ({
  timeline,
  kind,
  shadows,
  extrasMode,
  antialias,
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
    <AbsoluteFill style={{ backgroundColor: '#1b1a24' }}>
      <ThreeCanvas
        width={width}
        height={height}
        // antialias OFF : en WebGL logiciel c'est un des postes les plus chers
        // pour un gain quasi nul sur des aplats. Mesuré dans le bench.
        gl={{ antialias, powerPreference: 'high-performance' }}
        dpr={1}
        shadows={shadows}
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

      {/* Les sous-titres sont du HTML PAR-DESSUS le canvas, pas de la 3D.
          C'est ce qui permet le contour épais, les polices système et un coût
          de rastérisation négligeable. */}
      <Captions words={timeline.words} />
    </AbsoluteFill>
  );
};
