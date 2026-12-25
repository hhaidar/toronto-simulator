/**
 * The subway below downtown → public/data/metro.json. Types and frames: src/shared/metro.ts.
 *   bun tools/data/metro.ts            bakes, walks every station from every entrance, and measures the openings against streets.json and buildings.json
 * The two tracks come from OpenStreetMap; heights, halls, stairs and passages are laid out by hand in PLANS, after the depths and the entrances the real stations have.
 * streets.ts reads the file: holes in the pavement, no furniture and no walking lines there. Run this first, then streets.ts.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BuildingsFile, Poly, StreetsFile } from '../../src/shared/city-types.ts';
import { BORE, BOX, DECK, EDGE, RAILING, STREET, TRACK_STEP, flightRun, flightY, metroLocal, metroWorld, trackAt, trackLength, type MetroArea, type MetroFile, type MetroFlight, type MetroId, type MetroKind, type MetroStation, type MetroTrack, type MetroWall } from '../../src/shared/metro.ts';
import { MetroWalk } from '../../src/world/metro-walk.ts';
import { Field, buffer, diff, inter, offset, polySet, project, r2, r3, setArea, tidy, toPolys, union, type Line, type Paths } from './streets-geom.ts';
import { loadOsm } from './streets-osm.ts';

const ROOT = join(import.meta.dir, '../..'), OUT = join(ROOT, 'public/data/metro.json');
/** Ways of the two running tracks, in the direction of travel. */ const WAYS = [[1017277573, 7657604], [35981326, 1017277575]];
/** The tunnels go on this far beyond the map, so that a whole train is out of sight when it turns back. */ const BEYOND = 260;
/** Half a platform; the straight goes a little further than the box of the station. */ const HALF = 70, STRAIGHT = HALF + BOX + 4;
const TREAD = 0.3, RISER = 1 / 6, LANDING = 1.4, SKY = 7;

/** Local places are (s, t), see src/shared/metro.ts. */
interface Plan {
  id: MetroId; name: string; kind: MetroKind;
  /** The ends of the platforms on the map, in the direction of trains to Finch. */ ends: [[number, number], [number, number]];
  platform: number; passage: number | null; /** Highest place of the ceiling over platforms and tracks, over passages. */ ceil: number; hall: number;
  /** [t0, t1] of each platform, [t0, t1] of each bed of tracks. */ decks: [number, number][]; beds: [number, number][];
  /** To Finch, to Vaughan: place of the track, side of the doors, platform. */ stops: [t: number, side: -1 | 1, platform: number][];
  /** Solid between the tubes: [s0, s1, t0, t1] cut out of the platforms. */ piers?: [number, number, number, number][];
  /** Floors of the passage, s0, s1, t0, t1. */ halls: [number, number, number, number][];
  /** Stairs to the platforms: middle of the top edge, which way along the tracks, width, platform. */ down: [s: number, t: number, way: -1 | 1, width: number, platform: number][];
  /** Entrances: middle of the opening on the map, direction down, width; then the way below from the foot of the stair, ending in a hall (or on `platform`). */
  in: { name: string; corner: string; at: [number, number]; dir: [number, number]; w?: number; via: [number, number][]; platform?: number; track?: number }[];
}
const SIDE = { kind: 'side' as const, decks: [[-9.9, -3.9], [3.9, 9.9]] as [number, number][], beds: [[-3.9, 3.9]] as [number, number][], stops: [[2.25, 1, 1], [-2.25, 1, 0]] as Plan['stops'] };
/** The oldest part of the line: platforms not four metres wide. Its stairs come down behind the wall, into bays. */ const NARROW = { ...SIDE, decks: [[-7.6, -3.9], [3.9, 7.6]] as [number, number][] }, BAY = 3.6;
const CENTRE = { decks: [[-3.4, 3.4]] as [number, number][], beds: [[3.4, 5.05 + BORE.half], [-5.05 - BORE.half, -3.4]] as [number, number][], stops: [[5.05, -1, 0], [-5.05, -1, 0]] as Plan['stops'] };

