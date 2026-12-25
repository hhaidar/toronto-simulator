/**
 * Canadian Broadcasting Centre, 250 Front Street West (concept Barton Myers; Bregman + Hamann and Scott Associates with John Burgee, Philip Johnson consultant;
 * opened in 1992): a white frame of concrete on a grid of thirty feet with red crosses in its windows. Two boxes of black glass and a studio in red metal
 * stand askew in it, a glass drum marks the entrance. Dimensions are in cbc-plan.ts, the ground floor in cbc-street.ts, all that stands on top in cbc-roof.ts.
 */
import { Geo, rng, type V3 } from '../../core/geo.ts';
import { BLACK_NE, BLACK_SW, BODIES, C, COLUMN, DRUM, F, GROUND, H, HP, LEAN, LIGHTS, PARK, PIERS, ROWS, SLABS, SPUR, TERRACE, X, Z } from './cbc-plan.ts';
import { bays, frame, rungs, storeys, type Bay } from './cbc-parts.ts';
import { inside } from './cbc-hall.ts';
import { roof } from './cbc-roof.ts';
import { street } from './cbc-street.ts';
import { Face, lookFrom, ringCircle, ringRect, slab } from './kit.ts';
import type { LandmarkDef, PropLight } from './types.ts';
import { settle } from './well-parts.ts';

const OX = -620, OZ = 66, ALL = [0, 1, 2, 3], P2 = HP * 2;

