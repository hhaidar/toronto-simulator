/** What stands, hangs and is written in a station: the same things in all of them, in places that leave the stairs free. */
import { S } from '../../world/metro-surfaces.ts';
import type { Geo } from '../../core/geo.ts';
import { access, arrow, bell, bench, bins3, block, bullet, clock, facing, hanging, noSmoking, poster, put, rectOn } from './parts.ts';
import { board, Face, line, Site } from './kit.ts';
import { gates, machines, mapPanel, screenBoard } from './hall.ts';
import { hallLamps } from './ways.ts';
import { posterArt } from './art.ts';

/** Along a wall, s of the middle: a name, a bench, bins, a poster of ours, a notice, a map. */
export type Thing = ['name' | 'seat' | 'bins' | 'poster' | 'note' | 'map', number, number?];
export interface WallPlan {
  /** The wall; u of its left end for a reader. */ f: Face; /** s of a place on it. */ u: (s: number) => number; /** Sets the name with its middle at u. */ name: (g: Geo, f: Face, u: number) => void;
  /** Posters stand on the grid of the tiles. */ grid?: (u: number) => number; /** Lower edge of the posters. */ high?: number; /** Things on the floor belong to somebody's track. */ track: number;
}
/** A mixed row of things from s0 to s1, one every `every` metres, where `free` says that there is room for something that wide. */
export function row(s0: number, s1: number, every: number, seed: number, free: (s: number, half: number) => boolean): Thing[] {
  const L: [Thing[0], number][] = [['name', 0.9], ['seat', 0.9], ['poster', 0.5], ['poster', 0.5], ['bins', 0.6], ['name', 0.9], ['note', 0.6], ['seat', 0.9], ['poster', 0.5], ['map', 0.8]], out: Thing[] = []; let k = seed;
  for (let s = s0; s <= s1; s += every) { const [t, w] = L[k % L.length]!; if (!free(s, w + 0.25)) continue; out.push([t, s, (k * 5 + seed) % posterArt.length]); k++; } return out;
}
/** Bench with its back to a wall or to another bench. */
export function seat(site: Site, x: number, y: number, s: number, yaw: number, track: number, n = 3): void {
  put(site, bench(n), x, y, -s, yaw); const nx = Math.sin(yaw), nz = Math.cos(yaw), ax = nz, az = -nx, l = (n * 0.56) / 2 - 0.25, cx = x + nx * 0.33, cz = -s + nz * 0.33; site.blocks.push({ x: cx - ax * l, z: cz - az * l, x1: cx + ax * l, z1: cz + az * l, r: 0.3, y0: y, y1: y + 0.8 });
  for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 0.56; site.perches.push({ x: x + nx * 0.4 + ax * o, y, z: -s + nz * 0.4 + az * o, yaw: yaw + Math.PI, sit: true, track }); }
}
export function binsAt(site: Site, x: number, y: number, s: number, yaw: number): void { put(site, bins3(), x, y, -s, yaw); const nx = Math.sin(yaw), nz = Math.cos(yaw), cx = x + nx * 0.24, cz = -s + nz * 0.24; site.blocks.push({ x: cx - nz * 0.3, z: cz + nx * 0.3, x1: cx + nz * 0.3, z1: cz - nx * 0.3, r: 0.22, y0: y, y1: y + 1.15 }); }
/** Notice: no smoking. */
export function note(g: Geo, f: Face, u: number): void { board(g, f, u, 1.34, u + 0.13, 1.66, 0, 0.004, S.glossBlack, S.black, 0.001); rectOn(g, f, S.signWhite, u + 0.012, 1.5, u + 0.118, 1.65, 0.0045); noSmoking(g, f, u + 0.065, 1.575, 0.045, 0.006); block(g, f, 'sans', ['No smoking', 'on TTC property'], u + 0.012, 1.45, 0.012, 0.024, S.signWhite, 0.0055); bell(g, f, u - 0.35, 2.12); }

/** Puts a row of things along a wall. The benches of a wall behind a track are left out (`floor` false). */
export function along(site: Site, w: WallPlan, things: Thing[], floor = true): void {
  const f = w.f, grid = w.grid ?? ((u) => u), h = w.high ?? 1.0; for (const [t, s, n = 0] of things) {
    const u = w.u(s), p = f.p(u, 0); if (t === 'name') w.name(site.g(-s, 'p', 120), f, u); else if (t === 'poster') poster(site.g(-s, 'p', 60), f, grid(u) - 0.305, h, 0.61, 0.92, posterArt[n]!); else if (t === 'note') note(site.g(-s, 'p', 40), f, u); else if (t === 'map') mapPanel(site.g(-s, 'p', 60), f, u - 0.6, 0.85); else if (!floor) continue; else if (t === 'seat') seat(site, p[0], f.o[1], s, facing(f), w.track); else binsAt(site, p[0], f.o[1], s, facing(f));
  }
}

