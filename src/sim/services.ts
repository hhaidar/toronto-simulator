/**
 * The lines of the TTC as they run in regular service: which streets one after the other, and what the display says. The tracks alone would allow
 * much more (and less, where the survey has a gap), so every line named here is looked for along them, junction by junction.
 * `bun tools/data/tram-lines.ts` lists what became of each and fails if one is missing.
 */
import type { StreetsFile } from '../shared/city-types.ts';
import { NORTHERN, SHEET, SHEETS } from '../shared/sheets.ts';
import { VALLEY } from '../shared/valley.ts';
import { boundsOf, hypot, polyLength, within, wrap } from './util.ts';

/** N = -Z, E = +X. */
const WAY = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] } as const;
/** A street on the way of a line, where it goes there, how far beside it the tracks may lie and how far beyond its end they still count as its own (m). */
export type Leg = readonly [street: string, to: keyof typeof WAY, beside?: number, beyond?: number];
export interface Service {
  /** Number on the display. */ no: string; legs: readonly Leg[];
  /** Destination; the second one holds after the loop behind leg `turn`. */ to: string; back?: string; turn?: number;
  /** Share of the usual number of cars: lines that share a street share the cars too. */ share: number;
  /** Runs beyond the edge of today's map; the check does not miss it. */ outside?: true;
  /** Longest way off the streets from one leg to the next (m), if it is more than usual: the loop of a station. */ loop?: number;
  /** Goes round between two loops and never leaves the map; behind this leg the first destination holds again. */ ring?: number;
}
const DOWNTOWN: readonly Service[] = [
  { no: '501', legs: [['Queen Street', 'W']], to: 'Long Branch', share: 1 },
  { no: '501', legs: [['Queen Street', 'E']], to: 'Neville Park', share: 1 },
  { no: '504A', legs: [['King Street', 'W']], to: 'Dundas West Stn', share: 0.6 },
  { no: '504A', legs: [['King Street', 'E']], to: 'Distillery', share: 0.6 },
  { no: '504B', legs: [['King Street', 'W'], ['Dufferin Street', 'S'], ['Dufferin Street', 'N'], ['King Street', 'E']], to: 'Dufferin Gate', back: 'Broadview Stn', turn: 1, share: 0.6 },
  { no: '505', legs: [['Dundas Street', 'W']], to: 'Dundas West Stn', share: 1 },
  { no: '505', legs: [['Dundas Street', 'E']], to: 'Broadview Stn', share: 1 },
  { no: '506', legs: [['Carlton Street', 'W'], ['College Street', 'W']], to: 'High Park', share: 1, outside: true },
  { no: '506', legs: [['College Street', 'E'], ['Carlton Street', 'E']], to: 'Main Street Stn', share: 1, outside: true },
  // (the street beside the tracks has no name on the last 100 m of Fleet Street)
  { no: '509', legs: [['Queens Quay', 'W'], ['Bathurst Street', 'N'], ['Fleet Street', 'W', 14, 100], ['Manitoba Drive', 'W', 45], ['Manitoba Drive', 'E', 45], ['Fleet Street', 'E', 14, 100], ['Bathurst Street', 'S'], ['Queens Quay', 'E']], to: 'Exhibition', back: 'Union Stn', turn: 3, share: 0.7 },
  { no: '510', legs: [['Queens Quay', 'W'], ['Spadina Avenue', 'N']], to: 'Spadina Stn', share: 1 },
  { no: '510', legs: [['Spadina Avenue', 'S'], ['Queens Quay', 'E']], to: 'Union Stn', share: 1 },
  { no: '511', legs: [['Bathurst Street', 'S'], ['Fleet Street', 'W', 14, 100], ['Manitoba Drive', 'W', 45], ['Manitoba Drive', 'E', 45], ['Fleet Street', 'E', 14, 100], ['Bathurst Street', 'N']], to: 'Exhibition', back: 'Bathurst Stn', turn: 2, share: 0.8 },
];
/** The same lines on the other sheets, as far as they come there. The 510 goes underground at the northern end of Spadina Crescent; on Spadina Avenue south of College Street the 506 has no business. */
const NORTH: readonly Service[] = [
  { no: '506', legs: [['Carlton Street', 'W'], ['College Street', 'W']], to: 'High Park', share: 1 },
  { no: '506', legs: [['College Street', 'E'], ['Carlton Street', 'E']], to: 'Main Street Stn', share: 1 },
  { no: '510', legs: [['Spadina Avenue', 'N'], ['Spadina Crescent', 'N']], to: 'Spadina Stn', share: 1 },
  { no: '510', legs: [['Spadina Avenue', 'S'], ['Spadina Crescent', 'S'], ['Spadina Avenue', 'S']], to: 'Union Stn', share: 1 },
];
/** Where downtown and the north are one map the 510 goes on round Spadina Crescent, and College Street is no longer outside. */
const WHOLE: readonly Service[] = [
  ...DOWNTOWN.filter((s) => s.no !== '510').map(({ outside: _, ...s }) => s),
  { no: '510', legs: [['Queens Quay', 'W'], ['Spadina Avenue', 'N'], ['Spadina Crescent', 'N']], to: 'Spadina Stn', share: 1 },
  { no: '510', legs: [['Spadina Avenue', 'S'], ['Spadina Crescent', 'S'], ['Spadina Avenue', 'S'], ['Queens Quay', 'E']], to: 'Union Stn', share: 1 },
];
/** The same lines east of Parliament Street, over the Don to Leslieville, Riverdale and Broadview Station. Whoever goes round the loop of the station has another destination afterwards. */
const EAST: readonly Service[] = [
  { no: '501', legs: [['Queen Street', 'W']], to: 'Long Branch', share: 1 },
  { no: '501', legs: [['Queen Street', 'E']], to: 'Neville Park', share: 1 },
  { no: '504A', legs: [['King Street', 'E'], ['Sumach Street', 'S'], ['Cherry Street', 'S']], to: 'Distillery', share: 0.6 },
  { no: '504A', legs: [['Cherry Street', 'N'], ['Sumach Street', 'N'], ['King Street', 'W']], to: 'Dundas West Stn', share: 0.6 },
  { no: '504B', legs: [['King Street', 'E'], ['Queen Street', 'E'], ['Broadview Avenue', 'N'], ['Broadview Avenue', 'S'], ['Queen Street', 'W'], ['King Street', 'W']], to: 'Broadview Stn', back: 'Dufferin Gate', turn: 2, loop: 280, share: 0.6 },
  { no: '505', legs: [['Dundas Street', 'E'], ['Broadview Avenue', 'N'], ['Broadview Avenue', 'S'], ['Dundas Street', 'W']], to: 'Broadview Stn', back: 'Dundas West Stn', turn: 1, loop: 280, share: 1 },
  { no: '506', legs: [['Gerrard Street', 'W']], to: 'High Park', share: 1 },
  { no: '506', legs: [['Gerrard Street', 'E']], to: 'Main Street Stn', share: 1 },
];
/** With the town before the river: round the loop beside the Distillery District, and by Parliament Street to Carlton Street. */
const TOWN: readonly Service[] = [
  ...EAST.filter((s) => s.no !== '504A' && s.no !== '506'),
  { no: '504A', legs: [['King Street', 'E'], ['Sumach Street', 'S'], ['Cherry Street', 'S'], ['Cherry Street', 'N'], ['Sumach Street', 'N'], ['King Street', 'W']], to: 'Distillery', back: 'Dundas West Stn', turn: 2, share: 0.6 },
  { no: '506', legs: [['Gerrard Street', 'W'], ['Parliament Street', 'N'], ['Carlton Street', 'W']], to: 'High Park', share: 1 },
  { no: '506', legs: [['Carlton Street', 'E'], ['Parliament Street', 'S'], ['Gerrard Street', 'E']], to: 'Main Street Stn', share: 1 },
];
/** All of it in one piece: what ended at the edge between them goes on. The 504B has its loops at both ends of the map now. */
const JOINED: readonly Service[] = [
  ...TOWN.filter((s) => s.no !== '504B' && s.no !== '506'),
  { no: '504B', legs: [['King Street', 'W'], ['Dufferin Street', 'S'], ['Dufferin Street', 'N'], ['King Street', 'E'], ['Queen Street', 'E'], ['Broadview Avenue', 'N'], ['Broadview Avenue', 'S'], ['Queen Street', 'W'], ['King Street', 'W']], to: 'Dufferin Gate', back: 'Broadview Stn', turn: 1, ring: 5, loop: 280, share: 0.6 },
  { no: '506', legs: [['Gerrard Street', 'W'], ['Parliament Street', 'N'], ['Carlton Street', 'W'], ['College Street', 'W']], to: 'High Park', share: 1 },
  { no: '506', legs: [['College Street', 'E'], ['Carlton Street', 'E'], ['Parliament Street', 'S'], ['Gerrard Street', 'E']], to: 'Main Street Stn', share: 1 },
  ...WHOLE.filter((s) => +s.no > 506),
];
export const SERVICES: readonly Service[] = SHEET.id === 'queenspark' ? NORTH : SHEET.parts ? JOINED : SHEET === SHEETS.east ? TOWN : VALLEY ? EAST : NORTHERN ? WHOLE : DOWNTOWN;
/** Is this edge a part of the street? 'Lower Spadina Avenue' and 'King Street East' are. */
export const isStreet = (name: string | undefined, street: string): boolean => !!name && (name.startsWith(street) || name.startsWith(`Lower ${street}`));

