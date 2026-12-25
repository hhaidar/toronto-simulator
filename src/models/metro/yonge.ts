/** The three stations under Yonge Street, with their platforms outside the tracks: what they share on top of side.ts. Colours, tiles and places: queen.ts, king.ts, tmu.ts. */
import { S } from '../../world/metro-surfaces.ts';
import type { Geo } from '../../core/geo.ts';
import { mindGap, noSmoking } from './parts.ts';
import { board, conduit, Face, line, Site } from './kit.ts';
import { ceilingThings, columns, edgeLamps, platformWalls, shell, type SideLook } from './side.ts';
import { passages, platformStair, streetStair } from './ways.ts';
import { mapAt, shutterDoor } from './hall.ts';
import { dressHall } from './fare.ts';
import { along, arrivals, hung, lampLine, row, waiting, type Thing } from './dress.ts';

export interface SideDress {
  look: SideLook; /** width of a tile */ tile: number; /** The name, its middle at u. */ name(g: Geo, f: Face, u: number): void; /** Small names all along the wall. */ small?: { every: number; draw(g: Geo, f: Face, u: number): void };
  /** Way out, on the signs. */ street: string; /** What stands along the two walls, the right one first; or where a mixed row starts. */ things: [Thing[], Thing[]] | [number, number];
  /** Pipes: x, height over the platform, radius. */ pipes: readonly (readonly [number, number, number])[]; /** Loudspeakers on the right, on the left. */ boxes: [number, number]; ceiling: number;
  /** Rows of lamps in the hall: s of each. */ hall: number[]; /** From the foot of each street stair to the hall. */ on: number[]; screens?: number[]; clocks?: number[]; ways?: number[]; high?: number;
  extra?(site: Site, at: { y: number; W: number; wall: (e: number) => Face; u: (e: number, s: number) => number; free: (e: number, s: number, half: number) => boolean }): void;
}
export function sideStation(site: Site, d: SideDress): void {
  const k = d.look, st = site.st, { y, W } = shell(site, k), F = (e: number): Face => (e > 0 ? new Face([W, y, -st.half], 0, 1, 2 * st.half) : new Face([-W, y, st.half], 0, -1, 2 * st.half)), at = (e: number, s: number) => (e > 0 ? st.half - s : st.half + s); // place on a wall, from the reader's left
  platformWalls(site, k, y, W, d.tile); edgeLamps(site, k, y); const mid = (3.9 + W) / 2, deep = st.passage === null;
  // gaps in the walls: the bays in which stairs arrive
  const bays = site.flights.flatMap((q) => { const foot = q.p(q.run, 0, 0), s = -foot[2]; if (deep) return [{ e: Math.sign(foot[0]), a: s - 1.75, b: s + 1.75, way: 0 }]; if (q.f.kind !== 'platform') return []; const t = s - Math.sign(q.dz) * 3.6; return [{ e: Math.sign(q.x), a: Math.min(s, t), b: Math.max(s, t), way: 0 }]; }), free = (e: number, s: number, half: number) => !bays.some((b) => b.e === e && s + half > b.a && s - half < b.b);
  for (const e of [-1, 1]) {
    const f = F(e), track = e > 0 ? 0 : 1, cell = (u: number) => (Math.floor(u / d.tile + 1e-6) + 0.5) * d.tile - ((f.o[2] * f.uz) % d.tile), things = d.things[e > 0 ? 0 : 1]!, list = typeof things === 'number' ? row(-65, 65, 3.1, things, (s, h) => free(e, s, h)) : things.filter((t) => free(e, t[1], 1)); // cell: middle of a tile
    along(site, { f, u: (s) => cell(at(e, s)), name: d.name, track, high: d.high }, list);
    if (d.small) for (let u = cell(2) + d.tile / 2; u < 2 * st.half - 1; u += d.small.every) { const s = e > 0 ? st.half - u : u - st.half; if (!deep || free(e, s, 0.3)) d.small.draw(site.g(-s, 'p', 45), f, u); }
    for (const [x, v, r] of d.pipes) conduit(site, e * x, y + v, -st.half, st.half, r);
    ceilingThings(site, e, y + d.ceiling, d.boxes[e > 0 ? 0 : 1], { x: mid - 0.03, speakers: 6.1, cameras: e > 0 ? [-33, 12, 50] : [-20, 30] });
    hung(site, e * mid, y, -e, track, d.street, bays.filter((b) => b.e === e).flatMap((b) => [b.a - 1.4, b.b + 1.4]), d); waiting(site, y, e * 5.05, e * (W - 0.38), track, (s, h) => free(e, s, h)); // `side`: the train is to the left of the right platform
  }
  // the ends of the platforms: a steel door, a stop sign
  for (const w of site.walls) if (w.kind === 0 && Math.abs(w.y0 - y) < 0.01 && Math.abs(w.f.uz) < 0.1 && Math.abs(Math.abs(w.f.o[2]) - st.half) < 0.05) shutterDoor(site.g(w.f.o[2], 'p', 120), w.f, w.f.len / 2 - 0.1, 'Authorized personnel only');
  columns(site, k, (s, i) => { if (i % 3) return; for (const e of [-1, 1]) { const f = e > 0 ? new Face([0.181, y, -s + 0.23], 0, -1, 0.46) : new Face([-0.181, y, -s - 0.23], 0, 1, 0.46), g = site.g(-s, 'p', 60); board(g, f, 0, 1.02, 0.46, 1.52, -0.004, 0.004, S.signWhite, S.steelGrey, 0.001); board(g, f, 0, 0.5, 0.46, 0.98, -0.004, 0.004, S.signWhite, S.steelGrey, 0.001); mindGap(g, f, 0.23, 1.3, 0.19); line(g, f, 'sans', 'MIND THE GAP', 0.23, 1.05, 0.034, S.black, { d: 0.006 }); noSmoking(g, f, 0.23, 0.76, 0.17); } });
  let i = 0; if (deep) for (const q of site.flights) streetStair(site, q, i++, k, { y, ceil: y + 2.62 });
  else {
    // upstairs: a hall over the tracks, gates where the passages from the street begin
    const p = st.passage!, ceil = -1.75; passages(site, k); for (const q of site.flights) { if (q.f.kind === 'street') streetStair(site, q, i, k, { y: p, ceil }); else platformStair(site, q, i, k, 2.5, ceil); i++; }
    for (const s of d.hall) lampLine(site, -9.6, s, 9.6, s, ceil, p); arrivals(site, p, ceil, d.on);
    for (const w of site.walls) if (w.kind === 0 && Math.abs(w.y0 - p) < 0.01 && Math.abs(w.f.uz) < 0.1 && w.f.len > 12 && Math.abs(w.f.p(w.f.len / 2, 0)[0]) < 3) for (const u of [3.4, w.f.len - 4.6]) mapAt(site, new Face([w.f.o[0], p, w.f.o[2]], w.f.ux, w.f.uz, w.f.len), u + 0.6);
    dressHall(site, p);
  }
  d.extra?.(site, { y, W, wall: F, u: at, free });
}
