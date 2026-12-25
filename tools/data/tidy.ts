/**
 * Last look at what stands on the sidewalks, in the baked files; a second run changes nothing.
 *
 *   bun tools/data/tidy.ts [--dry]
 *
 * 1. Litter bins keep their distance: the sources (the City's list, OpenStreetMap, the corners of parks) name many a bin twice or thrice. On one side of a street the next one stands SAME
 *    metres away, across the road ACROSS. Of a cluster as many stay as fit; what stuck to the others goes with them.
 * 2. No bench or bin on the drive of a landmark (`bare` in its definition): the engines of a fire station have to get out. Nor a table of ours where a place to eat has its own.
 * 3. The narrow gates of Osgoode Hall have two ways, left and right of the iron in the middle; the footpath through each gate parts there.
 */
import { LANDMARKS } from '../../src/models/landmarks/index.ts';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { GATE_WAYS } from '../../src/shared/cow-gates.ts';
import { baked } from '../lib/where.ts';

const SAME = 26, ACROSS = 11;
const FILE = baked('streets.json'), text = await Bun.file(FILE).text(), s = JSON.parse(text) as StreetsFile, EXTRAS = baked('extras.json'), papers0 = await Bun.file(EXTRAS).text(), extras = JSON.parse(papers0) as { papers: (number | string)[][] };
type Thing = StreetsFile['furniture'][number];
const gone = new Set<Thing>(), say: string[] = [];

// ---- 1. bins ----
const roads: number[][] = []; for (const e of s.edges) if (!e.elev) for (let i = 0; i + 3 < e.pts.length; i += 2) roads.push([e.pts[i]!, e.pts[i + 1]!, e.pts[i + 2]!, e.pts[i + 3]!]);
const side = (ax: number, az: number, bx: number, bz: number, px: number, pz: number): number => (bx - ax) * (pz - az) - (bz - az) * (px - ax);
/** Is there a road between the two? */
const parted = (a: Thing, b: Thing): boolean => roads.some(([x0, z0, x1, z1]) => {
  if (Math.min(x0!, x1!) > Math.max(a[1], b[1]) || Math.max(x0!, x1!) < Math.min(a[1], b[1]) || Math.min(z0!, z1!) > Math.max(a[2], b[2]) || Math.max(z0!, z1!) < Math.min(a[2], b[2])) return false;
  return side(x0!, z0!, x1!, z1!, a[1], a[2]) * side(x0!, z0!, x1!, z1!, b[1], b[2]) < 0 && side(a[1], a[2], b[1], b[2], x0!, z0!) * side(a[1], a[2], b[1], b[2], x1!, z1!) < 0;
});
const bins = s.furniture.filter((q) => q[0] === 'bin'), near = bins.map((a) => bins.filter((b) => { if (a === b) return false; const d = Math.hypot(a[1] - b[1], a[2] - b[2]); return d < ACROSS || (d < SAME && !parted(a, b)); }));
// whoever has the fewest others close by stays first, and those others go
const index = new Map(bins.map((b, i) => [b, i] as const)), open = new Set(bins.keys());
while (open.size) {
  let pick = -1, few = 1e9; for (const i of open) { let n = 0; for (const b of near[i]!) if (open.has(index.get(b)!)) n++; if (n < few) { few = n; pick = i; } }
  open.delete(pick); for (const b of near[pick]!) { const j = index.get(b)!; if (open.delete(j)) gone.add(b); }
}
say.push(`${gone.size} of ${bins.length} bins too close to another`);

// ---- 2. drives ----
const within = (r: number[], x: number, z: number): boolean => { let on = false; for (let n = r.length / 2, i = 0, j = n - 1; i < n; j = i++) { const zi = r[i * 2 + 1]!, zj = r[j * 2 + 1]!; if (zi > z !== zj > z && x < ((r[j * 2]! - r[i * 2]!) * (z - zi)) / (zj - zi) + r[i * 2]!) on = !on; } return on; };
const drives = LANDMARKS.flatMap((d) => d.bare ?? []); let benches = 0;
for (const q of s.furniture) if (/^(bench|bin|planter|news_box|bike_ring|bike_parked|patio_set|patio_umbrella|sandwich_board)$/.test(q[0]) && !gone.has(q) && drives.some((r) => within(r, q[1], q[2]))) { gone.add(q); benches++; }
if (benches) say.push(`${benches} things off the drives`);

// what stuck to the bins
const cans = [...gone].filter((q) => q[0] === 'bin'), had = extras.papers.length;
if (cans.length) extras.papers = extras.papers.filter((p) => !cans.some((q) => { const dx = (p[2] as number) - q[1], dz = (p[4] as number) - q[2]; if (Math.abs(dx) > 0.9 || Math.abs(dz) > 0.9 || (p[3] as number) > 1.6) return false; const c = Math.cos(q[3]), n = Math.sin(q[3]); return Math.abs(dx * c - dz * n) < 0.7 && Math.abs(dx * n + dz * c) < 0.34; }));
if (had > extras.papers.length) say.push(`${had - extras.papers.length} stickers`);
s.furniture = s.furniture.filter((q) => !gone.has(q));

// ---- 3. two ways through each gate ----
for (const g of GATE_WAYS) {
  const at = (x: number, z: number, r: number): number => { let k = -1, m = r; s.walkNodes.forEach((n, i) => { const d = Math.hypot(n.x - x, n.z - z); if (d < m) { m = d; k = i; } }); return k; };
  const out = at(...g.street, 0.6); if (out < 0) throw new Error(`no path in front of the gate at ${g.street}`);
  const e = s.walkEdges.find((e) => (e.a === out || e.b === out) && s.walkNodes[e.a === out ? e.b : e.a]!.z < g.street[1] - 0.5); if (!e) throw new Error(`no path through the gate at ${g.street}`);
  if (Math.hypot(s.walkNodes[e.a === out ? e.b : e.a]!.x - g.ways[0]![0]![0], s.walkNodes[e.a === out ? e.b : e.a]!.z - g.ways[0]![0]![1]) < 0.1) continue; // parted already
  const inner = e.a === out ? e.b : e.a; s.walkNodes[inner] = { ...s.walkNodes[inner]!, x: g.inner[0], z: g.inner[1] };
  g.ways.forEach((w, k) => { let last = out; w.forEach(([x, z], i) => { s.walkNodes.push({ x, z }); const n = s.walkNodes.length - 1; if (!k && !i) { e.a = out; e.b = n; e.width = 0.6; } else s.walkEdges.push({ ...e, a: last, b: n, width: 0.6 }); last = n; }); s.walkEdges.push({ ...e, a: last, b: inner, width: 0.6 }); });
  say.push(`gate at ${g.street[0]}: two ways`);
}

const dry = process.argv.includes('--dry'), now = JSON.stringify(s), stuck = JSON.stringify(extras); console.log(say.join('; '));
if (now === text) console.log('streets.json stays as it is'); else if (!dry) { await Bun.write(FILE, now); console.log(`streets.json: ${text.length} -> ${now.length}`); }
if (stuck !== papers0 && had > extras.papers.length && !dry) { await Bun.write(EXTRAS, stuck); console.log(`extras.json: ${papers0.length} -> ${stuck.length}`); }
