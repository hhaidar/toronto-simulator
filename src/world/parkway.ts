/**
 * The roads of the Don Valley sheet and the ground they run through. A road lies on the land there, in cuts and on banks, and only its bridges stand free: so it has a verge and a guide rail instead of walls and
 * parapets, and a concrete barrier between its two directions. The land itself comes from src/shared/valley.ts, piers and barrier from tools/valley/furnish.ts.
 */
import type { Column } from './spans.ts';
import { CURB_H, WORLD } from '../shared/geo-ref.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { V_CELL, V_W, valley, valleyAt, valleyNow, valleyTris } from '../shared/valley.ts';
import { M } from '../core/materials.ts';
import type { Geo } from '../core/geo.ts';
import type { PropSpec } from '../models/props/kit.ts';
import { lowPole } from '../shared/masts.ts';
import { clear, type Elevated, type RampSink, type Ribbon } from './ramps.ts';

/** Thickness of a bridge (the shader of the expressway counts on it), and how far a road stands above the land from where on it is one. */
const THICK = 1.7, FREE = 1.35;
const PARAPET = 0.95, /** below this somebody steps over the edge: neither rail nor parapet */ LOW = 0.35;
/** The two directions share their pavement when they are no farther apart. */
const MEDIAN = 4.6;

const point = (r: Ribbon, i: number, t: number, o: number): [number, number] => [r.x[i]! + r.nx[i]! * o + (r.x[i + 1]! + r.nx[i + 1]! * o - r.x[i]! - r.nx[i]! * o) * t, r.z[i]! + r.nz[i]! * o + (r.z[i + 1]! + r.nz[i + 1]! * o - r.z[i]! - r.nz[i]! * o) * t];
const height = (r: Ribbon, i: number, t: number): number => r.y[i]! + (r.y[i + 1]! - r.y[i]!) * t;
const flat = (r: Ribbon, i: number): boolean => Math.max(Math.abs(r.y[i]!), Math.abs(r.y[i + 1]!)) < 0.02;
/** A piece of road on a bridge: the land lies well below it from edge to edge. */
const isFree = (r: Ribbon, i: number): boolean => { const y = height(r, i, 0.5); return [-0.8, 0, 0.8].every((k) => { const [x, z] = point(r, i, 0.5, r.half * k); return y - valleyAt(x, z) > FREE; }); };
/** To the pavement of the other direction, which has the barrier between them; 0 where there is none so close. */
function across(e: Elevated, r: Ribbon, i: number, t: number): number { for (let o = 0.15; o < MEDIAN; o += 0.3) { const [x, z] = point(r, i, t, -(r.half + o)), q = e.meets(x, z, height(r, i, t), r, 1.7); if (q) { const k = q.i, dx = q.r.x[k + 1]! - q.r.x[k]!, dz = q.r.z[k + 1]! - q.r.z[k]!, ex = r.x[i + 1]! - r.x[i]!, ez = r.z[i + 1]! - r.z[i]!; return dx * ex + dz * ez < 0 ? o : 0; } } return 0; }
/** Stretches of one edge (0..1 along the piece) that something has to guard: not where another road goes on beside it, nor where the barrier does. */
function guarded(e: Elevated, r: Ribbon, i: number, s: -1 | 1): [number, number][] {
  if (Math.abs(height(r, i, 0.5)) < LOW || (s < 0 && across(e, r, i, 0.5) > 0)) return [];
  return clear(r.len[i]!, (t) => { const [x, z] = point(r, i, t, s * (r.half + 0.4)); return e.road(x, z, height(r, i, t), r, 0.05, 0.9); });
}

