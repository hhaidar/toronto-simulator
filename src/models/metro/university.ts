/**
 * The three stations under University Avenue (1963), a platform between two tracks each. St. Andrew: panels of white enamel behind the tracks with a dark green band,
 * two rows of columns in dark green mosaic. Osgoode: the same bones in cream and dark blue-grey. St. Patrick: two round tunnels side by side, green and grey metal.
 */
import { S, surface } from '../../world/metro-surfaces.ts';
import type { Geo } from '../../core/geo.ts';
import { arrow, bullet, dome, hanging, put, speaker } from './parts.ts';
import { conduit, Face, line, plate, quarter, Site, sweep, type V2 } from './kit.ts';
import { passages, platformStair, STAIR, streetStair, type Look } from './ways.ts';
import { gates, mapAt, shutterDoor } from './hall.ts';
import { dressHall } from './fare.ts';
import { between, clip, edge, edgeLamp, ends, facingTo, floors, LOW, middleLamps, pillars, platformWallsOf, ringOf, roof, stairBox, trackRoom, type Panels } from './centre.ts';
import { along, arrivals, binsAt, clearTo, hung, lampLine, row, seat, waiting } from './dress.ts';

type RGB = [number, number, number]; const paint = (n: string, c: RGB, rough = 0.5, w = 0, joint = 0.006, jc: RGB = [0.5, 0.5, 0.48]) => surface(n, { color: c, rough, pattern: { kind: 'paint', uneven: 0.015, stain: 0.12, ...(w && { w, joint, jointColor: jc }) } }), mosaic = (n: string, c: RGB, jc: RGB) => surface(n, { color: c, rough: 0.12, pattern: { kind: 'tiles', w: 0.052, h: 0.21, joint: 0.004, jointColor: jc, tone: 0.16, tilt: 0.012, edge: 0.003, grime: 0.14 } });
const U = {
  floor: surface('uni.floor', { color: [0.74, 0.73, 0.71], rough: 0.12, pattern: { kind: 'terrazzo', chip: 0.012, contrast: 0.8, dark: 0.12, w: 1.0, h: 1.0, joint: 0.004, jointColor: [0.48, 0.47, 0.46] } }), lane: surface('uni.lane', { color: [0.24, 0.23, 0.23], rough: 0.35, pattern: { kind: 'tiles', w: 0.1, h: 0.2, joint: 0.003, jointColor: [0.36, 0.35, 0.34], tone: 0.1, tilt: 0.003, edge: 0.002, grime: 0.15 } }),
  over: surface('uni.over', { color: [0.15, 0.125, 0.11], rough: 0.92, pattern: { kind: 'cast', tex: 'concrete_wall', stain: 0.5 } }), roof: paint('uni.roof', [0.9, 0.89, 0.86], 0.42, 2.44), base: surface('uni.base', { color: [0.72, 0.71, 0.69], rough: 0.25, pattern: { kind: 'terrazzo', chip: 0.01, contrast: 0.7, dark: 0.14 } }),
  white: paint('andrew.white', [0.93, 0.935, 0.93], 0.12, 0.61, 0.007, [0.42, 0.43, 0.43]), green: mosaic('andrew.green', [0.055, 0.1, 0.085], [0.2, 0.25, 0.22]), band: paint('andrew.band', [0.05, 0.16, 0.12], 0.2, 0.61), wall: mosaic('andrew.wall', [0.47, 0.67, 0.72], [0.6, 0.68, 0.7]),
  cream: paint('osgoode.cream', [0.91, 0.87, 0.75], 0.13, 0.61, 0.007, [0.44, 0.42, 0.37]), slate: mosaic('osgoode.slate', [0.09, 0.13, 0.19], [0.24, 0.27, 0.31]), trim: paint('osgoode.trim', [0.07, 0.11, 0.18], 0.2, 0.61), pale: mosaic('osgoode.pale', [0.83, 0.8, 0.7], [0.62, 0.6, 0.53]),
  mint: paint('patrick.green', [0.42, 0.66, 0.5], 0.2, 1.22, 0.012, [0.2, 0.3, 0.24]), grey: paint('patrick.grey', [0.7, 0.73, 0.71], 0.3, 1.22, 0.012, [0.34, 0.36, 0.35]), arch: paint('patrick.arch', [0.88, 0.89, 0.86], 0.4, 1.22, 0.012, [0.4, 0.41, 0.4]), pier: mosaic('patrick.pier', [0.16, 0.34, 0.25], [0.3, 0.42, 0.35]),
};
export interface CentreDress {
  main: number; band: number; pillar: number; hall: number; /** On the walls behind the tracks, twice as large as below it. */ title: string; below: string; street: string; ink: number; hallLamps: [number, number, number, number][]; on: number[]; /** A row of gates across a passage: x, s, which way the street is. */ row?: [number, number, number]; seed: number;
}
const name = (d: CentreDress) => (g: Geo, f: Face, u: number): void => { line(g, f, 'geo', d.title, u, 1.62, 0.2, d.ink, { d: 0.002, track: 0.14 }); line(g, f, 'geo', d.below, u, 1.46, 0.07, d.ink, { d: 0.002, track: 0.14 }); };
/** Trains to both sides: a sign across the middle of the platform. */
const both = (site: Site, y: number, s: number): void => { put(site, hanging(2.7, 0.3, 0.3, (g, q) => { const n = q.ux > 0; for (const e of [-1, 1]) { const to = e > 0 === n ? 'Northbound' : 'Southbound'; arrow(g, q, e * 1.2, 0, 0.09, e > 0 ? 0 : 180, S.signWhite); bullet(g, q, e * 1.0, 0, 0.08); line(g, q, 'sans', to, e * 0.5, -0.04, 0.095, S.signWhite, { d: 0.003 }); } }), 0, y + 2.5, -s, 0, 'p', 90); };

