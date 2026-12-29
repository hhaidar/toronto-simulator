/** Large black SUV with darkened windows, driven by a chauffeur. Drawn at the size of the smaller one (suv.ts) with a taller nose and an upright tail, then stretched to full size. */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { type Body, buildBody, type Look, pair, rounds, shut, type Side, warp } from './kit/body.ts';
import type { CarDef } from './kit/carshell.ts';
import { grille, lamp, skirt, trimmings, wheelOf } from './kit/features.ts';
import { FINE } from './kit/fine.ts';
import { FM, VM } from './kit/mats.ts';
import { Curve, mix, ramp, vault } from './kit/math.ts';
import { barProfile, mount, sweep, type WheelStyle } from './kit/parts.ts';
import type { Patch } from './kit/patch.ts';
import { caliper } from './kit/wheel-fine.ts';
import { cladding, rearDoors, SUV, SUV_LOOK, rails } from './suv.ts';

const BIG: CarDef = {
  ...SUV,
  crease: [[-2.35, 0.89], [-1.95, 0.925], [-1.43, 0.95], [-0.5, 0.968], [0.5, 0.985], [1.5, 1.0], [2.35, 1.0]],
  belt: [[-2.35, 1.06], [-1.4, 1.092], [-0.9, 1.1], [0, 1.11], [1, 1.122], [1.7, 1.132], [2.35, 1.14]],
  lower: [[-2.35, 1.0], [-2.2, 1.045], [-2.0, 1.072], [-1.6, 1.1], [-1.25, 1.12], [-1.0, 1.13], [0, 1.135], [2.35, 1.15]],
  crown: [[-2.35, 0.07], [-1.8, 0.06], [-1.0, 0.06], [2.35, 0.05]],
  screen: { a: [-1.24, 1.112], b: [-0.44, 1.615], sag: 0.018, bow: 0.28 },
  roof: vault([0.35, 1.708], [[-0.8, 8], [-0.3, 3.5], [0, 1.2], [0.35, 0], [1.2, -0.9], [1.8, -1.8], [2.2, -3], [2.4, -4]]), roofCrown: 0.045,
  nose: [[0.2, -2.2], [0.28, -2.262], [0.4, -2.312], [0.55, -2.343], [0.75, -2.35], [0.9, -2.345], [0.98, -2.318], [1.04, -2.24], [1.09, -2.06], [1.14, -1.75]],
  tail: [[0.2, 2.2], [0.3, 2.262], [0.42, 2.31], [0.52, 2.334], [0.535, 2.346], [0.6, 2.35], [0.65, 2.348], [0.668, 2.332], [0.695, 2.318], [0.8, 2.318], [0.95, 2.318], [1.1, 2.314], [1.25, 2.3], [1.4, 2.266], [1.52, 2.236], [1.6, 2.232], [1.66, 2.21], [1.76, 2.1]],
  noseBow: [0.1, 0.2], tailBow: [0.09, 0.16], cornerF: [0.3, 0.4], cornerR: [0.24, 0.3],
  relief: {
    top: (x, z) => 0.016 * ramp(0.6 + 0.03 * z, 0.52 + 0.03 * z, x) * ramp(-2.28, -2.0, z) * ramp(-1.1, -1.3, z),
    side: (z, y) => (z > 1.72 && y > 0.4 && y < 0.72 ? 0.011 * ramp(1.74, 2.1, z) * ramp(0.685, 0.655, y) * ramp(0.42, 0.56, y) : 0),
  },
};

