// Écrit le jeu de données de test sous forme de fichiers repris par le CLI.
import { mkdirSync, writeFileSync } from 'node:fs';
import { assembleStaging } from '@storybloc/shared';
import { GOOD_STAGING, INPUT, SCRIPT } from './fixtures.ts';

const dir = process.argv[2] ?? 'out/fixture';
mkdirSync(dir, { recursive: true });
const s = assembleStaging(GOOD_STAGING, SCRIPT, INPUT);
if (s.problems.length) throw new Error(s.problems.join('\n'));
writeFileSync(`${dir}/script.json`, JSON.stringify(SCRIPT, null, 2));
writeFileSync(`${dir}/staging.json`, JSON.stringify({ cast: s.cast, specs: s.specs }, null, 2));
writeFileSync(`${dir}/recurring.json`, JSON.stringify(INPUT.recurring, null, 2));
console.log(dir);
