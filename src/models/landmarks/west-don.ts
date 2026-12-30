/**
 * Where the ramps come down to the Don: River City, four blocks of flats of 2013 to 2021 (black metal folded round a lane, white boxes stacked up, a dark tower with white drawers pulled out, pentagons laid on each other),
 * and the Cube House of 1996, three green cubes standing on their corners round one column. Outlines and heights from the survey, storey by storey.
 */
import type { Geo, V3 } from '../../core/geo.ts';
import type { BuildingRec, RGB } from '../../shared/city-types.ts';
import { rng } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { Face, lookFrom, worldRing } from './kit.ts';
import { cube, EK, near, small, threefold, wide } from './east-kit.ts';
import { FacadeStyle, rec } from './facade.ts';
import { GL } from './mats.ts';
import type { LandmarkDef } from './types.ts';

// ---------------------------------------------------------------- River City

const RX = -1996, RZ = 3960, r = (...p: number[]): number[] => p.map((v, i) => v - (i % 2 ? RZ : RX));
const BLACK: RGB = [40, 41, 44], SMOKE: RGB = [62, 70, 76], WHITE: RGB = [226, 228, 227], CLEAR: RGB = [112, 130, 140];
const coal = { wall: BLACK, glass: SMOKE, trim: BLACK, floorH: 3, groundH: 4.2, bayW: 2.9, use: 1 as const, skin: { bal: 'chequer' as const, beat: [1, 3, 2], guard: 'grey' as const, slab: 'tone' as const, tone: BLACK, share: 0.4, lay: 'scatter' as const, panel: 'black' as const, band: 0.5, deep: 1.4, mull: 'thin' as const, gloss: 3 } };
const snow = { wall: WHITE, glass: [92, 106, 114] as RGB, trim: WHITE, floorH: 3, groundH: 4.6, bayW: 3, use: 1 as const, skin: { bal: 'chequer' as const, beat: [1, 2, 1], guard: 'white' as const, slab: 'white' as const, share: 0.35, lay: 'scatter' as const, panel: 'wall' as const, band: 0.9, deep: 1.5, mull: 'normal' as const, gloss: 3 } };
const tar = { ...coal, wall: [48, 49, 52] as RGB, floorH: 3.06, skin: { bal: 'bands' as const, sides: 'EW', guard: 'grey' as const, slab: 'tone' as const, tone: BLACK, band: 0.35, deep: 1.4, share: 0.2, lay: 'columns' as const, panel: 'black' as const, mull: 'thin' as const, gloss: 4 } };
const pent = { wall: [52, 54, 58] as RGB, glass: CLEAR, trim: [44, 46, 50] as RGB, floorH: 3.14, groundH: 3.14, bayW: 1.6, use: 1 as const, skin: { mull: 'thin' as const, gloss: 4, spandrel: 0.28 } }, mirror = { ...pent, glass: [142, 158, 168] as RGB, skin: { bal: 'bands' as const, guard: 'clear' as const, slab: 'tone' as const, tone: BLACK, band: 0.3, deep: 1.4, mull: 'thin' as const, gloss: 6 } };
/** The tower's outline from 23 m up; above 82 m its north corner steps back twice. */
const TOWER = [-1964.9, 4043.6, -1970.1, 4050.3, -1968.9, 4051.2, -1973.2, 4056.8, -1974.4, 4055.9, -1979.6, 4062.7, -1949.5, 4085.8, -1934.7, 4066.9], STEP1 = [-1959.1, 4048.1, -1968.3, 4060.2, -1974.2, 4055.6, -1979.6, 4062.7, -1949.5, 4085.8, -1934.7, 4066.9], STEP2 = [-1955.4, 4050.9, -1964.7, 4063, -1974.2, 4055.6, -1979.6, 4062.7, -1949.5, 4085.8, -1934.7, 4066.9];
const river = (): BuildingRec[] => [
  // the first: sixteen storeys towards King Street, seven along Lower River Street, a bridge of three storeys between them
  rec([-2032.9, 3837.6, -2025.3, 3837.8, -2018.1, 3848.8, -2025.8, 3851.6, -2022.2, 3860.2, -2047.1, 3870.5, -2059.9, 3869.5, -2066.4, 3851.5], 0, 6.6, FacadeStyle.ModernPodium, { ...coal, name: 'River City 1' }), rec([-2065.9, 3851.1, -2032.8, 3837.4, -1990.8, 3839.2, -1986.8, 3846.1, -2056.9, 3875.1], 6.6, 25.7, FacadeStyle.GlassCondo, { ...coal, name: 'River City 1' }),
  rec([-2032.8, 3837.4, -1991, 3839, -1986.8, 3846.1, -2029.1, 3863.6, -2031.4, 3858.1, -2054.3, 3867.4, -2059.3, 3855.2, -2036.9, 3844.6, -2038.9, 3839.9], 25.7, 31.7, FacadeStyle.GlassCondo, coal), rec([-2032.7, 3837.7, -1991.2, 3838.6, -1986.8, 3846.1, -2029.1, 3863.6, -2038.9, 3839.9], 31.7, 50.3, FacadeStyle.GlassCondo, coal), rec([-2031.9, 3846.7, -2027.1, 3858.4, -2006.9, 3850.1, -2011.7, 3838.8], 50.3, 55.3, FacadeStyle.Mechanical, { wall: BLACK, tier: 2 }),
  rec([-2046.1, 3890.4, -2049.6, 3898, -2025.7, 3963.3, -2018.1, 3961.2, -1991.7, 3953.6, -2018.7, 3879], 0, 6.7, FacadeStyle.ModernPodium, { ...coal, floorH: 3.3, groundH: 3.4 }), rec([-2033.8, 3885.4, -2046.1, 3890.4, -2049.6, 3898, -2025.7, 3963.3, -2002.4, 3957.5, -2005, 3950.4, -2009.6, 3952.1], 6.7, 12.9, FacadeStyle.GlassCondo, coal), rec([-2033.8, 3885.4, -2046.1, 3890.4, -2049.6, 3898, -2025.4, 3963.3, -2007.5, 3958.1], 12.9, 15.9, FacadeStyle.GlassCondo, coal),
  rec([-2038.3, 3887.2, -2046.1, 3890.4, -2049.6, 3898, -2025.1, 3963.2, -2012.1, 3959.5], 15.9, 18.9, FacadeStyle.GlassCondo, coal), rec([-2038.3, 3887.2, -2046.1, 3890.4, -2049.3, 3897.2, -2037.9, 3927.8, -2025.2, 3923.1], 18.9, 21.9, FacadeStyle.GlassCondo, coal), rec([-2053.6, 3873.7, -2056.9, 3875.1, -2046.3, 3890.4, -2042.9, 3889.1], 12.9, 21.9, FacadeStyle.GlassCurtain, { wall: BLACK, glass: SMOKE, trim: BLACK, floorH: 3, groundH: 3, bayW: 1.5, use: 1 }),
  // the second: three white blocks on one foot, dark glass between them
  rec([-1992.7, 3870.3, -2017.5, 3880.1, -1991.1, 3952.9, -1965.7, 3945], 0, 5.1, FacadeStyle.ModernPodium, { ...snow, wall: [120, 122, 124], name: 'River City 2' }), rec([-1996, 3873.6, -2009.2, 3878.7, -1984.8, 3946.2, -1971.6, 3941.4], 5.1, 39.4, FacadeStyle.GlassCurtain, { wall: BLACK, glass: SMOKE, trim: BLACK, floorH: 3, groundH: 3, bayW: 1.5, use: 1 }),
  rec([-1992.4, 3869.8, -2014.8, 3878.9, -2006.4, 3901.6, -1984.4, 3893.5], 5.1, 39.5, FacadeStyle.GlassCondo, { ...snow, name: 'River City 2' }), rec([-1983.2, 3896.4, -2005.3, 3904.6, -1997.3, 3926.6, -1975, 3918.4], 5.1, 39.5, FacadeStyle.GlassCondo, snow), rec([-1974, 3921.4, -1996, 3929.6, -1988, 3952.2, -1965.6, 3945.2], 5.1, 39.5, FacadeStyle.GlassCondo, snow),
  ...[[-1995.8, 3876.4, -2008.8, 3881.1, -2003.6, 3895.5, -1990.6, 3890.8], [-1986.5, 3902, -1999.5, 3906.7, -1994.4, 3921, -1981.3, 3916.3], [-1977.3, 3927.3, -1989.6, 3931.8, -1984.8, 3945.4, -1972.3, 3941.4]].map((o) => rec(o, 39.5, 44.7, FacadeStyle.Mechanical, { wall: [186, 189, 190], tier: 2 })),
  // the third: a dark tower above a foot that climbs in steps
  rec(TOWER, 0, 82.4, FacadeStyle.GlassCondo, { ...tar, name: 'River City 3' }), rec(STEP1, 82.4, 92.7, FacadeStyle.GlassCondo, tar), rec(STEP2, 92.7, 98.7, FacadeStyle.GlassCondo, tar), rec([-1987.5, 4028, -1991.7, 4033.6, -1988.2, 4036.3, -1992.5, 4041.9, -1973.2, 4056.8, -1968.9, 4051.2, -1970.1, 4050.3, -1964.9, 4043.6, -1980.3, 4031.8, -1981.2, 4032.8], 0, 39.3, FacadeStyle.GlassCondo, tar),
  rec([-1991, 4025.2, -1995.4, 4030.9, -1992.9, 4032.8, -1997.2, 4038.4, -1992.6, 4041.9, -1988.2, 4036.3, -1987.5, 4028], 0, 35.7, FacadeStyle.GlassCondo, { ...snow, name: 'River City 3' }), rec([-1992.5, 4042, -1996.8, 4047.7, -1994, 4049.9, -1994.8, 4050.9, -1979.6, 4062.7, -1974.4, 4055.9], 0, 29.6, FacadeStyle.GlassCondo, snow),
  rec([-1935.7, 4037.9, -1942.8, 4039.4, -1938.7, 4058.6, -1944, 4059.7, -1934.5, 4067, -1929.8, 4066], 0, 23.1, FacadeStyle.GlassCondo, snow), rec([-1964.3, 4022.1, -1988.4, 4027.2, -1981.2, 4032.8, -1980.3, 4031.8, -1944, 4059.7, -1938.7, 4058.6, -1942.8, 4039.4, -1935.7, 4037.9, -1937, 4031.8], 0, 20, FacadeStyle.GlassCondo, tar), rec([-1994.5, 4022.6, -1998.9, 4028.2, -1996.5, 4030.1, -2000.8, 4035.6, -1997.2, 4038.4, -1992.9, 4032.8, -1995.4, 4030.9, -1991, 4025.2], 7.8, 23.3, FacadeStyle.GlassCondo, snow),
  // the fourth: pentagons, bands of clear glass and storeys with balconies by turns
  rec([-2040.9, 4072.3, -2059.8, 4076, -2066.2, 4059.4, -2030.7, 4040.1, -2024.6, 4058.1, -2035.4, 4072.8], 0, 12.9, FacadeStyle.GlassCurtain, { ...pent, name: 'Harris Square', groundH: 8.5, floorH: 4.4 }), rec([-2064.5, 4075.6, -2070.8, 4060.2, -2028.6, 4039.9, -2023.6, 4058.4, -2036.5, 4078.2], 12.9, 22.3, FacadeStyle.GlassCondo, { ...mirror, name: 'Harris Square' }),
  rec([-2023.6, 4057, -2036.5, 4078.2, -2061.7, 4078.5, -2068.4, 4062.3, -2028.2, 4037], 22.3, 31.7, FacadeStyle.GlassCurtain, pent), rec([-2067.5, 4072.3, -2071.4, 4062.8, -2030.1, 4040.3, -2022.9, 4060, -2036.5, 4078.2], 31.7, 41.1, FacadeStyle.GlassCondo, mirror), rec([-2030.1, 4040.3, -2022.9, 4060, -2036.5, 4078.2, -2065.6, 4072.6, -2070.7, 4060.2, -2062.7, 4055.8, -2051.2, 4057.9, -2043.5, 4047.6], 41.1, 45, FacadeStyle.GlassCurtain, pent),
  rec([-2045.9, 4046.6, -2051.2, 4057.9, -2062.7, 4055.8, -2066.2, 4071.6, -2047.2, 4075.2, -2028.6, 4062.7, -2026.3, 4063.8, -2023.4, 4056.8], 45, 50.5, FacadeStyle.GlassCurtain, pent),
];
/** A white room pulled out of the dark wall like a drawer: floor, roof and cheeks, open in front, smoked glass across it. */
function drawer(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v: number, h: number, out: number): void {
  if (!hi) { g.use(EK.white); g.quad(f.p(u0, v + h, out), f.p(u1, v + h, out), f.p(u1, v + h, 0), f.p(u0, v + h, 0)); g.quad(f.p(u0, v, 0), f.p(u1, v, 0), f.p(u1, v, out), f.p(u0, v, out)); g.quad(f.p(u0, v, out), f.p(u1, v, out), f.p(u1, v + h, out), f.p(u0, v + h, out)); g.use(GL.dark); g.quad(f.p(u0 + 0.24, v + 0.24, out + 0.08), f.p(u1 - 0.24, v + 0.24, out + 0.08), f.p(u1 - 0.24, v + h - 0.24, out + 0.08), f.p(u0 + 0.24, v + h - 0.24, out + 0.08)); return; }
  const t = 0.24; cube(g, f, u0, v, u1, v + t, 0, out, EK.white, 'k'); cube(g, f, u0, v + h - t, u1, v + h, 0, out, EK.white, 'k'); cube(g, f, u0, v + t, u0 + t, v + h - t, 0, out, EK.white, 'tbk'); cube(g, f, u1 - t, v + t, u1, v + h - t, 0, out, EK.white, 'tbk'); cube(small(g), f, u0 + t, v + t, u1 - t, v + t + 1.05, out - 0.14, out - 0.1, GL.dark, 'lrb');
}
function drawers(g: Geo, hi: boolean): void {
  const R = rng(2019), H = 3.06; // the long walls to the north-east and south-west and the short one to the south-east; the north corner is missing higher up
  for (const [a, b, n0] of [[[-1934.7, 4066.9], [-1964.9, 4043.6], 9], [[-1979.6, 4062.7], [-1949.5, 4085.8], 0], [[-1949.5, 4085.8], [-1934.7, 4066.9], 0]] as const) {
    const f = Face.from(a[0] - RX, a[1] - RZ, b[0] - RX, b[1] - RZ); let last = 0;
    for (let k = 0; k < 24; k++) { const v = 26.2 + k * H, end = n0 && v + H > 92.6 ? f.len - 12.4 : n0 && v + H > 82.3 ? f.len - 7.8 : f.len, w = f.len > 30 ? 9 + Math.floor(R() * 3) * 2.4 : 8.4, room = end - w; if (v + H > 98.6 || room < 0.5) continue; let u = Math.round((R() * room) / 2.4) * 2.4; if (Math.abs(u - last) < 2) u = u + 4.8 > room ? Math.max(0, u - 4.8) : u + 4.8; last = u = Math.min(u, room); drawer(g, hi, f, u, u + w, v + 0.08, H - 0.16, 1.7); }
  }
}
const FEET = [[-2067, 3850.5, -2057, 3875.6, -1986, 3846.2, -1990, 3837.4, -2033, 3836.4], [-2057.4, 3873.4, -2046.6, 3889.6, -2050.4, 3897.6, -2026, 3964.2, -1990, 3954, -1964.6, 3946, -1992, 3868.6, -2018.4, 3878.4, -2040, 3886.6, -2053, 3873], [-1995, 4022, -2001.4, 4035.6, -1997.2, 4048, -1980, 4063.6, -1949.4, 4086.6, -1929.2, 4066.4, -1936.6, 4031, -1964.2, 4021.6], [-2077, 4056.6, -2069, 4074.8, -2061.8, 4079, -2036.2, 4078.8, -2019, 4053.6, -2026, 4034]];
export const riverCity: LandmarkDef = {
  id: 'river-city', name: 'River City', blurb: 'Four blocks of flats beside the ramps, built between 2013 and 2021: black metal, white boxes, a dark tower with its drawers pulled out, and pentagons laid on each other.', x: RX, z: RZ, yaw: 0, clear: wide(FEET, (q) => q, 1.6), view: lookFrom(-1900, 4125, -1955, 4066),
  build: () => { const m = threefold(drawers); return { geo: m.geo, far: m.far, pieces: near('river-city', m.fine), buildings: river(), solid: [] }; },
};

