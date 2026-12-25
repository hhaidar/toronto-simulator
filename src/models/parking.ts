/** What stands in a car park and at the mouth of a garage. Origin on the ground, the front towards −Z. Plain signs of our own: no operator's artwork. */
import { Geo, rng, type V3 } from '../core/geo.ts';
import { M, Emit, defineMaterial } from '../core/materials.ts';
import { letters, Plane } from './landmarks/letters.ts';

const green = defineMaterial('pk.green', { color: [0.02, 0.19, 0.09], rough: 0.45 }), white = defineMaterial('pk.white', { color: [0.8, 0.8, 0.78], rough: 0.5 });
const yellow = defineMaterial('pk.yellow', { color: [0.75, 0.48, 0.03], rough: 0.5 }), black = defineMaterial('pk.black', { color: [0.018, 0.018, 0.02], rough: 0.6 });
const dark = defineMaterial('pk.mouth', { color: [0.006, 0.006, 0.007], rough: 1, noSnow: true }), glass = defineMaterial('pk.glass', { color: [0.06, 0.07, 0.08], rough: 0.05, glass: true, noSnow: true, emissive: [1, 0.8, 0.55], emit: 0.9, channel: Emit.Interior });
const stopRed = defineMaterial('pk.red', { color: [0.3, 0.02, 0.02], rough: 0.4, emissive: [1, 0.05, 0.02], emit: 5, noSnow: true }), goGreen = defineMaterial('pk.go', { color: [0.02, 0.3, 0.1], rough: 0.4, emissive: [0.05, 1, 0.35], emit: 4, noSnow: true });
const snow = defineMaterial('pk.snow', { color: [0.68, 0.71, 0.74], rough: 0.85, noSnow: true }), grit = defineMaterial('pk.grit', { color: [0.3, 0.29, 0.28], rough: 0.9 });

/** A line of type on a face that looks towards −Z at depth z. */
const say = (g: Geo, t: string, x: number, y: number, h: number, z: number, m: number): void => void letters(g, new Plane([x, 0, z], [-1, 0, 0], [0, 1, 0]), 'black', t, 0, y, h, { center: true, d: 0.004, face: m, tol: 0.012 });
/** The round blue-green P of public parking. */
const pee = (g: Geo, x: number, y: number, z: number, r: number): void => { g.use(white).disc([x, y, z - 0.002], [0, 0, -1], r, 16); g.use(green).disc([x, y, z - 0.004], [0, 0, -1], r * 0.86, 16); say(g, 'P', x, y - r * 0.5, r, z - 0.004, white); };
/** Yellow bar with black stripes, from −w/2 to w/2. */
const bar = (g: Geo, w: number, y: number, z: number): void => { const n = Math.round(w / 0.4); for (let i = 0; i < n; i++) g.use(i & 1 ? black : yellow).box(-w / 2 + ((i + 0.5) * w) / n, y, z, w / n, 0.2, 0.09); };

