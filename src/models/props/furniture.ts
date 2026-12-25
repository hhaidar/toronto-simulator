/** Things that stand on the pavement: hydrants, bins, benches, boxes, bicycles, planters. */
import { m4, rng, type V2, type V3 } from '../../core/geo.ts';
import { cellUV } from '../trees/atlas.ts';
import { bothSides, clipX, Kit, ngon, type PropSpec } from './kit.ts';
import { P } from './mats.ts';

const TAU = Math.PI * 2;
const polar = (r: number, a: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];

export const hydrant: PropSpec = {
  lodDist: [12, 36], maxDist: 170, solid: 0.22,
  build(k) {
    k.mat(P.yellow).turn(0, 0, [[0.15, 0], [0.15, 0.034], [0.112, 0.042], [0.1, 0.075], [0.097, 0.36], [0.101, 0.41], [0.119, 0.45], [0.119, 0.56], [0.103, 0.6], [0.143, 0.604], [0.143, 0.632]], 20);
    k.mat(P.blue).turn(0, 0, [[0.143, 0.632], [0.143, 0.654], [0.128, 0.662], [0.124, 0.69], [0.104, 0.735], [0.07, 0.768], [0.036, 0.782], [0.034, 0.8], [0, 0.8]], 20);
    k.mat(P.castIron).prism('y', ngon(0.024, 5), 0.798, 0.848, { bevel: 0.004 });
    // nozzles: two hose outlets and the big pumper outlet facing the road
    for (const [d, y, r, l] of [[[1, 0, 0], 0.505, 0.047, 0.062], [[-1, 0, 0], 0.505, 0.047, 0.062], [[0, 0, -1], 0.49, 0.068, 0.07]] as [V3, number, number, number][]) {
      const at = (s: number): V3 => [d[0] * s, y, d[2] * s];
      k.mat(P.yellow).cyl(at(0.09), at(0.115 + l * 0.3), r, r, 14, false);
      k.mat(P.blue).cyl(at(0.115 + l * 0.2), at(0.115 + l), r * 1.17, r * 1.1, 14, true);
      if (k.mid) k.mat(P.castIron).cyl(at(0.115 + l), at(0.14 + l), 0.017, 0.015, 5, 'top');
      if (k.near) { // cap chain
        const s: V3 = [d[2] || 0, 0, -d[0] || 0];
        const e = 0.115 + l * 0.7; k.mat(P.galv).tube([0, 0.25, 0.5, 0.75, 1].map((t): V3 => { const q = e + (0.098 - e) * t, w = 0.034 * t; return [d[0] * q + s[0] * w, y - r * 1.12 + 0.004 - 0.03 * t - 0.05 * Math.sin(t * Math.PI), d[2] * q + s[2] * w]; }), 0.0045, 4);
      }
    }
    if (k.near) { k.mat(P.castIron); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; k.bolt(polar(0.124, a, 0.654), [0, 1, 0], 0.011, 0.012); k.bolt(polar(0.131, a, 0.036), [0, 1, 0], 0.011, 0.012); } }
  },
};

export const bench: PropSpec = {
  lodDist: [14, 45], maxDist: 220, solid: 0.55,
  build(k) {
    const W = 1.8, seat = [[-0.205, 0.442], [-0.112, 0.449], [-0.018, 0.448], [0.076, 0.441], [0.168, 0.433]] as const, back = [[0.226, 0.535, 0.2], [0.249, 0.645, 0.205], [0.272, 0.755, 0.21], [0.294, 0.858, 0.215]] as const;
    if (k.mid) {
      seat.forEach(([z, y], i) => k.at(m4.mul(m4.translate(0, y, z), m4.rotX(0.05 * (i - 1.4))), (q) => q.mat(P.slat).plank(0, 0, 0, W, 0.032, 0.082, i, 0.007)));
      back.forEach(([z, y, a], i) => k.at(m4.mul(m4.translate(0, y, z), m4.rotX(a)), (q) => q.mat(P.slat).plank(0, 0, 0, W, 0.088, 0.03, i + 5, 0.007)));
    } else { k.mat(P.slat).plank(0, 0.44, -0.02, W, 0.03, 0.46, 1); k.at(m4.mul(m4.translate(0, 0.7, 0.26), m4.rotX(0.21)), (q) => q.mat(P.slat).plank(0, 0, 0, W, 0.42, 0.03, 2)); }
    // cast frames: front leg, seat rail, back post
    const T = 0.045; k.mat(P.charcoal);
    for (const x of [-0.72, 0.72]) {
      k.bar('x', [[-0.24, 0.415], [-0.1, 0.425], [0.05, 0.42], [0.19, 0.408], [0.225, 0.46], [0.305, 0.905]], T, x - 0.022, x + 0.022, { bevel: 0.006, crease: 50 });
      k.bar('x', [[-0.225, 0.02], [-0.19, 0.2], [-0.185, 0.41]], T, x - 0.022, x + 0.022, { bevel: 0.006 }).bar('x', [[0.27, 0.02], [0.205, 0.2], [0.195, 0.415]], T, x - 0.022, x + 0.022, { bevel: 0.006 });
      if (k.mid) { k.box(x, 0.011, -0.225, 0.09, 0.022, 0.12, 0.006).box(x, 0.011, 0.275, 0.09, 0.022, 0.12, 0.006); if (k.near) { k.mat(P.galv); for (const z of [-0.262, -0.19, 0.24, 0.315]) k.bolt([x, 0.022, z], [0, 1, 0], 0.011, 0.01); k.mat(P.charcoal); } }
    }
    // armrests at the ends and one in the middle
    if (k.mid) for (const x of [-0.86, 0, 0.86]) k.tube(k.fillet([[x, 0.42, -0.2], [x, 0.648, -0.215], [x, 0.655, 0.255]], 0.07, 4), 0.0145, 8);
    if (k.near) { k.box(0, 0.418, -0.02, 0.04, 0.012, 0.4, 0.003); for (const x of [-0.72, 0.72]) for (const [z, y] of seat) k.mat(P.galv).dome([x, y + 0.0155, z], [0, 1, 0], 0.009, 0.004, 8, 1); k.front(0, 0.858, 0.274, (q) => q.mat(P.stainless).box(0, 0, 0, 0.1, 0.035, 0.004, 0)); }
  },
};

