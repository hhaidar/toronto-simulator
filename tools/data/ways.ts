/**
 * Railway lines and expressways beyond the modelled square, with their heights: public/data/ways.json.
 *   bun tools/data/ways.ts
 * The square ends with both of them on viaducts. Here they go on, over the next streets, and come down to the ground on ramps.
 */
import { join } from 'node:path';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import type { WaysFile } from '../../src/render/water/ways.ts';
import { AROUND, edges } from '../../src/shared/around.ts';
import { beyond } from '../../src/shared/core.ts';
import { WAYS_END, WORLD } from '../../src/shared/geo-ref.ts';
import { GATE_X } from '../../src/shared/rail.ts';
import { DOWNTOWN, EAST as WHOLE, EAST_X, SHEET, SHEETS } from '../../src/shared/sheets.ts';
import { V_BOX } from '../../src/shared/valley.ts';
import { bakedJson } from '../lib/read.ts';
import { readOsm, type Tags } from './harbour-osm.ts';
import { FAR_REACH } from './streets-graph.ts';
import { LAND_FINE } from '../../src/shared/sheets.ts';
import { layLand } from '../lib/land.ts';
import { baked } from '../lib/where.ts';
import { raiseNorth } from './rail-west.ts';

const ROOT = join(import.meta.dir, '../..'), BOX = edges(AROUND.plan);
/** Where the streets of the square end, west and east. */
const { west: WEST, east: EAST } = WAYS_END, RIM = [WORLD.minX - 60, WORLD.maxX + 60] as const;
/** On the map of the whole city: what the city draws itself, with the ends of its viaducts, and what the valley does. Its tracks along the lake begin only at TRACKS: up to there they come from here. */
const CITY = SHEETS.city.pieces.map(([a, b, c, d], i) => [a - 240, b - FAR_REACH, c + 240, (i ? SHEETS.city.pieces[0][1] : d) + FAR_REACH] as const), VALE = [V_BOX.minX, V_BOX.minZ - FAR_REACH, V_BOX.maxX + 240, V_BOX.maxZ + FAR_REACH] as const, TRACKS = 1763;
const inside = (b: readonly number[], x: number, z: number): boolean => x > b[0]! && x < b[2]! && z > b[1]! && z < b[3]!, inCity = (x: number, z: number): boolean => CITY.some((b) => inside(b, x, z)), inEast = (x: number, z: number): boolean => inside(VALE, x, z);
/** Where the strip of the valley is narrow its railways leave it and come back: what lies between runs beside the river, far below the land around it, and is not shown. */ const DEEP = [[2080, -3380, 2180, -3080], [6560, -5760, 6900, -5400]] as const;
/** Heights of the two viaducts, how steeply they may come down, and what counts as a street that needs room below. */
const RAIL_Y = 5.5, ROAD_Y = 9, GROUND = 0, STREET = /^(primary|secondary|tertiary|residential|unclassified)$/;
/** The map lies a little north of the city's own survey, see tools/data/town.ts. */
const SHIFT = { rail: 0.88, road: 0.75 };

const streets = await bakedJson<StreetsFile>('streets.json');
const osm = readOsm(`${ROOT}/data/raw/osm/Toronto.osm.pbf`, [...BOX], (t, k) => k === 'w' && (t.railway === 'rail' || !!t.highway && (STREET.test(t.highway) || /^motorway/.test(t.highway))) && t.tunnel !== 'yes');
/** `at`: how high it is where it goes on from. */ type P = { x: number; z: number; y: number; open: number; at?: number };
interface Line { pts: P[]; tags: Tags; lanes: number }
const corridor = (z: number) => DOWNTOWN && z > 100 && z < 460, key = (x: number, z: number) => `${Math.round(x * 20)},${Math.round(z * 20)}`;

