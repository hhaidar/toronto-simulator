/**
 * STACKT market for the people of the simulation: who works in which shop, who looks round, queues at a hatch, sits in the garden or at the long tables of the clubhouse, and where one strolls
 * away from the lanes that are part of the streets. No models in here; src/sim/below.ts brings everybody to their place. Metres and turns in the frame of the market, brought to the world below.
 */
import { BENCHES, bz, CHAIRS, CLUB, DECK, FIRES, FLOOR, G, GARDEN, HIGH, HUTS, ICE, KIOSK, LANE_TABLES, LAWN, LOOK, LOW, mx, ROOMS, rx, SITE_RING, terrace, TREES, W, wz, YAW, type Room } from './stackt-plan.ts';

export type Doing = 'Sit' | 'Table' | 'Stool' | 'Idle' | 'Phone' | 'Talk' | 'Laugh' | 'Drink' | 'Queue' | 'Work' | 'Lean';
/** When somebody is there: hours in OPEN; `rain`: under the open sky; `cold`: also in winter, standing. */
export type When = keyof typeof OPEN;
/** x, height of the feet, z, turn, what they do, chance at the best hour, group (those of one come and go together), when, what they are: a guest, somebody of the shop, a cook. */
export type FolkSpot = readonly [x: number, y: number, z: number, yaw: number, act: Doing, p: number, group: number, when: When, who?: 'shop' | 'cook'];
export interface FolkWay { readonly loop: boolean; readonly when: When; readonly dog?: true; /** x, z, height. */ readonly line: readonly (readonly [number, number, number])[]; readonly folk: readonly (readonly [number, number])[] }

/** Share by the hour, as pairs; `sky`: in the open, so that rain and frost keep people away. The gates open Tuesday to Sunday at nine and close at eleven; shops from noon to eight, drinks on weekdays from four. */
export const OPEN = {
  shop: { h: [11.8, 0, 12.2, 0.3, 13.5, 0.75, 15, 1, 17.5, 0.95, 19, 0.7, 19.9, 0.2, 20, 0] }, staff: { h: [11.5, 0, 11.55, 1, 20.2, 1, 20.3, 0], staff: true },
  cafe: { h: [9, 0, 9.2, 0.5, 10.3, 1, 12, 0.8, 15, 0.9, 17, 0.6, 18, 0] }, barista: { h: [8.6, 0, 8.7, 1, 18.2, 1, 18.3, 0], staff: true },
  bar: { h: [15.9, 0, 16.6, 0.35, 18, 0.8, 19.5, 1, 22, 0.9, 22.8, 0.4, 23, 0], early: true }, barman: { h: [15.6, 0, 15.7, 1, 23.2, 1, 23.3, 0], staff: true, early: true },
  garden: { h: [15.9, 0, 16.8, 0.4, 18.2, 0.95, 20.5, 1, 22, 0.7, 22.8, 0.25, 23, 0], early: true, sky: true, seat: true }, kitchen: { h: [11.6, 0, 11.7, 1, 22, 1, 22.1, 0], staff: true },
  yard: { h: [9, 0.05, 11, 0.35, 13, 0.85, 15.5, 1, 19.5, 0.95, 21.5, 0.6, 22.8, 0.1, 23, 0], sky: true }, bench: { h: [9, 0.1, 12, 0.7, 15.5, 1, 20, 0.8, 22.3, 0.2, 23, 0], sky: true, seat: true },
  /** On ground that huts and firs stand on in winter; and what there is only in winter. */ lawn: { h: [9, 0.05, 11, 0.35, 13, 0.85, 15.5, 1, 19.5, 0.95, 21.5, 0.5, 22.5, 0], sky: true, year: 'mild' }, frost: { h: [15.8, 0, 16.6, 0.5, 18, 0.95, 21, 1, 22.4, 0.5, 23, 0], early: true, sky: true, year: 'winter' }, huts: { h: [15.6, 0, 15.7, 1, 22.9, 1, 23, 0], staff: true, early: true, year: 'winter' },
} as const satisfies Record<string, { h: readonly number[]; /** Paid to be there. */ staff?: true; /** At weekends from noon on. */ early?: true; sky?: true; seat?: true; year?: 'mild' | 'winter' }>;
/** How full it is from Sunday to Saturday; on Mondays the gates stay shut. */
export const WEEK = [0.9, 0, 0.55, 0.6, 0.7, 0.9, 1] as const;

