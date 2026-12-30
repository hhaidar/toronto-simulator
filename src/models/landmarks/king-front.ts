/**
 * Between King and Front Street west of Parliament Street: the Globe and Mail Centre whose glass blocks are pushed against each other like a stack of papers, the software house with a wing for a roof, the brick block where the Toronto Sun was printed;
 * the fire station beside it, the church of 1871 on Queen Street that is a hall for weddings today, and the three bent slabs of Moss Park. Outlines and heights from the survey, storey by storey.
 */
import type { Geo, V2 } from '../../core/geo.ts';
import type { BuildingRec, RGB } from '../../shared/city-types.ts';
import { beam, Face, lookFrom, rect, ringRect, slab, worldRing } from './kit.ts';
import { bands, buttress, CH, coping, corbels, door, type Dress, type Hole, oct, pierced, plinth, rose, win } from './church-kit.ts';
import { bayDoor, BRICK, cube, EK, flatRoof, from, front, gableRoof, near, type Open, panes, row, sign, small, threefold, wide } from './east-kit.ts';
import { FacadeStyle, rec } from './facade.ts';
import { GL } from './mats.ts';
import type { LandmarkDef } from './types.ts';

const lobby = (): number => GL.lobby;

// ---------------------------------------------------------------- Globe and Mail Centre

/** Corner block with a wing to the south: west, north, east, where it steps, west of the wing, south. */
const ell = (w: number, n: number, e: number, s: number, w2: number, s2: number): number[] => [w, n, w, s, w2, s, w2, s2, e, s2, e, n];
const PAPERS: [ring: number[], y0: number, y1: number, tint: 'clear' | 'light' | 'dark'][] = [
  [ell(-2952.6, 4173.2, -2899.8, 4215.6, -2931.4, 4242), 0, 8.2, 'clear'], [ell(-2953.5, 4169, -2898.6, 4216.4, -2931.9, 4243.2), 8.2, 16.6, 'dark'], [[-2953.5, 4168.6, -2953.2, 4190.3, -2950.5, 4190.3, -2950.3, 4216.4, -2932.3, 4216.4, -2931.8, 4245, -2900.4, 4244.5, -2901.2, 4175.2, -2911.7, 4175.2, -2911.9, 4168.6], 16.6, 24.9, 'light'], [ell(-2943.4, 4175.4, -2901, 4216.3, -2932, 4244.6), 24.9, 29.1, 'clear'],
  [ell(-2945.7, 4177.5, -2898.6, 4215.7, -2931.9, 4242.4), 29.1, 45.8, 'dark'], [ell(-2944.7, 4176.6, -2899.6, 4215.9, -2932, 4243.4), 45.8, 54.1, 'light'], [ell(-2943.5, 4175.1, -2901, 4216.3, -2932.1, 4245), 54.1, 62.6, 'dark'], [ell(-2945.7, 4177.4, -2898.4, 4215.7, -2931.9, 4242.6), 62.6, 71.5, 'light'], [ell(-2943.3, 4182.6, -2900.8, 4216.2, -2932, 4233.6), 71.5, 77.7, 'dark'], [[-2936.5, 4186.8, -2936.2, 4215.7, -2932.3, 4215.7, -2932.1, 4227.5, -2898.2, 4227.2, -2898.8, 4186.4], 77.7, 86, 'light'],
];
const GX = -2920, GZ = 4206, KING = [-2898.4, 4168.4, -2898.4, 4206.4, -2880.9, 4206.4, -2880.9, 4168.4], ANNEX = [-2898.5, 4221, -2898.5, 4249, -2880.6, 4248.8, -2880.8, 4221];
export const globeAndMail: LandmarkDef = {
  id: 'globe-and-mail-centre', name: 'Globe and Mail Centre', blurb: 'Seventeen storeys in ten blocks, each pushed a little against the one below, clear glass above dark. The newspaper moved in at the end of 2016.', x: GX, z: GZ, yaw: 0, clear: [[-2955.6, 4166, -2955.6, 4192, -2952, 4218, -2934, 4218, -2934, 4251.5, -2878.4, 4251.5, -2878.4, 4166]], view: lookFrom(-2950, 4157, -2922, 4192),
  build: () => {
    const tint = { clear: { glass: [120, 138, 146] as RGB, gloss: 1 }, light: { glass: [148, 168, 180] as RGB, gloss: 6 }, dark: { glass: [58, 66, 72] as RGB, gloss: 4 } };
    const buildings: BuildingRec[] = PAPERS.map(([r, a, b, t]) => rec(r, a, b, FacadeStyle.GlassCurtain, { name: 'Globe and Mail Centre', wall: t === 'dark' ? [52, 56, 60] : [176, 182, 186], glass: tint[t].glass, trim: t === 'dark' ? [40, 43, 46] : [170, 176, 180], floorH: 4.15, groundH: a ? 4.15 : 8.2, bayW: 1.5, use: 0, skin: { mull: 'thin', gloss: tint[t].gloss, spandrel: 0.14 } }));
    buildings.push(rec([-2930, 4192, -2930, 4212, -2906, 4212, -2906, 4192], 86, 90, FacadeStyle.Mechanical, { wall: [120, 126, 130], tier: 2 }), rec(KING, 0, 17, FacadeStyle.BrickVictorian, { wall: [134, 72, 54], glass: [60, 66, 70], trim: [196, 184, 160], floorH: 4, groundH: 4.6, bayW: 3.4, use: 0 }), rec(ANNEX, 0, 13.1, FacadeStyle.GlassCurtain, { wall: [150, 154, 156], glass: [96, 110, 118], trim: [70, 74, 78], floorH: 4.2, groundH: 4.6, bayW: 1.5, use: 0 }));
    const m = threefold((g, hi) => { const n = Face.from(-2899.8 - GX, 4169 - GZ, -2953.5 - GX, 4169 - GZ), w = n.len; cube(g, n, 14, 4.7, w - 14, 4.95, -4.15, 1.2, EK.zinc); for (let i = 0; i < 6; i++) { const p = n.p(6 + (i * (w - 12)) / 5, 0, -1); g.use(EK.zinc); g.box(p[0], 4.1, p[2], 0.7, 8.2, 0.7, 'yY'); } sign(g, hi, n, w / 2, 9.2, 'THE GLOBE AND MAIL', 1.15, { face: EK.white, cut: 'roman', d: 0.12, depth: 0.08 }); });
    return { geo: m.geo, far: m.far, pieces: near('globe-and-mail-centre', m.fine), buildings, solid: [], loose: [0, 1, 2, 3, 4, 5].map((i) => [-2905.8 - (i * 41.7) / 5, 4170, 0.45] as [number, number, number]) };
  },
};