const PLANS: Plan[] = [
  { id: 'stpatrick', name: 'St. Patrick', kind: 'tube', ends: [[-313.0, -1070.06], [-311.9, -929.27]], platform: -11, passage: -5, ceil: -5.65, hall: -1.9, ...CENTRE,
    piers: [[-70, -58, -0.6, 0.6], [-54, -44, -0.6, 0.6], [-40, -30, -0.6, 0.6], [18, 30, -0.6, 0.6], [34, 46, -0.6, 0.6], [50, 70, -0.6, 0.6]],
    halls: [[-13, 0, -9, 9], [-9.5, -2.5, -21, 27.4]], down: [[0, 0, 1, 2.4, 0], [-13, 0, -1, 2.4, 0]],
    in: [
      { name: 'Dundas St W', corner: 'northeast', at: [-293.86, -1018.5], dir: [0.0143, 0.9999], via: [[-6, -19]] },
      { name: 'Dundas St W', corner: 'southeast', at: [-293.2, -970.01], dir: [-0.0178, -0.9998], via: [[0, -19.2], [-6, -19.2]] },
      { name: 'Dundas St W', corner: 'northwest', at: [-337.2, -1030.02], dir: [0.0059, 1], via: [[-12, 25.0], [-6, 25.0]] },
      { name: 'Dundas St W', corner: 'southwest', at: [-337.67, -970.01], dir: [-0.0178, -0.9998], via: [[0, 25.4], [-6, 25.4]] },
    ] },
  { id: 'osgoode', name: 'Osgoode', kind: 'centre', ends: [[-307.6, -597.3], [-305.92, -456.5]], platform: -11, passage: -5, ceil: -5.65, hall: -1.9, ...CENTRE,
    halls: [[-18, -5, -9.5, 9.5], [-15, -8, -23.2, 30.1]], down: [[-5, 0, 1, 2.4, 0], [-18, 0, -1, 2.4, 0]],
    in: [
      { name: 'Queen St W', corner: 'northwest', at: [-334.2, -563], dir: [0.0078, 1], via: [[-20, 27.3], [-11.5, 27.3]] },
      { name: 'Queen St W', corner: 'southwest', at: [-335.17, -519.5], dir: [-0.0106, -0.9999], via: [[-2, 28.2], [-11.5, 28.2]] },
      { name: 'Queen St W', corner: 'northeast', at: [-287, -560], dir: [0.0052, 1], via: [[-20, -20.1], [-11.5, -20.1]] },
      { name: 'Queen St W', corner: 'southeast', at: [-285.4, -514.98], dir: [0.0124, -0.9999], via: [[-3, -21.1], [-11.5, -21.1]] },
    ] },
  { id: 'standrew', name: 'St. Andrew', kind: 'centre', ends: [[-282.0, -253.56], [-267.91, -113.43]], platform: -11, passage: -5, ceil: -5.65, hall: -1.9, ...CENTRE,
    halls: [[18, 33, -13.1, 15.4]], down: [[33, 0, 1, 2.4, 0], [18, 0, -1, 2.4, 0]],
    in: [
      { name: 'King St W', corner: 'northwest', at: [-289.6, -191.94], dir: [0.1066, 0.9943], via: [[10, 13.6], [20, 13.6]] },
      { name: 'King St W', corner: 'northeast', at: [-263, -178], dir: [0.1066, 0.9943], via: [[20, -11.3]] },
      { name: 'King St W', corner: 'southwest', at: [-283.43, -134.92], dir: [-0.1122, -0.9937], w: 2.1, via: [[31, 12.3]] },
      { name: 'King St W', corner: 'southeast', at: [-258.93, -135.64], dir: [-0.1122, -0.9937], via: [[31, -11.1]] },
    ] },
  { id: 'union', name: 'Union', kind: 'union', ends: [[-29.5, 160.75], [111.6, 160.75]], platform: -9.5, passage: -5, ceil: -5.65, hall: -1.6,
    decks: [[-3.4, 3.4], [6.7, 12.3]], beds: [[3.4, 6.7], [-5.05 - BORE.half, -3.4]], stops: [[5.05, 1, 1], [-5.05, -1, 0]],
    halls: [[-14.5, 29, -4.6, 12.3]], down: [[23.5, 0, -1, 2.4, 0], [-8, 0, 1, 2.4, 0], [23.5, 11.1, -1, 2.4, 1], [-8, 11.1, 1, 2.4, 1]],
    in: [
      { name: 'Front St W', corner: 'south, by Bay St', at: [77, 161.23], dir: [-1, -0.0074], via: [[27, 0.3]] },
      { name: 'Front St W', corner: 'south, by the station', at: [19.49, 160.76], dir: [0.9999, 0.0112], via: [[-12, 0.4]] },
      { name: 'Front St W', corner: 'north', at: [35.9, 138.3], dir: [0.9913, -0.1316], via: [[5.4, -23.3], [6.2, -3]] },
    ] },
  { id: 'king', name: 'King', platform: -8.5, passage: -4.5, ceil: -5.15, hall: -1.75, ...NARROW, ends: [[311.95, -61.2], [314.0, -202]],
    halls: [[15.5, 36.5, -10.15, 10.15]], down: [[36.5, 8.95, 1, 2.4, 1], [36.5, -8.95, 1, 2.4, 0], [15.5, 8.95, -1, 2.4, 1], [15.5, -8.95, -1, 2.4, 0]],
    in: [
      { name: 'King St W', corner: 'southwest', at: [262, -149.03], dir: [1, 0.0019], via: [[17.4, -8]] },
      { name: 'King St W', corner: 'northwest', at: [285, -166], dir: [1, 0.0019], w: 1.8, via: [[34.4, -8]] },
      { name: 'King St E', corner: 'southeast', at: [350, -149.2], dir: [-1, -0.005], via: [[17.6, 8]] },
    ] },
  { id: 'queen', name: 'Queen', platform: -8.5, passage: -4.5, ceil: -5.15, hall: -1.75, ...NARROW, ends: [[308.13, -524.75], [306.79, -665.45]],
    halls: [[-69.5, -47.5, -10.15, 10.15]], down: [[-47.5, 8.95, 1, 2.4, 1], [-47.5, -8.95, 1, 2.4, 0]],
    in: [
      { name: 'Queen St W', corner: 'northwest', at: [265.99, -545], dir: [1, 0.0033], via: [[-50.2, -8]] },
      { name: 'Queen St W', corner: 'southwest', at: [278, -527.8], dir: [1, 0.0032], w: 2.1, via: [[-67.2, -8]] },
      { name: 'Queen St E', corner: 'northeast', at: [356.56, -543.96], dir: [-1, -0.0036], via: [[-51.2, 8]] },
    ] },
  { id: 'tmu', name: 'TMU', platform: -6, passage: null, ceil: -2.4, hall: -2.4, ...SIDE, ends: [[303.7, -946], [299.0, -1087]], halls: [], down: [],
    in: [
      { name: 'Dundas St W', corner: 'southwest', at: [282.6, -981.38], dir: [1, -0.0094], via: [[-35.2, -9.2]], platform: 0, track: 1 },
      { name: 'Dundas St E', corner: 'northeast', at: [322.3, -998.8], dir: [-1, 0.004], via: [[-17.6, 9.2]], platform: 1, track: 0 },
      { name: 'Dundas St E', corner: 'southeast', at: [322.7, -981.11], dir: [-0.999, -0.0437], via: [[-35, 9.2]], platform: 1, track: 0 },
    ] },
];

