/**
 * Do the tracks make sense? Every streetcar and railway track of streets.json: no loose ends, no gaps at switches, no crossing without a common point, nothing laid
 * twice, no bend that a wheel cannot take, no track through a wall, a kerb or a pillar, no piece that hangs together with nothing.
 *   bun tools/data/tracks-check.ts [streets.json] [--all]      exit code 1 and a list of problems; part of streets-validate.ts too
 */
import { resolve } from 'node:path';
import type { BuildingsFile, StreetsFile } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { STOPS, bedAt } from '../../src/shared/rail.ts';
import { DOWNTOWN } from '../../src/shared/sheets.ts';
import { FAR_REACH, REACH } from './streets-graph.ts';
import { Field, PointGrid, buffer, diff, inter, lineLen, polySet, polysToSet, project, resample, setArea, union, type Line } from './streets-geom.ts';
import { baked } from '../lib/where.ts';

type Kind = 'tram' | 'rail';
export interface TrackFault { kind: Kind; what: string; x: number; z: number; note: string }
/** `join`: ends nearer than this to another track belong to it (m). `side`: tracks closer than 1.2 m are one switch only for so long. `bend`: tightest curve (m), seen over `look` m to each side. `flat`: lines that meet at less than this (sine) touch and do not cross. `kink`: sharpest corner between two pieces (cosine). */
const RULES = {
  tram: { join: 0.06, gap: 2.4, side: 22, flat: 0.11, bend: 7, look: 3, kink: Math.cos((20 * Math.PI) / 180), rim: REACH, half: 0.9 },
  rail: { join: 0.06, gap: 3.4, side: 95, flat: 0.05, bend: 95, look: 14, kink: Math.cos((5 * Math.PI) / 180), rim: FAR_REACH, half: 0.9 },
} as const;

/** Where a track really ends. OSM = a node railway=buffer_stop in OpenStreetMap (2025); photo = the City's air photo of 2023. `stop`: a buffer stop stands there. `alone`: the track has no switch to any other yet. */
export interface TrackEnd { kind: Kind; x: number; z: number; why: string; from: string; stop?: true; alone?: true }
export const ENDS: readonly TrackEnd[] = [
  { kind: 'tram', x: 80, z: 729, why: 'mouth of the streetcar tunnel to Union Station, Queens Quay at Bay Street', from: 'OSM tunnel=yes, photo' },
  { kind: 'tram', x: 80, z: 731, why: 'mouth of the streetcar tunnel to Union Station, Queens Quay at Bay Street', from: 'OSM tunnel=yes, photo' },
  ...([[-1547, 223], [-1508, 225], [-1504, 229], [-1627, 207], [-1631, 219], [-1636, 215]] as const).map(([x, z]) => ({ kind: 'rail' as const, x, z, why: 'dead end of the Bathurst North Yard, where GO trains spend the day', from: 'OSM, photo', stop: true as const })),
  { kind: 'rail', x: -2338, z: 77, why: 'spare northern track of the Weston line, laid ahead of its switches', from: 'OSM, survey of the City, photo', stop: true, alone: true },
  { kind: 'rail', x: -2356, z: 75, why: 'spare track of the Weston line beside it', from: 'OSM, survey of the City, photo', stop: true, alone: true },
  { kind: 'rail', x: -2938, z: -131, why: 'the other end of that spare track', from: 'OSM, survey of the City, photo', stop: true },
  { kind: 'rail', x: -3126, z: -199, why: 'the other end of the spare northern track, at the bridge of Queen Street', from: 'survey of the City, photo', stop: true },
];
const at = (x: number, z: number): string => `${x.toFixed(1)}, ${z.toFixed(1)}`;