// ---------------------------------------------------------------- SAS

const AX = -2980.4, AZ = 4130.6, AR = [-3002.1, 4112.6, -3001.9, 4148.4, -2958.5, 4148.4, -2958.6, 4119.2, -2982.6, 4119.2, -2982.6, 4112.4];
export const sasBuilding: LandmarkDef = {
  id: 'sas-canada', name: '280 King Street East', blurb: 'Eight storeys of 2005 for a software company, under a roof bent like a wing.', x: AX, z: AZ, yaw: 0, clear: [[-3004.5, 4109.5, -3004.5, 4151, -2956.4, 4151, -2956.4, 4116.6, -2981, 4116.6, -2981, 4109.5]], view: lookFrom(-3024, 4166, -2984, 4132),
  build: () => {
    const m = threefold((g, hi) => {
      const x0 = -21.6, x1 = 21.4, n = hi ? 9 : 3, at = (t: number): V2 => [-13.6 + 24.6 * t, 37.1 + 1.9 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.06)) - 0.8 * t]; g.use(EK.zinc); for (let i = 0; i < n; i++) { const [za, ya] = at(i / n), [zb, yb] = at((i + 1) / n), T = 0.35; g.quad([x0, ya, za], [x0, yb, zb], [x1, yb, zb], [x1, ya, za]); g.quad([x0, yb - T, zb], [x0, ya - T, za], [x1, ya - T, za], [x1, yb - T, zb]); g.quad([x0, ya - T, za], [x0, yb - T, zb], [x0, yb, zb], [x0, ya, za]); g.quad([x1, yb - T, zb], [x1, ya - T, za], [x1, ya, za], [x1, yb, zb]); if (!i) g.quad([x1, ya - T, za], [x0, ya - T, za], [x0, ya, za], [x1, ya, za]); if (i === n - 1) g.quad([x0, yb - T, zb], [x1, yb - T, zb], [x1, yb, zb], [x0, yb, zb]); }
      g.use(GL.cool); g.cylinder([0, 29.3, 8.8], [0, 39.1, 8.8], 5.9, 5.9, hi ? 20 : 8, false); g.use(EK.zinc); g.cylinder([0, 39.1, 8.8], [0, 39.4, 8.8], 6.1, 6.1, hi ? 20 : 8, true); const s = Face.from(-2982.6 - AX, 4112.4 - AZ, -3002.1 - AX, 4112.6 - AZ); cube(g, s, 3, 4.4, 16, 4.65, -0.1, 1.8, EK.zinc, 'k'); sign(g, hi, s, s.len / 2, 4.75, 'SAS', 0.9, { face: EK.white, cut: 'sans', d: 1.7, depth: 0.06 });
    }), o = { name: '280 King Street East', wall: [168, 172, 174] as RGB, glass: [108, 126, 134] as RGB, trim: [150, 155, 158] as RGB, floorH: 4.15, groundH: 4.6, bayW: 1.6, use: 0 as const, skin: { mull: 'normal' as const, gloss: 4, spandrel: 0.32 } };
    return { geo: m.geo, far: m.far, pieces: near('sas-canada', m.fine), buildings: [rec(AR, 0, 29.3, FacadeStyle.GlassCurtain, o), rec([-2999, 4113, -2998.9, 4144, -2961.6, 4144, -2961.5, 4119.2, -2982.6, 4119.2, -2982.6, 4112.8], 29.3, 32.9, FacadeStyle.GlassCurtain, o), rec([-2999.2, 4119.4, -2999.1, 4141, -2961.4, 4141, -2961.5, 4119.4], 32.9, 37, FacadeStyle.GlassCurtain, o)], solid: [] };
  },
};

