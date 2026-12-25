/**
 * The City's own rules for the streets of the map, and where on our streets each of them begins and ends. rules.json holds them in short form
 * (made by rules-make.ts out of the schedules of chapter 950 of the Municipal Code); places in it read "15W Spadina Avenue" = 15 m west of
 * that street, "+50W" = 50 m further west, "Spadina Avenue" = the crossing itself.
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { lineLen, pointAt, type Field } from './streets-geom.ts';

export type Side = 'N' | 'S' | 'E' | 'W';
/** What holds along a kerb: no stopping, no standing, no parking, parking for a while, stand for taxis, loading, people getting in, deliveries, coaches, school buses, shared cars, charging. */
export type CurbKind = 'nostop' | 'nostand' | 'nopark' | 'park' | 'taxi' | 'load' | 'pickup' | 'deliver' | 'coach' | 'schoolbus' | 'share' | 'charge';
export interface RulesFile {
  source: string;
  /** [kind, street, sides, from, to, hours (lines with ;), how long or how many] */ curb: [CurbKind, string, string, string, string, string, string?][];
  /** [streets that meet, travel directions, L R T U in any number, hours, excepted] */ turns: [string[], string, string, string, string?][];
  /** [streets that meet, who has to stop, travel directions if not all] */ stops: [string[], string, string?][];
  /** [street, from, to, km/h] */ speed: [string, string, string, number][];
  /** [street, from, to] */ safety: [string, string, string][]; humps: [string, string, string][]; snow: [string, string, string][]; trucks: [string, string, string, string][];
  /** cameras for red lights: x, z and the main street */ cameras: [number, number, string][];
}

