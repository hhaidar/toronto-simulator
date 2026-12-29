/**
 * Where people can walk and why they go there: the sidewalk graph as typed arrays, how crowded each stretch should be,
 * obstacles on the pavement, and "goal fields" (distance to a destination from every node) that give everybody who
 * shares a destination the shortest way for the price of one search.
 */
import { readThicket, type Thicket } from '../shared/thicket.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { worldGrid } from '../shared/geo-ref.ts';
import { STATION } from './bays.ts';
import type { Net } from './lanes.ts';
import type { Signals } from './signals.ts';
import type { Ctx } from './ctx.ts';
import { crowdOn, outdoors, type Pull } from './demand.ts';
import { SCENE, type Fronts } from './fronts.ts';
import { Mask, Rand, type Rows, clamp, csr, hash2, hypot, rowsOf, startOf } from './util.ts';
import { TUB, TUBS } from '../models/landmarks/front-street.ts';
import { CLUTTER } from '../models/landmarks/square-seats.ts';
import { GATE_IRON } from '../shared/cow-gates.ts';
import { north, northern } from '../shared/northern.ts';
import { DOWNTOWN, downtown } from '../shared/sheets.ts';
import { southing } from '../shared/southing.ts';
import { V_DX, V_DZ, VALLEY } from '../shared/valley.ts';

export const SIDEWALK = 0, CROSSING = 1, PATH = 2;
const PULLS: Pull[] = ['office', 'retail', 'night', 'home', 'leisure', 'late', 'run', 'stage', 'campus'];
export const PULL = { Office: 0, Retail: 1, Night: 2, Home: 3, Leisure: 4, Late: 5, Run: 6, /** offices by day, evenings out by night */ Stage: 7, /** Gould Street */ Campus: 8 } as const;
/** People per metre that bars and clubs add to the pavement at their door, at midnight. */
const LURE: Record<number, number> = { [SCENE.Club]: 0.17, [SCENE.Pub]: 0.045, [SCENE.Cocktail]: 0.05, [SCENE.Late]: 0.026 };

