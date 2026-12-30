/** The three towers of the Distillery District: Pure Spirit over its wedge of red brick, Clear Spirit whose floors are folded so that the crease wanders round the house, Gooderham with its wavy balconies over two old tank houses. Outlines and storeys from the city's survey. */
import type { V2 } from '../../core/geo.ts';
import type { RGB } from '../../shared/city-types.ts';
import { beam, Face, lookFrom, ringOffset, ringRect, slab } from './kit.ts';
import { decks, EK, from, near, sign, threefold } from './east-kit.ts';
import { FacadeStyle, rec } from './facade.ts';
import { GL } from './mats.ts';
import type { LandmarkDef } from './types.ts';

const RED: RGB = [142, 78, 62], TRIM: RGB = [168, 158, 142], PALE: RGB = [206, 209, 210], SMOKE: RGB = [92, 108, 116];
const S = 0.8, up = (r: number[]): number[] => r.map((v, i) => (i % 2 ? v - S : v));

// ---------------------------------------------------------------- Pure Spirit

const WEDGE = up([-2747.3, 4428.1, -2663.4, 4462.1, -2663.3, 4459, -2599.2, 4457.4, -2599.9, 4421.3, -2653.7, 4422.9, -2653.6, 4426.9, -2660.2, 4427.1, -2660.2, 4425.7]), BAR = up([-2652.2, 4430.9, -2651.7, 4450.8, -2603.5, 4449.5, -2604, 4429.7]), PURE = up([-2669.7, 4427.3, -2669.7, 4428.9, -2679.7, 4429.3, -2679.1, 4451.4, -2669.1, 4451.3, -2669, 4452.9, -2651.8, 4452.4, -2652.1, 4433.7, -2653.5, 4433.7, -2653.7, 4427]);
export const pureSpirit: LandmarkDef = {
  id: 'pure-spirit', name: 'Pure Spirit', blurb: 'Glass tower of 2009 on a wedge of red brick between Mill Street and Distillery Lane.', x: -2664, z: 4440, yaw: 0, clear: [WEDGE, PURE, BAR], view: lookFrom(-2766, 4416, -2690, 4436),
  build: () => { const glass = { wall: PALE, glass: SMOKE, trim: PALE, use: 1 as const, floorH: 3.3, bayW: 3.1 }; const at = from(-2664, 4440), m = threefold((g, hi) => { const f = Face.from(...(at(-2664, 4424.9, -2672, 4424.6) as [number, number, number, number])); g.use(EK.black); slab(g, f, 0, 3.6, f.len, 3.85, 0, 2.2); sign(g, hi, f, f.len / 2, 4.1, 'PURE SPIRIT', 0.5, { face: EK.cream, d: 0.06 }); }); return { geo: m.geo, far: m.far, pieces: near('pure-spirit', m.fine), buildings: [
    rec(WEDGE, 0, 18.6, FacadeStyle.BrickWarehouse, { name: 'Pure Spirit', wall: RED, glass: [66, 74, 78], trim: TRIM, floorH: 3.35, groundH: 5.1, bayW: 4.3, use: 1, frontage: [0, 2, 4] }), rec(BAR, 18.6, 27.9, FacadeStyle.GlassCondo, { ...glass, skin: { bal: 'ring', guard: 'clear', slab: 'white', band: 0.3, deep: 1.5, gloss: 3, mull: 'thin', share: 0.1, panel: 'tone' } }),
    rec(PURE, 18.6, 99.9, FacadeStyle.GlassCondo, { ...glass, floorH: 3.13, skin: { bal: 'corners', guard: 'clear', slab: 'white', band: 0.3, deep: 1.6, gloss: 3, mull: 'thin', share: 0.12, lay: 'columns', panel: 'tone', tone: [150, 158, 162], plant: 'top' } }), rec(up([-2669, 4436.9, -2668.9, 4452, -2652, 4451.6, -2652.4, 4434.2, -2661, 4434.2, -2661, 4436.9]), 99.9, 103.7, FacadeStyle.Mechanical, { wall: [150, 154, 156], tier: 2 }),
  ], solid: [WEDGE] }; },
};

