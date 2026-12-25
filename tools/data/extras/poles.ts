/**
 * Wooden poles with their cables along the side streets and lanes. In a side street the lamps of one side hang on them; the lamps across
 * the street get a short pole of their own that is fed by a single cable.
 */
import { CURB_H } from '../../../src/shared/geo-ref.ts';
import type { ExtrasFile } from '../../../src/world/extras-types.ts';
import { PointGrid, pointAt, lineLen, project, r2, slice } from '../streets-geom.ts';
import { yawOf, type Site } from './site.ts';
import { downtown } from '../../../src/shared/sheets.ts';

/** Side streets whose electricity still hangs in the air: name and, where only a part of the street has it, a box x0, z0, x1, z1. */
const STREETS: [string, [number, number, number, number]?][] = downtown([
  ['Kensington Avenue'], ['Augusta Avenue'], ['Baldwin Street'], ['Nassau Street'], ['Huron Street'], ['Beverley Street'], ["D'Arcy Street"], ['Grange Avenue'], ['Sullivan Street'], ['Phoebe Street'], ['Cecil Street'],
  ['Henry Street'], ['Cameron Street'], ['Larch Street'], ['Vanauley Street'], ['Saint Andrew Street'], ['St. Andrew Street'], ['Willison Square'], ['Brant Street'], ['Camden Street'], ['Bulwer Street'], ['Soho Street'], ['Stephanie Street'], ['John Street', [-760, -1000, -600, -560]],
  ['Widmer Street'], ['Mercer Street'], ['Oxley Street'], ['Dalhousie Street'], ['Mutual Street'], ['Pembroke Street'], ['George Street', [600, -1400, 1180, -330]], ['Britain Street'], ['Bond Street'], ['McGill Street'], ['McCaul Street', [-760, -1400, -500, -1060]], ['Ross Street'], ['Orde Street'],
  ['Denison Avenue'], ['Wolseley Street'], ['Ryerson Avenue'], ['Carr Street'], ['Portland Street', [-1400, -1160, -1200, -20]], ['Stewart Street'], ['Niagara Street'], ['Maud Street'], ['Lippincott Street'], ['Leonard Avenue'], ['Wales Avenue'], ['Oxford Street'], ['Robert Street'], ['Ross Street'], ['Glasgow Street'], ['Berkeley Street'], ['Ontario Street'], ['Seaton Street'], ['Sackville Street'],
]);
/** Lanes behind the shops, as polylines, and how far apart their poles stand. */
export const LANES: { name: string; line: number[] }[] = downtown([
  { name: 'Rush Lane', line: [-1376, -502.8, -1282, -502, -1221, -501, -1149, -500] },
]);
const REACH = 58;

interface Post { x: number; z: number; yaw: number; at: number; short: boolean }