/** Peak density (people per metre of sidewalk) and what drives it, by street. First match wins. */
const STREETS: [RegExp, number, number, ((x: number, z: number) => number)?][] = [
  [/^Yonge/, 0.42, PULL.Retail, (_x, z) => (z > 160 ? 0.25 : z > -150 ? 0.7 : z < -2760 ? 0.5 : z < -1650 ? 0.75 : 1)],
  // north of College Street: the shops of Bloor Street and Yorkville, the Annex, the university; and east of the Don
  [/^Bloor Street W/, 0.3, PULL.Retail, (x) => (x < -2950 ? 0.4 : x < -1950 ? 0.65 : x < -1100 ? 0.8 : x < -720 ? 0.6 : 1)], [/^Bloor Street E/, 0.14, PULL.Office, (x) => (x > 1200 ? 0.3 : 1)], [/^(Yorkville|Cumberland|Bellair)/, 0.2, PULL.Retail],
  [/^College/, 0.17, PULL.Retail, (x) => (x > -700 ? 0.7 : 1)], [/^(St\.? George|Willcocks|Harbord|Hoskin|King's College|Huron|Devonshire)/, 0.13, PULL.Campus, (x) => (x < -1150 ? 0.4 : 1)], [/^Ossington/, 0.15, PULL.Night, (_x, z) => (z < -1000 ? 0.35 : 1)],
  [/^Danforth/, 0.2, PULL.Retail, (x) => (x < 2700 ? 0.5 : x > 4100 ? 0.6 : 1)], [/^(Karl Fraser|Marie Labatte|Clock Tower|O'Neill)/, 0.18, PULL.Retail], [/^(Gerrard|Carlton|Parliament|Broadview|Pape|Avenue Road|Dupont|Sherbourne)/, 0.07, PULL.Retail], [/^Don Mills/, 0.04, PULL.Office],
  [/^Queen Street W|^Queens?treet W/, 0.3, PULL.Retail], [/^Queen Street/, 0.17, PULL.Retail, (x) => (x > 700 ? 0.6 : 1)],
  [/^Front Street W/, 0.4, PULL.Office, (x) => (Math.abs(x + 30) < 280 ? 1 : 0.4)], [/^Front/, 0.18, PULL.Retail],
  [/^King Street/, 0.27, PULL.Office, (x) => (x < -1900 ? 0.55 : x < -350 ? 0.8 : x > 420 ? 0.5 : 1)], [/^Bay/, 0.28, PULL.Office, (_x, z) => (z > 300 ? 0.4 : z < -900 ? 0.6 : 1)],
  [/^Dundas Street W/, 0.26, PULL.Retail], [/^Dundas/, 0.17, PULL.Retail, (x) => (x > 650 ? 0.5 : 1)], [/^Spadina/, 0.22, PULL.Retail, (_x, z) => (z > 100 ? 0.4 : 1)],
  [/^York/, 0.2, PULL.Office], [/^University/, 0.15, PULL.Office], [/^Wellington/, 0.14, PULL.Office], [/^(Adelaide|Richmond)/, 0.12, PULL.Office], [/^(John|Peter|Duncan|Mercer|Blue Jays)/, 0.17, PULL.Night],
  [/^(Queens Quay)/, 0.2, PULL.Leisure], [/^(Bremner|Rees|Lower Simcoe|Harbour)/, 0.09, PULL.Leisure], [/^(McCaul|Baldwin|Kensington|Augusta|Nassau)/, 0.13, PULL.Retail], [/^(Church|Jarvis|The Esplanade|Market)/, 0.1, PULL.Night],
  [/^(Lake Shore|Gardiner)/, 0.008, PULL.Leisure],
];
/** West of University Avenue the theatres and restaurants fill these office streets again in the evening: King Street all the way, the other two as far as Bathurst Street. */
const stage = (name: string, x: number): boolean => x < -290 && (/^King Street W/.test(name) || (x > -1790 && /^(Adelaide|Richmond) Street W/.test(name)));
const BY_CLASS: Record<string, number> = { pedestrian: 0.1, service: 0.012, residential: 0.035, tertiary: 0.06, secondary: 0.08, primary: 0.08, motorway: 0 };
/** Squares and walks: x, z, radius, density, pull. */
type Spot = [x: number, z: number, radius: number, density: number, pull: number];
const PLACES: Spot[] = [...downtown<Spot>([
  /* The Bentway */ [-2366, 380, 58, 0.06, PULL.Leisure], [-2264, 402, 44, 0.06, PULL.Leisure], [-2160, 434, 55, 0.065, PULL.Leisure],
  /* Gould Street with the pond, the Quad */ [486, -1108, 104, 0.17, PULL.Campus], [510, -1205, 62, 0.05, PULL.Campus], [411, -1200, 50, 0.07, PULL.Campus],
  [-35, -735, 130, 0.09, PULL.Leisure], [322, -958, 70, 0.3, PULL.Night], [-23, 150, 110, 0.2, PULL.Office], [-612, 330, 210, 0.07, PULL.Leisure], [-560, -860, 110, 0.035, PULL.Leisure], [110, -90, 90, 0.1, PULL.Office], [560, 140, 110, 0.08, PULL.Retail],
]), ...northern<Spot>([/* the museum, Yorkville */ [-36, -4, 42, 0.16, PULL.Leisure], [147, -88, 48, 0.14, PULL.Retail], /* round lawn, Philosopher's Walk, the park behind the parliament */ [-240, 760, 130, 0.07, PULL.Campus], [-157, 262, 110, 0.05, PULL.Campus], [-10, 560, 150, 0.05, PULL.Leisure]], ([x, z, ...q]) => [...north(x, z), ...q]),
  /* Shops at Don Mills, the garden of the Aga Khan Museum, the parkette at Logan */ ...(VALLEY ? ([[1222, -4132, 46, 0.24, PULL.Retail], [1888, -2839, 100, 0.06, PULL.Leisure], [-887, 1724, 24, 0.24, PULL.Leisure]] as Spot[]) : []).map(([x, z, ...q]): Spot => [x + V_DX, z + V_DZ, ...q])];
/** Is this on the campus? */ export const campus = (x: number, z: number): boolean => PLACES.some((q) => q[4] === PULL.Campus && (q[0] - x) ** 2 + (q[1] - z) ** 2 < q[2] * q[2]);
/** Radius people keep to things on the sidewalk. */
const SOLID: Record<string, number> = {
  hydrant: 0.2, bin: 0.36, news_box: 0.34, info_kiosk: 0.5, bench: 0.55, bike_ring: 0.22, bike_parked: 0.42, mailbox: 0.38, picnic_table: 0.95, patio_set: 1.15, flagpole: 0.2, utility_box: 0.5, bollard: 0.14, bike_share: 0.85, bike_ebike: 0.85, bike_dock: 0.35, bike_kiosk: 0.35, bike_map: 0.35, bike_smart: 0.35, parking_meter: 0.14, umbrella_pink: 0.14, umbrella_yellow: 0.14, muskoka_chair: 0.5,
  play_tower: 1.7, play_swings: 1.7, ball_hoop: 0.2, hotdog_cart: 1.05, bollard_dock: 0.24, planter: 0.62, street_sign_pole: 0.12, traffic_post: 0.12, subway_pole: 0.15, stop_pole: 0.12, signal_ped: 0.14, lifebuoy: 0.15, park_lamp: 0.15, sandwich_board: 0.36, cone: 0.2, tower_crane: 1.1,
};

export const CELL = 32, OCELL = 4;
/** The walls of all outlines, and which of them come near each square of `g`. */
function layWalls(solid: readonly (readonly number[])[], g: { on: number; om: number; cx0: number; cz0: number }): { wl: Float32Array; wall: Rows } {
  const most = solid.reduce((n, r) => n + r.length / 2, 0) * 5, W = new Float64Array(most), P = 0.5; let w = 0;
  for (const r of solid) { const n = r.length; let area = 0; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; area += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } const turn = area > 0; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, a = turn ? j : i, b = turn ? i : j, x = r[a]!, z = r[a + 1]!, dx = r[b]! - x, dz = r[b + 1]! - z, L = hypot(dx, dz); if (L > 0.01) { W[w] = x; W[w + 1] = z; W[w + 2] = dx / L; W[w + 3] = dz / L; W[w + 4] = L; w += 5; } } }
  let cells = new Int32Array(w), items = new Int32Array(w), n = 0;
  for (let i = 0; i < w; i += 5) { // into every square it comes near
    const x = W[i]!, z = W[i + 1]!, L = W[i + 4]!, X = x + W[i + 2]! * L, Z = z + W[i + 3]! * L, a0 = Math.max(0, Math.floor((Math.min(x, X) - P - g.cx0) / OCELL)), a1 = Math.min(g.on - 1, Math.floor((Math.max(x, X) + P - g.cx0) / OCELL)), b0 = Math.max(0, Math.floor((Math.min(z, Z) - P - g.cz0) / OCELL)), b1 = Math.min(g.om - 1, Math.floor((Math.max(z, Z) + P - g.cz0) / OCELL));
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
      const cx = g.cx0 + (a + 0.5) * OCELL - x, cz = g.cz0 + (b + 0.5) * OCELL - z, t = clamp(cx * W[i + 2]! + cz * W[i + 3]!, 0, L); if (!(hypot(cx - t * W[i + 2]!, cz - t * W[i + 3]!) < OCELL * 0.708 + P)) continue;
      if (n === cells.length) { const c = new Int32Array(n * 2), d = new Int32Array(n * 2); c.set(cells); d.set(items); cells = c; items = d; } cells[n] = b * g.on + a; items[n++] = i;
    }
  }
  return { wl: Float32Array.from(W.subarray(0, w)), wall: rowsOf(g.on * g.om, cells.subarray(0, n), items) };
}
/** What the lines people walk along keep from walls, metres; and how deep inside one somebody may be to be put out again: further in they are there on purpose. */ const ROOM = 0.36, IN = 0.45; /** Between a hedge and a kerb one person fits through that much, counted from middle to middle of the squares. */ const NARROW = 0.5; /** Two walls that far apart meet there: the numbers are only good to a tenth of a millimetre. */ const TIE = 0.002;

export class Walk {
  readonly nN: number; readonly nE: number;
  readonly X: Float32Array; readonly Z: Float32Array;
  readonly A: Int32Array; readonly B: Int32Array; ux: Float32Array; uz: Float32Array; len: Float32Array; readonly kind: Uint8Array;
  /** Usable range sideways of the line a→b, right positive: free of asphalt, water and rows of posts and trees. */ readonly lo: Float32Array; readonly hi: Float32Array;
  /** On which side of a→b the street lies: 1 right, -1 left, 0 unknown. */ readonly kerb: Int8Array;
  /** For crossings: arc length from a where the asphalt starts and ends. */ readonly k0: Float32Array; readonly k1: Float32Array;
  /** Nobody may use this edge: it runs along the carriageway. */ readonly shut: Uint8Array;
  /** Leads over the asphalt of a lane or driveway that no traffic uses: people just walk on. */ readonly lane: Uint8Array;
  /** Crossing record per edge (index into net.crossings) or -1; street end whose signal governs it. */ readonly cross: Int32Array; readonly crossEnd: Int32Array;
  adjS!: Int32Array; adjE!: Int32Array;
  /** People per metre at the busiest hour, and which hourly curve applies. */ readonly dens: Float32Array; readonly pull: Uint8Array; /** What nightlife adds, following the curve `late`, and what runners add. */ readonly late: Float32Array; readonly run: Float32Array;
  /** Waterfront or park: joggers and dogs. */ readonly green: Uint8Array;
  // coarse cells for streaming
  /** People at peak per cell and hourly curve. */ cellD!: Float32Array;
  /** Streaming cells: columns, rows, corner. */ readonly cn: number; readonly cm: number; readonly cx0: number; readonly cz0: number; cellS!: Int32Array; cellE!: Int32Array;
  // obstacles
  readonly on: number; readonly om: number; /** Which of them stand in each square. */ things!: Rows; obX: Float32Array; obZ: Float32Array; obR: Float32Array;
  /** Water, pools and the inside of buildings. */ readonly noGo: Mask;
  /** Walls as they stand, which the half-metre squares of `noGo` only know roughly: start, direction and length of each (five numbers, the open side on the right hand as one goes along), sorted into the same squares as the obstacles. */ wl: Float32Array; wall: Rows; /** Where keep() moved somebody to. */ KX = 0; KZ = 0;
  /** Sideways stretches of every edge that something solid takes up: pairs from, to in ascending order. */ private blS!: Int32Array; private bl!: Float32Array;
  /** Multiplier per hourly curve for the current time and weather. */ readonly level = new Float32Array(PULLS.length);
  /** Crossing → elements of the road network that pass over it: element and where. */ overS!: Int32Array; overL!: Int32Array; over0!: Float32Array; over1!: Float32Array; overU!: Float32Array;

  /** `solid` = outlines of buildings; without them people keep to the mapped width of the sidewalks. */
  constructor(readonly s: StreetsFile, readonly net: Net, sig: Signals, solid: readonly number[][] = [], fronts?: Fronts, /** What grows or stands in the way, see shared/thicket.ts. */ thicket?: Thicket) {
    const N = s.walkNodes, E = s.walkEdges, n = (this.nN = N.length), m = (this.nE = E.length), road = net.road;
    this.X = Float32Array.from(N, (q) => q.x); this.Z = Float32Array.from(N, (q) => q.z);
    this.A = Int32Array.from(E, (e) => e.a); this.B = Int32Array.from(E, (e) => e.b); this.kind = Uint8Array.from(E, (e) => e.kind);
    this.ux = new Float32Array(m); this.uz = new Float32Array(m); this.len = new Float32Array(m); this.lo = new Float32Array(m); this.hi = new Float32Array(m); this.kerb = new Int8Array(m); this.k0 = new Float32Array(m); this.k1 = new Float32Array(m); this.shut = new Uint8Array(m); this.lane = new Uint8Array(m); this.dens = new Float32Array(m); this.late = new Float32Array(m); this.run = new Float32Array(m); this.pull = new Uint8Array(m); this.green = new Uint8Array(m);
    this.cross = new Int32Array(m).fill(-1); this.crossEnd = new Int32Array(m).fill(-1);
    net.crossings.forEach((q, i) => { this.cross[q.walk] = i; this.k0[q.walk] = q.k0; this.k1[q.walk] = q.k1; if (q.signal) { const e = sig.endOf(q.node, q.edge); if (e >= 0 && sig.endCtrl[e]! >= 0) this.crossEnd[q.walk] = e; } });

    const wet = (this.noGo = new Mask(0.5)); for (const p of s.lake) wet.fill(p); for (const p of s.pool) wet.fill(p);
    const pier = new Mask(0.5); for (const p of s.boardwalk) pier.fill(p); wet.without(pier);
    for (const outer of solid) wet.fill({ outer });
    const thick = thicket?.length ? new Mask(0.5) : null; if (thick) for (const { cells, dx, dz } of thicket!) readThicket(cells, (x, z) => thick.set(Math.floor((x - thick.x0) / 0.5), Math.floor((z - thick.z0) / 0.5)), dx, dz);
    const lawn = new Mask(0.5); if (solid.length) for (const p of s.grass) lawn.fill(p);
    // nearest street of every sidewalk
    const grid = new Map<number, number[]>(), G = 24, gk = (x: number, z: number) => Math.floor(x / G) * 4096 + Math.floor(z / G);
    s.edges.forEach((e, i) => { if (e.elev || (e.cls === 'pedestrian' && e.tram)) return; for (let k = 0; k + 3 < e.pts.length; k += 2) { const x0 = e.pts[k]!, z0 = e.pts[k + 1]!, dx = e.pts[k + 2]! - x0, dz = e.pts[k + 3]! - z0, L = hypot(dx, dz), q = Math.max(1, Math.ceil(L / 8)); for (let j = 0; j <= q; j++) { const x = x0 + (dx * j) / q, z = z0 + (dz * j) / q, a = grid.get(gk(x, z)); if (a) a.push(x, z, i, dx / (L || 1), dz / (L || 1)); else grid.set(gk(x, z), [x, z, i, dx / (L || 1), dz / (L || 1)]); } } });
    const street = (x: number, z: number, ux: number, uz: number): number => { let best = 26, hit = -1; const a = Math.floor(x / G), b = Math.floor(z / G); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const q = grid.get((a + i) * 4096 + b + j); if (!q) continue; for (let k = 0; k < q.length; k += 5) { const d = hypot(q[k]! - x, q[k + 1]! - z) * (Math.abs(q[k + 3]! * ux + q[k + 4]! * uz) > 0.8 ? 1 : 1.8); if (d < best) { best = d; hit = q[k + 2]!; } } } return hit; };
    const rule = s.edges.map((e) => STREETS.find(([re]) => re.test(e.name)));

    // asphalt that belongs to a street with traffic
    const driven = (x: number, z: number): boolean => { const a = Math.floor(x / G), b = Math.floor(z / G); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const q = grid.get((a + i) * 4096 + b + j); if (q) for (let k = 0; k < q.length; k += 5) { const px = x - q[k]!, pz = z - q[k + 1]!, ex = q[k + 3]!, ez = q[k + 4]!; if (Math.abs(px * ex + pz * ez) < 5 && Math.abs(px * ez - pz * ex) < s.edges[q[k + 2]!]!.width / 2 + 0.3) return true; } } return false; };

    const strip = new Uint8Array(256), tight = new Set<number>(); // edges between or behind beds and hedges where no straight strip is free: people go round those as they go round things
    const fit = (i: number): void => {
      const a = this.A[i]!, b = this.B[i]!, dx = this.X[b]! - this.X[a]!, dz = this.Z[b]! - this.Z[a]!, L = hypot(dx, dz) || 1e-3, ux = dx / L, uz = dz / L, half = E[i]!.width / 2, k = this.kind[i]!;
      this.ux[i] = ux; this.uz[i] = uz; this.len[i] = L; const mx = (this.X[a]! + this.X[b]!) / 2, mz = (this.Z[a]! + this.Z[b]!) / 2; this.kerb[i] = this.lane[i] = this.shut[i] = 0;
      if (k === CROSSING) { this.lo[i] = -Math.max(0.3, half - 0.05); this.hi[i] = -this.lo[i]!; }
      else {
        // widest clear strip along the whole edge that contains, or lies closest to, its centre line
        // where the ground is open beyond the mapped width, people use that too
        const more = solid.length ? (k === SIDEWALK ? 9 : 5) : 3, H = Math.ceil(Math.max(0.5, half) / 0.25), M = H + more, steps = Math.max(2, Math.min(12, Math.ceil(L / 2.5))), px = this.X[a]!, pz = this.Z[a]!; let best = 1e9, from = 1, to = 0;
        let tar = 0, busy = 0; for (let q = 0; q <= L; q += 0.25) if (road.at(px + ux * q, pz + uz * q)) { tar++; if (driven(px + ux * q, pz + uz * q)) busy++; } const lane = tar && !busy ? 1 : 0; this.lane[i] = lane;
        for (let o = -M; o <= M; o++) { let ok = 1; const out = o < -H || o > H; for (let t = 0; t <= steps && ok; t++) { const x = px + dx * (t / steps) - uz * o * 0.25, z = pz + dz * (t / steps) + ux * o * 0.25; if ((road.at(x, z) && (!lane || driven(x, z))) || wet.at(x, z) || (out && lawn.at(x, z))) ok = 0; } strip[o + M] = ok; }
        const widest = (): void => { best = 1e9; from = 1; to = 0; for (let o = 0; o <= 2 * M; o++) { if (!strip[o]) continue; let q = o; while (q < 2 * M && strip[q + 1]) q++; const u = (o - M) * 0.25, v = (q - M) * 0.25, d = u > 0 ? u : v < 0 ? -v : 0; if (d < best) { best = d; from = u; to = v; } o = q; } };
        widest(); if (thick && from <= to) { // clear of beds and shrubs too, if that leaves room for two to pass
          const u = from, v = to, n = Math.max(2, Math.ceil(L / 0.4)); for (let o = -M; o <= M; o++) for (let t = 0; t <= n && strip[o + M]; t++) if (thick.at(px + dx * (t / n) - uz * o * 0.25, pz + dz * (t / n) + ux * o * 0.25)) strip[o + M] = 0; widest(); if (to - from < Math.min(k === SIDEWALK ? 1.3 : 1, v - u) && (best > 0.6 || to - from < NARROW)) { from = u; to = v; tight.add(i); } else if (best > 0.6) { from = u; to = v; tight.add(i); } else tight.delete(i); }
        if (from > to) { from = to = 0; let on = 0; for (let t = 0; t <= steps; t++) if (road.at(px + dx * (t / steps), pz + dz * (t / steps))) on++; let inside = 0; for (let q = 0.125; q < L; q += 0.25) if (wet.at(px + ux * q, pz + uz * q)) inside += 0.25; if ((on / (steps + 1)) * L > 4 || inside > 1) this.shut[i] = 1; } // (along a carriageway, through a wall)
        // keep a hand's breadth from kerbs and walls, and stay inside the mapped width unless the buildings are known
        const end = solid.length ? M * 0.25 - 0.01 : half + 0.6, kerbR = to < end, kerbL = from > -end, mid = (from + to) / 2, reach = solid.length ? half + (k === SIDEWALK ? 1.9 : 0.9) : half - 0.2;
        this.lo[i] = Math.min(mid, Math.max(from + (kerbL ? 0.4 : 0), -reach)); this.hi[i] = Math.max(mid, Math.min(to - (kerbR ? 0.4 : 0), reach));
        for (let o = 1; o <= 14 && !this.kerb[i]; o++) { const q = o * 0.5 + 0.2; if (road.at(mx - uz * q, mz + ux * q)) this.kerb[i] = 1; else if (road.at(mx + uz * q, mz - ux * q)) this.kerb[i] = -1; }
      }
    };
    const plan = worldGrid(CELL, 160, 352); this.cn = plan.w; this.cm = plan.h; this.cx0 = plan.x0; this.cz0 = plan.z0; this.on = Math.ceil((this.cn * CELL) / OCELL); this.om = Math.ceil((this.cm * CELL) / OCELL);
    { const { wl, wall } = layWalls(solid, this); this.wl = wl; this.wall = wall; }
    for (let i = 0; i < m; i++) fit(i);
    // nodes drawn too close to a wall or a kerb leave no room to walk: move them to where there is some
    const touch = csr(((r) => { E.forEach((e, i) => { r[e.a]!.push(i); if (e.b !== e.a) r[e.b]!.push(i); }); return r; })(Array.from({ length: n }, (): number[] => []))), moved = new Set<number>();
    const clear = (x: number, z: number): number => { let d = 1.6; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const q = 0.5 * hypot(i, j); if (q < d && (road.at(x + i * 0.5, z + j * 0.5) || wet.at(x + i * 0.5, z + j * 0.5) || thick?.at(x + i * 0.5, z + j * 0.5))) d = q; } return d; };
    for (let i = 0; i < m; i++) if (this.kind[i] !== CROSSING && !this.shut[i] && !this.lane[i] && this.hi[i]! - this.lo[i]! < 0.3) for (const q of [this.A[i]!, this.B[i]!]) {
      if (moved.has(q)) continue; let fixed = false; for (let k = touch.start[q]!; k < touch.start[q + 1]!; k++) { const e = touch.list[k]!; if (this.kind[e] === CROSSING || this.lane[e]) fixed = true; } if (fixed) continue; moved.add(q);
      const x = this.X[q]!, z = this.Z[q]!; let best = clear(x, z), bx = x, bz = z; for (let r = 0.4; r <= 1.7; r += 0.4) for (let k = 0; k < 12; k++) { const g = (k * Math.PI) / 6, X = x + r * Math.cos(g), Z = z + r * Math.sin(g), c = clear(X, Z) - 0.3 * r; if (c > best + 0.05) { best = c; bx = X; bz = Z; } } this.X[q] = bx; this.Z[q] = bz;
    }
    for (const q of moved) for (let k = touch.start[q]!; k < touch.start[q + 1]!; k++) fit(touch.list[k]!);
    if (solid.length) for (let i = 0; i < m; i++) if (this.kind[i] !== CROSSING && !this.shut[i]) this.trim(i);

    for (let i = 0; i < m; i++) {
      const a = this.A[i]!, b = this.B[i]!, k = this.kind[i]!, ux = this.ux[i]!, uz = this.uz[i]!, mx = (this.X[a]! + this.X[b]!) / 2, mz = (this.Z[a]! + this.Z[b]!) / 2, low = southing(mx, mz);
      // how busy, and when
      let d = 0.012, p: number = PULL.Leisure; const place = PLACES.find((q) => (q[0] - mx) ** 2 + (q[1] - mz) ** 2 < q[2] * q[2]);
      if (k === PATH) { if (place) { d = place[3]; p = place[4]; } else if (low > 620) d = 0.045; }
      else { const e = street(mx, mz, ux, uz); if (e >= 0) { const r = rule[e]; if (r) { d = r[1] * (DOWNTOWN && r[3] ? r[3](mx, mz) : 1); p = r[2] === PULL.Office && stage(s.edges[e]!.name ?? '', mx) ? PULL.Stage : r[2]; } else { d = BY_CLASS[s.edges[e]!.cls]!; p = s.edges[e]!.cls === 'residential' || s.edges[e]!.cls === 'service' ? PULL.Home : PULL.Office; } } if (place && place[3] > d) { d = place[3]; p = place[4]; } }
      if (k === CROSSING || this.shut[i]) d = 0;
      this.dens[i] = d; this.pull[i] = p; this.green[i] = (k === PATH && low > 560) || (k !== CROSSING && low > 690) ? 1 : 0;
      // runners like the lake and the parks, and on the way there they keep to the quieter streets
      this.run[i] = d <= 0 ? 0 : this.green[i] ? 0.0065 : k === PATH ? (p === PULL.Leisure ? 0.003 : 0) : d < 0.015 ? 0 : d < 0.15 ? 0.0016 : 0.001;
    }

    // the pull of the night: strongest at the door, gone after half a block
    if (fronts) {
      const R = 48, gr = new Map<number, number[]>(), key = (i: number, j: number) => i * 4096 + j; for (let i = 0; i < fronts.n; i++) if (LURE[fronts.scene[i]!]) { const q = key(Math.floor(fronts.x[i]! / R), Math.floor(fronts.z[i]! / R)), l = gr.get(q); if (l) l.push(i); else gr.set(q, [i]); }
      for (let e = 0; e < m; e++) {
        if (!this.dens[e]) continue; const mx = (this.X[this.A[e]!]! + this.X[this.B[e]!]!) / 2, mz = (this.Z[this.A[e]!]! + this.Z[this.B[e]!]!) / 2, a = Math.floor(mx / R), b = Math.floor(mz / R); let v = 0;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const f of gr.get(key(a + i, b + j)) ?? []) { const d = hypot(fronts.x[f]! - mx, fronts.z[f]! - mz); if (d < R) v += LURE[fronts.scene[f]!]! * Math.exp(-(d * d) / 700); }
        this.late[e] = Math.min(0.4, v) * Math.min(1, 0.35 + this.dens[e]! * 8);
      }
    }

    this.joints(); this.crowds();

    // things standing on the pavement
    const ox: number[] = [], oz: number[] = [], or: number[] = [], put = (x: number, z: number, r: number) => { ox.push(x); oz.push(z); or.push(r); };
    for (const t of s.trees) put(t[0], t[1], 0.22 + Math.min(0.3, t[2] * 0.012)); for (const t of s.lamps) put(t[0], t[1], 0.14); for (const t of s.signals) put(t[0], t[1], 0.16);
    for (const f of s.furniture) { const r = SOLID[f[0]]; if (r) { put(f[1], f[2], r); if (STATION.test(f[0])) { const d = r > 0.5 ? 1.5 : 1; put(f[1] - Math.sin(f[3]) * d, f[2] - Math.cos(f[3]) * d, 0.75); } /* nor in the strip between docks and kerb: whoever is there would have to climb over the row at its end */ } else if (f[0] === 'transit_shelter') { const cx = Math.cos(f[3]), cz = -Math.sin(f[3]); for (const o of [-1.6, -0.8, 0, 0.8, 1.6]) put(f[1] + cx * o + Math.sin(f[3]) * 0.55, f[2] + cz * o + Math.cos(f[3]) * 0.55, 0.42); } else if (f[0] === 'subway_entrance') for (const o of [-1.4, 0, 1.4]) put(f[1] - Math.sin(f[3]) * o, f[2] - Math.cos(f[3]) * o, 1.15); }
    for (const [x, z] of TUBS) put(x, z, TUB.r); for (const [x, z, r] of CLUTTER) put(x, z, r); for (const [x, z, r] of GATE_IRON) put(x, z, r); // pots, benches and chairs that belong to the model of a square, gates
    for (const q of (s as unknown as { columns?: [number, number, number][] }).columns ?? []) put(q[0], q[1], 0.75); for (const [x, z, r, foot] of s.pillars ?? []) if (foot < 1) put(x, z, r);
    if (thick) { const had = new Set<number>(); for (const e of tight) { if (this.shut[e]) continue; const X = this.X[this.A[e]!]!, Z = this.Z[this.A[e]!]!, ux = this.ux[e]!, uz = this.uz[e]!; for (let s = 0; s <= this.len[e]!; s += 0.4) for (let l = this.lo[e]! - 0.5; l <= this.hi[e]! + 0.5; l += 0.4) {
      const x = X + ux * s - uz * l, z = Z + uz * s + ux * l; if (!thick.at(x, z) || road.at(x, z)) continue; const i = Math.floor((x - thick.x0) / 0.5), j = Math.floor((z - thick.z0) / 0.5), key = i * 65536 + j; if (had.has(key)) continue; had.add(key); put(thick.x0 + (i + 0.5) * 0.5, thick.z0 + (j + 0.5) * 0.5, 0.28); } } }
    if (thick) wet.with(thick, road); wet.tight(); // from here on nobody steps into them
    this.obX = Float32Array.from(ox); this.obZ = Float32Array.from(oz); this.obR = Float32Array.from(or); this.sort(); this.strips();

    this.crossed(net);
  }
  /** Which edges meet at each node. */
  private joints(): void {
    const n = this.nN, m = this.nE, S = new Int32Array(n + 1), own = (i: number): boolean => this.A[i] !== this.B[i] && !this.shut[i]; for (let i = 0; i < m; i++) if (own(i)) { S[this.A[i]! + 1] = S[this.A[i]! + 1]! + 1; S[this.B[i]! + 1] = S[this.B[i]! + 1]! + 1; } for (let i = 0; i < n; i++) S[i + 1] = S[i + 1]! + S[i]!;
    const E = new Int32Array(S[n]!), at = S.slice(0, n); for (let i = 0; i < m; i++) if (own(i)) for (const q of [this.A[i]!, this.B[i]!]) { E[at[q]!] = i; at[q] = at[q]! + 1; } this.adjS = S; this.adjE = E;
  }
  /** What there is in each cell for streaming. */
  private crowds(): void {
    const m = this.nE, cells = this.cn * this.cm, in_ = new Int32Array(m).fill(-1), S = new Int32Array(cells + 1), D = new Float32Array(cells * PULLS.length); for (let i = 0; i < m; i++) if (this.dens[i]! > 0) { const c = (in_[i] = this.cellOf((this.X[this.A[i]!]! + this.X[this.B[i]!]!) / 2, (this.Z[this.A[i]!]! + this.Z[this.B[i]!]!) / 2)); S[c + 1] = S[c + 1]! + 1; } for (let c = 0; c < cells; c++) S[c + 1] = S[c + 1]! + S[c]!;
    const E = new Int32Array(S[cells]!), at = S.slice(0, cells); for (let i = 0; i < m; i++) { const c = in_[i]!; if (c < 0) continue; E[at[c]!] = i; at[c] = at[c]! + 1; const o = c * PULLS.length; for (const [p, d] of [[this.pull[i]!, this.dens[i]!], [PULL.Late, this.late[i]!], [PULL.Run, this.run[i]!]] as const) D[o + p] = D[o + p]! + d * this.len[i]!; } this.cellS = S; this.cellE = E; this.cellD = D;
  }
  /** Which vehicle paths cross which crossing. */
  private crossed(net: Net): void {
    const n = net.crossings.length, S = new Int32Array(n + 1), many = net.xhS[net.n]!; for (let k = 0; k < many; k++) S[net.xhC[k]! + 1] = S[net.xhC[k]! + 1]! + 1; for (let i = 0; i < n; i++) S[i + 1] = S[i + 1]! + S[i]!;
    const at = S.slice(0, n), L = new Int32Array(many), s0 = new Float32Array(many), s1 = new Float32Array(many), u = new Float32Array(many); for (let el = 0; el < net.n; el++) for (let k = net.xhS[el]!; k < net.xhS[el + 1]!; k++) { const c = net.xhC[k]!, o = at[c]!; at[c] = o + 1; L[o] = el; s0[o] = net.xh0[k]!; s1[o] = net.xh1[k]!; u[o] = net.xhU[k]!; } this.overS = S; this.overL = L; this.over0 = s0; this.over1 = s1; this.overU = u;
  }
  /** Whatever follows from the rest and from the walls: footpaths that the build has laid out come without it (sim/ways.ts). */
  again(solid: readonly (readonly number[])[], net: Net): void {
    const m = this.nE; this.ux = new Float32Array(m); this.uz = new Float32Array(m); this.len = new Float32Array(m); for (let i = 0; i < m; i++) { const a = this.A[i]!, b = this.B[i]!, dx = this.X[b]! - this.X[a]!, dz = this.Z[b]! - this.Z[a]!, L = hypot(dx, dz) || 1e-3; this.ux[i] = dx / L; this.uz[i] = dz / L; this.len[i] = L; }
    const { wl, wall } = layWalls(solid, this); this.wl = wl; this.wall = wall; this.sort(); this.joints(); this.crowds(); this.crossed(net);
  }

  /** Narrow the usable range of edge e to what the walls really leave: shoulders keep ROOM from them. */
  private trim(e: number): void {
    const a = this.A[e]!, X = this.X[a]!, Z = this.Z[a]!, ux = this.ux[e]!, uz = this.uz[e]!, L = this.len[e]!, W = this.wl, far = Math.max(-this.lo[e]!, this.hi[e]!) + 0.6, taken: [number, number][] = [], had = new Set<number>();
    for (let s = 0; ; s += OCELL * 0.7) { const at = Math.min(s, L); for (let l = -far; ; l += OCELL * 0.7) { const o = Math.min(l, far), c = this.obCell(X + ux * at - uz * o, Z + uz * at + ux * o); for (let k = startOf(this.wall, c), z = startOf(this.wall, c + 1); k < z; k++) had.add(this.wall.list[k]!); if (l >= far) break; } if (s >= L) break; }
    for (const w of had) { // the part of the wall beside the edge
      const px = W[w]! - X, pz = W[w + 1]! - Z, s0 = px * ux + pz * uz, l0 = -px * uz + pz * ux, ds = (W[w + 2]! * ux + W[w + 3]! * uz) * W[w + 4]!, dl = (-W[w + 2]! * uz + W[w + 3]! * ux) * W[w + 4]!; let t0 = 0, t1 = 1; if (Math.abs(ds) < 1e-6) { if (s0 < -0.2 || s0 > L + 0.2) continue; } else { const p = (-0.2 - s0) / ds, q = (L + 0.2 - s0) / ds; t0 = Math.max(0, Math.min(p, q)); t1 = Math.min(1, Math.max(p, q)); if (t0 > t1) continue; }
      const a = l0 + dl * t0, b = l0 + dl * t1; taken.push([Math.min(a, b) - ROOM, Math.max(a, b) + ROOM]);
    }
    if (!taken.length) return; taken.sort((p, q) => p[0] - q[0]); const lo = this.lo[e]!, hi = this.hi[e]!, mid = (lo + hi) / 2; let from = -1e9, best = 1e9, u = 0, v = 0;
    for (const [p, q] of [...taken, [1e9, 1e9] as [number, number]]) { if (p > from) { const a = Math.max(lo, from), b = Math.min(hi, p), d = a <= b ? Math.max(0, a - mid, mid - b) : 1e6 + Math.min(Math.abs(from - mid), Math.abs(p - mid)); if (d < best) { best = d; if (a <= b) { u = a; v = b; } else u = v = clamp(mid, from, p); } } from = Math.max(from, q); }
    if (best < 1e6 || (best < 1e6 + 0.8 && !this.noGo.at(X + ux * L * 0.5 - uz * u, Z + uz * L * 0.5 + ux * u))) { this.lo[e] = u; this.hi[e] = v; } else if (best < 1e9) this.shut[e] = 1; // (the walls leave no room at all)
  }
  /** Is a wall closer than r? */
  close(x: number, z: number, r: number): boolean { const x0 = this.KX, z0 = this.KZ, hit = this.keep(x, z, r); this.KX = x0; this.KZ = z0; return hit; }
  /** Can somebody with shoulders r wide each way stand there: no wall closer, not in the water, not inside a house? (Outside, close to a wall, the squares of `noGo` may say yes: whoever is really inside has no wall near or is behind one.) */
  stands(x: number, z: number, r: number): boolean { return !this.close(x, z, r) && (!this.noGo.at(x, z) || (this.wl.length > 0 && this.close(x, z, 0.42))); }
  /** Somebody with shoulders r wide each way who is at x, z: if they touch a wall, the closest place where they do not is in KX, KZ. */
  keep(x: number, z: number, r: number): boolean {
    const c = this.obCell(x, z), from = startOf(this.wall, c), to = startOf(this.wall, c + 1); if (from === to) return false; const W = this.wl, I = this.wall.list; let hit = false;
    for (let turn = 0; turn < 3; turn++) {
      let best = IN, bx = 0, bz = 0, out = false;
      for (let k = from; k < to; k++) {
        const o = I[k]!, px = x - W[o]!, pz = z - W[o + 1]!, ex = W[o + 2]!, ez = W[o + 3]!, d = pz * ex - px * ez; if (d > best || -d > best) continue;
        const t = px * ex + pz * ez, L = W[o + 4]!, q = t < 0 ? t : t > L ? t - L : 0, l = q ? Math.sqrt(d * d + q * q) : d < 0 ? -d : d; if (l > best + TIE) continue;
        if (l > best - TIE) { if (d > 0) out = true; if (l >= best) continue; } else out = d > 0; best = l; bx = px - ex * (t - q); bz = pz - ez * (t - q); // (at a corner both walls are equally far: outside is whoever is in front of one of them)
      }
      if (best >= IN || (out && best >= r)) break; hit = true; const g = best < 1e-4 ? 0 : (out ? r - best : -r - best) / best; if (!g) break; x += bx * g; z += bz * g;
    }
    this.KX = x; this.KZ = z; return hit;
  }

  cellOf(x: number, z: number): number { return clamp(Math.floor((z - this.cz0) / CELL), 0, this.cm - 1) * this.cn + clamp(Math.floor((x - this.cx0) / CELL), 0, this.cn - 1); }
  obCell(x: number, z: number): number { return clamp(Math.floor((z - this.cz0) / OCELL), 0, this.om - 1) * this.on + clamp(Math.floor((x - this.cx0) / OCELL), 0, this.on - 1); }
  /** People who should be in a cell right now. */
  wanted(cell: number): number { let n = 0; for (let p = 0; p < PULLS.length; p++) n += this.cellD[cell * PULLS.length + p]! * this.level[p]!; return n; }
  /** People per metre on edge e right now, how many of them run, and which share of the others the nightlife brings. */
  now(e: number): number { return this.dens[e]! * this.level[this.pull[e]!]! + this.late[e]! * this.level[PULL.Late]! + this.runners(e); }
  runners(e: number): number { return this.run[e]! * this.level[PULL.Run]!; }
  lateShare(e: number): number { const q = this.late[e]! * this.level[PULL.Late]!; return q > 0 ? q / (q + this.dens[e]! * this.level[this.pull[e]!]!) : 0; }
  /** Puts the things on the pavement into cells. */
  private sort(): void {
    const n = this.obX.length, at = new Int32Array(n); for (let i = 0; i < n; i++) at[i] = this.obCell(this.obX[i]!, this.obZ[i]!); this.things = rowsOf(this.on * this.om, at);
  }
  /** What each edge has to be walked around, seen along the edge: for all of them, or again for those that `some` names. */
  private strips(some?: ReadonlySet<number>): void {
    const m = this.nE, list: number[] = [], from = new Int32Array(m + 1), near: [number, number][] = [], ox = this.obX, oz = this.obZ, or = this.obR, wasS = this.blS, was = this.bl;
    for (let e = 0; e < m; e++) {
      from[e] = list.length / 2; if (this.kind[e] === CROSSING || this.shut[e]) continue; if (some && !some.has(e)) { for (let k = wasS[e]! * 2; k < wasS[e + 1]! * 2; k++) list.push(was[k]!); continue; } near.length = 0;
      const a = this.A[e]!, b = this.B[e]!, X = this.X[a]!, Z = this.Z[a]!, L = this.len[e]!, ex = this.ux[e]!, ez = this.uz[e]!, w = Math.max(-this.lo[e]!, this.hi[e]!) + 1.5, i0 = this.obCell(Math.min(X, this.X[b]!) - w, 0) % this.on, i1 = this.obCell(Math.max(X, this.X[b]!) + w, 0) % this.on, j0 = Math.floor(this.obCell(0, Math.min(Z, this.Z[b]!) - w) / this.on), j1 = Math.floor(this.obCell(0, Math.max(Z, this.Z[b]!) + w) / this.on);
      for (let j = j0; j <= j1; j++) for (let k = startOf(this.things, j * this.on + i0), z = startOf(this.things, j * this.on + i1 + 1); k < z; k++) { const o = this.things.list[k]!, px = ox[o]! - X, pz = oz[o]! - Z, r = or[o]!, s = px * ex + pz * ez, l = -px * ez + pz * ex; if (s > -r && s < L + r && l > this.lo[e]! - r - 0.35 && l < this.hi[e]! + r + 0.35) near.push([l - r - 0.35, l + r + 0.35]); }
      near.sort((p, q) => p[0] - q[0]); let end = -1e9; for (const [p, q] of near) { if (p > end + 0.05) list.push(p, q); else if (q > end) list[list.length - 1] = q; end = Math.max(end, q); }
    }
    from[m] = list.length / 2; this.blS = from; this.bl = Float32Array.from(list);
  }
  /** More things in people's way, put up after the paths were laid out (works.ts): x, z, radius. */
  block(more: readonly (readonly [number, number, number])[], about = more): void {
    const n = this.obX.length, grow = (a: Float32Array, k: number) => { const b = new Float32Array(n + more.length); b.set(a); more.forEach((q, i) => (b[n + i] = q[k]!)); return b; }, some = new Set<number>(); this.obX = grow(this.obX, 0); this.obZ = grow(this.obZ, 1); this.obR = grow(this.obR, 2);
    for (let e = 0; e < this.nE; e++) { const a = this.A[e]!, b = this.B[e]!, x0 = Math.min(this.X[a]!, this.X[b]!) - 7, x1 = Math.max(this.X[a]!, this.X[b]!) + 7, z0 = Math.min(this.Z[a]!, this.Z[b]!) - 7, z1 = Math.max(this.Z[a]!, this.Z[b]!) + 7; if (about.some((q) => q[0] > x0 && q[0] < x1 && q[1] > z0 && q[1] < z1)) some.add(e); }
    this.sort(); this.strips(some);
  }
  private guests: [from: number, many: number] | null = null;
  /** The same for what stands there only for some days: `null` takes it away again. */
  detour(round: readonly (readonly [number, number, number])[] | null): void {
    const g = this.guests; if (g) { const cut = (a: Float32Array): Float32Array => { const b = new Float32Array(a.length - g[1]); b.set(a.subarray(0, g[0])); b.set(a.subarray(g[0] + g[1]), g[0]); return b; }, was = Array.from({ length: g[1] }, (_, i): [number, number, number] => [this.obX[g[0] + i]!, this.obZ[g[0] + i]!, 0]); this.obX = cut(this.obX); this.obZ = cut(this.obZ); this.obR = cut(this.obR); this.guests = null; if (!round) { this.sort(); this.block([], was); } }
    if (round) { this.guests = [this.obX.length, round.length]; this.block(round); }
  }
  /** Is there something solid within r of the point? */
  bump(x: number, z: number, r: number): boolean {
    const i = Math.floor((x - this.cx0) / OCELL), j = Math.floor((z - this.cz0) / OCELL);
    for (let b = Math.max(0, j - 1); b <= Math.min(this.om - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(this.on - 1, i + 1); a++) { const q = b * this.on + a; for (let k = startOf(this.things, q), e = startOf(this.things, q + 1); k < e; k++) { const o = this.things.list[k]!; if (hypot(this.obX[o]! - x, this.obZ[o]! - z) < this.obR[o]! + r) return true; } }
    return false;
  }
  /** Sideways position closest to l that leads past whatever stands along edge e; `u` 0..1 keeps people from all taking the same one. */
  past(e: number, l: number, u: number): number {
    for (let k = this.blS[e]!, z = this.blS[e + 1]!; k < z; k++) {
      const a = this.bl[k * 2]!, b = this.bl[k * 2 + 1]!; if (l <= a) break; if (l >= b) continue;
      const left = a - Math.max(this.lo[e]!, k > this.blS[e]! ? this.bl[k * 2 - 1]! : -1e9), right = Math.min(this.hi[e]!, k + 1 < z ? this.bl[k * 2 + 2]! : 1e9) - b;
      if (left < 0 && right < 0) break; return right < 0 || (left >= 0 && l - a < b - l) ? a - Math.min(left, 0.9) * u : b + Math.min(right, 0.9) * u;
    }
    return l;
  }
  /** Widest strip that is free along the whole of edge e, also of `more`: pieces [from, to] across it. For the tools that place things. */
  gap(e: number, more: readonly (readonly [number, number])[] = []): number {
    const l = [...more]; for (let k = this.blS[e]!; k < this.blS[e + 1]!; k++) l.push([this.bl[k * 2]!, this.bl[k * 2 + 1]!]); l.sort((p, q) => p[0] - q[0]);
    const hi = this.hi[e]!; let to = this.lo[e]!, best = 0; for (const [a, b] of l) { best = Math.max(best, Math.min(a, hi) - to); to = Math.max(to, b); } return Math.max(best, hi - to);
  }
  other(e: number, node: number): number { return this.A[e] === node ? this.B[e]! : this.A[e]!; }
  /** Share of people who are out. It follows the weather slowly, so that nobody who turns round finds another street. */ out = -1; private asked = 0;
  /** What the sky does to people right now: up to 1 while many look for shelter, down to -1 while they come out again. */ rush = 0;
  /** Refresh the hourly levels; `now` = the streets are filled anew and are as the weather has them. */
  tick(c: Ctx, now = false): void {
    const goal = outdoors(c), dt = c.clock - this.asked; this.asked = c.clock; this.out = now || this.out < 0 || dt > 20 ? goal : this.out + (goal - this.out) * (1 - Math.exp(-dt / (goal < this.out ? 45 : 75))); const out = this.out; this.rush = Math.max(-1, Math.min(1, (out - goal) / 0.35));
    for (let i = 0; i < PULLS.length; i++) this.level[i] = crowdOn(PULLS[i]!, c) * (i === PULL.Leisure ? out * out : i === PULL.Run ? out * (1 - c.storm) * (1 - 0.5 * c.snowCover) * (c.temp > 29 ? 0.6 : 1) : out);
  }
  /** Nearest walk node. Build time only. */
  nearest(x: number, z: number, r = 60): number { let b = -1, d = r * r; for (let i = 0; i < this.nN; i++) { const q = (this.X[i]! - x) ** 2 + (this.Z[i]! - z) ** 2; if (q < d) { d = q; b = i; } } return b; }
}