export function checkTracks(f: StreetsFile, built?: BuildingsFile, solid: Line[] = []): { faults: TrackFault[]; stats: Record<string, number> } {
  const faults: TrackFault[] = [], stats: Record<string, number> = {};
  const low = polysToSet((built?.buildings ?? []).filter((b) => b.y0 < 3.2 && b.tier !== 1)), houses = new Field(union(low, polySet(solid.filter((r) => r.length >= 6).map((r) => [r])))), road = new Field(polysToSet(f.road)), beds = new Field(polysToSet(f.decks.filter((d) => ['rail', 'cut', 'under', 'bridge'].includes(d.kind)).map((d) => d.poly)));
  for (const kind of ['tram', 'rail'] as const) {
    const L = f[kind], R = RULES[kind], add = (what: string, x: number, z: number, note = ''): void => { if (!faults.some((q) => q.kind === kind && q.what === what && Math.hypot(q.x - x, q.z - z) < (what === 'loose end' ? 0.5 : 5))) faults.push({ kind, what, x, z, note }); };
    const x0 = WORLD.minX - R.rim, x1 = WORLD.maxX + R.rim, z0 = WORLD.minZ - R.rim, z1 = WORLD.maxZ + R.rim, rim = (x: number, z: number, d = kind === 'rail' ? 5 : 3): boolean => x < x0 + d || x > x1 - d || z < z0 + d || z > z1 - d;
    const CELL = 24, cell = new Map<number, [number, number][]>(), key = (a: number, b: number): number => (a + 4096) * 8192 + b + 4096;
    L.forEach((l, i) => { for (let k = 2; k < l.length; k += 2) for (let a = Math.floor(Math.min(l[k]!, l[k - 2]!) / CELL); a <= Math.floor(Math.max(l[k]!, l[k - 2]!) / CELL); a++) for (let b = Math.floor(Math.min(l[k + 1]!, l[k - 1]!) / CELL); b <= Math.floor(Math.max(l[k + 1]!, l[k - 1]!) / CELL); b++) { const q = key(a, b), c = cell.get(q); if (c) c.push([i, k]); else cell.set(q, [[i, k]]); } });
    /** Nearest other track (or another part of the same one, `own` metres and more away along it). */
    const S = L.map((l) => { const s = [0]; for (let k = 2; k < l.length; k += 2) s.push(s.at(-1)! + Math.hypot(l[k]! - l[k - 2]!, l[k + 1]! - l[k - 1]!)); return s; });
    const nearest = (x: number, z: number, i: number, s: number, own: number, want?: (dx: number, dz: number) => boolean): { d: number; i: number; s: number; dx: number; dz: number } => {
      let b = { d: Infinity, i: -1, s: 0, dx: 0, dz: 0 }; const seen = new Set<number>();
      for (let a = Math.floor((x - 4) / CELL); a <= Math.floor((x + 4) / CELL); a++) for (let c = Math.floor((z - 4) / CELL); c <= Math.floor((z + 4) / CELL); c++) for (const [j, k] of cell.get(key(a, c)) ?? []) {
        if (seen.has(j * 1e5 + k)) continue; seen.add(j * 1e5 + k); const l = L[j]!, ax = l[k - 2]!, az = l[k - 1]!, ex = l[k]! - ax, ez = l[k + 1]! - az, m = Math.hypot(ex, ez) || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (m * m))), d = Math.hypot(x - ax - ex * t, z - az - ez * t), at2 = S[j]![k / 2 - 1]! + t * m;
        if (d < b.d && (j !== i || Math.abs(at2 - s) > own) && (!want || want(ex / m, ez / m))) b = { d, i: j, s: at2, dx: ex / m, dz: ez / m };
      }
      return b;
    };
    // ---- ends and switches; which piece hangs together with which
    const root = L.map((_, i) => i), top = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]!]!; return i; }, tied = new Set<number>(); let ends = 0, allowed = 0;
    L.forEach((l, i) => {
      if (l.length < 4 || l.length % 2 || !l.every(Number.isFinite)) return add('shape', l[0] ?? 0, l[1] ?? 0, `track ${i} has ${l.length / 2} points`);
      for (const [e, n, s] of [[0, 2, 0], [l.length - 2, -2, S[i]!.at(-1)!]] as const) {
        const x = l[e]!, z = l[e + 1]!; ends++; if (rim(x, z)) { tied.add(i); continue; }
        const p = nearest(x, z, i, s, 6);
        if (p.d <= R.join) {
          root[top(i)] = top(p.i); const dx = l[e + n]! - x, dz = l[e + n + 1]! - z, c = Math.abs(dx * p.dx + dz * p.dz) / (Math.hypot(dx, dz) || 1); // (a line that begins where another one ends goes on in its direction)
          if (c < R.kink) { const straight = nearest(x, z, i, s, 6, (ex, ez) => Math.abs(dx * ex + dz * ez) / (Math.hypot(dx, dz) || 1) >= R.kink); if (straight.d > R.join) add('kink at a switch', x, z, `${((Math.acos(Math.min(1, c)) * 180) / Math.PI).toFixed(0)}°`); }
        } else if (kind === 'rail' && f.low?.some((q) => Math.min(Math.hypot(q[0]! - x, q[1]! - z), Math.hypot(q.at(-2)! - x, q.at(-1)! - z)) < 0.03)) { allowed++; tied.add(i); } // (into the tunnel of the fly-under)
        else if (DOWNTOWN && ENDS.some((q) => q.kind === kind && Math.hypot(q.x - x, q.z - z) < 2.5 && (!q.stop || STOPS.some((o) => Math.hypot(o[0] - x, o[1] - z) < 0.6)))) { allowed++; if (kind === 'tram' || ENDS.some((q) => q.alone && Math.hypot(q.x - x, q.z - z) < 2.5)) tied.add(i); }
        else add(p.d < R.gap ? 'gap at a switch' : 'loose end', x, z, p.d < 90 ? `${p.d.toFixed(2)} m from track ${p.i}` : 'nothing near');
      }
    });
    // ---- crossings
    /** Do two lines have a common point within r? */ const shared = (a: Line, b: Line, x: number, z: number, r: number): boolean => { for (let i = 0; i < a.length; i += 2) if (Math.hypot(a[i]! - x, a[i + 1]! - z) < r) for (let j = 0; j < b.length; j += 2) if (Math.hypot(a[i]! - b[j]!, a[i + 1]! - b[j + 1]!) < 0.03) return true; return false; };
    let crossings = 0; const done = new Set<string>();
    for (const list of cell.values()) for (let u = 0; u < list.length; u++) for (let v = u + 1; v < list.length; v++) {
      const [i, k] = list[u]!, [j, m] = list[v]!; if (i === j && Math.abs(k - m) <= 2) continue; const id = `${i},${k},${j},${m}`; if (done.has(id)) continue; done.add(id);
      const a = L[i]!, b = L[j]!, ax = a[k - 2]!, az = a[k - 1]!, ex = a[k]! - ax, ez = a[k + 1]! - az, bx = b[m - 2]!, bz = b[m - 1]!, gx = b[m]! - bx, gz = b[m + 1]! - bz, det = ex * gz - ez * gx; if (Math.abs(det) < R.flat * Math.hypot(ex, ez) * Math.hypot(gx, gz)) continue; // (a branch lies on its track for the first metres)
      const t = ((bx - ax) * gz - (bz - az) * gx) / det, w = ((bx - ax) * ez - (bz - az) * ex) / det; if (t < 0 || t > 1 || w < 0 || w > 1) continue; const x = ax + ex * t, z = az + ez * t; crossings++; root[top(i)] = top(j);
      if (Math.abs(det) < R.flat * 3 * Math.hypot(ex, ez) * Math.hypot(gx, gz) && shared(a, b, x, z, R.side / 2)) continue; const own = Math.min(t, 1 - t) * Math.hypot(ex, ez), other = Math.min(w, 1 - w) * Math.hypot(gx, gz); if (Math.max(own, other) > 0.12 && !rim(x, z)) add('crossing without a common point', x, z, `tracks ${i} and ${j}, ${Math.max(own, other).toFixed(2)} m from the nearest corner`);
    }
    // ---- laid twice: side by side for longer than a switch is
    L.forEach((l, i) => { const q = resample(l, 1), n = q.length / 2; let from = -1, worst = 9; const flush = (k: number): void => { if (from >= 0) { const m = k - from; if (m > R.side) add('laid twice', q[Math.floor((from + k) / 2) * 2]!, q[Math.floor((from + k) / 2) * 2 + 1]!, `${m} m of track ${i} have another one ${worst.toFixed(2)} m beside them`); } from = -1; worst = 9; };
      for (let k = 0; k < n; k++) { const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1), dx = q[b * 2]! - q[a * 2]!, dz = q[b * 2 + 1]! - q[a * 2 + 1]!, m = Math.hypot(dx, dz) || 1, s = (k / Math.max(1, n - 1)) * S[i]!.at(-1)!, p = nearest(q[k * 2]!, q[k * 2 + 1]!, i, s, 40, (ex, ez) => Math.abs(ex * dx + ez * dz) / m > 0.985); if (p.d < 1.2) { if (from < 0) from = k; worst = Math.min(worst, p.d); } else flush(k); } flush(n); });
    // ---- bends
    L.forEach((l, i) => {
      for (let k = 2; k < l.length - 2; k += 2) { const ax = l[k]! - l[k - 2]!, az = l[k + 1]! - l[k - 1]!, bx = l[k + 2]! - l[k]!, bz = l[k + 3]! - l[k + 1]!, c = (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1); if (c < R.kink) add('kink', l[k]!, l[k + 1]!, `${((Math.acos(Math.max(-1, c)) * 180) / Math.PI).toFixed(0)}° in track ${i}`); }
      const q = resample(l, 1), w = R.look; for (let k = w; k < q.length / 2 - w; k++) { const [ax, az, bx, bz, cx, cz] = [q[(k - w) * 2]!, q[(k - w) * 2 + 1]!, q[k * 2]!, q[k * 2 + 1]!, q[(k + w) * 2]!, q[(k + w) * 2 + 1]!], area = Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax)) / 2, r = area < 1e-6 ? Infinity : (Math.hypot(bx - ax, bz - az) * Math.hypot(cx - bx, cz - bz) * Math.hypot(cx - ax, cz - az)) / (4 * area); if (r < R.bend) add('bend too tight', bx, bz, `radius ${r.toFixed(1)} m`); }
    });
    // ---- what stands in the way, and what lies below
    for (const l of L) { const q = resample(l, 1), n = q.length / 2; for (let k = 0; k < n; k++) {
      const x = q[k * 2]!, z = q[k * 2 + 1]!, a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1), dx = q[b * 2]! - q[a * 2]!, dz = q[b * 2 + 1]! - q[a * 2 + 1]!, m = Math.hypot(dx, dz) || 1, nx = (-dz / m) * R.half, nz = (dx / m) * R.half, side = (g: Field): boolean => g.inside(x + nx, z + nz) && g.inside(x - nx, z - nz);
      if (kind === 'tram') { if (houses.inside(x + nx * 1.4, z + nz * 1.4) || houses.inside(x - nx * 1.4, z - nz * 1.4)) add('through a building', x, z); if (k > 1 && k < n - 2 && !rim(x, z) && !side(road)) add('across a kerb', x, z); }
      else { if (k > 1 && k < n - 2 && !rim(x, z) && !side(beds)) add('without a bed', x, z); }
    } }
    if (kind === 'rail') for (const b of built?.buildings ?? []) { const bed = bedAt(b.outer[0]!, b.outer[1]!); if (b.y0 > bed + 5.1 || b.y1 < bed + 0.2) continue; let xa = Infinity, xb = -Infinity, za = Infinity, zb = -Infinity; for (let k = 0; k < b.outer.length; k += 2) { xa = Math.min(xa, b.outer[k]!); xb = Math.max(xb, b.outer[k]!); za = Math.min(za, b.outer[k + 1]!); zb = Math.max(zb, b.outer[k + 1]!); } const ring = new Set<number>(); for (let a = Math.floor(xa / CELL); a <= Math.floor(xb / CELL); a++) for (let c = Math.floor(za / CELL); c <= Math.floor(zb / CELL); c++) for (const [i] of cell.get(key(a, c)) ?? []) ring.add(i); if (!ring.size) continue; const hit = inter(polySet([[b.outer]]), buffer([...ring].map((i) => L[i]!), 1.55)); if (setArea(hit) > 0.05) add('through a building', hit[0]![0]!.x / 100, hit[0]![0]!.y / 100, `${b.osm} from ${b.y0} to ${b.y1} m`); }
    if (kind === 'rail' && DOWNTOWN) for (const [x, z] of STOPS) if (!L.some((l) => Math.min(Math.hypot(l[0]! - x, l[1]! - z), Math.hypot(l.at(-2)! - x, l.at(-1)! - z)) < 0.6)) add('buffer stop without a track', x, z);
    // ---- islands
    const main = new Set(L.map((_, i) => i).filter((i) => tied.has(i)).map(top)); L.forEach((l, i) => { if (!main.has(top(i))) add('hangs together with nothing', l[0]!, l[1]!, `track ${i}, ${lineLen(l).toFixed(0)} m`); });
    Object.assign(stats, { [`${kind} tracks`]: L.length, [`${kind} km`]: Math.round(L.reduce((s, l) => s + lineLen(l), 0) / 100) / 10, [`${kind} ends`]: ends, [`${kind} real ends`]: allowed, [`${kind} crossings`]: crossings });
  }
  return { faults, stats };
}