// ---------------------------------------------------------------- tracks
const smooth = (v: number): number => { const q = Math.max(0, Math.min(1, v)); return q * q * (3 - 2 * q); };
/** Points every TRACK_STEP metres exactly, the rest behind the last full step falls away. */
function walkLine(p: Line, step: number): Line {
  const out: Line = [p[0]!, p[1]!]; let need = step;
  for (let i = 2; i < p.length; i += 2) { let ax = p[i - 2]!, az = p[i - 1]!; const bx = p[i]!, bz = p[i + 1]!; let l = Math.hypot(bx - ax, bz - az); while (l >= need && l > 0) { ax += ((bx - ax) * need) / l; az += ((bz - az) * need) / l; out.push(ax, az); l = Math.hypot(bx - ax, bz - az); need = step; } need -= l; }
  return out;
}
interface Frame { x: number; z: number; hx: number; hz: number }

async function tracks(): Promise<{ lines: [Line, Line]; frames: Frame[] }> {
  const osm = await loadOsm(), raw = WAYS.map((ids) => { const o: Line = []; for (const id of ids) for (const ref of osm.way.get(id)!.refs) { const p = osm.pos.get(ref); if (p && (o.length < 2 || Math.hypot(p[0] - o[o.length - 2]!, p[1] - o[o.length - 1]!) > 0.05)) o.push(p[0], p[1]); } return o; }) as [Line, Line];
  // straight on beyond the map
  for (const p of raw) { const n = p.length, a = Math.hypot(p[0]! - p[4]!, p[1]! - p[5]!), b = Math.hypot(p[n - 2]! - p[n - 6]!, p[n - 1]! - p[n - 5]!); p.push(p[n - 2]! + ((p[n - 2]! - p[n - 6]!) / b) * BEYOND, p[n - 1]! + ((p[n - 1]! - p[n - 5]!) / b) * BEYOND); p.unshift(p[0]! + ((p[0]! - p[4]!) / a) * BEYOND, p[1]! + ((p[1]! - p[5]!) / a) * BEYOND); }
  // a station lies half-way between the two tracks
  const frames = PLANS.map((q) => { const [a, b] = q.ends.map(([x, z]) => { const u = project(raw[0], x, z), v = project(raw[1], x, z); return [(u.x + v.x) / 2, (u.z + v.z) / 2] as const; }) as [readonly [number, number], readonly [number, number]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: r3((a[0] + b[0]) / 2), z: r3((a[1] + b[1]) / 2), hx: (b[0] - a[0]) / l, hz: (b[1] - a[1]) / l }; });
  const lines = raw.map((line, k) => {
    const p = walkLine(line, TRACK_STEP), n = p.length / 2, pin = new Uint8Array(n); pin[0] = pin[n - 1] = 1;
    frames.forEach((f, i) => {
      const T = PLANS[i]!.stops[k]![0], loc = Array.from({ length: n }, (_, j) => metroLocal(f, p[j * 2]!, p[j * 2 + 1]!)), near = loc.map(([s, t]) => Math.abs(s) < 190 && Math.abs(t) < 40), at = (e: number) => { let b = -1; loc.forEach(([s], j) => { if (near[j] && (b < 0 || Math.abs(s - e) < Math.abs(loc[b]![0] - e))) b = j; }); return loc[b]![1]; }, lo = T - at(-STRAIGHT), hi = T - at(STRAIGHT);
      loc.forEach(([s, t], j) => { if (!near[j]) return; const over = Math.abs(s) - STRAIGHT, to = over <= 0 ? T : t + (s < 0 ? lo : hi) * (1 - smooth(over / 90)); [p[j * 2], p[j * 2 + 1]] = metroWorld(f, s, to); if (over <= 0) pin[j] = 1; });
    });
    return { p, pin };
  }) as [{ p: Line; pin: Uint8Array }, { p: Line; pin: Uint8Array }];
  const relax = (times: number) => { for (const { p, pin } of lines) for (let r = 0; r < times; r++) { const q = p.slice(); for (let i = 1; i < pin.length - 1; i++) if (!pin[i]) { p[i * 2] = (q[i * 2 - 2]! + q[i * 2]! * 2 + q[i * 2 + 2]!) / 4; p[i * 2 + 1] = (q[i * 2 - 1]! + q[i * 2 + 1]! * 2 + q[i * 2 + 3]!) / 4; } } };
  relax(90);
  // two tunnels side by side need room for the wall between them
  for (let r = 0; r < 30; r++) { const [a, b] = lines; for (let i = 0; i < a.pin.length; i++) { const x = a.p[i * 2]!, z = a.p[i * 2 + 1]!; let m = -1, d = 9; for (let j = 0; j < b.pin.length; j++) { const e = Math.hypot(b.p[j * 2]! - x, b.p[j * 2 + 1]! - z); if (e < d) { d = e; m = j; } } if (m < 0 || d >= 4.42) continue; const ux = (b.p[m * 2]! - x) / d, uz = (b.p[m * 2 + 1]! - z) / d, by = (4.45 - d) / 2; if (!a.pin[i]) { a.p[i * 2] = x - ux * by; a.p[i * 2 + 1] = z - uz * by; } if (!b.pin[m]) { b.p[m * 2] = b.p[m * 2]! + ux * by; b.p[m * 2 + 1] = b.p[m * 2 + 1]! + uz * by; } } relax(3); }
  return { lines: lines.map(({ p }) => walkLine(p, TRACK_STEP)) as [Line, Line], frames };
}
/** Level through the stations, a gentle dip between them. */
function profile(line: Line, stops: { at: number; rail: number }[]): number[] {
  const by = stops.slice().sort((a, b) => a.at - b.at), flat = STRAIGHT + 6, out: number[] = [];
  for (let i = 0; i < line.length / 2; i++) { const s = i * TRACK_STEP, k = by.findIndex((q) => q.at > s); let y: number; if (k <= 0) y = (k < 0 ? by[by.length - 1]! : by[0]!).rail; else { const a = by[k - 1]!, b = by[k]!, L = b.at - a.at - 2 * flat, u = (s - a.at - flat) / L; y = a.rail + (b.rail - a.rail) * smooth(u) - (u > 0 && u < 1 ? Math.min(1.1, L * 0.004) * Math.sin(Math.PI * u) ** 2 : 0); } out.push(r3(line[i * 2]!), r3(y), r3(line[i * 2 + 1]!)); }
  return out;
}

