/**
 * Where somebody can stand on the landmarks, worked out from what is drawn → public/data/footholds.bin, read by src/world/footholds.ts:
 *
 *   bun tools/data/footholds.ts [--check] [--out folder]
 *
 * Run it again after any change to a landmark (src/models/landmarks); it takes some seconds. Until then the page keeps everybody off the stairs of that landmark and says so in the
 * console. `--check` writes nothing and tells, also by its exit code, whether the file still fits.
 *
 * Kept is only what can be got to on foot or with a jump from the pavement, in squares of 10 cm with everything that is in the way there.
 */
import { join } from 'node:path';
import { materialTable } from '../../src/core/materials.ts';
import { LANDMARKS } from '../../src/models/landmarks/index.ts';
import { GATES } from '../../src/models/landmarks/square-landings.ts';
import type { LandmarkBuild, LandmarkDef } from '../../src/models/landmarks/types.ts';
import { CURB_H, WORLD } from '../../src/shared/geo-ref.ts';
import { baked } from '../lib/where.ts';
import { BITS, DEEP, FILE, GRAB, GROUND, HOLE, MAGIC, OPEN, SIDE as T, SKY, SLOPE, SQUARE as C, STEP, seen, type Head, type Seen } from '../../src/world/footholds.ts';
import { DOWNTOWN } from '../../src/shared/sheets.ts';

/** Metres along a tile and around the world; the first square; how many tiles. */
const SPAN = C * T, RIM = 64, I0 = Math.floor((WORLD.minX - RIM) / SPAN) * T, J0 = Math.floor((WORLD.minZ - RIM) / SPAN) * T, W = Math.ceil((WORLD.maxX + RIM) / SPAN) - I0 / T, H = Math.ceil((WORLD.maxZ + RIM) / SPAN) - J0 / T;
/** Centimetres: air needed above the feet; from here on it is a roof; nobody touches anything so far above the highest floor around. */
const AIR = 175, TOP = 900, ABOVE = 260;
/** Centimetres: nobody gets into a gap as low as this, not even bent. Squares: as far as somebody's shoulders reach. */
const NARROW = 135, TOUCH = 5;
/** A smooth face steeper than SLIPPERY (rise over run) carries nobody, mouldings are too small to matter; nor does a strip narrower than STRIP that slopes by more than BANK: a beam, a handrail. */
const SLIPPERY = 0.84, BANK = 0.25, STRIP = 0.4;

/** A landmark as it is drawn, with the outlines that stand for it. */
export interface Drawn { pos: Float32Array; idx: Uint32Array; /** of each corner */ mat: Uint16Array; x: number; z: number; yaw: number; rings: number[][]; /** openings in the pavement */ pits: number[][] }
/** 32 x 32 squares: which kind each one is, and for each kind its flags and what is in it, bottoms and tops in centimetres. `by`: the landmarks that draw something here. */
export interface Ground { x: number; z: number; square: Uint16Array; kinds: { flag: number; span: number[] }[]; by: number[] }

/** Growing list of numbers. */
class List { a: Int32Array; n = 0; constructor(size = 4096) { this.a = new Int32Array(size); } push(v: number): void { if (this.n === this.a.length) { const b = new Int32Array(this.n * 2); b.set(this.a); this.a = b; } this.a[this.n++] = v; } }

/** Cut a flat polygon in two at `at` along an axis (0 = x, 2 = z): `low` gets what lies below. Returns how many corners each has. */
function split(p: Float64Array, n: number, axis: number, at: number, low: Float64Array, high: Float64Array, out: [number, number]): void {
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    const j = i + 1 === n ? 0 : i + 1, d = p[i * 3 + axis]! - at, e = p[j * 3 + axis]! - at, x = p[i * 3]!, y = p[i * 3 + 1]!, z = p[i * 3 + 2]!;
    if (d <= 0) { low[a * 3] = x; low[a * 3 + 1] = y; low[a * 3 + 2] = z; a++; } if (d >= 0) { high[b * 3] = x; high[b * 3 + 1] = y; high[b * 3 + 2] = z; b++; }
    if ((d < 0 && e > 0) || (d > 0 && e < 0)) { const k = d / (d - e), qx = x + (p[j * 3]! - x) * k, qy = y + (p[j * 3 + 1]! - y) * k, qz = z + (p[j * 3 + 2]! - z) * k; low[a * 3] = high[b * 3] = qx; low[a * 3 + 1] = high[b * 3 + 1] = qy; low[a * 3 + 2] = high[b * 3 + 2] = qz; a++; b++; }
  }
  out[0] = a; out[1] = b;
}

/**
 * Everything somebody on the pavement can get up onto, and what stands in the way there. `gates`: openings in parapets, see models/landmarks/square-landings.ts;
 * `soft`: materials that carry nobody, such as hedges, water, glass and cloth; `grab`: how far up one gets, in centimetres.
 */