/** Tall upright grille in black, slim lamps in two storeys beside it. */
function nose(b: Body, p: Patch, side: Side): void {
  const near = b.lod === 0, s = b.s, F = (l: V2[]) => b.front(l);
  if (b.lod === 2) p.region({ poly: F([[-0.1, 0.55], [0.46, 0.57], [0.5, 0.95], [-0.1, 0.96]]), mat: VM.gap });
  else {
    skirt(b, p, -0.05, s.uz(-1.8, 0.4), (u) => 0.41 + 0.02 * ramp(0.6, 1.2, u));
    grille(b, p, near ? [[0, 0.55], [0.36, 0.552], [0.45, 0.575], [0.505, 0.67], [0.525, 0.8], [0.522, 0.93], [0.49, 0.962], [0.3, 0.968], [0, 0.97]] : [[0, 0.55], [0.44, 0.57], [0.52, 0.8], [0.5, 0.96], [0, 0.968]],
      [0.6, 0.655, 0.71, 0.765, 0.82, 0.875, 0.925].map((y, i) => ({ y, h: 0.02, x: 0.415 + Math.min(i, 4) * 0.018, mat: i % 2 ? VM.gloss : VM.trim, in: 0.012 })), { depth: 0.055, wall: VM.gloss });
    if (near) {
      p.region({ poly: F([[-0.08, 0.265], [0.46, 0.265], [0.52, 0.3], [0.48, 0.36], [-0.08, 0.365]]), mat: VM.trim, inset: 0.012, wall: VM.gap });
      p.region({ poly: F([[0.6, 0.45], [0.8, 0.46], [0.83, 0.5], [0.825, 0.585], [0.64, 0.6], [0.6, 0.56]]), mat: VM.trim, inset: 0.034, wall: VM.gloss });
      p.region({ poly: F([[0.66, 0.51], [0.79, 0.518], [0.79, 0.54], [0.66, 0.532]]), mat: VM.lens, inset: 0.014, wall: VM.gap });
    }
  }
  const u0 = s.ux(0.555, 0.88), u1 = s.uz(-1.9, 0.88);
  lamp(b, p, side, {
    u0, u1, base: VM.housing, top: (_, t) => 0.956 - 0.012 * t, h: (t) => 0.135 - 0.05 * ramp(0.62, 1, t),
    glow: [{ t: [0.03, 0.93], f: [0.82, 0.95], mat: VM.head, n: 6 }, { t: [0.03, 0.6], f: [0.08, 0.18], mat: VM.head, n: 4 }, { t: [0.7, 0.9], f: [0.3, 0.56], mat: 'blink', n: 2 }],
    eyes: [[0.15, 0.5, 0.036], [0.36, 0.5, 0.036]], block: { t: [0.06, 0.6], f: [0.1, 0.9], mat: VM.head },
  });
}

/** Tailgate as steep as a wall, a standing lamp at each corner. */
function tail(b: Body, p: Patch, side: Side): void {
  const { lod, s } = b, near = lod === 0, R = (l: V2[]) => b.rear(l);
  if (lod < 2) skirt(b, p, s.uz(1.75, 0.4), s.uEnd + 0.06, (u) => 0.42 + 0.1 * ramp(s.uEnd - 1.02, s.uEnd - 0.74, u));
  if (lod < 2) rounds(b, p, true, 1.8, near ? [0.545, 0.652, 0.67, 0.695] : [0.66, 0.695]);
  const g: V2[] = [[-0.08, 1.19], [0.4, 1.19], [0.62, 1.196], [0.645, 1.225], [0.62, 1.46], [0.585, 1.5], [0.3, 1.506], [-0.08, 1.507]];
  if (near) { p.region({ poly: R(g), mat: VM.gloss }); p.region({ poly: R([[-0.08, 1.21], [0.4, 1.21], [0.6, 1.216], [0.618, 1.24], [0.595, 1.45], [0.565, 1.478], [0.3, 1.484], [-0.08, 1.485]]), mat: VM.glass }); }
  else p.region({ poly: R(lod === 1 ? [g[0]!, g[2]!, g[3]!, g[4]!, g[7]!] : [g[0]!, g[3]!, g[5]!, g[7]!]), mat: VM.glass });
  lamp(b, p, side, {
    u0: s.uz(2.14, 1.0), u1: s.ux(0.69, 1.0, true), base: near ? VM.red2 : VM.tail, top: () => 1.16, h: () => 0.36,
    glow: [{ t: [0.62, 0.9], f: [0.05, 0.95], mat: VM.tail, n: 2 }, { t: [0.1, 0.5], f: [0.55, 0.95], mat: VM.tail, n: 2 }, { t: [0.1, 0.5], f: [0.3, 0.5], mat: 'blink', n: 2 }, { t: [0.1, 0.5], f: [0.06, 0.24], mat: VM.back, n: 2 }],
    block: { t: [0.1, 1], f: [0, 1], mat: VM.tail },
  });
  if (!near) return;
  p.region({ poly: R([[-0.08, 1.548], [0.2, 1.547], [0.2, 1.561], [-0.08, 1.562]]), mat: VM.stop });
  p.region({ poly: R([[-0.08, 0.84], [0.2, 0.84], [0.235, 0.858], [0.25, 1.02], [0.21, 1.036], [-0.08, 1.036]]), mat: b.paint, inset: 0.024, wall: b.paint });
  p.region({ poly: R([[-0.08, 0.27], [0.42, 0.27], [0.46, 0.3], [0.42, 0.36], [-0.08, 0.365]]), mat: VM.trim });
  p.region({ poly: R([[0.58, 0.45], [0.79, 0.458], [0.8, 0.488], [0.58, 0.482]]), mat: VM.red2 });
  shut(p, R([[-0.08, 0.7], [0.4, 0.7], [0.62, 0.706], [0.665, 0.76], [0.668, 1.15]]));
}

