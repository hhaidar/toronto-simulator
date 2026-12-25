/** Paint on the concrete along the railway west of the station (src/shared/rail.ts): large paintings where the bridges look down on them, names and throw-ups between them. Finds the walls the way src/world/ground.ts builds them, from the decks in streets.json. */
import { rng } from '../core/geo.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { bedAt } from '../shared/rail.ts';
import type { ArtFile } from './extras-types.ts';
import type { Marks } from './grime-marks.ts';
import { inRing, paintField } from './grime-places.ts';

/** Top of a parapet above the street, at least; how thick it is. As in ground.ts. */
const RIM = 1.2, THICK = 0.3;
/** What sprayed pictures of the art page are called among the sheets, see SHEET in prints.ts. */
const SPRAY = 5;
/** A straight wall. n looks away from the tracks; the line is the outer face. */
interface Face { x0: number; z0: number; x1: number; z1: number; nx: number; nz: number; L: number }

/** The walls of the cut; pieces that go on straight are one, whichever slice of it they belong to. */
export function cutWalls(s: StreetsFile): Face[] {
  const of = (k: string) => s.decks.filter((d) => d.kind === k), cuts = of('cut'), closed = [...cuts, ...of('under'), ...of('rail')], left = new Set<Face>(), out: Face[] = [];
  for (const d of cuts) for (const ring of [d.poly.outer, ...(d.poly.holes ?? [])]) for (let i = 0, n = ring.length; i < n; i += 2) {
    const j = (i + 2) % n, x0 = ring[i]!, z0 = ring[i + 1]!, x1 = ring[j]!, z1 = ring[j + 1]!, L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.05) continue; const nx = -(z1 - z0) / L, nz = (x1 - x0) / L, px = (x0 + x1) / 2 + nx * 1.4 * THICK, pz = (z0 + z1) / 2 + nz * 1.4 * THICK;
    if (!closed.some((q) => inRing(q.poly.outer, px, pz))) left.add({ x0, z0, x1, z1, nx, nz, L });
  }
  const next = (f: Face, on: boolean): Face | undefined => { for (const q of left) if ((on ? Math.hypot(q.x0 - f.x1, q.z0 - f.z1) : Math.hypot(q.x1 - f.x0, q.z1 - f.z0)) < 0.06 && q.nx * f.nx + q.nz * f.nz > 0.5) return q; return undefined; };
  for (let first = left.values().next().value; first; first = left.values().next().value) {
    const run = [first]; left.delete(first); for (let q = next(first, true); q; q = next(q, true)) { left.delete(q); run.push(q); } for (let q = next(first, false); q; q = next(q, false)) { left.delete(q); run.unshift(q); }
    let a: Face | null = null; for (const f of run) { if (a && Math.abs(a.nx * f.nz - a.nz * f.nx) < 0.0012) { a.x1 = f.x1; a.z1 = f.z1; a.L = Math.hypot(a.x1 - a.x0, a.z1 - a.z0); a.nx = -(a.z1 - a.z0) / a.L; a.nz = (a.x1 - a.x0) / a.L; } else out.push((a = { ...f })); }
  }
  return out;
}

