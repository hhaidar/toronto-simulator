/**
 * What walls and windows cannot tell about the towers people know: roofs with round holes on raking struts, masts, screens of glass around a roof, ribs,
 * bracing, lines of light, and the glass canopy over the lane of The Well. Their walls are records of the baked city (tools/data/buildings-shapes.ts);
 * both take their outlines from src/shared/tower-plans.ts, so that one stands on the other.
 *
 * Every piece is built twice: with all its bars, and plainly for a distance, for rays and for shadows.
 */
import { Geo, m4, v3, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { AURA_E, AURA_W, CIBC2_LOW, CIBC2_TOP, CIBC_LOW, CIBC_TOP, flanked, PIER_E, PIER_W, SKY, SKY_CORNERS, skyRib, swell, TEN_YORK, TERRACE, terraceSide, type Plan } from '../../shared/tower-plans.ts';
import { beam } from './kit.ts';
import { L } from './mats.ts';
import { CN_GROUND } from '../../shared/cn-deck.ts';
import { toWorld, unframed } from '../../shared/geo-ref.ts';
import { DOWNTOWN, SHEET, SHEETS, WHOLE } from '../../shared/sheets.ts';
import { cnTowerFar } from './cn-tower.ts';

/** Seen from the Don Valley as well: metres above the sea of the ground they stand on (public/data/rise.json at their place). The turn of both maps is the same. */
const AWAY: Record<string, number> = { ice: 76.6, 'ten york': 76.6, aura: 96.6, 'st regis': 85, 'cibc square': 77.8, skytower: 76.6, 'first canadian': 84.4, 'commerce court': 82.6, 'canada trust': 80.2, telus: 77.5 };

export interface TowerTop {
  id: string; /** Where it stands; the meshes are built around this point. */ x: number; z: number; geo: Geo; far: Geo;
  /** Wide enough to keep rain and snow off what lies below. */ roof: boolean;
  /** Feet that people and cars have to walk and drive around, world rings. */ solid: number[][];
  /** It stands on another map and is only seen from this one: height above the sea of the ground there. No ray and no shadow knows of it. */ away?: number;
}
const T = {
  /** Underside of the roofs of ICE, lit from the deck below them. */ soffit: defineMaterial('lm.top.soffit', { color: [0.84, 0.85, 0.85], rough: 0.6, emissive: [1, 0.84, 0.62], emit: 0.5, channel: Emit.Night }),
  /** A line of light. */ line: defineMaterial('lm.top.line', { color: [0.92, 0.93, 0.93], rough: 0.4, emissive: [1, 0.96, 0.9], emit: 3.4, channel: Emit.Night }),
  /** TD Terrace: thin light at every storey, green near the top, bright along the edges; what lies in the dark behind its terraces; the glass over its roof. */
  storey: defineMaterial('lm.top.storey', { color: [0.9, 0.91, 0.91], rough: 0.45, emissive: [1, 0.92, 0.78], emit: 1.9, channel: Emit.Night }), green: defineMaterial('lm.top.green', { color: [0.86, 0.9, 0.87], rough: 0.45, emissive: [0.08, 1, 0.34], emit: 3, channel: Emit.Night }), edge: defineMaterial('lm.top.edge', { color: [0.92, 0.93, 0.93], rough: 0.4, emissive: [1, 0.9, 0.72], emit: 2.6, channel: Emit.Night }),
  green2: defineMaterial('lm.top.green2', { color: [0.86, 0.9, 0.87], rough: 0.45, emissive: [0.08, 1, 0.34], emit: 1.1, channel: Emit.Night }), storey2: defineMaterial('lm.top.storey2', { color: [0.9, 0.91, 0.91], rough: 0.45, emissive: [1, 0.92, 0.78], emit: 0.8, channel: Emit.Night }),
  recess: defineMaterial('lm.top.recess', { color: [0.045, 0.05, 0.055], rough: 0.35, noSnow: true, emissive: [1, 0.82, 0.58], emit: 0.012, channel: Emit.Night }), vault: defineMaterial('lm.top.vault', { color: [0.36, 0.42, 0.46], rough: 0.12, glass: true, emissive: [0.1, 1, 0.4], emit: 0.006, channel: Emit.Night }), band: defineMaterial('lm.top.band', { color: [0.87, 0.89, 0.9], rough: 0.42 }),
  /** Screens of glass with nothing behind them but the sky. */ screen: defineMaterial('lm.top.screen', { color: [0.42, 0.5, 0.52], rough: 0.06, glass: true, noSnow: true, emissive: [0.92, 0.96, 1], emit: 0.16, channel: Emit.Night }),
};
const WHITE = L.steelWhite;

/** A flat bar on a wall that looks towards n: its front and sides, only the front from afar. */
function bar(g: Geo, a: V3, b: V3, n: V3, w: number, t: number, lo: boolean): void {
  const d = v3.norm(v3.sub(b, a)), s = v3.norm(v3.cross(d, n)), p = (q: V3, i: number, k: number): V3 => [q[0] + s[0] * i * w / 2 + n[0] * k, q[1] + s[1] * i * w / 2 + n[1] * k, q[2] + s[2] * i * w / 2 + n[2] * k];
  g.quad(p(a, -1, t), p(a, 1, t), p(b, 1, t), p(b, -1, t)); if (!lo) g.quad(p(a, 1, t), p(a, 1, 0), p(b, 1, 0), p(b, 1, t)).quad(p(a, -1, 0), p(a, -1, t), p(b, -1, t), p(b, -1, 0));
}
const rod = (g: Geo, a: V3, b: V3, r: number, lo: boolean, r1 = r): void => { g.cylinder(a, b, r, r1, lo ? 3 : 6, false); };
/** Which way a wall from a to b looks. */
const facing = (ax: number, az: number, bx: number, bz: number): V3 => { const l = Math.hypot(bx - ax, bz - az) || 1; return [-(bz - az) / l, 0, (bx - ax) / l]; };
/** A slow red light on top. */
const beacon = (g: Geo, x: number, y: number, z: number, r = 0.28): void => { g.use(M.beacon).box(x, y + r, z, r * 2, r * 2, r * 2, 'y'); };

/** Glass along a line on the plan (x, z, height of its top), both sides, with posts, bars and a rail along the top. */
function screen(g: Geo, line: readonly (readonly [x: number, z: number, top: number])[], y0: number, lo: boolean, every = 3, row = 3.8): void {
  for (let i = 1; i < line.length; i++) {
    const [ax, az, ay] = line[i - 1]!, [bx, bz, by] = line[i]!, l = Math.hypot(bx - ax, bz - az), n = facing(ax, az, bx, bz), back = v3.scale(n, -1), top = (t: number) => ay + (by - ay) * t, P = (t: number, y: number, d = 0): V3 => [ax + (bx - ax) * t + n[0] * d, y, az + (bz - az) * t + n[2] * d];
    g.use(T.screen).quad(P(0, y0), P(1, y0), P(1, by), P(0, ay)).quad(P(1, y0, -0.08), P(0, y0, -0.08), P(0, ay, -0.08), P(1, by, -0.08));
    g.use(WHITE); bar(g, P(0, ay - 0.15), P(1, by - 0.15), n, 0.3, 0.1, lo); bar(g, P(1, by - 0.15, -0.08), P(0, ay - 0.15, -0.08), back, 0.3, 0.1, lo); if (lo) continue;
    const k = Math.max(1, Math.round(l / every)); for (let j = 0; j < k + (i === line.length - 1 ? 1 : 0); j++) beam(g, P(j / k, y0, -0.04), P(j / k, top(j / k), -0.04), 0.12, 0.4, n, false);
    for (let y = y0 + row; y < Math.max(ay, by) - 0.6; y += row) { const cut = Math.abs(by - ay) < 0.01 ? 1 : (y - ay) / (by - ay), t0 = y < ay ? 0 : cut, t1 = y < by ? 1 : cut; if (t1 - t0 > 0.02) { bar(g, P(t0, y), P(t1, y), n, 0.09, 0.05, true); bar(g, P(t1, y, -0.08), P(t0, y, -0.08), back, 0.09, 0.05, true); } }
  }
}
/** Bracing that criss-crosses a wall from corner to corner in `n` bays, with a chord along its foot and its head. */
function crosses(g: Geo, a: readonly [number, number], b: readonly [number, number], y0: number, y1: number, n: number, w: number, t: number, lo: boolean, chord = w * 1.5): void {
  const f = facing(a[0], a[1], b[0], b[1]), P = (u: number, y: number): V3 => [a[0] + (b[0] - a[0]) * u, y, a[1] + (b[1] - a[1]) * u];
  for (let k = 0; k < n; k++) { bar(g, P(k / n, y0), P((k + 1) / n, y1), f, w, t, lo); bar(g, P((k + 1) / n, y0), P(k / n, y1), f, w, t - 0.02, lo); }
  if (chord) for (const y of [y0 + chord / 2, y1 - chord / 2]) bar(g, P(0, y), P(1, y), f, chord, t + 0.03, lo);
}
/** A lattice mast with four legs. */
function lattice(g: Geo, x: number, z: number, y0: number, y1: number, w0: number, w1: number, tip: number, lo: boolean): void {
  g.use(WHITE); if (lo) { rod(g, [x, y0, z], [x, y1, z], w0 * 0.34, true, w1 * 0.34); rod(g, [x, y1, z], [x, tip, z], 0.2, true, 0.12); beacon(g, x, tip, z, 0.4); return; }
  const n = Math.max(2, Math.round((y1 - y0) / (w0 * 1.5))), at = (k: number, i: number): V3 => { const t = k / n, w = (w0 + (w1 - w0) * t) / 2, [sx, sz] = [[-1, -1], [-1, 1], [1, 1], [1, -1]][i % 4]!; return [x + sx! * w, y0 + (y1 - y0) * t, z + sz! * w]; };
  for (let i = 0; i < 4; i++) { rod(g, at(0, i), at(n, i), 0.13, false, 0.09); for (let k = 0; k < n; k++) { rod(g, at(k, i), at(k + 1, i + 1), 0.05, true); rod(g, at(k, i + 1), at(k + 1, i), 0.05, true); rod(g, at(k + 1, i), at(k + 1, i + 1), 0.05, true); } }
  rod(g, [x, y1 - 1, z], [x, tip, z], 0.2, false, 0.1); beacon(g, x, tip, z); beacon(g, x + w1 / 2, y1, z + w1 / 2, 0.22);
}

/** Struts of the two roofs of ICE: foot and head on the plan, in decimetres from the middle of the tower. */
const STRUTS_N = '71 92 61 127,89 83 114 99,82 71 95 63,94 24 100 30,86 26 78 35,55 33 55 67,47 28 30 52,7 66 7 49,5 76 1 80,14 119 28 130,5 118 1 127,-3 27 -13 49,-52 72 -27 68,-64 87 -63 110,-70 73 -81 69,-64 26 -87 45,-54 30 -58 60,-67 2 -98 -25,-93 -76 -100 -57,-104 -91 -132 -102,-93 -100 -98 -128,-56 -120 -67 -117,-51 -127 -52 -136,-40 -128 -19 -138,-52 -62 -53 -54,-55 -70 -61 -77,-49 -74 -45 -91,-7 -66 -23 -68,0 -55 -4 -34,4 11 10 2,47 1 30 -29,13 -64 36 -61,58 -54 64 -32,102 -27 97 -34,106 -35 107 -58,71 -74 101 -89,52 -80 46 -109,36 -112 28 -90,50 -123 69 -121,35 -128 24 -136';
const STRUTS_S = '-83 -73 -91 -53,-59 110 -74 149,-52 104 -28 116,-52 97 -32 72,-89 112 -96 122,-91 105 -109 81,-104 38 -119 38,-100 40 -95 48,-99 34 -88 10,-100 -15 -95 -15,-104 -15 -119 -15,-86 -77 -109 -81,-74 -113 -77 -123,-78 -111 -100 -109,-44 -126 -53 -133,-40 -127 -30 -141,-29 -81 -31 -102,-33 -75 -57 -69,-25 -75 -7 -67,23 -145 23 -178,26 -141 40 -152,18 -140 -5 -148,58 -141 58 -151,60 -135 74 -115,59 -134 66 -112,56 -77 88 -76,48 -76 40 -70,50 -71 52 -43,68 -19 85 -41,59 -15 32 -16,67 -8 77 24,11 -20 25 -47,5 -7 -11 34,10 -10 21 16,14 77 8 104,21 74 46 83,-17 74 -22 87,-18 69 -23 52,49 36 46 19,53 42 73 55,46 39 30 39,-51 47 -35 48,-55 45 -60 39';
/** ICE: a thin roof with round holes stands on raking struts above each tower. Rings and holes at its underside; its top lies a step to the north-west. */
function ice(g: Geo, lo: boolean): void {
  const roofs = [
    { y: 233, foot: 227, c: [-206, 519], ring: swell([-219.8, 507.2, 1.7, 6], [-210.4, 536.3, 2, 6], [-191, 534.2, 2, 6], [-193.4, 506.2, 2, 6]), holes: [[-213.4, 511.4, 3.35], [-205.1, 510.5, 3.35], [-197.4, 512.7, 3.35], [-196, 520.6, 3.35], [-196.2, 530.2, 3.35], [-206.6, 531.1, 3.35], [-208.8, 521, 5.5]], struts: STRUTS_N },
    { y: 200.9, foot: 195.6, c: [-250, 549], ring: swell([-263.3, 540.8, 2.5, 7], [-257.5, 569.1, 2, 6], [-235.5, 551.2, 1, 5], [-243.6, 528.7, 2.3, 6]), holes: [[-255.8, 557.6, 3.35], [-247.6, 556.8, 3.35], [-241.8, 548.9, 3.35], [-252.5, 548.4, 5.25], [-246.4, 538.9, 4.25], [-255, 540.3, 2.5]], struts: STRUTS_S },
  ];
  for (const { y, foot, c, ring, holes, struts } of roofs) {
    const N = lo ? 9 : 22, low = ring.flat(), high = ring.flatMap(([x, z]) => [x - 2, z - 1.7]), H = holes.map(([x, z, r]) => Array.from({ length: N }, (_, k) => { const a = (-k / N) * Math.PI * 2; return [x! + Math.cos(a) * r!, z! + Math.sin(a) * r!]; }).flat()), up = H.map((h) => h.map((v, i) => v - (i % 2 ? 1.7 : 2)));
    g.use(T.soffit).cap(low, y, false, H); g.use(L.panelWhite).cap(high, y + 1.5, true, up);
    const wall = (a: number[], b: number[], inside: boolean) => { const n = a.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, A: V3 = [a[i * 2]!, y, a[i * 2 + 1]!], B: V3 = [a[j * 2]!, y, a[j * 2 + 1]!], C: V3 = [b[j * 2]!, y + 1.5, b[j * 2 + 1]!], D: V3 = [b[i * 2]!, y + 1.5, b[i * 2 + 1]!]; if (inside) g.quad(B, A, D, C); else g.quad(A, B, C, D); } };
    wall(low, high, false); g.use(T.soffit); H.forEach((h, i) => wall(h, up[i]!, true)); g.use(WHITE);
    for (const s of struts.split(',')) { const [ax, az, bx, bz] = s.split(' ').map((v) => +v / 10) as [number, number, number, number]; rod(g, [c[0]! + ax, foot, c[1]! + az], [c[0]! + bx, y + 0.1, c[1]! + bz], 0.17, lo); }
    beacon(g, c[0]! - 4, y + 1.5, c[1]! - 4, 0.3);
  }
}
/** The four sides of TD Terrace at a height: x of the west and east wall, z of the north and south wall. Where the top curves, the side ends on the curve. */
function sail(y: number): { w: number; e: number; n: number; s: number } {
  const t = (y - 14) / 78, on = (from: number, to: number, step: 1 | -1): number => { for (let i = from; i !== to; i += step) { const [x0, y0] = TERRACE[i]!, [x1, y1] = TERRACE[i + step]!; if (y >= Math.min(y0, y1) && y <= Math.max(y0, y1) && y0 !== y1) return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0); } return TERRACE[to]![0]; }, last = TERRACE.length - 1, [wx, wy] = TERRACE[0]!, [ex, ey] = TERRACE[last]!, peak = TERRACE.findIndex((p) => p[1] === 240);
  return { w: y < 92 ? -364.9 - 3 * t : y < wy ? -367.9 + ((wx + 367.9) * (y - 92)) / (wy - 92) : on(0, peak, 1), e: y < 92 ? -303.2 + 2.8 * t : y < ey ? -300.4 + ((ex + 300.4) * (y - 92)) / (ey - 92) : on(last, peak + 1, -1), n: y < 92 ? 88.8 - 0.8 * t : terraceSide(y, false), s: y < 92 ? 132 + 0.7 * t : terraceSide(y, true) };
}
/** TD Terrace: white edges along its corners and over the curve of the top, a line of light at every storey, green in the highest quarter, two terraces cut into its west and its east side, and a lattice over the glass of the roof. */
function terrace(g: Geo, lo: boolean): void {
  const S: V3 = [0, 0, 1], N: V3 = [0, 0, -1], out = 0.34, FLOORS = [...Array.from({ length: 19 }, (_, k) => 17.9 + k * 3.9), ...Array.from({ length: 37 }, (_, k) => 92 + k * 4.0014)].filter((y) => y > 27 && y < 239);
  // edges: up the four corners and over the top
  const line: [number, number][] = [[-364.9, 14], [-367.9, 92], ...TERRACE.map(([x, y]): [number, number] => [x, y]), [-300.4, 92], [-303.2, 14]];
  for (const south of [true, false]) for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1]!, [bx, by] = line[i]!, z = (y: number) => (south ? sail(y).s : sail(y).n), l = Math.hypot(bx - ax, by - ay), nx = (-(by - ay) / l), ny = (bx - ax) / l, c = south ? 1 : -1; // (nx, ny: outwards)
    const P = (x: number, y: number, k: number, d: number): V3 => [x + nx * k, y + ny * k, z(y) + c * d]; g.use(WHITE); bar(g, P(ax, ay, -0.3, 0), P(bx, by, -0.3, 0), south ? S : N, 0.7, 0.2, lo);
    g.use(T.edge); bar(g, P(ax, ay, 0.05, 0.12), P(bx, by, 0.05, 0.12), south ? S : N, lo ? 0.34 : 0.16, 0.12, lo); bar(g, P(ax, ay, 0.02, -0.1), P(bx, by, 0.02, -0.1), [nx, ny, 0], lo ? 0.34 : 0.16, 0.12, lo);
  }
  // a line of light under every storey's white band; over the curve they run across it
  const h = lo ? 0.3 : 0.13; for (const y of FLOORS) { const q = sail(y); const sides: [V3, V3, V3][] = [[[q.w, y, q.s], [q.e, y, q.s], S], [[q.e, y, q.n], [q.w, y, q.n], N], [[q.w, y, q.n], [q.w, y, q.s], [-1, 0, 0]], [[q.e, y, q.s], [q.e, y, q.n], [1, 0, 0]]]; for (const [a, b, n] of sides) { const P = (p: V3, v: number): V3 => [p[0] + n[0] * 0.02, y + v, p[2] + n[2] * 0.02]; g.use(T.band); bar(g, P(a, 0.5), P(b, 0.5), n, 1.05, out, lo); g.use(y > 186 ? (lo ? T.green2 : T.green) : lo ? T.storey2 : T.storey); bar(g, P(a, -0.06), P(b, -0.06), n, h, out + 0.02, true); } }
  // terraces cut into the narrow sides, two storeys high: dark behind a frame, with a floor, a rail and a loop of light
  for (const y of [100, 184]) for (const west of [true, false]) {
    const q = sail(y + 4), x = (v: number, d: number): number => (west ? sail(v).w - d : sail(v).e + d), n: V3 = [west ? -1 : 1, 0, 0], z0 = q.n + 3.6, z1 = q.s - 3.6, [a, b] = west ? [z0, z1] : [z1, z0], P = (z: number, v: number, d: number): V3 => [x(v, d), v, z], s = Math.sign(b - a);
    g.use(T.recess); g.quad(P(a, y, 0.3), P(b, y, 0.3), P(b, y + 8, 0.3), P(a, y + 8, 0.3)); g.use(WHITE); for (const v of [y, y + 8]) bar(g, P(a - s * 0.3, v, 0.28), P(b + s * 0.3, v, 0.28), n, 0.55, 0.3, lo); for (const z of [a, b]) bar(g, P(z, y, 0.28), P(z, y + 8, 0.28), n, 0.55, 0.3, lo);
    g.use(T.edge); for (const v of [y + 0.42, y + 7.58]) bar(g, P(a + s * 0.42, v, 0.32), P(b - s * 0.42, v, 0.32), n, lo ? 0.3 : 0.16, 0.12, true); for (const z of [a + s * 0.42, b - s * 0.42]) bar(g, P(z, y + 0.42, 0.32), P(z, y + 7.58, 0.32), n, lo ? 0.3 : 0.16, 0.12, true); if (lo) continue;
    g.use(L.alu); bar(g, P(a, y + 1.5, 0.31), P(b, y + 1.5, 0.31), n, 0.09, 0.08, true); bar(g, P(a, y + 4.1, 0.31), P(b, y + 4.1, 0.31), n, 0.35, 0.05, true); for (let k = 1; k < 9; k++) bar(g, P(a + ((b - a) * k) / 9, y + 0.2, 0.31), P(a + ((b - a) * k) / 9, y + 7.8, 0.31), n, 0.14, 0.05, true);
  }
  // the roof: a skin of glass over the curve, white bars across it and along it
  const top = TERRACE.slice(0, lo ? -1 : TERRACE.length), up = (i: number): V3 => { const a = top[Math.max(0, i - 1)]!, b = top[Math.min(top.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l, 0]; };
  for (let i = 1; i < top.length; i++) {
    const [ax, ay] = top[i - 1]!, [bx, by] = top[i]!, l = Math.hypot(bx - ax, by - ay), n: V3 = [-(by - ay) / l, (bx - ax) / l, 0], A = up(i - 1), B = up(i), za = [sail(ay).n, sail(ay).s] as const, zb = [sail(by).n, sail(by).s] as const, P = (t: number, u: number, d: number): V3 => { const zn = za[0] + (zb[0] - za[0]) * t, zs = za[1] + (zb[1] - za[1]) * t; return [ax + (bx - ax) * t + (A[0] + (B[0] - A[0]) * t) * d, ay + (by - ay) * t + (A[1] + (B[1] - A[1]) * t) * d, zn + (zs - zn) * u]; };
    g.use(T.vault); g.quad(P(0, 0, 0.12), P(0, 1, 0.12), P(1, 1, 0.12), P(1, 0, 0.12)); g.use(WHITE); const many = lo ? 7 : 14, rows = Math.max(1, Math.round(l / (lo ? 6 : 3)));
    for (let k = 0; k <= rows; k++) { if (k === rows && i < top.length - 1) break; bar(g, P(k / rows, 0, 0.12), P(k / rows, 1, 0.12), n, lo ? 0.4 : 0.26, 0.1, lo); }
    for (let k = 0; k < many; k++) for (let r = 0; r < rows; r++) { const f = (k + r) % 2, u0 = (k + f) / many, u1 = (k + 1 - f) / many; bar(g, P(r / rows, u0, 0.12), P((r + 1) / rows, u1, 0.12), n, lo ? 0.3 : 0.17, 0.08, true); }
  }
}
/** Ten York: an open crown of glass between white trusses, its top line falling to the east, with upright lines of light. */
function tenYork(g: Geo, lo: boolean): void {
  const top = (x: number) => 224 - ((x + 236) / 49) * 6, line = [...TEN_YORK, TEN_YORK[0]!].map(([x, z]) => [x, z, top(x)] as const); screen(g, line, 216.4, lo, 3.1, 3.4); g.use(WHITE);
  for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1]!, [bx, bz] = line[i]!, l = Math.hypot(bx - ax, bz - az), n = Math.round(l / 6.2), f = facing(ax, az, bx, bz); if (l < 7) continue;
    for (let k = 0; k < n; k++) { const P = (t: number, h: number): V3 => { const x = ax + (bx - ax) * t; return [x, 216.6 + (top(x) - 217.2) * h, az + (bz - az) * t]; }; bar(g.use(WHITE), P(k / n, 0), P((k + 1) / n, 1), f, 0.2, 0.16, lo); bar(g, P((k + 1) / n, 0), P(k / n, 1), f, 0.2, 0.14, lo); bar(g.use(T.edge), P((k + 0.5) / n, 0), P((k + 0.5) / n, 1), f, 0.26, 0.2, lo); } }
  // the two posts of the bow run up through all storeys
  g.use(WHITE); for (const [x, z] of [[-235.2, 622.5], [-234.8, 627.8]] as const) beam(g, [x, 21, z], [x, 225, z], 0.9, 0.9, [1, 0, 0], !lo); beacon(g, -235.2, 225, 622.5);
}
/** Aura: two curved blades of glass go on above the roof, the higher one over the south-east. */
function aura(g: Geo, lo: boolean): void {
  const west = [264, 262, 259.3, 257.4, 255.2, 253.2, 251.9], east = [269.3, 267, 264.6, 262.9, 261.1, 260.4, 259.4];
  screen(g, [[252.5, -1384.2, west[0]!], ...AURA_W.slice(0, 6).map(([x, z], i) => [x, z, west[i + 1]!] as const)], 251.6, lo, 2.6, 3.1); screen(g, [[247.6, -1338.9, 268], [259.3, -1338.9, 271.9], ...AURA_E.map(([x, z], i) => [x, z, east[i]!] as const)], 251.6, lo, 2.6, 3.1);
  g.use(WHITE); for (let k = 0; k <= 5; k++) { const x = 249 + k * 2; beam(g, [x, 268.1 + (k * 2 + 1.4) * 0.33 - 1, -1339.1], [x, 259.8, -1343.6], 0.2, 0.2, [0, 1, 0], false); } beacon(g, 259.2, 271.9, -1339);
}
/** St. Regis: a slender shaft on the corner of Bay and Adelaide with a line of light on it, and a needle. */
function regis(g: Geo, lo: boolean): void {
  g.use(WHITE); rod(g, [120.3, 256.4, -293.1], [120.3, 276.9, -293.1], 0.55, lo, 0.12); if (!lo) g.box(120.3, 257, -293.1, 2, 1.2, 2.8); beacon(g, 120.3, 276.8, -293.1, 0.24);
  g.use(T.line); bar(g, [119, 40, -293.1], [119, 256, -293.1], [-1, 0, 0], 0.45, 0.12, lo); bar(g, [120.3, 40, -294.9], [120.3, 256, -294.9], [0, 0, -1], 0.45, 0.12, lo);
}
/** CIBC Square: white posts on every outer corner, up to the tips of the glass. */
function cibc(g: Geo, lo: boolean): void {
  g.use(WHITE); const posts = (plan: Plan, pick: readonly number[], y0: number, y1: number) => { for (const i of pick) { const [x, z] = plan[i]!; rod(g, [x, y0, z], [x, y1, z], 0.24, lo); } };
  posts(CIBC_LOW, [0, 2, 3, 6, 7, 8, 9, 12, 13, 15], 23.9, 210.5); posts(CIBC_LOW, [7, 8], 210.5, 223.6); posts(CIBC_LOW, [2, 13], 210.5, 220.5); posts(CIBC_TOP, [0, 2, 3, 5, 6, 8, 9, 11], 220.5, 241.3);
  posts(CIBC2_LOW, [0, 2, 4, 6, 8, 11, 13, 15, 17, 19, 21], 14.05, 220.5); posts(CIBC2_TOP, [0, 2, 4, 6, 8, 10, 12, 14], 220.5, 243.1); beacon(g, 166, 239.6, 367); beacon(g, 164, 241, 229);
}
/** SkyTower: a pair of white ribs climbs each of its four corners and closes towards the top; rungs between them near the top and at the plant floors. */
function sky(g: Geo, lo: boolean): void {
  g.use(WHITE); const ys = [26.4, 100, 190, 262, 306, 351.4], ring = (y: number) => flanked(SKY(Math.min(y, 349.5)), SKY_CORNERS, skyRib(y)), at = (r: [number, number][], y: number, i: number): V3 => [r[i]![0], y, r[i]![1]]; // three corners for each of four, so the ribs are 1, 3, 6, 8, 11, 13, 16, 18
  const out = (r: [number, number][], i: number): V3 => { const a = r[(i + 19) % 20]!, b = r[(i + 1) % 20]!; return facing(a[0], a[1], b[0], b[1]); };
  for (let k = 1; k < ys.length; k++) { const a = ring(ys[k - 1]!), b = ring(ys[k]!); for (const i of [1, 3, 6, 8, 11, 13, 16, 18]) bar(g, at(a, ys[k - 1]!, i), at(b, ys[k]!, i), out(a, i), 0.7, 0.55, lo); }
  const rung = (y: number) => { const r = ring(y); for (const i of [2, 7, 12, 17]) for (const [p, q] of [[i - 1, i], [i, i + 1]] as const) bar(g, at(r, y, p), at(r, y, q), facing(r[p]![0], r[p]![1], r[q]![0], r[q]![1]), 0.5, 0.4, lo); };
  for (let y = 311; y < 350; y += 3.5) rung(y); for (const y of [98, 101.4, 188, 191.4, 260, 263.4]) rung(y);
  const r = ring(349.5); for (const y of [303, 306.6, 349.3]) for (let i = 0; i < 20; i++) { const p = ring(y), j = (i + 1) % 20; bar(g, at(p, y, i), at(p, y, j), facing(p[i]![0], p[i]![1], p[j]![0], p[j]![1]), 0.5, 0.36, lo); } beacon(g, r[2]![0], 351.4, r[2]![1]); beacon(g, r[12]![0], 351.4, r[12]![1]);
}
/** First Canadian Place: two lattice masts, 355 and 340 m up. */
function firstCanadian(g: Geo, lo: boolean): void { lattice(g, -9, -206, 303.4, 337, 3, 1.3, 355, lo); lattice(g, 12, -196, 303.4, 324, 2.6, 1.2, 340, lo); }
/** Commerce Court West: a slim mast with two small cross arms on a splayed tripod. */
function commerceCourt(g: Geo, lo: boolean): void {
  const x = 152.5, z = -90; g.use(WHITE); rod(g, [x, 238.2, z], [x, 285, z], 0.42, lo, 0.16); for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + 0.5; rod(g, [x + Math.cos(a) * 3.6, 238.2, z + Math.sin(a) * 3.6], [x, 249, z], 0.16, lo); }
  for (const y of [262, 271.5]) beam(g, [x - 1.6, y, z], [x + 1.6, y, z], 0.18, 0.18, [0, 1, 0], !lo); beacon(g, x, 285, z);
}
/** TD Canada Trust Tower: an octagonal collar and the mast that carries the lit boards (tower-names.ts). */
function canadaTrust(g: Geo, lo: boolean): void {
  const x = 159.2, z = 105.7, k = 1.7, w = 4.1; g.use(L.panelGrey).extrude([x - w, z - k, x - w, z + k, x - k, z + w, x + k, z + w, x + w, z + k, x + w, z - k, x + k, z - w, x - k, z - w], 224.8, 229.5); g.use(WHITE).cylinder([x, 229.5, z], [x, 249.6, z], 2.35, 1.9, lo ? 8 : 18, false);
  if (!lo) for (const y of [234.5, 239.5, 244.5]) g.use(L.panelGrey).cylinder([x, y, z], [x, y + 0.35, z], 2.42, 2.42, 18, false); g.use(WHITE); rod(g, [x, 254.4, z], [x, 260.9, z], 0.22, lo, 0.1); beacon(g, x, 260.7, z, 0.22);
}
/** TELUS Harbour: braced screens of glass at the north and south edge of its roof. */
function telus(g: Geo, lo: boolean): void {
  screen(g, [[-74.3, 360.6, 133], [-138.8, 360.6, 133]], 121, lo, 3.2, 4); screen(g, [[-139.5, 400, 133], [-74.3, 400, 133]], 121, lo, 3.2, 4);
  g.use(WHITE); for (let x = -136; x < -74; x += lo ? 12.4 : 6.2) for (const [z, s] of [[360.6, 1], [400, -1]] as const) { beam(g, [x, 130.5, z + s * 0.25], [x, 120.2, z + s * 5.4], 0.22, 0.22, [0, 1, 0], false); if (!lo) beam(g, [x, 125.6, z + s * 0.25], [x, 125.6, z + s * 2.7], 0.16, 0.16, [0, 1, 0], false); }
}
/** Pier 27: white bracing in diamonds along the storeys that lie across the houses, parallel bars at their ends. */
function pier(g: Geo, lo: boolean): void {
  g.use(WHITE); for (const [plan, y0, y1] of [[PIER_W, 42.03, 48.33], [PIER_E, 41.93, 49.93]] as const) plan.forEach((a, i) => { const b = plan[(i + 1) % plan.length]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); crosses(g, a, b, y0, y1, Math.max(1, Math.round(l / 8)), 0.32, 0.2, lo, 0.6); });
}
/** Theatre Park: bars that zigzag up its long sides through all storeys. */
function theatrePark(g: Geo, lo: boolean): void {
  g.use(WHITE); for (const [x, za, zb] of [[-481.9, -224.9, -192.3], [-463.7, -192.3, -224.9]] as const) for (let k = 0; k < 4; k++) crosses(g, [x, za], [x, zb], 22 + k * 31.2, 22 + (k + 1) * 31.2, 1, 0.75, 0.42, lo, 0);
}

