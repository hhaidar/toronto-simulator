/**
 * Riverdale Park East, down in the valley of the Don: the outdoor pool with its slide, two sheets of ice and seven tennis courts. Outlines after OpenStreetMap (src/shared/riverdale-park.ts); colours and railings are plain,
 * nothing here is read off a photograph. Their nets and fences are in fences.json (tools/valley/courts.ts).
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { CURB_H } from '../../shared/geo-ref.ts';
import { cutModelToLand } from '../../shared/rise.ts';
import { BASIN, COURTS, LANES, type Level, levelAt, PARK } from '../../shared/riverdale-park.ts';
import { ccw, ringOffset } from './kit.ts';
import type { LandmarkBuild, LandmarkDef, Piece } from './types.ts';

const RP = {
  deck: defineMaterial('riverdale.deck', { color: [0.64, 0.625, 0.59], rough: 0.9, tex: 'concrete', texSize: 2.4 }), cope: defineMaterial('riverdale.cope', { color: [0.74, 0.735, 0.71], rough: 0.7, tex: 'concrete', texSize: 1.2 }), court: defineMaterial('riverdale.court', { color: [0.47, 0.5, 0.46], rough: 0.92, tex: 'concrete', texSize: 3 }),
  water: defineMaterial('riverdale.water', { color: [0.1, 0.42, 0.5], rough: 0.05, coat: 0.8, noSnow: true }), lane: defineMaterial('riverdale.lane', { color: [0.045, 0.2, 0.34], rough: 0.08, coat: 0.6, noSnow: true }), ice: defineMaterial('riverdale.ice', { color: [0.8, 0.86, 0.9], rough: 0.14, noSnow: true }),
  slide: defineMaterial('riverdale.slide', { color: [0.08, 0.2, 0.46], rough: 0.32 }),
} as const;
const X = -1610, Z = 2205, /** top of the paving, the edge of the basin and its water, above the ground around */ TOP = CURB_H + 0.025, EDGE = CURB_H + 0.12, WET = CURB_H + 0.06;

/** What was drawn on level ground goes down into the park, cut where the land bends. */
function sunk(g: Geo, l: Level): Geo { cutModelToLand(g, 0, 0, 0); const p = g.pos; for (let i = 0; i < p.length; i += 3) { p[i + 1] = p[i + 1]! + levelAt(l, p[i]!, p[i + 2]!); p[i] = p[i]! - X; p[i + 2] = p[i + 2]! - Z; } return g; }
const slab = (g: Geo, ring: readonly number[], holes: number[][] = []): Geo => { const r = ccw([...ring]); return g.extrude(r, -0.3, TOP, { top: false }).cap(r, TOP, true, holes); };
/** A stripe on the ground from one place to another. */
const stripe = (g: Geo, a: readonly number[], b: readonly number[], wide: number, y: number): void => { const dx = b[0]! - a[0]!, dz = b[1]! - a[1]!, L = Math.hypot(dx, dz), nx = (-dz / L) * (wide / 2), nz = (dx / L) * (wide / 2); g.quad([a[0]! + nx, y, a[1]! + nz], [b[0]! + nx, y, b[1]! + nz], [b[0]! - nx, y, b[1]! - nz], [a[0]! - nx, y, a[1]! - nz]); };

