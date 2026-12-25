/** Night-sky data: the brightest real stars, the rotation of the celestial sphere over Toronto, and where the planets are. */
import type { V3 } from '../../core/geo.ts';
import { solarNoon } from '../../shared/env.ts';
import { GEO } from '../../shared/geo-ref.ts';

const D = Math.PI / 180;
/** Spectral classes to linear tints. */
const TINT: Record<string, V3> = { O: [0.70, 0.82, 1.30], B: [0.75, 0.86, 1.22], A: [0.90, 0.96, 1.12], F: [1, 1, 1], G: [1.10, 1, 0.82], K: [1.28, 0.95, 0.60], M: [1.45, 0.84, 0.46] };

/** Right ascension (h), declination (deg), magnitude, class. One list per patch of sky, so a pixel only looks at patches it can see. */
const PATCHES: [number, number, number, string][][] = [
  /* Big Dipper */ [[11.062, 61.75, 1.79, 'K'], [11.031, 56.38, 2.37, 'A'], [11.897, 53.69, 2.44, 'A'], [12.257, 57.03, 3.31, 'A'], [12.900, 55.96, 1.77, 'A'], [13.399, 54.93, 2.27, 'A'], [13.792, 49.31, 1.86, 'B']],
  /* Cassiopeia */ [[0.675, 56.54, 2.24, 'K'], [0.153, 59.15, 2.28, 'F'], [0.945, 60.72, 2.47, 'B'], [1.430, 60.24, 2.68, 'A'], [1.907, 63.67, 3.35, 'B']],
  /* Orion */ [[5.919, 7.41, 0.50, 'M'], [5.242, -8.20, 0.13, 'B'], [5.419, 6.35, 1.64, 'B'], [5.796, -9.67, 2.07, 'B'], [5.533, -0.30, 2.25, 'O'], [5.604, -1.20, 1.69, 'B'], [5.679, -1.94, 1.74, 'O']],
  /* Winter */ [[6.752, -16.72, -1.46, 'A'], [7.655, 5.22, 0.34, 'F'], [7.577, 31.89, 1.58, 'A'], [7.755, 28.03, 1.14, 'K'], [5.278, 46.00, 0.08, 'G'], [4.599, 16.51, 0.85, 'K'], [5.438, 28.61, 1.65, 'B']],
  /* Cygnus, Vega, Altair */ [[18.616, 38.78, 0.03, 'A'], [20.690, 45.28, 1.25, 'A'], [19.846, 8.87, 0.77, 'A'], [20.370, 40.26, 2.23, 'F'], [19.512, 27.96, 3.10, 'K'], [20.770, 33.97, 2.48, 'K'], [19.750, 45.13, 2.87, 'B']],
  /* Spring */ [[10.139, 11.97, 1.35, 'B'], [11.818, 14.57, 2.13, 'A'], [14.261, 19.18, -0.05, 'K'], [13.420, -11.16, 1.04, 'B']],
  /* Pegasus, Fomalhaut */ [[23.079, 15.21, 2.48, 'B'], [23.063, 28.08, 2.42, 'M'], [0.140, 29.09, 2.06, 'B'], [0.220, 15.18, 2.84, 'B'], [22.961, -29.62, 1.16, 'A']],
  /* Little Dipper */ [[2.530, 89.26, 1.98, 'F'], [14.845, 74.16, 2.08, 'K'], [15.345, 71.83, 3.00, 'A']],
  /* Antares */ [[16.490, -26.43, 1.06, 'M'], [16.006, -22.62, 2.32, 'B'], [16.091, -19.81, 2.62, 'B']],
];
/** Lunar maria and bright craters: latitude, longitude (east +), angular radius (deg), darkness (negative = bright). */
const MOON: [number, number, number, number][] = [
  [32.8, -15.6, 18.5, 1], [28, 17.5, 10.5, 1], [8.5, 31.4, 13, 1.05], [17, 59.1, 7, 1.05], [-7.8, 51.3, 11, 0.85], [-15.2, 35.5, 5.5, 0.85], [-24.4, -38.6, 6.5, 1], [-21.3, -16.6, 11, 0.85],
  [20, -57, 17, 0.95], [2, -46, 15, 0.9], [-10, -26, 9, 0.8], [7.5, -31, 8, 0.7], [56, -20, 7, 0.7], [56, 8, 7, 0.65], [13, 3.6, 4, 0.7],
  [-43.3, -11.4, 9, -0.75], [9.6, -20, 4.5, -0.75], [8.1, -38, 3, -0.6], [23.7, -47.4, 2.6, -0.8], [16, 47, 2.5, -0.6],
];

