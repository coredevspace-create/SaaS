import React from 'react';
import { Composition } from 'remotion';
import { timelineSchema } from '@storybloc/shared';
import { StoryblocVideo } from './Video.tsx';
import { AbsoluteFill, useCurrentFrame } from 'remotion';

/**
 * Composition témoin : aucune 3D, aucun canvas, un simple div.
 * Sert à isoler le coût FIXE par image du pipeline Remotion + Chrome
 * (seek, capture d'écran, encodage) de celui du rendu Three.js.
 */
const Control: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ backgroundColor: '#1b1a24', color: '#fff', fontSize: 120,
      alignItems: 'center', justifyContent: 'center', fontFamily: 'sans-serif' }}>
      {frame}
    </AbsoluteFill>
  );
};
import { demoTimeline, DEMO_DURATION_MS } from './demo/timeline.ts';

const FPS = 30;

export const RemotionRoot: React.FC = () => {
  const durationInFrames = Math.round((DEMO_DURATION_MS / 1000) * FPS);

  return (
    <>
      <Composition
        id="story"
        component={StoryblocVideo}
        durationInFrames={durationInFrames}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={{
          timeline: timelineSchema.parse(demoTimeline),
          kind: 'lambert' as const,
          shadows: false,
          extrasMode: 'instanced' as const,
          antialias: false,
        }}
      />
      <Composition
        id="control"
        component={Control}
        durationInFrames={Math.round((DEMO_DURATION_MS / 1000) * FPS)}
        fps={FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};
