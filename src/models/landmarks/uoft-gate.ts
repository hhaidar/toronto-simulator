/**
 * Gateway of the University at College Street, where King's College Road begins: two pylons of pale limestone beside the road, two screens round the corners behind them, posts of the same
 * stone that carry a beam of dark metal with the University's name and a trellis for climbers below it. Places after OpenStreetMap, form and heights after two photographs of early 2008,
 * measured against the people in them. The words cut into the pylons are left out.
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { Face, clean, lookFrom, rect, ringRect, sheet, slab, text } from './kit.ts';
import type { LandmarkDef } from './types.ts';

const OX = -304.6, OZ = 1012, m = defineMaterial, C = { stone: m('lm.gt.stone', { color: [0.7, 0.68, 0.635], rough: 0.88, tex: 'limestone' }), foot: m('lm.gt.foot', { color: [0.5, 0.48, 0.45], rough: 0.95, tex: 'granite' }), iron: m('lm.gt.iron', { color: [0.06, 0.065, 0.075], rough: 0.5, metal: 0.5 }), letter: m('lm.gt.letter', { color: [0.62, 0.6, 0.54], rough: 0.5, metal: 0.2 }) };
const TALL = 7.1, POST = 3.75;

/** A square post of blocks on a rough foot, its head bevelled like a low roof. */
function post(g: Geo, x: number, z: number, w: number, h: number, foot: number): void {
  const a = w / 2, b = a + 0.05, t = a - 0.16; g.use(C.foot); for (const f of Face.ring(ringRect(x - b, z - b, x + b, z + b))) { sheet(g, f, rect(0, 0, f.len, foot)); g.quad(f.p(0, foot, 0), f.p(f.len, foot, 0), f.p(f.len - 0.05, foot + 0.03, -0.05), f.p(0.05, foot + 0.03, -0.05)); }
  g.use(C.stone); for (const f of Face.ring(ringRect(x - a, z - a, x + a, z + a))) { sheet(g, f, rect(0, foot, f.len, h - 0.17)); g.quad(f.p(0, h - 0.17, 0), f.p(f.len, h - 0.17, 0), f.p(f.len - 0.16, h, -0.16), f.p(0.16, h, -0.16)); } g.cap(ringRect(x - t, z - t, x + t, z + t), h);
}

/** Beam and trellis between two posts; the name stands on the side that `f` looks from. */
function screen(g: Geo, hi: boolean, f: Face): void {
  const L = f.len, n = 7; g.use(C.iron); for (const s of [f, f.back()]) {
    sheet(g, s.sub(0, L, 0, 0.09), rect(0, 2.95, L, 3.4)); for (const v of [3.36, 2.92]) slab(g, s, 0, v, L, v + 0.06, 0, 0.13, 'lr'); for (const v of hi ? [2.56, 2.2] : [2.4]) slab(g, s, 0, v - 0.025, L, v + 0.025, 0, 0.025, 'lr');
    for (let i = 1; i < n; i++) if (hi || i % 2) slab(g, s, (L * i) / n - 0.025, 0.05, (L * i) / n + 0.025, 2.92, 0, 0.022, 'tb');
  }
  if (hi) text(g.use(C.letter), f, 'UNIVERSITY OF TORONTO', L / 2, 3.07, 0.2, { center: true, depth: 0.02, d: 0.112, track: 0.3 });
}

function build(hi: boolean): Geo {
  const g = new Geo(); for (const s of [-1, 1]) {
    const px = s < 0 ? -4.35 : 4.2, a = s < 0 ? -10.3 : 10.05, c = s < 0 ? -15.95 : 15.6, z0 = -0.25, z1 = 5.15; post(g, px, -0.2, 1.45, TALL, 0.95); for (const [u, z] of [[a, z0], [c, z0], [c, z1]] as const) post(g, u, z, 0.95, POST, 0.6);
    const h = 0.47; screen(g, hi, s < 0 ? Face.from(c + h, z0, a - h, z0) : Face.from(a + h, z0, c - h, z0)); screen(g, hi, s < 0 ? Face.from(c, z1 - h, c, z0 + h) : Face.from(c, z0 + h, c, z1 - h));
  } return clean(g);
}
const w = (x: number, z: number, h: number): number[] => [x - h, z - h, x - h, z + h, x + h, z + h, x + h, z - h];
export const uoftGate: LandmarkDef = {
  id: 'uoft-gate', name: 'University gate', blurb: 'Two tall posts of stone and a trellis with the name: here King\'s College Road leads up to the lawn.', x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(-300, 1028, -306, 1008),
  build: () => ({ geo: build(true), far: build(false), solid: [w(-308.95, 1011.8, 0.78), w(-300.4, 1011.8, 0.78), ...([[-314.9, 1011.75], [-320.55, 1011.75], [-320.55, 1017.15], [-294.55, 1011.75], [-289, 1011.75], [-289, 1017.15]] as const).map(([x, z]) => w(x, z, 0.5)), [-320.6, 1012.2, -320.6, 1016.7, -320.5, 1016.7, -320.5, 1012.2], [-289.05, 1012.2, -289.05, 1016.7, -288.95, 1016.7, -288.95, 1012.2], [-320.1, 1011.7, -320.1, 1011.8, -315.4, 1011.8, -315.4, 1011.7], [-294.1, 1011.7, -294.1, 1011.8, -289.5, 1011.8, -289.5, 1011.7]] }),
};