export function woodenPoles(site: Site, out: ExtrasFile): void {
  const { streets, solid, claim, fits, wallBeyond, R, walls, wallGrid } = site, posts: Post[] = [], own: Post[] = [];
  // which street a lamp belongs to
  const segs = new PointGrid<{ e: number }>(10); streets.edges.forEach((e, i) => { if (e.elev || !e.name) return; const L = lineLen(e.pts); for (let s = 0; s <= L; s += 4) { const p = pointAt(e.pts, s); segs.add(p.x, p.z, { e: i }); } });
  const wanted = new Map(STREETS.map(([n, box]) => [n, box])), group = new Map<string, { lamp: number; x: number; z: number; yaw: number; s: number; side: number; e: number }[]>(), trams = new PointGrid<number>(12); for (const l of streets.tram) for (let s = 0, L = lineLen(l); s < L; s += 5) { const p = pointAt(l, s); trams.add(p.x, p.z, 1); }
  streets.lamps.forEach(([x, z, yaw, kind], lamp) => {
    if (kind !== 0 || trams.any(x, z, 15)) return; let e = -1, d = 14; for (const q of segs.within(x, z, 14)) if (q.d < d) { d = q.d; e = q.v.e; } if (e < 0) return;
    const E = streets.edges[e]!, box = wanted.get(E.name); if (!wanted.has(E.name) || E.width > 12 || (box && (x < box[0] || z < box[1] || x > box[2] || z > box[3]))) return;
    const p = project(E.pts, x, z), g = group.get(E.name) ?? []; g.push({ lamp, x, z, yaw, s: p.s, side: Math.sign(p.side), e }); group.set(E.name, g);
  });

  /** May a cable hang from a to b? Houses are lower than the poles in places, but nobody strings a cable across a roof. */
  const free = (a: Post, b: Post, max = REACH): boolean => { const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz); return L > 6 && L < max && solid.ray(a.x + (dx / L) * 0.3, a.z + (dz / L) * 0.3, dx / L, dz / L, L - 0.6) === Infinity; };
  /** Would a pole here stand before a stop sign or another sign for the traffic? They look along their yaw, their readers come along the road beside them. */
  const hides = (x: number, z: number): boolean => signs.some(([, a, b, yaw]) => { const lx = -Math.sin(yaw), lz = -Math.cos(yaw), dx = x - a, dz = z - b, d = dx * lx + dz * lz; return d > 0.2 && d < 11 && Math.abs(dx * lz - dz * lx + d * 0.11) < 0.45; }), signs = streets.furniture.filter((q) => q[0] === 'traffic_post');
  const wooden: Post[] = []; let longs = 0;
  for (const [, g] of [...group].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    // main axis of the street decides the order and the two sides
    const mx = g.reduce((s, q) => s + q.x, 0) / g.length, mz = g.reduce((s, q) => s + q.z, 0) / g.length; let sxx = 0, sxz = 0, szz = 0; for (const q of g) { sxx += (q.x - mx) ** 2; sxz += (q.x - mx) * (q.z - mz); szz += (q.z - mz) ** 2; } const a = 0.5 * Math.atan2(2 * sxz, sxx - szz), ux = Math.cos(a), uz = Math.sin(a);
    // a lamp looks at the road, so its yaw tells the side
    const sideOf = (q: { yaw: number }) => (-Math.sin(q.yaw) * -uz + -Math.cos(q.yaw) * ux > 0 ? 1 : -1), one = g.filter((q) => sideOf(q) > 0), two = g.filter((q) => sideOf(q) < 0), main = one.length >= two.length ? one : two, other = main === one ? two : one;
    const row: Post[] = main.sort((p, q) => p.x * ux + p.z * uz - q.x * ux - q.z * uz).map((q) => { const p: Post = { x: q.x, z: q.z, yaw: q.yaw, at: out.wooden.push([q.lamp, 0]) - 1, short: false }; wooden.push(p); return p; });
    const across: Post[] = other.map((q) => { const p: Post = { x: q.x, z: q.z, yaw: q.yaw, at: out.wooden.push([q.lamp, 4]) - 1, short: true }; wooden.push(p); return p; });
    // a pole without a lamp where the gap is long
    const full: Post[] = []; row.forEach((p, i) => { const q = row[i - 1]; if (q) { const L = Math.hypot(p.x - q.x, p.z - q.z), n = Math.ceil(L / 44); if (n > 1 && L < 150) for (let k = 1; k < n; k++) { const t = k / n; let done = false; for (const o of [0, 2, -2, 4, -4, 6, -6]) for (const w of [0, 0.3, -0.3, 0.7]) { if (done) break; const x = q.x + ((p.x - q.x) / L) * (L * t + o) + Math.sin(p.yaw) * w, z = q.z + ((p.z - q.z) / L) * (L * t + o) + Math.cos(p.yaw) * w; if (fits(x, z, 0.19, { lane: 0.22 }) && !hides(x, z)) { const e: Post = { x, z, yaw: p.yaw, at: own.length, short: false }; own.push(e); full.push(e); claim(x, z, 0.3); done = true; longs++; } } } } full.push(p); });
    (posts as Post[]).push(...full); chains.push({ full, across });
  }

  // ---- lanes: along the wall that leaves more room
  const laneRows: Post[][] = [];
  for (const { line } of LANES) {
    const L = lineLen(line), row: Post[] = []; let side = 1; for (let s = 9; s < L - 4; ) {
      const p = pointAt(line, s); let got: Post | null = null;
      for (const o of [0, 1.5, -1.5, 3, -3, 5, -5]) { if (got) break; const c = pointAt(line, Math.min(L, Math.max(0, s + o))); for (const sd of [side, -side]) { const nx = -c.dz * sd, nz = c.dx * sd, w = wallBeyond(c.x, c.z, nx, nz, 9); if (!w || w.d < 2.3) continue; const x = c.x + nx * (w.d - 0.36), z = c.z + nz * (w.d - 0.36); if (site.road.inside(x, z) || !site.clear(x, z, 0.25) || !site.land.inside(x, z)) continue; got = { x, z, yaw: yawOf(-nx, -nz), at: own.length, short: false }; side = sd; break; } }
      if (got) { own.push(got); row.push(got); claim(got.x, got.z, 0.3); s += 31 + R() * 5; } else s += 6;
      void p;
    }
    laneRows.push(row); chains.push({ full: row, across: [] });
  }

  // number the poles: lamps first
  const index = new Map<Post, number>(); wooden.forEach((p) => index.set(p, p.at)); own.forEach((p, i) => index.set(p, out.wooden.length + i));
  const cans = new Set<Post>(); for (const { full } of chains) full.forEach((p, i) => { if (i % 3 === 1 || (full.length < 3 && !i)) cans.add(p); });
  for (const p of wooden) if (!p.short) out.wooden[p.at]![1] = cans.has(p) ? 1 : 0;
  for (const p of own) out.poles.push([r2(p.x), r2(p.z), r2(p.yaw), cans.has(p) ? 2 : 3]);
  let spans = 0, feeds = 0, drops = 0;
  for (const { full, across } of chains) {
    for (let i = 1; i < full.length; i++) if (free(full[i - 1]!, full[i]!)) { out.lines.push([index.get(full[i - 1]!)!, index.get(full[i]!)!, 7]); spans++; }
    for (const p of across) { let best: Post | null = null, d = 34; for (const q of full) { const D = Math.hypot(q.x - p.x, q.z - p.z); if (D < d && free(p, q, 34)) { d = D; best = q; } } if (best) { out.lines.push([index.get(p)!, index.get(best)!, 8]); feeds++; } }
    // into the houses
    for (const p of full) {
      const used: number[] = []; let n = 0; const list = [...wallGrid.within(p.x, p.z, 21)].map((q) => q.v).filter((v, i, a) => a.indexOf(v) === i).map((v) => { const w = walls[v]!, u = Math.min(Math.max((p.x - w.x0) * w.dx + (p.z - w.z0) * w.dz, 0.5), w.L - 0.5), k = w.L > 3 ? 0.35 + (w.L - 0.7) * (u < w.L / 2 ? 0 : 1) : u, x = w.x0 + w.dx * k, z = w.z0 + w.dz * k; return { w, x, z, d: Math.hypot(x - p.x, z - p.z) }; }).filter((q) => q.w.L > 1.5 && q.w.b.y1 > 5.2 && q.w.b.y1 < 26 && q.d > 3.2 && q.d < 21).sort((a, b) => a.d - b.d);
      for (const q of list) {
        if (n >= 3 || used.includes(q.w.b.seed)) continue; const dx = q.x - p.x, dz = q.z - p.z; if (dx * q.w.nx + dz * q.w.nz > -0.5 * 0.3 * q.d || solid.ray(p.x, p.z, dx / q.d, dz / q.d, q.d - 0.3) < Infinity) continue;
        out.drops.push([index.get(p)!, r2(q.x), r2(Math.min(q.w.b.y1 - 0.75, 6.4 + R() * 0.5)), r2(q.z), r2(q.w.nx), r2(q.w.nz)]); used.push(q.w.b.seed); n++; drops++;
      }
    }
  }
  chains.length = 0; void slice;
  console.log(`wooden poles: ${out.wooden.length} lamps on wood in ${group.size} streets (${[...group].map(([n, g]) => `${n} ${g.length}`).join(', ')}), ${longs} added in gaps, ${laneRows.reduce((s, r) => s + r.length, 0)} in lanes; ${spans} spans, ${feeds} feeds across, ${drops} drops`);
}
const chains: { full: Post[]; across: Post[] }[] = [];
