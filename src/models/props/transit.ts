/** Transit shelter and subway stairs. */
import { m4, type V2 } from '../../core/geo.ts';
import { Kit, type PropSpec } from './kit.ts';
import { poster, text } from './lettering.ts';
import { P } from './mats.ts';
import { tramIcon } from './street.ts';

/** Etched safety stripes: clear glass itself is left out, only what the eye catches on it is drawn. `len` runs along local x. */
function etched(k: Kit, len: number, y0: number, y1: number): void {
  k.mat(P.frost); const n = k.pick(9, 4, 2); for (let i = 0; i < n; i++) { const t = i / n, h = ((y1 - y0) / n) * (0.72 - 0.55 * Math.abs(t - 0.45)); k.rect(-len / 2, y0 + (y1 - y0) * t, len, h); }
}

export const transit_shelter: PropSpec = {
  lodDist: [18, 60], maxDist: 320, solid: 0.75,
  lights: [{ pos: [0, 2.32, -0.05], color: [1, 0.94, 0.86], intensity: 3.6, range: 9, dir: [0, -1, 0], cone: 1.3 }, { pos: [2.5, 1.35, 0], color: [0.95, 0.97, 1], intensity: 1.2, range: 6 }],
  build(k) {
    const X = 2.12, ZB = 0.66, ZF = -0.52, F = P.charcoal;
    // roof: shallow vault with a deep edge, light line underneath
    const n = k.pick(10, 5, 2), arc = (d: number): V2[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [-0.84 + 1.68 * t, 2.44 - d + 0.13 * Math.sin(t * Math.PI)]; });
    k.mat(P.grey).prism('x', [...arc(0), ...arc(0.05).reverse()], -2.28, 2.28, { crease: 30 });
    k.mat(F).box(0, 2.405, -0.84, 4.6, 0.11, 0.045, 0.01).box(0, 2.405, 0.84, 4.6, 0.11, 0.045, 0.01); for (const s of [-1, 1]) k.box(s * 2.285, 2.42, 0, 0.045, 0.14, 1.66, 0.01);
    k.mat(P.led).box(0, 2.452, -0.1, 3.7, 0.02, 0.07, 0, 'Y');
    // posts and rails
    k.mat(F); for (const x of [-X, -0.71, 0.71, X]) k.slab(x, 0, 2.4, ZB, 0.07, 0.07, 0.008, 'yY'); for (const x of [-X, X]) k.slab(x, 0, 2.4, ZF, 0.07, 0.07, 0.008, 'yY');
    k.box(0, 0.2, ZB, 2 * X, 0.05, 0.045, 0.006).box(0, 2.18, ZB, 2 * X, 0.05, 0.045, 0.006).box(-X, 0.2, 0.07, 0.045, 0.05, 1.12, 0.006).box(-X, 2.18, 0.07, 0.045, 0.05, 1.12, 0.006);
    if (k.near) for (const x of [-X, -0.71, 0.71, X]) for (const z of Math.abs(x) > 1 ? [ZB, ZF] : [ZB]) k.slab(x, 0, 0.02, z, 0.15, 0.15, 0.004);
    // glass: stripes, green edge, clamps
    for (const x of [-1.415, 0, 1.415]) k.move(x, 0, ZB, (q) => { etched(q, 1.32, 0.95, 1.36); if (q.near) { q.mat(P.teal).box(-0.665, 1.19, 0, 0.004, 1.9, 0.01, 0).box(0.665, 1.19, 0, 0.004, 1.9, 0.01, 0); q.mat(P.stainless); for (const s of [-1, 1]) for (const y of [0.5, 1.8]) q.box(s * 0.65, y, 0, 0.05, 0.06, 0.03, 0.006); } });
    k.move(-X, 0, 0.07, (q) => etched(q, 1.08, 0.95, 1.36), Math.PI / 2);
    // bench with arm dividers
    k.mat(P.slat); for (const z of k.pick([0.24, 0.345, 0.45], [0.24, 0.345, 0.45], [0.345])) k.plank(-0.25, 0.46, z, 2.5, 0.035, k.lod === 2 ? 0.31 : 0.094, z * 9, 0.006);
    k.mat(F); for (const x of [-1.2, 0.7]) k.slab(x, 0, 0.44, 0.38, 0.05, 0.22, 0.006, 'yY'); if (k.mid) for (const x of [-0.66, 0.16]) k.tube(k.fillet([[x, 0.47, 0.2], [x, 0.64, 0.2], [x, 0.64, 0.5], [x, 0.47, 0.5]], 0.05, 3), 0.012, 7);
    // lit advertising case at the far end, read from both sides
    const aw = 1.12, ah = 1.74; k.mat(F).box(X + 0.02, 1.28, 0.07, 0.17, 2.1, 1.27, 0.018);
    for (const s of [-1, 1]) k.at(m4.mul(m4.translate(X + 0.02 + s * 0.089, 0.41, 0.07), m4.rotY((s * Math.PI) / 2)), (q) => { poster(q, -aw / 2, 0, aw, ah, s > 0 ? 0 : 2, true); });
    if (!k.mid) return;
    // the name of the stop on the road side comes from public/data/roadsigns.json; map on the back wall
    k.front(-1.415, 1.53, ZB - 0.014, (q) => { q.mat(F).box(0, 0, -0.008, 0.62, 0.78, 0.02, 0.005); q.mat(P.boxWhite).rect(-0.285, -0.365, 0.57, 0.73, 0.006); q.mat(P.boxRed).rect(-0.285, 0.29, 0.57, 0.075, 0.01).stroke([[-0.22, -0.1], [-0.05, -0.1], [0.03, 0.02], [0.24, 0.02]], 0.014, 0.01); q.mat(P.boxTeal).stroke([[-0.2, 0.18], [-0.06, 0.18], [0.02, 0.05], [0.02, -0.28]], 0.014, 0.012); q.mat(P.boxGold).stroke([[-0.23, 0.04], [0.12, 0.04], [0.2, 0.12], [0.2, 0.24]], 0.014, 0.014); if (q.near) { q.mat(P.ink); for (const [x, y] of [[-0.14, -0.1], [0.03, 0.02], [0.02, -0.15], [-0.12, 0.18], [0.12, 0.04], [0.2, 0.18]] as V2[]) q.dot(x, y, 0.012, 0.018, 8); q.print(-0.24, -0.2, 0.2, 0.12, 5, 3, 0.01); } });
  },
};