// ---------------------------------------------------------------- Clear Spirit

const CX = -2437, CZ = 4504, cs = from(CX, CZ + S), CORE = up([-2447.9, 4507, -2450, 4534.4, -2425.9, 4536.2, -2423.8, 4508.7]), BASE = up([-2451.5, 4469.6, -2450.6, 4536.6, -2429.1, 4536.3, -2430, 4469.3]);
/** Outline of the floor at height y: four corners that stand out, and on every side a bend that moves on from storey to storey. */
function crease(y: number): number[] {
  const c = cs(-2450, 4504.6, -2452.4, 4535.9, -2424.6, 4538.6, -2421.4, 4507.2), s = 0.05 + Math.abs(y - 47) * 0.0084, o: number[] = []; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, a: V2 = [c[i * 2]!, c[i * 2 + 1]!], b: V2 = [c[j * 2]!, c[j * 2 + 1]!], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = 1 - s; o.push(...a, a[0] + (b[0] - a[0]) * t + ((b[1] - a[1]) / L) * 0.8, a[1] + (b[1] - a[1]) * t - ((b[0] - a[0]) / L) * 0.8); } return o;
}
export const clearSpirit: LandmarkDef = {
  id: 'clear-spirit', name: 'Clear Spirit', blurb: 'Forty storeys whose balconies zigzag: every floor is folded a little further round the tower than the one below.', x: CX, z: CZ, yaw: 0, clear: [up([-2453, 4468, -2459, 4498, -2459, 4539, -2420, 4540, -2420, 4506, -2428, 4506, -2428, 4468])], view: lookFrom(-2492, 4464, -2440, 4515),
  build: () => {
    const core = CORE.map((v, i) => v - (i % 2 ? CZ : CX)), m = threefold((g, hi) => {
      decks(g, hi, core, 36, 19.8, 2.94, (k) => crease(19.8 + k * 2.94), (k) => ((k >> 1) % 2 ? EK.frit : GL.rail), EK.concrete);
      // the lowest floor rests on splayed columns over the brick base
      const c = cs(-2448.8, 4508.6, -2450.6, 4533, -2427.4, 4534.8, -2425.4, 4510.2), f = cs(-2444, 4513, -2445, 4530, -2431, 4531, -2430.6, 4514); g.use(EK.concrete); for (let i = 0; i < 4; i++) for (const d of [-1, 1]) { const j = (i + (d > 0 ? 1 : 3)) % 4, k = 0.16, x = c[i * 2]! + (c[j * 2]! - c[i * 2]!) * k, z = c[i * 2 + 1]! + (c[j * 2 + 1]! - c[i * 2 + 1]!) * k; beam(g, [f[i * 2]! + (x - f[i * 2]!) * 0.35, 14.3, f[i * 2 + 1]! + (z - f[i * 2 + 1]!) * 0.35], [x, 19.6, z], 0.55, 0.55); }
      // glass roof beside the base
      const r = Face.from(...(cs(-2457.5, 4498, -2457.5, 4537) as [number, number, number, number])); g.use(EK.black); slab(g, r, 0, 5.45, r.len, 5.62, -6.6, 0, ''); g.quad(r.p(r.len, 5.45, -6.6), r.p(0, 5.45, -6.6), r.p(0, 5.62, -6.6), r.p(r.len, 5.62, -6.6)); g.use(GL.rail); g.quad(r.p(0.3, 5.635, -0.3), r.p(r.len - 0.3, 5.635, -0.3), r.p(r.len - 0.3, 5.635, -6.3), r.p(0.3, 5.635, -6.3)); if (hi) { g.use(EK.black); for (let i = 0; i <= 5; i++) { const p = r.p(0.5 + ((r.len - 1) * i) / 5, 0, -0.5); g.box(p[0], 2.8, p[2], 0.18, 5.4, 0.18, 'yY'); } }
    });
    return { geo: m.geo, far: m.far, buildings: [
      rec(BASE, 0, 14.45, FacadeStyle.BrickWarehouse, { name: 'Clear Spirit', wall: RED, glass: [58, 66, 70], trim: TRIM, floorH: 3.55, groundH: 3.8, bayW: 4.2, use: 3, frontage: [0, 2, 3] }), rec(ringOffset(CORE, -3.4), 14.45, 19.8, FacadeStyle.GlassCurtain, { glass: SMOKE, trim: [70, 74, 78], floorH: 5.3, bayW: 2, use: 1 }),
      rec(CORE, 19.8, 125.6, FacadeStyle.GlassCondo, { wall: PALE, glass: [96, 114, 124], trim: PALE, floorH: 2.94, groundH: 2.94, bayW: 1.6, use: 1, skin: { bal: 'none', guard: 'none', slab: 'white', band: 0.16, mull: 'thin', gloss: 3, share: 0 } }), rec(up([-2446, 4511, -2446.6, 4529, -2428.4, 4529.6, -2428, 4511.6]), 125.6, 135.7, FacadeStyle.Mechanical, { wall: [168, 171, 172], tier: 2 }),
    ], solid: [BASE], loose: [0, 1, 2, 3, 4, 5].map((i) => [-2457, 4498.5 - S + i * 7.6, 0.25] as [number, number, number]) };
  },
};

