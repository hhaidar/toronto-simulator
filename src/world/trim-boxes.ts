/**
 * Facade relief: balconies, cornices, string courses, piers, mullion fins and frames.
 *
 * Everything is a box standing on a wall, stored as one 48-byte record and expanded in the vertex shader. With distance
 * the boxes sink into the wall, where the facade shader paints a flat version, so nothing pops.
 * Free of engine imports: a worker works it out, trim.ts draws it.
 */
import { FacadeStyle as S, type BuildingRec } from '../shared/city-types.ts';
import { rng } from '../core/geo.ts';
import { plantAt, skinOf } from '../shared/skin.ts';
import { COVER, coverOf, crests } from './covers.ts';
import { landStops } from '../shared/rise.ts';

/** Record kinds, mirrored in trim.wgsl. */
export const TRIM = { BalconyGlass: 0, BalconyRail: 1, Cornice: 2, Fin: 3, Course: 4, Pier: 5, Coping: 6, Frame: 7 } as const;
/**
 * The word `kind` of a relief record: kind 0-2, bit 3 / 4 = the box meets its neighbour round the corner at its start / end, bit 5 = a slab without
 * a guard, 8-15 and 16-23 = how far its front reaches past start and end there (tangent of half the turn, x 32), 24-31 = depth at the end over
 * depth at the start (x 64).
 */
const kindWord = (kind: number, start?: number, end?: number, grows = 1, bare = false): number =>
  (kind | (start !== undefined ? 8 : 0) | (end !== undefined ? 16 : 0) | (bare ? 32 : 0) | ((Math.max(-127, Math.min(127, Math.round((start ?? 0) * 32))) & 255) << 8) | ((Math.max(-127, Math.min(127, Math.round((end ?? 0) * 32))) & 255) << 16) | (Math.max(0, Math.min(255, Math.round(grows * 64))) << 24)) >>> 0;
/** Straight box: as deep at its end as at its start. */ const FLAT = 64 << 24;

/** Storey layout of a building: must match `facade()` in facade.wgsl. */
export function storeys(b: BuildingRec): { base: number; F: number; n: number; parapet: number; ground: boolean } {
  const ground = b.tier === 0 && b.y0 < 1, G = ground ? b.groundH : 0;
  const parapet = b.style === S.StoneGrid || b.style === S.ConcreteSlab || b.style === S.LimestoneClassic || b.style === S.BrickVictorian ? 1 : 0.55;
  const usable = Math.max(b.floorH, b.y1 - parapet - b.y0 - G), n = Math.max(1, Math.round(usable / b.floorH));
  return { base: b.y0 + G, F: usable / n, n, parapet, ground };
}

/**
 * Where balconies sit on a wall, in whole bays: a bay carries one when ((bay + shift + moved) % period) < run, where `moved` is `jump` on every other
 * block of storeys. Packed into bits 1-31 of the wall's flags, so that the shader can shade the wall under the slabs: 1 any, 2-7 period, 8-12 run,
 * 13-17 shift, 18-20 storeys per block - 1, 21-24 jump, 25 runs round the corners, 26 wave, 27-31 depth in decimetres. 0 = none.
 */
export interface Balconies { period: number; run: number; shift: number; block: number; jump: number; depth: number; ring: boolean; /** swells over `period` bays and moves on by `jump` / 32 of a swell per storey */ wave: boolean }
export const packBalconies = (b: Balconies | null): number => (b ? 2 | (b.period << 2) | (b.run << 8) | (b.shift << 13) | ((b.block - 1) << 18) | (b.jump << 21) | (b.ring ? 1 << 25 : 0) | (b.wave ? 1 << 26 : 0) | (Math.round(b.depth * 10) << 27) : 0);
/** Depth of a balcony at u bays along the wall; `balconyDepth` in facade.wgsl is the same sum. */
const depthAt = (b: Balconies, bays: number, floor: number): number => (b.wave ? b.depth * (0.6 + 0.4 * Math.sin(2 * Math.PI * (bays / b.period + (floor * b.jump) / 32))) : b.depth);