function shell(g: Geo, hi: boolean): void {
  // Front Street from west to east: two bays, the black box in front, an open frame, two bays that lose their lowest windows, two whole ones, the drum, one bay
  const south = Face.from(F.w, F.s, F.e, F.s), s = (k: number) => X(k) - F.w; frame(g, hi, south, 0, 18.6, bays(s, [10, 11], ALL).map((b): Bay => [b[0], Math.min(b[1], 18.4), b[2], b[3]]), { ends: '' });
  frame(g, hi, south, s(8) - HP, s(3) + HP, [...bays(s, [7], ALL, 'open'), ...bays(s, [5, 6], [0], 'open'), ...bays(s, [5, 6], [1, 2, 3]), ...bays(s, [3, 4], ALL)]); frame(g, hi, south, s(1) - HP, south.len, bays(s, [0], ALL));
  // beams that end in the air: towards the black box, longer from floor to floor, and on both sides of the drum
  const levels = [[H.soffit + 0.006, ROWS[0][0]], [ROWS[0][1], ROWS[1][0]], [ROWS[1][1], ROWS[2][0]], [ROWS[2][1], ROWS[3][0]], [ROWS[3][1], H.top]] as const; g.use(C.con);
  levels.forEach(([a, b], i) => { slab(g, south, s(8) - HP - 2.9 - i * 0.65, a, s(8) - HP, b, -P2, 0, 'r'); slab(g, south, s(3) + HP, a, s(3) + HP + 1, b, -P2, 0, 'l'); slab(g, south, s(1) - HP - 1, a, s(1) - HP, b, -P2, 0, 'r'); });
  // Simcoe Park from south to north: two bays, half a one, an empty bay with a notch of black glass, half a one, three; then the green glass covers all but the top windows
  const east = Face.from(F.e, F.s, F.e, F.n), e = (k: number) => F.s - Z(k), half = (k: number, d: number): Bay[] => ALL.map((r): Bay => [e(k) + HP + (d < 0 ? 0 : -HP * 2 - 3.198), e(k) + HP + (d < 0 ? 3.198 : -HP * 2), r, 'half']);
  frame(g, hi, east, 0, east.len, [...bays(e, [0, 1], ALL), ...half(2, -1), ...ALL.map((r): Bay => [e(2.5) + HP, e(3.5) - HP, r, 'open']), ...half(4, 1), ...bays(e, [4, 5, 6], ALL), ...bays(e, [7, 8, 9, 10], [3]), ...bays(e, [11, 12], ALL)]);
  // Wellington Street from east to west: a bay, the black box in front of the frame, five bays of which the fourth is open below, two behind the wedge of glass, the corner. John Street: four, the silver tower, two, the leaning glass, the corner
  const north = Face.from(F.e, F.n, F.w, F.n), n = (k: number) => F.e - X(k); frame(g, hi, north, 0, n(1) + HP, bays(n, [0], ALL)); frame(g, hi, north, n(4) - HP, north.len, [...bays(n, [4, 6, 7, 8, 11], ALL), ...bays(n, [5], [0, 1], 'open'), ...bays(n, [5], [2, 3])]);
  g.use(C.con); for (const [a, b] of levels) { slab(g, north, n(1) + HP, a, n(1) + HP + 3.4, b, -P2, 0, 'lr'); slab(g, north, n(4) - HP - 5.7, a, n(4) - HP, b, -P2, 0, 'lr'); }
  {
    const top = SPUR.y1 + SPUR.floorH * SPUR.floors, [face, side] = Face.ring([...SPUR.ring]); g.use(C.soffit).cap([...SPUR.ring], SPUR.y0, false); g.use(C.night).extrude([...SPUR.ring], SPUR.y0, SPUR.y1, { top: false }); g.use(C.frame).extrude([...SPUR.ring], top, SPUR.top, { top: false }); g.cap([...SPUR.ring], SPUR.top);
    for (const f of [face!, side!]) { storeys(g, f, SPUR.y1, top, SPUR.floorH, hi ? SPUR.lights : [0]); g.use(C.frame); slab(g, f, 0, SPUR.y0, f.len, SPUR.y0 + 0.09, 0, 0.03, hi ? '' : 'lrb'); if (hi) { const m = Math.max(2, Math.round((f.len / 16.98) * SPUR.panes)); for (let i = 0; i <= m; i++) { const u = Math.min(f.len - 0.03, Math.max(0.03, (i / m) * f.len)); g.quad(f.p(u - 0.03, SPUR.y0, 0.028), f.p(u + 0.03, SPUR.y0, 0.028), f.p(u + 0.03, SPUR.y1, 0.028), f.p(u - 0.03, SPUR.y1, 0.028)); } } }
  }
  const west = Face.from(F.w, F.n, F.w, F.s), w = (k: number) => Z(k) - F.n;
  frame(g, hi, west, 0, w(9) + HP, bays(w, [9, 10, 11, 12], ALL)); frame(g, hi, west, 54.1, LEAN.z0 - F.n + 0.8, bays(w, [5, 6], ALL)); frame(g, hi, west, LEAN.z1 - F.n - 0.6, west.len, ALL.map((r): Bay => [LEAN.z1 - F.n - 0.2, west.len - P2, r, 'win']));
  // boxes of black glass in a square net; level bars of the drum, of the green glass on the park, of the leaning glass
  for (const [r, y0, y1, n] of [[BLACK_SW, 0.17, 62.84, 41], [BLACK_NE, H.soffit, 62.5, 37]] as const) { g.use(C.night).extrude([...r], y0, y1, { top: false }); for (const f of Face.ring([...r])) { rungs(g, f, y0, y1, hi ? (y1 - y0) / n : 9); const m = hi ? Math.round(f.len / 1.53) : 3; for (let i = 0; i <= m; i++) { const u = Math.min(f.len - 0.03, Math.max(0.03, (i / m) * f.len)); g.quad(f.p(u - 0.03, y0, 0.026), f.p(u + 0.03, y0, 0.026), f.p(u + 0.03, y1, 0.026), f.p(u - 0.03, y1, 0.026)); } } }
  // the drum: dark bands at the floors, rooms of four panes each, a square net of bars
  const R = rng(250), F9 = (DRUM.y1 - DRUM.y0) / 9, sides = Face.ring(ringCircle(DRUM.x, DRUM.z, DRUM.r, hi ? 52 : 20)); if (hi) for (let i = 0; i < 9; i++) { let m: number = C.drum; sides.forEach((f, k) => { if (k % 4 === 0) { const q = R(); m = q < 0.2 ? C.lit : q < 0.4 ? C.dim : C.drum; } const v = DRUM.y0 + i * F9, t = v + F9 * LIGHTS[1]; for (const [a, b, w] of [[v, t, C.drum], [t, v + F9, m]] as const) g.use(w).quad(f.p(0, a), f.p(f.len, a), f.p(f.len, b), f.p(0, b)); g.use(C.frame); g.quad(f.p(-0.03, v, 0.026), f.p(0.03, v, 0.026), f.p(0.03, v + F9, 0.026), f.p(-0.03, v + F9, 0.026)); }); } else g.use(C.drum).extrude(ringCircle(DRUM.x, DRUM.z, DRUM.r, 20), DRUM.y0, DRUM.y1, { top: false });
  g.use(C.frame); for (const f of sides) storeys(g, f, DRUM.y0, DRUM.y1, F9, hi ? LIGHTS : [0], 0, hi ? 0.03 : 0.09);
  Face.ring([...PARK]).forEach((f, i) => { if (i === 1 || i === 2 || i === 0) storeys(g, f, 0.2, 34.3, 4.26, hi ? LIGHTS : [0]); }); storeys(g, Face.from(LEAN.foot, LEAN.z0, LEAN.foot, LEAN.z1), LEAN.y0, LEAN.y1, 4.66, hi ? LIGHTS : [0], (LEAN.head - LEAN.foot) / (LEAN.y1 - LEAN.y0));
  // lids of the boxes and the drum, underside of the one over Wellington Street
  for (const [r, y] of [[BLACK_SW, 62.86], [BLACK_NE, 62.52], [ringCircle(DRUM.x, DRUM.z, DRUM.r, hi ? 52 : 20), DRUM.y1 + 0.02]] as const) { g.use(C.gravel).cap([...r], y); g.use(C.frame); for (const f of Face.ring([...r])) slab(g, f, 0, y - 0.25, f.len, y + 0.28, -0.3, 0.05, hi ? '' : 'lrb'); } g.use(C.soffit).cap(BLACK_NE, H.soffit - 0.02, false);
}