/** Cuts away what the square shows itself; the cut ends are moved onto the ends of the square's own lines. */
function outer(kind: 'rail' | 'road', ends: [number, number, number?][]): Line[] {
  const out: Line[] = [], NORTH = WORLD.minZ - (kind === 'rail' ? FAR_REACH : 300), SOUTH = WORLD.maxZ + FAR_REACH, own = WHOLE ? (x: number, z: number) => inCity(x, z) || (inEast(x, z) && (kind === 'road' || (!(x < TRACKS && corridor(z)) && (beyond(x, z) < 26 || DEEP.some((b) => inside(b, x, z)))))) : SHEET.pieces ? inCity : (x: number, z: number) => x > WEST && x < EAST && z > NORTH && z < SOUTH; // (of the railway everything: the square has all of its tracks, in the corridor along the lake and on the Weston line)
  const cut = new Set<P>(), east = WHOLE ? [VALE] : [], both = WHOLE || SHEET.pieces, edge = both ? [...[...CITY, ...east].flatMap((b) => [b[0], b[2]]), TRACKS] : [WEST, EAST], rows = both ? [...CITY, ...east].flatMap((b) => [b[1], b[3]]) : [NORTH, SOUTH];
  for (const was of osm.ways) {
    if (kind === 'rail' ? was.tags.railway !== 'rail' || (WHOLE && was.tags.service === 'yard' && was.pts[0]! > TRACKS && was.pts[0]! < 2600) : !/^motorway/.test(was.tags.highway ?? '')) continue; const w = WHOLE ? { tags: was.tags, pts: fine(was.pts) } : was;
    const lanes = kind === 'rail' ? 0 : Math.max(1, Math.min(6, Number(w.tags.lanes) || (w.tags.highway === 'motorway' ? 3 : 1))); let run: P[] = [];
    const done = () => { if (run.length > 1) out.push({ pts: WHOLE ? straight(run) : run, tags: w.tags, lanes }); run = []; };
    for (let i = 0; i < w.pts.length; i += 2) {
      const x = w.pts[i]!, z = w.pts[i + 1]! + SHIFT[kind], here = own(x, z);
      if (WHOLE && i) { const px = w.pts[i - 2]!, pz = w.pts[i - 1]! + SHIFT[kind]; if (own(px, pz) !== here) { let a = 0, b = 1; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (own(px + (x - px) * m, pz + (z - pz) * m) === here) b = m; else a = m; } const e = { x: px + (x - px) * b, z: pz + (z - pz) * b, y: 0, open: 0 }; for (const X of edge) if (Math.abs(e.x - X) < 0.01) e.x = X; cut.add(e); run.push(e); if (here) done(); } }
      else if (i) { const px = w.pts[i - 2]!, pz = w.pts[i - 1]! + SHIFT[kind]; if (own(px, pz) !== here) { // where the line meets the edge
        const t = [...edge.map((e) => [e - px, x - px]), ...rows.map((e) => [e - pz, z - pz])].map(([a, d]) => a! / (d! || 1e-9)).filter((q) => q >= 0 && q <= 1 && own(px + (x - px) * q + (here ? 1 : -1) * (x - px) * 1e-6, pz + (z - pz) * q + (here ? 1 : -1) * (z - pz) * 1e-6)); t.sort((a, b) => a - b); if (t.length) { const e = { x: px + (x - px) * t[0]!, z: pz + (z - pz) * t[0]!, y: 0, open: 0 }; for (const X of edge) if (Math.abs(e.x - X) < 1e-3) e.x = X; cut.add(e); run.push(e); } if (here) done(); } }
      if (!here) run.push({ x, z, y: 0, open: 0 });
    }
    done();
  }
  let met = 0, worst = 0;
  for (const l of out) for (const back of [false, true]) {
    const p = back ? l.pts.slice().reverse() : l.pts, a = p[0]!; if (!cut.has(a)) continue;
    let best = WHOLE ? 9 : 2.6, to: [number, number, number?] | null = null; for (const e of ends) { const d = Math.hypot(e[0] - a.x, e[1] - a.z); if (d < best) { best = d; to = e; } } if (!to) { console.warn(`  ${kind}: no line of the square ends near ${a.x.toFixed(0)}, ${a.z.toFixed(1)}`); continue; } a.at = to[2];
    const dx = to[0] - a.x, dz = to[1] - a.z; let far = 0, lx = a.x, lz = a.z; met++; worst = Math.max(worst, best);
    for (const q of p) { far += Math.hypot(q.x - lx, q.z - lz); lx = q.x; lz = q.z; const k = Math.max(0, 1 - far / 90); q.x += dx * k; q.z += dz * k; }
  }
  console.log(`${kind}: ${out.length} lines, ${(out.reduce((n, l) => n + long(l.pts), 0) / 1000).toFixed(1)} km; ${met} go on from the square, moved by up to ${worst.toFixed(2)} m`); return out;
}
/** Points every 8 m at most, for an edge that is no rectangle; and only those again that the line needs. */
const fine = (p: ArrayLike<number>): number[] => { const o = [p[0]!, p[1]!]; for (let i = 2; i < p.length; i += 2) { const ax = p[i - 2]!, az = p[i - 1]!, dx = p[i]! - ax, dz = p[i + 1]! - az, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 8)); for (let k = 1; k <= n; k++) o.push(ax + (dx * k) / n, az + (dz * k) / n); } return o; };
const straight = (p: P[]): P[] => { const o = [p[0]!]; for (let i = 1; i + 1 < p.length; i++) { const a = o.at(-1)!, b = p[i + 1]!, q = p[i]!, L = Math.hypot(b.x - a.x, b.z - a.z) || 1; if (Math.abs((b.x - a.x) * (q.z - a.z) - (b.z - a.z) * (q.x - a.x)) / L > 0.02) o.push(q); } o.push(p.at(-1)!); return o; };
const long = (p: P[]) => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i]!.x - p[i - 1]!.x, p[i]!.z - p[i - 1]!.z); return s; };
/** No piece longer than `most`, so that heights can follow. */
const divide = (l: Line, most: number) => { const o: P[] = []; l.pts.forEach((q, i) => { const p = l.pts[i - 1]; if (p) { const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / most); for (let k = 1; k < n; k++) o.push({ x: p.x + ((q.x - p.x) * k) / n, z: p.z + ((q.z - p.z) * k) / n, y: 0, open: 0 }); } o.push(q); }); l.pts = o; };