const S: FolkSpot[] = [], N = 0, SO = Math.PI, E = -Math.PI / 2, WE = Math.PI / 2; let group = 0;
/** From a place to what one looks at. */
const at = (x: number, z: number, X: number, Z: number): number => Math.atan2(x - X, z - Z), dice = (i: number): number => { const v = Math.sin(i * 91.7 + 3.1) * 23758.545; return v - Math.floor(v); }, one = <T>(l: readonly T[], i: number): T => l[Math.floor(dice(i) * l.length)]!;
const put = (x: number, y: number, z: number, yaw: number, act: Doing, p: number, when: When, who?: 'shop' | 'cook'): void => { S.push([x, y, z, yaw, act, p, group, when, ...(who ? [who] as const : [])] as unknown as FolkSpot); };
/** Two or more who came together. */
const together = (f: () => void): void => { group++; f(); };
const room = (id: string): Room => ROOMS.find((r) => r.id === id)!;
const F = FLOOR;

// ---- the shops: whoever works there first, then those who look round -------------------------------------------------------------------------------------------------
{ const r = room('sneakers'), z = (r.z0 + r.z1) / 2; together(() => put(40.7, F, z + 0.1, E, 'Idle', 1, 'staff', 'shop')); together(() => { put(47.4, F, r.z0 + 0.8, N, 'Idle', 0.8, 'shop'); put(48.3, F, r.z0 + 0.95, at(48.3, r.z0 + 0.95, 47.4, r.z0 + 0.6), 'Talk', 0.8, 'shop'); }); together(() => put(44.6, F, r.z1 - 0.85, SO, 'Idle', 0.55, 'shop')); together(() => put(44.3, F, z, N, 'Sit', 0.4, 'shop')); }
{ const r = room('coffee'), q = r.z0 + 2.35; together(() => { put(45.9, F, r.z0 + 0.86, SO, 'Work', 1, 'barista', 'cook'); }); together(() => put(48.1, F, r.z0 + 0.86, SO, 'Idle', 1, 'barista', 'cook'));
  [[48.1, N], [48.85, WE], [49.6, WE], [50.35, WE]].forEach(([x, a], i) => together(() => put(x!, F, q + 0.05 * i, a!, i === 2 ? 'Phone' : 'Queue', 0.85 - i * 0.16, 'cafe'))); together(() => put(46.6, F, q, N, 'Phone', 0.5, 'cafe'));
  [42.6, 44.6, 46.6, 48.6, 50.3].forEach((x, i) => together(() => { const z = r.z1 - 0.62; put(x - 0.55, F, z, E, 'Table', 0.62, 'cafe'); if (i % 3 !== 1) put(x + 0.55, F, z, WE, 'Table', 0.62, 'cafe'); })); }
{ const r = room('flowers'); together(() => put(40.72, F, r.z0 + 0.85, E, 'Work', 1, 'staff', 'cook')); together(() => { put(45.6, F, r.z0 + 1.42, N, 'Idle', 0.75, 'shop'); put(46.4, F, r.z0 + 1.5, 0.35, 'Talk', 0.75, 'shop'); }); together(() => put(49.2, F, r.z0 + 1.45, N + 0.2, 'Phone', 0.4, 'shop')); }
{ const r = room('gifts'); together(() => put(40.62, F, r.z0 + 1.35, E, 'Idle', 1, 'staff', 'shop')); together(() => put(44.3, F, r.z0 + 0.82, N, 'Idle', 0.7, 'shop')); together(() => { put(47.4, F, r.z0 + 0.9, SO, 'Idle', 0.7, 'shop'); put(48.2, F, r.z0 + 0.92, SO + 0.4, 'Laugh', 0.7, 'shop'); }); }
{ const r = room('coats'); together(() => put(r.x0 + 1.05, F, r.z0 + 0.58, SO, 'Idle', 1, 'staff', 'shop')); together(() => { put(r.x0 + 1.12, F, 5.1, E, 'Idle', 0.7, 'shop'); put(r.x0 + 0.95, F, 6, E - 0.5, 'Talk', 0.7, 'shop'); }); together(() => put(37.95, F, 10, E, 'Sit', 0.45, 'shop')); }
{ const r = room('bar'); together(() => put(r.x1 - 0.82, F, 4.7, WE, 'Work', 1, 'barman', 'cook')); together(() => put(r.x1 - 0.82, F, 7.4, WE, 'Idle', 1, 'barman', 'cook'));
  [[0, 1], [2], [3, 4, 5]].forEach((l) => together(() => l.forEach((i) => put(r.x1 - 2.1, F, 3.6 + i * 0.95, E + (l.length > 1 ? (i === l[0] ? -0.35 : 0.3) : 0), 'Stool', 0.75, 'bar')))); for (const z of [4.3, 5.9, 8.4]) together(() => { for (const o of [-0.3, 0.3]) put(r.x0 + 1, F, z + o, WE, 'Stool', 0.7, 'bar'); }); together(() => { put(r.x0 + 1.8, F, 0.86, SO, 'Sit', 0.7, 'bar'); put(r.x0 + 2.5, F, 0.86, SO, 'Sit', 0.7, 'bar'); }); }
{ const r = room('scoops'); together(() => put(r.x0 + 0.75, F, 6.98, SO, 'Work', 1, 'staff', 'cook')); together(() => { put(r.x0 + 0.95, F, 8.62, N, 'Queue', 0.85, 'shop'); put(r.x0 + 1.7, F, 8.75, 0.3, 'Talk', 0.85, 'shop'); }); together(() => put(r.x0 + 1.5, F, 9.7, N, 'Queue', 0.6, 'shop')); together(() => put(r.x0 + 0.5, F, 11.1, N, 'Table', 0.5, 'shop')); }
{ const r = room('records'), m = (r.x0 + r.x1) / 2; together(() => put(m - 0.7, F, 0.56, SO, 'Idle', 1, 'staff', 'shop')); together(() => put(m - 0.35, F, 4.3, SO, 'Work', 0.75, 'shop')); together(() => { put(m + 0.45, F, 6.32, SO, 'Work', 0.6, 'shop'); put(m - 0.45, F, 6.12, N, 'Idle', 0.6, 'shop'); }); together(() => put(r.x1 - 0.75, F, 8.6, E, 'Idle', 0.5, 'shop')); }
{ const r = room('vintage'); together(() => put(4.05, F, -7.32, SO, 'Idle', 1, 'staff', 'shop')); together(() => put(r.x0 + 0.95, F, -8.7, WE, 'Idle', 0.7, 'shop')); together(() => { put(3.35, F, -9.1, E, 'Idle', 0.55, 'shop'); put(2.75, F, -9.75, E - 0.7, 'Talk', 0.55, 'shop'); }); }
{ const r = room('barber'), x = r.x1 - 1.05; [-9.3, -7.3].forEach((z, i) => together(() => { put(x, F + 0.1, z, E, 'Sit', i ? 0.6 : 0.95, 'shop'); put(x - 0.62, F, z + 0.12, E, 'Work', i ? 0.6 : 0.95, 'shop', 'shop'); })); together(() => put(r.x0 + 0.25, F, -8.3, E, 'Sit', 0.5, 'shop')); }
{ const r = room('nails'); [-9.4, -7.6].forEach((z, i) => together(() => { put(r.x0 + 0.55, F, z - 0.55, SO, 'Table', i ? 0.6 : 0.95, 'shop', 'shop'); put(r.x0 + 0.55, F, z + 0.55, N, 'Table', i ? 0.6 : 0.95, 'shop'); })); }
{ together(() => put(-16.7, F, 6.5, E, 'Idle', 1, 'staff', 'shop')); together(() => { put(-13.8, F, 4.1, N, 'Idle', 0.8, 'shop'); put(-13.05, F, 4.2, 0.25, 'Talk', 0.8, 'shop'); }); together(() => put(-8.6, F, 5.9, SO, 'Idle', 0.6, 'shop')); together(() => put(-11.5, F, 5.9, SO, 'Sit', 0.4, 'shop')); }
{ const z = wz(6); together(() => put(-16.62, F, z + 0.15, E, 'Idle', 1, 'staff', 'shop')); together(() => { put(-11.6, F, z, N, 'Idle', 0.7, 'shop'); put(-10.8, F, z + 0.2, 0.5, 'Laugh', 0.7, 'shop'); }); together(() => put(-8.4, F, z + 0.05, SO, 'Idle', 0.5, 'shop')); }
[[-25.9, 2], [-25.9, 5.4], [-25.9, 8.8], [-22.35, 3.4], [-22.35, 7.6], [-18.8, 2], [-18.8, 5.4], [-18.8, 8.8]].forEach(([x, z], i) => { const s = x! < -23 ? -1 : 1; together(() => put(x! + s * 0.66, F, z! + 0.1, s < 0 ? E : WE, i % 3 === 1 ? 'Phone' : 'Idle', 1, 'staff', 'shop')); if (i % 4 !== 3) together(() => { put(x! - s * 0.72, F, z! - 0.3, s < 0 ? WE : E, 'Idle', 0.72, 'shop'); if (i % 2) put(x! - s * 0.8, F, z! + 0.42, (s < 0 ? WE : E) + 0.3, 'Talk', 0.72, 'shop'); }); });