export const bike_ring: PropSpec = {
  lodDist: [9, 26], maxDist: 110, solid: 0.12,
  build(k) {
    k.mat(P.galv).cyl([0, 0, 0], [0, 0.88, 0], 0.03, 0.03, 12, k.near ? false : 'top');
    k.torus([0, 0.6, 0], [0, 0, 1], 0.205, 0.0165, 26, 7);
    if (k.near) { k.turn(0, 0, [[0.037, 0.865], [0.037, 0.885], [0.028, 0.905], [0, 0.912]], 12); k.turn(0, 0, [[0.082, 0], [0.082, 0.01], [0.04, 0.016], [0.034, 0.04]], 14); for (let i = 0; i < 3; i++) k.mat(P.castIron).bolt(polar(0.062, i * 2.094 + 0.5, 0.012), [0, 1, 0], 0.009, 0.009); }
  },
};

// ---- bicycles -------------------------------------------------------------------------------------------------------

/** Private bicycle heading for -Z, wheels on y = 0, bottom bracket near the origin. The rental ones of the docks are in station.ts. */
function bicycle(k: Kit): void {
  const R = 0.34, zf = -0.54, zr = 0.5, tyre = 0.017, steer = 0.12;
  const wheel = (q: Kit): void => {
    const n = q.pick(28, 16, 10), rows = q.pick([-2.25, -1.1, 0, 1.1, 2.25], [-2, 0, 2], [-1.6, 0, 1.6]);
    q.at(m4.rotZ(-Math.PI / 2), (w) => { // tyre as an open band, rim as a shallow vee facing the hub
      w.mat(P.rubber).g.lathe(0, 0, rows.map((a): V2 => [R - tyre + tyre * Math.cos(a), tyre * Math.sin(a)]), n);
      if (w.near) w.mat(P.galv).g.lathe(0, 0, [[R - tyre * 1.6, tyre * 0.72], [R - tyre * 2 - 0.016, 0], [R - tyre * 1.6, -tyre * 0.72]], n);
    });
    if (q.near) { q.mat(P.galv).cyl([-0.045, 0, 0], [0.045, 0, 0], 0.017, 0.017, 5, true); for (let i = 0; i < 16; i++) { // spokes: slivers seen from either side
      const a = (i / 16) * TAU, c = Math.cos(a), s = Math.sin(a), h = i % 2 ? 0.03 : -0.03, l = R - tyre * 2 - 0.004, id = (e: number) => ([[h, c * 0.016 - s * 0.0021, s * 0.016 + c * 0.0021], [h, c * 0.016 + s * 0.0021, s * 0.016 - c * 0.0021], [0, c * l, s * l]] as V3[]).map((p) => q.g.v(p, [e, 0, 0], 0, 0)), f = id(1), b = id(-1);
      q.g.tri(f[0]!, f[1]!, f[2]!); q.g.tri(b[0]!, b[2]!, b[1]!);
    } }
  };
  k.move(0, R, zr, wheel);
  const bb: V3 = [0, 0.285, 0.075], seatTop: V3 = [0, 0.76, 0.255], headT: V3 = [0, 0.84, -0.385], headB: V3 = [0, 0.7, -0.425], r = 0.0165;
  k.mat(P.tint);
  k.tube([seatTop, headT], r * 0.95, 6).tube([bb, headB], r * 1.15, 7);
  k.tube([bb, seatTop], r * 1.05, 7).tube([headB, headT], r * 1.25, 7);
  if (k.mid) for (const s of [-1, 1]) { k.tube([[s * 0.02, bb[1], bb[2]], [s * 0.055, R, zr]], 0.0085, 5); k.tube([[s * 0.012, seatTop[1] - 0.03, seatTop[2]], [s * 0.055, R, zr]], 0.0075, 5); }
  // steering assembly
  k.at(m4.mul(m4.translate(0, 0, zf + 0.09), m4.mul(m4.rotY(steer), m4.translate(0, 0, -zf - 0.09))), (q) => {
    q.move(0, R, zf, wheel); q.mat(P.tint);
    for (const s of q.mid ? [-1, 1] : [0]) q.tube([[s * 0.045, headB[1] - 0.02, headB[2] - 0.005], [s * 0.05, 0.5, -0.475], [s * 0.05, R, zf]], 0.0115, 6);
    if (q.near) q.box(0, headB[1] - 0.02, headB[2] - 0.004, 0.11, 0.03, 0.035, 0.008);
    const hy = 1, w = 0.29;
    q.mat(P.black).tube([[0, headT[1], headT[2]], [0, hy, headT[2] - 0.015]], 0.014, 7);
    const zb = -0.425; q.tube([[-w, hy + 0.025, zb + 0.1], [-0.13, hy + 0.015, zb], [0, hy, zb - 0.005], [0.13, hy + 0.015, zb], [w, hy + 0.025, zb + 0.1]], 0.0115, 6);
    if (!q.mid) return;
    q.mat(P.rubber); for (const s of [-1, 1]) q.tube([[s * w, hy + 0.026, zb + 0.105], [s * (w - 0.095), hy + 0.0215, zb + 0.048]], 0.0165, 7, true);
    if (q.near) { q.mat(P.black); for (const s of [-1, 1]) q.tube([[s * 0.17, hy + 0.012, zb + 0.005], [s * 0.21, hy - 0.004, zb - 0.02], [s * 0.27, hy + 0.004, zb + 0.035]], 0.005, 3); q.tube(q.path(5, (t): V3 => [0.16 * (1 - t) ** 1.6 + 0.012, hy + (headB[1] + 0.02 - hy) * t ** 1.5, zb + (headB[2] - 0.035 - zb) * t - 0.055 * Math.sin(Math.PI * t ** 0.8)]), 0.0028, 3); }
  });
  // saddle and drivetrain
  const sy = 0.94, sz = 0.31;
  k.mat(P.steel).tube([seatTop, [0, sy - 0.03, sz - 0.01]], 0.0125, 6);
  k.mat(P.black);
  if (k.mid) { // rows from the tail to the nose: half width, top, skirt; both ends curl down to the lower edge
    const rows = ([[0.132, 0.05, -0.02, 0], [0.108, 0.074, 0.012, 0.034], [0.045, 0.07, 0.008, 0.038], [-0.025, 0.034, 0.005, 0.032], [-0.12, 0.021, 0.008, 0.028], [-0.152, 0.012, -0.018, 0]] as const).map(([z, w, y, d]) => [[-w, -d], [-w, -d * 0.24], [-w * 0.66, 0], [0, d * -0.08], [w * 0.66, 0], [w, -d * 0.24], [w, -d]].map(([x, h]): V3 => [x!, sy + 0.006 + y + h!, sz + z]));
    k.g.loft(k.near ? rows : rows.map((r) => [r[0]!, r[2]!, r[4]!, r[6]!]));
  } else k.box(0, sy, sz, 0.12, 0.04, 0.24);
  if (!k.mid) return;
  k.mat(P.black).cyl([0.038, bb[1], bb[2]], [0.05, bb[1], bb[2]], 0.088, 0.088, 13);
  const ca = 0.35, cr = 0.165; k.mat(P.galv); for (const s of [-1, 1]) { const y = bb[1] + Math.sin(ca) * cr * s, z = bb[2] + Math.cos(ca) * cr * s; k.tube([[s * 0.06, bb[1], bb[2]], [s * 0.066, y, z]], 0.0095, 5); k.mat(P.plastic).box(s * 0.115, y, z, 0.09, 0.022, 0.075, 0.005).mat(P.galv); }
  if (k.near) {
    k.mat(P.castIron).tube([[0.045, bb[1] + 0.086, bb[2]], [0.045, R + 0.036, zr]], 0.0045, 4).tube([[0.045, bb[1] - 0.086, bb[2]], [0.045, R - 0.036, zr]], 0.0045, 4).cyl([0.034, R, zr], [0.05, R, zr], 0.04, 0.03, 9);
    k.tube([[-0.03, bb[1] - 0.01, bb[2] + 0.06], [-0.15, 0.012, bb[2] + 0.13]], 0.0075, 5, true); // kick stand
    { const t = (sy - 0.13 - seatTop[1]) / (sy - 0.03 - seatTop[1]); k.mat(P.red).box(0, sy - 0.13, seatTop[2] + (sz - 0.01 - seatTop[2]) * t + 0.02, 0.035, 0.035, 0.02, 0.006); }
  }
}
export const bike_parked: PropSpec = { lodDist: [9, 28], maxDist: 130, solid: 0.35, build: bicycle };

