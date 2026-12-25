/** The engines and cars of the Toronto Railway Museum, each on the track where it is shown. Models: rolling.ts, tracks: railway-park.ts. */
import { Geo } from '../../core/geo.ts';
import { TURNTABLE } from './beds.ts';
import { ccw, clean, lookFrom } from './kit.ts';
import { PX, PZ, railTop, spot, type TrackName } from './railway-park.ts';
import { STOCK, vehicle, type Stock, type StockName } from './rolling.ts';
import { STALLS } from './roundhouse.ts';
import type { LandmarkDef } from './types.ts';

const Y = 0.15;
/** Vehicle, track (or number of the stall in front of which it stands), distance of its middle from the pivot, which way its front looks. */
const SHOWN: [StockName, TrackName | number, number, 1 | -1][] = [
  ['northern', 'coal', 37.2, -1], ['covered', 'coal', 67.7, 1], ['jib', 'cranes', 31.2, -1], ['crane', 'cranes', 38, -1], ['s7069', 'cranes', 49.6, -1], ['vat', 'cranes', 63, 1], ['commuter', 'coach', 46.5, 1], ['flatcar', 'flat', 44.5, 1], ['geep', 'diesel', 45, 1], ['caboose', 'van', 45, 1], ['varnish', 'varnish', 46.8, 1], ['boxcar', 4, 29.3, 1], ['s7020', 9, 28.5, -1], ['whitcomb', 19, 30, 1],
];
interface Place { s: Stock; n: StockName; x: number; z: number; ux: number; uz: number; y: number }
/** Both trucks stand on the track; the body follows from them. */
const PLACES: Place[] = SHOWN.map(([n, on, r, e]) => {
  const s: Stock = STOCK[n], p = (q: number): [number, number] => { if (typeof on === 'string') return spot(on, q); const w = STALLS[on - 1]!, a = ((w.a0 + w.a1) / 2) * (Math.PI / 180); return [TURNTABLE.x + Math.cos(a) * q, TURNTABLE.z + Math.sin(a) * q]; }, a = p(r - s.base), b = p(r + s.base), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { s, n, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, ux: ((b[0] - a[0]) / l) * e, uz: ((b[1] - a[1]) / l) * e, y: Y + (typeof on === 'string' ? railTop(r) : 0.014) };
});
function build(hi: boolean): Geo { const g = new Geo(); for (const p of PLACES) g.append(vehicle(p.n, hi), [p.ux, 0, p.uz, 0, 0, 1, 0, 0, -p.uz, 0, p.ux, 0, p.x - PX, p.y, p.z - PZ, 1]); return clean(g); }

export const locomotives: LandmarkDef = {
  id: 'locomotives', name: 'Toronto Railway Museum',
  blurb: 'Canadian National 6213, a steam locomotive of 1942 that weighs about 300 tonnes with its tender, stands under the coaling tower among old diesels, coaches and cranes.',
  x: PX, z: PZ, yaw: 0, clear: [], view: lookFrom(-583.5, 484, -597, 489),
  build() { return { geo: build(true), far: build(false), solid: PLACES.map((p) => { const w = 1.6, c = (a: number, b: number) => [p.x + p.ux * a - p.uz * b, p.z + p.uz * a + p.ux * b]; return ccw([c(p.s.x0, -w), c(p.s.x1, -w), c(p.s.x1, w), c(p.s.x0, w)].flat()); }) }; },
};