/** Everything upstairs: hall, passages, stairs. */
export function upstairs(site: Site, look: Look, d: CentreDress, ceil: number, head: number): void {
  const st = site.st, p = st.passage!; passages(site, look); let i = 0; for (const q of site.flights) { if (q.f.kind === 'street') streetStair(site, q, i, look, { y: p, ceil }); else platformStair(site, q, i, look, head, ceil); i++; }
  for (const [x0, s0, x1, s1] of d.hallLamps) lampLine(site, x0, s0, x1, s1, ceil, p); arrivals(site, p, ceil, d.on); if (d.row) { const [x, s, yaw] = d.row, ux = Math.cos(yaw), uz = -Math.sin(yaw), a = clearTo(site, x, -s, -ux, -uz, p), b = clearTo(site, x, -s, ux, uz, p); gates(site, x + (ux * (b - a)) / 2, -s + (uz * (b - a)) / 2, a + b, yaw, p); }
  for (const w of site.walls) if (w.kind === 0 && Math.abs(w.y0 - p) < 0.01 && w.f.len > 7 && Math.abs(w.f.uz) > 0.9) mapAt(site, new Face([w.f.o[0], p, w.f.o[2]], w.f.ux, w.f.uz, w.f.len), w.f.len / 2);
  dressHall(site, p);
}
/** What stands and hangs on a platform between two tracks. `posts`: where columns or piers stand; `cuts`: stairs. */
function furnish(site: Site, d: CentreDress, cuts: [number, number][], taken: (x: number, s: number, half: number) => boolean): void {
  const y = site.st.platform, H = site.st.half; const foots = site.flights.filter((q) => q.f.kind === 'platform').map((q) => { const p = q.p(q.run, 0, 0); return { s: -p[2], way: -Math.sign(q.dz) }; });
  for (const e of [-1, 1]) {
    const track = e > 0 ? 0 : 1, f = e > 0 ? new Face([7.05, y, -H], 0, 1, 2 * H) : new Face([-7.05, y, H], 0, -1, 2 * H), u = (s: number) => (e > 0 ? H - s : H + s); along(site, { f, u, name: name(d), track, high: 0.55 }, row(-64, 64, 5.2, d.seed + (e > 0 ? 0 : 5), () => true).filter((t) => t[0] === 'name' || t[0] === 'poster'), false);
    for (let s = -66; s < 68; s += 6.1) line(site.g(-s, 'p', 60), f, 'geo', d.title, u(s), 2.46, 0.075, S.signWhite, { d: 0.002, track: 0.14 });
    hung(site, e * 2.75, y, e, track, d.street, [], { ways: [-60, -36, 8, 57], screens: [-44, 48], clocks: [] }); waiting(site, y, e * 2.62, e * 2.3, track, (s) => !taken(e * 1.9, s, 0.35)); for (const [x, v, r] of [[3.75, 2.93, 0.014], [2.5, 2.8, 0.018], [2.42, 2.8, 0.012]] as const) conduit(site, e * x, y + v, -H, H, r); for (let s = -H + 5; s < H; s += 7.3) put(site, speaker(U.roof), e * 2.2, y + 2.82, -s, 0, 'p', 45);
  }
  for (const [a, b] of between(H, cuts)) for (let s = a + 5; s < b - 4; s += 9.2) { if (taken(0, s, 1.2)) continue; for (const e of [-1, 1]) seat(site, e * 0.06, y, s, (e * Math.PI) / 2, e > 0 ? 0 : 1); if (s + 4 < b - 2 && !taken(0, s + 4, 0.6)) binsAt(site, 0, y, s + 4, 0); put(site, dome(), 0, y + 3.18, -s - 2, 0, 'p', 45); }
  for (const q of foots) { both(site, y, q.s + q.way * 3.4); put(site, hanging(1.5, 0.28, 0.4, (g, f) => { arrow(g, f, -0.6, 0, 0.085, 90, S.signWhite); line(g, f, 'sans', 'EXIT', -0.28, -0.05, 0.1, S.exitRed, { d: 0.003 }); line(g, f, 'sans', d.street, 0.32, -0.04, 0.075, S.signWhite, { d: 0.003 }); }), 0, y + 2.78, -(q.s + q.way * 0.3), 0, 'p', 90); }
}

