/**
 * The city by name. One index over places, streets, corners, stations, buildings and shops answers whatever is typed. The same data tell what any point
 * of the plan is called, and where somebody who wants to go there can stand: on the pavement, looking down the street or at what they asked for.
 * Knows nothing of the page or the engine, so that a script can ask it the same questions.
 */
import type { BuildingsFile, RoadClass, RoadEdge, ShopKind, StreetsFile } from '../shared/city-types.ts';
import { WORLD } from '../shared/geo-ref.ts';
import { behindSeam, DOWNTOWN, SHEET, SHEETS } from '../shared/sheets.ts';
import { aloft, type Place, type Stand } from './api.ts';
import { shortStreet } from './format.ts';
import type { Named } from './citymap.ts';
import { away, isPark, type Park } from './parks.ts';
import type { Shape } from './planview.ts';

export type Kind = 'place' | 'street' | 'corner' | 'station' | 'building' | 'shop' | 'park' | 'spot';
export interface Entry { kind: Kind; name: string; x: number; z: number; /** Folded, for comparing. */ words: readonly string[]; /** What comes first among equals. */ weight: number; /** Index in the list it comes from. */ ref: number }
/** Somewhere to go: what it is called, and where one stands. "Start `at` `name`." */
export interface Target { kind: Kind; at: '' | 'at' | 'on' | 'by'; name: string; /** One more line about it. */ about: string; /** Names on the pole that marks it: two at a corner. */ signs: readonly string[]; stand: Stand; entry?: Entry; id?: string }
/** Whether somebody can really stand there; the plan does not know every bench. */
export type Fits = (x: number, z: number) => boolean;
const anywhere: Fits = () => true;

