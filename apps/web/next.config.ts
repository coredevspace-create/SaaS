import type { NextConfig } from 'next';

const config: NextConfig = {
  // Le paquet partagé est publié en TypeScript source (schémas Zod du pipeline).
  transpilePackages: ['@storybloc/shared'],
  poweredByHeader: false,
  reactStrictMode: true,
};

export default config;