/** St. Andrew and Osgoode. */
function columnHall(site: Site, d: CentreDress): void {
  const st = site.st, y = st.platform, H = st.half, wallLook = { base: [0.12, 0.03, U.base, 0] as [number, number, number, number], courses: [[4, d.pillar]] as [number, number][] }, hall = { base: wallLook.base, courses: [[0.95, d.pillar], [2.3, d.hall], [9, d.main]] as [number, number][] }, look: Look = { wall: wallLook, hall, floor: U.floor, hallFloor: U.floor, ceiling: U.roof, hallCeiling: U.roof, stair: STAIR };
  const panels: Panels = { low: S.concreteDark, courses: [[2.4, d.main], [2.62, d.band]], over: U.over }, half: V2[] = [[3.28, LOW], [3.28, 2.86], [1.35, 2.86], [0.95, 3.24], [0, 3.24]], pts = [...half, ...half.slice(0, 4).reverse().map(([x, v]) => [-x, v] as V2)], mats = pts.slice(1).map(() => U.roof);
  floors(site, look); for (const e of [-1, 1] as const) { edge(site, e * 3.4, -e as 1 | -1); trackRoom(site, e * 3.4, e * 7.1, panels, U.over); }
  const stairs = site.flights.filter((q) => q.f.kind === 'platform'), cuts = stairs.map((q) => { const a = -q.z, b = -q.p(q.run, 0, 0)[2]; return [Math.min(a, b), Math.max(a, b)] as [number, number]; }), taken = (x: number, s: number, h: number) => (Math.abs(x) < 1.5 ? cuts.some(([a, b]) => s + h > a - 0.5 && s - h < b + 0.5) : false) || (Math.abs(x) > 1.5 && Math.abs(((s + 100 * 4.6 + 2.3) % 4.6) - 2.3) < 0.36 + h && !cuts.some(([a, b]) => s > a - 1.7 && s < b + 1.7));
  roof(site, pts, mats, cuts.map(([a, b]) => [a, b, -1.25, 1.25])); platformWallsOf(site, look, () => 3.3); for (const q of stairs) stairBox(site, q, look, 3.3, 2.45); ends(site, [[5.05, 3.4, 7.1], [-5.05, -7.1, -3.4]]);
  pillars(site, look, [-1.9, 1.9], 0.58, 0.72, 4.6, 2.88, (_, s) => !cuts.some(([a, b]) => s > a - 1.7 && s < b + 1.7));
  // two dark lanes in the floor beside the columns
  for (const e of [-1, 1]) for (const [a, b] of between(H, cuts)) site.g(-(a + b) / 2, 'p', 120).use(U.lane).quad([e * 1.3 - 0.16, y + 0.003, -a], [e * 1.3 + 0.16, y + 0.003, -a], [e * 1.3 + 0.16, y + 0.003, -b], [e * 1.3 - 0.16, y + 0.003, -b], [[0, a], [0.32, a], [0.32, b], [0, b]]);
  for (const e of [-1, 1]) edgeLamp(site, e * 3.12, 2.85, [-7.2, 7.2]); middleLamps(site, 0, 3.235, [-3.4, 3.4], between(H, cuts)); doors(site); furnish(site, d, cuts, taken); upstairs(site, look, d, -1.9, 2.45);
}
/** Steel doors where the platforms end. */
export function doors(site: Site): void { for (const w of site.walls) if (w.kind === 0 && Math.abs(w.y0 - site.st.platform) < 0.01 && Math.abs(w.f.uz) < 0.1 && w.f.len > 2.5 && Math.abs(Math.abs(w.f.o[2]) - site.st.half) < 0.05) shutterDoor(site.g(w.f.o[2], 'p', 120), w.f, w.f.len / 2, 'Authorized personnel only'); }