/** Case of the lit box with the letters of the subway and the name of the station; both pictures come from public/data/roadsigns.json. */
const housing = (q: Kit): void => { q.mat(P.charcoal).prism('z', q.rr(0.74, 0.8, 0.05, 4), -0.085, 0.085, { bevel: 0.01 }); };
/** The same box on a pole of its own, before a building that leads down to the trains. */
export const subway_pole: PropSpec = {
  lodDist: [16, 60], maxDist: 320, solid: 0.12,
  build(k) { k.mat(P.charcoal).cyl([0, 0, 0], [0, 2.72, 0], 0.05, 0.05, 14, 'top'); if (k.near) { k.turn(0, 0, [[0.13, 0], [0.13, 0.02], [0.06, 0.035], [0.053, 0.1]], 16); for (let i = 0; i < 4; i++) { const a = (i + 0.5) * Math.PI / 2; k.bolt([Math.cos(a) * 0.1, 0.02, Math.sin(a) * 0.1], [0, 1, 0], 0.011, 0.012); } } k.move(0, 3.1, 0, housing); },
};

const VOID = P.ink;
/** Stairs down to the subway, opening towards -Z: 1.86 m wide and 5.2 m long. The ground stays whole, so the flight fades into a dark mouth. */
export const subway_entrance: PropSpec = {
  lodDist: [22, 70], maxDist: 360, solid: 0.9,
  lights: [{ pos: [0, 2.02, 0.2], color: [1, 0.95, 0.88], intensity: 4.5, range: 9, dir: [0, -0.8, -0.6], cone: 1.25 }, { pos: [-0.8, 3.1, -2.7], color: [1, 0.75, 0.72], intensity: 1.6, range: 7 }],
  build(k) {
    const X = 0.86, T = 0.14, Z0 = -2.58, Z1 = 2.6, ZH = 0.5, top = 0.3;
    // two risers up as a flood kerb, four treads down into the dark
    k.mat(P.granite).slab(0, 0, top / 2, Z0 + 0.14, 2 * X - T, 0.28, 0.006, 'y').slab(0, 0, top, Z0 + 0.52, 2 * X - T, 0.48, 0.006, 'y');
    k.mat(P.concrete); for (let i = 0; i < 4; i++) { const y = top - 0.068 * (i + 1); if (i > 1) k.mat(P.concreteDark); k.slab(0, 0, y, Z0 + 0.9 + i * 0.28, 2 * X - T, 0.28, 0, 'yxX'); }
    k.mat(P.yellow); for (const [z, y] of [[Z0 + 0.03, top / 2], [Z0 + 0.31, top], [Z0 + 0.735, top], ...(k.mid ? [[Z0 + 1.015, top - 0.068], [Z0 + 1.295, top - 0.136], [Z0 + 1.575, top - 0.204]] : [])] as V2[]) k.box(0, y + 0.003, z, 2 * X - T - 0.02, 0.006, 0.045, 0, 'y');
    k.mat(VOID); k.g.quad([-X, 0.022, Z1], [X, 0.022, Z1], [X, 0.022, Z0 + 1.6], [-X, 0.022, Z0 + 1.6]);
    // parapets: granite outside, white tile inside with the dark rising along the flight
    const len = ZH - Z0 - 0.35, zc = (ZH + Z0 + 0.35) / 2;
    for (const s of [-1, 1]) {
      k.mat(P.granite).slab(s * X, 0, 1.0, zc, T, len, 0.012, 'y').box(s * X, 1.015, zc, T + 0.05, 0.04, len + 0.03, 0.01);
      k.at(m4.mul(m4.translate(s * (X - T / 2 - 0.004), 0, 0), m4.rotY((-s * Math.PI) / 2)), (q) => {
        const a = s > 0 ? 1 : -1, Q = (z: number, y: number): V2 => [a * z, y], zs = Z0 + 0.36;
        q.mat(P.white).poly([Q(zs, top), Q(zs + 0.4, top), Q(ZH, 0.5), Q(ZH, 0.98), Q(zs, 0.98)], 0); q.mat(VOID).poly([Q(zs + 0.4, top), Q(ZH, 0.02), Q(ZH, 0.5)], 0.001);
        if (q.near) { q.mat(P.greyLight); for (let i = 1; i < 6; i++) q.stroke([Q(zs, top + i * 0.115), Q(ZH, top + i * 0.115 + (i < 2 ? 0.115 : 0))], 0.004, 0.003); }
      });
      // handrails: level on the parapet, falling steeply with the stairs inside
      k.mat(P.stainless).tube(k.fillet([[s * X, 1.03, Z0 + 0.4], [s * X, 1.2, Z0 + 0.4], [s * X, 1.2, ZH]], 0.06, 4), 0.02, 8);
      if (k.mid) { for (const z of [-1.5, -0.8, -0.1]) k.cyl([s * X, 1.03, z], [s * X, 1.2, z], 0.012, 0.012, 7, false); k.tube(k.fillet([[s * (X - 0.15), 1.12, Z0 + 0.42], [s * (X - 0.15), 1.12, Z0 + 0.8], [s * (X - 0.15), 0.3, ZH + 0.1]], 0.12, 4), 0.019, 8, true); }
    }
    // hood over the lower flight, dark mouth beneath a lit name band
    const prof: V2[] = [[ZH - 0.35, 0], [ZH - 0.35, 2.52], [ZH + 0.5, 2.52], [Z1, 1.3], [Z1, 0]];
    for (const s of [-1, 1]) k.mat(P.greyLight).prism('x', [[ZH, 0], [ZH - 0.35, 2.1], ...prof.slice(1)], s < 0 ? -X - T / 2 : X - T / 2, s < 0 ? -X + T / 2 : X + T / 2, { bevel: 0.01, crease: 20 });
    const xi = X - T / 2, yt = 2.505; k.mat(P.charcoal).g.quad([-xi, yt, ZH - 0.35], [-xi, yt, ZH + 0.5], [xi, yt, ZH + 0.5], [xi, yt, ZH - 0.35]).quad([-xi, yt, ZH + 0.5], [-xi, 1.285, Z1 - 0.01], [xi, 1.285, Z1 - 0.01], [xi, yt, ZH + 0.5]); k.mat(P.greyLight).g.quad([-xi, 0, Z1 - 0.008], [xi, 0, Z1 - 0.008], [xi, 1.3, Z1 - 0.008], [-xi, 1.3, Z1 - 0.008]);
    if (k.mid) for (const s of [-1, 1]) {
      k.mat(P.granite).box(s * (X + T / 2 + 0.008), 0.22, (ZH + Z1) / 2, 0.024, 0.44, Z1 - ZH, 0.006);
      k.at(m4.mul(m4.translate(s * (X + T / 2 + 0.004), 0, 0), m4.rotY((s * Math.PI) / 2)), (q) => { // cladding joints and a framed bill
        const L = (z: number, y: number): V2 => [-s * z, y]; q.mat(P.grey).stroke([L(1.62, 0.44), L(1.62, 2.02)], 0.01).stroke([L(0.42, 0.62), L(Z1, 0.62)], 0.01);
        q.move(-s * 1.04, 1.36, 0, (f) => { f.mat(P.charcoal).box(0, 0, 0.008, 0.86, 1.24, 0.03, 0.006); poster(f, -0.39, -0.58, 0.78, 1.16, s > 0 ? 3 : 1, false, 0.026); });
      });
    }
    k.mat(P.charcoal).box(0, 2.32, ZH - 0.34, 2 * X + T + 0.03, 0.44, 0.1, 0.014); k.mat(VOID); k.g.quad([X, 0.02, ZH + 0.12], [-X, 0.02, ZH + 0.12], [-X, 2.12, ZH + 0.12], [X, 2.12, ZH + 0.12]); k.mat(P.led).box(0, 2.085, ZH - 0.1, 1.2, 0.014, 0.06, 0, 'Y');
    // sign pylon at the kerb corner
    const sx = -X, sz = Z0 + 0.12; k.mat(P.charcoal).cyl([sx, 0, sz], [sx, 3.45, sz], 0.05, 0.05, 14, 'top'); if (k.near) k.turn(sx, sz, [[0.11, 0], [0.11, 0.02], [0.055, 0.04], [0.052, 0.12]], 14);
    k.move(sx, 3.1, sz, housing);
  },
};