// ---------------------------------------------------------------- stations
function flight(kind: MetroFlight['kind'], x: number, z: number, dx: number, dz: number, width: number, y0: number, y1: number, open: number, platform?: number): MetroFlight {
  const l = Math.hypot(dx, dz), n = Math.round((y0 - y1) / RISER), rise = (y0 - y1) / n, first = n > 24 ? Math.ceil(n / 2) : n, steps = first < n ? [first, n - first] : [n], profile: [number, number][] = [[0, y0]]; let d = 0, y = y0;
  steps.forEach((k, i) => { if (i) { d += LANDING; profile.push([r3(d), r3(y)]); } d += k * TREAD; y -= k * rise; profile.push([r3(d), r3(y)]); }); profile[profile.length - 1]![1] = y1;
  return { kind, x: r3(x), z: r3(z), dx: dx / l, dz: dz / l, width, profile, steps, open, ...(platform === undefined ? {} : { platform }) };
}
const ringSet = (r: Line): Paths => polySet([[r]]);
/** Rectangle on a flight between d0 and d1, counter-clockwise from above. */
const strip = (f: MetroFlight, d0: number, d1: number, pad = 0): Line => { const w = f.width / 2 + pad, P = (d: number, c: number) => [f.x + f.dx * d - f.dz * c, f.z + f.dz * d + f.dx * c]; return [...P(d0, w), ...P(d1, w), ...P(d1, -w), ...P(d0, -w)]; };

