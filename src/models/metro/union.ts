/**
 * Union (1954, second platform 2014): the old platform between the tracks in white tiles and brown, the new one on the south side in grey and white with a dark beam
 * over its edge. A wall of lit glass stands between them. The hall lies over both, under Front Street.
 */
import { S, surface } from '../../world/metro-surfaces.ts';
import type { Geo } from '../../core/geo.ts';
import { arrow, bullet, hanging, put } from './parts.ts';
import { bins, conduit, deck, Face, line, plate, Site, sweep, type V2 } from './kit.ts';
import { hallLamps, passages, STAIR, streetStair, wall, type Look } from './ways.ts';
import { gates, machines, mapAt } from './hall.ts';
import { dressHall, fareLine } from './fare.ts';
import { balustrades, between, edge, edgeLamp, ends, facingTo, floors, LOW, middleLamps, pillars, platformWallsOf, roof, stairBox, trackRoom, wellStair } from './centre.ts';
import { along, binsAt, clearTo, hung, lampLine, row, seat, waiting, type Thing } from './dress.ts';
import { doors } from './university.ts';

type RGB = [number, number, number]; const paint = (n: string, c: RGB, rough = 0.5, w = 0, h = 0, joint = 0.006, jc: RGB = [0.5, 0.5, 0.48]) => surface(`union.${n}`, { color: c, rough, pattern: { kind: 'paint', uneven: 0.015, stain: 0.1, ...(w && { w, h, joint, jointColor: jc }) } });
const U = {
  tile: surface('union.tile', { color: [0.9, 0.885, 0.84], rough: 0.1, pattern: { kind: 'tiles', w: 0.2032, h: 0.3048, joint: 0.0035, jointColor: [0.55, 0.54, 0.5], tone: 0.03, tilt: 0.0045, edge: 0.003, grime: 0.22 } }), brown: surface('union.brown', { color: [0.42, 0.24, 0.14], rough: 0.16, pattern: { kind: 'tiles', w: 0.1, h: 0.1, joint: 0.004, jointColor: [0.35, 0.28, 0.22], tone: 0.14, tilt: 0.006, edge: 0.003, grime: 0.2 } }),
  paver: surface('union.paver', { color: [0.56, 0.47, 0.41], rough: 0.32, pattern: { kind: 'tiles', w: 0.2, h: 0.1, bond: 0.5, joint: 0.003, jointColor: [0.4, 0.34, 0.3], tone: 0.08, tilt: 0.004, edge: 0.002, grime: 0.25 } }), slab: surface('union.slab', { color: [0.66, 0.66, 0.65], rough: 0.22, pattern: { kind: 'tiles', w: 0.6, h: 0.6, joint: 0.003, jointColor: [0.42, 0.42, 0.42], tone: 0.035, tilt: 0.001, edge: 0.001, grime: 0.16 } }),
  panel: paint('panel', [0.92, 0.92, 0.905], 0.16, 1.2, 0.6, 0.008, [0.4, 0.4, 0.4]), slats: paint('slats', [0.78, 0.76, 0.7], 0.45, 1000, 0.12, 0.02, [0.07, 0.065, 0.06]), white: paint('white', [0.91, 0.91, 0.89], 0.4, 1.5, 0.6, 0.012, [0.3, 0.3, 0.3]), beam: paint('beam', [0.12, 0.13, 0.145], 0.28, 2.4), over: surface('union.over', { color: [0.1, 0.095, 0.09], rough: 0.92, pattern: { kind: 'cast', tex: 'concrete_wall', stain: 0.4 } }), rust: surface('union.rust', { color: [0.55, 0.14, 0.06], rough: 0.25 }), ink: surface('union.ink', { color: [0.17, 0.18, 0.2], rough: 0.3 }),
};
const GLASS = ([[0.05, 0.16, 0.36], [0.4, 0.06, 0.08], [0.42, 0.2, 0.04], [0.06, 0.26, 0.22], [0.24, 0.09, 0.32], [0.5, 0.42, 0.3]] as RGB[]).map((c, i) => surface(`union.glass${i}`, { color: c.map((v) => v * 0.5) as RGB, rough: 0.07, glow: c.map((v) => Math.min(1, v * 1.7)) as RGB, power: 0.75 }));