/** The part of the track index (tracks.ts) that is needed here. */
interface Tracks { readonly line: ArrayLike<ArrayLike<number>>; len(t: number): number; yaw(t: number, i: number, dir: number, span?: number): number; around(x: number, z: number, r: number): { t: number; i: number }[] }

const BESIDE = 14, BEYOND = 2;
/** Knows where a line still has to go, and which branch of a fork leads there. */
export class Guide {
  /** The leg the line has reached; -1 before the first. */ at = -1;
  /** First and last metre on every leg. */ readonly from: number[]; readonly to: number[];
  private readonly parts: { p: number[]; box: readonly [number, number, number, number] }[][];
  constructor(s: Pick<StreetsFile, 'edges'>, readonly legs: readonly Leg[], /** how far ahead the next leg may begin */ readonly ahead = 140) {
    this.parts = legs.map(([street, , beside = BESIDE, beyond = BEYOND]) => s.edges.filter((e) => !e.elev && isStreet(e.name, street)).map((e) => { const b = boundsOf(e.pts), r = beside + beyond; return { p: e.pts, box: [b[0] - r, b[1] - r, b[2] + r, b[3] + r] as const }; })); this.from = legs.map(() => 0); this.to = legs.map(() => 0);
  }
  /** Is every street of the line on the map? */
  get known(): boolean { return this.parts.every((p) => p.length > 0); }
  get next(): boolean { return this.at < this.legs.length - 1; }