const EDGE_RING = ringOffset(ccw(BASIN), 0.4);
function pool(near: boolean): Geo {
  const g = new Geo().use(RP.deck), basin = ccw(BASIN); slab(g, PARK.deck.ring, [EDGE_RING]); g.use(RP.cope).extrude(EDGE_RING, 0, EDGE, { top: false }).cap(EDGE_RING, EDGE, true, [basin]); g.use(RP.water).cap(basin, WET);
  const [ax, az, bx, bz, cx, cz, dx, dz] = LANES, at = (u: number, v: number): [number, number] => [(ax + (bx - ax) * u) * (1 - v) + (dx + (cx - dx) * u) * v, (az + (bz - az) * u) * (1 - v) + (dz + (cz - dz) * u) * v]; g.use(RP.lane); for (let i = 1; i <= 6; i++) stripe(g, at((i - 0.5) / 6, 0.05), at((i - 0.5) / 6, 0.95), 0.25, WET + 0.004);
  if (!near) return g;
  for (let i = 0; i + 1 < basin.length; i += 2) { const j = (i + 2) % basin.length, a = [basin[i]!, WET, basin[i + 1]!] as V3, b = [basin[j]!, WET, basin[j + 1]!] as V3; g.use(RP.cope).quad(b, a, [a[0], EDGE, a[2]], [b[0], EDGE, b[2]]); }
  // handrails at the corners of the deep end
  g.use(M.chrome); for (const [u, v, s] of [[0, 0.1, -1], [0, 0.9, -1], [1, 0.1, 1], [1, 0.9, 1]] as const) for (const o of [-0.012, 0.012]) { const [x, z] = at(u, v + o), [q, w] = at(u + s * 0.05, v + o); g.tube([[x, WET - 0.05, z], [x, EDGE + 0.72, z], [(x + q) / 2, EDGE + 0.86, (z + w) / 2], [q, EDGE + 0.7, w], [q, CURB_H, w]], 0.021, 6); }
  return g;
}
/** Steps and slide, for whoever walks into them. */ const TOWER = ccw([-1636.6, 2216.3, -1637.8, 2216.4, -1639.9, 2209.3, -1640.2, 2206.1, -1643.1, 2204.9, -1642.9, 2202.9, -1641.2, 2202.2, -1639.3, 2203.1, -1638.2, 2206.9, -1638.2, 2209.2]);
/** The slide: steps up from the south, a turn and a half around its post, out over the shallow water. */
function slide(near: boolean): Geo {
  const g = new Geo().use(RP.slide), HIGH = 2.9, way: V3[] = [[-1639, HIGH + 0.45, 2206.9]], [mx, mz] = [-1641.2, 2204.15]; for (let i = 0, n = near ? 26 : 11; i <= n; i++) { const t = i / n, a = 0.45 - t * 8.3; way.push([mx + Math.cos(a) * 1.45, HIGH + 0.4 - t * (HIGH - 0.55), mz + Math.sin(a) * 1.45]); } way.push([-1643.4, 0.52, 2202.65], [-1645.2, 0.46, 2202.5]); g.tube(way, 0.42, near ? 12 : 6, false);
  g.use(M.rubber); for (const [a, b] of [[way[0]!, way[1]!], [way.at(-1)!, way.at(-2)!]] as const) g.cylinder([a[0] + (b[0] - a[0]) * 0.1, a[1] + (b[1] - a[1]) * 0.1, a[2] + (b[2] - a[2]) * 0.1], a, 0.41, 0.41, near ? 12 : 6, 'top'); // (its two dark mouths)
  g.use(M.galvanised).cylinder([mx, 0, mz], [mx, HIGH + 0.2, mz], 0.11, 0.11, near ? 12 : 6); for (const [x, z] of [[-1639.7, 2207.1], [-1638.3, 2207.4], [-1639.8, 2209], [-1638.4, 2209.3]] as const) g.cylinder([x, 0, z], [x, HIGH + 1, z], 0.05, 0.05, 6, 'top');
  g.box(-1639.05, HIGH - 0.05, 2208.2, 1.6, 0.1, 2.1); const N = 14, step = (k: number): [number, number, number] => [-1637.2 + (-1.8 * k) / N, CURB_H + ((HIGH - CURB_H) * k) / N, 2216.2 - (7 * k) / N]; if (!near) { const [a, b, c] = step(0), [d, e, f] = step(N); return g.quad2([a - 0.55, b, c], [a + 0.55, b, c], [d + 0.55, e, f], [d - 0.55, e, f]); }
  for (let k = 1; k <= N; k++) { const [x, y, z] = step(k); g.box(x, y - 0.03, z + 0.12, 1.1, 0.06, 0.34); } for (const s of [-0.58, 0.58]) { const [a, b, c] = step(0), [d, e, f] = step(N); g.tube([[a + s, b + 0.95, c], [d + s, e + 0.95, f], [d + s, e + 0.95, 2207.2]], 0.024, 6); g.tube([[a + s, b - 0.05, c], [d + s, e - 0.05, f]], 0.05, 6); for (let k = 0; k <= N; k += 3) { const [x, y, z] = step(k); g.cylinder([x + s, y - 0.05, z], [x + s, y + 0.95, z], 0.02, 0.02, 6, false); } }
  return g;
}
/** The seven courts on one ground: lines of the game, seen from the middle of each. */
function tennis(): Geo {
  const g = slab(new Geo().use(RP.court), PARK.tennis.ring); g.use(M.paintWhite); for (const r of COURTS) {
    const side = (v: number, w: number): [number, number] => { const s = v + 0.5, t = w + 0.5; return [0, 1].map((k) => (r[k]! * (1 - t) + r[2 + k]! * t) * (1 - s) + (r[6 + k]! * (1 - t) + r[4 + k]! * t) * s) as [number, number]; }, line = (a: number, b: number, c: number, d: number): void => stripe(g, side(a, b), side(c, d), 0.08, TOP + 0.005);
    for (const s of [-0.5, 0.5]) { line(s, -0.5, s, 0.5); line(-0.5, s, 0.5, s); line(-0.5, s * 0.75, 0.5, s * 0.75); line(s * 0.539, -0.375, s * 0.539, 0.375); } line(-0.2695, 0, 0.2695, 0);
  } return g;
}
/** The boards around the hockey rink, open at two corners. */
const RINK = ccw([...PARK.rink.ring]), OUT = ringOffset(RINK, 0.12), BOARDS = RINK.length / 2, OPEN = new Set([2, 9]);
const boards = (): number[][] => Array.from({ length: BOARDS }, (_, i) => i).filter((i) => !OPEN.has(i)).map((i) => { const j = (i + 1) % BOARDS; return ccw([RINK[i * 2]!, RINK[i * 2 + 1]!, RINK[j * 2]!, RINK[j * 2 + 1]!, OUT[j * 2]!, OUT[j * 2 + 1]!, OUT[i * 2]!, OUT[i * 2 + 1]!]); });
function rinks(): Geo { const g = new Geo().use(RP.deck); slab(g, OUT); slab(g, PARK.trail.ring); g.use(M.paintWhite); for (const b of boards()) g.extrude(b, TOP, CURB_H + 1.07); return g; }
function ice(): Geo { const g = new Geo().use(RP.ice); g.cap(RINK, TOP + 0.03); g.cap(ccw([...PARK.trail.ring]), TOP + 0.03); return g; }