function stop(): Geo { const g = new Geo().use(M.concrete).box(0, 0.06, 0, 1.8, 0.12, 0.2); g.use(yellow).box(-0.72, 0.122, 0, 0.3, 0.006, 0.19).box(0.72, 0.122, 0, 0.3, 0.006, 0.19); return g; }
function paymachine(): Geo {
  const g = new Geo().use(M.concrete).box(0, 0.06, 0, 0.7, 0.12, 0.55); g.use(M.steelDark).box(0, 0.8, 0, 0.42, 1.36, 0.3); g.use(black).box(0, 1.22, -0.153, 0.26, 0.2, 0.01); g.use(M.galvanised).box(0, 0.92, -0.156, 0.3, 0.2, 0.012);
  g.use(green).box(0, 1.72, 0, 0.5, 0.46, 0.08); pee(g, 0, 1.76, -0.041, 0.15); say(g, 'PAY HERE', 0, 1.53, 0.055, -0.041, white); return g;
}
function lotsign(): Geo {
  const g = new Geo().use(M.galvanised).cylinder([-0.78, 0, 0], [-0.78, 2.9, 0], 0.04, 0.04, 8).cylinder([0.78, 0, 0], [0.78, 2.9, 0], 0.04, 0.04, 8);
  g.use(green).box(0, 2.3, 0, 1.72, 1.25, 0.05); for (const s of [1, -1]) { const h = new Geo(); pee(h, 0, 2.7, -0.027, 0.19); say(h, 'PUBLIC PARKING', 0, 2.33, 0.1, -0.027, white); say(h, '$4.00 / HALF HOUR', 0, 2.13, 0.075, -0.027, white); say(h, 'DAY MAXIMUM $20', 0, 1.98, 0.075, -0.027, white); say(h, 'OPEN 24 HOURS', 0, 1.8, 0.065, -0.027, white); g.append(h, s > 0 ? undefined : [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1] as any); }
  return g;
}
function hut(): Geo {
  const g = new Geo().use(M.concrete).box(0, 0.08, 0, 1.9, 0.16, 1.6); g.use(white).box(0, 0.62, 0, 1.7, 0.92, 1.4); g.use(glass).box(0, 1.55, 0, 1.62, 0.94, 1.32);
  g.use(white); for (const [x, z] of [[-0.82, -0.67], [0.82, -0.67], [-0.82, 0.67], [0.82, 0.67], [0, -0.67], [0, 0.67]] as const) g.box(x, 1.55, z, 0.07, 0.96, 0.07); g.use(M.steelDark).box(0, 2.13, 0, 2.1, 0.22, 1.85);
  g.use(green).box(0, 2.37, -0.9, 1.2, 0.3, 0.05); say(g, 'PARKING', 0, 2.3, 0.14, -0.927, white); return g;
}
function snowpile(): Geo { const g = new Geo(), r = rng(5); for (let i = 0; i < 5; i++) { const x = (r() - 0.5) * 2, z = (r() - 0.5) * 1.2, s = 0.5 + r() * 0.6; g.use(i % 3 ? snow : grit).ellipsoid([x, 0.02, z], [s, s * 0.75, s * 0.85], 9, 5); } return g; }
/** Asphalt laid over the kerb: from the gutter (−Z) up onto the lot. */
function dropkerb(): Geo {
  const g = new Geo().use(M.asphalt), w = 3.1, f = 4; const a: V3 = [-w, 0.004, -0.6], b: V3 = [w, 0.004, -0.6], c: V3 = [w - 0.1, 0.158, 0], d: V3 = [-w + 0.1, 0.158, 0];
  g.quad(a, d, c, b); g.quad(d, [-w + 0.1, 0.156, 0.25], [w - 0.1, 0.156, 0.25], c); g.tri(g.v([-f, 0.004, -0.02], [0, 1, 0]), g.v(d, [0, 1, 0]), g.v(a, [0, 1, 0])); g.tri(g.v([f, 0.004, -0.02], [0, 1, 0]), g.v(b, [0, 1, 0]), g.v(c, [0, 1, 0])); return g;
}
/** The mouth of a ramp in a wall, which is at z = 0. */
function portal(pay: boolean): Geo {
  const g = new Geo(); g.use(dark).quad([3, 0.16, -0.04], [-3, 0.16, -0.04], [-3, 2.75, -0.04], [3, 2.75, -0.04]);
  g.use(M.concreteDark).box(-3.2, 1.5, -0.16, 0.4, 3, 0.34).box(3.2, 1.5, -0.16, 0.4, 3, 0.34).box(0, 3.15, -0.16, 6.8, 0.8, 0.34);
  g.use(M.galvanised); for (let y = 2.35; y < 2.74; y += 0.13) g.box(0, y, -0.09, 5.96, 0.11, 0.05); // the door, rolled up most of the way
  bar(g, 5.6, 2.12, -0.55); g.use(M.galvanised).box(-2.5, 2.5, -0.55, 0.03, 0.6, 0.03).box(2.5, 2.5, -0.55, 0.03, 0.6, 0.03).box(-2.5, 2.8, -0.35, 0.05, 0.05, 0.45).box(2.5, 2.8, -0.35, 0.05, 0.05, 0.45);
  say(g, 'CLEARANCE 2.0 m', 0, 2.83, 0.13, -0.332, white); say(g, 'PARKING', pay ? 0.45 : 0, 3.05, 0.3, -0.332, white); if (pay) pee(g, -0.95, 3.2, -0.332, 0.24);
  g.use(black).box(-3.2, 1.9, -0.37, 0.22, 0.5, 0.1); g.use(stopRed).disc([-3.2, 2.02, -0.422], [0, 0, -1], 0.07, 10); g.use(goGreen).disc([-3.2, 1.8, -0.422], [0, 0, -1], 0.07, 10);
  g.use(M.chrome).ellipsoid([3.2, 2.25, -0.42], [0.24, 0.24, 0.09], 12, 6);
  g.use(yellow).cylinder([-2.95, 0.15, -0.42], [-2.95, 1.1, -0.42], 0.07, 0.07, 8).cylinder([2.95, 0.15, -0.42], [2.95, 1.1, -0.42], 0.07, 0.07, 8);
  g.use(M.concrete).box(0, 0.165, -0.18, 6, 0.02, 0.3); return g;
}
/** Ticket machine, arm and clearance bar at the gate of a garage; the wall line is z = 0. */
function gate(): Geo {
  const g = new Geo(); bar(g, 6, 2.35, -0.25); say(g, 'PARKING', 0.4, 2.68, 0.3, -0.3, white); g.use(green).box(0, 2.82, -0.24, 3.4, 0.58, 0.08); pee(g, -1.25, 2.82, -0.285, 0.23); say(g, 'CLEARANCE 2.0 m', 0, 2.5, 0.11, -0.3, black);
  g.use(M.steelDark).box(-2.7, 0.75, -0.5, 0.34, 1.2, 0.3).box(2.75, 0.6, -0.35, 0.3, 0.9, 0.3); g.use(black).box(-2.7, 1.1, -0.655, 0.2, 0.18, 0.01);
  for (let i = 0; i < 9; i++) g.use(i & 1 ? white : stopRed).box(2.45 - i * 0.55, 1.0, -0.35, 0.55, 0.09, 0.05); return g;
}

export const PARKING_MODELS: Record<string, { build: () => Geo; maxDist: number; solid: number; shadow: number }> = {
  stop: { build: stop, maxDist: 90, solid: 0, shadow: 0 }, paymachine: { build: paymachine, maxDist: 170, solid: 0.35, shadow: 60 }, lotsign: { build: lotsign, maxDist: 200, solid: 0, shadow: 70 },
  hut: { build: hut, maxDist: 350, solid: 1.0, shadow: 90 }, snowpile: { build: snowpile, maxDist: 260, solid: 1.0, shadow: 70 }, dropkerb: { build: dropkerb, maxDist: 220, solid: 0, shadow: 0 },
  portal: { build: () => portal(false), maxDist: 420, solid: 0, shadow: 60 }, portal_p: { build: () => portal(true), maxDist: 420, solid: 0, shadow: 60 }, gate: { build: gate, maxDist: 300, solid: 0, shadow: 60 },
};