/** Signs that hang over a platform at x; whoever reads one looks along the tracks. `side`: where the train is, 1 = to the right of somebody who looks towards Finch. */
export function hung(site: Site, x: number, y: number, side: number, track: number, street: string, exits: number[], o: { ways?: number[]; screens?: number[]; clocks?: number[] } = {}): void {
  for (const s of o.screens ?? [-27, 24]) { put(site, screenBoard(0.42), x, y + 2.5, -s, 0, 'p', 90); site.screens.push({ x, y: y + 2.5, z: -s, yaw: 0, track }); }
  for (const s of exits) put(site, hanging(1.5, 0.28, 0.27, (g, q) => { const right = q.ux * side < 0, m = right ? 1 : -1; arrow(g, q, m * 0.6, 0, 0.085, right ? 0 : 180, S.signWhite); line(g, q, 'sans', 'EXIT', -m * 0.5, -0.05, 0.1, S.exitRed, { d: 0.003 }); line(g, q, 'sans', street, m * 0.05, -0.045, 0.09, S.signWhite, { d: 0.003 }); }), x, y + 2.5, -s, 0, 'p', 90);
  for (const s of o.clocks ?? [2]) put(site, clock(0.32), x, y + 2.44, -s, 0, 'p', 60);
  for (const s of o.ways ?? [-54, -5, 41]) put(site, hanging(1.7, 0.24, 0.3, (g, q) => { bullet(g, q, -0.7, 0, 0.082); line(g, q, 'sans', track ? 'Vaughan' : 'Finch', -0.24, -0.04, 0.085, S.signWhite, { d: 0.003 }); line(g, q, 'sans', track ? 'Southbound' : 'Northbound', 0.42, -0.035, 0.07, S.signWhite, { d: 0.003 }); }), x, y + 2.53, -s, 0, 'p', 70);
}
/** People: some near the edge at x `edge`, some farther back at `back`, all with an eye on the track. */
export function waiting(site: Site, y: number, edge: number, back: number, track: number, free: (s: number, half: number) => boolean, n = 34): void {
  const e = Math.sign(back - edge), yaw = (e * Math.PI) / 2; for (let i = 0; i < n; i++) { const s = -62 + (124 * (i + 0.5)) / n + Math.sin(i * 7.3 + e) * 1.4; if (!free(s, 0.6)) continue; const near = Math.sin(i * 12.9 + e * 3) > 0.1; site.perches.push({ x: near ? edge + e * 0.5 * Math.abs(Math.sin(i * 3.1)) : back, y, z: -s, yaw: yaw + Math.sin(i * 5.7) * (near ? 0.35 : 0.2), lean: !near, track }); }
}

/** How far it is from a place in a passage to its next wall in a direction. */
export function clearTo(site: Site, x: number, z: number, dx: number, dz: number, y: number): number {
  let d = 60; for (const w of site.walls) { if (w.kind !== 0 || Math.abs(w.y0 - y) > 0.01) continue; const f = w.f, det = dx * -f.uz + f.ux * dz; if (Math.abs(det) < 1e-6) continue; const px = f.o[0] - x, pz = f.o[2] - z, t = (px * -f.uz + f.ux * pz) / det, u = (dx * pz - dz * px) / det; if (t > 0.01 && t < d && u > -0.05 && u < f.len + 0.05) d = t; } return d;
}
/** Lamps along the middle of a passage, from one place to another; what they light is measured. */
export function lampLine(site: Site, x0: number, s0: number, x1: number, s1: number, ceil: number, floor: number): void {
  const L = Math.hypot(x1 - x0, s1 - s0), ux = (x1 - x0) / L, uz = -(s1 - s0) / L; let l = 0, r = 0; for (const t of [0.15, 0.5, 0.85]) { const x = x0 + ux * L * t, z = -s0 + uz * L * t; r = Math.max(r, Math.min(14, clearTo(site, x, z, -uz, ux, floor))); l = Math.max(l, Math.min(14, clearTo(site, x, z, uz, -ux, floor))); }
  const a = Math.min(12, clearTo(site, x0, -s0, -ux, -uz, floor)), b = Math.min(12, clearTo(site, x1, -s1, ux, uz, floor)); hallLamps(site, [[x0, s0, x1, s1, l + 0.1, r + 0.1, a + 0.1, b + 0.1]], ceil - 0.004, floor);
}
/** Behind every stair from the street: lamps, machines, a row of gates across the passage where it is narrow enough. `on` = metres from the foot to where the passage meets the hall, below 0: the gates are elsewhere. */
export function arrivals(site: Site, y: number, ceil: number, on: number[]): void {
  let i = 0; for (const q of site.flights) {
    if (q.f.kind !== 'street') continue; const own = on[i]! > 0, go = Math.abs(on[i++]!), a = q.p(q.run + 0.5, 0, 0), b = q.p(q.run + go, 0, 0); if (go > 1.8) lampLine(site, a[0], -a[2], b[0], -b[2], ceil, y);
    const d = go > 9 ? 6 : go > 6 ? 5 : 2.6, m = q.p(q.run + d, 0, 0), l = clearTo(site, m[0], m[2], q.dz, -q.dx, y), r = clearTo(site, m[0], m[2], -q.dz, q.dx, y); if (own && l + r < 5.4 && go > 3.4) gates(site, m[0] - (q.dz * (r - l)) / 2, m[2] + (q.dx * (r - l)) / 2, l + r, Math.atan2(-q.dx, -q.dz), y); if (go > 6) machines(site, q, y, 'h', go > 9 ? 1.7 : 1.2);
  }
}
void access;
