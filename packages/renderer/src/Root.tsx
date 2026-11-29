import React from 'react';
import { Composition } from 'remotion';
import { timelineSchema } from '@storybloc/shared';
import { StoryblocVideo } from './Video.tsx';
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
    </>
  );
};