export function buildParkway(e: Elevated, out: RampSink): number[][] {
  for (const r of e.roads) {
    let run = 0, was: boolean | null = null; const h = r.half;
    for (let i = 0; i + 1 < r.n; i++) {
      const L = r.len[i]!, dx = (r.x[i + 1]! - r.x[i]!) / L, dz = (r.z[i + 1]! - r.z[i]!) / L, u0 = run, u1 = run + L; run = u1; if (flat(r, i)) { was = null; continue; }
      const free = isFree(r, i), ya = r.y[i]!, yb = r.y[i + 1]!, at = (t: number, o: number, y: number, u: number, v: number): [number, number, number, number, number] => { const [x, z] = point(r, i, t, o); return [x, y, z, u, v]; }, lay = (t: number, o: number, y: number): [number, number, number, number, number] => { const [x, z] = point(r, i, t, o); return [x, y, z, x, z]; };
      out.quad('road', lay(0, -h, ya), lay(1, -h, yb), lay(1, h, yb), lay(0, h, ya), 0, 1, 0, true);
      if (free) out.quad('under', lay(0, -h, ya - THICK), lay(1, -h, yb - THICK), lay(1, h, yb - THICK), lay(0, h, ya - THICK), 0, -1, 0, true);
      if (was !== null && was !== free) { const k = free ? 1 : -1, foot = Math.min(...[-h, 0, h].map((o) => { const [x, z] = point(r, i, 0, o); return valleyAt(x + dx * k * 2, z + dz * k * 2); }), ya - THICK) - 1; out.quad('wall', at(0, -h, foot, -h, foot - ya), at(0, h, foot, h, foot - ya), at(0, h, ya - THICK, h, -THICK), at(0, -h, ya - THICK, -h, -THICK), dx * k, 0, dz * k, true); } was = free; // what the bridge rests on
      const gap = [across(e, r, i, 0.02), across(e, r, i, 0.98)] as const; if (gap[0] > 0 || gap[1] > 0) out.quad('road', lay(0, -h - gap[0] / 2 - 0.2, ya - 0.03), lay(1, -h - gap[1] / 2 - 0.2, yb - 0.03), lay(1, -h, yb - 0.03), lay(0, -h, ya - 0.03), 0, 1, 0, true); // half of the median each
      for (const s of [-1, 1] as const) {
        const nx = -dz * s, nz = dx * s, low = (t: number, y: number): number => { if (free) return y - THICK; const [x, z] = point(r, i, t, s * h); return Math.min(y - 0.3, valleyAt(x, z) + CURB_H - 0.3); };
        const side = (what: 'wall' | 'girt' | 'inner', t0: number, t1: number, o: number, b0: number, b1: number, c0: number, c1: number, sign: number, ray: boolean): void => { const y0 = height(r, i, t0), y1 = height(r, i, t1), v0 = u0 + t0 * L, v1 = u0 + t1 * L; out.quad(what, at(t0, o, b0, v0, b0 - y0), at(t1, o, b1, v1, b1 - y1), at(t1, o, c1, v1, c1 - y1), at(t0, o, c0, v0, c0 - y0), nx * sign, 0, nz * sign, ray); };
        side(free ? 'girt' : 'wall', 0, 1, s * h, low(0, ya), low(1, yb), ya, yb, 1, free);
        if (free) for (const [t0, t1] of guarded(e, r, i, s)) {
          const y0 = height(r, i, t0), y1 = height(r, i, t1), c0 = y0 + PARAPET, c1 = y1 + PARAPET, v0 = u0 + t0 * L, v1 = u0 + t1 * L; side('wall', t0, t1, s * h, y0, y1, c0, c1, 1, true); side('inner', t0, t1, s * (h - 0.3), y0, y1, c0, c1, -1, false);
          out.quad('coping', at(t0, s * h, c0, v0, 0.3), at(t1, s * h, c1, v1, 0.3), at(t1, s * (h - 0.3), c1, v1, 0), at(t0, s * (h - 0.3), c0, v0, 0), 0, 1, 0, false);
          const cap = (t: number, y: number, sign: number): void => out.quad('inner', at(t, s * h, y, 0, 0), at(t, s * (h - 0.3), y, 0.3, 0), at(t, s * (h - 0.3), y + PARAPET, 0.3, PARAPET), at(t, s * h, y + PARAPET, 0, PARAPET), dx * sign, 0, dz * sign, false); if (t0 > 0.001 || i === 0 || !isFree(r, i - 1)) cap(t0, y0, -1); if (t1 < 0.999 || i + 2 === r.n || !isFree(r, i + 1)) cap(t1, y1, 1);
        }
      }
    }
  }
  return [];
}