// ---- the hatches: cooks behind them, a line before them -----------------------------------------------------------------------------------------------------------------
/** From the middle of a wall with a hatch, looking out: way along it, the middle of the hatch. `y0` floor of the kitchen, `y1` of the yard. */
function hatch(x: number, z: number, out: number, y0: number, y1: number, line: number, turn: number, p: number, when: When): void {
  const ox = -Math.sin(out), oz = -Math.cos(out), sx = Math.cos(out) * turn, sz = -Math.sin(out) * turn; together(() => put(x - ox * 0.75, y0, z - oz * 0.75, out, 'Work', 1, 'kitchen', 'cook'));
  for (let i = 0; i < line; i++) { const o = 0.72 + Math.min(i, 1) * 0.35, s = Math.max(0, i - 0.35) * 0.78; if (i % 3 !== 2) together(() => 0); put(x + ox * o + sx * s, y1, z + oz * o + sz * s, i ? at(x + ox * o + sx * s, z + oz * o + sz * s, x + ox * o + sx * (s - 1), z + oz * o + sz * (s - 1)) : out + Math.PI, i === 3 ? 'Phone' : 'Queue', p * (1 - i * 0.13), when); }
}
const K = [0.9833, 0.182] as const, tilt = Math.atan2(-K[1], K[0]);
/** Middle of a hatch in the northern wall of a box that lies along K: `u` from its eastern end. */
const north = (x: number, z: number, len: number, u: number): [number, number] => { const s = len / 2 - u; return [x + K[0] * s + K[1] * 1.219, z + K[1] * s - K[0] * 1.219]; };
for (const [u, n, p] of [[2.3, 4, 0.9], [5.7, 3, 0.75], [9.6, 4, 0.85]] as const) hatch(...north(14, 23.29, 12.19, u), tilt, LOW + 0.12, LOW, n, 1, p, 'yard');
for (const [u, n] of [[2.9, 0], [7.9, 0]] as const) hatch(...north(13.52, 28.62, 12.19, u), tilt, LOW + 0.12, LOW, n, 1, 0, 'yard');
hatch(47.73, 21.75, WE, LOW + 0.12, LOW, 3, -1, 0.9, 'garden'); hatch(45.18, 32.2, WE, LOW + 0.12, LOW, 2, 1, 0.8, 'garden');
hatch(-77.47, 16.18, N, G + 0.12, G, 5, 1, 0.92, 'yard'); hatch(-80.47, 16.18, N, G + 0.12, G, 0, 1, 0, 'yard');
// the stand on the edge of the courtyard
together(() => put(KIOSK.x + 0.5, G, KIOSK.z - 0.58, N, 'Work', 1, 'barman', 'cook')); together(() => { put(KIOSK.x + 0.3, G, KIOSK.z - 1.85, SO, 'Queue', 0.85, 'garden'); put(KIOSK.x + 1.05, G, KIOSK.z - 1.95, SO + 0.6, 'Talk', 0.85, 'garden'); }); together(() => put(KIOSK.x - 0.6, G, KIOSK.z - 1.9, SO, 'Queue', 0.6, 'garden'));

