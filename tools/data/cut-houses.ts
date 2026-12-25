/**
 * Cuts outlines in which the City's map joins several houses, and hangs shops on the wall where they are. Used by the tables of the streets (king-west.ts, queen-west.ts).
 * The greater part keeps its number, the other goes to the end of the list; a second run finds nothing left to cut.
 */
import type { BuildingRec, BuildingsFile } from '../../src/shared/city-types.ts';
import { inside, size } from './kensington.ts';

/** Point inside, size of the outline as the City has it, two points of the line; what lies to the right of it (seen from the first point) is cut off, what it is. */
export type Cut = [number, number, number, [number, number, number, number], string];
/** A shop on another wall of its house: name, middle of the front now, middle of the front as it is, half its width. It keeps its number. */
export type Move = [string, number, number, number, number, number];

const r2 = (v: number): number => Math.round(v * 100) / 100;
/** The part of a ring on one side of a line, from corner to corner in the same direction. */
export function half(r: number[], [x0, z0, x1, z1]: readonly number[], s: 1 | -1): number[] {
  const len = Math.hypot(x1! - x0!, z1! - z0!), d = (x: number, z: number): number => { const v = (((x - x0!) * (z1! - z0!) - (z - z0!) * (x1! - x0!)) * s) / len; return Math.abs(v) < 0.05 ? 0 : v; }, o: number[] = [], n = r.length / 2; // a corner this near the line lies on it
  const push = (x: number, z: number): void => { const m = o.length; if (m && Math.hypot(o[m - 2]! - x, o[m - 1]! - z) < 0.06) return; o.push(r2(x), r2(z)); };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = r[i * 2]!, az = r[i * 2 + 1]!, bx = r[j * 2]!, bz = r[j * 2 + 1]!, a = d(ax, az), b = d(bx, bz); if (a >= 0) push(ax, az); if (a * b < 0) { const t = a / (a - b); push(ax + (bx - ax) * t, az + (bz - az) * t); } }
  while (o.length > 6 && Math.hypot(o[0]! - o.at(-2)!, o[1]! - o.at(-1)!) < 0.06) o.length -= 2;
  // where the line runs along a gap between two walls, the outline would go there and back again
  for (let i = 0; i < o.length / 2 && o.length > 6; i++) { const m = o.length / 2, a = ((i + m - 1) % m) * 2, b = i * 2, c = ((i + 1) % m) * 2, ux = o[b]! - o[a]!, uz = o[b + 1]! - o[a + 1]!, vx = o[c]! - o[b]!, vz = o[c + 1]! - o[b + 1]!, l = Math.hypot(ux, uz) * Math.hypot(vx, vz); if ((ux * vx + uz * vz) / l < -0.9995) { o.splice(b, 2); i = -1; } } return o;
}
/** Wall of a ring on which a point lies, and how far along it that is. */
export function onWall(r: number[], x: number, z: number, reach = 0.08): { e: number; u: number; L: number } | null {
  const n = r.length / 2; for (let e = 0; e < n; e++) { const j = (e + 1) % n, ax = r[e * 2]!, az = r[e * 2 + 1]!, dx = r[j * 2]! - ax, dz = r[j * 2 + 1]! - az, L = Math.hypot(dx, dz); if (L < 0.3) continue; const u = ((x - ax) * dx + (z - az) * dz) / L, d = Math.abs((x - ax) * dz - (z - az) * dx) / L; if (d < reach && u > -reach && u < L + reach) return { e, u, L }; } return null;
}

/** Cuts the outlines; tells what it could not find. A cut that is made already is found neither by its size nor made again. */
export function cutHouses(f: BuildingsFile, cuts: readonly Cut[], log: (s: string) => void = () => {}): number {
  let made = 0; for (const [x, z, m2, line, what] of cuts) {
    const i = f.buildings.findIndex((b) => b.tier === 0 && b.y0 < 0.5 && inside(b.outer, x, z) && Math.abs(size(b.outer) - m2) < m2 * 0.02 + 1); if (i < 0) continue;
    const b = f.buildings[i]!, old = b.outer, parts = [half(old, line, 1), half(old, line, -1)]; if (parts.some((p) => p.length < 6 || size(p) < 20) || b.holes?.length) { log(`NOT CUT: ${what}`); continue; }
    // the greater part keeps the number, the other goes to the end of the list
    if (size(parts[1]!) > size(parts[0]!)) parts.reverse(); const front = new Set(b.frontage), streets = (r: number[]): number[] => { const n = r.length / 2, l: number[] = []; for (let e = 0; e < n; e++) { const j = (e + 1) % n, w = onWall(old, (r[e * 2]! + r[j * 2]!) / 2, (r[e * 2 + 1]! + r[j * 2 + 1]!) / 2); if (w && front.has(w.e)) l.push(e); } return l; };
    const rest: BuildingRec = { ...structuredClone(b), outer: parts[1]!, frontage: streets(parts[1]!), seed: (b.seed * 31 + 977) & 65535 }, at = f.buildings.length; b.outer = parts[0]!; b.frontage = streets(parts[0]!); f.buildings.push(rest);
    for (const s of f.shops) if (s.b === i) { const n = old.length / 2, j = (s.e + 1) % n, ax = old[s.e * 2]!, az = old[s.e * 2 + 1]!, L = Math.hypot(old[j * 2]! - ax, old[j * 2 + 1]! - az), dx = (old[j * 2]! - ax) / L, dz = (old[j * 2 + 1]! - az) / L, um = (s.u0 + s.u1) / 2; let done = false;
      for (const [no, r] of [[i, b.outer], [at, rest.outer]] as const) { const w = onWall(r, ax + dx * um, az + dz * um); if (!w || done) continue; const h = (s.u1 - s.u0) / 2; s.b = no; s.e = w.e; s.u0 = r2(Math.max(0.1, w.u - h)); s.u1 = r2(Math.min(w.L - 0.1, w.u + h)); done = true; }
      if (!done) log(`a shop lost its wall: ${s.name}`); }
    made++; }
  return made;
}

/** Hangs shops on the wall where they are. */
export function moveShops(f: BuildingsFile, moves: readonly Move[], log: (s: string) => void): number {
  let n = 0; for (const [name, x0, z0, x, z, h] of moves) {
    const mid = (s: BuildingsFile['shops'][number]): [number, number] => { const r = f.buildings[s.b]!.outer, m = r.length / 2, j = (s.e + 1) % m, dx = r[j * 2]! - r[s.e * 2]!, dz = r[j * 2 + 1]! - r[s.e * 2 + 1]!, u = (s.u0 + s.u1) / 2 / Math.hypot(dx, dz); return [r[s.e * 2]! + dx * u, r[s.e * 2 + 1]! + dz * u]; }, near = (px: number, pz: number) => f.shops.find((s) => s.name === name && Math.hypot(mid(s)[0] - px, mid(s)[1] - pz) < 4);
    if (near(x, z)) continue; const s = near(x0, z0), w = s && onWall(f.buildings[s.b]!.outer, x, z, 0.4); if (!s || !w) { log(`NOT MOVED: ${name}`); continue; }
    const u0 = Math.max(0.15, w.u - h), u1 = Math.min(w.L - 0.15, w.u + h), other = f.shops.find((q) => q !== s && q.b === s.b && q.e === w.e && q.u0 < u1 && q.u1 > u0); if (other) { log(`NOT MOVED: ${name}, ${other.name} is there`); continue; } s.e = w.e; s.u0 = r2(u0); s.u1 = r2(u1); n++; }
  return n;
}