export function surveyFootholds(parts: readonly Drawn[], { gates = [], soft = [], grab = GRAB }: { gates?: readonly (readonly number[])[]; soft?: readonly number[]; grab?: number } = {}): Ground[] {
  // --- triangles near the ground in squares, and tiles with something flat in them
  let pts = new Float32Array(1 << 20), n = 0; const limp = new List(1 << 17), whose = new List(1 << 17), out: Ground[] = [], yields = new Set(soft), mark = new Uint8Array(W * H), rings: { r: number[]; b: [number, number, number, number] }[] = [], pits: number[][] = [];
  const tileX = (v: number) => Math.max(0, Math.min(W - 1, Math.floor(v / T))), tileZ = (v: number) => Math.max(0, Math.min(H - 1, Math.floor(v / T)));
  for (const [id, d] of parts.entries()) {
    const c = Math.cos(d.yaw), s = Math.sin(d.yaw), { pos, idx, mat } = d;
    for (const r of d.rings) { const q = Array.from(r, (v, i) => v / C - (i % 2 ? J0 : I0)), b: [number, number, number, number] = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < q.length; i += 2) { b[0] = Math.min(b[0], q[i]!); b[1] = Math.min(b[1], q[i + 1]!); b[2] = Math.max(b[2], q[i]!); b[3] = Math.max(b[3], q[i + 1]!); } rings.push({ r: q, b }); }
    for (const r of d.pits) pits.push(Array.from(r, (v, i) => v / C - (i % 2 ? J0 : I0)));
    for (let t = 0; t < idx.length; t += 3) {
      const i = idx[t]! * 3, j = idx[t + 1]! * 3, k = idx[t + 2]! * 3, ay = pos[i + 1]!, by = pos[j + 1]!, cy = pos[k + 1]!, y0 = Math.min(ay, by, cy), y1 = Math.max(ay, by, cy); if (y0 > TOP / 100 + 2.4 || y1 < -7) continue;
      if (n + 9 > pts.length) { const b = new Float32Array(pts.length * 2); b.set(pts); pts = b; }
      const o = n, put = (at: number, y: number): void => { const x = pos[at]!, z = pos[at + 2]!; pts[n++] = (d.x + c * x + s * z) / C - I0; pts[n++] = y; pts[n++] = (d.z - s * x + c * z) / C - J0; }; put(i, ay); put(j, by); put(k, cy); const gives = yields.has(mat[idx[t]!]!); limp.push(gives ? 1 : 0); whose.push(id); if (gives) continue;
      const ux = pts[o + 3]! - pts[o]!, uz = pts[o + 5]! - pts[o + 2]!, vx = pts[o + 6]! - pts[o]!, vz = pts[o + 8]! - pts[o + 2]!, flat = (uz * vx - ux * vz) * C * C; // twice its area seen from above, if it faces up
      if (flat < 0.004 || y0 > TOP / 100 || (y1 < CURB_H + 0.05 && y0 > -0.3)) continue; const uy = by - ay, vy = cy - ay, tilt = Math.hypot(uy * vz * C - uz * C * vy, ux * C * vy - uy * vx * C); if (flat < tilt * 0.6) continue;
      const a = tileX(Math.min(pts[o]!, pts[o + 3]!, pts[o + 6]!) - T), b = tileX(Math.max(pts[o]!, pts[o + 3]!, pts[o + 6]!) + T), e = tileZ(Math.min(pts[o + 2]!, pts[o + 5]!, pts[o + 8]!) - T), f = tileZ(Math.max(pts[o + 2]!, pts[o + 5]!, pts[o + 8]!) + T);
      for (let v = e; v <= f; v++) for (let u = a; u <= b; u++) mark[v * W + u] = 1;
    }
  }
  // --- which triangles touch which of these tiles
  const starts = new Uint32Array(W * H + 1), each = (f: (tile: number, tri: number) => void): void => {
    for (let o = 0; o < n; o += 9) { const a = tileX(Math.min(pts[o]!, pts[o + 3]!, pts[o + 6]!)), b = tileX(Math.max(pts[o]!, pts[o + 3]!, pts[o + 6]!)), e = tileZ(Math.min(pts[o + 2]!, pts[o + 5]!, pts[o + 8]!)), g = tileZ(Math.max(pts[o + 2]!, pts[o + 5]!, pts[o + 8]!)); for (let v = e; v <= g; v++) for (let u = a; u <= b; u++) if (mark[v * W + u]) f(v * W + u, o); }
  };
  each((t) => { starts[t + 1]!++; }); for (let i = 0; i < W * H; i++) starts[i + 1]! += starts[i]!; const fill = starts.slice(), tris = new Uint32Array(starts[W * H]!); each((t, o) => { tris[fill[t]!++] = o; });

  // --- patch by patch: patches are far enough apart to know nothing of each other
  const slot = new Int32Array(W * H).fill(-1);
  let lo = new Int16Array(1 << 18), hi = new Int16Array(1 << 18), next = new Int32Array(1 << 18), cell = new Int32Array(1 << 18), kind = new Uint8Array(1 << 18), /** its top is leaves, cloth or water */ limpTop = new Uint8Array(1 << 18), yielding = 0, got = new Uint8Array(1 << 18), m = 0;
  const poly = new Float64Array(36), row = new Float64Array(36), rest = new Float64Array(36), left = new Float64Array(36), over = new Float64Array(36), cut: [number, number] = [0, 0];
  for (let first = 0; first < W * H; first++) {
    if (mark[first] !== 1) continue; const tiles = [first]; mark[first] = 2;
    for (let q = 0; q < tiles.length; q++) { const t = tiles[q]!, x = t % W; for (const [d, ok] of [[-1, x > 0], [1, x < W - 1], [-W, t >= W], [W, t < W * (H - 1)]] as const) if (ok && mark[t + d] === 1) { mark[t + d] = 2; tiles.push(t + d); } }
    if (!tiles.some((t) => starts[t + 1]! > starts[t]!)) continue; tiles.forEach((t, i) => { slot[t] = i; });
    const head = new Int32Array(tiles.length * T * T).fill(-1); m = 0;
    /** Something between two heights over a square; what touches is one. Its top is upright (0, an edge that says nothing), steep (1) or flat (2). */
    const add = (c: number, y0: number, y1: number, k: number): void => {
      const a = Math.max(-3000, Math.floor(y0 * 100 + 0.5)), b = Math.min(30000, Math.floor(y1 * 100 + 0.5)); let s = head[c]!, before = -1; while (s >= 0 && hi[s]! < a - 3) { before = s; s = next[s]!; }
      if (s >= 0 && lo[s]! <= b + 3) {
        if (b > hi[s]! + 2) limpTop[s] = yielding; else if (b >= hi[s]! - 2) limpTop[s]! &= yielding;
        kind[s] = b > hi[s]! + 2 ? k : b < hi[s]! - 2 ? kind[s]! : Math.max(k, kind[s]!); if (a < lo[s]!) lo[s] = a; if (b > hi[s]!) hi[s] = b;
        let q = next[s]!; while (q >= 0 && lo[q]! <= hi[s]! + 3) { if (hi[q]! >= hi[s]!) { limpTop[s] = hi[q]! > hi[s]! + 2 ? limpTop[q]! : limpTop[s]! & limpTop[q]!; kind[s] = hi[q]! > hi[s]! + 2 ? kind[q]! : Math.max(kind[s]!, kind[q]!); hi[s] = hi[q]!; } q = next[q]!; } next[s] = q; return;
      }
      if (m === lo.length) { const L = new Int16Array(m * 2), U = new Int16Array(m * 2), N = new Int32Array(m * 2), K = new Int32Array(m * 2), Q = new Uint8Array(m * 2), V = new Uint8Array(m * 2); V.set(limpTop); limpTop = V; L.set(lo); U.set(hi); N.set(next); K.set(cell); Q.set(kind); lo = L; hi = U; next = N; cell = K; kind = Q; }
      lo[m] = a; hi[m] = b; kind[m] = k; limpTop[m] = yielding; cell[m] = c; next[m] = s; if (before < 0) head[c] = m; else next[before] = m; m++;
    };
    const low = (p: Float64Array, k: number): number => { let v = Infinity; for (let i = 1; i < k * 3; i += 3) if (p[i]! < v) v = p[i]!; return v; }, high = (p: Float64Array, k: number): number => { let v = -Infinity; for (let i = 1; i < k * 3; i += 3) if (p[i]! > v) v = p[i]!; return v; };
    const side = (p: Float64Array, k: number, axis: number): [number, number] => { let a = Infinity, b = -Infinity; for (let i = axis; i < k * 3; i += 3) { const v = p[i]!; if (v < a) a = v; if (v > b) b = v; } return [a, b]; };
    tiles.forEach((tile, i) => {
      const i0 = (tile % W) * T, j0 = Math.floor(tile / W) * T, base = i * T * T;
      for (let q = starts[tile]!; q < starts[tile + 1]!; q++) {
        const o = tris[q]!; for (let k = 0; k < 9; k++) poly[k] = pts[o + k]!; let count = 3; const [z0, z1] = side(poly, 3, 2);
        const ux = poly[3]! - poly[0]!, uy = poly[4]! - poly[1]!, uz = poly[5]! - poly[2]!, vx = poly[6]! - poly[0]!, vy = poly[7]! - poly[1]!, vz = poly[8]! - poly[2]!, det = ux * vz - uz * vx, lies = Math.abs(det) > 1e-3, gx = lies ? (uy * vz - uz * vy) / det : 0, gz = lies ? (ux * vy - uy * vx) / det : 0, gentle = lies && Math.abs(gx) + Math.abs(gz) < 0.6, half = (Math.abs(gx) + Math.abs(gz)) / 2, oy = poly[1]! - gx * poly[0]! - gz * poly[2]!, tilt = Math.hypot(gx, gz), tall = Math.max(poly[1]!, poly[4]!, poly[7]!) - Math.min(poly[1]!, poly[4]!, poly[7]!), long = Math.max(Math.hypot(ux, uz), Math.hypot(vx, vz), Math.hypot(vx - ux, vz - uz)), beam = tilt > BANK * C && long * C > 0.8 && Math.abs(det) * C < STRIP * long, top = ((yielding = limp.a[o / 9]!), lies && (yielding || beam || (tilt > SLIPPERY * C && tall > 0.6 && tall / (tilt / C) > 0.35))) ? 1 : lies && tilt < 12 * C ? 2 : 0;
        const from = Math.max(j0, Math.floor(z0)), to = Math.min(j0 + T - 1, Math.floor(z1)); if (from > z0) { split(poly, count, 2, from, row, rest, cut); count = cut[1]; poly.set(rest); }
        for (let j = from; j <= to && count > 1; j++) {
          let k = count; if (j + 1 < z1) { split(poly, count, 2, j + 1, row, rest, cut); k = cut[0]; count = cut[1]; poly.set(rest); } else row.set(poly); if (k < 2) continue;
          const [x0, x1] = side(row, k, 0), a = Math.max(i0, Math.floor(x0)), b = Math.min(i0 + T - 1, Math.floor(x1)); if (a > b) continue;
          if (gentle) { const e = low(row, k), f = high(row, k), g = side(row, k, 2); if (g[1] - g[0] < 0.12) continue; for (let u = a; u <= b; u++) { if ((u === a && a + 1 - x0 < 0.12) || (u === b && x1 - b < 0.12)) continue; const y = oy + gx * (u + 0.5) + gz * (j + 0.5); add(base + (j - j0) * T + u - i0, Math.max(e, Math.min(f, y - half)), Math.max(e, Math.min(f, y + half)), top); } continue; }
          if (a > x0) { split(row, k, 0, a, left, over, cut); k = cut[1]; row.set(over); }
          for (let u = a; u <= b && k > 1; u++) {
            let w = k, p = row; if (u + 1 < x1) { split(row, k, 0, u + 1, left, over, cut); w = cut[0]; p = left; k = cut[1]; } if (w > 1) { const [e, f] = side(p, w, 0), [g, h] = side(p, w, 2); if (f - e > 0.12 || h - g > 0.12) add(base + (j - j0) * T + u - i0, low(p, w), high(p, w), top); } if (p === left) row.set(over);
          }
        }
      }
    });
    // --- where somebody fits
    if (got.length < lo.length) got = new Uint8Array(lo.length); else got.fill(0, 0, m);
    const cellAt = (x: number, z: number): number => { if (x < 0 || z < 0 || x >= W * T || z >= H * T) return -1; const s = slot[Math.floor(x / T) + W * Math.floor(z / T)]!; return s < 0 ? -1 : s * T * T + (z % T) * T + (x % T); };
    // gates (x0, z0, x1, z1, floor): what closes them up to the height of a parapet does not count
    for (const [gx, gz, hx, hz, y] of gates as readonly [number, number, number, number, number][]) {
      const f = Math.round(y * 100); for (let j = Math.ceil(gz / C - J0 - 0.5); j + 0.5 <= hz / C - J0; j++) for (let i = Math.ceil(gx / C - I0 - 0.5); i + 0.5 <= hx / C - I0; i++) {
        const c = cellAt(i, j); let before = -1; if (c < 0) continue;
        for (let s = head[c]!; s >= 0; s = next[s]!) { if (hi[s]! > f + 3 && hi[s]! < f + 140) { if (lo[s]! > f + 3) { if (before < 0) head[c] = next[s]!; else next[before] = next[s]!; continue; } hi[s] = f; kind[s] = 2; } before = s; }
      }
    }
    const X = Int32Array.from(tiles, (t) => (t % W) * T), Z = Int32Array.from(tiles, (t) => Math.floor(t / W) * T), x0 = X.reduce((a, b) => Math.min(a, b)), x1 = X.reduce((a, b) => Math.max(a, b)) + T, z0 = Z.reduce((a, b) => Math.min(a, b)), z1 = Z.reduce((a, b) => Math.max(a, b)) + T, shut = new Uint8Array(head.length), dug = new Uint8Array(head.length);
    /** All squares whose middle lies in an outline. */
    const paint = (r: readonly number[], into: Uint8Array): void => {
      let a = Infinity, b = -Infinity; for (let i = 1; i < r.length; i += 2) { a = Math.min(a, r[i]!); b = Math.max(b, r[i]!); } const xs: number[] = [];
      for (let j = Math.max(z0, Math.floor(a)); j <= Math.min(z1 - 1, Math.floor(b)); j++) {
        const z = j + 0.5; xs.length = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if (r[i + 1]! > z !== r[k + 1]! > z) xs.push(((r[k]! - r[i]!) * (z - r[i + 1]!)) / (r[k + 1]! - r[i + 1]!) + r[i]!); xs.sort((p, q) => p - q);
        for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(x0, Math.ceil(xs[i]! - 0.5)); x <= Math.min(x1 - 1, Math.floor(xs[i + 1]! - 0.5)); x++) { const c = cellAt(x, j); if (c >= 0) into[c] = 1; else x = Math.floor(x / T) * T + T - 1; }
      }
    };
    for (const { r, b } of rings) if (b[0] < x1 && b[2] > x0 && b[1] < z1 && b[3] > z0) paint(r, shut); for (const r of pits) paint(r, dug);
    const DISC: [number, number, number][] = []; for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) { const d = Math.hypot(x, z); if (d <= 3.05) DISC.push([x, z, STEP + 4 + d * C * SLOPE * 100]); }
    const JUMP = Int32Array.from(DISC, ([x, z]) => z * T + x), LIFT = Float64Array.from(DISC, (d) => d[2]), fits = (x: number, z: number, y: number): boolean => {
      const u = x % T, v = z % T; if (u > 2 && u < T - 3 && v > 2 && v < T - 3) { const m = cellAt(x, z); if (m < 0) return true; for (let i = 0; i < JUMP.length; i++) { const e = y + LIFT[i]!; for (let s = head[m + JUMP[i]!]!; s >= 0 && lo[s]! < y + 170; s = next[s]!) if (hi[s]! > e) return false; } return true; }
      for (const [dx, dz, rise] of DISC) { const c = cellAt(x + dx, z + dz); if (c < 0) continue; for (let s = head[c]!; s >= 0 && lo[s]! < y + 170; s = next[s]!) if (hi[s]! > y + rise) return false; } return true;
    };
    const known = new Uint8Array(head.length), street = (x: number, z: number): boolean => { const c = cellAt(x, z); if (c < 0) return false; if (!known[c]) known[c] = !shut[c] && !dug[c] && fits(x, z, GROUND) ? 1 : 2; return known[c] === 1; };
    /** Air above it, no roof, and not simply the pavement drawn on inside an outline that nobody enters. */ const painted = (s: number): boolean => shut[cell[s]!] === 1 && !dug[cell[s]!] && Math.abs(hi[s]! - GROUND) <= 5, carries = (s: number): boolean => { const q = next[s]!; return kind[s] !== 1 && (q < 0 || lo[q]! - hi[s]! >= AIR) && hi[s]! <= TOP; }, stands = (s: number): boolean => carries(s) && !painted(s), WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const, AROUND = [...WAYS, [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
    const S = T * T, atX = (c: number): number => X[Math.floor(c / S)]! + (c % T), atZ = (c: number): number => Z[Math.floor(c / S)]! + Math.floor((c % S) / T);
    // --- nobody walks up onto a railing: where a stair, a step or a brace leads as high as the top of something a hand wide beside a drop, that carries nobody. With a jump one still gets onto the rest of it
    const beside = (x: number, z: number, y: number): boolean => { const c = cellAt(x, z); if (c < 0 || (!shut[c] && !dug[c])) { if (Math.abs(GROUND - y) <= STEP) return true; if (c < 0) return false; } for (let s = head[c]!; s >= 0 && hi[s]! <= y + STEP; s = next[s]!) if (kind[s] !== 1 && hi[s]! >= y - STEP) return true; return false; };
    /** Is there no square of three by three around it that is about as high all over? */ const slim = (x: number, z: number, y: number): boolean => { for (let v = z - 2; v <= z; v++) for (let u = x - 2; u <= x; u++) { let all = true; for (let i = 0; i < 9 && all; i++) all = beside(u + (i % 3), v + Math.floor(i / 3), y); if (all) return false; } return true; };
    /** As far as a body is wide, also past a corner. */ const NEAR: [number, number][] = []; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) if ((u || v) && u * u + v * v <= 10) NEAR.push([u, v]);
    const trod = new Uint8Array(m), way = new List(), slender = new Uint8Array(m), thin = (s: number): boolean => { if (!slender[s]) slender[s] = slim(atX(cell[s]!), atZ(cell[s]!), hi[s]!) ? 1 : 2; return slender[s] === 1; }, rails = new List();
    for (let c = 0; c < head.length; c++) for (let s = head[c]!; s >= 0; s = next[s]!) {
      const y = hi[s]!; if (y > GROUND + STEP) break; if (y < GROUND - 60 || !stands(s) || thin(s)) continue; const x = atX(c), z = atZ(c); let ok = false;
      for (const [dx, dz] of AROUND) { for (let k = 1; k <= 6 && !ok; k++) ok = street(x + dx * k, z + dz * k); if (ok) break; } if (ok && fits(x, z, y)) { trod[s] = 1; way.push(s); }
    }
    for (let q = 0; q < way.n; q++) {
      const s = way.a[q]!, y = hi[s]!, x = atX(cell[s]!), z = atZ(cell[s]!);
      for (const [dx, dz] of NEAR) { const c = cellAt(x + dx, z + dz); if (c < 0) continue; for (let f = head[c]!; f >= 0 && hi[f]! <= y + STEP + 3; f = next[f]!) { if (trod[f] || hi[f]! < y - 300 || !carries(f)) continue; if (thin(f)) { if (hi[f]! >= y - STEP) { trod[f] = 2; rails.push(f); } } else if (Math.abs(dx) + Math.abs(dz) === 1 && hi[f]! <= y + STEP && fits(x + dx, z + dz, hi[f]!)) { trod[f] = 1; way.push(f); } } }
    }
    for (let q = 0, end = rails.n, far = 0; far < 6 && q < end; far++, end = rails.n) for (; q < end; q++) { const s = rails.a[q]!, x = atX(cell[s]!), z = atZ(cell[s]!); for (const [dx, dz] of AROUND) { const c = cellAt(x + dx, z + dz); if (c >= 0) for (let f = head[c]!; f >= 0 && hi[f]! <= hi[s]! + STEP; f = next[f]!) if (!trod[f] && hi[f]! >= hi[s]! - STEP && carries(f) && thin(f)) { trod[f] = 2; rails.push(f); } } } // as far as a long stride
    // nor do the rungs on the way up there, such as a brace between floor and handrail
    for (let c = 0; c < head.length; c++) for (let s = head[c]!; s >= 0 && hi[s]! <= TOP; s = next[s]!) { if (trod[s] || !carries(s)) continue; const x = atX(c), z = atZ(c); let rung = false; for (const [dx, dz] of AROUND) { const o = cellAt(x + dx, z + dz); if (o >= 0) for (let f = head[o]!; f >= 0 && !rung; f = next[f]!) rung = hi[f]! >= hi[s]! + 5 && hi[f]! <= hi[s]! + STEP + 6 && kind[f] !== 1; if (rung) break; } if (rung && thin(s)) rails.push(s); }
    for (let q = 0; q < rails.n; q++) kind[rails.a[q]!] = 1;
    // --- from the pavement up, step by step
    const queue = new List();
    for (let c = 0; c < head.length; c++) for (let s = head[c]!; s >= 0; s = next[s]!) {
      const y = hi[s]!; if (y > GROUND + grab) break; if (y < GROUND - 60 || !stands(s)) continue; const x = atX(c), z = atZ(c); let ok = false;
      for (const [dx, dz] of AROUND) { for (let k = 1; k <= 6 && !ok; k++) ok = street(x + dx * k, z + dz * k); if (ok) break; } if (ok && fits(x, z, y)) { got[s] = 1; queue.push(s); }
    }
    // the foot of a gentle ramp and the plate before an escalator are as low as painted pavement: whoever comes from above walks on there for so many squares, which is as far as the street lets anybody in
    const LEVEL = 6, along = new Uint8Array(m);
    for (let q = 0; q < queue.n; q++) {
      const s = queue.a[q]!, y = hi[s]!, x = atX(cell[s]!), z = atZ(cell[s]!);
      for (const [dx, dz] of WAYS) { const c = cellAt(x + dx, z + dz); if (c < 0) continue; for (let f = head[c]!; f >= 0; f = next[f]!) { const e = hi[f]! - y; if (e > grab) break; if (got[f] || e < -300 || !carries(f)) continue; const n = painted(f) ? (Math.abs(e) > 2 ? 99 : along[s]! + 1) : 0; if (n > LEVEL || !fits(x + dx, z + dz, hi[f]!)) continue; along[f] = n; got[f] = 1; queue.push(f); } }
    }
    // inside an outline: squares too close to a wall or a rail for somebody's middle still belong to the floor beside them
    for (let d = 0, now = queue.a.subarray(0, queue.n); d < 4 && now.length; d++) {
      const more = new List(); for (const s of now) { const x = atX(cell[s]!), z = atZ(cell[s]!); for (const [dx, dz] of WAYS) { const c = cellAt(x + dx, z + dz); if (c < 0 || (!shut[c] && !dug[c])) continue; for (let f = head[c]!; f >= 0; f = next[f]!) if (!got[f] && Math.abs(hi[f]! - hi[s]!) <= STEP && stands(f)) { got[f] = 1; more.push(f); } } } now = more.a.subarray(0, more.n);
    }
    // --- what is kept: around every place that is not simply the pavement
    const keep = new Uint8Array(tiles.length), high2 = new Uint8Array(head.length), REACH = 6; for (let q = 0; q < queue.n; q++) { const s = queue.a[q]!; if (Math.abs(hi[s]! - GROUND) > 5 || along[s]) { const c = cell[s]!; high2[c] = 1; keep[Math.floor(c / S)] = 1; } }
    const open = high2.slice(); for (let c = 0; c < head.length; c++) { if (!high2[c]) continue; const x = atX(c), z = atZ(c); if (WAYS.every(([dx, dz]) => { const n = cellAt(x + dx, z + dz); return n >= 0 && high2[n]; })) continue; for (let dz = -REACH; dz <= REACH; dz++) for (let dx = -REACH; dx <= REACH; dx++) { const n = cellAt(x + dx, z + dz); if (n >= 0) { open[n] = 1; keep[Math.floor(n / S)] = 1; } } }
    // Only what somebody can touch: squares close to an open one. And how low and high anybody gets, tile by tile: what begins far above that touches nobody, what ends there may as well have no end
    const close = open.slice(); for (let c = 0; c < head.length; c++) { if (!open[c]) continue; const x = atX(c), z = atZ(c); if (WAYS.every(([dx, dz]) => { const n = cellAt(x + dx, z + dz); return n >= 0 && open[n]; })) continue; for (let dz = -TOUCH; dz <= TOUCH; dz++) for (let dx = -TOUCH; dx <= TOUCH; dx++) { const n = cellAt(x + dx, z + dz); if (n >= 0) close[n] = 1; } }
    const highest = new Map<number, number>(), lowest = new Map<number, number>(), around = (m: Map<number, number>, t: number, f: (...v: number[]) => number): number => { let v = GROUND; for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) v = f(v, m.get(t + dx + dz * W) ?? GROUND); return v; };
    for (let q = 0; q < queue.n; q++) { const s = queue.a[q]!, t = tiles[Math.floor(cell[s]! / S)]!; highest.set(t, Math.max(highest.get(t) ?? GROUND, hi[s]!)); lowest.set(t, Math.min(lowest.get(t) ?? GROUND, hi[s]!)); }
    for (const [i, tile] of tiles.entries()) {
      if (!keep[i]) continue; const sky = around(highest, tile, Math.max) + ABOVE, low = around(lowest, tile, Math.min) + NARROW;
      const kinds: Ground['kinds'] = [], known = new Map<string, number>(), square = new Uint16Array(S);
      for (let k = 0; k < S; k++) {
        const c = i * S + k, span: number[] = []; if (close[c]) {
          let floor = head[c]!, hollow = false; while (floor >= 0 && !got[floor]) floor = next[floor]!;
          // Inside an outline there is the hollow of a building: solid up to the lowest floor that somebody can get to. A hand's breadth of pavement before the first step belongs to the street.
          if (shut[c] || dug[c]) { let s = head[c]!; hollow = true; while (s >= 0 && hi[s]! <= GROUND + 5) s = next[s]!; if (!dug[c] && (s < 0 || lo[s]! > GROUND + AIR)) { const x = atX(c), z = atZ(c); for (const [dx, dz] of AROUND) for (let d = 1; d <= REACH && hollow; d++) hollow = !street(x + dx * d, z + dz * d); } }
          // a single steep square between those that somebody gets to, as at the comb of an escalator, is no column up to the sky but a face like any other
          let face = 0; if (hollow && floor < 0) { const x = atX(c), z = atZ(c); for (let s = head[c]!; s >= 0 && !face; s = next[s]!) { if (kind[s] !== 1 || (next[s]! >= 0 && lo[next[s]!]! - hi[s]! < AIR)) continue; let n = 0; for (const [dx, dz] of WAYS) { const o = cellAt(x + dx, z + dz); if (o >= 0) for (let f = head[o]!; f >= 0; f = next[f]!) if (got[f] && Math.abs(hi[f]! - hi[s]!) <= STEP) { n++; break; } } if (n > 1) { face = 1; floor = s; } } }
          if (hollow) span.push((DEEP & ~1) | face, floor < 0 ? SKY : hi[floor]!);
          for (let s = !hollow ? head[c]! : floor < 0 ? -1 : next[floor]!; s >= 0 && lo[s]! <= sky; s = next[s]!) { // two things with less than NARROW between them are one
            const n = span.length, steep = kind[s] === 1 ? 1 : 0, from = n ? (lo[s]! - span[n - 1]! < NARROW ? span[n - 2]! : lo[s]!) : lo[s]! < low ? DEEP : lo[s]!; /* a shrub on the only floor of a hollow would leave nothing underfoot: it is in the way */ const top = hi[s]! > sky || (hollow && limpTop[s] && n && from === span[n - 2] && hi[s]! - span[n - 1]! > 12) ? SKY : hi[s]!; if (n && from === span[n - 2]) span.length -= 2; span.push((from & ~1) | steep, top);
          }
        } else if (shut[c] && !dug[c]) span.push(DEEP, SKY); // the outline is in charge
        const flag = (open[c] ? OPEN : 0) | (dug[c] ? HOLE : 0), name = `${flag} ${span.join()}`; let q = known.get(name); if (q === undefined) { known.set(name, (q = kinds.length)); kinds.push({ flag, span }); } square[k] = q;
      }
      const by = new Set<number>(); for (let q = starts[tile]!; q < starts[tile + 1]!; q++) by.add(whose.a[tris[q]! / 9]!); const order = kinds.map((_, k) => k).sort((a, b) => { const p = kinds[a]!, q = kinds[b]!; let d = p.span.length - q.span.length || p.flag - q.flag; for (let e = p.span.length - 1; e >= 0 && !d; e--) d = p.span[e]! - q.span[e]!; return d; }), rank = new Map(order.map((k, n) => [k, n]));
      out.push({ x: I0 / T + (tile % W), z: J0 / T + Math.floor(tile / W), square: square.map((k) => rank.get(k)!), kinds: order.map((k) => kinds[k]!), by: [...by].sort((a, b) => a - b) }); // alike next to alike
    }
    for (const t of tiles) slot[t] = -1;
  }
  return out.sort((a, b) => a.z - b.z || a.x - b.x);
}