// ---- boxes ------------------------------------------------------------------------------------------------------------

export const news_box: PropSpec = {
  lodDist: [11, 34], maxDist: 150, solid: 0.24,
  build(k) {
    const W = 0.46, D = 0.42;
    k.mat(P.black); if (k.mid) for (const x of [-0.17, 0.17]) k.box(x, 0.02, 0, 0.05, 0.04, 0.42, 0.008).box(x, 0.085, 0, 0.035, 0.11, 0.3, 0.006); else k.slab(0, 0, 0.14, 0, 0.38, 0.3, 0, 'yY');
    k.mat(P.tint).slab(0, 0.13, 0.98, 0, W, D, 0.018);
    k.prism('x', [[-0.13, 0.975], [-0.1, 1.09], [0.17, 1.1], [0.185, 0.975]], -0.17, 0.17, { bevel: 0.012, crease: 60 }); // coin mechanism
    // display door
    k.front(0, 0.71, -D / 2, (q) => {
      q.mat(P.black).prism('z', q.rr(0.4, 0.46, 0.022, 3), 0, 0.012, { bevel: 0.004 });
      q.mat(P.paper).rect(-0.165, -0.19, 0.33, 0.38, 0.016);
      if (!q.mid) return;
      q.mat(P.ink).rect(-0.15, 0.12, 0.3, 0.045, 0.02).rect(-0.15, 0.106, 0.3, 0.004, 0.02); q.mat(P.teal).rect(-0.15, -0.04, 0.18, 0.13, 0.02);
      if (q.near) { q.mat(P.ink).print(0.045, 0.095, 0.105, 0.135, 7, 4, 0.02, 0.15).print(-0.15, -0.05, 0.3, 0.13, 6, 11, 0.02, 0.1); q.mat(P.cream).poly([[-0.15, -0.04], [-0.08, 0.03], [-0.04, 0], [0.03, 0.05], [0.03, -0.04]], 0.024); q.mat(P.stainless).box(0, 0.212, 0.024, 0.22, 0.02, 0.022, 0.006); }
    });
    if (!k.mid) return;
    k.front(0, 0.31, -D / 2 - 0.004, (q) => { q.mat(P.white).rect(-0.19, -0.13, 0.38, 0.27, 0); q.mat(P.ink).rect(-0.16, 0.03, 0.26, 0.05, 0.004); if (q.near) q.print(-0.16, 0, 0.32, 0.1, 4, 6, 0.004); });
    if (k.near) { k.at(m4.mul(m4.translate(0, 1.035, -0.118), m4.mul(m4.rotX(0.26), m4.rotY(Math.PI))), (q) => { q.mat(P.stainless).box(-0.08, 0, 0.002, 0.1, 0.07, 0.008, 0.003); q.mat(P.ink).rect(-0.085, -0.018, 0.008, 0.036, 0.0075); q.mat(P.stainless).cyl([0.07, 0, 0], [0.07, 0, 0.014], 0.02, 0.018, 10, 'top'); }); k.mat(P.paper).box(0.2345, 0.62, 0.02, 0.004, 0.11, 0.09, 0); }
  },
};