export const standrew = (site: Site): void => columnHall(site, { main: U.white, band: U.band, pillar: U.green, hall: U.wall, title: 'ST ANDREW', below: 'KING STREET', street: 'King St', ink: S.black, hallLamps: [[0, 20.5, 0, 30.5], [-7, 25.5, 9, 25.5]], on: [18, 5.5, 3.9, 7.6], seed: 0 });
export const osgoode = (site: Site): void => columnHall(site, { main: U.cream, band: U.trim, pillar: U.slate, hall: U.pale, title: 'OSGOODE', below: 'QUEEN STREET', street: 'Queen St', ink: S.black, hallLamps: [[-8, -11.5, 8, -11.5], [12, -11.5, 27, -11.5], [-20, -11.5, -12, -11.5]], on: [12, 6, 8.5, 11], seed: 3 });

/** St. Patrick: a platform in each of two tubes, with openings between the piers that part them. */
export function stpatrick(site: Site): void {
  const d: CentreDress = { main: U.mint, band: U.pier, pillar: U.pier, hall: U.grey, title: 'ST PATRICK', below: 'DUNDAS STREET', street: 'Dundas St', ink: S.black, hallLamps: [[-8, -6.2, 8, -6.2], [12, -6, 23, -6], [-19, -6, -12, -6]], on: [-7, -20, 14, 19], row: [-13.4, -5.3, -Math.PI / 2], seed: 6 }; /* (one row of gates for both western stairs, where their passage turns to the hall) */
  const st = site.st, y = st.platform, bed = st.bed, H = st.half, wallLook = { base: [0.12, 0.02, U.base, 0] as [number, number, number, number], courses: [[4, U.pier]] as [number, number][] }, look: Look = { wall: wallLook, hall: { base: wallLook.base, courses: [[0.95, U.pier], [2.3, U.mint], [9, U.grey]] }, floor: U.floor, hallFloor: U.floor, ceiling: U.arch, hallCeiling: U.roof, stair: STAIR };
  // half a tube: straight up behind the track, then round, down to the pier in the middle
  const cx = 3.95, rx = 3.35, ry = 2.9, v0 = 0.9, arc = quarter(cx, v0, rx, ry, 0, 180, 26), side: V2[] = [[7.3, bed - y], [7.3, -0.2], ...arc], mat = (v: number, x: number) => (v < 0.05 ? S.concreteDark : x > cx ? (v < 0.9 ? U.grey : v < 2.35 ? U.mint : v < 2.6 ? U.pier : U.arch) : U.arch), ms = side.slice(1).map((b, i) => mat((b[1] + side[i]![1]) / 2, b[0])), up = (p: V2[]): V2[] => p.map(([x, v]) => [x, v + y]);
  const stairs = site.flights.filter((q) => q.f.kind === 'platform'), cuts = stairs.map((q) => { const a = -q.z, b = -q.p(q.run, 0, 0)[2]; return [Math.min(a, b), Math.max(a, b)] as [number, number]; }), piers: [number, number][] = [[-70, -58], [-54, -44], [-40, -30], [18, 30], [34, 46], [50, 70]], shut = [...piers, ...cuts], open = between(H, shut), low = 2.4;
  const [p1, m1] = clip(side, ms, 1.3, 9), i1 = 3.95 - 3.35 * Math.sqrt(1 - ((low - v0) / ry) ** 2), [p2, m2] = clip(side, ms, i1, 9), [p3, m3] = clip(side, ms, 0.6, 9), o = { smooth: true, rays: true }, mirror = (p: V2[]): V2[] => up(p).map(([x, v]) => [-x, v] as V2).reverse();
  for (const [list, p, m] of [[cuts, p1, m1], [piers, p3, m3], [open, p2, m2]] as [[number, number][], V2[], number[]][]) for (const [a, b] of list) { sweep(site, 'p', up(p), m, a, b, o); sweep(site, 'p', mirror(p), [...m].reverse(), a, b, o); }
  // openings: a flat ceiling, and the thickness of the tubes at both ends
  for (const [a, b] of open) { sweep(site, 'p', up([[i1, low], [-i1, low]]), U.grey, a, b, { rays: true }); for (const [s, n] of [[a, -1], [b, 1]] as const) for (const e of [-1, 1]) { if (Math.abs(s) > H - 0.1) continue; const inner = cuts.some(([p, q]) => Math.abs(p - s) < 0.05 || Math.abs(q - s) < 0.05) ? 1.3 : 0.6, f = facingTo(0, -s, 0, n, 2, y), l: V2[] = [[inner, 0], [inner, low]], c = arc.filter(([x, v]) => x < cx && v < low && x >= inner - 0.01); const L: V2[] = [...l, [Math.max(i1, inner), low], ...c, [0.6, 0]]; if (inner > 1) continue; for (const g of [site.g(-s), site.rays]) plate(g.use(U.pier), f, L.map(([x, v]) => [1 + e * n * x, v] as V2)); } }
  floors(site, look); for (const e of [-1, 1] as const) { edge(site, e * 3.4, -e as 1 | -1); sweep(site, 'p', e > 0 ? [[3.0, bed], [7.35, bed]] : [[-7.35, bed], [-3.0, bed]], S.slab, -H - 14, H + 14, { rays: true }); }
  platformWallsOf(site, look, (w) => (w.f.len > 2.5 && Math.abs(w.f.uz) < 0.1 ? 3.9 : low), (w) => Math.abs(Math.abs(w.f.o[2]) - H) < 0.05 && Math.abs(w.f.uz) < 0.1); for (const q of stairs) stairBox(site, q, look, 2.72, 2.4);
  // both ends: a wall with the mouth of the bored tunnel in it, and that tunnel as far as the line takes over
  const inside = ([x, v]: V2): V2 => { const a = Math.abs(x) - cx, b = Math.max(0, v - v0), k = Math.hypot(a / (rx - 0.05), b / (ry - 0.05)); return k > 1 ? [Math.sign(x) * (cx + a / k), v > v0 ? v0 + b / k : v] : [x, v]; };
  for (const e of [-1, 1] as const) { const ring = ringOf(site, e * 5.05).map(([x, v]) => [x, v - y] as V2); for (const [a, b] of [[-H - 14, -H], [H, H + 14]] as const) sweep(site, 'p', up(ring), S.rings, a, b, o); for (const n of [-1, 1] as const) { const f = facingTo(0, -n * H, 0, n, 2, y), hole = ring.map(inside).map(([x, v]) => [1 + n * x, Math.max(v, bed - y)] as V2), out: V2[] = [[0, bed - y - 0.2], ...side.map(([x, v], i) => [e * x, i ? v : v - 0.2] as V2), [e * 0.6, 0], [0, 0]].map(([x, v]) => [1 + n * x!, v!] as V2); for (const g of [site.g(-n * H), site.rays]) plate(g.use(U.grey), f, out, [hole]); } }
  const taken = (x: number, s: number, h: number) => shut.some(([a, b]) => s + h > a - 0.5 && s - h < b + 0.5) && Math.abs(x) < 1.6; for (const e of [-1, 1]) edgeLamp(site, e * 3.05, 3.05, [e > 0 ? 0.4 : -7.4, e > 0 ? 7.4 : -0.4], 0.62);
  middleLamps(site, 0, low - 0.004, [-3.4, 3.4], open, 2.2); furnishTubes(site, d, open, taken); upstairs(site, look, d, -1.9, 2.4);
}
function furnishTubes(site: Site, d: CentreDress, open: [number, number][], taken: (x: number, s: number, half: number) => boolean): void {
  const y = site.st.platform, H = site.st.half, put1 = (e: number, s: number, yaw: number, k: number) => (k % 3 === 2 ? binsAt(site, e * 0.66, y, s, yaw) : seat(site, e * 0.66, y, s, yaw, e > 0 ? 0 : 1));
  for (const e of [-1, 1]) {
    const track = e > 0 ? 0 : 1, f = e > 0 ? new Face([7.27, y, -H], 0, 1, 2 * H) : new Face([-7.27, y, H], 0, -1, 2 * H), u = (s: number) => (e > 0 ? H - s : H + s); // the signs with the name are flat boards in front of the round wall
    for (let s = -62; s < 66; s += 9.4) { const g = site.g(-s, 'p', 120), P: V2[] = [[u(s) - 1.15, 1.42], [u(s) + 1.15, 1.42], [u(s) + 1.15, 1.98], [u(s) - 1.15, 1.98]]; plate(g.use(S.signWhite), f, P, [], 0.42); plate(g.use(S.steelGrey), f, [[P[0]![0] - 0.03, 1.39], [P[1]![0] + 0.03, 1.39], [P[1]![0] + 0.03, 2.01], [P[0]![0] - 0.03, 2.01]], [], 0.415); line(g, f, 'geo', d.title, u(s), 1.66, 0.19, d.ink, { d: 0.422, track: 0.12 }); line(g, f, 'geo', d.below, u(s), 1.51, 0.07, d.ink, { d: 0.422, track: 0.12 }); }
    let k = e > 0 ? 0 : 1; for (const [a, b] of [[-54, -44], [-40, -30], [18, 30], [34, 46]] as const) for (const s of [a + 2.6, b - 2.6]) put1(e, s, (e * Math.PI) / 2, k++);
    hung(site, e * 2.5, y, e, track, d.street, [], { ways: [-60, -36, 14.5, 57], screens: [-42, 32], clocks: [48] }); waiting(site, y, e * 2.62, e * 2.2, track, (s) => !taken(3, s, 0.3));
  }
  for (const [a, b] of open) if (b - a > 3) both(site, y - 0.32, (a + b) / 2);
}