// ---- tables, benches, chairs, fires ---------------------------------------------------------------------------------------------------------------------------------------
/** Guests of a picnic table: two, three or four of them, the first two face each other. */
const picnic = ([x, y, z, a]: readonly [number, number, number, number], p: number, when: When): void => together(() => { const c = Math.cos(a), s = Math.sin(a), k = group, n = 2 + Math.floor(dice(k) * 3), side = dice(k + 0.5) < 0.5 ? 1 : -1; ([[side, 1], [side, -1], [-side, 1], [-side, -1]] as const).slice(0, n).forEach(([l, f]) => { const lx = l * 0.42, lz = f * 0.66; put(x + lx * c + lz * s, y, z - lx * s + lz * c, a + (f > 0 ? N : SO), 'Table', p, when); }); });
GARDEN.forEach((t) => picnic(t, 0.82, 'garden')); LAWN.forEach((t, i) => picnic(t, i < 3 ? 0.7 : 0.6, 'bench')); LANE_TABLES.forEach((t) => picnic(t, 0.65, 'bench'));
HIGH.forEach(([x, y, z], i) => together(() => { const n = 2 + (i % 3 === 0 ? 1 : 0), a0 = dice(i + 40) * 6.28; for (let k = 0; k < n; k++) { const a = a0 + (k * 6.283) / n, X = x + Math.sin(a) * 0.62, Z = z + Math.cos(a) * 0.62; put(X, y, Z, at(X, Z, x, z), one(['Drink', 'Talk', 'Laugh'] as const, i * 7 + k), 0.62, i < 2 || i > 7 ? 'garden' : 'yard'); } }));
BENCHES.forEach(([x, y, z, a], i) => together(() => { const c = Math.cos(a), s = Math.sin(a), out = i === 1 || i === 6 || i === 7 ? (i === 1 ? WE : E) : i === 2 || i === 3 ? E : i === 4 || i > 7 ? N : SO; for (const o of i % 3 ? [-0.4] : [-0.35, 0.35]) put(x + o * c, y, z - o * s, out, 'Sit', 0.45, 'bench'); }));
void CHAIRS; // whoever lies in one of the deck chairs would need another pose
FIRES.forEach(([x, , z], i) => together(() => { for (const [dx, dz] of [[-0.35, 1.0], [0.4, 1.0], [0.1, -1.0]] as const) if (!i || dz > 0) put(x + dx, G, z + dz * (i ? -1 : 1), at(dx, dz * (i ? -1 : 1), 0, 0), one(['Idle', 'Talk', 'Drink'] as const, i * 5 + dx * 9), 0.55, 'yard'); }));