export function union(site: Site): void {
  const st = site.st, y = st.platform, H = st.half, p = st.passage!, ceil = -1.6, base: [number, number, number, number] = [0.14, 0.02, S.steelBlack, 0];
  const old: Look = { wall: { base, courses: [[4, U.tile]] }, hall: { base, courses: [[9, U.panel]] }, floor: U.paver, hallFloor: U.slab, ceiling: U.slats, hallCeiling: U.white, stair: STAIR }, fresh: Look = { ...old, wall: { base, courses: [[4, U.panel]] }, floor: U.slab }, piers: Look = { ...old, wall: { base, courses: [[4, U.brown]] } };
  // floors: the old platform first, then the new one
  { const a = st.areas; st.areas = a.filter((q) => q.kind !== 'platform' || q.poly.outer.length === 8 && (q.poly.holes?.length ?? 0) > 2); floors(site, old); st.areas = a.filter((q) => q.kind !== 'platform' || !((q.poly.holes?.length ?? 0) > 2)); floors(site, fresh); st.areas = a; }
  edge(site, -3.4, 1); edge(site, 3.4, -1); edge(site, 6.7, 1); trackRoom(site, -3.4, -7.1, { low: S.concreteDark, courses: [[2.62, U.tile]], over: U.over }, U.over); trackRoom(site, 3.4, 6.7, null, U.over); sweep(site, 'p', [[6.7, st.bed], [7.1, st.bed]], S.slab, -H - 14, H + 14, { rays: true });
  ends(site, [[-5.05, -7.1, -3.4], [5.05, 3.4, 6.7]]);
  const stairs = site.flights.filter((q) => q.f.kind === 'platform'), span = (q: (typeof stairs)[number]): [number, number] => { const a = -q.z, b = -q.p(q.run, 0, 0)[2]; return [Math.min(a, b), Math.max(a, b)]; }, mid = stairs.filter((q) => Math.abs(q.x) < 1), south = stairs.filter((q) => q.x > 5), cm = mid.map(span), cs = south.map(span), boxes: [number, number][] = [[-25.4, -14.2], [28.4, 39.6]], full = [...cm, ...boxes];
  const flat: V2[] = [[3.28, LOW], [3.28, 2.9], [-3.28, 2.9], [-3.28, LOW]]; roof(site, flat, [U.slats, U.slats, U.slats], cm.map(([a, b]) => [a, b, -1.25, 1.25])); roof(site, [[12.3, 3.05], [6.6, 3.05]], [U.white], cs.map(([a, b]) => [a, b, 9.85, 12.4])); sweep(site, 'p', [[6.99, y + 3.04], [6.99, y + 2.52], [6.86, y + 2.52], [6.86, y + 3.04]], U.beam, -H, H, { rays: true });
  platformWallsOf(site, old, () => 2.92, (w) => w.f.p(w.f.len / 2, 0)[0] > 5); platformWallsOf(site, fresh, () => 3.07, (w) => w.f.p(w.f.len / 2, 0)[0] < 5); for (const q of mid) stairBox(site, q, old, 2.92, 2.4); for (const q of south) stairBox(site, q, fresh, 3.07, 2.4, [q.dz < 0, q.dz > 0]); doors(site);
  const busy = (s: number, h: number) => full.some(([a, b]) => s + h > a - 0.4 && s - h < b + 0.4), post = (s: number) => Math.abs(((s + 460 + 2.3) % 4.6) - 2.3) < 0.7; pillars(site, piers, [-1.9, 1.9], 0.5, 0.5, 4.6, 2.92, (_, s) => !busy(s, 0.4));
  for (const x of [-3.02, 2.75]) edgeLamp(site, x, 2.89, [x < 0 ? -7.2 : -3.4, x < 0 ? 3.3 : 3.3]); edgeLamp(site, 7.45, 3.04, [3.4, 12.4]); { const L = between(H, cs); middleLamps(site, 9.7, 3.045, [6.6, 12.4], L); }
  glassWall(site, y, H);
  // names and things along both walls, benches in the middle of the old platform
  { const f = new Face([-7.05, y, H], 0, -1, 2 * H), u = (s: number) => H + s; along(site, { f, u, track: 1, high: 0.7, name: (g, f, u) => { line(g, f, 'geo', 'UNION', u, 1.42, 0.3, U.rust, { d: 0.002, track: 0.12 }); } }, row(-64, 64, 5.4, 0, () => true).filter((t) => t[0] === 'name' || t[0] === 'poster'), false); }
  const clear = (s: number, h: number) => !cs.some(([a, b]) => s + h > a - 0.3 && s - h < b + 0.3), things: Thing[] = row(-65, 65, 3.4, 0, clear); along(site, { f: new Face([12.3, y, -H], 0, 1, 2 * H), u: (s) => H - s, track: 0, high: 1.05, name: (g, f, u) => { plate(g.use(S.signWhite), f, [[u - 0.95, 1.35], [u + 0.95, 1.35], [u + 0.95, 1.95], [u - 0.95, 1.95]], [], 0.02); line(g, f, 'geo', 'UNION', u, 1.5, 0.3, U.ink, { d: 0.022, track: 0.12 }); } }, things);
  hung(site, 9.4, y, -1, 0, 'Front St', cs.flatMap(([a, b]) => [a - 1.5, b + 1.5]).filter((s) => clear(s, 0.4)), { ways: [-50, -24, 33, 56], screens: [-36, 42], clocks: [7.5] }); waiting(site, y, 7.95, 11.92, 0, clear); hung(site, -2.3, y, -1, 1, 'Front St', [], { ways: [-60, -34, 8, 52], screens: [-44, 46], clocks: [] }); waiting(site, y, -2.62, -2.2, 1, (s) => !post(s));
  for (const [a, b] of between(H, full)) for (let s = a + 4; s < b - 3; s += 9.2) { seat(site, -0.06, y, s, -Math.PI / 2, 1); seat(site, 0.06, y, s, Math.PI / 2, 1); if (s + 4 < b - 2) binsAt(site, 0, y, s + 4, 0); } { const l = between(H, full); middleLamps(site, 0, 2.89, [-3.4, 3.3], l); }
  // text on the beam over the edge of the new platform
  { const f = new Face([6.99, y, H], 0, -1, 2 * H); for (let s = -58; s < 62; s += 14.5) { const g = site.g(-s, 'p', 90), u = H + s; bullet(g, f, u - 1.7, 2.78, 0.12); line(g, f, 'sans', 'Line 1 Yonge', u - 0.62, 2.81, 0.12, S.signWhite, { d: 0.003 }); line(g, f, 'sans', 'Northbound to Finch  /  Next station King', u + 0.02, 2.63, 0.075, S.signWhite, { d: 0.003 }); arrow(g, f, u + 1.9, 2.78, 0.12, 0, S.signWhite, 0.003); } }
  for (const [x, v] of [[-6.6, 2.94], [-3.9, 2.94], [6.2, 2.93]] as const) conduit(site, x, y + v, -H, H, 0.016);
  // the hall
  passages(site, old); balustrades(site, p);
  // the stairs to the new platform lie in bays at the south wall: the hall goes on above them
  for (const [a, b] of [[-8, 1.5], [14, 20.7]] as const) { wall(site, { f: facingTo(12.3, -(a + b) / 2, -1, 0, b - a, p), y0: p, y1: ceil, kind: 0, m0: 0, m1: 0 }, old.hall, ceil - p, 'h'); }
  for (const e of [-1, 1]) wall(site, { f: facingTo(e > 0 ? 2.3 : -0.32, -28.8, e, 0, 0.44, p), y0: p, y1: ceil, kind: 0, m0: 0, m1: 0 }, old.hall, ceil - p, 'h'); // (the mouth of the north stairs stands out of the wall)
  for (const [a, b] of cs) for (const g of [site.g(-(a + b) / 2, 'h'), site.rays]) deck(g.use(U.white), { outer: [[9.9, -b], [12.3, -b], [12.3, -a], [9.9, -a]], holes: [] }, ceil, false);
  let i = 0; for (const q of site.flights) { if (q.f.kind === 'street') streetStair(site, q, i, old, { y: p, ceil }); else wellStair(site, q, i, old, p, 2.4); i++; }
  hallLamps(site, [[-2.9, -13.8, -2.9, 28.3, 1.9, 14, 0.8, 0.8], [3.2, -13.8, 3.2, 28.3, 7.9, 9.2, 0.8, 0.8], [8.2, -13.8, 8.2, 28.3, 13, 4.2, 0.8, 0.8]], ceil - 0.004, y);
  lampLine(site, -23.4, 4.7, -5, 6.1, ceil, p); { const x = -11, z = -5.7, a = clearTo(site, x, z, 0, -1, p), b = clearTo(site, x, z, 0, 1, p); gates(site, x, z + (b - a) / 2, a + b, -Math.PI / 2, p); }
  for (const q of site.flights) if (q.f.kind === 'street') { if (Math.abs(q.x) > 10) machines(site, q, p, 'h', 1.9); else { const m = q.p(q.run + (q.dz > 0 ? 2.15 : 2.9), 0, 0); fareLine(site, m[0], m[2], Math.atan2(-q.dx, -q.dz), p); } }
  for (const w of site.walls) if (w.kind === 0 && Math.abs(w.y0 - p) < 0.01 && Math.abs(w.f.uz) > 0.9 && w.f.len > 8) { const f = new Face([w.f.o[0], p, w.f.o[2]], w.f.ux, w.f.uz, w.f.len); for (let u = 1.6; u < w.f.len - 1.4; u += 12.8) mapAt(site, f, u); }
  for (const q of stairs) { const m = q.p(-0.9, 0, 0), to = q.x < 1 ? ['Vaughan', 'University'] : ['Finch', 'Yonge']; put(site, hanging(1.9, 0.36, 0.42, (g, f) => { bullet(g, f, -0.72, 0, 0.11); line(g, f, 'sans', `Line 1 to ${to[0]}`, 0.12, 0.03, 0.1, S.signWhite, { d: 0.003 }); line(g, f, 'sans', to[1]!, 0.12, -0.1, 0.07, S.signWhite, { d: 0.003 }); arrow(g, f, 0.8, 0, 0.1, -90, S.signWhite, 0.003); }), m[0], p + 2.75, m[2], 0, 'h', 70); }
  dressHall(site, p);
}
const dice = (a: number) => (): number => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Lit glass between the old platform and the track of the new one: strips and shapes of our own, to be seen from both sides. */
function glassWall(site: Site, y: number, H: number): void {
  const x0 = 3.24, x1 = 3.36, r = dice(7); for (const [a, b] of bins(-H, H)) { const g = site.g(-(a + b) / 2, 'p'), z = -(a + b) / 2, L = b - a, q = site.g(-(a + b) / 2, 'p', 130); for (const o of [g, site.rays]) { o.use(S.steelBlack).box(3.3, y + 0.2, z, 0.12, 0.4, L); o.box(3.3, y + 2.66, z, 0.12, 0.5, L); o.use(GLASS[0]!); for (const e of [-1, 1]) plate(o, facingTo(e > 0 ? x1 - 0.02 : x0 + 0.02, z, e, 0, L, y), [[0, 0.4], [L, 0.4], [L, 2.41], [0, 2.41]]); }
    for (let s = Math.ceil(a / 1.5) * 1.5; s < b - 0.01; s += 1.5) { q.use(S.steelBlack).box(3.3, y + 1.4, -s, 0.13, 2.02, 0.045, 'yY'); const l = Math.min(1.5, b - s) - 0.05, seed = r(); for (const e of [-1, 1]) picture(q, facingTo(e > 0 ? x1 - 0.02 : x0 + 0.02, -s - l / 2 - 0.025, e, 0, l, y + 0.42), l, 1.97, seed); }
  }
  site.blocks.push({ x: 3.3, z: -H, x1: 3.3, z1: H, r: 0.08, y0: y, y1: y + 2.6 });
}
function picture(g: Geo, f: Face, w: number, h: number, seed: number): void {
  const r = dice(Math.floor(seed * 1e6)); let d = 0.001; const base = Math.floor(r() * GLASS.length); plate(g.use(GLASS[base]!), f, [[0, 0], [w, 0], [w, h], [0, h]], [], d);
  for (let i = 0; i < 5; i++) { d += 0.0004; const a = r() * w * 0.85, b = Math.min(w, a + 0.05 + r() * 0.35), k = (r() - 0.5) * 0.5, c = (x: number) => Math.max(0, Math.min(w, x)); plate(g.use(GLASS[(base + 1 + Math.floor(r() * (GLASS.length - 1))) % GLASS.length]!), f, [[a, 0], [b, 0], [c(b + k), h], [c(a + k), h]], [], d); }
}
