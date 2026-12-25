/**
 * How far the light of every fixed lamp gets before the first building stops it, for 64 directions around the lamp. Without it a street lamp also lights the yard behind the
 * houses. Computed from the ground plans while loading; lighting.wgsl looks up one number per lamp. Directions are counted along a square standing on its corner
 * (|x| + |z| = 1) instead of a circle: no arc tangent for any pixel. Kept is one over the distance, the distance measured as |x| + |z| too: along a straight wall that
 * number changes evenly from one direction to the next, so what is mixed from two neighbours meets the wall exactly and the edge of the shadow has no teeth.
 */
export const REACH_DIRS = 64;
/** What stands for a wall one metre away; 0: nothing in the way. */
export const REACH_ONE = 65535;
const CELL = 32;
interface House { readonly outer: readonly number[]; readonly y0: number; readonly y1: number }

/** Place of a direction along the square, 0 to 4. */
export const around = (x: number, z: number): number => { const p = x / (Math.abs(x) + Math.abs(z) || 1); return z >= 0 ? 1 - p : 3 + p; };
const RAY = Array.from({ length: REACH_DIRS }, (_, k) => { const a = (k / REACH_DIRS) * 4, x = a < 2 ? 1 - a : a - 3; return [x, (a < 2 ? 1 : -1) * (1 - Math.abs(x))] as const; });

function holds(o: readonly number[], x: number, z: number): boolean {
  let odd = false; for (let i = 0, k = o.length - 2; i < o.length; k = i, i += 2) if (o[i + 1]! > z !== o[k + 1]! > z && x < o[i]! + ((z - o[i + 1]!) / (o[k + 1]! - o[i + 1]!)) * (o[k]! - o[i]!)) odd = !odd; return odd;
}

/** `lamps`: 12 numbers each as in Renderer.setStaticLights. `pause` lets the page breathe in between. */
export async function reachOf(lamps: Float32Array, count: number, houses: Iterable<House>, pause: () => Promise<unknown> | undefined = () => undefined): Promise<Uint16Array> {
  const out = new Uint16Array(count * REACH_DIRS), cells = new Map<number, House[]>(), key = (i: number, j: number) => i * 65536 + j, seen = new Map<House, number>(), dist = new Float32Array(REACH_DIRS);
  for (const b of houses) {
    if (b.y0 > 2.5 || b.y1 < 4) continue; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < b.outer.length; i += 2) { x0 = Math.min(x0, b.outer[i]!); x1 = Math.max(x1, b.outer[i]!); z0 = Math.min(z0, b.outer[i + 1]!); z1 = Math.max(z1, b.outer[i + 1]!); }
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const l = cells.get(key(i, j)); if (l) l.push(b); else cells.set(key(i, j), [b]); }
  }
  for (let n = 0; n < count; n++) {
    if (n % 1500 === 1499) await pause();
    const x = lamps[n * 12]!, y = lamps[n * 12 + 1]!, z = lamps[n * 12 + 2]!, r = Math.min(50, lamps[n * 12 + 3]!); if (y < 0) continue; dist.fill(Infinity); let any = false;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (const b of cells.get(key(i, j)) ?? []) {
      if (seen.get(b) === n || b.y1 < y) continue; seen.set(b, n); const o = b.outer; if (holds(o, x, z)) continue; // (a lamp under a roof, or in an entrance: its own house does not darken it)
      for (let e = 0, k = o.length - 2; e < o.length; k = e, e += 2) {
        const ax = o[k]! - x, az = o[k + 1]! - z, ex = o[e]! - o[k]!, ez = o[e + 1]! - o[k + 1]!, l2 = ex * ex + ez * ez; if (l2 < 1e-6) continue;
        const near = Math.max(0, Math.min(1, -(ax * ex + az * ez) / l2)); if (Math.hypot(ax + ex * near, az + ez * near) > r) continue;
        let a = around(ax, az), w = around(ax + ex, az + ez) - a; if (w > 2) w -= 4; else if (w < -2) w += 4; if (w < 0) { a += w; w = -w; }
        const c = ax * ez - az * ex; for (let q = Math.ceil((a / 4) * REACH_DIRS); q <= ((a + w) / 4) * REACH_DIRS; q++) { const s = (q + REACH_DIRS * 2) % REACH_DIRS, [ux, uz] = RAY[s]!, t = c / (ux * ez - uz * ex); if (t > 0 && t < dist[s]!) { dist[s] = t; any = true; } }
      }
    }
    if (any) for (let d = 0; d < REACH_DIRS; d++) out[n * REACH_DIRS + d] = REACH_ONE / Math.max(1, dist[d]!);
  }
  return out;
}