// ---- standing about: on the lookout, on the deck, by the ball court, on the lawns, in the way in ------------------------------------------------------------------------------
const circle = (x: number, y: number, z: number, n: number, p: number, when: When, r = 0.55): void => together(() => { const a0 = dice(x * 3 + z) * 6.28; for (let k = 0; k < n; k++) { const a = a0 + (k * 6.283) / n, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; put(X, y, Z, at(X, Z, x, z), one(['Talk', 'Laugh', 'Talk', 'Drink', 'Phone'] as const, x + k * 3), p, when); } });
circle(LOOK.x0 + 3.6, LOOK.y, LOOK.z0 + 1.6, 3, 0.7, 'yard'); together(() => { put(LOOK.x0 + 0.9, LOOK.y, LOOK.z0 + 0.6, N, 'Phone', 0.6, 'yard'); }); circle(DECK.x0 + 1.7, DECK.y, DECK.z0 + 2.4, 4, 0.7, 'garden', 0.7); together(() => { put(DECK.x1 - 0.45, DECK.y, DECK.z0 + 5.4, E, 'Idle', 0.6, 'garden'); put(DECK.x1 - 0.5, DECK.y, DECK.z0 + 6.2, E + 0.4, 'Drink', 0.6, 'garden'); });
circle(12.7, G, -14.2, 4, 0.6, 'yard', 0.65); circle(-20.5, G, -17.5, 3, 0.45, 'yard'); circle(-34, G, -20.5, 4, 0.45, 'yard', 0.7); circle(28.5, G, -22.5, 3, 0.4, 'yard'); circle(-47.6, G, 19.7, 3, 0.5, 'lawn'); circle(-32.5, G, 19.6, 4, 0.5, 'lawn', 0.7); circle(-9.2, G, 25.2, 3, 0.45, 'yard'); circle(9.3, G, 6.0, 2, 0.6, 'yard'); circle(33.1, G, 11.1, 3, 0.55, 'yard'); circle(-62, terrace(-62), 9.5, 3, 0.5, 'yard'); circle(27, LOW, 23.7, 4, 0.75, 'garden', 0.68); circle(-93.4, G, 8.6, 3, 0.55, 'yard'); circle(CLUB.x1 - 2.2, G, 4.6, 3, 0.7, 'bar'); circle(CLUB.x1 - 2.4, G, -4.4, 3, 0.55, 'bar');