  /** Does somebody at (x, z) with this heading go along leg k? */
  on(k: number, x: number, z: number, yaw: number): boolean {
    const [, way, beside = BESIDE, beyond = BEYOND] = this.legs[k]!, [ux, uz] = WAY[way], hx = Math.sin(yaw), hz = Math.cos(yaw); if (hx * ux + hz * uz < 0.45) return false;
    for (const { p, box } of this.parts[k]!) if (x > box[0] && z > box[1] && x < box[2] && z < box[3]) for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i]!, az = p[i + 1]!, dx = p[i + 2]! - ax, dz = p[i + 3]! - az, l = hypot(dx, dz); if (l < 0.1) continue;
      const t = ((x - ax) * dx + (z - az) * dz) / (l * l); if (t * l < -beyond || t * l > l + beyond || Math.abs((x - ax) * dz - (z - az) * dx) / l > beside) continue;
      if (Math.abs(hx * dx + hz * dz) / l > 0.93) return true;
    }
    return false;
  }
  /** Called along the way, metre `m`. */
  pass(x: number, z: number, yaw: number, m: number): void {
    if (this.at >= 0 && this.on(this.at, x, z, yaw)) this.to[this.at] = m;
    if (this.next && this.on(this.at + 1, x, z, yaw)) { this.at++; this.from[this.at] = this.to[this.at] = m; }
  }
  /** Does track t from point i on run along leg k, somewhere `near` to `far` metres further on? */
  leads(ix: Tracks, k: number, t: number, i: number, dir: number, near: number, far: number, d0 = 0, deep = 0): boolean {
    const l = ix.line[t]!, n = ix.len(t);
    for (let d = d0; d <= far; d += 4) {
      const j = i + dir * (d - d0);
      if (j < 0 || j >= n) {
        if (deep > 2) return false; const e = dir > 0 ? n - 1 : 0, yaw = ix.yaw(t, e - dir * 2, dir);
        return ix.around(l[e * 2]!, l[e * 2 + 1]!, 1.3).some((h) => { if (h.t === t) return false; const f = Math.cos(ix.yaw(h.t, h.i, 1) - yaw), q = f > 0 ? 1 : -1; return Math.abs(f) > 0.955 && (q > 0 ? ix.len(h.t) - 1 - h.i : h.i) > 6 && this.leads(ix, k, h.t, h.i, q, near, far, d, deep + 1); });
      }
      if (d < near || !this.on(k, l[j * 2]!, l[j * 2 + 1]!, ix.yaw(t, j, dir))) continue;
      // (a street that parts at a flat angle, King from Queen, is beside this track for its first metres only)
      const q = j + dir * 24; if (near > 0 || q < 0 || q >= n || this.on(k, l[q * 2]!, l[q * 2 + 1]!, ix.yaw(t, q, dir))) return true;
    }
    return false;
  }
}