// ---------------------------------------------------------------- Toronto Sun

const SX = -3008, SZ = 4210, s = from(SX, SZ), PRESS = [-3083.3, 4173.4, -3083.1, 4224.1, -3006.6, 4223.6, -3006.8, 4178.1, -3009.3, 4178.1, -3013, 4181.8, -3018.2, 4181.8, -3021.9, 4178.2, -3021.9, 4173, -3024.4, 4173, -3024.4, 4169.3, -3071.3, 4169.6, -3071.2, 4172.8, -3074.4, 4169.6, -3079.7, 4169.7], GLASS = [-3077.6, 4177, -3076.8, 4224, -3014, 4223.4, -3014.2, 4193.9, -3012.4, 4193.9, -3012.4, 4181.8, -3018.2, 4181.8, -3021.9, 4178.2, -3021.9, 4173.3, -3026.3, 4173.6, -3030.4, 4175, -3067.2, 4175.4, -3071.3, 4174.2, -3073.6, 4174.1, -3075.8, 4174.8], NEWS = [-3006.9, 4169.2, -3006.8, 4190.6, -2961.1, 4190.3, -2961.2, 4168.9], SHOPS = [-3011.2, 4223.6, -3011.1, 4249.4, -2933.4, 4248.9, -2933.5, 4230, -2949.8, 4230.1, -2949.9, 4217.5, -2961, 4217.6, -2961.1, 4190.3, -3006.8, 4190.6, -3006.6, 4223.6], WALK = [-3083, 4224.1, -3083, 4230.4, -3011.2, 4229.8, -3011.2, 4223.6];
function shops(g: Geo, hi: boolean): void {
  // Front Street: a row of shop fronts under one flat roof, names as plain letters
  const f = Face.from(...(s(-3011.1, 4249.4, -2933.4, 4248.9) as [number, number, number, number])), L = f.len, names: [string, number, number, number][] = [['NO FRILLS', 0.02, EK.gold, EK.black], ['DOLLARAMA', 0.32, EK.green, EK.gold], ['LCBO', 0.57, EK.white, EK.green], ['CIBC', 0.8, EK.red, EK.white]]; cube(g, f, 0, 4.4, L, 4.65, -0.05, 1.9, EK.zinc, 'k'); names.forEach(([t, a, board, face], i) => { const u0 = a * L + 0.4, u1 = (names[i + 1]?.[1] ?? 0.99) * L - 0.8, m = (u0 + u1) / 2; panesAt(g, hi, f, u0, u1); g.use(board); slab(g, f, m - 5.4, 5.1, m + 5.4, 6.7, 0, 0.16); sign(g, hi, f, m, 5.42, t, 0.95, { face, cut: 'black', d: 0.17 }); });
  // King Street: the old entrance, set back between two slanting walls
  const n = Face.from(...(s(-3006.8, 4181.8, -3022, 4181.8) as [number, number, number, number])); panes(g, hi, n.sub(0, n.len, 0, 0.1), 3.9, 0.17, 9.1, 9.2, 4, 3, { frame: EK.iron, glass: lobby, deep: 0.05, out: 0.08, bar: 0.1 }); cube(g, n, 3, 3.4, 10, 3.7, 0, 3, EK.black, 'k'); const e = Face.from(...(s(-2961.2, 4168.9, -3006.9, 4169.2) as [number, number, number, number])); sign(g, hi, e, e.len / 2, 4.6, 'GEORGE BROWN COLLEGE', 0.75, { face: EK.white, cut: 'sans', d: 0.04 });
}
function panesAt(g: Geo, hi: boolean, f: Face, u0: number, u1: number): void { panes(g, hi, f.sub(0, f.len, 0, 0.1), u0, 0.17, u1, 4.2, Math.round((u1 - u0) / 1.9), 1, { frame: EK.iron, glass: lobby, deep: 0.05, bar: 0.1 }); for (const u of [u0, u1 - 0.14]) cube(g, f, u, 0, u + 0.14, 4.4, 0, 0.12, EK.iron, 'bk'); }
export const torontoSun: LandmarkDef = {
  id: 'toronto-sun-building', name: 'Toronto Sun Building', blurb: 'Brick block of 1975 where the Toronto Sun was written and printed. In 2012 three storeys of glass were set on its low western half; shops moved in towards Front Street.', x: SX, z: SZ, yaw: 0, clear: [[-3085.8, 4166.6, -3085.8, 4233.4, -3013, 4233.4, -3013, 4251.6, -2933.2, 4251.6, -2933.2, 4218.4, -2952.4, 4218.4, -2952.4, 4192.4, -2956, 4192.4, -2956, 4166.6]], view: lookFrom(-3096, 4152, -3050, 4184),
  build: () => { const m = threefold(shops), B: RGB = [132, 70, 54], o = { wall: B, glass: [64, 74, 80] as RGB, trim: [96, 52, 42] as RGB, floorH: 4.4, bayW: 4.6, use: 0 as const, skin: { win: [0.72, 1.3] as [number, number] } }; return { geo: m.geo, far: m.far, pieces: near('toronto-sun-building', m.fine), buildings: [
    rec(PRESS, 0, 13.7, FacadeStyle.BrickWarehouse, { ...o, name: 'Toronto Sun Building', groundH: 5 }), rec(GLASS, 13.7, 26.6, FacadeStyle.GlassCurtain, { wall: [150, 156, 160], glass: [112, 132, 142], trim: [196, 200, 202], floorH: 4.25, bayW: 1.5, use: 0, skin: { mull: 'thin', gloss: 4, spandrel: 0.16, fins: [0.45, 1] } }), rec(NEWS, 0, 26.9, FacadeStyle.BrickWarehouse, { ...o, groundH: 5.2 }), rec(SHOPS, 0, 9.8, FacadeStyle.BrickWarehouse, { ...o, groundH: 5 }), rec(WALK, 0, 5.2, FacadeStyle.BrickWarehouse, { ...o, groundH: 5 }),
    rec([-3025, 4184.4, -3024.9, 4220.4, -3015.4, 4220.3, -3015.5, 4184.4], 26.6, 30, FacadeStyle.Mechanical, { wall: [150, 154, 156], tier: 2 }), rec([-2988.8, 4196, -2988.8, 4213.6, -2970.9, 4213.6, -2970.9, 4196], 9.8, 14.6, FacadeStyle.Mechanical, { wall: B, tier: 2 }), rec([-2988.7, 4221, -2988.7, 4238, -2970.6, 4238, -2970.6, 4221], 9.8, 14.6, FacadeStyle.Mechanical, { wall: B, tier: 2 }),
  ], solid: [] }; },
};