/** All of them, in the order they are placed. */
export function buildTowerTops(): TowerTop[] {
  if (WHOLE && !DOWNTOWN) return []; // the other part of the map has the towers themselves
  const cn = DOWNTOWN ? null : cnTowerFar(), afar = (t: TowerTop): TowerTop => { const [x, z] = toWorld(...unframed(SHEETS.downtown, t.x, t.z)); return { ...t, x, z, solid: [] }; }, tower = cn ? [afar({ id: 'cn tower', x: cn.x, z: cn.z, geo: cn.geo, far: cn.geo, roof: false, solid: [], away: CN_GROUND })] : [];
  if (!DOWNTOWN && SHEET.id !== 'valley') return tower;
  const top = (id: string, x: number, z: number, make: (g: Geo, lo: boolean, solid: number[][]) => void, roof = false): TowerTop => { const solid: number[][] = [], [geo, far = geo] = (DOWNTOWN ? [false, true] : [true]).map((lo) => { const g = new Geo(); make(g, lo, lo ? [] : solid); return g.transformed(m4.trs([-x, 0, -z], 0)); }) as [Geo, Geo?]; return { id, x, z, geo, far, roof, solid }; };
  const all = [
    top('ice', -228, 534, ice, true), top('td terrace', -334, 110, terrace), top('ten york', -212, 622, tenYork), top('aura', 255, -1362, aura), top('st regis', 120.3, -293.1, regis), top('cibc square', 172, 310, cibc), top('skytower', 352, 515, sky), top('first canadian', 0, -202, firstCanadian),
    top('commerce court', 152.5, -90, commerceCourt), top('canada trust', 159.2, 105.7, canadaTrust), top('telus', -107, 380, telus), top('pier 27', 490, 780, pier), top('theatre park', -472.8, -208.6, theatrePark),
  ]; if (DOWNTOWN) return all;
  return [...all.filter((t) => t.id in AWAY).map((t) => afar({ ...t, away: AWAY[t.id]! })), ...tower];
}