// ---- the clubhouse --------------------------------------------------------------------------------------------------------------------------------------------------------------
{ const f = 0.182, x0 = CLUB.x0 + 0.2, z1 = CLUB.z1 - 0.2; for (const z of [-6.4, -3.2]) together(() => put(x0 + 1.7, f, z, E, 'Work', 1, 'barman', 'cook')); [[-7.6, 'Queue'], [-5, 'Queue'], [-4.2, 'Talk'], [-2, 'Drink']].forEach(([z, a], i) => together(() => put(x0 + 3.72, f, z as number, WE, a as Doing, 0.75 - i * 0.08, 'bar')));
  [-120.5, -116.2, -111.9, -107.6].forEach((x, i) => ([[-8.6, -3.8], [-0.4, 4.4]] as const).forEach(([a, b], j) => { const n = Math.floor((b - a - 0.35) / 0.62) + 1; for (let k = 0; k + 1 < n; k += 3) together(() => { const p = 0.5 + 0.3 * dice(i * 9 + j * 5 + k); for (const s of [-1, 1]) for (const q of dice(i + j * 3 + k * 7) < 0.55 ? [0, 1] : [0]) put(x + s * 0.78, f, a + 0.35 + (k + q) * 0.62, s > 0 ? WE : E, 'Table', p, 'bar'); }); }));
  [0, 2, 3, 5].forEach((i) => together(() => put(-119.4 + i * 1.25, f, z1 - 1.25, SO, 'Work', 0.6, 'bar'))); circle(-103.8, f, 1.2, 3, 0.6, 'bar'); together(() => { put(-124.2, f + 0.36, 5.0, N - 0.6, 'Idle', 0.8, 'bar'); }); }

// ---- winter: on the ice, before the huts, round the big fir, in the tunnel of lights ------------------------------------------------------------------------------------------------
{ const y = G + 0.077, X = ICE.x, Z = ICE.z; together(() => { put(X - 5.4, y, Z - 1.5, E, 'Idle', 0.85, 'frost'); put(X - 5.5, y, Z + 0.3, E + 0.3, 'Talk', 0.85, 'frost'); put(X - 6.2, y, Z + 1.7, E + 0.5, 'Laugh', 0.85, 'frost'); }); together(() => { put(X + 5.9, y, Z + 4.6, WE - 0.4, 'Idle', 0.75, 'frost'); put(X + 6.4, y, Z + 3.4, WE, 'Laugh', 0.75, 'frost'); }); together(() => { put(X + 2.6, y, Z - 4.6, 0.6 + SO, 'Phone', 0.55, 'frost'); put(X + 3.6, y, Z - 4.4, WE + 0.6, 'Talk', 0.55, 'frost'); }); circle(X - 2.5, G, Z + 9.2, 3, 0.7, 'frost'); circle(X + 6.2, G, Z + 9.6, 2, 0.6, 'frost'); }
HUTS.forEach(([x, z, a], i) => { const c = Math.cos(a), s = Math.sin(a), p = (u: number, v: number): [number, number] => [x + u * c + v * s, z - u * s + v * c]; together(() => { const [X, Z] = p(0.2 - 0.3 * i, 0.1); put(X, G + 0.13, Z, a, 'Work', 1, 'huts', 'cook'); }); together(() => { for (const [u, v] of i % 2 ? [[-0.5, -1.75], [0.2, -1.8]] : [[0.4, -1.75], [1.0, -1.85], [0.6, -2.6]]) { const [X, Z] = p(u!, v!); put(X, G, Z, a + SO + (u! - 0.3) * 0.4, v! < -2 ? 'Queue' : u! > 0.9 ? 'Talk' : 'Idle', 0.8, 'frost'); } }); });
circle(6.4, G, 10.7, 3, 0.8, 'frost', 0.6); circle(8.9, G, 10.7, 4, 0.7, 'frost', 0.66); together(() => { const [x, , z] = FIRES[1]!; for (const [dx, dz, act] of [[-1.15, -0.4, 'Idle'], [-1.1, 0.4, 'Laugh'], [1.15, -0.1, 'Drink']] as const) put(x + dx, G, z + dz, at(dx, dz, 0, 0), act, 0.85, 'frost'); }); // between the stand and the fire
for (const [x, z, n] of [[-40.6, 17.9, 3], [-34.2, 18.1, 4], [-21.5, 22.3, 3]] as const) circle(x, G, z, n, 0.7, 'frost', 0.62); together(() => { put(TREES.tall[0] + 1.9, G, TREES.tall[1] + 1.1, at(1.9, 1.1, 0, 0), 'Phone', 0.75, 'frost'); put(TREES.tall[0] + 1.2, G, TREES.tall[1] + 1.75, at(1.2, 1.75, 0, 0), 'Idle', 0.75, 'frost'); }); together(() => { put(-46.2, G, 16.1, WE, 'Phone', 0.6, 'frost'); put(-47.7, G, 16.2, E, 'Laugh', 0.6, 'frost'); });