/** The bytes of a tile, see `unpack` in src/world/footholds.ts. */
function code({ square, kinds }: Ground): number[] {
  const out: number[] = [], num = (v: number): void => { for (; v > 127; v >>= 7) out.push((v & 127) | 128); out.push(v); }, signed = (v: number): number => (v < 0 ? -2 * v - 1 : 2 * v); num(kinds.length);
  for (const { flag, span } of kinds) { num(flag + 2 * span.length); span.forEach((v, i) => num(signed(v - (span[i - 1] ?? 0)))); }
  for (let i = 0; i < square.length; ) { const like = (back: number): number => { let n = 0; while (i + n < square.length && square[i + n] === (square[i + n - back] ?? 0)) n++; return n; }, above = like(T), left = like(1); num(!above && !left ? 4 * signed(square[i]! - (square[i - T] ?? 0)) + 2 : left > above ? 4 * left - 3 : 4 * above - 4); i += Math.max(1, above, left); }
  return out;
}
/** The file before it is zipped. */
export function pack(ground: readonly Ground[], marks: Head['marks']): Uint8Array<ArrayBuffer> {
  const n = ground.length, sets: number[][] = [], known = new Map<string, number>(), set = ground.map(({ by }) => { const name = by.join(); if (!known.has(name)) known.set(name, sets.push(by) - 1); return known.get(name)!; }), codes = ground.map(code);
  const text = new TextEncoder().encode(JSON.stringify({ tiles: n, marks, sets } satisfies Head)), size = text.length + (text.length % 2), start = 8 + size + n * 8, file = new Uint8Array(start + codes.reduce((k, c) => k + c.length, 0)).fill(32);
  new Uint32Array(file.buffer, 0, 2).set([MAGIC, size]); file.set(text, 8); new Int16Array(file.buffer, 8 + size, n * 4).set([...ground.map((g) => g.x), ...ground.map((g) => g.z), ...codes.map((c) => c.length), ...set]); let o = start; for (const c of codes) { file.set(c, o); o += c.length; } return file;
}