/** Puts the small things into `m` and gives back the large ones as sheets, as in ExtrasFile.papers. `top`: how high the city stands at a place, metres. */
export function paintRailway(m: Marks, s: StreetsFile, art: ArtFile, top: (x: number, z: number) => number): number[][] {
  const R = rng(7_102_026), out: number[][] = [], pics = (p: string): number[] => art.pictures.flatMap((q, i) => (q.id.startsWith(p) ? [i] : [])), murals = pics('mural_'), pieces = pics('piece_'), aspect = (i: number): number => art.pictures[i]!.w / art.pictures[i]!.h, bridges = s.decks.filter((d) => d.kind === 'bridge').map((d) => d.poly.outer); if (!murals.length || !pieces.length) return out;
  let bag: number[] = []; const mural = (): number => { if (!bag.length) { bag = murals.slice(); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [bag[i], bag[j]] = [bag[j]!, bag[i]!]; } } return bag.pop()!; };
  const off = (x: number, z: number): number => { let b = 1e9; for (const r of bridges) for (let i = 0; i < r.length; i += 2) b = Math.min(b, Math.hypot(r[i]! - x, r[i + 1]! - z)); return b; };
  for (const f of cutWalls(s)) {
    const ux = (f.x1 - f.x0) / f.L, uz = (f.z1 - f.z0) / f.L, at = (u: number, o: number): [number, number] => [f.x0 + ux * u + f.nx * o, f.z0 + uz * u + f.nz * o];
    /** Does a house stand right before this stretch of the wall? */
    const built = (u: number, w: number, before: readonly number[]): boolean => { const n = Math.ceil(w); for (let i = 0; i <= n; i++) for (const o of before) if (top(...at(u + (w * i) / n, o)) > 2.5) return true; return false; };
    // inside, seen from the bridges, from across the tracks and from the trains
    const IN = [-1.5, -3], inward = Math.atan2(f.nx, f.nz); let last = '';
    for (let u = 1 + R() * 3; u < f.L - 2.5; ) {
      if (built(u, 1, IN)) { u += 1; continue; } const [x, z] = at(u, 0), foot = bedAt(x, z); if (foot > -2.4) break; const room = f.L - 1 - u, close = off(x, z) < 130, k = R(), middle = (w: number): [number, number] => at(u + w / 2, -THICK - 0.012), hue = (): number => (R() < 0.4 ? 0 : (R() - 0.5) * 1.6);
      if (foot < -6.2 && room > 11.4 && last !== 'mural' && k < (close ? 0.24 : 0.06)) { const h = 5 + R() * 0.55, p = mural(), w = h * aspect(p), [mx, mz] = middle(w); if (w < room && !built(u, w, IN)) { out.push([p, SPRAY, mx, foot + 0.75 + h / 2, mz, inward, w, h, 0, 0, hue()]); u += w + 1.2 + R() * 5; last = 'mural'; continue; } }
      if (k > (close ? 0.45 : 0.72) && room > 6.4) { const p = pieces[Math.floor(R() * pieces.length)]!, w = 4.4 + R() * 1.5, h = w / aspect(p), [mx, mz] = middle(w); if (built(u, w, IN)) { u += 1; continue; } out.push([p, SPRAY, mx, foot + 0.35 + h / 2 + R() * 0.3, mz, inward, w, h, 0, (R() - 0.5) * 0.04, (R() - 0.5) * 5]); u += w + 0.5 + R() * (close ? 2 : 9); last = 'piece'; continue; }
      const small = R() < 0.45, w = small ? 1 + R() * 0.8 : 2 + R() * 1.4, [mx, mz] = middle(w); if (w < room) paintField(m, small ? 'tag' : 'throw', mx, foot + 0.9 + R() * 0.9, mz, inward, w, w / 2); u += w + 0.4 + R() * (close ? 3 : 11); last = 'small';
    }
    // outside, where one walks past
    const OUT = [1, 2.5, 4], outward = Math.atan2(-f.nx, -f.nz);
    for (let u = 1 + R() * 6; u < f.L - 2; ) {
      const [x, z] = at(u, 0), high = Math.max(bedAt(x, z) + 0.5, RIM); if (high > 3.2 && f.L - u > 8 && R() < 0.3) { const h = Math.min(4.6, high - 1), p = mural(), w = h * aspect(p), [mx, mz] = at(u + w / 2, 0.012); if (w < f.L - u - 0.6 && !built(u, w, OUT)) { out.push([p, SPRAY, mx, 0.35 + h / 2, mz, outward, w, h, 0, 0, R() < 0.4 ? 0 : (R() - 0.5) * 1.6]); u += w + 3 + R() * 9; continue; } }
      const small = high < 2.4 || R() < 0.6, w = small ? 0.75 + R() * 0.55 : 1.5 + R() * 0.7, [mx, mz] = at(u + w / 2, 0.012), lo = 0.2 + w / 4, hi = Math.min(1.7, high - 0.1 - w / 4); if (hi > lo && !built(u, w, OUT)) paintField(m, small ? 'tag' : 'throw', mx, lo + (hi - lo) * R(), mz, outward, w, w / 2); u += w + 3 + R() * 15;
    }
  }
  return out;
}