export const mailbox: PropSpec = {
  lodDist: [12, 38], maxDist: 180, solid: 0.3,
  build(k) {
    const prof: V2[] = [[-0.27, 0.15], [-0.27, 0.93], [-0.255, 1.04], [-0.205, 1.13], [-0.12, 1.185], [0, 1.2], [0.24, 1.2], [0.27, 1.17], [0.27, 0.15]], p = k.mid ? prof : [prof[0]!, prof[1]!, prof[3]!, prof[5]!, [0.27, 1.2] as V2, prof[8]!];
    k.mat(P.black); for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) k.slab(x, 0, 0.16, z, 0.055, 0.055, 0.006, 'yY'); if (k.near) for (const x of [-0.2, 0.2]) k.box(x, 0.006, 0, 0.08, 0.012, 0.52, 0.003);
    k.mat(P.red).prism('x', p, -0.255, 0.255, { bevel: 0.014, crease: 44 });
    // drop drawer
    k.at(m4.mul(m4.translate(0, 1.0, -0.266), m4.mul(m4.rotX(0.1), m4.rotY(Math.PI))), (q) => { q.mat(P.plastic).rect(-0.2, -0.075, 0.4, 0.13, 0.006); q.mat(P.red).box(0, -0.012, 0.016, 0.37, 0.095, 0.02, 0.008); if (q.mid) q.mat(P.stainless).box(0, 0.022, 0.036, 0.2, 0.018, 0.022, 0.006); });
    k.front(0, 0.56, -0.2745, (q) => {
      q.mat(P.white).rect(-0.255, -0.05, 0.51, 0.11); q.mat(P.blue).rect(-0.255, -0.068, 0.51, 0.012);
      if (!q.mid) return;
      q.mat(P.red).rect(-0.215, -0.022, 0.082, 0.055, 0.004); q.mat(P.white).stroke([[-0.215, 0.033], [-0.174, 0.002], [-0.133, 0.033]], 0.007, 0.008);
      q.mat(P.ink).rect(-0.1, 0.008, 0.24, 0.026, 0.004); if (q.near) q.print(-0.1, -0.002, 0.3, 0.032, 2, 5, 0.004);
    });
    if (!k.mid) return;
    for (const s of [-1, 1]) k.at(m4.mul(m4.translate(s * 0.2595, 0.56, 0), m4.rotY((s * Math.PI) / 2)), (q) => { q.mat(P.white).rect(-0.255, -0.05, 0.51, 0.11); q.mat(P.blue).rect(-0.255, -0.068, 0.51, 0.012); });
    if (!k.near) return;
    k.front(0, 0.33, -0.2745, (q) => { q.mat(P.ink).stroke([[-0.21, -0.14], [0.21, -0.14], [0.21, 0.13], [-0.21, 0.13]], 0.004, 0, true); q.mat(P.stainless).cyl([0.16, 0, 0], [0.16, 0, 0.012], 0.018, 0.016, 12, 'top'); q.mat(P.white).rect(-0.17, -0.03, 0.14, 0.09, 0); q.mat(P.ink).print(-0.16, 0.05, 0.12, 0.07, 5, 2, 0.004); });
  },
};