// ---------------------------------------------------------------- fire station 333

const FX = -3063, FZ = 4295.3, f3 = from(FX, FZ), HALL = f3(-3078.3, 4285.2, -3078, 4305.7, -3047.7, 4305.3, -3048, 4284.9), F3 = worldRing(FX, FZ, 0);
function station(g: Geo, hi: boolean): void {
  const F = Face.ring(HALL) as [Face, Face, Face, Face], n = F[3], C = { ...BRICK, wall: EK.sooty, frame: EK.iron, sill: EK.concrete, head: EK.concrete }, doors = [4.2, 9.6, 15, 20.4], w: Omit<Open, 'u'> = { w: 3.6, v0: 6.7, v1: 8.5, panes: [3, 1], head: 0 }; front(g, hi, n, 0, 10.3, [...doors.map((u): Open => ({ u, w: 4.3, v0: 0.02, v1: 4.5, fill: 'void', depth: 0.45, sill: false, head: 0 })), { u: 25.6, w: 2.4, v0: 0.17, v1: 2.7, fill: 'glazed', head: 0 }, ...doors.map((u) => ({ ...w, u })), { ...w, u: 25.8 }], C); for (const u of doors) bayDoor(g, hi, n, u - 2.15, u + 2.15, 4.5, hi ? 0.45 : -0.03, EK.red); for (const i of [0, 1, 2]) front(g, hi, F[i]!, 0, 10.3, [...row(4, 3.2, F[i]!.len - 3.2, { ...w, w: 2.6 }), ...row(4, 3.2, F[i]!.len - 3.2, { ...w, w: 2.6, v0: 1.2, v1: 3.2 })], C);
  g.use(EK.concrete); slab(g, n, 0, 4.75, n.len, 5.6, 0, 0.18); flatRoof(g, HALL, 9.9, 0.4, 0.3, EK.sooty, EK.concrete); g.use(EK.sooty); g.box(6, 11.2, 2, 9, 2.4, 7, 'y'); sign(g, hi, n, n.len / 2, 4.95, 'TORONTO FIRE STATION 333', 0.46, { face: EK.red, cut: 'sans', d: 0.2 });
}
export const fireStation333: LandmarkDef = {
  id: 'fire-station-333', name: 'Fire Station 333', blurb: 'Fire hall of 1970 on Front Street.', x: FX, z: FZ, yaw: 0, clear: wide([HALL], F3, 2), view: lookFrom(-3044, 4262, FX, FZ),
  build: () => { const m = threefold(station); return { geo: m.geo, far: m.far, pieces: near('fire-station-333', m.fine), solid: [F3(HALL)] }; },
};