const lamp = (x: number, y: number, z: number, intensity: number, range: number, dir: V3 = [0, -1, 0], color: V3 = [1, 0.88, 0.7]): PropLight => ({ pos: [x - OX, y, z - OZ], color, intensity, range, dir, cone: 1.35 });
const square = ([x, z]: readonly [number, number]): number[] => ringRect(x - HP, z - HP, x + HP, z + HP);

export const cbcCentre: LandmarkDef = {
  id: 'cbc-centre', name: 'Canadian Broadcasting Centre', blurb: 'Home of the CBC since 1992: a white grid with red crosses, two boxes of black glass and a red studio set askew in it, dishes on the roof. In front of the Glenn Gould Studio the pianist sits on a bench in bronze.',
  x: OX, z: OZ, yaw: 0, clear: [[-681, -2, -681, 132, -560, 132, -560, -2]], view: lookFrom(-546, 133.5, -590, 100),
  build() {
    const make = (hi: boolean) => { const g = new Geo(); shell(g, hi); roof(g, hi); street(g, hi); inside(g, hi); return settle(g, OX, OZ); };
    return {
      geo: make(true), far: make(false), buildings: BODIES(), solid: [GROUND, ...PIERS.map(square), ringCircle(COLUMN.x, COLUMN.z, COLUMN.r, 10), ...SLABS.map(([a, b, c, d]) => { const f = Face.from(a, b, c, d), q = [f.p(0, 0), f.p(f.len, 0), f.p(f.len, 0, -0.42), f.p(0, 0, -0.42)]; return q.flatMap((p) => [p[0], p[2]]); }), [...TERRACE.ring], ringRect(-665.5, 125.22, -665, 126.82), ringRect(-659.5, 125.22, -658.75, 126.82)],
      loose: [[-608.6, 122.9, 0.4], [-607.8, 122.9, 0.45], [-607, 122.9, 0.4]],
      lights: [
        lamp(-633, 5.9, 124.6, 26, 13), lamp(-615, 3.8, 125.6, 24, 10), lamp(-606, 5.9, 123.8, 26, 12), lamp(-597, 5.9, 123.8, 22, 11), lamp(-586, 11.8, 121, 60, 18), lamp(-579, 11.8, 121, 60, 18), lamp(-570, 5.9, 124.6, 22, 11), lamp(-567.2, 5.8, 114, 24, 12), lamp(-566, 4.3, 96, 24, 11), lamp(-566.2, 3.4, 75, 22, 13),
        lamp(-672, 3.8, 127.6, 26, 11), lamp(-677.2, 3.7, 121, 22, 9), lamp(-677, 3.7, 98, 20, 13), lamp(-677.2, 5.2, 57, 26, 14), lamp(-625, 3.6, 4.8, 24, 11), lamp(-571, 5.6, 5.6, 18, 9),
        // light over the emblem on the studio, glow of the atrium
        lamp(-623, 60, 86.5, 60, 22, [0, 0.8, -0.6], [1, 0.97, 0.92]), lamp(-598, 40, 66, 160, 46), lamp(-598, 14, 66, 70, 26), lamp(-583, 11.4, 109, 60, 20), lamp(-586, 5.8, 92, 40, 18),
      ],
    };
  },
};