export const parking_meter: PropSpec = {
  lodDist: [12, 38], maxDist: 160, solid: 0.2,
  build(k) {
    k.mat(P.charcoal).slab(0, 0, 0.07, 0, 0.34, 0.3, 0.014); k.mat(P.greyGreen).slab(0, 0.06, 0.86, 0, 0.27, 0.23, 0.02);
    k.prism('x', [[-0.15, 0.84], [-0.165, 0.92], [-0.115, 1.42], [-0.08, 1.5], [0.1, 1.53], [0.135, 1.48], [0.135, 0.84]], -0.165, 0.165, { bevel: 0.016, crease: 44 });
    // sloping control face
    k.at(m4.mul(m4.translate(0, 1.17, -0.1435), m4.mul(m4.rotX(0.0997), m4.rotY(Math.PI))), (q) => {
      q.mat(P.charcoal).prism('z', q.rr(0.285, 0.46, 0.02, 3), 0, 0.008, { bevel: 0.003 });
      q.mat(P.screen).rect(-0.095, 0.075, 0.19, 0.115, 0.012); if (!q.mid) return;
      q.mat(P.ink).print(-0.08, 0.175, 0.15, 0.08, 4, 7, 0.016); q.mat(P.green).dot(0.075, -0.015, 0.021, 0.012, 14); q.mat(P.red).dot(0.075, -0.075, 0.016, 0.012, 12);
      if (!q.near) return;
      q.mat(P.stainless); for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) q.box(-0.085 + c * 0.034, 0.02 - r * 0.028, 0.011, 0.026, 0.02, 0.007, 0); q.box(0.06, -0.14, 0.011, 0.11, 0.045, 0.012, 0.004); q.mat(P.ink).rect(0.02, -0.143, 0.08, 0.006, 0.0185).rect(-0.09, -0.15, 0.09, 0.03, 0.012); q.mat(P.stainless).box(-0.045, -0.198, 0.016, 0.14, 0.03, 0.02, 0.005);
    });
    // solar panel on a tilted head and the parking disc
    k.mat(P.charcoal).cyl([0, 1.5, 0.03], [0, 1.66, 0.03], 0.022, 0.022, 10, false);
    k.at(m4.mul(m4.translate(0, 1.67, 0.03), m4.rotX(-0.35)), (q) => { q.mat(P.charcoal).box(0, 0, 0, 0.36, 0.022, 0.28, 0.006); q.mat(P.glass).g.quad([-0.165, 0.0155, 0.125], [0.165, 0.0155, 0.125], [0.165, 0.0155, -0.125], [-0.165, 0.0155, -0.125]); });
    k.mat(P.green).cyl([0, 1.98, 0.022], [0, 1.98, 0.038], 0.17, 0.17, 26); k.mat(P.charcoal).cyl([0, 1.66, 0.03], [0, 1.84, 0.03], 0.016, 0.016, 8, false);
    bothSides(k, 0, 1.98, 0.03, 0.012, (q) => { q.mat(P.white); if (q.mid) q.ring(0, 0, 0.14, 0.152, 0, 26); q.rect(-0.05, -0.085, 0.034, 0.17, 0).stroke(k.mid ? [[-0.03, 0.068], [0.018, 0.068], [0.046, 0.05], [0.054, 0.028], [0.046, 0.006], [0.018, -0.012], [-0.03, -0.012]] : [[-0.03, 0.068], [0.045, 0.06], [0.045, -0.005], [-0.03, -0.012]], 0.034, 0); });
    if (k.near) k.front(0, 0.6, -0.119, (q) => { q.mat(P.white).rect(-0.09, -0.14, 0.18, 0.24, 0); q.mat(P.green).rect(-0.09, 0.05, 0.18, 0.05, 0.004); q.mat(P.ink).print(-0.075, 0.035, 0.15, 0.16, 8, 3, 0.004); });
  },
};