/** Columns of the expressway and of footbridges beside a track, once supports.ts has placed them. */
export function pillars(f: StreetsFile): TrackFault[] {
  const out: TrackFault[] = [], g = new PointGrid<Kind>(4); for (const kind of ['tram', 'rail'] as const) for (const l of f[kind]) { const q = resample(l, 1); for (let i = 0; i < q.length; i += 2) g.add(q[i]!, q[i + 1]!, kind); }
  for (const k of ['piers', 'pillars', 'masts', 'bents'] as const) for (const q of ((f as unknown as Record<string, unknown>)[k] as (number | string)[][] | undefined) ?? []) { if (!Array.isArray(q)) continue; const [x, z] = q.filter((v): v is number => typeof v === 'number'); if (x === undefined || z === undefined) continue; for (const h of g.within(x, z, 1.5)) { out.push({ kind: h.v, what: 'through a pillar', x, z, note: `${k}, ${h.d.toFixed(2)} m from the middle of the track` }); break; } }
  return out;
}

if (import.meta.main) {
  const args = process.argv.slice(2), all = args.includes('--all'), path = resolve(args.find((a) => !a.startsWith('--')) ?? baked('streets.json')), f = (await Bun.file(path).json()) as StreetsFile, bp = Bun.file(baked('buildings.json'));
  const { LANDMARKS } = await import('../../src/models/landmarks/index.ts'), { faults, stats } = checkTracks(f, (await bp.exists()) ? ((await bp.json()) as BuildingsFile) : undefined, LANDMARKS.flatMap((d) => d.build().solid)); faults.push(...pillars(f)); console.log(stats);
  for (const [k, l] of Map.groupBy(faults, (q) => `${q.kind}: ${q.what}`)) { console.log(`${k}: ${l.length}`); for (const q of all ? l : l.slice(0, 12)) console.log(`   ${at(q.x, q.z)}  ${q.note}`); if (!all && l.length > 12) console.log(`   … ${l.length - 12} more, see --all`); }
  if (faults.length) process.exit(1); console.log('all tracks are sound');
}