/** Guide rails beside the roads: a folded steel band on posts; and the piers below the bridges. `at` gives the part of the map that a place belongs to. */
export function parkwaySteel(s: StreetsFile, e: Elevated, at: (x: number, z: number) => { x: number; z: number; geo: Geo }, columns: Column[]): void {
  const PROFILE = [[0.05, 0.5], [-0.03, 0.57], [0.05, 0.66], [-0.03, 0.75], [0.05, 0.82]] as const, POST = 3.8;
  for (const r of e.roads) for (const k of [-1, 1] as const) {
    let next = 0, run = 0; for (let i = 0; i + 1 < r.n; i++) {
      const L = r.len[i]!, dx = (r.x[i + 1]! - r.x[i]!) / L, dz = (r.z[i + 1]! - r.z[i]!) / L, from = run; run += L; if (flat(r, i) || isFree(r, i)) continue; const o = k * (r.half - 0.08);
      for (const [t0, t1] of guarded(e, r, i, k)) {
        if ((t1 - t0) * L < 0.3) continue; const [ax, az] = point(r, i, t0, o), [bx, bz] = point(r, i, t1, o), c = at((ax + bx) / 2, (az + bz) / 2), g = c.geo.use(M.galvanised), y0 = height(r, i, t0), y1 = height(r, i, t1), nx = -dz * k, nz = dx * k;
        const p = (end: 0 | 1, off: number, up: number): [number, number, number] => (end ? [bx + nx * off - c.x, y1 + up, bz + nz * off - c.z] : [ax + nx * off - c.x, y0 + up, az + nz * off - c.z]);
        for (let q = 0; q < 4; q++) { const [oa, ya] = PROFILE[q]!, [ob, yb] = PROFILE[q + 1]!; if (k > 0) g.quad(p(1, oa, ya), p(0, oa, ya), p(0, ob, yb), p(1, ob, yb)); else g.quad(p(0, oa, ya), p(1, oa, ya), p(1, ob, yb), p(0, ob, yb)); }
        if (k > 0) g.quad(p(0, 0.08, 0.5), p(1, 0.08, 0.5), p(1, 0.08, 0.82), p(0, 0.08, 0.82)); else g.quad(p(1, 0.08, 0.5), p(0, 0.08, 0.5), p(0, 0.08, 0.82), p(1, 0.08, 0.82));
        for (; next < from + t1 * L; next += POST) { if (next < from + t0 * L) continue; const t = (next - from) / L, [x, z] = point(r, i, t, o + k * 0.17), y = height(r, i, t); g.box(x - c.x, y + 0.2, z - c.z, 0.1, 1.2, 0.1, 'yY'); }
      } if (next < run) next = Math.ceil(run / POST) * POST;
    }
  }
  for (const [x, z, nx, nz, top, half, ...feet] of (s.supports ?? []) as [number, number, number, number, number, number, ...number[]][]) {
    const c = at(x, z), g = c.geo.use(M.concrete), q = (u: number, v: number, y: number): [number, number, number] => [x + nx * u - nz * v - c.x, y, z + nz * u + nx * v - c.z], ring = (u0: number, u1: number, w: number, y: number): [number, number, number][] => [q(u0, -w, y), q(u1, -w, y), q(u1, w, y), q(u0, w, y)];
    const block = (u0: number, u1: number, w: number, y0: number, y1: number): void => { const a = ring(u0, u1, w, y0), b = ring(u0, u1, w, y1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(a[j]!, a[i]!, b[i]!, b[j]!); } g.quad(a[0]!, a[1]!, a[2]!, a[3]!); };
    block(-half + 0.5, half - 0.5, 0.75, top - 1.2, top); for (let i = 0; i < feet.length; i += 2) { block(feet[i]! - 0.7, feet[i]! + 0.7, 0.7, feet[i + 1]!, top - 1.2); columns.push([x + nx * feet[i]!, z + nz * feet[i]!, 1]); }
  }
}

