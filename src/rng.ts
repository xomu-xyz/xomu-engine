// sfc32: integer-only, same output in every JS engine
export type Rng = [number, number, number, number];

export function seedRng(seed: number): Rng {
  const s: Rng = [0x9e3779b9, 0x243f6a88, 0xb7e15162, seed >>> 0];
  for (let i = 0; i < 12; i++) nextU32(s);
  return s;
}

export function nextU32(s: Rng): number {
  const t = (((s[0] + s[1]) | 0) + s[3]) | 0;
  s[3] = (s[3] + 1) | 0;
  s[0] = s[1] ^ (s[1] >>> 9);
  s[1] = (s[2] + (s[2] << 3)) | 0;
  s[2] = (s[2] << 21) | (s[2] >>> 11);
  s[2] = (s[2] + t) | 0;
  return t >>> 0;
}

export function randInt(s: Rng, n: number): number {
  return nextU32(s) % n;
}

export function randFloat(s: Rng): number {
  return nextU32(s) / 4294967296;
}

export function pick<T>(s: Rng, xs: readonly T[]): T {
  return xs[randInt(s, xs.length)];
}

// FNV-1a, for stable ids from strings
export function hash32(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