const LOOK: Look = {
  ...SUV_LOOK, def: BIG, low: { chin: 0.25, tail: 0.28 },
  window: { frame: 0.05, rear: [[2.04, 0.06], [2.02, 0.4], [1.92, 1]], pillars: [[0.125, 0.085, 0.07], [1.04, 0.085, 0.02]], trim: VM.gloss },
  hood: { face: [[0, 0.985], [0.25, 0.985], [0.5, 0.982], [0.62, 0.985], [0.72, 0.99]], top: [[0.76, -2.02], [0.785, -1.7], [0.796, -1.4], [0.792, -1.2], [0.784, -1.1]] },
  screen: { pillar: 0.06, z0: -1.17, z1: -0.42, cowl: 0.08 },
  belt(b, p, side) {
    if (b.lod < 2) cladding(b, p, b.lod ? 0.045 : 0.038, 0.325); else p.region({ poly: b.side([[-1.9, 0.1], [1.85, 0.1], [1.85, 0.34], [-1.9, 0.34]]), mat: VM.trim });
    nose(b, p, side); tail(b, p, side);
  },
};
export const CHAUFFEUR_LOOK = LOOK;

/** 5.36 m long, 2.04 wide, 1.9 high; wheelbase 3.07. */
const zz = new Curve([[-2.6, -2.89], [-2.35, -2.63], [-1.43, -1.69], [-0.6, -0.74], [0.4, 0.42], [1.29, 1.38], [1.8, 2.05], [2.35, 2.71], [2.6, 3.0]], 0.1);
const full = ([x, y, z]: V3): V3 => [x * 1.085, y * 1.1, zz.at(z)];
export function chauffeur(lod: number): Geo {
  const g = new Geo(), b = buildBody(LOOK, lod, g), skin = g.idx.length;
  trimmings(b, g, {
    bent: full, body: VM.paint, reg: 'CTVN 604', mirror: { z: -0.78, y: 1.125, size: [0.215, 0.17, 0.13] }, handles: { z: [-0.05, 0.98], up: 0.036 },
    plateF: 0.47, plateR: 0.94, sink: 0.012, wipers: { z0: -1.17, bow: 0.28, x: [[-0.56, 0.33], [0, 0.71]], blade: [0.66, 0.53] }, fin: 1.8,
  });
  rails(b, g, -0.15, 1.95, 0.575, VM.gloss, 0.032);
  if (lod < 2) for (const s of [1, -1]) {
    // running board
    const x = b.s.flank(0, 0.33).p[0] + 0.035; g.use(VM.trim); sweep(g, [[s * x, 0.262, -0.93], [s * x, 0.262, 0.8]], [0, 1, 0], barProfile(0.13, 0.035, lod ? 0 : 0.008), {});
  }
  warp(g, full); if (lod < 2) rearDoors(g, b, skin, full, 0.56, [[1.04, 1.775], [1.1, 1.72], [1.107, 1.5], [1.11, 1.36], [1.118, 1.268]], false);
  const style: WheelStyle = { r: 0.405, w: 0.275, rim: 0.3, kind: 'five', dark: true }, w = wheelOf(style, lod), x = lod < 2 ? 0.866 : 0.89;
  if (FINE.on && !lod) pair(g, (q) => { for (const front of [true, false]) caliper(q, { ...b.d, zF: -1.69, zR: 1.38 }, style, x, front, FM.iron); });
  for (const s of [1, -1] as const) { mount(g, w, x, style.r, -1.69, s, true, style.r); mount(g, w, x, style.r, 1.38, s, false, style.r); }
  return g;
}