/**
 * The survey was drawn from the air, so tracks are missing below bridges. Two loose ends that face each other there belong together: in line, a little
 * aside, or as the two ends of one bend (the loop below the expressway at Exhibition Place). Returns the missing pieces; none if the file has no gaps.
 */
export function mendTracks(s: StreetsFile): number[][] {
  interface End { t: number; x: number; z: number; /** Out of the track. */ hx: number; hz: number }
  const T = s.tram.filter((l) => l.length >= 4 && polyLength(l) > 4), box = T.map((l) => boundsOf(l)), ends: End[] = [];
  T.forEach((l, t) => { for (const e of [0, 1]) {
    const n = l.length / 2, i = e ? n - 1 : 0, x = l[i * 2]!, z = l[i * 2 + 1]!; let j = i, d = 0; while (d < 6 && (e ? j > 0 : j < n - 1)) { j += e ? -1 : 1; d = hypot(x - l[j * 2]!, z - l[j * 2 + 1]!); }
    if (T.some((q, k) => k !== t && x > box[k]![0] - 2 && x < box[k]![2] + 2 && z > box[k]![1] - 2 && z < box[k]![3] + 2 && within(q, x, z, 1.6))) continue;
    ends.push({ t, x, z, hx: (x - l[j * 2]!) / d, hz: (z - l[j * 2 + 1]!) / d });
  } });
  const turn = (ax: number, az: number, bx: number, bz: number): number => Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
  /** Metres between two ends that fit together, Infinity if they do not. */
  const gap = (p: End, q: End): number => {
    const dx = q.x - p.x, dz = q.z - p.z, D = hypot(dx, dz); if (p === q || D < 3 || D > 200) return Infinity;
    const a = turn(p.hx, p.hz, dx, dz), b = turn(dx, dz, -q.hx, -q.hz), m = Math.max(Math.abs(a), Math.abs(b));
    if (m * D < 2.4 || (D < 60 && m < 0.18)) return D;
    return D < 60 && m < 1.15 && Math.abs(a - b) < 0.2 && D / (2 * Math.sin(Math.abs(a + b) / 2)) > 15 ? D : Infinity;
  };
  const best = (p: End): End | null => { let b: End | null = null, d = Infinity; for (const q of ends) { const g = gap(p, q); if (g < d) { d = g; b = q; } } return b; };
  const decks = s.edges.filter((e) => e.elev && Math.max(...e.elev) > 1), out: number[][] = [];
  for (const p of ends) {
    const q = best(p); if (!q || best(q) !== p || ends.indexOf(q) < ends.indexOf(p)) continue;
    const D = hypot(q.x - p.x, q.z - p.z), all = Math.abs(wrap(Math.atan2(-q.hx, -q.hz) - Math.atan2(p.hx, p.hz))), L = D / Math.cos(all / 4) ** 2, n = Math.max(4, Math.round(L / 2)), l: number[] = [];
    for (let k = 0; k <= n; k++) { const u = k / n, r = 1 - u, c0 = r * r * (1 + 2 * u), c1 = r * r * u * L, c2 = u * u * (3 - 2 * u), c3 = u * u * r * L; l.push(p.x * c0 + p.hx * c1 + q.x * c2 + q.hx * c3, p.z * c0 + p.hz * c1 + q.z * c2 + q.hz * c3); }
    // a track does not end in the open without a reason: only what hides below a bridge is mended
    let hidden = false; for (let k = 0; k < l.length && !hidden; k += 2) hidden = s.rail.some((r) => within(r, l[k]!, l[k + 1]!, 5)) || decks.some((e) => within(e.pts, l[k]!, l[k + 1]!, e.width / 2 + 3));
    if (hidden) out.push(l);
  }
  return out;
}