/** Glass, cloth, leaves, water and the polished arches of Garrison Crossing: nobody stands on that. */
const softMaterials = (): number[] => materialTable().filter((m) => m.glass || m.translucent || /hedge|shrub|water|leaves|(well|st)\.leaf|wb\.stainless/.test(m.name)).map((m) => m.id);
/** Builds all landmarks and looks where they carry somebody. */
export function bake(gates = GATES): { ground: Ground[]; now: Seen[]; file: Uint8Array<ArrayBuffer> } {
  const marks = LANDMARKS.map((d) => ({ d, b: d.build() })), now = marks.map(({ d, b }) => seen(d, b)); if (new Set(now.map((s) => s.id)).size < now.length) throw new Error('two landmarks with the same id');
  const hard = materialTable().find((m) => !softMaterials().includes(m.id))!.id; /** What is drawn, and a thin wall in each piece of glass that lets nobody through. */ const drawn = (d: LandmarkDef, b: LandmarkBuild) => {
    const pos = Array.from(b.geo.pos), idx = Array.from(b.geo.idx), mat = Array.from(b.geo.mat), c = Math.cos(d.yaw), s = Math.sin(d.yaw), put = (x: number, y: number, z: number): number => { const u = x - d.x, v = z - d.z; pos.push(c * u - s * v, y, s * u + c * v); mat.push(hard); return mat.length - 1; };
    for (const [ax, az, bx, bz, y0, y1] of (b.shut ?? []) as [number, number, number, number, number, number][]) { const l = Math.hypot(bx - ax, bz - az), nx = (-(bz - az) / l) * 0.06, nz = ((bx - ax) / l) * 0.06, q = [[ax - nx, az - nz], [bx - nx, bz - nz], [bx + nx, bz + nz], [ax + nx, az + nz]] as const, lo = q.map(([x, z]) => put(x, y0, z)), hi = q.map(([x, z]) => put(x, y1, z)); for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; idx.push(lo[i]!, lo[k]!, hi[k]!, lo[i]!, hi[k]!, hi[i]!); } idx.push(hi[0]!, hi[2]!, hi[1]!, hi[0]!, hi[3]!, hi[2]!, lo[0]!, lo[1]!, lo[2]!, lo[0]!, lo[2]!, lo[3]!); }
    return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx), mat: Uint16Array.from(mat) };
  };
  const ground = surveyFootholds(marks.map(({ d, b }) => ({ ...drawn(d, b), x: d.x, z: d.z, yaw: d.yaw, rings: b.solid, pits: b.pits ?? [] })), { gates, soft: softMaterials() });
  return { ground, now, file: pack(ground, now.map((s) => [s.id, s.mark])) };
}