/** The masts that light the parkway: thirty metres of dark steel with a lantern like an open drum, so wide from its middle, standing on the grass. */
const MAST = 30, DRUM = 1.3; export const HIGH_LIGHT: PropSpec['lights'] = [{ pos: [0, MAST - 0.7, 0], color: [1, 0.88, 0.72], intensity: 620, range: 82, dir: [0, -1, 0], cone: 1.2, wide: true }];
/** The lower poles between Riverdale and the lake (src/shared/masts.ts). */
const POLE = 13.5; export const POLE_LIGHT: PropSpec['lights'] = [{ pos: [0, POLE - 0.3, 1.2], color: [1, 0.86, 0.68], intensity: 210, range: 44, dir: [0, -1, 0], cone: 1.15, wide: true }];
export function highMasts(s: StreetsFile, at: (x: number, z: number) => { x: number; z: number; geo: Geo }, columns: Column[]): void {
  for (const [x, y, z, yaw] of s.masts ?? []) {
    const c = at(x, z), u = x - c.x, w = z - c.z, g = c.geo; if (lowPole(z)) { // a dark pole with a flat box that reaches out over the lanes
      columns.push([x, z, 0.24]); const ax = Math.sin(yaw), az = Math.cos(yaw), box = (r0: number, r1: number, half: number, y0: number, y1: number): void => { const P = (r: number, k: number, h: number): [number, number, number] => [u + ax * r - az * k * half, y + h, w + az * r + ax * k * half], q = (h: number) => [P(r0, -1, h), P(r1, -1, h), P(r1, 1, h), P(r0, 1, h)] as const, a = q(y0), b = q(y1); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(a[j]!, a[i]!, b[i]!, b[j]!); } g.quad(b[3], b[2], b[1], b[0]).quad(a[0], a[1], a[2], a[3]); };
      g.use(M.concrete).cylinder([u, y - 0.8, w], [u, y + 0.55, w], 0.3, 0.3, 12, 'top').use(M.steelDark).cylinder([u, y + 0.5, w], [u, y + POLE + 0.1, w], 0.13, 0.085, 10, 'top'); box(0, 0.75, 0.045, POLE - 0.16, POLE - 0.04); box(0.7, 1.62, 0.21, POLE - 0.24, POLE + 0.02); g.use(M.lampWarm); box(0.82, 1.5, 0.15, POLE - 0.262, POLE - 0.238); continue;
    }
    columns.push([x, z, 0.42]);
    g.use(M.concrete).cylinder([u, y - 0.8, w], [u, y + 0.35, w], 0.5, 0.5, 16, 'top').use(M.steelDark).cylinder([u, y + 0.3, w], [u, y + MAST, w], 0.32, 0.12, 12, false).cylinder([u, y + MAST - 0.5, w], [u, y + MAST + 0.12, w], 0.24, 0.2, 10, 'top');
    // an open drum, dark outside and in, held by four arms: the lamps hang inside it and are seen from below only
    const N = 22, on = (i: number, r: number, h: number): [number, number, number] => { const a = yaw + (i / N) * Math.PI * 2; return [u + Math.cos(a) * r, y + MAST + h, w + Math.sin(a) * r]; };
    for (let i = 0; i < N; i++) { const lo = -0.72, hi = 0.08; g.quad(on(i + 1, DRUM, lo), on(i, DRUM, lo), on(i, DRUM, hi), on(i + 1, DRUM, hi)).quad(on(i, DRUM - 0.05, lo), on(i + 1, DRUM - 0.05, lo), on(i + 1, DRUM - 0.05, hi), on(i, DRUM - 0.05, hi)).quad(on(i, DRUM - 0.05, hi), on(i + 1, DRUM - 0.05, hi), on(i + 1, DRUM, hi), on(i, DRUM, hi)).quad(on(i, DRUM, lo), on(i + 1, DRUM, lo), on(i + 1, DRUM - 0.05, lo), on(i, DRUM - 0.05, lo)); }
    for (let i = 0; i < 4; i++) { const a = yaw + (i / 4) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a); g.cylinder([u + dx * 0.2, y + MAST - 0.12, w + dz * 0.2], [u + dx * (DRUM - 0.03), y + MAST - 0.12, w + dz * (DRUM - 0.03)], 0.045, 0.045, 5, false); }
    for (let i = 0; i < 8; i++) { const a = yaw + ((i + 0.5) / 8) * Math.PI * 2, px = u + Math.cos(a) * 0.86, pz = w + Math.sin(a) * 0.86; g.use(M.steelDark).cylinder([px, y + MAST - 0.5, pz], [px, y + MAST - 0.14, pz], 0.27, 0.12, 9, 'top').use(M.lampWarm).cylinder([px, y + MAST - 0.54, pz], [px, y + MAST - 0.5, pz], 0.25, 0.26, 9, 'bottom'); }
  }
}

