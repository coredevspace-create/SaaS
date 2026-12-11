import React from 'react';
import { AbsoluteFill, Html5Audio, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { GlProbe } from './scene/GlProbe.tsx';
import { cadragePlan, type Timeline } from '@storybloc/shared';
import { Shot } from './scene/Shot.tsx';
import { Captions, type CaptionStyle } from './Captions.tsx';
import { Fx } from './Fx.tsx';
import { Headline } from './Headline.tsx';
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
  /**
   * Fait écrire au rendu le pilote WebGL réellement utilisé, pour que le banc
   * GPU puisse refuser une mesure faite sur SwiftShader. Jamais activé en
   * production.
   */
  probeGl?: boolean;
  captionStyle?: CaptionStyle;
};

export const StoryblocVideo: React.FC<VideoProps> = ({
  timeline,
  kind,
  shadows,
  extrasMode,
  antialias,
  canvasScale = 1,
  probeGl = false,
  captionStyle = 'reference',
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

  // Un seul calcul de cadrage par image, partagé par la caméra 3D et par les
  // sous-titres : c'est lui qui dit aussi où le visage tombe dans l'image.
  const cadrage = cadragePlan(shot.spec, progress, width / height);

  return (
    <AbsoluteFill style={{ backgroundColor: '#1b1a24', filter: 'saturate(1.22) contrast(1.12) brightness(1.04)' }}>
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
        {probeGl && <GlProbe />}
        <Shot
          spec={shot.spec}
          cast={timeline.cast}
          cadrage={cadrage.sortie}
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
            'radial-gradient(125% 85% at 50% 44%, rgba(0,0,0,0) 46%, rgba(12,8,24,0.18) 80%, rgba(10,6,20,0.38) 100%)',
          pointerEvents: 'none',
        }}
      />
      <AbsoluteFill
        style={{
          background: 'linear-gradient(180deg, rgba(255,206,130,0.13) 0%, rgba(255,255,255,0) 52%, rgba(90,130,200,0.10) 100%)',
          mixBlendMode: 'screen',
          pointerEvents: 'none',
        }}
      />

      {/* Les sous-titres sont du HTML PAR-DESSUS le canvas, pas de la 3D.
          C'est ce qui permet le contour épais, les polices système et un coût
          de rastérisation négligeable. */}
      {shot.spec.fx && <Fx fx={shot.spec.fx} progress={progress} />}

      {shot.spec.headline && <Headline headline={shot.spec.headline} progress={progress} />}

      <Captions words={timeline.words} style={captionStyle} visage={cadrage.visage} />

      {/* La voix est muxée par Remotion au rendu. Html5Audio gère seul son
          delayRender : l'image n'est pas capturée avant que l'audio soit prêt. */}
      {timeline.audio && (
        <Html5Audio src={/^https?:/.test(timeline.audio) ? timeline.audio : staticFile(timeline.audio)} />
      )}
    </AbsoluteFill>
  );
};