// ---------------------------------------------------------------- Gooderham

const GX = -2383, GZ = 4489, gs = from(GX, GZ + S), GCORE = up([-2396.4, 4476.2, -2395.8, 4503.4, -2368.7, 4502.8, -2369.4, 4475.5]), GLASS = up([-2412.3, 4472, -2412.8, 4482.3, -2396.8, 4483.3, -2396.5, 4494.3, -2415.2, 4493.2, -2415.9, 4503.6, -2367.5, 4506.6, -2367, 4497.6, -2368.4, 4497.4, -2368.7, 4483.6, -2366.4, 4483.6, -2366.1, 4474.6]);
const WAVE = (t: number): number[] => gs(-2398.5, 4474.1, -2398.5, 4487 + t, -2397.2, 4496 + t, -2398, 4505.5, -2385 + t, 4505.4, -2376 + t, 4504.2, -2366.6, 4504.9, -2366.7, 4492 - t, -2367.9, 4483 - t, -2367.2, 4473.6, -2380.1 - t, 4473.6, -2389.1 - t, 4474.9);
export const gooderhamTower: LandmarkDef = {
  id: 'gooderham-tower', name: 'Gooderham', blurb: 'Thirty-five storeys with balconies all round, set down on two tank houses of 1889.', x: GX, z: GZ, yaw: 0, clear: [ringRect(-2421.5, 4467, -2361.5, 4511)], view: lookFrom(-2346, 4452, GX, GZ),
  build: () => { const core = GCORE.map((v, i) => v - (i % 2 ? GZ : GX)), m = threefold((g, hi) => decks(g, hi, core, 34, 13.4, 2.93, (k) => WAVE(k % 2 ? 0.9 : -0.9), (k) => (k % 2 ? EK.frit : GL.rail), EK.concrete)); return { geo: m.geo, far: m.far, buildings: [
    rec(GLASS, 5.1, 13.4, FacadeStyle.GlassCurtain, { name: 'Gooderham', glass: SMOKE, trim: [64, 68, 72], floorH: 3.4, bayW: 1.8, use: 1 }), rec(GCORE, 13.4, 111.9, FacadeStyle.GlassCondo, { wall: PALE, glass: [92, 110, 120], trim: PALE, floorH: 2.93, groundH: 2.93, bayW: 1.6, use: 1, skin: { bal: 'none', guard: 'none', slab: 'white', band: 0.16, mull: 'thin', gloss: 3, share: 0 } }), rec(up([-2392.7, 4479.6, -2392.4, 4499.8, -2372.3, 4499.4, -2372.6, 4479.2]), 111.9, 121.8, FacadeStyle.Mechanical, { wall: [168, 171, 172], tier: 2 }),
  ], solid: [] }; },
};
