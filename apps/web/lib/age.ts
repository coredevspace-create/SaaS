/** Majorité numérique en France (loi du 7 juillet 2023) : 15 ans. */
export const MIN_AGE = 15;
/** Stripe exige un titulaire majeur pour payer. */
export const PAY_AGE = 18;

/** Âge révolu à une date donnée, à partir d'une date ISO AAAA-MM-JJ. */
export function ageOn(birthIso: string, on = new Date()): number {
  const [y, m, d] = birthIso.split('-').map(Number) as [number, number, number];
  let age = on.getFullYear() - y;
  const before = on.getMonth() + 1 < m || (on.getMonth() + 1 === m && on.getDate() < d);
  if (before) age--;
  return age;
}