export const utility_box: PropSpec = {
  lodDist: [14, 45], maxDist: 200, solid: 0.42,
  build(k) {
    const W = 0.76, D = 0.46, H = 1.3;
    k.mat(P.concrete).slab(0, 0, 0.1, 0, W + 0.14, D + 0.14, 0.015, 'y');
    k.mat(P.greyGreen).slab(0, 0.1, H, 0, W, D, 0.014, 'y').box(0, H + 0.014, -0.012, W + 0.04, 0.034, D + 0.06, 0.012);
    if (!k.mid) return;
    // mural on the doors: lake, sun, skyline
    k.front(0, 0.7, -D / 2 - 0.006, (q) => {
      const x0 = -0.355, w = 0.71; q.mat(P.cream).box(0, 0, -0.001, w, 1.08, 0.01, 0, 'z'); q.mat(P.orange).dot(0.13, 0.27, 0.135, 0.008, 26);
      q.mat(P.teal).poly([[x0, -0.04], [-0.2, 0.05], [-0.08, 0], [0.08, 0.1], [0.24, 0.02], [x0 + w, 0.09], [x0 + w, -0.2], [x0, -0.2]], 0.012);
      q.mat(P.blue).poly([[x0, -0.2], [-0.22, -0.16], [-0.07, -0.21], [0.1, -0.15], [0.25, -0.2], [x0 + w, -0.16], [x0 + w, -0.54], [x0, -0.54]], 0.016);
      q.mat(P.ink).poly([[-0.225, -0.05], [-0.2, 0.17], [-0.215, 0.18], [-0.215, 0.2], [-0.195, 0.215], [-0.19, 0.42], [-0.185, 0.215], [-0.165, 0.2], [-0.165, 0.18], [-0.18, 0.17], [-0.155, -0.05]], 0.02);
      q.mat(P.white); for (const [x, y, l] of [[-0.25, -0.3, 0.16], [0.02, -0.36, 0.22], [-0.12, -0.45, 0.14], [0.2, -0.28, 0.1]] as const) q.stroke([[x, y], [x + l * 0.3, y + 0.018], [x + l * 0.65, y - 0.01], [x + l, y + 0.012]], 0.012, 0.02);
      q.mat(P.greyGreen).rect(-0.004, -0.54, 0.008, 1.08, 0.024);
    });
    k.mat(P.stainless).box(-0.05, 0.76, -D / 2 - 0.034, 0.022, 0.13, 0.03, 0.006);
    for (const s of [-1, 1]) for (let i = 0; i < k.pick(7, 0, 0); i++) k.mat(P.charcoal).box(s * (W / 2 + 0.002), 0.95 + i * 0.032, 0, 0.008, 0.012, 0.24, 0);
    if (k.near) { for (const y of [0.3, 1.12]) k.mat(P.galv).cyl([W / 2 - 0.012, y - 0.04, -D / 2 - 0.012], [W / 2 - 0.012, y + 0.04, -D / 2 - 0.012], 0.01, 0.01, 6); k.at(m4.mul(m4.translate(-W / 2 - 0.004, 0.62, 0.06), m4.rotY(-Math.PI / 2)), (q) => { q.mat(P.paper).rect(-0.09, -0.12, 0.17, 0.24, 0); q.mat(P.ink).rect(-0.07, 0.05, 0.13, 0.05, 0.004).print(-0.07, 0.03, 0.13, 0.12, 5, 4, 0.004); }); }
  },
};

export const manhole: PropSpec = {
  lodDist: [12], maxDist: 90, solid: 0,
  build(k) {
    k.mat(P.castIron).turn(0, 0, [[0.4, 0], [0.396, 0.006], [0.345, 0.007], [0.343, 0.004], [0.335, 0.004], [0.333, 0.007], [0.3, 0.0075], [0, 0.0085]], 24);
    if (!k.near) return;
    k.at(m4.rotX(-Math.PI / 2), (q) => {
      q.mat(P.wornIron); for (const [r, n] of [[0.115, 8], [0.19, 14], [0.262, 18]] as const) for (let i = 0; i < n; i++) { const a = ((i + (n > 10 ? 0.5 : 0)) / n) * TAU, c = Math.cos(a), s = Math.sin(a), l = 0.024, w = 0.014, p = (u: number, v: number): V2 => [c * (r + u) - s * v, s * (r + u) + c * v]; q.poly([p(-l, -w), p(l, -w), p(l, w), p(-l, w)], 0.0135); }
      q.ring(0, 0, 0.312, 0.322, 0.0135, 24).ring(0, 0, 0.05, 0.062, 0.0135, 12); q.mat(P.plastic).dot(0.2, 0.226, 0.013, 0.013, 6).dot(-0.2, -0.226, 0.013, 0.013, 6);
    });
  },
};