/** Destinations near the player with their distance fields. Recomputed in small slices as the player moves. */
export class Goals {
  static readonly N = 36; static readonly REACH = 520; private static readonly AWAY = 1e9;
  /** All possible destinations. */ private readonly all: { node: number; pull: number; w: number }[] = [];
  readonly node = new Int32Array(Goals.N).fill(-1); readonly weight = new Float32Array(Goals.N); /** Changes when a slot gets a new destination. */ readonly serial = new Uint32Array(Goals.N);
  private readonly buf: Float32Array[] = []; private readonly slot = new Int32Array(Goals.N); private spare = Goals.N;
  private readonly madeX = new Float32Array(Goals.N); private readonly madeZ = new Float32Array(Goals.N); private total = 0; private stamp = 1;
  // running search
  private job = -1; private jobNode = -1; private readonly heapN: Int32Array; private readonly heapD: Float32Array; private hn = 0; private jx = 0; private jz = 0; private cursor = 0;
  private readonly rnd: Rand;

  constructor(readonly w: Walk, readonly ctx: Ctx, seed: number) {
    const s = w.s; this.rnd = new Rand(seed ^ 0x60a1);
    for (let i = 0; i <= Goals.N; i++) this.buf.push(new Float32Array(w.nN).fill(Goals.AWAY)); for (let i = 0; i < Goals.N; i++) this.slot[i] = i;
    this.heapN = new Int32Array(w.nN * 4); this.heapD = new Float32Array(w.nN * 4);
    // node grid for quick lookups
    const g = new Map<number, number[]>(), k = (x: number, z: number) => Math.floor(x / 32) * 4096 + Math.floor(z / 32); for (let i = 0; i < w.nN; i++) { const q = k(w.X[i]!, w.Z[i]!), a = g.get(q); if (a) a.push(i); else g.set(q, [i]); }
    const near = (x: number, z: number) => { let b = -1, d = 900; const a = Math.floor(x / 32), c = Math.floor(z / 32); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const n of g.get((a + i) * 4096 + c + j) ?? []) { const q = (w.X[n]! - x) ** 2 + (w.Z[n]! - z) ** 2; if (q < d) { d = q; b = n; } } return b; };
    const add = (x: number, z: number, pull: number, wt: number) => { const n = near(x, z); if (n >= 0) this.all.push({ node: n, pull, w: wt }); };
    for (const q of s.stops) add(q.x, q.z, q.kind === 'subway' ? PULL.Office : PULL.Home, q.kind === 'subway' ? 1.6 : 0.35);
    for (const [x, z, , d, pull] of PLACES) for (let i = 0; i < 4; i++) add(x + (hash2(i, x | 0) - 0.5) * 60, z + (hash2(i, z | 0) - 0.5) * 60, pull, 4 * d + 0.5);
    // shop doors along the busy streets, homes elsewhere, and the far ends of the big streets
    for (let e = 0; e < w.nE; e++) { const r = hash2(e, seed + 5); if (w.dens[e]! > 0.12 ? r < 0.05 : w.dens[e]! > 0.02 && r < 0.012) this.all.push({ node: w.A[e]!, pull: w.pull[e]!, w: w.dens[e]! > 0.12 ? 0.5 : 0.35 }); if (w.late[e]! > 0.06 && r > 0.7) this.all.push({ node: w.A[e]!, pull: PULL.Late, w: Math.min(1.2, w.late[e]! * 4) }); }
  }

  field(g: number): Float32Array { return this.buf[this.slot[g]!]!; }
  /** Draw a destination; -1 if none is known yet. */
  pick(r: Rand): number { let q = r.next() * this.total; for (let i = 0; i < Goals.N; i++) if ((q -= this.weight[i]!) < 0) return i; return -1; }

  private begin(g: number, node: number): void { this.job = g; this.jobNode = node; this.jx = this.ctx.cx; this.jz = this.ctx.cz; const f = this.buf[this.spare]!; f.fill(Goals.AWAY); this.hn = 0; f[node] = 0; this.push(node, 0); }
  private push(n: number, d: number): void { let i = this.hn++; const H = this.heapN, D = this.heapD; while (i > 0) { const p = (i - 1) >> 1; if (D[p]! <= d) break; H[i] = H[p]!; D[i] = D[p]!; i = p; } H[i] = n; D[i] = d; }
  /** Settle up to `count` nodes of the running search. */
  private run(count: number): void {
    const w = this.w, H = this.heapN, D = this.heapD, f = this.buf[this.spare]!, R = Goals.REACH * Goals.REACH;
    while (count-- > 0 && this.hn > 0) {
      const n = H[0]!, d = D[0]!, last = --this.hn;
      if (last > 0) { const ln = H[last]!, ld = D[last]!; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= last) break; if (c + 1 < last && D[c + 1]! < D[c]!) c++; if (D[c]! >= ld) break; H[i] = H[c]!; D[i] = D[c]!; i = c; } H[i] = ln; D[i] = ld; }
      if (d > f[n]! + 1e-3) continue;
      for (let k = w.adjS[n]!; k < w.adjS[n + 1]!; k++) {
        const e = w.adjE[k]!, o = w.other(e, n), q = d + w.len[e]! + (w.kind[e] === CROSSING ? (w.crossEnd[e]! >= 0 ? 14 : 7) : 0);
        if (q >= f[o]! || this.hn >= H.length) continue; const dx = w.X[o]! - this.jx, dz = w.Z[o]! - this.jz; if (dx * dx + dz * dz > R) continue; f[o] = q; this.push(o, q);
      }
    }
    if (this.hn > 0) return;
    // done: swap the new field in
    const g = this.job, old = this.slot[g]!; this.slot[g] = this.spare; this.spare = old; if (this.node[g] !== this.jobNode) { this.node[g] = this.jobNode; this.serial[g] = this.stamp++; }
    this.madeX[g] = this.jx; this.madeZ[g] = this.jz; this.job = -1; this.weigh();
  }
  private weigh(): void { this.total = 0; for (let i = 0; i < Goals.N; i++) { const n = this.node[i]!; if (n < 0) { this.weight[i] = 0; continue; } this.total += this.weight[i]!; } }
  /** A destination not too far from the player, by current appeal. */
  private choose(g: number): number {
    const c = this.ctx, w = this.w; let total = 0, best = -1, bw = 0;
    for (const a of this.all) { const dx = w.X[a.node]! - c.cx, dz = w.Z[a.node]! - c.cz, d = Math.sqrt(dx * dx + dz * dz); if (d > 430) continue; let used = false; for (let i = 0; i < Goals.N && !used; i++) used = i !== g && this.node[i] === a.node; if (used) continue; const q = a.w * ((a.pull === PULL.Late ? 0 : 0.1) + w.level[a.pull]!) * (d < 60 ? 0.5 : d > 200 ? 1.5 : 1); total += q; if (this.rnd.next() * total < q) { best = a.node; bw = a.w * (0.1 + w.level[a.pull]!) * (d > 200 ? 1.4 : 1); } }
    this.weight[g] = bw; return best;
  }
  /** Everything at once, after a jump. */
  fill(): void { this.job = -1; this.node.fill(-1); this.weight.fill(0); for (let g = 0; g < Goals.N; g++) { const n = this.choose(g); if (n < 0) { this.node[g] = -1; this.weight[g] = 0; continue; } this.begin(g, n); while (this.job >= 0) this.run(1e6); } this.weigh(); }
  update(): void {
    if (this.job >= 0) { this.run(220); return; }
    const g = (this.cursor = (this.cursor + 1) % Goals.N), c = this.ctx, n = this.node[g]!, moved = hypot(this.madeX[g]! - c.cx, this.madeZ[g]! - c.cz);
    const far = n >= 0 && hypot(this.w.X[n]! - c.cx, this.w.Z[n]! - c.cz) > 500;
    if (n < 0 || far || this.rnd.next() < 0.0006) { const q = this.choose(g); if (q >= 0) this.begin(g, q); else if (far) { this.node[g] = -1; this.weight[g] = 0; this.serial[g] = this.stamp++; this.weigh(); } }
    else if (moved > 110) this.begin(g, n);
  }
}