const parts = (near: boolean): [Geo, Level][] => [[pool(near), PARK.deck], [slide(near), PARK.deck], [tennis(), PARK.tennis], [rinks(), PARK.rink]], joined = (l: [Geo, Level][]): Geo => l.map(([g, at]) => sunk(g, at)).reduce((a, b) => a.append(b));
export const riverdalePark: LandmarkDef = {
  id: 'riverdale-park', name: 'Riverdale Park East', blurb: 'An outdoor pool with a slide, ice in winter and tennis courts at the foot of the slope below Broadview Avenue.', x: X, z: Z, yaw: 0, late: true,
  /* (the survey takes the strip of garden along the fence for a house 68 metres long) */ clear: [[-1637, 2203, -1637, 2209, -1631, 2209, -1631, 2203]], bare: Object.values(PARK).map((l) => [...l.ring]), view: { x: -1614.5, z: 2231, yaw: 0.86 },
  build(): LandmarkBuild { const near = parts(true), corners = near.reduce((n, [g]) => n + g.pos.length, 0), frozen: Piece = { id: 'riverdale-ice', lods: [sunk(ice(), PARK.rink)], maxDist: 900, at: [[0, 0, 0, 0]], winter: true }; return { corners, geo: joined(near), far: joined(parts(false)), pieces: [frozen], solid: [EDGE_RING, TOWER, ...boards()] }; },
};