export const bollard: PropSpec = {
  lodDist: [12, 36], maxDist: 150, solid: 0.1,
  build(k) {
    k.mat(P.charcoal).turn(0, 0, [[0.092, 0], [0.092, 0.018], [0.07, 0.03], [0.064, 0.07], [0.062, 0.8], [0.068, 0.805], [0.068, 0.83], [0.062, 0.835], [0.061, 0.91], [0.052, 0.945], [0.03, 0.965], [0, 0.97]], 16);
    { const r = k.pick(0.0645, 0.0645, 0.078); k.mat(P.reflective).turn(0, 0, [[r, 0.7], [r, 0.765]], 16); }
    if (k.near) for (let i = 0; i < 4; i++) k.mat(P.galv).bolt(polar(0.08, i * 1.571 + 0.4, 0.018), [0, 1, 0], 0.008, 0.008);
  },
};

/** Square concrete planter with evergreen, burgundy and trailing planting. */
export const planter: PropSpec = {
  lodDist: [15, 45], maxDist: 240, solid: 0.62,
  build(k) {
    const W = 1.16, H = 0.56, r = rng(17);
    k.move(0, 0, 0, (q) => { q.mat(P.concreteDark).slab(0, 0, 0.05, 0, W - 0.14, W - 0.14, 0, 'yY'); q.mat(P.concrete).slab(0, 0.05, H - 0.07, 0, W - 0.04, W - 0.04, 0.02, 'Yy'); for (const s of [-1, 1]) q.box(s * (W / 2 - 0.05), H - 0.045, 0, 0.1, 0.09, W, 0.014).box(0, H - 0.045, s * (W / 2 - 0.05), W - 0.19, 0.09, 0.1, 0.014); });
    k.mat(P.mulch); k.g.quad([-0.49, H - 0.05, 0.49], [0.49, H - 0.05, 0.49], [0.49, H - 0.05, -0.49], [-0.49, H - 0.05, -0.49]);
    const y = H - 0.07; k.plant('boxwood', 0, y, 0, 0.56, k.pick(5, 3, 2), 0.4, 0.14); if (k.mid) k.plant('grass', 0.02, y + 0.1, 0.03, 0.74, k.pick(5, 2, 2), 0.1, 0.1);
    const n = k.pick(13, 6, 4); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 0.3, c = Math.cos(a), s = Math.sin(a), q = (0.33 / Math.max(Math.abs(c), Math.abs(s))) * (0.98 - 0.12 * (i % 3 === 1 ? 1 : 0)); k.plant(i % 2 ? 'accent' : 'boxwood', c * q, y - 0.015, s * q, (i % 2 ? 0.3 : 0.27) * (0.9 + 0.35 * r()) * k.pick(1, 1.35, 1.7), k.pick(3, 2, 1), a + r() * 3, 0.24); }
    // trailing vine over the rim
    const [u0, v0, u1, v1] = VINE; k.mat(P.plant); for (let s = 0; s < 4; s++) for (const o of k.pick([-0.3, 0.02, 0.33], [-0.2, 0.25], [0])) { const w = k.pick(0.3, 0.36, 0.95) + 0.12 * r(), h = k.pick(w, w, 0.36) * 1.2 * (0.55 + 0.45 * r()), d = W / 2, sk = 0.05 * (r() - 0.5); k.at(m4.rotY((s * Math.PI) / 2), (q) => { // rooted inside, over the rim, hanging free
      const g = q.mat(P.plant).g, row: [number, number, number][] = [[H - 0.06, d - 0.13, 0.02], [H + 0.022, d - 0.085, 0.12], [H + 0.02, d + 0.006, 0.26], [H - 0.09, d + 0.036, 0.42], [H - 0.09 - h, d + 0.02, 1]], N: V3[] = [[0, 0.5, -0.85], [0, 0.98, -0.2], [0, 0.8, 0.6], [0, 0.35, 0.94], [0, 0.2, 0.98]], b = g.vertexCount;
      if (!q.mid) { row.splice(2, 1); N.splice(2, 1); row.shift(); N.shift(); }
      row.forEach(([y, z, v], i) => { for (const e of [-1, 1]) g.v([o + (e * w) / 2 + sk * i, y, z], N[i]!, e < 0 ? u0 : u1, v0 + (v1 - v0) * v); }); for (let i = 0; i < row.length - 1; i++) { const c = b + i * 2; g.tri(c, c + 2, c + 3); g.tri(c, c + 3, c + 1); }
    }); }
  },
};
const VINE = cellUV('trailing');

