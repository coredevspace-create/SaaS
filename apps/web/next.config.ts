import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  // packages/shared est du TypeScript brut : Next doit le transpiler.
  transpilePackages: ['@storybloc/shared'],
};

export default config;
