/**
 * PRNG déterministe (mulberry32).
 *
 * CRITIQUE pour le rendu distribué : si la position des extras vient de
 * Math.random(), chaque Lambda produit une disposition différente et on voit
 * les sauts aux jointures des morceaux. Tout aléa doit être semé par le
 * shot_id, jamais par l'horloge.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFromString(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
