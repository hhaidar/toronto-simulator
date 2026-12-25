/**
 * Tables, umbrellas and garden chairs on the terraces of landmarks: St. Lawrence Market, the Canadian Broadcasting Centre, the trattoria beside Holy Trinity, the Roundhouse, the roof of
 * the Tenor, Yonge–Dundas Square. They follow the rule of all patios (patios-types.ts): set by day while it is dry and mild, furled and stacked in the rain and at night's end, put away
 * from November to April. The landmarks themselves keep what stays out all year: fences, lattices, tubs, masts. World coordinates; added by patio-tables.ts, so page and worker agree.
 */
import { TURNTABLE } from '../models/landmarks/beds.ts';
import { MARKET } from '../models/landmarks/grounds.ts';
import { CHAIRS, PARASOLS } from '../models/landmarks/square-seats.ts';
import { hash2 } from '../sim/util.ts';
import { CURB_H } from './geo-ref.ts';
import type { PatiosFile } from './patios-types.ts';
import { downtown } from './sheets.ts';

/** From the middle of a table to the hips of a guest: on a chair, on the bench of a picnic table; and how far along the bench. */ const CHAIR = 0.6, BENCH = 0.64, ALONG = 0.42;
/** Floors above the street, metres: nobody of the simulation gets up there, so nobody sits there either. */ const UPSTAIRS = 1;
const COLOURS = ['chair_blue', 'chair_teal', 'chair_red', 'chair_black'] as const;

interface Table { /** Picnic table, or four chairs round a small one. */ kind: 'picnic' | 'four'; x: number; y: number; z: number; /** Long side along this turn's local x. */ yaw: number; /** Umbrella of ../models/props/patio-shades.ts. */ shade: string | null }

function market(): Table[] {
  const c = Math.cos(MARKET.yaw), s = Math.sin(MARKET.yaw), at = (x: number, z: number, y: number, along: boolean, shade: boolean): Table => ({ kind: 'picnic', x: MARKET.ox + x * c + z * s, y, z: MARKET.oz - x * s + z * c, yaw: MARKET.yaw + (along ? 0 : -Math.PI / 2), shade: shade ? 'um_market' : null });
  return [
    ...([[-23.7, 7.2, 1], [-23.7, 16.2, 0], [-23.7, 25.3, 1], [-23.7, 34.4, 0], [-23.7, 43.5, 1], [-11.5, 54.3, 0], [-5.6, 54.3, 1], [5.6, 54.3, 0], [11.7, 54.3, 1]] as const).map(([x, z, u]) => at(x, z, 4.2, z > 50, !!u)), // on the terrace
    ...([[-41, 1], [-36.8, 1], [-32.4, 1], [-21.6, 0], [-9.6, 0]] as const).map(([z, u]) => at(-23.35, z, CURB_H, false, !!u)), // on Market Street, behind the lattice
  ];
}
function roundhouse(): Table[] {
  const D = Math.PI / 180, out: Table[] = [], ring = (r: number, a: number, shade: string): void => { out.push({ kind: 'picnic', x: TURNTABLE.x + Math.cos(a * D) * r, y: CURB_H + 0.006, z: TURNTABLE.z + Math.sin(a * D) * r, yaw: -a * D, shade }); };
  for (const r of [25.9, 29.5, 33.1]) for (let i = 0; i < 4; i++) ring(r, 32.6 + (i + (r > 28 && r < 30 ? 0.3 : 0)) * (r < 27 ? 4.8 : 4.6), 'um_garden'); // the brewery's garden, and along its end wall
  for (let i = 0; i < 8; i++) out.push({ kind: 'picnic', x: TURNTABLE.x + 40.2 + i * 3.1, y: CURB_H, z: TURNTABLE.z - 1.75, yaw: 0, shade: 'um_garden' });
  for (const [r, k] of [[25.6, 5], [31.6, 6]] as const) for (let i = 0; i < k; i++) ring(r, (r < 30 ? 160 : 157) + (i * (r < 30 ? 44 : 50)) / (k - 1), 'um_canvas'); // the games hall
  return out;
}
const four = (x: number, y: number, z: number, yaw: number, shade: string): Table => ({ kind: 'four', x, y, z, yaw, shade });
const tables = (): Table[] => downtown<Table>([
  ...market(), ...roundhouse(),
  ...[0, 1, 2, 3].map((i) => four(-675.5, 0.165, 105.6 + i * 2.95, 0.12 * (i % 3) - 0.1, 'um_market')), // sports bar in the Canadian Broadcasting Centre
  ...[0, 1, 2, 3, 4, 5].map((i) => four(199.3 + i * 2.9, CURB_H, -806.1, 0, 'um_market')), ...[-806.6, -803.4].map((z) => four(192.9, CURB_H, z, 0, 'um_market')), // trattoria along the wall of the mall
  ...([[362.4, -998.7], [366.3, -998], [370, -997.4], [373.2, -994.9], [376.7, -992.6], [380.2, -990.2], [383.6, -987.8], [387.4, -985.9]] as const).map(([x, z], i) => four(x, 15.9, z, 0.62 + 0.05 * (i % 4), 'um_teal')), // roof of the Tenor
  four(-412.4, CURB_H, -169.84, 0, 'um_red'), four(-409.8, CURB_H, -169.84, 0, 'um_red'), // King Street before the Union Building
  four(-3533.08, 3.43, 482.90, 0.4, 'um_market'), four(-3533.79, 3.43, 479.02, 1.1, 'um_market'), // terrace of the fire hall on the Exhibition grounds
]);

