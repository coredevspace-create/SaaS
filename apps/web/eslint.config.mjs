import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Toute l'interface est en français : l'apostrophe est partout dans le
      // texte JSX et n'a rien de dangereux.
      'react/no-unescaped-entities': 'off',
    },
  },
  globalIgnores(['.next/**', 'next-env.d.ts', 'tests/screens/**']),
]);
