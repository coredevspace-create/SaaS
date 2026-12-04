/**
 * Les entrées de référence de la normalisation des pseudos.
 *
 * Cette liste est lue par DEUX vérifications :
 *   · `handles.test.ts` — ce que la fonction TypeScript en fait ;
 *   · `supabase/tests/10_normalisation_jumelle.sh` — qui rejoue la MÊME liste
 *     dans PostgreSQL et compare les deux réponses, une par une.
 *
 * C'est ce second test qui garantit qu'une interface annonçant « 37 nouveaux »
 * en créera bien 37 : si les deux normalisations divergeaient d'un seul cas,
 * le compte affiché et le compte créé divergeraient aussi.
 */
export const CAS_NORMALISATION: string[] = [
  'mina.raconte',
  'Mina.Raconte',
  'MINA.RACONTE',
  '@mina.raconte',
  '@@mina.raconte',
  '  @Mina.Raconte  ',
  'https://www.tiktok.com/@mina.raconte',
  'https://www.tiktok.com/@mina.raconte/',
  'https://www.tiktok.com/@mina.raconte?lang=fr',
  'https://www.tiktok.com/@mina.raconte?lang=fr&is_from_webapp=1',
  'https://www.tiktok.com/@mina.raconte#section',
  'www.tiktok.com/@Mina.Raconte',
  'tiktok.com/@mina.raconte',
  'https://m.tiktok.com/@mina.raconte',
  'https://www.tiktok.com/@mina.raconte/video/7231338487075638570',
  'nom_avec_underscore',
  'a',
  '012345678901234567890123',
  'https://vm.tiktok.com/ZGabc123/',
  'https://www.instagram.com/mina',
  'pseudo-avec-tiret',
  'deux mots',
  'accentué',
  '',
  '   ',
  '@',
  'https://www.tiktok.com/@',
  'https://www.tiktok.com/discover',
  'MINA@EXEMPLE.FR',
];