/** Terrace of the pub at King and Simcoe Street: small tables in one row along the wall of the Union Building, a black rail with tubs of flowers towards the walkers. */
function simcoe(file: PatiosFile, put: (set: Record<string, number[][]>, id: string, x: number, y: number, z: number, yaw: number) => void, band: () => number): void {
  const wall = -389.16, x = wall + 0.56, rail = wall + 1.2, turn = Math.PI / 2, z0 = -182.4, n = 12, before = file.seats.length; for (let i = 0; i < n; i++) put(file.things, 'rail', rail, CURB_H, z0 - 0.75 - i * 1.5, turn); for (let i = 0; i <= n; i += 3) put(file.things, 'tub', rail - 0.26, CURB_H, z0 - i * 1.5 + (i ? 0 : -0.25), turn);
  for (let i = 0; i < 8; i++) { const z = z0 - 1.1 - i * 2.2, b = band(), h = hash2(i, 947); put(file.open, 'two', x, CURB_H, z, turn); put(file.shut, 'two_shut', x, CURB_H, z, turn); if (i % 3 === 1) put(file.open, 'heater', x, CURB_H, z - 1.1, 0); if (h < 0.72) for (const s of [1, -1]) file.seats.push({ x, z: z - s * CHAIR, yaw: s > 0 ? Math.PI : 0, kind: 0, band: b }); }
  put(file.things, 'menu', rail - 0.1, CURB_H, z0 + 0.35, turn); file.solid.push([wall, z0, rail + 0.08, z0, rail + 0.08, z0 - n * 1.5, wall, z0 - n * 1.5]); file.places.push({ name: '', x: Math.round(x), z: Math.round(z0 - n * 0.75), kind: 'tables', seats: file.seats.length - before });
}

export function addLandmarkTables(file: PatiosFile): void {
  let band = file.seats.reduce((a, s) => Math.max(a, s.band), 0) + 1; const put = (set: Record<string, number[][]>, id: string, x: number, y: number, z: number, yaw: number): void => { (set[id] ??= []).push([x, y, z, yaw]); };
  for (const t of tables()) {
    const { x, y, z, yaw } = t, seed = Math.round(x * 4) * 7919 + Math.round(z * 4), h = (k: number): number => hash2(seed, 911 + k), before = file.seats.length;
    if (t.kind === 'picnic') { put(file.things, 'picnic', x, y, z, yaw); put(file.open, 'picnic_laid', x, y, z, yaw); } else { put(file.open, 'four', x, y, z, yaw); put(file.shut, 'four_shut', x, y, z, yaw); }
    if (t.shade) { put(file.open, t.shade, x, y, z, yaw); put(file.shut, t.shade.replace('um_', 'um_shut_'), x, y, z, yaw); }
    if (y < UPSTAIRS && h(0) < 0.68) {
      const c = Math.cos(yaw), s = Math.sin(yaw), b = band++, side = h(1) < 0.5 ? 1 : -1, n = h(2) < 0.55 ? 2 : h(3) < 0.6 ? 3 : 4;
      // two face each other, then the places beside them
      const at: [number, number, number, number][] = t.kind === 'picnic' ? [[side * ALONG, BENCH, 0, 1], [side * ALONG, -BENCH, 0, -1], [-side * ALONG, BENCH, 0, 1], [-side * ALONG, -BENCH, 0, -1]] : [[CHAIR, 0, 1, 0], [-CHAIR, 0, -1, 0], [0, CHAIR, 0, 1], [0, -CHAIR, 0, -1]];
      for (const [lx, lz, ax, az] of at.slice(0, n)) file.seats.push({ x: x + lx * c + lz * s, z: z - lx * s + lz * c, yaw: Math.atan2(ax, az) + yaw, kind: 0, band: b });
    }
    file.places.push({ name: '', x: Math.round(x), z: Math.round(z), kind: 'tables', seats: file.seats.length - before }); // one by one: works.ts keeps its building sites away, and no table is big enough for music of its own
  }
  simcoe(file, put, () => band++);
  for (const [x, z] of [[364.15, -999.4], [371.75, -998.1], [378.45, -993.3], [385.35, -988.5]] as const) put(file.things, 'palm', x, 15.9, z, x); // between the tables on that roof
  // the square: chairs stay out all season, whoever sits there comes from sim/posts.ts
  for (const [x, z, turn] of PARASOLS) { put(file.open, 'um_plaza', x, 0.151, z, turn); put(file.shut, 'um_shut_plaza', x, 0.151, z, turn); } for (const q of CHAIRS) put(file.things, COLOURS[q.colour]!, q.x, 0.151, q.z, q.yaw);
}
