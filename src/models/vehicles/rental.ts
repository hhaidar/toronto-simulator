/**
 * The rental bike of the city: a step-through frame of one fat black tube, mudguards with coloured sides, a carrier with a high front. The same bike
 * stands in the docks of the stations and rolls on the street; saddle, grips and pedals are where those of `bicycle` are, so its riding clips fit.
 */
import { Geo, m4, v3, type V2, type V3 } from '../../core/geo.ts';
import { arm, BB, DROP, FRONT, pedals, plate, R, REAR, tips } from './cyclist.ts';
import { pair } from './kit/body.ts';
import { VM } from './kit/mats.ts';
import { mix } from './kit/math.ts';
import { limb, pod, revolve, type Ring } from './kit/parts.ts';

/** Radius of the mudguards. */
const G = 0.368, RAD = Math.PI / 180;
type S = [number, number, number, number, number];

function wheel(lod: number): Geo {
  const g = new Geo(), n = [32, 14, 8][lod]!;
  if (lod === 2) { g.use(VM.rubber); for (const x of [0.014, -0.014]) revolve(g, x > 0 ? [[x, R], [x, 0.29]] : [[x, 0.29], [x, R]], n, false); return g; }
  g.use(VM.rubber); revolve(g, lod ? [[-0.021, 0.298], [0, R], [0.021, 0.298]] : [[-0.02, 0.297], [-0.021, 0.323], [0, R], [0.021, 0.323], [0.02, 0.297]], n); // fat tyres
  g.use(VM.alloy); revolve(g, [[0.017, 0.3], [0, 0.277], [-0.017, 0.3]], n, false);
  g.use(VM.trim);
  const m = lod ? 5 : 16, w = lod ? 0.0022 : 0.0013;
  for (let i = 0; i < m; i++) {
    const a = (i / m) * Math.PI * 2, b = a + (i % 4 < 2 ? 0.45 : -0.45), x = i % 2 ? 0.03 : -0.03, p: V3 = [x, Math.sin(b) * 0.035, Math.cos(b) * 0.035], q: V3 = [0, Math.sin(a) * 0.283, Math.cos(a) * 0.283], d = v3.norm(v3.sub(q, p)), s = v3.scale(v3.norm(v3.cross(d, [1, 0, 0])), w);
    g.quad2(v3.sub(p, s), v3.add(p, s), v3.add(q, s), v3.sub(q, s));
  }
  if (!lod) g.use(VM.red2).box(0, -0.2, 0.09, 0.012, 0.026, 0.07);
  return g;
}

/** Points of a mudguard's side: on its rim at angles a0 to a1 (degrees from behind over the top), and as many on the inner edge, z and y from the hub. */
function sides(r: number, a0: number, a1: number, inner: V2[], n: number): [V2, V2][] {
  const run = [0]; for (let i = 1; i < inner.length; i++) run.push(run[i - 1]! + Math.hypot(inner[i]![0] - inner[i - 1]![0], inner[i]![1] - inner[i - 1]![1]));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = mix(a0, a1, i / n) * RAD, d = (run.at(-1)! * i) / n; let k = 1; while (k < run.length - 1 && run[k]! < d) k++; const t = Math.min(1, (d - run[k - 1]!) / (run[k]! - run[k - 1]!)), p = inner[k - 1]!, q = inner[k]!;
    return [[Math.cos(a) * r, Math.sin(a) * r], [mix(p[0], q[0], t), mix(p[1], q[1], t)]];
  });
}
/** Mudguard: a rounded band over the wheel, and black sides with a coloured field. */
function guard(g: Geo, hub: V3, lod: number, band: V2, rim: V2, inner: V2[], n: number, panel: number): void {
  const prof: V2[] = lod === 2 ? [[-0.036, 0], [0.036, 0]] : lod ? [[-0.038, -0.02], [-0.022, 0.004], [0.022, 0.004], [0.038, -0.02]] : [[-0.039, -0.026], [-0.035, -0.006], [-0.018, 0.006], [0.018, 0.006], [0.035, -0.006], [0.039, -0.026]];
  g.use(VM.trim).loft(Array.from({ length: n + 1 }, (_, i) => { const a = mix(band[0], band[1], i / n) * RAD; return prof.map(([x, d]): V3 => [x, hub[1] + Math.sin(a) * (G + d), hub[2] + Math.cos(a) * (G + d)]); }));
  const mid: V2 = inner.reduce(([x, y], q) => [x + q[0] / inner.length, y + q[1] / inner.length], [0, 0]), m = lod === 2 ? 3 : lod ? 5 : 10;
  const strip = (q: Geo, l: [V2, V2][], x: number): void => { const P = (p: V2): V3 => [x, hub[1] + p[1], hub[2] + p[0]]; for (let i = 0; i < m; i++) q.quad(P(l[i]![1]), P(l[i + 1]![1]), P(l[i + 1]![0]), P(l[i]![0])); };
  // the field keeps its distance from the edges
  const field = inner.map(([z, y]): V2 => [z - (z - mid[0]) * 0.09, y + 0.022]);
  pair(g, (q) => { if (!lod) { q.use(VM.trim); strip(q, sides(G - 0.02, rim[0], rim[1], inner, m), 0.0365); } q.use(panel); strip(q, sides(G - (lod ? 0.036 : 0.043), rim[0] + 4, rim[1] - 5, field, m), 0.041); });
}