function station(q: Plan, f: Frame, lines: [Line, Line]): MetroStation {
  const L = (s: number, t: number) => metroWorld(f, s, t), box = (s0: number, s1: number, t0: number, t1: number): Line => [...L(s0, t0), ...L(s1, t0), ...L(s1, t1), ...L(s0, t1)], flights: MetroFlight[] = [], rail = r3(q.platform - DECK), bed = r3(rail - BORE.bed);
  const open = (f: MetroFlight, ceil: number) => { for (let d = 0; d < flightRun(f); d += 0.1) if (flightY(f, d) < ceil - 2.35) return r2(d); return r2(flightRun(f)); };
  for (const [s, t, way, w, platform] of q.down) { const [x, z] = L(s, t), g = flight('platform', x, z, f.hx * way, f.hz * way, w, q.passage!, q.platform, 0, platform); g.open = open(g, q.ceil); flights.push(g); }
  const arms: Paths[] = [], entrances = q.in.map((e) => {
    const l = Math.hypot(...e.dir), dx = e.dir[0] / l, dz = e.dir[1] / l, w = e.w ?? 2.4, g = flight('street', e.at[0] - (dx * SKY) / 2, e.at[1] - (dz * SKY) / 2, dx, dz, w, STREET, q.passage ?? q.platform, SKY, e.platform), run = flightRun(g), foot = [g.x + g.dx * run, g.z + g.dz * run] as const; flights.push(g);
    arms.push(buffer([[...foot, foot[0] + g.dx * 0.6, foot[1] + g.dz * 0.6, ...e.via.flatMap(([s, t]) => L(s, t))]], w / 2 + 0.5, 'butt', 'miter'));
    return { name: e.name, corner: e.corner, flight: flights.length - 1, pit: strip(g, 0, SKY).map(r3), ...(e.track === undefined ? {} : { track: e.track }) };
  });
  const cut = flights.map((g) => ringSet(strip(g, 0, flightRun(g)))), areas: MetroArea[] = [], put = (kind: MetroArea['kind'], y: number, ceil: number, set: Paths) => { for (const poly of toPolys(tidy(set, 0.004), 0.3)) areas.push({ kind, y, ceil, poly }); };
  // the arms of a station without passages end on the platforms
  const decks = q.decks.map(([t0, t1], i) => diff(union(ringSet(box(-HALF, HALF, t0, t1)), ...(q.passage === null ? arms.filter((_, k) => q.in[k]!.platform === i) : []), ...q.down.flatMap(([s, t, way, w, p], k) => { if (p !== i || (t > t0 && t < t1)) return []; const a = s + way * flightRun(flights[k]!), b = a + way * BAY; return [ringSet(box(Math.min(a, b), Math.max(a, b), Math.min(t0, t - w / 2), Math.max(t1, t + w / 2)))]; })), ...cut, ...(q.piers ? [polySet(q.piers.map((b) => [box(...b)]))] : [])));
  for (const d of decks) put('platform', q.platform, q.ceil, d); for (const [t0, t1] of q.beds) put('track', bed, q.ceil, ringSet(box(-HALF - BOX, HALF + BOX, t0, t1)));
  if (q.passage !== null) put('passage', q.passage, q.hall, diff(union(polySet(q.halls.map((b) => [box(...b)])), ...arms), ...cut));
  const stops = q.stops.map(([t, side, platform], track) => { const p = project(lines[track]!, ...L(0, t)); return { track, at: r3(p.s), t, side, platform }; }) as MetroStation['stops'];
  const st: MetroStation = { id: q.id, name: q.name, kind: q.kind, x: f.x, z: f.z, hx: f.hx, hz: f.hz, half: HALF, rail, bed, platform: q.platform, passage: q.passage, stops, platforms: q.decks.map(([t0, t1]) => ({ s0: -HALF, s1: HALF, t0, t1 })), areas, flights, entrances, walls: [] };
  st.walls = walls(st); return st;
}