export function balconiesOf(b: BuildingRec, edge: number, len: number): Balconies | null {
  const s = skinOf(b), bal = s.bal; if (b.balcony <= 0 || !bal || bal === 'none' || b.tier === 2 || len < (bal === 'ring' ? 0.05 : 4) || b.y1 - b.y0 < 9) return null;
  if (s.walls && !s.walls.includes(edge)) return null; if (s.sides) { const j = (edge * 2 + 2) % b.outer.length, dx = b.outer[j]! - b.outer[edge * 2]!, dz = b.outer[j + 1]! - b.outer[edge * 2 + 1]!; if (!s.sides.includes(Math.abs(dz) > Math.abs(dx) ? (dz > 0 ? 'W' : 'E') : dx > 0 ? 'S' : 'N')) return null; }
  const W = rng(b.seed * 131 + edge * 17 + 3), nb = Math.max(1, Math.round(len / b.bayW)), all: Balconies = { period: 1, run: 1, shift: 0, block: 1, jump: 0, depth: s.deep ?? 1.5, ring: bal === 'ring', wave: false }, [p = 2, q = 3, every = 2] = s.beat ?? [];
  if (!b.skin && bal !== 'ring' && W() > Math.min(1, b.balcony * 1.5)) return null; // an ordinary tower leaves some of its walls plain
  if (bal === 'wave') return { ...all, period: Math.max(1, Math.min(31, p)), run: 31, jump: q & 15, wave: true };
  if (bal === 'ring' || bal === 'bands' || nb < 3) return all;
  if (bal === 'corners') { const k = Math.max(1, Math.min(4, Math.round(nb / 5))); return { ...all, period: Math.min(63, nb), run: 2 * k, shift: k }; }
  const period = Math.min(nb, q, 31), run = Math.min(period, p), shift = Math.floor(W() * period); return bal === 'chequer' ? { ...all, period, run, shift, block: Math.max(1, Math.min(8, every)), jump: Math.max(1, Math.min(15, Math.floor(period / 2))) } : { ...all, period, run, shift };
}

/** A wall that leans or ends at a slope: where it runs at one height, and whether the slope of its top cuts off an end there. */
interface Span { x: number; z: number; len: number; cut0: boolean; cut1: boolean }
function spanAt(b: BuildingRec, e: number, y: number): Span | null {
  const r = b.outer, c = b.crest!, j = (e + 1) % (r.length / 2), low = (k: number) => [r[k * 2]!, b.y0, r[k * 2 + 1]!], high = (k: number) => c.slice(k * 3, k * 3 + 3), D = high(e), C = high(j);
  const on = (p: number[], q: number[]): [number, number] => { const t = (y - p[1]!) / (q[1]! - p[1]! || 1); return [p[0]! + (q[0]! - p[0]!) * t, p[2]! + (q[2]! - p[2]!) * t]; }, cut0 = y > D[1]!, cut1 = y > C[1]!; if (cut0 && cut1) return null;
  const s = cut0 ? on(D, C) : on(low(e), D), q = cut1 ? on(C, D) : on(low(j), C); return { x: s[0], z: s[1], len: Math.hypot(q[0] - s[0], q[1] - s[1]), cut0, cut1 };
}

export interface TrimData { boxes: TrimSet; balconies: TrimSet }
export interface TrimSet { data: ArrayBuffer; count: number; /** contiguous ranges per spatial chunk */ chunks: { first: number; count: number; x: number; z: number; r: number; top: number }[] }

const CH = 160;

class Collector {
  private readonly cells = new Map<string, number[][]>();
  add(x0: number, z0: number, dx: number, dz: number, len: number, y: number, h: number, depth: number, off: number, b: number, kind: number, seed: number): void {
    const cuts = len > 4 ? landStops(x0, z0, x0 + dx * len, z0 + dz * len) : []; if (!cuts.length) return this.put(x0, z0, dx, dz, len, y, h, depth, off, b, kind, seed);
    const at = [0, ...cuts, 1], grows = (kind >>> 24) / 64, deep = (t: number) => depth * (1 + (grows - 1) * t); // it bends with the land: pieces without ends between them
    for (let k = 1; k < at.length; k++) { const s = at[k - 1]!, e = at[k]!; this.put(x0 + dx * len * s, z0 + dz * len * s, dx, dz, len * (e - s), y, h, deep(s), off, b, ((kind & 0x27) | (k === 1 ? kind & 0xff08 : 8) | (k === at.length - 1 ? kind & 0xff0010 : 16) | (Math.round((deep(e) / deep(s)) * 64) << 24)) >>> 0, seed); }
  }
  private put(x0: number, z0: number, dx: number, dz: number, len: number, y: number, h: number, depth: number, off: number, b: number, kind: number, seed: number): void {
    const k = `${Math.floor((x0 + dx * len * 0.5) / CH)},${Math.floor((z0 + dz * len * 0.5) / CH)}`; let l = this.cells.get(k); if (!l) this.cells.set(k, (l = []));
    l.push([x0, z0, dx, dz, len, y, h, depth, off, b, kind, seed]);
  }
  finish(): TrimSet {
    let n = 0; for (const l of this.cells.values()) n += l.length;
    const data = new ArrayBuffer(Math.max(1, n) * 48), f = new Float32Array(data), u = new Uint32Array(data), chunks: TrimSet['chunks'] = []; let i = 0;
    for (const l of this.cells.values()) {
      const first = i; let ax = 1e9, bx = -1e9, az = 1e9, bz = -1e9, top = 0;
      for (const r of l) {
        const o = i * 12; for (let q = 0; q < 9; q++) f[o + q] = r[q]!; u[o + 9] = r[9]!; u[o + 10] = r[10]!; u[o + 11] = r[11]!; i++;
        const ex = r[0]! + r[2]! * r[4]!, ez = r[1]! + r[3]! * r[4]!; ax = Math.min(ax, r[0]!, ex); bx = Math.max(bx, r[0]!, ex); az = Math.min(az, r[1]!, ez); bz = Math.max(bz, r[1]!, ez); top = Math.max(top, r[5]! + r[6]!);
      }
      chunks.push({ first, count: l.length, x: (ax + bx) / 2, z: (az + bz) / 2, r: Math.hypot(bx - ax, bz - az) / 2 + 2, top });
    }
    return { data, count: n, chunks };
  }
}