/** Wayfinding pillar, read from both sides (±Z). */
export const info_kiosk: PropSpec = {
  lodDist: [15, 50], maxDist: 240, solid: 0.35,
  build(k) {
    const W = 0.92, H = 2.55, D = 0.15;
    k.mat(P.charcoal).slab(0, 0, 0.1, 0, W + 0.03, D + 0.05, 0.012, 'y').prism('z', k.rr(W, H - 0.1, 0.035, 3).map(([x, y]): V2 => [x, y + (H + 0.1) / 2]), -D / 2, D / 2, { bevel: 0.012 });
    bothSides(k, 0, 0, 0, D / 2 + 0.004, (q, back) => {
      q.mat(P.boxBlue).rect(-W / 2 + 0.03, 2.2, W - 0.06, 0.29); q.mat(P.boxWhite); if (q.mid) q.dot(-0.29, 2.345, 0.088, 0.004, 24); q.rect(-0.14, 2.35, 0.44, 0.055, 0.004).rect(-0.14, 2.285, 0.29, 0.03, 0.004);
      if (q.mid) { q.mat(P.boxBlue).dot(-0.29, 2.392, 0.014, 0.008, 10).rect(-0.304, 2.29, 0.028, 0.08, 0.008); }
      cityMap(q, -W / 2 + 0.05, 0.92, W - 0.1, 1.2, back);
      q.mat(P.boxWhite).rect(-W / 2 + 0.05, 0.3, W - 0.1, 0.56); if (q.mid) { q.mat(P.boxInk).rect(-0.37, 0.74, 0.3, 0.05, 0.004); q.mat(P.ink); if (q.near) q.print(-0.37, 0.7, 0.34, 0.34, 11, 5, 0.004).print(0.03, 0.8, 0.33, 0.44, 14, 12, 0.004); else q.rect(-0.37, 0.38, 0.3, 0.3, 0.004); }
    });
  },
};
/** A plausible downtown plan: lake to the south, street grid, parks, a "you are here" dot. */
function cityMap(k: Kit, x: number, y: number, w: number, h: number, alt: boolean): void {
  const p = (u: number, v: number): V2 => [x + u * w, y + v * h];
  k.mat(P.boxWhite).rect(x, y, w, h); if (!k.mid) { k.mat(P.boxTeal).rect(x, y, w, h * 0.16, 0.004); return; }
  k.mat(P.boxTeal).poly([p(0, 0), p(1, 0), p(1, 0.2), p(0.82, 0.17), p(0.8, 0.12), p(0.74, 0.12), p(0.72, 0.19), p(0.5, 0.17), p(0.3, 0.14), p(0.12, 0.17), p(0, 0.13)], 0.004);
  k.mat(P.boxGreen); for (const [a, b, c, d] of [[0.44, 0.8, 0.12, 0.14], [0.08, 0.5, 0.1, 0.1], [0.74, 0.62, 0.09, 0.07], [0.2, 0.17, 0.13, 0.03]] as const) k.rect(...p(a, b), c * w, d * h, 0.004);
  k.mat(P.boxGrey); const V = [0.05, 0.19, 0.31, 0.42, 0.58, 0.67, 0.78, 0.9], U = [0.26, 0.36, 0.45, 0.55, 0.66, 0.77, 0.95];
  for (const u of V) k.stroke([p(u, 0.21), p(u + 0.03, 0.98)], w * 0.014, 0.008); for (const v of U) k.stroke([p(0.01, v), p(0.99, v + 0.03)], w * 0.014, 0.0085);
  k.mat(P.boxGold).stroke([p(0.6, 0.98), p(0.585, 0.3), p(0.56, 0.24), p(0.47, 0.24), p(0.44, 0.3), p(0.46, 0.98)], w * 0.022, 0.012);
  k.mat(P.charcoal); if (k.near) for (const [a, b] of [[0.34, 0.5], [0.49, 0.6], [0.62, 0.48], [0.7, 0.69], [0.24, 0.4], [0.51, 0.4], [0.83, 0.35]] as const) k.rect(...p(a, b), w * 0.05, h * 0.028, 0.012);
  const c = alt ? p(0.6, 0.55) : p(0.43, 0.46); k.mat(P.boxRed).dot(c[0], c[1], 0.026, 0.016, 16); k.mat(P.boxWhite).dot(c[0], c[1], 0.011, 0.02, 10);
}

// ---- flag -------------------------------------------------------------------------------------------------------------

/** Only the pole. What flies on it stands in streets.json and is drawn by world/flags.ts. */
export const flagpole: PropSpec = {
  lodDist: [30, 90], maxDist: 700, solid: 0.12,
  build(k) {
    const H = 10.2; k.mat(P.greyLight).cyl([0, 0, 0], [0, H, 0], 0.075, 0.038, 14, false); k.mat(P.concrete).turn(0, 0, [[0.26, 0], [0.26, 0.05], [0.2, 0.07], [0.1, 0.07]], 18); if (k.mid) k.mat(P.greyLight).turn(0, 0, [[0.13, 0.06], [0.13, 0.09], [0.085, 0.14], [0.074, 0.2]], 14);
    k.mat(P.stainless).ball([0, H + 0.06, 0], 0.075, 14, 9);
    if (k.near) { k.mat(P.white).tube([[0.06, 1.15, 0], [0.05, H - 0.05, 0]], 0.004, 4); k.mat(P.galv).box(0.075, 1.15, 0, 0.02, 0.14, 0.016, 0.004); }
  },
};
