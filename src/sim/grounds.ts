/**
 * The pavement in front of clubs: where along the wall a line can stand and how far out somebody may be, so that the way past stays free, and neighbours' doors, trees and the kerb too.
 * Laid out once with the posts (posts.ts, in the worker); the people are in nights.ts.
 */
import { SCENE, type Fronts } from './fronts.ts';
import type { Walk } from './walk.ts';
import { hash2 } from './util.ts';

/** Metres along the front to either side that a club can use, and between two places that were looked at. */ export const SPAN = 27, STEP = 0.3, COLS = Math.round((2 * SPAN) / STEP) + 1;
/** What stays free for those who walk by, measured between shoulders. */ export const PASSAGE = 1.4;
/** The pavement in front of a club. Places are written as `u` metres along t from the middle of the door and `v` metres out from the wall. */
export interface Ground {
  seed: number; /** Place in Doors. */ door: number; x: number; z: number; nx: number; nz: number; tx: number; tz: number; /** Half the width of the door. */ half: number; open: number; close: number;
  /** On which side the line is. */ side: number; /** Per column: how far out somebody may stand, 0 = nobody (a door, no wall, too narrow); and where the asphalt begins. */ depth: Float32Array; kerb: Float32Array; /** Posts of others close by: x, z. */ near: Float32Array;
}

/** Looks at the pavement before every club, before anybody else puts something there. */
export function layGrounds(w: Walk, F: Fronts, seed: number): Ground[] {
  const out: Ground[] = [], D = F.doors;
  for (let f = 0; f < F.n; f++) {
    if (F.scene[f] !== SCENE.Club) continue; let door = -1; for (let d = 0; d < D.n && door < 0; d++) if (D.x[d] === F.x[f] && D.z[d] === F.z[f]) door = d; if (door < 0) continue;
    const g: Ground = { seed: F.seed[f]!, door, x: F.x[f]!, z: F.z[f]!, nx: F.nx[f]!, nz: F.nz[f]!, tx: F.tx[f]!, tz: F.tz[f]!, half: D.wide[door]! / 2, open: D.open[door]!, close: D.close[door]!, side: 1, depth: new Float32Array(COLS), kerb: new Float32Array(COLS), near: new Float32Array(0) }, raw = new Float32Array(COLS), ok = new Uint8Array(50);
    for (let j = 0; j < COLS; j++) {
      const u = j * STEP - SPAN, X = g.x + g.tx * u, Z = g.z + g.tz * u; let k = 0, kerb = 9; for (; k < 45; k++) { const v = 0.4 + k * 0.2, x = X + g.nx * v, z = Z + g.nz * v; if (w.net.road.at(x, z)) { kerb = v; break; } ok[k] = w.stands(x, z, 0.27) && !w.bump(x, z, 0.28) ? 1 : 0; } g.kerb[j] = kerb;
      if (!w.noGo.at(X - g.nx * 0.7, Z - g.nz * 0.7) || !ok[0]) continue; // (a gap between two houses, something against the wall)
      // the way for the others: as far out as it goes
      const need = Math.round(PASSAGE / 0.2); let c = k - 2 - need, hit = -1; for (; c >= 2 && hit < 0; c--) { let all = 1; for (let q = c; q <= c + need && all; q++) all = ok[q]!; if (all) hit = c; } if (hit < 0) continue; let far = 0; while (far < hit && ok[far]) far++; raw[j] = Math.max(0, 0.4 + (Math.min(far, hit) - 1) * 0.2 - 0.12);
    }
    const shut = (u: number, r: number) => { for (let j = Math.max(0, Math.ceil((u - r + SPAN) / STEP)); j < COLS && j * STEP - SPAN <= u + r; j++) raw[j] = 0; };
    for (let d = 0; d < D.n; d++) { const dx = D.x[d]! - g.x, dz = D.z[d]! - g.z; if (Math.abs(dx) + Math.abs(dz) > SPAN * 1.5 || Math.abs(dx * g.nx + dz * g.nz) > 1.6) continue; shut(dx * g.tx + dz * g.tz, D.wide[d]! / 2 + (d === door ? 0.3 : 0.45)); }
    for (let j = 0; j < COLS; j++) { let m = 9; for (let q = Math.max(0, j - 2); q <= Math.min(COLS - 1, j + 2); q++) if (raw[q]! < m) m = raw[q]!; g.depth[j] = m < 0.42 ? 0 : m; }
    // two clubs next door to each other share the pavement between them
    for (let q = 0; q < F.n; q++) if (q !== f && F.scene[q] === SCENE.Club) { const dx = F.x[q]! - g.x, dz = F.z[q]! - g.z, u = dx * g.tx + dz * g.tz; if (Math.abs(dx * g.nx + dz * g.nz) < 3 && Math.abs(u) < 2 * SPAN) for (let j = 0; j < COLS; j++) { const v = j * STEP - SPAN; if (Math.abs(v - u) < Math.abs(v) + 1) g.depth[j] = 0; } }
    const room = (s: number) => { let n = 0; for (let u = g.half + 0.5; u < 17; u += STEP) n += Math.min(1, g.depth[Math.round((s * u + SPAN) / STEP)]!); return n; }, a = room(1), b = room(-1); g.side = Math.abs(a - b) < 0.25 * Math.max(a, b) ? (hash2(g.seed % 1000003, seed) < 0.5 ? 1 : -1) : a > b ? 1 : -1; out.push(g);
  }
  return out;
}
/** Does this place belong to a club: 18 m on the side of the line, 7 m on the other? */
export function kept(l: readonly Ground[], x: number, z: number): boolean { for (const g of l) { const dx = x - g.x, dz = z - g.z; if (dx * dx + dz * dz > 400) continue; const u = (dx * g.tx + dz * g.tz) * g.side, v = dx * g.nx + dz * g.nz; if (v > -0.5 && v < 4 && u < 18 && u > -7) return true; } return false; }
/** Others who stand close by; `p` = 0: that place is never taken. */
export function neighbours(l: readonly Ground[], X: ArrayLike<number>, Z: ArrayLike<number>, p: ArrayLike<number>): void { for (const g of l) { const o: number[] = []; for (let i = 0; i < X.length; i++) if (p[i]! > 0 && Math.abs(X[i]! - g.x) + Math.abs(Z[i]! - g.z) < SPAN * 1.4) o.push(X[i]!, Z[i]!); g.near = Float32Array.from(o);
  for (let i = 0; i < o.length; i += 2) { const dx = o[i]! - g.x, dz = o[i + 1]! - g.z, u = dx * g.tx + dz * g.tz, v = dx * g.nx + dz * g.nz; if (v > -0.3 && v < 1.9) for (let j = Math.max(0, Math.ceil((u - 0.6 + SPAN) / STEP)); j < COLS && j * STEP - SPAN < u + 0.6; j++) g.depth[j] = v < 1.1 ? 0 : Math.min(g.depth[j]!, v - 0.62); } } }