export interface Rental { /** Fat orange frame with the battery in it and the motor at the pedals. */ electric?: boolean; /** With wheels and pedals that turn, and lamps; else a bike in its dock. */ rolls?: boolean }
export function rentalBike(g: Geo, lod: number, o: Rental = {}): void {
  const far = lod === 2, near = !lod, k = [6, 4, 3][lod]!, frame = o.electric ? VM.orange : VM.charcoal;
  for (const c of [FRONT, REAR]) { if (o.rolls) g.beginPart({ kind: 'wheel', pivot: c, radius: R }); g.append(wheel(lod), m4.translate(...c)); if (o.rolls) g.endPart(); }
  if (o.rolls) pedals(g, lod);
  else if (!far) for (const s of [1, -1]) { arm(g, s, near ? 5 : 3); plate(g, s); }

  // frame: the main tube comes down behind the front wheel and runs on to the pedals
  const spine: S[] = [[0, 0.84, -0.366, 0.027, 0.034], [0, 0.72, -0.292, 0.027, 0.038], [0, 0.6, -0.2, 0.027, 0.039], [0, 0.48, -0.118, 0.027, 0.04], [0, 0.385, -0.042, 0.028, 0.041], [0, 0.327, 0.048, 0.029, 0.041], [0, 0.306, 0.19, 0.029, 0.038]];
  const fat = o.electric ? 1.32 : 1; g.use(frame); limb(g, (near ? spine : far ? [spine[0]!, spine[3]!, spine[6]!] : spine.filter((_, i) => i !== 1 && i !== 3)).map(([x, y, z, w, d]): S => [x, y, z, w * fat, d * fat]), near ? 10 : k, [1, 0, 0], 2.7, [true, near ? false : true]);
  g.tube([[0, 0.3, 0.15], [0, 0.655, 0.216]], 0.0195, near ? 7 : k, false);
  if (o.electric) { g.use(VM.trim); if (near) pod(g, [[-0.047, 0.001], [-0.046, 0.07], [-0.03, 0.092], [0.03, 0.092], [0.046, 0.07], [0.047, 0.001]].map(([x, r]): Ring => ({ c: [x!, BB[1] + 0.012, BB[2] + 0.012], r: [r!, r! * 0.92], a: [0, 0, 1], b: [0, 1, 0] })), 12); else g.box(0, BB[1] + 0.01, BB[2] + 0.01, 0.085, 0.15, 0.16, far ? 'yYzZ' : ''); }
  if (!far) pair(g, (q) => {
    q.use(frame).tube([[0.03, 0.302, 0.14], [0.056, 0.316, 0.33], [0.06, R, 0.52]], 0.0125, near ? 5 : 3, false).tube([[0.018, 0.63, 0.214], [0.05, 0.575, 0.27], [0.06, R, 0.52]], 0.0105, near ? 5 : 3, false);
    q.use(VM.red).tube([[0.0535, 0.527, 0.3215], [0.0585, 0.38, 0.4785]], 0.0135, near ? 5 : 3, false); // reflecting strip
  });
  // mudguards: the rear one down to the axle, the front one with a long skirt behind the wheel
  guard(g, REAR, lod, [2, 150], [9, 157], [[0.338, 0.055], [0.13, 0.08], [0.075, 0.112], [-0.02, 0.122], [-0.09, 0.09], [-0.14, 0.035], [-0.315, 0.045]], far ? 3 : near ? 10 : 5, VM.paint);
  guard(g, FRONT, lod, [-14, 102], [-13, 88], [[0.33, -0.088], [0.25, -0.05], [0.17, 0.04], [0.1, 0.15], [0.045, 0.25], [0.012, 0.31]], far ? 2 : near ? 7 : 4, VM.paint);

  // fork, head and the thick swept bar
  g.use(VM.trim);
  if (far) g.tube([[0, 0.74, -0.385], FRONT], 0.02, 3, false);
  else { pair(g, (q) => q.use(VM.trim).tube([[0.046, 0.735, -0.388], [0.052, 0.56, -0.45], [0.055, R, -0.53]], (t) => mix(0.0165, 0.011, t), near ? 5 : 3, false)); g.use(VM.trim).box(0, 0.735, -0.4, 0.125, 0.045, 0.075, near ? '' : 'yZ'); if (near) g.box(0, 0.735, -0.452, 0.05, 0.03, 0.05, 'Z'); }
  const head: S[] = [[0, 0.7, -0.397, 0.03, 0.032], [0, 0.8, -0.362, 0.034, 0.043], [0, 0.9, -0.336, 0.037, 0.05], [0, 0.98, -0.326, 0.04, 0.046], [0, 1.025, -0.338, 0.046, 0.026]];
  limb(g, near ? head : [head[0]!, head[2]!, head[4]!], near ? 8 : k, [1, 0, 0], 2.4, [true, !near]);
  if (far) g.tube([[-0.3, 1.035, -0.3], [0, 1.03, -0.36], [0.3, 1.035, -0.3]], 0.018, 3, false);
  else pair(g, (q) => {
    q.use(VM.trim).tube([[0, 1.028, -0.345], [0.07, 1.038, -0.364], [0.15, 1.045, -0.362], [0.22, 1.041, -0.336], [0.3, 1.035, -0.3]], (t) => mix(0.021, 0.0115, Math.min(1, t * 1.5)), near ? 6 : 4, false);
    q.use(VM.rubber).tube([[0.19, 1.0425, -0.3485], [0.3, 1.035, -0.3]], 0.0175, near ? 7 : 4, true);
    if (near) q.use(VM.alloy).tube([[0.15, 1.032, -0.378], [0.18, 1.02, -0.402], [0.285, 1.014, -0.364]], 0.0055, 3, false);
  });
  // carrier: a tray whose front stands up, with raised edges
  const path: V2[] = far || !near ? [[-0.41, 0.9], [-0.625, 0.905], [-0.682, 1.135]] : [[-0.405, 0.905], [-0.56, 0.893], [-0.625, 0.914], [-0.66, 0.985], [-0.684, 1.135]], W = 0.145;
  const edge = path.map(([z, y], i): { l: V3; r: V3; up: V3 } => { const a = path[Math.max(0, i - 1)]!, b = path[Math.min(path.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), w = W * (i ? 1 : 0.62), h = 0.012 + 0.032 * Math.min(1, i * 0.7); return { l: [-w, y, z], r: [w, y, z], up: [0, (-(b[0] - a[0]) / l) * h, ((b[1] - a[1]) / l) * h] }; });
  g.use(VM.trim); for (let i = 0; i + 1 < edge.length; i++) { const p = edge[i]!, q = edge[i + 1]!; g.quad2(p.l, p.r, q.r, q.l); if (!far) { g.quad2(p.r, v3.add(p.r, p.up), v3.add(q.r, q.up), q.r); g.quad2(p.l, q.l, v3.add(q.l, q.up), v3.add(p.l, p.up)); } }
  if (near) { g.box(0, 0.878, -0.47, 0.07, 0.04, 0.16); g.tube([[-0.11, 1.07, -0.66], [-0.05, 0.945, -0.57], [0.05, 0.945, -0.57], [0.11, 1.07, -0.66]], 0.004, 3, false); }
  if (o.rolls) g.use(VM.head).disc([0, 0.872, -0.628], v3.norm([0, -0.1, -1]), 0.024, near ? 9 : lod ? 6 : 4); else if (near) g.use(VM.lens).disc([0, 0.872, -0.628], v3.norm([0, -0.1, -1]), 0.022, 9);
  if (near) g.use(VM.trim).cylinder([0, 0.876, -0.56], [0, 0.872, -0.627], 0.02, 0.028, 9, false);

  // saddle on a bright post with a clamp
  if (!far) g.use(VM.alloy).tube([[0, 0.63, 0.211], [0, 0.93 - DROP, 0.281 - DROP * 0.33]], 0.0135, near ? 7 : 4, false);
  if (near) g.use(VM.trim).cylinder([0, 0.645, 0.214], [0, 0.68, 0.22], 0.025, 0.025, 8);
  const sd = (z: number, y: number, w: number, h: number): Ring => ({ c: [0, y - DROP, z], r: [w, h], e: 2.5 });
  g.use(VM.trim);
  if (far) g.box(0, 0.955 - DROP, 0.29, 0.15, 0.05, 0.25, 'yY'); else pod(g, near ? [sd(0.14, 0.94, 0.001, 0.001), sd(0.145, 0.94, 0.02, 0.018), sd(0.21, 0.95, 0.032, 0.022), sd(0.28, 0.953, 0.064, 0.027), sd(0.345, 0.96, 0.095, 0.034), sd(0.4, 0.962, 0.086, 0.03), sd(0.414, 0.96, 0.001, 0.001)] : [sd(0.14, 0.94, 0.001, 0.001), sd(0.21, 0.95, 0.032, 0.022), sd(0.36, 0.96, 0.095, 0.034), sd(0.412, 0.96, 0.001, 0.001)], near ? 9 : 6);

  // chain in a closed case on the right, brake drum
  if (!far) {
    const n = near ? 8 : 4, c: V3 = [0, BB[1], BB[2]], rim: V2[] = [...Array.from({ length: n + 1 }, (_, i): V2 => { const a = (95 + (170 * i) / n) * RAD; return [c[2] + Math.cos(a) * 0.1, c[1] + Math.sin(a) * 0.1]; }), [REAR[2], R - 0.045], [REAR[2] + 0.04, R], [REAR[2], R + 0.045]], x0 = 0.036, x1 = 0.057;
    g.use(VM.trim); for (let i = 1; i + 1 < rim.length; i++) { const P = (p: V2): V3 => [x1, p[1], p[0]]; g.face3(P(rim[0]!), P(rim[i + 1]!), P(rim[i]!)); }
    if (near) for (let i = 0; i < rim.length; i++) { const p = rim[i]!, q = rim[(i + 1) % rim.length]!; g.quad([x1, p[1], p[0]], [x1, q[1], q[0]], [x0, q[1], q[0]], [x0, p[1], p[0]]); }
    g.use(VM.alloy).cylinder([-0.062, R, REAR[2]], [0.03, R, REAR[2]], near ? 0.042 : 0.036, near ? 0.034 : 0.036, near ? 9 : 5, 'bottom');
    if (near) g.use(VM.alloy).cylinder([-0.05, R, FRONT[2]], [0.05, R, FRONT[2]], 0.024, 0.024, 7);
  }
  // lamp in the end of the rear mudguard
  if (!far || o.rolls) { const a = 17 * RAD; g.use(o.rolls ? VM.tail : VM.red2).box(0, R + Math.sin(a) * (G + 0.004), REAR[2] + Math.cos(a) * (G + 0.004), 0.05, 0.045, 0.026, near ? '' : 'z'); }
}

/** The one that rolls. */
export function rental(lod: number): Geo { const g = new Geo(); rentalBike(g, lod, { rolls: true }); if (lod < 2) tips(g); return g; }