// ---------------------------------------------------------------- Church at Berkeley

const BX = -2892.8, BZ = 3812.3, HW = 8.8, HL = 14.2, EAVE = 8.7, TOP = 15.9, T: Dress = { wall: CH.red, trim: CH.stone, roof: CH.slate, metal: CH.lead, frame: CH.oak };
function berkeley(g: Geo, hi: boolean): void {
  const q = small(g), F = Face.ring(ringRect(-HW, -HL, HW, HL)) as [Face, Face, Face, Face], pitch = (HL * 2 - 1.6) / 6; for (const i of [0, 2]) { const f = F[i]!; pierced(g, f, hi, T, rect(0, 0, f.len, EAVE), Array.from({ length: 6 }, (_, k) => win(0.8 + pitch * (k + 0.5), 1.5, 2.4, 5.4, { lights: 2, glass: CH.amber }))); plinth(g, f, 0, f.len, 0.9, CH.stone, 0.12); for (let k = 0; k <= 6; k++) buttress(g, f, 0.8 + pitch * k - 0.34, 0.8 + pitch * k + 0.34, 0, [{ y: 3.4, p: 0.7, slope: 0.5 }, { y: 6.8, p: 0.4, slope: 0.6 }], T, hi); if (hi) { q.use(CH.stone); corbels(q, f, 0.2, f.len - 0.2, EAVE - 0.4, 0.6, CH.red, { d: 0.14, h: 0.3 }); } }
  // Queen Street front: a gable between two buttresses that end in eight-sided turrets, lower shoulders beside it
  const n = F[3], L = n.len, m = L / 2, a = m - 4.5, b = m + 4.5, shape: V2[] = [[0, 0], [L, 0], [L, EAVE + 0.8], [b, EAVE + 3.4], [b, 10.6], [m, 17.2], [a, 10.6], [a, EAVE + 3.4], [0, EAVE + 0.8]], leaf = { k: 1, sill: 0.46, leaves: 2, door: CH.oak, head: 'glass' as const, panes: false, label: 0.2 }; const holes: Hole[] = [door(m, 1.9, 2.75, { ...leaf, orders: 2 }), door(m - 2.95, 1.35, 2.5, leaf), door(m + 2.95, 1.35, 2.5, leaf), win(m - 2, 1.25, 6.3, 8.7, { lights: 1, glass: CH.blue }), win(m, 1.7, 6.3, 9.1, { lights: 2, glass: CH.ruby }), win(m + 2, 1.25, 6.3, 8.7, { lights: 1, glass: CH.blue }), rose(m, 12.4, 1.15, { spokes: 6, ring: 0.26 }), win(2.1, 1.35, 2.6, 5.2, { lights: 2, glass: CH.amber }), win(L - 2.1, 1.35, 2.6, 5.2, { lights: 2, glass: CH.amber })];
  pierced(g, n, hi, T, shape, holes); g.use(CH.red); { const k = n.back(-0.5); pierced(g, k, false, T, [[0, EAVE - 0.5], [L, EAVE - 0.5], ...shape.slice(2)], []); g.use(CH.red); g.quad(n.p(0, EAVE - 0.5, -0.5), n.p(0, EAVE - 0.5, 0), n.p(0, EAVE + 1.02, 0), n.p(0, EAVE + 1.02, -0.5)); g.quad(n.p(L, EAVE - 0.5, 0), n.p(L, EAVE - 0.5, -0.5), n.p(L, EAVE + 1.02, -0.5), n.p(L, EAVE + 1.02, 0)); } for (const [u0, v0, um, v1, u1] of [[a - 0.1, 10.6, m, 17.25, b + 0.1]] as const) coping(g, n, u0, v0, um, v1, u1, CH.stone, { w: 0.62, t: 0.24, d: 0.06 }); for (const [p, r] of [[[0, EAVE + 0.84], [a, EAVE + 3.44]], [[L, EAVE + 0.84], [b, EAVE + 3.44]]] as [V2, V2][]) { const s0 = p[0] < r[0] ? p : r, s1 = p[0] < r[0] ? r : p; g.use(CH.stone); beam(g, n.p(s0[0], s0[1] + 0.07, -0.25), n.p(s1[0], s1[1] + 0.07, -0.25), 0.62, 0.2, [n.nx * 0.001, 1, n.nz * 0.001]); }
  for (const u of [a, b]) { buttress(g, n, u - 0.55, u + 0.55, 0, [{ y: 5.2, p: 0.95, slope: 0.5 }, { y: 9.4, p: 0.6, slope: 0.5 }], T, hi); const p = n.p(u, 0, 0.12); g.use(CH.red); oct(g, p[0], p[2], [[0.55, 9.3], [0.55, 13.6]]); g.use(CH.stone); oct(g, p[0], p[2], [[0.55, 13.6], [0.72, 13.75], [0.72, 14], [0.5, 14.1], [0.02, 16.9]]); } for (const u of [0.35, L - 0.35]) { buttress(g, n, u - 0.45, u + 0.45, 0, [{ y: 4.6, p: 0.75, slope: 0.5 }, { y: 7.8, p: 0.45, slope: 0.5 }], T, hi); const p = n.p(u, 0, 0.05); g.use(CH.red); oct(g, p[0], p[2], [[0.42, 7.8], [0.42, 10.6]]); g.use(CH.stone); oct(g, p[0], p[2], [[0.42, 10.6], [0.56, 10.72], [0.56, 10.9], [0.38, 11], [0.02, 13]]); }
  gableRoof(g, n, 0, L, EAVE, TOP, HL * 2, { roof: CH.slate, edge: CH.oak, over: 0.4, verge: -0.45, back: 0.3, t: 0.18 }); pierced(g, F[1], hi, T, [[0, 0], [L, 0], [L, EAVE], [m, TOP], [0, EAVE]], [win(m, 2.2, 5, 8, { lights: 2, glass: CH.blue })]); if (hi) { bands(q, n, CH.stone, [[5.55, 5.75]], () => [a + 0.6, b - 0.6]); sign(g, hi, n, m, 5.88, 'BERKELEY ST. WESLEYAN METHODIST CHURCH', 0.2, { face: CH.dark, board: CH.stone, cut: 'roman', d: 0.05, pad: 0.05 }); }
}
const BW = worldRing(BX, BZ, 0);
export const churchAtBerkeley: LandmarkDef = {
  id: 'church-at-berkeley', name: 'Church at Berkeley', blurb: 'Methodist church of 1871 on Queen Street. The congregation is long gone; weddings and feasts are held under its roof.', x: BX, z: BZ, yaw: 0, clear: [BW(ringRect(-HW - 1.6, -HL - 1.6, HW + 1.6, HL + 2.2))], view: lookFrom(-2914, 3778, BX, BZ - 8),
  build: () => { const m = threefold(berkeley); return { geo: m.geo, far: m.far, pieces: near('church-at-berkeley', m.fine), solid: [BW(ringRect(-HW, -HL, HW, HL)), BW(ringRect(-5.1, -HL - 0.95, -3.9, -HL)), BW(ringRect(3.9, -HL - 0.95, 5.1, -HL))] }; },
};