/** `hash1` of common.wgsl, for whoever has to know beforehand what the shader makes of a seed. */
const hash1 = (h: number, k: number): number => { const v = Math.imul((h + Math.imul(k, 0x9e3779b9)) | 0, 747796405) + 2891336453, s = v >>> 0, w = Math.imul((s >>> ((s >>> 28) + 4)) ^ s, 277803737) >>> 0; return (((w >>> 22) ^ w) >>> 8) / 16777216; };
/** The next seed whose glass is not lit from a room behind it (`guardSurf` in facade.wgsl). */ const unlit = (seed: number): number => { let s = seed >>> 0; while (hash1(s, 4) >= 0.6) s = (s + 1) >>> 0; return s; };
/** Glass against the wind along the edge of a terrace: the guard of a balcony that is only as deep as its coping and stands inside the wall. */
function terraceGuard(b: BuildingRec, bi: number, bal: Collector, heightAt: (x: number, z: number) => number): void {
  if (b.crest || b.foot || b.roof) return; const IN = 0.12, kind = skinOf(b).guard === 'pickets' ? TRIM.BalconyRail : TRIM.BalconyGlass;
  for (const [ri, r] of [b.outer, ...(b.holes ?? [])].entries()) {
    const n = r.length / 2, dir = Array.from({ length: n }, (_, e) => { const j = (e + 1) % n, x = r[j * 2]! - r[e * 2]!, z = r[j * 2 + 1]! - r[e * 2 + 1]!, L = Math.hypot(x, z) || 1e-6; return { x: x / L, z: z / L, L }; }), turn = (p: (typeof dir)[number], q: (typeof dir)[number]) => Math.max(-3, Math.min(3, (p.z * q.x - p.x * q.z) / Math.max(0.1, 1 + p.x * q.x + p.z * q.z)));
    for (let e = 0; e < n; e++) {
      const d = dir[e]!, x0 = r[e * 2]!, z0 = r[e * 2 + 1]!, a = turn(dir[(e + n - 1) % n]!, d) * IN, len = d.L - a - turn(d, dir[(e + 1) % n]!) * IN; if (len < 0.3 || [0.15, 0.5, 0.85].some((t) => heightAt(x0 + d.x * d.L * t - d.z * 1.9, z0 + d.z * d.L * t + d.x * 1.9) > b.y1 - 0.5)) continue; // no guard against a neighbour's wall
      bal.add(x0 + d.x * a, z0 + d.z * a, d.x, d.z, len, b.y1 - 0.2, 0.21, 0.16, -0.06 - IN + 0.02, bi, kindWord(kind, 0, 0), unlit(b.seed * 257 + ri * 97 + e));
    }
  }
}