/** The lowest heights that reach every `want` and are nowhere steeper than `slope`; lines that share a point share its height. */
function settle(lines: Line[], want: (p: P, l: Line) => number, slope: number): void {
  const node = new Map<string, { y: number; to: [string, number][] }>(), at = (p: P) => { const k = key(p.x, p.z); let n = node.get(k); if (!n) node.set(k, (n = { y: GROUND, to: [] })); return [k, n] as const; };
  for (const l of lines) l.pts.forEach((p, i) => { const [k, n] = at(p); n.y = Math.max(n.y, want(p, l)); if (i) { const q = l.pts[i - 1]!, [j, m] = at(q), d = Math.hypot(p.x - q.x, p.z - q.z); n.to.push([j, d]); m.to.push([k, d]); } });
  const open = [...node.entries()].filter(([, n]) => n.y > GROUND).map(([k]) => k); while (open.length) { const n = node.get(open.pop()!)!; for (const [k, d] of n.to) { const m = node.get(k)!, y = n.y - d * slope; if (y > m.y + 1e-3) { m.y = y; open.push(k); } } }
  for (const l of lines) for (const p of l.pts) p.y = at(p)[1].y;
}

// ---- railway -------------------------------------------------------------------------------------------------------
const rail = outer('rail', [...streets.rail, ...(WHOLE ? (streets.tracks ?? []).filter((t) => t.kind !== 'trail').map((t) => t.pts) : [])].flatMap((p, i) => { const e = WHOLE ? (streets.tracks ?? []).find((t) => t.pts === p)?.elev : undefined; return [[p[0]!, p[1]!, e?.[0] ?? (WHOLE && corridor(p[1]!) ? RAIL_Y : undefined)], [p.at(-2)!, p.at(-1)!, e?.at(-1) ?? (WHOLE && corridor(p.at(-1)!) ? RAIL_Y : undefined)]] as [number, number, number?][]; }));
const under = osm.ways.filter((w) => STREET.test(w.tags.highway ?? '')).map((w) => ({ half: ({ primary: 7.5, secondary: 7.2, tertiary: 6 } as Record<string, number>)[w.tags.highway!] ?? 4.5, pts: w.pts.map((v, i) => (i & 1 ? v + SHIFT.road : v)) }));
/** In the east the streets just outside pass below, as they do in the square; past the last one the line may come down. In the west it leaves its cut at the end of the square and goes on level with the land. */
const HIGH = WHOLE ? 1725 : 1996, high = (p: P) => (corridor(p.z) && p.x > 0 && p.x < HIGH) || (WHOLE && p.x > 2990 && p.x < 3690 && p.z < -200 && p.z > -1340);
/** Over the Don, between the two banks that the valley's own tracks lie on. */ const overDon = (p: P): number => (WHOLE && p.x > 2120 && p.x < 2310 && p.z > 90 && p.z < 260 ? 4.1 - (1.6 * (p.x - 2140)) / 160 : 0);
for (const l of rail) divide(l, l.pts.some((p) => corridor(p.z) && p.x > -2100 && p.x < 2300) ? 10 : 60);
settle(rail, (p) => p.at ?? (high(p) ? RAIL_Y : overDon(p)), 0.025);
let bridges = 0;
for (const l of rail) for (let i = 1; i < l.pts.length; i++) { // openings where a street passes
  const a = l.pts[i - 1]!, b = l.pts[i]!; if (Math.min(a.y, b.y) < 4.2) continue; const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1; let need = false;
  for (const s of under) for (let k = 2; k < s.pts.length && !need; k += 2) { const ax = s.pts[k - 2]!, az = s.pts[k - 1]!, ex = s.pts[k]! - ax, ez = s.pts[k + 1]! - az, det = dx * ez - dz * ex; if (Math.abs(det) < 1e-6) continue; const t = ((ax - a.x) * ez - (az - a.z) * ex) / det, u = ((ax - a.x) * dz - (az - a.z) * dx) / det, reach = (s.half + 2.2) / Math.max(0.35, Math.abs(det) / L / Math.hypot(ex, ez)) / L; if (u >= 0 && u <= 1 && t > -reach && t < 1 + reach) need = true; }
  if (need) { a.open = 1; bridges++; }
}