/** Where walking ends. Every outline is cut where another floor or a stair begins, and each piece asks what lies behind it. */
function walls(st: MetroStation): MetroWall[] {
  const out: MetroWall[] = [], runs = st.flights.map(flightRun), add = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, kind: number) => { if (Math.hypot(x1 - x0, z1 - z0) > 0.03) out.push([r3(x0), r3(z0), r3(x1), r3(z1), r3(y0), r3(y1), kind]); };
  const rings = (p: Poly) => [p.outer, ...(p.holes ?? [])], within = (p: Poly, x: number, z: number) => { let c = false; for (const r of rings(p)) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
  const marks: [number, number][] = [...st.areas.flatMap((a) => rings(a.poly).flatMap((r) => Array.from({ length: r.length / 2 }, (_, i) => [r[i * 2]!, r[i * 2 + 1]!] as [number, number]))), ...st.flights.flatMap((g, i) => { const r = strip(g, 0, runs[i]!); return [0, 2, 4, 6].map((k) => [r[k]!, r[k + 1]!] as [number, number]); })];
  for (const a of st.areas) for (const r of rings(a.poly)) for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length, x0 = r[i]!, z0 = r[i + 1]!, ex = r[j]! - x0, ez = r[j + 1]! - z0, len = Math.hypot(ex, ez), ux = ex / len, uz = ez / len, nx = -uz, nz = ux; if (len < 0.03) continue;
    const cuts = [0, len]; for (const [mx, mz] of marks) { const u = (mx - x0) * ux + (mz - z0) * uz, v = Math.abs((mx - x0) * nx + (mz - z0) * nz); if (v < 0.03 && u > 0.03 && u < len - 0.03) cuts.push(u); } cuts.sort((p, q) => p - q);
    let run: [number, number, number, number, number] | null = null; const flush = () => { if (run) add(x0 + ux * run[0], z0 + uz * run[0], x0 + ux * run[1], z0 + uz * run[1], run[2], run[3], run[4]); run = null; };
    for (let k = 1; k < cuts.length; k++) {
      const u0 = cuts[k - 1]!, u1 = cuts[k]!; if (u1 - u0 < 0.02) continue; const m = (u0 + u1) / 2, x = x0 + ux * m + nx * 0.06, z = z0 + uz * m + nz * 0.06; let y0 = a.y, y1 = a.ceil, kind = 0;
      const g = st.flights.findIndex((f, n) => { const d = (x - f.x) * f.dx + (z - f.z) * f.dz, c = Math.abs((z - f.z) * f.dx - (x - f.x) * f.dz); return d > -0.01 && d < runs[n]! + 0.01 && c < f.width / 2 + 0.01 && (Math.abs(f.profile[0]![1] - a.y) < 0.05 || Math.abs(f.profile[f.profile.length - 1]![1] - a.y) < 0.05); });
      if (g >= 0) { const f = st.flights[g]!, d = (x - f.x) * f.dx + (z - f.z) * f.dz, across = Math.abs(ux * f.dx + uz * f.dz) < 0.3, top = Math.abs(f.profile[0]![1] - a.y) < 0.05; if (across && (top ? d < 0.15 : d > runs[g]! - 0.15)) kind = -1; else if (top) { y1 = a.y + RAILING; kind = 1; } else { y1 = f.kind === 'street' ? a.ceil : f.profile[0]![1]; kind = 5; } }
      else { const b = st.areas.filter((o) => o !== a && Math.abs(o.y - a.y) < 2 && within(o.poly, x, z)).sort((p, q) => q.y - p.y)[0]; if (b) { if (b.y > a.y + 0.45) { y1 = b.y; kind = 2; } else kind = -1; } else if (a.kind === 'track' && Math.abs(Math.abs(metroLocal(st, x, z)[0]) - st.half - BOX) < 0.2) kind = 4; }
      if (kind < 0) { flush(); continue; } if (run && run[3] === y1 && run[4] === kind) run[1] = u1; else { flush(); run = [u0, u1, y0, y1, kind]; }
    }
    flush();
  }
  // the stairs themselves: both sides, and the wall under the top edge
  st.flights.forEach((f, i) => {
    const L = runs[i]!, w = f.width / 2, P = (d: number, c: number) => [f.x + f.dx * d - f.dz * c, f.z + f.dz * d + f.dx * c] as [number, number], y0 = f.profile[f.profile.length - 1]![1], top = f.profile[0]![1], street = f.kind === 'street', upper = st.areas.find((a) => a.kind === 'passage')?.ceil ?? 0, side = (d0: number, d1: number, lo: number, hi: number, kind: number) => { add(...P(d0, -w), ...P(d1, -w), lo, hi, kind); add(...P(d1, w), ...P(d0, w), lo, hi, kind); };
    const well = !street && st.areas.some((a) => a.kind === 'passage' && within(a.poly, ...P(L / 2, w + 0.1))); // a hole in the floor of a hall, or a way out through its wall
    if (street) { side(0, f.open, y0, STREET, 5); side(f.open, L, y0, STREET - 0.4, 5); side(0, f.open, STREET, STREET + RAILING, 1); add(...P(f.open, w), ...P(f.open, -w), STREET, STREET + RAILING, 1); }
    else { side(0, L, y0, well ? top : upper, 5); add(...P(0, -w), ...P(0, w), y0, top - 0.02, 5); }
  });
  return out;
}