/** `heightAt` is the skyline height field: relief is left out where a neighbour stands in the way. */
export function buildTrim(list: BuildingRec[], heightAt: (x: number, z: number) => number, reach: (x: number, z: number) => boolean): TrimData {
  const box = new Collector(), bal = new Collector(), high = crests(list).walls;
  list.forEach((b, bi) => {
    if (reach(b.outer[0]!, b.outer[1]!) && coverOf(b, high(b) - b.y1) === COVER.Pavers) terraceGuard(b, bi, bal, heightAt);
    if (b.tier === 2 || b.y1 - b.y0 < 3.5 || !reach(b.outer[0]!, b.outer[1]!)) return;
    const st = storeys(b), H = b.y1 - b.y0, R = rng(b.seed * 53 + 11), skin = skinOf(b), steel = b.style === S.SteelGridDark, fins = steel ? [0.2, 1] : skin.fins, frame = skin.grid;
    const r = b.outer, n = r.length / 2, c = b.crest; if (b.foot) return;
    const E = Array.from({ length: n }, (_, e) => {
      const j = (e + 1) % n, x0 = r[e * 2]!, z0 = r[e * 2 + 1]!, vx = r[j * 2]! - x0, vz = r[j * 2 + 1]! - z0, L = Math.hypot(vx, vz), dx = L > 0 ? vx / L : 1, dz = L > 0 ? vz / L : 0;
      // the tallest thing close in front of the wall hides everything below its top
      const off = 1.9 + (c ? Math.max(0, (c[e * 3 + 2]! - z0) * dx - (c[e * 3]! - x0) * dz) : 0); let wall = L < 0.02 ? 1e9 : 0; if (L >= 0.02) for (const t of [0.15, 0.5, 0.85]) wall = Math.max(wall, heightAt(x0 + vx * t - dz * off, z0 + vz * t + dx * off)); return { x0, z0, dx, dz, L, wall, bc: wall > b.y1 - 1 ? null : balconiesOf(b, e, L) };
    });
    // where two walls meet: how far something one metre deep has to reach past the corner to meet its neighbour (the tangent of half the turn, below 0 in an inner corner)
    const corner = (a: (typeof E)[number], c: (typeof E)[number]): number => (a.dz * c.dx - a.dx * c.dz) / Math.max(0.1, 1 + a.dx * c.dx + a.dz * c.dz);
    for (let e = 0; e < n; e++) {
      const { x0, z0, dx, dz, L, wall, bc } = E[e]!, front = b.frontage.includes(e), last = E[(e + n - 1) % n]!, next = E[(e + 1) % n]!; if (wall > b.y1 - 1) continue;
      const nb = Math.max(1, Math.round(L / b.bayW)), bw = L / nb, seed = (b.seed * 65537 + e * 257) >>> 0;
      if (bc) {
        const kind = skin.guard === 'pickets' ? TRIM.BalconyRail : TRIM.BalconyGlass, bare = skin.guard === 'none', D = bc.depth;
        for (let f = st.ground ? 0 : 1; f < st.n; f++) {
          const y = st.base + f * st.F, top = y - 0.2; if (y < wall + 0.5 || y < 4 || plantAt(b, f, st.n)) continue;
          const s = c ? spanAt(b, e, y + 1.1) : null; if (c && (!s || s.len < 0.6)) continue; const X = s ? s.x : x0, Z = s ? s.z : z0, len = s ? s.len : L;
          if (bc.ring) {
            const m0 = last.bc && y >= last.wall + 0.5 && !s?.cut0 ? corner(last, E[e]!) : undefined, m1 = next.bc && y >= next.wall + 0.5 && !s?.cut1 ? corner(E[e]!, next) : undefined, a = m0 === undefined ? 0.1 : 0, q = len - (m1 === undefined ? 0.1 : 0); if (q - a + ((m0 ?? 0) + (m1 ?? 0)) * D < 0.05) continue;
            bal.add(X + dx * a, Z + dz * a, dx, dz, q - a, top, 0.2, D, 0, bi, kindWord(kind, m0, m1, 1, bare), (seed + f) >>> 0); continue;
          }
          if (s) { bal.add(X + dx * 0.25, Z + dz * 0.25, dx, dz, len - 0.5, top, 0.2, D, 0, bi, kindWord(kind, undefined, undefined, 1, bare), (seed + f) >>> 0); continue; }
          if (bc.wave) { // short straight pieces that follow the swell
            const m = Math.max(1, Math.round(L / 1.5)); for (let k = 0; k < m; k++) { const u0 = (k * L) / m, u1 = ((k + 1) * L) / m, d0 = depthAt(bc, u0 / bw, f), d1 = depthAt(bc, u1 / bw, f); bal.add(x0 + dx * u0, z0 + dz * u0, dx, dz, u1 - u0, top, 0.2, d0, 0, bi, kindWord(kind, k ? 0 : undefined, k < m - 1 ? 0 : undefined, d1 / d0, bare), (seed + f) >>> 0); } continue;
          }
          if (bc.run >= bc.period) { const m = 0.25; bal.add(x0 + dx * m, z0 + dz * m, dx, dz, L - 2 * m, top, 0.2, D, 0, bi, kindWord(kind, undefined, undefined, 1, bare), (seed + f) >>> 0); continue; }
          const shift = bc.shift + (Math.floor(f / bc.block) & 1) * bc.jump;
          for (let k = 0; k < nb; ) {
            if ((k + shift) % bc.period >= bc.run) { k++; continue; }
            let q = k; while (q < nb && (q + shift) % bc.period < bc.run) q++;
            bal.add(x0 + dx * (k * bw + 0.1), z0 + dz * (k * bw + 0.1), dx, dz, (q - k) * bw - 0.2, top, 0.2, D, 0, bi, kindWord(kind, undefined, undefined, 1, bare), (seed + f * 31 + k) >>> 0); k = q;
          }
        }
      }
      if (L < 1.4) continue;
      // cornice: a deep crown over a dentil band; runs past the corners so that neighbours meet
      const old = b.style === S.BrickVictorian || b.style === S.LimestoneClassic || b.style === S.BrickWarehouse;
      if (old && !b.row && (front || b.style === S.LimestoneClassic) && L > 2.5 && H > 5) {
        const big = b.style === S.LimestoneClassic ? 1.35 : 1, d = (b.style === S.BrickWarehouse ? 0.22 : 0.42) * big, jit = (e % 5) * 0.004;
        box.add(x0 - dx * d, z0 - dz * d, dx, dz, L + 2 * d, b.y1 - 0.26 * big + jit, 0.3 * big, d, 0, bi, FLAT | TRIM.Cornice, seed);
        if (b.style !== S.BrickWarehouse) box.add(x0 - dx * d * 0.45, z0 - dz * d * 0.45, dx, dz, L + 0.9 * d, b.y1 - 0.72 * big + jit, 0.46 * big, d * 0.45, 0, bi, FLAT | TRIM.Course, seed);
        if (st.ground && st.base < b.y1 - 3) box.add(x0 - dx * 0.1, z0 - dz * 0.1, dx, dz, L + 0.2, st.base - 0.12 + jit, 0.24, 0.14, 0, bi, FLAT | TRIM.Course, seed + 1);
      }
      const y0 = Math.max(st.base, wall), y1 = b.y1 - (old ? 0.75 : 0.02);
      if (y1 - y0 > 3) {
        if (frame) { // bands every so many storeys and one along the top, posts between them
          const [storey, bays] = frame, m0 = corner(last, E[e]!), m1 = corner(E[e]!, next), d = 0.28, word = kindWord(TRIM.Frame, m0, m1);
          if (storey) for (let f = 0; f <= st.n; f += storey) { const y = st.base + f * st.F, s = c ? spanAt(b, e, y + 0.7) : null; if (y > wall && y < b.y1 - 2 && (!c || s)) box.add(s ? s.x : x0, s ? s.z : z0, dx, dz, s ? s.len : L, y, 0.7, d, 0, bi, s && (s.cut0 || s.cut1) ? kindWord(TRIM.Frame, s.cut0 ? 0 : m0, s.cut1 ? 0 : m1) : word, seed); } if (storey && !c) box.add(x0, z0, dx, dz, L, b.y1 - 0.7, 0.71, d, 0, bi, word, seed);
          if (bays && !c) for (let k = 0; k <= nb; k += bays) { const a = Math.max(0, k * bw - 0.22), q = Math.min(L, k * bw + 0.22); box.add(x0 + dx * a, z0 + dz * a, dx, dz, q - a, y0, y1 - y0, d - 0.03, 0, bi, FLAT | TRIM.Frame, seed); }
        }
        if (fins && !c) for (let k = 0; k <= nb; k += Math.max(1, fins[1]!)) { const w = steel ? 0.16 : 0.07; box.add(x0 + dx * (k * bw - w / 2), z0 + dz * (k * bw - w / 2), dx, dz, w, y0, y1 - y0, fins[0]!, 0, bi, FLAT | TRIM.Fin, seed + k); }
        else if (!c && (b.style === S.BrickWarehouse || (b.style === S.StoneGrid && R() < 0.6))) {
          const w = b.style === S.BrickWarehouse ? 0.52 : Math.max(0.35, bw * 0.2), d = b.style === S.BrickWarehouse ? 0.12 : 0.24;
          for (let k = 0; k <= nb; k++) { const a = Math.max(0, k * bw - w / 2), q = Math.min(L, k * bw + w / 2); box.add(x0 + dx * a, z0 + dz * a, dx, dz, q - a, y0, y1 - y0, d, 0, bi, FLAT | TRIM.Pier, seed + k); }
        }
      }
    }
  });
  return { boxes: box.finish(), balconies: bal.finish() };
}