// ---------------------------------------------------------------- Moss Park

const SLABS = [[-3048.9, 3687, -3048.9, 3730.8, -3047, 3731, -3047.2, 3736.3, -3034.1, 3736.3, -3033.8, 3687.4, -2994.4, 3679.5, -2994.7, 3677.7, -2985.8, 3675.8, -2988.3, 3665.5, -2993.7, 3666.7, -2994.3, 3664.2, -3036.8, 3672.3, -3040.6, 3669, -3043, 3668.3, -3045.3, 3669.2, -3046.6, 3672.5, -3046.4, 3687], [-2971, 3679.2, -2964.5, 3684.7, -2965.5, 3686.2, -2929.5, 3716, -2925.5, 3716.6, -2917, 3710.7, -2887.4, 3685.6, -2888.7, 3683.9, -2882.5, 3678.1, -2888.8, 3670.9, -2892.9, 3674.6, -2894.7, 3673, -2926.4, 3699.4, -2959.4, 3673.5, -2960.7, 3675, -2965.4, 3671.9], [-2866.1, 3667.2, -2866.1, 3676.7, -2857.6, 3677.1, -2857.6, 3679.3, -2818.4, 3679.1, -2810.9, 3717.2, -2808.5, 3717.2, -2807.3, 3724.9, -2796.9, 3723.3, -2798.5, 3717.8, -2796.2, 3716.9, -2804.9, 3675.9, -2808, 3676.9, -2809.1, 3675, -2807.7, 3673.8, -2815.8, 3667.3, -2818.2, 3668.6, -2818.7, 3664.2, -2860.4, 3664.6, -2860.3, 3667.2]], STAIRS = [[-3046, 3672.4, -3046, 3684, -3036, 3684, -3036, 3674], [-2932, 3702, -2927.5, 3711.6, -2920, 3706, -2926.4, 3700.4], [-2817, 3668.8, -2817, 3677.8, -2809, 3676.4, -2808.4, 3674]], MX = -2926, MZ = 3692;
export const mossParkApartments: LandmarkDef = {
  id: 'moss-park-apartments', name: 'Moss Park Apartments', blurb: 'Three bent slabs of red brick, sixteen storeys each, built in 1964. From above they write an M.', x: MX, z: MZ, yaw: 0, clear: wide(SLABS, (r) => r, 1.2), view: lookFrom(-2960, 3752, MX, MZ),
  build: () => { const o = { wall: [138, 78, 60] as RGB, glass: [66, 74, 80] as RGB, trim: [186, 180, 168] as RGB, floorH: 2.6, groundH: 3.2, bayW: 3.3, use: 1 as const, skin: { bal: 'columns' as const, beat: [1, 3], guard: 'pickets' as const, slab: 'raw' as const, deep: 1.3, win: [0.6, 0.95] as [number, number] } }, m = threefold((g, hi) => { for (const r of STAIRS) { const c = r.reduce((a, v, i) => (i % 2 ? [a[0]!, a[1]! + v / (r.length / 2)] : [a[0]! + v / (r.length / 2), a[1]!]), [0, 0]); g.use(EK.concrete); for (const e of hi ? [1.6, -1.6] : [0]) g.cylinder([c[0]! - MX + e, 49.6, c[1]! - MZ], [c[0]! - MX + e, 51.2, c[1]! - MZ], 0.5, 0.5, hi ? 8 : 3, hi ? 'top' : false); } });
    return { geo: m.geo, far: m.far, buildings: [...SLABS.map((r) => rec(r, 0, 41.6, FacadeStyle.ConcreteSlab, { ...o, name: 'Moss Park Apartments' })), ...STAIRS.map((r) => rec(r, 41.6, 49.6, FacadeStyle.Mechanical, { wall: [138, 78, 60], tier: 2 }))], solid: [] }; },
};