// ---------------------------------------------------------------- checks
/** Walks everywhere one can get to from each entrance, in steps of a hand's breadth, with the very code the game uses. */
function explore(file: MetroFile): string[] {
  const w = new MetroWalk(file), bad: string[] = [], R = 0.32, G = 0.2, STEP = 0.42, out: [number, number] = [0, 0];
  file.stations.forEach((st, n) => {
    for (const e of st.entrances) {
      const f = st.flights[e.flight]!, seen = new Set<string>(), key = (x: number, y: number, z: number) => `${Math.round(x / G)},${Math.round(z / G)},${Math.round(y / 0.6)}`, todo: [number, number, number][] = [[f.x + f.dx * 0.4, flightY(f, 0.4), f.z + f.dz * 0.4]], got = new Set<number>(); let lost = 0, deep = 0, bed = 0;
      while (todo.length) {
        const [x, y, z] = todo.pop()!; const k = key(x, y, z); if (seen.has(k)) continue; seen.add(k); deep = Math.min(deep, y); if (Math.abs(y - st.bed) < 0.1) bed++;
        if (Math.abs(y - st.platform) < 0.05) { const [s, t] = metroLocal(st, x, z); st.platforms.forEach((p, i) => { if (Math.abs(s) < 60 && t > p.t0 + 0.5 && t < p.t1 - 0.5) got.add(i); }); }
        for (let a = 0; a < 8; a++) {
          let nx = x + Math.cos((a * Math.PI) / 4) * G, nz = z + Math.sin((a * Math.PI) / 4) * G; for (let r = 0; r < 3 && w.push(nx, nz, R, y, y + STEP, out); r++) { nx = out[0]; nz = out[1]; }
          if (Math.hypot(nx - x, nz - z) < 0.05) continue; const g = w.floor(nx, nz, y + STEP); if (y > -0.3 && st.flights.some((q) => q.kind === 'street' && Math.abs((nx - q.x) * q.dx + (nz - q.z) * q.dz) < 0.3 && Math.abs((nz - q.z) * q.dx - (nx - q.x) * q.dz) < 2)) continue; /* out on the pavement again */ if (g === -Infinity) { lost++; continue; } if (g < y - 0.32) { if (Math.abs(g - st.bed) < 0.1 && Math.abs(y - st.platform) < 0.05) todo.push([nx, g, nz]); else bad.push(`${st.name}: a drop from ${y.toFixed(2)} to ${g.toFixed(2)} at ${nx.toFixed(1)}, ${nz.toFixed(1)}`); continue; } todo.push([nx, g, nz]);
        }
      }
      const want = f.platform === undefined ? st.platforms.map((_, i) => i) : [f.platform], miss = want.filter((i) => !got.has(i));
      if (miss.length) bad.push(`${st.name}, ${e.name} ${e.corner}: no way to platform ${miss.join(', ')} (deepest ${deep.toFixed(2)}, ${seen.size} places)`); if (lost) bad.push(`${st.name}, ${e.name} ${e.corner}: ${lost} steps lead to where there is no floor`);
      console.log(`  ${st.name.padEnd(12)} ${e.name} ${e.corner}: ${(seen.size * G * G).toFixed(0)} m², platforms ${[...got].join(' ')}, bed ${(bed * G * G).toFixed(0)} m²`);
    }
  });
  return [...new Set(bad)].slice(0, 30);
}
/** Is there room for the openings? */
async function room(file: MetroFile): Promise<string[]> {
  const a = join(ROOT, 'public/data/streets.json'), b = join(ROOT, 'public/data/buildings.json'); if (!existsSync(a) || !existsSync(b)) return [];
  const s = JSON.parse(readFileSync(a, 'utf8')) as StreetsFile, h = JSON.parse(readFileSync(b, 'utf8')) as BuildingsFile, { LANDMARKS } = await import('../../src/models/landmarks/index.ts'), bad: string[] = [];
  const cen = (r: number[]): [number, number] => { let x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]!; z += r[i + 1]!; } return [(x * 2) / r.length, (z * 2) / r.length]; }, holds = (r: number[], x: number, z: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; }, gone = LANDMARKS.flatMap((d) => d.clear);
  for (const st of file.stations) {
    const near = (r: number[]) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]!); x1 = Math.max(x1, r[i]!); z0 = Math.min(z0, r[i + 1]!); z1 = Math.max(z1, r[i + 1]!); } return x0 < st.x + 130 && x1 > st.x - 130 && z0 < st.z + 130 && z1 > st.z - 130; }, set = (l: Poly[]) => polySet(l.filter((p) => near(p.outer)).map((p) => [p.outer, ...(p.holes ?? [])]));
    const house = union(polySet(h.buildings.filter((q) => q.y0 < 2.1 && near(q.outer) && !gone.some((r) => holds(r, ...cen(q.outer)))).map((q) => [q.outer])), polySet(LANDMARKS.filter((d) => Math.hypot(d.x - st.x, d.z - st.z) < 400).flatMap((d) => d.build().solid).filter((r) => r.length >= 6 && near(r)).map((r) => [r]))), road = set(s.road), walk = union(set(s.sidewalk), set(s.plaza), polySet(st.entrances.map((e) => [e.pit]))), roadF = new Field(road), houseF = new Field(house);
    for (const e of st.entrances) {
      const f = st.flights[e.flight]!, w = f.width / 2 + 0.2, P = (d: number, c: number) => [f.x + f.dx * d - f.dz * c, f.z + f.dz * d + f.dx * c] as [number, number], frame = ringSet(strip(f, 0, f.open + 0.2, 0.2)), off = setArea(diff(frame, walk)), hit = setArea(inter(frame, house)), front = setArea(inter(ringSet(strip(f, -2, 0, 0)), union(house, road)));
      let kerb = 9, pass = 9; for (const c of [-w, w]) for (let d = -0.5; d <= f.open + 0.7; d += 0.5) { const p = P(d, c), k = roadF.near(...p, 9).d; kerb = Math.min(kerb, k); } const side = roadF.near(...P(3, w), 12).d < roadF.near(...P(3, -w), 12).d ? -1 : 1; for (let d = -0.5; d <= f.open + 0.7; d += 0.5) pass = Math.min(pass, houseF.ray(...P(d, side * w), -f.dz * side, f.dx * side, 9));
      const say = `${st.name}, ${e.name} ${e.corner}: ${kerb.toFixed(2)} m to the kerb, ${pass.toFixed(2)} m to walk past`; console.log('  ' + say); if (off > 0.05 || hit > 0.02 || front > 0.05 || kerb < 0.3 || pass < 1.75) bad.push(`${say}; off the pavement ${off.toFixed(2)} m², in a house ${hit.toFixed(2)}, blocked in front ${front.toFixed(2)}`);
    }
  }
  return bad;
}