/** Ways to stroll beside the lanes: through the garden, out of the shops into the lane, round the lawns, two of them with a dog. */
const g = G + 0.02, LINES: readonly FolkWay[] = [
  { loop: true, when: 'garden', folk: [[0.05, 1], [0.22, 2], [0.45, 1], [0.6, 1], [0.8, 2]], line: [[29.4, 23.6, LOW], [35.3, 26.9, LOW], [44.2, 28.0, LOW], [45.7, 27.75, LOW], [45.95, 26, LOW], [45.95, 20.5, LOW], [45.8, 18.3, LOW], [37.4, 17.35, LOW], [36.6, 19.2, LOW], [35.6, 20.9, LOW], [30.6, 21.3, LOW]] },
  { loop: false, when: 'garden', folk: [[0, 1], [0, 2]], line: [[32.4, 24.4, LOW], [32.4, 19.75, LOW], [32.4, 16.45, g], [32.4, 15.3, g]] }, { loop: false, when: 'shop', folk: [[0, 1], [0, 1]], line: [[mx(3), 11.2, F], [mx(3), 12.3, F], [mx(3), 12.7, g], [mx(3) + 0.8, 14.6, g]] },
  { loop: false, when: 'cafe', folk: [[0, 1], [0, 1]], line: [[46.9, -1.65, F], [51.2, -1.6, F], [52.1, bz(6), F], [52.6, bz(6), g], [55.4, bz(6) + 1, g]] }, { loop: false, when: 'shop', folk: [[0, 1]], line: [[-9, wz(4) + 1.2, F], [-5.6, wz(4), F], [-4.8, wz(4), g], [-3, wz(4) + 1, g]] }, { loop: false, when: 'shop', folk: [[0, 1]], line: [[rx(1), -7.4, F], [rx(1), -5.4, F], [rx(1), -4.8, g], [rx(1) + 0.4, -3.2, g]] },
  { loop: true, when: 'yard', dog: true, folk: [[0.1, 1], [0.6, 1]], line: [[-17.6, -13, g], [-44.8, -13, g], [-45.8, -14.4, g], [-45.8, -22.4, g], [-44.6, -23.6, g], [-17.6, -23.6, g], [-16.2, -22.2, g], [-16.2, -14.4, g]] },
  { loop: true, when: 'lawn', dog: true, folk: [[0.3, 1], [0.75, 2]], line: [[-24, 18.2, g], [-24, 25.2, g], [-26, 25.6, g], [-42, 22.6, g], [-53, 21.4, g], [-54, 20.4, g], [-54, 18.9, g], [-52, 18.3, g]] },
];

const H = (l: readonly number[]): [number, number] => W([l[0]!, l[1]!]) as [number, number];
/** All of it in the world. */
export const SPOTS: readonly FolkSpot[] = S.map(([x, y, z, yaw, ...rest]) => { const [X, Z] = H([x, z]); return [X, y, Z, yaw + YAW, ...rest] as const; });
export const WAYS: readonly FolkWay[] = LINES.map((w) => ({ ...w, line: w.line.map(([x, z, y]) => [...H([x, z]), y] as const) }));
/** Where music comes from: under the sails of the garden, out of the tap room, out of the open door of the clubhouse. */
export const MUSIC = { garden: H([35, 27.5]), tap: H([13.9, 13]), club: H([CLUB.x1 - CLUB.porch + 0.5, 3.9]) } as const;
/** What encloses the market, for the question whether somebody is inside. */
export const SITE: readonly number[] = W([...SITE_RING, ]);
/** Middle of the clubhouse and half its size with its porch: it lies west of the ring. */
export const HALL: readonly [number, number, number] = [...H([(CLUB.x0 + CLUB.x1) / 2, (CLUB.z0 + CLUB.z1) / 2]), 19];