// ---- expressway ----------------------------------------------------------------------------------------------------
const road = outer('road', streets.edges.filter((e) => e.cls === 'motorway').flatMap((e) => [[e.pts[0]!, e.pts[1]!], [e.pts.at(-2)!, e.pts.at(-1)!]] as [number, number][]));
/** Real viaducts, not the short bridges over a creek or a street. */
const span = new Map<Line, number>(); { const group = new Map<string, string>(), root = (k: string): string => { const g = group.get(k); if (g === undefined || g === k) { group.set(k, k); return k; } const r = root(g); group.set(k, r); return r; }, sum = new Map<string, number>(), over = road.filter((l) => l.tags.bridge && l.tags.bridge !== 'no'); for (const l of over) for (const p of l.pts) group.set(root(key(p.x, p.z)), root(key(l.pts[0]!.x, l.pts[0]!.z))); for (const l of over) { const r = root(key(l.pts[0]!.x, l.pts[0]!.z)); sum.set(r, (sum.get(r) ?? 0) + long(l.pts)); } for (const l of over) span.set(l, sum.get(root(key(l.pts[0]!.x, l.pts[0]!.z)))!); }
for (const l of road) divide(l, 30);
settle(road, (p, l) => ((DOWNTOWN && (p.x === WEST || (p.x === EAST && !WHOLE))) || ((!DOWNTOWN || p.z > 200 || (WHOLE && p.x > EAST_X)) && (span.get(l) ?? 0) > 400) ? ROAD_Y : 0), 0.045);
for (const l of road) for (const p of l.pts) p.open = p.y > 3.4 ? 1 : 0;

// ---- the parts of the square's own viaducts that reach beyond its ground ---------------------------------------------
const half = (ring: number[], x: number, side: 1 | -1) => { const o: number[] = [], n = ring.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = ring[i * 2]!, az = ring[i * 2 + 1]!, bx = ring[j * 2]!, bz = ring[j * 2 + 1]!, A = (ax - x) * side > 0, B = (bx - x) * side > 0; if (A) o.push(ax, az); if (A !== B) o.push(x, az + ((bz - az) * (x - ax)) / (bx - ax)); } return o; };
const decks = streets.decks.filter((d) => d.kind !== 'bridge' && (d.kind !== 'under' || d.poly.outer[0]! < GATE_X + 1)).flatMap((d) => [half(d.poly.outer, RIM[0], -1), ...(WHOLE ? [] : [half(d.poly.outer, RIM[1], 1)])].filter((r) => r.length > 4).map((r) => [Math.round((d.kind === 'cut' ? 1 : d.top) * 20), ...r.map((v) => Math.round(v * 20))])); // (a cut counts as one metre high, so that no tree is planted there)

const pack = (l: Line) => { const o: number[] = []; let px = 0, pz = 0, py = 0; for (const p of l.pts) { const x = Math.round(p.x * 20), z = Math.round(p.z * 20), y = Math.round(p.y * 20); if (o.length && x === px && z === pz) continue; o.push(x - px, z - pz, y - py, p.open); px = x; pz = z; py = y; } return o; };
const file: WaysFile = { version: 1, attribution: '© OpenStreetMap contributors, ODbL 1.0', unit: 0.05, rail: rail.map(pack).filter((l) => l.length > 4), road: road.map((l) => [l.lanes, ...pack(l)]).filter((l) => l.length > 5), decks };
await layLand(); if (LAND_FINE) raiseNorth(file); const text = JSON.stringify(file); await Bun.write(baked('ways.json'), text);
const top = (ls: Line[]) => ls.reduce((n, l) => n + l.pts.reduce((m, p, i) => m + (i && p.y > 0.5 ? Math.hypot(p.x - l.pts[i - 1]!.x, p.z - l.pts[i - 1]!.z) : 0), 0), 0);
console.log(`raised: ${(top(rail) / 1000).toFixed(1)} km of track, ${(top(road) / 1000).toFixed(1)} km of expressway; ${bridges} pieces of track over streets; ${decks.length} ends of viaducts; ${(text.length / 1024).toFixed(0)} KB, gzipped ${(Bun.gzipSync(text).length / 1024).toFixed(0)} KB`);