/** The land of the valley as triangles: corners x, y, z, and how it rises to the east and to the south. */
export function valleyGround(corner: (x: number, y: number, z: number, u: number, v: number) => number, tri: (a: number, b: number, c: number, at: readonly number[]) => void): void {
  if (!valley) return; const seen = new Map<number, number>(), h = valley, X = (o: number) => WORLD.minX + (o % V_W) * V_CELL, Z = (o: number) => WORLD.minZ + Math.floor(o / V_W) * V_CELL, Y = (o: number): number => CURB_H + h[o]!,
    rise = (a: number, b: number, d: number) => ((h[b] ?? 0) - (h[a] ?? 0)) / d;
  const id = (o: number): number => { let i = seen.get(o); if (i === undefined) { const c = o % V_W, e = c < V_W - 1 ? o + 1 : o, w = c ? o - 1 : o, s = o + V_W < h.length ? o + V_W : o, n = o >= V_W ? o - V_W : o; i = corner(X(o), Y(o), Z(o), rise(w, e, 2 * V_CELL), rise(n, s, 2 * V_CELL)); seen.set(o, i); } return i; };
  const trim = valleyNow()?.trim, gone = new Set<number>(); let last = 0; for (const d of trim?.gone ?? []) gone.add((last += d));
  for (let t = 0; t < valleyTris.length; t += 3) { if (gone.has(t / 3)) continue; const a = valleyTris[t]!, b = valleyTris[t + 1]!, c = valleyTris[t + 2]!; tri(id(a), id(b), id(c), [X(a), Y(a), Z(a), X(b), Y(b), Z(b), X(c), Y(c), Z(c)]); }
  // beside and below the streets, what is left of those that would come up through the asphalt
  if (!trim) return; const p = trim.at.slice(), ids: number[] = [], near = (x: number, z: number): number => Math.min(V_W - 1, Math.max(0, Math.round((x - WORLD.minX) / V_CELL))) + V_W * Math.max(0, Math.round((z - WORLD.minZ) / V_CELL));
  for (let i = 3; i < p.length; i++) p[i]! += p[i - 3]!; for (let i = 0; i < p.length; i += 3) { const x = (p[i] = WORLD.minX + p[i]! / 100), z = WORLD.minZ + p[i + 1]! / 100, y = CURB_H + p[i + 2]! / 100, o = near(x, z), q = o % V_W; p[i + 1] = y; p[i + 2] = z; ids.push(corner(x, y, z, rise(q ? o - 1 : o, q < V_W - 1 ? o + 1 : o, 2 * V_CELL), rise(o >= V_W ? o - V_W : o, o + V_W < h.length ? o + V_W : o, 2 * V_CELL))); }
  for (let k = 0, o = 0, three: number[] = []; k < trim.of.length; k++) { three.push((o += trim.of[k]!)); if (three.length === 3) { tri(ids[three[0]!]!, ids[three[1]!]!, ids[three[2]!]!, three.flatMap((v) => [p[v * 3]!, p[v * 3 + 1]!, p[v * 3 + 2]!])); three = []; } }
}
