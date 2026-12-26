/** Demo market için tekrarlanabilir rastgelelik: aynı anahtar her zaman aynı sayıları üretir. */
export type Random = () => number;

export function random(...key: number[]): Random {
  let s = 0x9e3779b9;
  for (const k of key) s = Math.imul(s ^ (k + 0x7f4a7c15), 0x85ebca6b) ^ (s >>> 13);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const normal = (r: Random) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export const between = (r: Random, min: number, max: number) => min + (max - min) * r();
/** Ortalaması 1 olan çarpan. */
export const wobble = (r: Random, spread: number) => Math.exp(spread * normal(r) - (spread * spread) / 2);

/** u (0-1) şansına denk gelen satış adedi. Aynı u ile ortalama artarsa sonuç azalmaz. */
export function poisson(mean: number, u: number) {
  let logP = -mean, sum = Math.exp(logP), k = 0;
  while (sum < u && k < mean * 4 + 60) {
    logP += Math.log(mean / ++k);
    sum += Math.exp(logP);
  }
  return k;
}
