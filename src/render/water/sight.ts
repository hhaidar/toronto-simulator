/**
 * Which slopes of a rough water surface does the eye see? Looking down, all of them. Looking along it, mostly those that lean
 * towards the viewer, because the others hide behind them. For a slope drawn from a normal distribution, `x` standard
 * deviations towards the viewer, seen at an angle `k` (tangent of the viewing angle over the standard deviation), the table
 * holds how much further it has to lean to follow the distribution of visible slopes, density ~ φ(x)·max(k + x, 0).
 * The mapping is smooth and keeps order, so a pattern of waves stays the same pattern, only without impossible faces.
 */
export const SIGHT = 64;
const X = 4, K0 = -1.5, K1 = 6.5;

const phi = (x: number): number => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
/** Normal distribution: its power series near the middle, its continued fraction in the tails. */
export function Phi(x: number): number {
  const z = Math.abs(x); let up: number;
  if (z < 3) { let term = z, sum = z; for (let i = 3; term > 1e-9 * sum; i += 2) { term *= (z * z) / i; sum += term; } up = 0.5 - phi(z) * sum; } else { let f = z; for (let i = 14; i > 0; i--) f = z + i / f; up = phi(z) / f; }
  return x > 0 ? 1 - up : up;
}
/** The visible slope with the same rank as x. */
export function seen(x: number, k: number): number {
  const below = Phi(-k), F = (y: number) => k * (Phi(y) - below) + phi(k) - phi(y), want = Phi(x) * (k * Phi(k) + phi(k));
  let lo = -k, hi = 9; for (let i = 0; i < 48; i++) { const m = (lo + hi) / 2; if (F(m) < want) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
/** SIGHT × SIGHT texels of seen(x, k) − x; x runs along rows, k down columns. */
export function buildSight(): Float32Array {
  const t = new Float32Array(SIGHT * SIGHT);
  for (let j = 0; j < SIGHT; j++) for (let i = 0; i < SIGHT; i++) { const x = -X + (2 * X * i) / (SIGHT - 1), k = K0 + ((K1 - K0) * j) / (SIGHT - 1); t[j * SIGHT + i] = seen(x, k) - x; }
  return t;
}