// ---------------------------------------------------------------- Cube House

const LEAF = defineMaterial('west.cube.green', { color: [0.1, 0.27, 0.15], rough: 0.5 });
const CX = -2265.1, CZ = 4048.4, EDGE = 6.4, UP = 3.5;
/** Middle of each cube and the bearing of one of its lower corners. */
const CUBES: [number, number, number][] = [[-2266.9, 4043.3, 91], [-2259.9, 4049.2, 221], [-2268.5, 4052.6, -19]];
function cubes(g: Geo, hi: boolean): void {
  const q = small(g), rad = EDGE * Math.sqrt(2 / 3), h = EDGE * Math.sqrt(3);
  for (const [cx, cz, turn] of CUBES) {
    const at = (k: number): V3 => { const a = ((turn + k * 60) * Math.PI) / 180; return [cx - CX + rad * Math.cos(a), UP + (k % 2 ? (2 * h) / 3 : h / 3), cz - CZ + rad * Math.sin(a)]; }, foot: V3 = [cx - CX, UP, cz - CZ], top: V3 = [cx - CX, UP + h, cz - CZ];
    for (let i = 0; i < 3; i++) {
      // counted clockwise as seen from above: 0, 2, 4 are the lower corners, 1, 3, 5 the upper ones
      for (const c of [[foot, at(2 * i), at(2 * i + 1), at(2 * i + 2)], [top, at(2 * i + 3), at(2 * i + 2), at(2 * i + 1)]] as [V3, V3, V3, V3][]) {
        const [o, a, m, b] = c; g.use(LEAF); g.quad(o, a, m, b); if (!hi || Math.hypot((o[0] + m[0]) / 2, (o[2] + m[2]) / 2) < 3.6) continue; // no window where the cubes meet
        const p = (s: number, t: number, d: number): V3 => { const u: V3 = [a[0] - o[0], a[1] - o[1], a[2] - o[2]], v: V3 = [b[0] - o[0], b[1] - o[1], b[2] - o[2]], n: V3 = [(u[1] * v[2] - u[2] * v[1]) / (EDGE * EDGE), (u[2] * v[0] - u[0] * v[2]) / (EDGE * EDGE), (u[0] * v[1] - u[1] * v[0]) / (EDGE * EDGE)]; return [o[0] + u[0] * s + v[0] * t + n[0] * d, o[1] + u[1] * s + v[1] * t + n[1] * d, o[2] + u[2] * s + v[2] * t + n[2] * d]; };
        const s0 = 0.36, s1 = 0.64, e = 0.03, D = 0.07; q.use(EK.white); for (const [x0, y0, x1, y1] of [[s0 - e, s0 - e, s1 + e, s0], [s0 - e, s1, s1 + e, s1 + e], [s0 - e, s0, s0, s1], [s1, s0, s1 + e, s1]] as const) { q.quad(p(x0, y0, D), p(x1, y0, D), p(x1, y1, D), p(x0, y1, D)); const L: [number, number][] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; L.forEach(([x, y], j) => { const [x2, y2] = L[(j + 1) % 4]!; q.quad(p(x, y, 0), p(x2, y2, 0), p(x2, y2, D), p(x, y, D)); }); }
        g.use(GL.dark); g.quad(p(s0, s0, 0.015), p(s1, s0, 0.015), p(s1, s1, 0.015), p(s0, s1, 0.015));
      }
    }
  }
  g.use(EK.concrete); g.cylinder([0, 0, 0], [0, 0.35, 0], 3.1, 3.1, hi ? 12 : 6, true); g.cylinder([0, 0.35, 0], [0, 7.6, 0], 1.9, 1.9, hi ? 12 : 6, 'top');
}
export const cubeHouse: LandmarkDef = {
  id: 'cube-house', name: 'Cube House', blurb: 'Three green cubes standing on their corners round one column, built in 1996 on a scrap of land beside the ramps. Towers are to take its place.', x: CX, z: CZ, yaw: 0, clear: [[-2275.4, 4037, -2275.4, 4059.6, -2253.6, 4059.6, -2253.6, 4037]], view: lookFrom(-2290, 4070, CX, CZ),
  build: () => { const m = threefold(cubes), W = worldRing(CX, CZ, 0); return { geo: m.geo, far: m.far, pieces: near('cube-house', m.fine, 110), solid: [W(Array.from({ length: 8 }, (_, i) => [3.1 * Math.cos((-i * Math.PI) / 4), 3.1 * Math.sin((-i * Math.PI) / 4)]).flat())] }; },
};