/** Streets beyond the edges of the map that rules on ours refer to. */
const WEST = /^(Bathurst|Portland|Draper|Niagara|Strachan|Dufferin|Ossington|Shaw|Roncesvalles|Tecumseth|Denison A|Leonard|Bellevue|Dan Leckie|Dovercourt|Lisgar|Markham|Palmerston|Stadium|Fleet|Eireann|Hanna|Atlantic|Bastion|Manitoba|Lansdowne|Crawford|Euclid|Claremont|Trinity Bellwoods|Gore Vale|Ryerson|Carr|Hahn|Jameson|Keele|Jane|Runnymede|Dowling|Sudbury|Massey|Stafford|Walnut|Wellesley Lane|Farr|Housey|Queen's Wharf|Longboat W|Gladstone|Brock|Sorauren|Parkside|The Queensway)/;
const EAST = /^(Parliament|Berkeley|Cherry|Trinity|Power|Ontario|Sackville|River|Broadview|Sumach|Seaton|Small|Trefann|Rolling Mills|Bayview|Carlaw|Logan|Coxwell|Leslie|Woodbine|Victoria Park|Pape|Jones|Greenwood|Milan|Erin|St\. Lawrence|Eastern|Tannery|Mill|Don |Beverly S|Regent|Tubman|Sackville|Kingston|Kintyre|Saulter|Lower River|Lee A|Beech|Neville|Kippendavie|Bright|Percy|Corktown|Bonnycastle E|Merchants)/;
const NORTH = /^(College|Carlton|Wood|Bloor|Harbord|Willcocks|Davenport|Wellesley|Isabella|Grosvenor|Grenville|Maitland|Alexander|Maple Leaf|Granby|McGill|Oxford|Ulster|Sussex|Hoskin|Russell|Queen's Park|Bernard|Lowther|Dupont|St\. Clair|Eglinton|Lawrence|Sheppard A|Finch|Steeles|Charles|Hayden|Gloucester|Dundonald|Breadalbane|St\. Joseph|Irwin|Phipps|Yorkville|Cumberland|Homewood|Horticultural|Queen's Park Cres)/;

const AX = { N: ['z', -1], S: ['z', 1], E: ['x', 1], W: ['x', -1] } as const;
export interface Spot { x: number; z: number; /** from the kerb away from the road */ nx: number; nz: number; /** the traffic beside it */ tx: number; tz: number; /** cars park here */ park: boolean }
/** One stretch of a kerb: coordinates along the axis, x for streets that run east, z for the others. */
export interface Zone { street: string; side: Side; axis: 'x' | 'z'; lo: number; hi: number; /** ends inside the map */ from: boolean; to: boolean }

export class RuleMap {
  private ends = new Map<string, Set<number>>(); private edges = new Map<string, number[]>(); private kerbs = new Map<string, Map<number, Spot>>(); private span = new Map<string, [number, number]>();
  constructor(private streets: StreetsFile, private road?: Field) {
    streets.edges.forEach((e, i) => { if (!e.name) return; const n = clean(e.name), l = this.edges.get(n); if (l) l.push(i); else this.edges.set(n, [i]); const s = this.ends.get(n) ?? new Set<number>(); s.add(e.a); s.add(e.b); this.ends.set(n, s); });
  }
  has(name: string): boolean { return this.edges.has(clean(name)); }
  /** Crossings where all these streets meet; those of a street with two carriageways are several. */
  nodes(names: readonly string[]): number[] {
    const l = names.map((n) => this.family(n)); if (l.some((s) => !s.size)) return []; const [a, ...rest] = l as [Set<number>, ...Set<number>[]], hit = [...a].filter((n) => rest.every((s) => s.has(n))); if (hit.length) return hit;
    // their middles lie apart where one of them is wide: ends that all but touch
    const at = (n: number): { x: number; z: number } => this.streets.nodes[n]!; return [...a].filter((n) => rest.every((s) => [...s].some((m) => Math.hypot(at(n).x - at(m).x, at(n).z - at(m).z) < 14)));
  }
  /** Queen Street East goes on as Queen Street West. */
  private family(name: string): Set<number> { const n = clean(name), out = new Set(this.ends.get(n) ?? []); if (!out.size) for (const o of [`${n} West`, `${n} East`]) for (const q of this.ends.get(o) ?? []) out.add(q); return out; }
  axisOf(name: string): 'x' | 'z' { let x = 0, z = 0; for (const i of this.edges.get(clean(name)) ?? []) { const p = this.streets.edges[i]!.pts; x += Math.abs(p.at(-2)! - p[0]!); z += Math.abs(p.at(-1)! - p[1]!); } return x >= z ? 'x' : 'z'; }
  private range(name: string, axis: 'x' | 'z'): [number, number] { const k = `${name}|${axis}`; let r = this.span.get(k); if (!r) { r = [1e9, -1e9]; for (const n of this.ends.get(clean(name)) ?? []) { const v = this.streets.nodes[n]![axis]; r[0] = Math.min(r[0], v); r[1] = Math.max(r[1], v); } this.span.set(k, r); } return r; }
  /** Half the width of a street where it meets another. */
  private half(name: string, node: number): number { let w = 8; for (const i of this.streets.nodes[node]!.edges) if (clean(this.streets.edges[i]!.name) === clean(name)) w = this.streets.edges[i]!.width; return w / 2; }

  /** A place on a street as coordinate along `axis`; ±Infinity beyond the map, null if nobody knows. */
  coord(street: string, axis: 'x' | 'z', place: string, before?: number | null): number | null {
    const m = /^(\+)?(?:([\d.]+)([NSEW]) ?)?(.*)$/.exec(place)!, d = Number(m[2] ?? 0), dir = m[3] as Side | undefined, ref = m[4]!; if (dir && AX[dir][0] !== axis) return null; const sign = dir ? AX[dir][1] : 0;
    if (m[1]) return before === undefined || before === null ? null : before + sign * d; const end = /^(\w) end$/.exec(ref); if (end) { const e = AX[end[1] as Side]; if (!e || e[0] !== axis) return null; return this.range(street, axis)[e[1] > 0 ? 1 : 0] + sign * d; }
    const [name, which] = ref.split('#') as [string, string?], l = this.nodes([street, name]); if (!l.length) { if (axis === 'x') return WEST.test(name) ? -Infinity : EAST.test(name) ? Infinity : null; return NORTH.test(name) ? -Infinity : null; }
    const v = l.map((n) => [this.streets.nodes[n]![axis], this.half(name, n)] as const).sort((p, q) => p[0] - q[0]), w = which ? AX[which as Side] : null, pick = sign < 0 || (w && w[0] === axis && w[1] < 0) ? v[0]! : sign > 0 || (w && w[0] === axis) ? v.at(-1)! : ([(v[0]![0] + v.at(-1)![0]) / 2, 0] as const);
    return pick[0] + sign * (pick[1] + d);
  }
  /** The stretch between two places; null if it lies outside or cannot be found. */
  stretch(street: string, from: string, to: string, axis = this.axisOf(street)): [number, number] | null {
    if (!this.has(street)) return null; let a = this.coord(street, axis, from), b = this.coord(street, axis, to, a); if (a === null && b !== null && !to.startsWith('+')) a = this.coord(street, axis, from, b); if (a === null || b === null || Number.isNaN(a) || Number.isNaN(b)) return null;
    const [lo, hi] = this.range(street, axis); if (b < a) [a, b] = [b, a]; if (b < lo + 2 || a > hi - 2 || (a === -Infinity && b === -Infinity) || (a === Infinity && b === Infinity)) return null; return [Math.max(a, lo), Math.min(b, hi)];
  }
  zones(street: string, sides: string, from: string, to: string): Zone[] {
    const out: Zone[] = []; for (const side of sides as Iterable<Side>) { const axis = side === 'N' || side === 'S' ? 'x' : 'z', s = this.stretch(street, from, to, axis); if (!s || s[1] - s[0] < 2.5) continue; const [lo, hi] = this.range(street, axis); out.push({ street, side, axis, lo: s[0], hi: s[1], from: s[0] > lo + 1, to: s[1] < hi - 1 }); } return out;
  }

  /** The kerb on one side of a street, by whole pairs of metres along the axis. */
  kerb(street: string, side: Side): Map<number, Spot> {
    const key = `${clean(street)}|${side}`, had = this.kerbs.get(key); if (had) return had; const out = new Map<number, Spot>(), road = this.road!, [across, sign] = AX[side], axis = across === 'x' ? 'z' : 'x', far = new Map<number, number>();
    for (const i of this.edges.get(clean(street)) ?? []) {
      const e = this.streets.edges[i]!; if (e.elev || e.cls === 'pedestrian') continue; const L = lineLen(e.pts); for (let s = 0.5; s < L; s += 1) {
        const q = pointAt(e.pts, s); let nx = -q.dz, nz = q.dx; if ((across === 'x' ? nx : nz) * sign < 0) { nx = -nx; nz = -nz; } if ((across === 'x' ? nx : nz) * sign < 0.6) continue;
        let t = 0; for (t = 0.6; t < 16; t += 0.2) if (!road.inside(q.x + nx * t, q.z + nz * t)) break; if (t >= 16) continue; const x = q.x + nx * t, z = q.z + nz * t, k = Math.round((axis === 'x' ? x : z) / 2), v = (across === 'x' ? x : z) * sign; if (v <= (far.get(k) ?? -1e9)) continue;
        far.set(k, v); const one = !e.back ? 1 : !e.fwd ? -1 : nx * -q.dz + nz * q.dx > 0 ? 1 : -1; out.set(k, { x, z, nx, nz, tx: q.dx * one, tz: q.dz * one, park: s > 17 && s < L - 17 && e.parking[nx * -q.dz + nz * q.dx > 0 ? 0 : 1] });
      }
    }
    this.kerbs.set(key, out); return out;
  }
}
/** Where the City lets nobody park at any hour, and where it lets cars stand for a while: decides on which side of a street they are parked, and keeps the plates from saying otherwise. */
export class ParkLaw {
  private ban = new Map<string, [number, number][]>(); private may = new Map<string, [number, number][]>();
  constructor(net: Pick<StreetsFile, 'nodes'> & { edges: Pick<StreetsFile['edges'][number], 'a' | 'b' | 'pts' | 'name' | 'width'>[] }, rules: RulesFile) {
    const map = new RuleMap(net as StreetsFile); for (const [kind, street, sides, from, to, hours] of rules.curb) { const into = kind === 'park' ? this.may : /^no/.test(kind) && !hours ? this.ban : null; if (into && map.has(street)) for (const z of map.zones(street, sides, from, to)) { const k = `${clean(street)}|${z.side}`, l = into.get(k); if (l) l.push([z.lo, z.hi]); else into.set(k, [[z.lo, z.hi]]); } }
  }
  /** Side of a street that lies to the right (0) or to the left (1) of its line. */
  static side(p: readonly number[], k: 0 | 1): Side { const s = k ? -1 : 1, nx = -(p.at(-1)! - p[1]!) * s, nz = (p.at(-2)! - p[0]!) * s; return Math.abs(nz) >= Math.abs(nx) ? (nz > 0 ? 'S' : 'N') : nx > 0 ? 'E' : 'W'; }
  /** Share of one side of an edge that is forbidden at all hours, and share where parking is allowed by name. */
  share(e: { name: string; pts: readonly number[] }, k: 0 | 1): { ban: number; may: number } {
    const side = ParkLaw.side(e.pts, k), o = side === 'N' || side === 'S' ? 0 : 1, key = `${clean(e.name)}|${side}`, ban = this.ban.get(key), may = this.may.get(key), out = { ban: 0, may: 0 }; if (!ban && !may) return out; const a = e.pts[o]!, b = e.pts.at(o - 2)!, n = Math.max(1, Math.round(Math.abs(b - a) / 2)), hit = (l: [number, number][] | undefined, v: number): boolean => !!l && l.some((q) => v > q[0] && v < q[1]);
    for (let i = 0; i < n; i++) { const v = a + ((b - a) * (i + 0.5)) / n; if (hit(ban, v)) out.ban += 1 / n; else if (hit(may, v)) out.may += 1 / n; } return out;
  }
  forbids(street: string, side: Side, v: number): boolean { return !!this.ban.get(`${clean(street)}|${side}`)?.some((q) => v > q[0] && v < q[1]); }
}
/** Names of the by-law and of the map differ in little things. */
export function clean(n: string): string { return n.replace(/^Saint /, 'St. ').replace(/^St /, 'St. ').replace(/’/g, "'").replace(/\s+/g, ' ').trim(); }