if (import.meta.main) {
  const { lines, frames } = await tracks(), stations = PLANS.map((q, i) => station(q, frames[i]!, lines)), names = ['Finch', 'Vaughan'];
  const file: MetroFile = { version: 1, attribution: '© OpenStreetMap contributors (tracks)', tracks: lines.map((l, k) => ({ to: names[k]!, p: profile(l, stations.map((s) => ({ at: s.stops[k]!.at, rail: s.rail }))) })) as [MetroTrack, MetroTrack], stations };
  const text = JSON.stringify(file); writeFileSync(OUT, text); console.log(`metro.json ${(text.length / 1024).toFixed(0)} KB, ${stations.length} stations`);
  for (const t of file.tracks) { let R = Infinity, g = 0, at = 0; const n = t.p.length / 3; for (let i = 4; i < n - 4; i++) { const a = trackAt(t, (i - 4) * TRACK_STEP), b = trackAt(t, (i + 3.5) * TRACK_STEP), q = Math.abs(a.dx * b.dz - a.dz * b.dx); if (q > 1e-6 && 15 / q < R) { R = 15 / q; at = i * TRACK_STEP; } g = Math.max(g, Math.abs(trackAt(t, i * TRACK_STEP).grade)); } console.log(`  to ${t.to}: ${trackLength(t)} m, tightest curve ${R.toFixed(0)} m at ${at}, steepest ${(g * 100).toFixed(2)} %, stops ${stations.map((s) => `${s.name} ${s.stops[file.tracks.indexOf(t)]!.at.toFixed(0)}`).join(', ')}`); }
  { let d = 9, where = ''; const [a, b] = lines; for (let i = 0; i < a.length; i += 2) { const p = project(b, a[i]!, a[i + 1]!); if (p.d < d) { d = p.d; where = `${a[i]!.toFixed(0)}, ${a[i + 1]!.toFixed(0)}`; } } console.log(`  tracks at least ${d.toFixed(2)} m apart (${where})`); }
  for (const s of stations) { const q = [0, 1].map((k) => { const p = trackAt(file.tracks[k]!, s.stops[k]!.at), e = [-84, 0, 84].map((v) => { const u = trackAt(file.tracks[k]!, s.stops[k]!.at + v), [, t] = metroLocal(s, u.x, u.z); return Math.abs(t - s.stops[k]!.t); }); return `${(p.y - s.rail).toFixed(3)} / ${Math.max(...e).toFixed(3)}`; }); console.log(`  ${s.name.padEnd(12)} (${s.x}, ${s.z}) dir ${s.hx.toFixed(4)}, ${s.hz.toFixed(4)}; ${s.areas.length} floors, ${s.flights.length} stairs, ${s.walls.length} walls; track off by ${q.join(', ')}`); }
  console.log('Walking through:'); const bad = explore(file); console.log('Openings:'); bad.push(...(await room(file)));
  if (bad.length) { console.log(`\n${bad.length} THINGS ARE WRONG`); for (const b of bad) console.log('  ' + b); process.exitCode = 1; } else console.log('\nEvery platform can be reached from every entrance; no step leads into the void; all openings have room.');
}