/** Relative brightness of a star; compressed against Pogson's law so faint stars survive on a display. Magnitude 6.5 = 1. */
const flux = (mag: number) => Math.pow(10, 0.33 * (6.5 - mag));
const equatorial = (raH: number, dec: number): V3 => [Math.cos(dec * D) * Math.cos(raH * 15 * D), Math.cos(dec * D) * Math.sin(raH * 15 * D), Math.sin(dec * D)];
const f = (x: number) => { const s = x.toFixed(5); return s.includes('.') ? s : `${s}.0`; };
const vec = (v: readonly number[]) => `vec4f(${v.map(f).join(',')})`;

/** WGSL constants with the star and moon tables. */
export function tables(): string {
  const stars: string[] = [], tints: string[] = [], patches: string[] = [];
  for (const p of PATCHES) {
    const c: V3 = [0, 0, 0], first = stars.length;
    const dirs = p.map(([ra, dec]) => equatorial(ra, dec));
    for (const d of dirs) for (let k = 0; k < 3; k++) c[k]! += d[k]!;
    const l = Math.hypot(...c); for (let k = 0; k < 3; k++) c[k]! /= l;
    const cos = Math.min(...dirs.map((d) => d[0] * c[0] + d[1] * c[1] + d[2] * c[2]));
    // w = first star + cosine of the patch radius (a little enlarged) packed as integer and fraction
    patches.push(vec([...c, first + 0.5 + 0.49 * Math.max(-0.99, Math.cos(Math.acos(cos) + 0.03))]));
    p.forEach(([, , mag, cls], i) => { stars.push(vec([...dirs[i]!, flux(mag)])); tints.push(vec([...TINT[cls]!, 0])); });
  }
  patches.push(vec([0, 0, 0, stars.length + 0.5]));
  const moon = MOON.map(([lat, lon, r, k]) => vec([Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D), Math.cos(lat * D) * Math.cos(lon * D), Math.round(r * 10) * Math.sign(k) + Math.sign(k) * Math.min(Math.abs(k), 1.2) * 0.4]));
  const arr = (n: string, a: string[]) => `const ${n} = array<vec4f, ${a.length}>(${a.join(',')});\n`;
  return `const SKY_PATCHES: i32 = ${patches.length - 1};\nconst SKY_SPOTS: i32 = ${moon.length};\n${arr('SKY_PATCH', patches)}${arr('SKY_STAR', stars)}${arr('SKY_TINT', tints)}${arr('SKY_MARE', moon)}`;
}

/** World direction of a point on the celestial sphere at hour angle H (same axes as shared/env.ts). */
function toWorld(dec: number, H: number): V3 {
  const lat = GEO.lat0 * D, up = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
  const east = -Math.cos(dec) * Math.sin(H), north = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(H);
  const b = GEO.gridNorthBearing * D, s = Math.sin(b), c = Math.cos(b);
  return [east * c - north * s, up, -(east * s + north * c)];
}
const sunLongitude = (day: number) => ((360 / 365.24) * (day - 81)) * D;
const ECL = 23.44 * D;
const eclipticToEq = (lon: number, lat: number): V3 => {
  const x = Math.cos(lat) * Math.cos(lon), y = Math.cos(lat) * Math.sin(lon), z = Math.sin(lat);
  return [x, y * Math.cos(ECL) - z * Math.sin(ECL), y * Math.sin(ECL) + z * Math.cos(ECL)];
};

/** World-space axes of the equatorial frame (towards RA 0 h, RA 6 h and the pole) and the directions of Venus, Jupiter and Mars with their brightness. */
export function celestial(day: number, hour: number): { axes: [V3, V3, V3]; planets: [V3, number][] } {
  const l = sunLongitude(day), s = eclipticToEq(l, 0);
  const lst = (hour - solarNoon(day)) * 15 * D + Math.atan2(s[1], s[0]);
  const axes: [V3, V3, V3] = [toWorld(0, lst), toWorld(0, lst - Math.PI / 2), toWorld(Math.PI / 2, 0)];
  const at = (lon: number, lat: number): V3 => {
    const e = eclipticToEq(lon, lat);
    return [0, 1, 2].map((k) => axes[0][k]! * e[0] + axes[1][k]! * e[1] + axes[2][k]! * e[2]) as V3;
  };
  return { axes, planets: [
    [at(l + 44 * D * Math.sin((2 * Math.PI * (day + 40)) / 584), 1.6 * D), flux(-3.9)],
    [at((256 + 0.083 * day) * D, 0.7 * D), flux(-2.3)],
    [at((118 + 0.524 * day) * D, 1.2 * D), flux(0.2)],
  ] };
}