const LONG: Record<string, string> = { rd: 'road', blvd: 'boulevard', ln: 'lane', crt: 'court', ct: 'court', expy: 'expressway', saint: 'st', center: 'centre', theater: 'theatre', univ: 'university', stn: 'station', subway: 'station' };
/** Names that buildings had before. People go on using them for decades. */
const ONCE: Record<string, readonly string[]> = { 'Rogers Centre': ['SkyDome'], 'Scotiabank Arena': ['Air Canada Centre'], 'Meridian Hall': ['Sony Centre', 'Hummingbird Centre', 'O’Keefe Centre'], 'Brookfield Place': ['BCE Place'], 'TMU Podium': ['Ryerson University'], 'TMU Library': ['Ryerson Library'], 'Ed Mirvish Theatre': ['Pantages Theatre', 'Canon Theatre'], 'Simpson’s Department Store': ['Hudson’s Bay', 'The Bay'] };
const FILL = new Set(['and', 'at', 'the', 'of', 'near', 'corner']);
/** Lower case, no accents, no dots, the usual long forms: "Queen St. W. & Bay" → queen st w bay. */
export const fold = (t: string): string[] => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’`.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').map((w) => LONG[w] ?? w).filter((w) => w && !FILL.has(w));

const WHAT: Record<ShopKind, string> = { cafe: 'Café', restaurant: 'Restaurant', fastfood: 'Fast food', bar: 'Bar', fashion: 'Clothes', grocery: 'Food shop', convenience: 'Corner shop', pharmacy: 'Pharmacy', bank: 'Bank', beauty: 'Hair and beauty', electronics: 'Electronics', books: 'Books', jewelry: 'Jewellery', home: 'Home goods', bakery: 'Bakery', gym: 'Gym', hotel: 'Hotel', office: 'Office', theatre: 'Theatre', cannabis: 'Cannabis shop', gallery: 'Gallery', other: 'Shop' };
const RANK: Record<RoadClass, number> = { primary: 5, secondary: 4, tertiary: 3, residential: 2, pedestrian: 1, service: 0, motorway: 0 };
const PATH = 2, CROSSING = 1;
const yawTo = (hx: number, hz: number): number => Math.atan2(-hx, -hz), clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
/** "King Street West" and "King Street East" are the same street on both sides of Yonge. */
const trunk = (n: string): string => n.replace(/ (East|West|North|South)$/, '');

/** Things sorted by square, to find what is near. */
class Bins {
  private readonly m = new Map<number, number[]>();
  constructor(private readonly c: number) {}
  add(x0: number, z0: number, x1: number, z1: number, id: number): void { const c = this.c; for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let k = Math.floor(z0 / c); k <= Math.floor(z1 / c); k++) { const q = (i + 4096) * 8192 + k + 4096, l = this.m.get(q); if (l) l.push(id); else this.m.set(q, [id]); } }
  near(x: number, z: number, r: number): Set<number> { const out = new Set<number>(), c = this.c; for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (let k = Math.floor((z - r) / c); k <= Math.floor((z + r) / c); k++) for (const v of this.m.get((i + 4096) * 8192 + k + 4096) ?? []) out.add(v); return out; }
}
interface Foot { d: number; x: number; z: number; /** direction of the line there */ dx: number; dz: number }
/** Nearest point of a line. */
function foot(p: ArrayLike<number>, x: number, z: number, from = 0, to = p.length): Foot {
  const o: Foot = { d: Infinity, x, z, dx: 1, dz: 0 };
  for (let i = from; i + 3 < to; i += 2) { const ax = p[i]!, az = p[i + 1]!, ex = p[i + 2]! - ax, ez = p[i + 3]! - az, l = ex * ex + ez * ez, t = l ? clamp(((x - ax) * ex + (z - az) * ez) / l, 0, 1) : 0, X = ax + ex * t, Z = az + ez * t, d = Math.hypot(x - X, z - Z); if (d < o.d) { const L = Math.sqrt(l) || 1; o.d = d; o.x = X; o.z = Z; o.dx = ex / L; o.dz = ez / L; } }
  return o;
}
const within = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) { const zi = r[i + 1]!, zj = r[j + 1]!; if (zi > z !== zj > z && x < ((r[j]! - r[i]!) * (z - zi)) / (zj - zi) + r[i]!) c = !c; } return c; };

interface House { name: string; /** its pieces in buildings.json */ parts: number[]; x: number; z: number; /** about half as wide as this */ r: number; high: number }
interface Corner { name: string; /** written out */ long: string; signs: [string, string]; x: number; z: number; r: number; /** how important the smaller of the two streets is */ rank: number }
interface Shop { name: string; what: string; x: number; z: number; /** the way out of its door */ nx: number; nz: number }

/** What stands about on pavements: half as wide as this, metres, and whether one looks over it. */
interface Thing { x: number; z: number; w: number; low: boolean }
const LOW: Record<string, number> = { utility_box: 0.5, mailbox: 0.45, news_box: 0.5, bin: 0.4, bench: 0.9, planter: 0.6, hydrant: 0.25, parking_meter: 0.3, sandwich_board: 0.4, bike_ring: 0.5, bike_parked: 0.9, bike_share: 0.9, bike_ebike: 0.9, bike_dock: 0.4, bike_smart: 0.9, patio_set: 1, bollard: 0.2, bollard_dock: 0.3, barrier: 1, cone: 0.2, picnic_table: 1 };
const TALL: Record<string, number> = { traffic_post: 0.12, street_sign_pole: 0.1, stop_pole: 0.1, subway_pole: 0.2, flagpole: 0.12, park_lamp: 0.14, bike_kiosk: 0.4, bike_map: 0.6, info_kiosk: 0.7, lifebuoy: 0.4, patio_umbrella: 1.2, umbrella_pink: 1.2, umbrella_yellow: 1.2, transit_shelter: 2, scaffold: 1.5, hoarding: 1.5, hotdog_cart: 1.2, food_truck: 3, subway_entrance: 3 };

/** Metres of footpaths that hang together, at least, where somebody may be set down. */ const NET = 400;
/** Cells of the skyline, metres. */
const C = 4;
/** The parts of the joined map, each with its own towers: 0 downtown, 1 the north, 2 the east. Any other map is one part. */
const part = (x: number, z: number): 0 | 1 | 2 => (!DOWNTOWN ? 0 : SHEET.parts && behindSeam(x, z) ? 2 : z < SHEETS.downtown.minZ ? 1 : 0);
export class Gazetteer {
  readonly entries: Entry[] = []; /** All words said about each of the places. */ private told: string[][] = [];
  private readonly houses: House[] = []; private readonly corners: Corner[] = []; private readonly shops: Shop[] = [];
  private readonly walk: Float32Array; private readonly walkKind: Uint8Array; private readonly walkLength: Float64Array;
  private readonly walkBins = new Bins(24); private readonly roadBins = new Bins(40); private readonly houseBins = new Bins(48); private readonly shopBins = new Bins(32);
  /** Height of the roofs in decimetres, and which building it is, plus one, in blocks of 64 × 64 cells: two thirds of the whole map have no house on them and take no room. */ private readonly tall: (Uint16Array | undefined)[]; private readonly whose: (Uint16Array | Int32Array | undefined)[]; private readonly w = Math.ceil(WORLD.sizeX / C); private readonly h = Math.ceil(WORLD.sizeZ / C); private readonly row = (this.w + 63) >> 6;
  /** Where the towers are: downtown, in the north, in the east. */ private readonly core: readonly [x: number, z: number, weight: number][] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  private readonly houseOf = new Map<number, number>();

  constructor(private readonly s: StreetsFile, private readonly b: BuildingsFile, readonly places: readonly Place[], private readonly parks: readonly Park[] = []) {
    // the net of pavements, as far as one can walk all of it
    const up = Int32Array.from(s.walkNodes, (_, i) => i), root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; }; for (const e of s.walkEdges) up[root(e.a)] = root(e.b);
    // (neighbourhoods along the valley have nets of their own, with nothing but expressways between them; a few steps behind a house are none)
    const size = new Map<number, number>(); for (const e of s.walkEdges) { const r = root(e.a), p = s.walkNodes[e.a]!, q = s.walkNodes[e.b]!; size.set(r, (size.get(r) ?? 0) + Math.hypot(p.x - q.x, p.z - q.z)); } const most = Math.max(0, ...size.values()), whole = (r: number): boolean => size.get(r)! >= Math.min(most, NET);
    const segs: number[] = [], kinds: number[] = [], M = 9, inSheet = (x: number, z: number) => x > WORLD.minX + M && x < WORLD.maxX - M && z > WORLD.minZ + M && z < WORLD.maxZ - M;
    for (const e of s.walkEdges) { if (e.kind === CROSSING || !whole(root(e.a))) continue; const p = s.walkNodes[e.a]!, q = s.walkNodes[e.b]!; if (!inSheet(p.x, p.z) || !inSheet(q.x, q.z) || Math.hypot(p.x - q.x, p.z - q.z) < 1.2) continue; this.walkBins.add(Math.min(p.x, q.x), Math.min(p.z, q.z), Math.max(p.x, q.x), Math.max(p.z, q.z), kinds.length); segs.push(p.x, p.z, q.x, q.z); kinds.push(e.kind); }
    this.walk = Float32Array.from(segs); this.walkKind = Uint8Array.from(kinds); this.walkLength = new Float64Array(kinds.length); let sum = 0; for (let i = 0; i < kinds.length; i++) this.walkLength[i] = sum += Math.hypot(segs[i * 4 + 2]! - segs[i * 4]!, segs[i * 4 + 3]! - segs[i * 4 + 1]!) * (kinds[i] === PATH ? 0.4 : 1);

    // streets with a name, and where they meet
    s.edges.forEach((e, i) => { if (!e.name || e.elev || e.cls === 'motorway') return; for (let k = 0; k + 3 < e.pts.length; k += 2) this.roadBins.add(Math.min(e.pts[k]!, e.pts[k + 2]!), Math.min(e.pts[k + 1]!, e.pts[k + 3]!), Math.max(e.pts[k]!, e.pts[k + 2]!), Math.max(e.pts[k + 1]!, e.pts[k + 3]!), i); });
    const pairs = new Map<string, { x: number; z: number; n: number; r: number; signs: [string, string]; long: string; rank: number }[]>();
    s.nodes.forEach((n) => {
      if (!inSheet(n.x, n.z)) return; const by = new Map<string, { names: Set<string>; rank: number; flat: number; wide: number }>();
      for (const i of n.edges) { const e = s.edges[i]!; if (!e.name || e.elev || e.cls === 'motorway') continue; const t = trunk(e.name), q = by.get(t) ?? { names: new Set<string>(), rank: 0, flat: 0, wide: 0 }, L = e.pts.length; q.names.add(e.name); q.rank = Math.max(q.rank, RANK[e.cls]); q.wide = Math.max(q.wide, e.width / 2); q.flat += Math.abs(e.pts[L - 2]! - e.pts[0]!) - Math.abs(e.pts[L - 1]! - e.pts[1]!); by.set(t, q); }
      const l = [...by].sort((a, b) => b[1].rank - a[1].rank || b[1].flat - a[1].flat).slice(0, 2); if (l.length < 2) return;
      const full = l.map(([t, q]) => (q.names.size > 1 ? t : [...q.names][0]!)), signs = full.map(shortStreet) as [string, string], key = [...signs].sort().join('&'), r = 9 + Math.max(l[0]![1].wide, l[1]![1].wide), list = pairs.get(key) ?? [], near = list.find((q) => Math.hypot(q.x / q.n - n.x, q.z / q.n - n.z) < 60);
      if (near) { near.x += n.x; near.z += n.z; near.r = Math.max(near.r, r + Math.hypot(near.x / (near.n + 1) - n.x, near.z / (near.n + 1) - n.z)); near.n++; } else list.push({ x: n.x, z: n.z, n: 1, r, signs, long: full.join(' '), rank: l[1]![1].rank }); pairs.set(key, list);
    });
    for (const l of pairs.values()) for (const q of l) this.corners.push({ name: q.signs.join(' & '), long: q.long, signs: q.signs, x: q.x / q.n, z: q.z / q.n, r: q.r, rank: q.rank });

    // roofs as seen from above, coarse: whether one looks down a street or into a wall
    const blocks = this.row * ((this.h + 63) >> 6), Whose = b.buildings.length < 65535 ? Uint16Array : Int32Array; this.tall = new Array<undefined>(blocks).fill(undefined); this.whose = new Array<undefined>(blocks).fill(undefined);
    b.buildings.forEach((q, i) => {
      const r = q.outer; if (r.length < 6) return; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let k = 0; k < r.length; k += 2) { x0 = Math.min(x0, r[k]!); x1 = Math.max(x1, r[k]!); z0 = Math.min(z0, r[k + 1]!); z1 = Math.max(z1, r[k + 1]!); }
      if (q.y0 < 9) this.houseBins.add(x0, z0, x1, z1, i); if (q.y1 > 110) { const k = (q.y1 - 90) * (x1 - x0) * (z1 - z0), x = (x0 + x1) / 2, z = (z0 + z1) / 2, o = this.core[part(x, z)]!; o[0] += x * k; o[1] += z * k; o[2] += k; }
      const h = clamp(Math.round(q.y1 * 10), 0, 65535); for (let j = Math.max(0, Math.floor((z0 - WORLD.minZ) / C)); j <= Math.min(this.h - 1, Math.floor((z1 - WORLD.minZ) / C)); j++) {
        const z = WORLD.minZ + (j + 0.5) * C, cut: number[] = []; for (let k = 0, n = r.length, o = n - 2; k < n; o = k, k += 2) { const a = r[k + 1]!, c = r[o + 1]!; if (a > z !== c > z) cut.push(((r[o]! - r[k]!) * (z - a)) / (c - a) + r[k]!); } cut.sort((a, c) => a - c);
        for (let k = 0; k + 1 < cut.length; k += 2) for (let c = Math.max(0, Math.ceil((cut[k]! - WORLD.minX) / C - 0.5)); c <= Math.min(this.w - 1, Math.floor((cut[k + 1]! - WORLD.minX) / C - 0.5)); c++) { const n = (c >> 6) + (j >> 6) * this.row, o = (c & 63) + (j & 63) * 64, t = (this.tall[n] ??= new Uint16Array(4096)); if (h > t[o]!) { t[o] = h; (this.whose[n] ??= new Whose(4096))[o] = i + 1; } }
      }
    }); for (const o of this.core) if (o[2]) { o[0] /= o[2]; o[1] /= o[2]; }

    // buildings with a name; one that stands in several pieces is still one
    // (but a grocer has several houses in the city, each with a name on the map)
    const byName = new Map<string, number[][]>(); b.buildings.forEach((q, i) => { if (!q.name) return; const near = (k: number): boolean => { const r = b.buildings[k]!.outer; return Math.hypot(r[0]! - q.outer[0]!, r[1]! - q.outer[1]!) < 160; }, l = byName.get(q.name), own = l?.find((p) => p.some(near)); if (own) own.push(i); else if (l) l.push([i]); else byName.set(q.name, [[i]]); });
    for (const [name, all] of byName) for (const parts of all) { let X = 0, Z = 0, A = 0, high = 0; for (const i of parts) { const r = b.buildings[i]!.outer; let a = 0, x = 0, z = 0; for (let k = 0, n = r.length; k < n; k += 2) { const j = (k + 2) % n, c = r[k]! * r[j + 1]! - r[j]! * r[k + 1]!; a += c; x += (r[k]! + r[j]!) * c; z += (r[k + 1]! + r[j + 1]!) * c; } if (Math.abs(a) < 1) continue; const area = Math.abs(a) / 2; X += (x / (3 * a)) * area; Z += (z / (3 * a)) * area; A += area; high = Math.max(high, b.buildings[i]!.y1); this.houseOf.set(i, this.houses.length); } if (A) this.houses.push({ name, parts, x: X / A, z: Z / A, r: Math.sqrt(A) / 2, high }); }
    for (const q of b.shops) { if (!q.real || /^(for lease|vacant|closed)/i.test(q.name)) continue; const r = b.buildings[q.b]!.outer, n = r.length, i = q.e * 2, j = (i + 2) % n, L = Math.hypot(r[j]! - r[i]!, r[j + 1]! - r[i + 1]!) || 1, dx = (r[j]! - r[i]!) / L, dz = (r[j + 1]! - r[i + 1]!) / L, u = (q.u0 + q.u1) / 2, x = r[i]! + dx * u, z = r[i + 1]! + dz * u; if (!inSheet(x, z)) continue; this.shopBins.add(x, z, x, z, this.shops.length); this.shops.push({ name: q.name, what: WHAT[q.kind], x, z, nx: -dz, nz: dx }); }
    this.index(inSheet);
  }

  private index(inSheet: (x: number, z: number) => boolean): void {
    const put = (kind: Kind, name: string, x: number, z: number, weight: number, ref: number, more = '', say = name) => { this.entries.push({ kind, name, x, z, weight, ref, words: fold(`${say} ${more}`) }); };
    const short = (n: string): string => { const w = n.split(/[\s-]+/).filter((q) => /^\p{Lu}/u.test(q)); return w.length > 2 && w.length < 7 ? w.map((q) => q[0]).join('') : ''; }; // the AGO is the Art Gallery of Ontario
    this.told = this.places.map((p) => fold(`${p.name} ${p.blurb}`)); this.places.forEach((p, i) => put('place', p.name, p.pin?.[0] ?? p.x, p.pin?.[1] ?? p.z, 26, i, short(p.name))); this.places.forEach((p, i) => p.also?.forEach((n) => put('place', p.name, p.pin?.[0] ?? p.x, p.pin?.[1] ?? p.z, 26, i, '', n)));
    const runs = new Map<string, { len: number; x: number; z: number; best: number; rank: number }>();
    this.s.edges.forEach((e) => { if (!e.name || e.elev || e.cls === 'motorway') return; const n = e.pts.length, x = e.pts[(n >> 2) * 2]!, z = e.pts[(n >> 2) * 2 + 1]!; if (!inSheet(x, z)) return; let L = 0; for (let k = 0; k + 3 < n; k += 2) L += Math.hypot(e.pts[k + 2]! - e.pts[k]!, e.pts[k + 3]! - e.pts[k + 1]!); const q = runs.get(e.name) ?? { len: 0, x: 0, z: 0, best: 0, rank: 0 }; q.len += L; q.x += ((e.pts[0]! + e.pts[n - 2]!) / 2) * L; q.z += ((e.pts[1]! + e.pts[n - 1]!) / 2) * L; q.rank = Math.max(q.rank, RANK[e.cls]); runs.set(e.name, q); });
    for (const [name, q] of runs) { const mx = q.x / q.len, mz = q.z / q.len; let f: Foot | null = null; for (const e of this.s.edges) if (e.name === name && !e.elev) { const g = foot(e.pts, mx, mz); if (!f || g.d < f.d) f = g; } if (f) this.entries.push({ kind: 'street', name: shortStreet(name), x: f.x, z: f.z, weight: 24 + q.rank + Math.min(3, q.len / 900), ref: 0, words: fold(name) }); }
    this.corners.forEach((q, i) => put('corner', q.name, q.x, q.z, 11 + q.rank, i, '', q.long));
    const stops = new Map<string, { x: number; z: number; n: number }>(); for (const q of this.s.stops) if (q.kind === 'subway' && inSheet(q.x, q.z)) { const o = stops.get(q.name) ?? { x: 0, z: 0, n: 0 }; o.x += q.x; o.z += q.z; o.n++; stops.set(q.name, o); }
    let k = 0; for (const [name, q] of stops) if (!this.places.some((p) => p.name === name)) put('station', name, q.x / q.n, q.z / q.n, 22, k++, this.where(q.x / q.n, q.z / q.n)); // whoever knows it by its street finds it too
    const taken = new Set(this.places.map((p) => fold(p.name).join(' '))); this.houses.forEach((q, i) => { if (!taken.has(fold(q.name).join(' ')) && inSheet(q.x, q.z)) for (const n of [undefined, ...(ONCE[q.name] ?? [])]) put('building', q.name, q.x, q.z, 15 + Math.min(4, q.high / 60), i, n ? '' : short(q.name), n); });
    this.parks.forEach((q, i) => { if (inSheet(q.x, q.z) && !this.places.some((p) => isPark(q, p))) put('park', q.name, q.x, q.z, 21 + Math.min(4, q.area / 6000), i); });
    const seen = new Map<string, Shop[]>(); this.shops.forEach((q, i) => { const l = seen.get(q.name) ?? []; if (l.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 50)) return; l.push(q); seen.set(q.name, l); put('shop', q.name, q.x, q.z, 12, i); }); // one with windows on two streets is one shop
  }

  /** Buildings and shops by name for the map, the large ones first; what has a sign of its own there already is left out. */
  named(): { houses: Named[]; shops: Named[] } {
    const has = new Set([...this.places, ...this.parks].map((p) => p.name)), of = (k: Kind) => [...new Set(this.entries.filter((e) => e.kind === k && !has.has(e.name)).map((e) => e.ref))];
    return { houses: of('building').map((i) => { const q = this.houses[i]!; return { name: q.name, x: q.x, z: q.z, side: q.r * 2, high: q.high }; }).sort((a, b) => b.side * b.high - a.side * a.high), shops: of('shop').map((i) => this.shops[i]!) };
  }

  // --- searching ----------------------------------------------------------------------------------------------------
  /** Best first; among equals what is close to (x, z). */
  search(text: string, x: number, z: number, limit = 8): Entry[] {
    const q = fold(text), meets = q.length === 1 && /(&|\+|\/|\sand|\sat)\s*$/i.test(text); if (!q.length) return []; let found = this.match(q, x, z, false, meets); // "king and": which corner?
    if (q.some((a) => a.length > 3)) for (const e of this.entries) if (e.kind === 'place' && !found.some((f) => f[1] === e) && q.every((a) => this.told[e.ref]!.some((w) => w.startsWith(a)))) found.push([0, e]); // "flatiron" is not the name of that house, but everybody calls it so, and the line about it does
    if (!found.length) found = this.match(q, x, z, true, meets); found.sort((a, b) => b[0] - a[0]); const same = new Map<string, number>(), out: Entry[] = [], rest: Entry[] = [], once = new Set<string>();
    for (const [, e] of found) { if (e.kind === 'place' || e.kind === 'building') { const k = e.kind + e.ref; if (once.has(k)) continue; once.add(k); } // found under two of its names
      const k = e.kind === 'corner' && q.length < 2 && !meets ? 'corner' : e.name, n = (same.get(k) ?? 0) + 1; same.set(k, n); (n > 3 ? rest : out).push(e); if (out.length === limit) return out; }
    return [...out, ...rest].slice(0, limit);
  }
  private match(q: readonly string[], x: number, z: number, loose: boolean, meets: boolean): [number, Entry][] {
    const out: [number, Entry][] = [], whole = q.join(' ');
    for (const e of this.entries) {
      let score = e.weight, used = 0, ok = true; const W = e.words;
      for (let i = 0; i < q.length && ok; i++) {
        const a = q[i]!; let best = -1, gain = -1; for (let k = 0; k < W.length; k++) { if (used & (1 << k)) continue; const w = W[k]!, g = w === a ? 13 : w.startsWith(a) ? 5 + (6 * a.length) / w.length : loose && slip(a, w) ? 3 : -1; if (g > gain + (k ? 0.5 : 0)) { gain = g; best = k; } } // the first word of a name counts a little more
        if (best < 0) ok = false; else { used |= 1 << best; score += gain + (best === i ? 3 : 0); }
      }
      if (!ok) continue; const name = W.join(' '); if (name === whole) score += 16; else if (name.startsWith(whole)) score += 6; score -= Math.min(6, (W.length - q.length) * 1.1); if (e.kind === 'corner' && q.length < 2) score += meets ? 24 : -6;
      out.push([score + 5 * Math.exp(-Math.hypot(e.x - x, e.z - z) / 500), e]);
    }
    return out;
  }

  // --- names --------------------------------------------------------------------------------------------------------
  /** The nearest street, measured from its kerb. */
  private road(x: number, z: number, r = 60, not = ''): { e: RoadEdge; f: Foot; d: number } | null {
    let best: { e: RoadEdge; f: Foot; d: number } | null = null; for (const i of this.roadBins.near(x, z, r)) { const e = this.s.edges[i]!; if (e.name === not) continue; const f = foot(e.pts, x, z), d = f.d - e.width / 2; if (d < r && (!best || d < best.d)) best = { e, f, d }; } return best;
  }
  private corner(x: number, z: number, more = 0): Corner | null { let best: Corner | null = null, d = Infinity; for (const q of this.corners) { const k = Math.hypot(q.x - x, q.z - z) - q.r - more; if (k < 0 && k < d) { d = k; best = q; } } return best; }
  /** The named building over a point. */
  private house(x: number, z: number): House | null { let best: House | null = null; for (const i of this.houseBins.near(x, z, 1)) { const h = this.houseOf.get(i); if (h === undefined || !within(this.b.buildings[i]!.outer, x, z)) continue; const q = this.houses[h]!; if (!best || q.r < best.r) best = q; } return best; }
  /** The smallest park, square or garden around a point, or the nearest one no more than `more` metres away. */
  private parkAt(x: number, z: number, more = 0): Park | null {
    let best: Park | null = null, d = Infinity; for (const p of this.parks) { const off = more ? away(p.ring, x, z) : within(p.ring, x, z) ? 0 : Infinity; if (off > more) continue; const k = off * 1e6 + p.area; if (k < d) { d = k; best = p; } } return best;
  }
  private placeAt(x: number, z: number, h: House | null): Place | undefined { return this.places.find((p) => p.pin && !aloft(p) && ((h && this.house(p.pin[0], p.pin[1]) === h) || Math.hypot(p.pin[0] - x, p.pin[1] - z) < 6)); }
  private shopAt(x: number, z: number, r: number): Shop | null { let best: Shop | null = null, d = r; for (const i of this.shopBins.near(x, z, r)) { const q = this.shops[i]!, k = Math.hypot(q.x - x, q.z - z); if (k < d) { d = k; best = q; } } return best; }
  /** "King St W & Bay St", or "King St W" halfway down the block. */
  /** One of the places on the shoulder of the parkway: the streets around it lie high above. */ private low(e: Entry): boolean { const p = this.places[e.ref] as Stand & Place; return (p.level ?? 0) < -1 && p.id.startsWith('dvp'); }
  where(x: number, z: number): string { const c = this.corner(x, z, 8); if (c) return c.name; const r = this.road(x, z, 90) ?? this.road(x, z, 220); return r ? shortStreet(r.e.name) : ''; }

  /** The cross streets at both ends of a block, following the street over corners without a name. */
  private between(e: RoadEdge): string {
    const ahead = (node: number, from: RoadEdge): string => { for (let i = 0, n = node, last = from; i < 8; i++) { let next: RoadEdge | null = null, high = -1, other = ''; for (const k of this.s.nodes[n]!.edges) { const o = this.s.edges[k]!; if (o === last || !o.name || o.elev || o.cls === 'motorway') continue; if (trunk(o.name) === trunk(e.name)) next = o; else if (RANK[o.cls] > high) { high = RANK[o.cls]; other = shortStreet(o.name); } } if (other) return other; if (!next) return ''; n = next.a === n ? next.b : next.a; last = next; } return ''; };
    const a = ahead(e.a, e), b = ahead(e.b, e); return a && b && a !== b ? `Between ${a} and ${b}` : a || b ? `Near ${a || b}` : '';
  }
  /** What stands around a corner. */
  private beside(x: number, z: number): string { const l = this.houses.map((q) => ({ q, d: Math.hypot(q.x - x, q.z - z) - q.r })).filter((q) => q.d < 42 && q.q.name.length < 30).sort((a, b) => b.q.high - a.q.high).slice(0, 2).map((q) => q.q.name); if (l.length) return `By ${l.join(' and ')}`; const s = this.shopAt(x, z, 34); return s ? `By ${s.name}` : 'Corner'; }

  /** What a point is called, in a few words, without asking where one could stand. For pointing at the plan. */
  name(x: number, z: number, close: number): string { const h = this.house(x, z), p = this.placeAt(x, z, h); if (p) return p.name; const s = close < 5 ? this.shopAt(x, z, 7) : null; if (s) return s.name; if (h) return h.name; const k = this.parkAt(x, z); if (k && k.kind !== 'Sight') return k.name; const c = this.corner(x, z); if (c) return c.name; const r = this.road(x, z, 14); return r ? shortStreet(r.e.name) : (k?.name ?? ''); }
  /** What kind of thing a result is and where it stands. */
  note(e: Entry): string { if (e.kind === 'place' && this.low(e)) return 'Don Valley Parkway'; switch (e.kind) { case 'street': return 'Street'; case 'corner': return 'Corner'; case 'station': return 'Subway station'; case 'park': return this.what(this.parks[e.ref]!); case 'shop': { const w = this.where(e.x, e.z); return w ? `${this.shops[e.ref]!.what}, ${w}` : this.shops[e.ref]!.what; } default: return this.where(e.x, e.z) || 'Place'; } }

  /** What lights up on the map: the street somebody asked for, the building, the park. A mere spot has no shape. */
  shape(t: Target): Shape | undefined {
    if (t.kind === 'street' && t.entry) return { line: this.s.edges.filter((e) => e.name && !e.elev && shortStreet(e.name) === t.name).map((e) => e.pts) };
    const p = t.kind === 'place' ? this.places.find((q) => q.id === t.id) : undefined, h = (p?.pin && this.house(p.pin[0], p.pin[1])) ?? (p || t.kind === 'building' ? this.houses.find((q) => q.name === t.name) : null); if (h) return { area: h.parts.map((i) => this.b.buildings[i]!.outer) };
    const k = p ? this.parks.find((q) => isPark(q, p)) : t.kind === 'park' ? this.parks.find((q) => q.name === t.name && away(q.ring, t.stand.x, t.stand.z) < 90) : undefined; return k && { area: [k.ring] };
  }
  private what(p: Park): string { const w = this.where(p.x, p.z); return w ? `${p.kind}, ${w}` : p.kind; }

  // --- going there --------------------------------------------------------------------------------------------------
  /** Whatever is at a point of the plan; `close` = metres that a fingertip covers. */
  at(x: number, z: number, close = 8, fits: Fits = anywhere): Target {
    x = clamp(x, WORLD.minX, WORLD.maxX); z = clamp(z, WORLD.minZ, WORLD.maxZ); const h = this.house(x, z), p = this.placeAt(x, z, h); if (p) return this.toPlace(p, fits);
    const s = close < 5 ? this.shopAt(x, z, 8) : null; if (s) return this.toShop(s, fits); if (h) return this.toHouse(h, fits, [x, z]); const k = this.parkAt(x, z); return k && k.kind !== 'Sight' ? this.toPark(k, fits, x, z) : this.spot(x, z, fits);
  }
  /** The place behind a search result. */
  go(e: Entry, fits: Fits = anywhere): Target {
    const t = e.kind === 'place' ? this.toPlace(this.places[e.ref]!, fits) : e.kind === 'shop' ? this.toShop(this.shops[e.ref]!, fits) : e.kind === 'building' ? this.toHouse(this.houses[e.ref]!, fits) : e.kind === 'park' ? this.toPark(this.parks[e.ref]!, fits) : this.spot(e.x, e.z, fits);
    if (e.kind === 'street') Object.assign(t, { kind: 'street', at: 'on', name: e.name, signs: [e.name] }); else if (e.kind === 'corner') { const c = this.corners[e.ref]!; Object.assign(t, { kind: 'corner', at: 'at', name: c.name, signs: c.signs }); } else if (e.kind === 'station') Object.assign(t, { kind: 'station', at: 'at', name: e.name, about: `Subway station, ${this.where(e.x, e.z)}`, signs: [e.name] });
    t.entry = e; return t;
  }
  toPlace(p: Place, fits: Fits = anywhere): Target {
    const q = p as Place & Stand, over = /^Over /.test(p.name), stand: Stand = { x: p.x, z: p.z, yaw: p.yaw, pitch: q.pitch, y: q.y, level: q.level, deck: q.deck, fair: q.fair };
    if (!aloft(stand) && !stand.fair && stand.level === undefined && !fits(p.x, p.z)) { const n = this.stands(p.x, p.z, fits)[0]; if (n) { stand.x = n.x; stand.z = n.z; } }
    return { kind: 'place', at: over ? '' : 'at', name: over ? p.name[0]!.toLowerCase() + p.name.slice(1) : p.name, about: p.blurb, signs: [p.name], stand, id: p.id };
  }
  /** On a path in a park, as near as it gets to a point of it, or in its middle. */
  private toPark(p: Park, fits: Fits, x = p.x, z = p.z): Target {
    const l = this.stands(x, z, fits, 30), n = l.find((q) => within(p.ring, q.x, q.z)) ?? l[0]; if (!n) return this.spot(x, z, fits); return { kind: 'park', at: 'at', name: p.name, about: this.what(p), signs: [p.name], stand: this.settle(this.look(n, p.ring), n.dx, n.dz, fits) };
  }
  /** Any point: the nearest pavement, and the name of that. */
  spot(x: number, z: number, fits: Fits = anywhere): Target {
    const n = this.stands(x, z, fits)[0]; if (!n) { const p = this.places[0]!; return this.toPlace(p); }
    const stand = this.settle(this.look(n), n.dx, n.dz, fits), k = n.kind === PATH ? this.parkAt(n.x, n.z, 5) : null; if (k && k.kind !== 'Sight') return { kind: 'park', at: 'at', name: k.name, about: this.what(k), signs: [k.name], stand }; const c = this.corner(n.x, n.z); if (c) return { kind: 'corner', at: 'at', name: c.name, about: this.beside(c.x, c.z), signs: c.signs, stand };
    const r = this.road(n.x, n.z, 120); if (r && r.d < 13) { const s = shortStreet(r.e.name); return { kind: 'street', at: 'on', name: s, about: this.between(r.e), signs: [s], stand }; }
    let best: { name: string; d: number } | null = null; for (const p of this.places) { const d = Math.hypot((p.pin?.[0] ?? p.x) - n.x, (p.pin?.[1] ?? p.z) - n.z) - 30; if (!(p as Stand & Place).y && d < 70 && (!best || d < best.d)) best = { name: p.name, d }; } for (const q of this.houses) { const d = Math.hypot(q.x - n.x, q.z - n.z) - q.r; if (d < 45 && (!best || d < best.d)) best = { name: q.name, d }; }
    const near = this.parkAt(n.x, n.z, 60); if (near && (near.kind === 'Sight' ? !best : !best || best.d > 0)) best = { name: near.name, d: 0 };
    const far = r ?? this.road(n.x, n.z, 320), s = far ? shortStreet(far.e.name) : ''; if (best) return { kind: 'spot', at: 'by', name: best.name, about: s ? `Off ${s}` : '', signs: [best.name], stand }; return { kind: 'spot', at: 'by', name: s || 'the water', about: s ? 'On a footpath' : '', signs: [s || 'Footpath'], stand };
  }
  /** Where somebody stands: at a well-known place, if this is where one arrives there. */
  here(x: number, z: number, fits: Fits = anywhere): Target { const p = this.places.find((q) => !aloft(q) && Math.hypot(q.x - x, q.z - z) < 28); return p ? this.toPlace(p, fits) : this.spot(x, z, fits); }
  /** Somewhere on a pavement, every metre of it as likely as any other. */
  random(rand: () => number = Math.random, fits: Fits = anywhere): Target {
    const L = this.walkLength, n = L.length, t = rand() * L[n - 1]!; let a = 0, b = n - 1; while (a < b) { const m = (a + b) >> 1; if (L[m]! < t) a = m + 1; else b = m; } const o = a * 4, w = this.walk, k = rand(); return this.spot(w[o]! + (w[o + 2]! - w[o]!) * k, w[o + 1]! + (w[o + 3]! - w[o + 1]!) * k, fits);
  }

  /** Points of the pavement where one can stand, nearest first. */
  private stands(x: number, z: number, fits: Fits, most = 1): { x: number; z: number; dx: number; dz: number; kind: number }[] {
    const w = this.walk; for (const r of [28, 90, 260, 800, 5000]) {
      const l: { d: number; i: number; f: Foot }[] = []; for (const i of this.walkBins.near(x, z, r)) { const f = foot(w, x, z, i * 4, i * 4 + 4); if (f.d < r) l.push({ d: f.d, i, f }); } if (!l.length) continue; l.sort((a, b) => a.d - b.d); const out: { x: number; z: number; dx: number; dz: number; kind: number }[] = [];
      for (const { i, f } of l.slice(0, 60)) { // a little away from the ends, where a pavement meets the kerb, and round whatever stands on it
        const o = i * 4, ax = w[o]!, az = w[o + 1]!, L = Math.hypot(w[o + 2]! - ax, w[o + 3]! - az), t = clamp((f.x - ax) * f.dx + (f.z - az) * f.dz, Math.min(1.2, L / 2), Math.max(L - 1.2, L / 2));
        for (const s of [0, 1.6, -1.6, 3.2, -3.2, 5, -5]) { if (t + s < 0 || t + s > L) continue; let hit = false; for (const side of [0, 0.8, -0.8]) { const X = ax + f.dx * (t + s) - f.dz * side, Z = az + f.dz * (t + s) + f.dx * side; if (this.high(X, Z) > 0 && this.inHouse(X, Z)) continue; if (fits(X, Z)) { out.push({ x: X, z: Z, dx: f.dx, dz: f.dz, kind: this.walkKind[i]! }); hit = true; break; } } if (hit) break; }
        if (out.length >= most) return out;
      }
      if (out.length) return out;
    }
    return [];
  }
  private high(x: number, z: number): number { const i = Math.floor((x - WORLD.minX) / C), k = Math.floor((z - WORLD.minZ) / C); return i < 0 || k < 0 || i >= this.w || k >= this.h ? 0 : (this.tall[(i >> 6) + (k >> 6) * this.row]?.[(i & 63) + (k & 63) * 64] ?? 0) / 10; }
  private inHouse(x: number, z: number): boolean { for (const i of this.houseBins.near(x, z, 1)) { const q = this.b.buildings[i]!; if (q.y0 < 2.6 && within(q.outer, x, z) && !q.holes?.some((h) => within(h, x, z))) return true; } return false; }
  /** How far one sees at the height of the eyes, metres. */
  private free(x: number, z: number, hx: number, hz: number, far = 460): number { for (let t = 8; t < far; t += 4) if (this.high(x + hx * t, z + hz * t) > 2.6) return t; return far; }
  /** Nothing but the building itself in the way. */
  private sees(x: number, z: number, to: House): boolean { const D = Math.hypot(to.x - x, to.z - z), hx = (to.x - x) / D, hz = (to.z - z) / D; for (let t = 4; t < D; t += 3) { const X = x + hx * t, Z = z + hz * t; if (this.high(X, Z) < 3) continue; const i = Math.floor((X - WORLD.minX) / C), k = Math.floor((Z - WORLD.minZ) / C), o = (this.whose[(i >> 6) + (k >> 6) * this.row]?.[(i & 63) + (k & 63) * 64] ?? 0) - 1; return to.parts.includes(o); } return true; }

  /** Down the street: across the next corner rather than away from it, where one sees farthest, and towards the towers when both ways are the same. */
  private look(n: { x: number; z: number; dx: number; dz: number; kind: number }, ring?: readonly number[]): Stand {
    const stand: Stand = { x: n.x, z: n.z, yaw: 0, pitch: 0.05 }, r = this.road(n.x, n.z, 16), to = this.core[part(n.x, n.z)]!, cx = to[0] - n.x, cz = to[1] - n.z, cl = Math.hypot(cx, cz) || 1;
    if (n.kind === PATH) { // in a square or a park: at a sight, if there is one
      let best: Place | null = null, d = 190; for (const p of this.places) { if (!p.pin) continue; const D = Math.hypot(p.pin[0] - n.x, p.pin[1] - n.z), h = this.house(p.pin[0], p.pin[1]); if (D < d && D > 22 && (!h || this.sees(n.x, n.z, h))) { d = D; best = p; } } if (best) { const h = this.house(best.pin![0], best.pin![1])?.high ?? 12; stand.yaw = yawTo(best.pin![0] - n.x, best.pin![1] - n.z); stand.pitch = clamp(Math.atan2(h * 0.5 - 1.7, d), 0.03, 0.34); return stand; }
      if (!r || r.d > 4) { // no street to look along: to where it is open, over the park rather than out of it, along the path rather than across
        let most = -1e9; for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, x = -Math.sin(a), z = -Math.cos(a); let v = 26 * Math.abs(x * n.dx + z * n.dz) + (22 * (x * cx + z * cz)) / cl; for (const [t, k] of [[-0.4, 0.3], [0, 0.5], [0.4, 0.3]] as const) v += k * this.free(n.x, n.z, -Math.sin(a + t), -Math.cos(a + t), 150); if (ring) for (let t = 6; t < 66; t += 6) if (within(ring, n.x + x * t, n.z + z * t)) v += 4; if (v > most) { most = v; stand.yaw = a; } } return stand;
      }
    }
    const bx = r ? r.f.x : n.x, bz = r ? r.f.z : n.z, ways: [number, number][] = [[n.dx, n.dz], [-n.dx, -n.dz]], c = this.corner(n.x, n.z, 14); if (r && Math.abs(r.f.dx * n.dx + r.f.dz * n.dz) < 0.8) ways.push([r.f.dx, r.f.dz], [-r.f.dx, -r.f.dz]);
    let best = -1e9, hx = n.dx, hz = n.dz;
    for (const [x, z] of ways) { let v = this.free(bx, bz, x, z) + (30 * (x * cx + z * cz)) / cl; if (c) v += 90 * clamp(((c.x - n.x) * x + (c.z - n.z) * z) / 8, -1, 1); if (v > best) { best = v; hx = x; hz = z; } }
    let yaw = yawTo(hx, hz); if (r && r.f.d > 2) { const side = hx * (bz - n.z) - hz * (bx - n.x); yaw -= Math.sign(side) * 0.13; } stand.yaw = yaw; return stand; // a little towards the middle of the street, away from the wall
  }
  /** What stands within `r` metres. Looked up in the files themselves, a tenth of a millisecond for all of the city. */
  private things(x: number, z: number, r = 34): Thing[] {
    const out: Thing[] = [], s = this.s, put = (X: number, Z: number, w: number, low = false) => { if (Math.abs(X - x) < r && Math.abs(Z - z) < r) out.push({ x: X, z: Z, w, low }); };
    for (const t of s.trees) put(t[0], t[1], 0.3); for (const l of s.lamps) put(l[0], l[1], 0.16); for (const l of s.signals) put(l[0], l[1], 0.2); for (const q of s.pillars ?? []) put(q[0], q[1], 0.5);
    for (const f of s.furniture) if (Math.abs(f[1] - x) < r && Math.abs(f[2] - z) < r) { const w = TALL[f[0]] ?? LOW[f[0]]; if (w) put(f[1], f[2], w, f[0] in LOW); } return out;
  }
  /** Take a step or two along the pavement, or turn the head a little, until no post cuts the picture in two and nothing stands right in front. */
  private settle(s: Stand, dx: number, dz: number, fits: Fits): Stand {
    const l = this.things(s.x, s.z); let best = bother(l, s.x, s.z, s.yaw), out = s; if (best < 0.12) return s;
    for (const t of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6, 8, -8]) for (const side of [0, 0.7, -0.7]) {
      const x = s.x + dx * t - dz * side, z = s.z + dz * t + dx * side; if ((t || side) && (!this.paved(x, z) || this.inHouse(x, z) || !fits(x, z))) continue;
      for (const turn of [0, 0.07, -0.07, 0.14, -0.14, 0.22, -0.22]) { const v = bother(l, x, z, s.yaw + turn) + Math.abs(t) * 0.035 + Math.abs(side) * 0.05 + Math.abs(turn) * 1.1; if (v < best) { best = v; out = { ...s, x, z, yaw: s.yaw + turn }; } }
    } return out;
  }
  /** On the net of pavements, not off it on the roadway. */
  private paved(x: number, z: number): boolean { for (const i of this.walkBins.near(x, z, 1)) if (foot(this.walk, x, z, i * 4, i * 4 + 4).d < 0.8) return true; return false; }

  /** Across the street from it, far enough from its walls to see it whole. `by` = whoever points at a wall on the map wants to stand near that. */
  private toHouse(q: House, fits: Fits, by?: readonly [number, number]): Target {
    const D = by ? clamp(q.high * 0.35, 12, 30) : clamp(q.high * 0.6, 16, 70), w = this.walk, l: [number, number, number, number][] = [], E: number[] = []; for (const i of q.parts) { const { outer: r, y0 } = this.b.buildings[i]!; if (y0 < 12) for (let k = 0, n = r.length; k < n; k += 2) { const j = (k + 2) % n, ex = r[j]! - r[k]!, ez = r[j + 1]! - r[k + 1]!; E.push(r[k]!, r[k + 1]!, ex, ez, 1 / (ex * ex + ez * ez || 1)); } }
    /** metres to its walls */ const off = (x: number, z: number): number => { let d = 1e12; for (let e = 0; e < E.length; e += 5) { const X = x - E[e]!, Z = z - E[e + 1]!, ex = E[e + 2]!, ez = E[e + 3]!, t = clamp((X * ex + Z * ez) * E[e + 4]!, 0, 1), a = X - ex * t, b = Z - ez * t, k = a * a + b * b; if (k < d) d = k; } return Math.sqrt(d); };
    for (const i of this.walkBins.near(q.x, q.z, q.r * 1.6 + D + 40)) { const o = i * 4, L = Math.hypot(w[o + 2]! - w[o]!, w[o + 3]! - w[o + 1]!), n = Math.max(1, Math.round(L / 7)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = w[o]! + (w[o + 2]! - w[o]!) * t, z = w[o + 1]! + (w[o + 3]! - w[o + 1]!) * t, d = Math.hypot(x - q.x, z - q.z); if (d < q.r + 4 || d > q.r * 2.4 + D + 40) continue; const out = off(x, z); if (out > 5) l.push([Math.abs(out - D) * (by || out < D ? 1.2 : 1) + (this.walkKind[i] === PATH ? 4 : 0) + (by ? Math.hypot(x - by[0], z - by[1]) * 0.6 : 0), x, z, d]); } }
    l.sort((a, b) => a[0] - b[0]); const about = this.where(q.x, q.z), t = { kind: 'building' as Kind, at: 'at' as const, name: q.name, about, signs: [q.name] }, things = this.things(q.x, q.z, q.r * 2.4 + D + 50); let tries = 0, good = 0, best = 1e9, stand: Stand | null = null;
    for (const [far, x, z, d] of l) { if (++tries > 160 || good > 7) break; if (!this.sees(x, z, q) || this.inHouse(x, z) || !fits(x, z)) continue; good++; const yaw = yawTo(q.x - x, q.z - z), v = far * 0.03 + bother(things, x, z, yaw); if (v < best) { best = v; stand = { x, z, yaw, pitch: clamp(Math.atan2(q.high * 0.52 - 1.7, d), 0.02, 0.4) }; } }
    if (stand) return { ...t, stand }; const s = this.spot(by?.[0] ?? q.x, by?.[1] ?? q.z, fits).stand, d = Math.hypot(q.x - s.x, q.z - s.z); return { ...t, stand: { x: s.x, z: s.z, yaw: yawTo(q.x - s.x, q.z - s.z), pitch: clamp(Math.atan2(q.high * 0.4, d + 20), 0.04, 0.3) } };
  }
  /** On a pavement from where one sees the shop front: a few steps to the side of it or across the street, not with the nose at the glass. */
  private toShop(q: Shop, fits: Fits): Target {
    const w = this.walk, l: [number, number, number][] = [], where = this.where(q.x, q.z), about = where ? `${q.what}, ${where}` : q.what, t = { kind: 'shop' as Kind, name: q.name, about, signs: [q.name] };
    for (const i of this.walkBins.near(q.x, q.z, 26)) {
      const o = i * 4, ex = w[o + 2]! - w[o]!, ez = w[o + 3]! - w[o + 1]!, L = Math.hypot(ex, ez), n = Math.max(1, Math.round(L / 2)); for (let k = 0; k < n; k++) {
        const v = (k + 0.5) / n, x = w[o]! + ex * v, z = w[o + 1]! + ez * v, ox = x - q.x, oz = z - q.z, d = Math.hypot(ox, oz), out = ox * q.nx + oz * q.nz; if (d > 24 || out < 1.5 || out < d * 0.16) continue; l.push([Math.abs(d - 10) + 9 * (1 - out / d) + (d < 6 ? (6 - d) * 3 : 0), x, z]);
      }
    }
    l.sort((a, b) => a[0] - b[0]); const things = this.things(q.x, q.z); let tries = 0, good = 0, best = 1e9, stand: Stand | null = null; for (const [far, x, z] of l) {
      if (++tries > 60 || good > 7) break; const d = Math.hypot(q.x - x, q.z - z), hx = (q.x - x) / d, hz = (q.z - z) / d; let clear = true; for (let u = 1.5; u < d - 2; u += 1) if (this.high(x + hx * u, z + hz * u) > 2.6 && this.inHouse(x + hx * u, z + hz * u)) { clear = false; break; } if (!clear || this.inHouse(x, z) || !fits(x, z)) continue;
      good++; const yaw = yawTo(hx, hz), v = far * 0.05 + bother(things, x, z, yaw); if (v < best) { best = v; stand = { x, z, yaw, pitch: 0.03 }; }
    }
    if (stand) return { ...t, at: 'at', stand }; const s = this.spot(q.x + q.nx * 6, q.z + q.nz * 6, fits); return { ...s, ...t, at: 'by', stand: { ...s.stand, yaw: yawTo(q.x - s.stand.x, q.z - s.stand.z) } };
  }
}

/** How much stands in the way of the eyes: a post or a trunk in the middle of the picture, or anything right before the feet. 0 = nothing. */
export function bother(l: readonly Thing[], x: number, z: number, yaw: number): number {
  const hx = -Math.sin(yaw), hz = -Math.cos(yaw); let v = 0;
  for (const o of l) {
    const dx = o.x - x, dz = o.z - z, ahead = dx * hx + dz * hz, d = Math.hypot(dx, dz); if (ahead < -0.4 || d > 30) continue; if (d < 1.1 + o.w) v += 1.6; if (ahead < 0.5) continue; const side = Math.max(0, Math.abs(dz * hx - dx * hz) - o.w) / ahead;
    if (o.low) { if (ahead < 5 && side < 0.75) v += 0.9 * (1 - ahead / 5) * (1 - side / 0.75); } else if (side < 0.3) v += (1 - side / 0.3) ** 2 * Math.min(1, 8 / ahead) * (0.55 + Math.min(1, o.w));
  } return v;
}
/** One wrong, missing, extra or swapped letter; two in a long word. `w` may go on. */
function slip(a: string, w: string): boolean {
  if (a.length < 4 || a[0] !== w[0]) return false; const most = a.length > 7 ? 2 : 1, n = a.length, m = Math.min(w.length, n + most); if (m < n - most) return false;
  let p2: number[] = [], p1 = Array.from({ length: m + 1 }, (_, i) => i); for (let i = 1; i <= n; i++) { const row = [i]; let low = i; for (let j = 1; j <= m; j++) { let v = Math.min(p1[j]! + 1, row[j - 1]! + 1, p1[j - 1]! + (a[i - 1] === w[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === w[j - 2] && a[i - 2] === w[j - 1]) v = Math.min(v, p2[j - 2]! + 1); row.push(v); low = Math.min(low, v); } if (low > most) return false; p2 = p1; p1 = row; }
  return Math.min(...p1.slice(Math.max(0, n - most))) <= most;
}