if (import.meta.main) {
  const t0 = performance.now(), i = process.argv.indexOf('--out'), path = i > 0 ? join(process.argv[i + 1]!, FILE.replace('/data/', '')) : baked(FILE.replace('/data/', '')), { ground, now, file } = bake(), secs = () => `${((performance.now() - t0) / 1000).toFixed(1)} s`;
  if (process.argv.includes('--check')) {
    const old = Bun.file(path), has = (await old.exists()) ? Bun.gunzipSync(await old.arrayBuffer()).slice() : null; if (has?.length === file.length && has.every((v, k) => v === file[k])) console.log(`${path} fits the ${now.length} landmarks (${secs()})`);
    else {
      const was = new Map(has ? (JSON.parse(new TextDecoder().decode(has.subarray(8, 8 + new Uint32Array(has.buffer, 4, 1)[0]!))) as Head).marks : []), other = now.filter((s) => !(Math.abs(s.mark - (was.get(s.id) ?? Infinity)) < 0.01)).map((s) => s.id);
      console.error(`${path} ${has ? `does not fit any more${other.length ? `, changed: ${other.join(', ')}` : ''}` : 'is missing'}. Run: bun tools/data/footholds.ts`); process.exitCode = 1;
    }
  } else { const zip = Bun.gzipSync(file, { level: 9 }); await Bun.write(path, zip); console.log(`${path}: ${ground.length} tiles, ${(file.length / 1024).toFixed(0)} KB, packed ${(zip.length / 1024).toFixed(0)} KB, from ${now.length} landmarks (${secs()})`); }
}
