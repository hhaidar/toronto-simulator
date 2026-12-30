/**
 * Raises one part of the joined map as the page does without this (src/workers/site.ts) and writes it down ready for use: see src/world/ready.ts. Runs in a process of its own for each part, started by tools/lib/ready.ts:
 *   bun tools/ready.ts city|valley <folder>
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { asPage } from './lib/as-page.ts';

/** For tools/ready-ways.ts and ready-signs.ts, in the metres of this part: what nobody walks through. It is not published. */
export interface Outlines { houses: number[][]; marks: number[][]; tops: number[][]; ground: number[][]; below: number[][]; /** where nothing of the map hangs, because landmarks bring their own */ rings: number[][]; /** the beds around street trees, seven numbers each as in `TreeBed` */ trees: number[][] }

const [part, folder] = process.argv.slice(2); if (!part || !folder) throw new Error('which part, and where to?');
await asPage(`#sheet=${part}&of=toronto`);
const { build } = await import('../src/workers/site.ts'), { WORLD } = await import('../src/shared/geo-ref.ts'), { HF_W } = await import('../src/world/city.ts'), { Crate, bands, layers } = await import('../src/shared/dense.ts');
const { cutTiles } = await import('./lib/ground-tiles.ts'), { packLaid, packLines, packPrims, TILE } = await import('../src/world/ready-ground.ts'), { packNear } = await import('../src/world/ready-rings.ts'), { isFine, outline, packShape, bare } = await import('../src/world/ready-shapes.ts'), { packFacts } = await import('../src/world/ready-facts.ts'), { RISE } = await import('../src/world/ready.ts');
const { LOOKOUT } = await import('../src/models/landmarks/cn-tower.ts'), { sameParts } = await import('../src/world/pack.ts'), { SHUT } = await import('../src/models/landmarks/stackt-box.ts'), { landAt } = await import('../src/shared/land.ts');
type Site = import('../src/workers/site.ts').PackedSite; type Top = import('../src/workers/site.ts').PackedTop; type Rays = import('../src/workers/site.ts').PackedRays; type Shape = import('../src/world/pack.ts').PackedGeo; type Facts = import('../src/world/ready.ts').Facts; type Head = import('../src/world/ready.ts').Head;

const got = {} as { rings: number[][]; site: Site; top: Top; rays: Rays }, spy: import('../src/workers/site.ts').Spy = { steps: [], gone: [], under: [] };
await build(false, (m) => { Object.assign(got, m); }, false, [], spy); const { rings, site, top, rays } = got, mats = site.mats; for (const f of site.failed) console.warn('left out:', f);
// whatever moves goes by the numbers of the finest level: nobody can renumber a shape that comes later
for (const q of [...site.marks.flatMap((m) => m.pieces), ...site.express.parts, ...site.tiles, ...site.tops]) for (const p of q.lods.slice(1)) sameParts('a piece', p, q.lods[0]!);
const fine = (m: number): boolean => isFine(mats[m]!), sizes: Record<string, number> = {};
const write = async (name: string, b: Uint8Array): Promise<void> => { const small = gzipSync(b, { level: 9 }), kind = name.replace(/\d+\.bin$/, '*'); sizes[kind] = (sizes[kind] ?? 0) + small.length; await Bun.write(join(folder, name), small); };
mkdirSync(folder, { recursive: true });

// the ground: every square with its paint, the kerbs and walls nearby, and what rays can hit there beside houses and landmarks
const { cols, rows, tiles, far, ranges } = cutTiles(site.ground, WORLD.minX, WORLD.minZ, WORLD.sizeX, WORLD.sizeZ), [ground, , bridges, rest] = spy.steps as [number, number, number, number], f = rays.prims, u = new Uint32Array(f.buffer), n = f.length / 12, at: number[][] = tiles.map(() => []);
for (let i = 0; i < n; i = i + 1 === ground ? bridges : i + 1) { if (i >= ground && i < bridges) { i = bridges - 1; continue; } const o = i * 12, k = (u[o + 3]! & 1) === 1 ? 2 : 3, x = f[o]! + (f[o + 4]! + f[o + 8]!) / k, z = f[o + 2]! + (f[o + 6]! + f[o + 10]!) / k, c = Math.min(cols - 1, Math.max(0, Math.floor((x - WORLD.minX) / TILE))), r = Math.min(rows - 1, Math.max(0, Math.floor((z - WORLD.minZ) / TILE))); at[r * cols + c]!.push(i); }
const list = (l: number[]): Uint8Array => { const p = new Float32Array(l.length * 12); l.forEach((i, k) => p.set(f.subarray(i * 12, i * 12 + 12), k * 12)); return packPrims(p, l.length); }, none = { v: new Float32Array(0), idx: new Uint32Array(0), marks: new ArrayBuffer(0) };
const squares = await Promise.all(tiles.map(async (t, k) => { if (!t && !at[k]!.length) return 0; const x = WORLD.minX + (k % cols) * TILE, z = WORLD.minZ + Math.floor(k / cols) * TILE; await write(`ground/${k}.bin`, new Crate().add(packLaid(t ?? none), packNear(site.edges, x, z), list(at[k]!)).bytes); return 1 + at[k]!.length; }));
{ // from afar: bridges, cuts and quays, and how high the land lies every fifteen metres
  const { COARSE } = await import('../src/world/ready-ground.ts'), step = TILE / COARSE, w = cols * COARSE + 1, h = rows * COARSE + 1, land = Float32Array.from({ length: w * h }, (_, i) => landAt(WORLD.minX + (i % w) * step, WORLD.minZ + Math.floor(i / w) * step));
  await write('far.bin', new Crate().note({ ranges, w, h }).add(packLaid(far), layers(land, w, RISE)).bytes);
}
// near shapes, all of a landmark in one file, in the order in which the facts have them
const shapes = (l: Shape[], distant = false): Uint8Array => { const c = new Crate(); for (const p of l) { const q = new Crate(); packShape(q, p, fine, distant); c.add(q.bytes); } return c.bytes; }, head = (p: Shape): Shape => bare(outline(p));
// bridges from afar: only what has a long side, and no posts, rails or lamps. Of half a kilometre these are less than a pixel; piers, arches, parapets, pylons and their wires are not
const SMALL = /^(road\.(post|rail|barrel)|lamp\.|marks\.insulator|ways\.(railing|iron)|plastic\.)/, small = new Set(mats.flatMap((m, i) => (SMALL.test(m.name) ? [i] : [])));
const afar = (p: Shape): Shape => {
  const v = new Float32Array(p.buf), m = new Uint16Array(p.buf), long = (a: number, b: number): number => Math.hypot(v[a * 7]! - v[b * 7]!, v[a * 7 + 1]! - v[b * 7 + 1]!, v[a * 7 + 2]! - v[b * 7 + 2]!), at = new Map<number, number>();
  const some = (l: Shape['cut']): Uint32Array | null => { const out: number[] = []; if (l) for (let i = 0; i < l.length; i += 3) { const t = [l[i]!, l[i + 1]!, l[i + 2]!] as const; if (small.has(m[t[0] * 14 + 12]!) || Math.max(long(t[0], t[1]), long(t[1], t[2]), long(t[2], t[0])) < 2.5) continue; for (const c of t) { let k = at.get(c); if (k === undefined) at.set(c, (k = at.size)); out.push(k); } } return out.length ? Uint32Array.from(out) : null; };
  const opaque = some(p.opaque), cut = some(p.cut), old = new Uint8Array(p.buf), buf = new Uint8Array(at.size * 28); for (const [a, b] of at) buf.set(old.subarray(a * 28, a * 28 + 28), b * 28); return { ...p, buf: buf.buffer, n: at.size, opaque, cut, tris: ((opaque?.length ?? 0) + (cut?.length ?? 0)) / 3 };
}, distantSpans = site.express.parts.map((q) => afar(q.lods[0]!)); await write('bridges/far.bin', shapes(distantSpans, true)); console.log(`bridges from afar: ${distantSpans.reduce((n, p) => n + p.tris, 0)} of ${site.express.parts.reduce((n, q) => n + q.lods[0]!.tris, 0)} triangles`);
await Promise.all([...site.marks.map((m, i) => write(`marks/${i}.bin`, shapes([m.geo, ...m.pieces.flatMap((q) => q.lods)]))), ...site.express.parts.map((q, i) => write(`bridges/${i}.bin`, shapes(q.lods))), ...site.tiles.map((q, i) => write(`below/${i}.bin`, shapes(q.lods)))]);

const heads = <T extends { lods: Shape[] }>(l: T[]): T[] => l.map((q) => ({ ...q, lods: q.lods.map(head) })), { height: _h, city: _c, ground: own, over: _o, edges: _e, mats: _m, ...plain } = site, beds = (() => { const m = new Uint32Array(own.marks), l: number[] = []; for (let i = 0; i < own.markCount; i++) if (m[i * 12 + 7] === 11) l.push(...m.subarray(i * 12, i * 12 + 12)); return Uint32Array.from(l).buffer; })();
const facts: Facts = { rings, gone: spy.gone, site: { ...plain, marks: site.marks.map((m) => ({ ...m, geo: head(m.geo), pieces: heads(m.pieces) })), express: { ...site.express, parts: site.express.parts.map((q, i) => ({ ...q, lods: [head(q.lods[0]!), head(distantSpans[i]!)] })) }, tiles: heads(site.tiles) }, ground: { vents: own.vents, solids: own.solids }, under: spy.under, track: top.track, paint: top.paint };
const text = (v: unknown): unknown => JSON.parse(JSON.stringify(v, (_k, q: unknown) => (q instanceof Float64Array || q instanceof Float32Array || q instanceof Int32Array || (q && typeof q === 'object' && 'opaque' in q) ? 0 : q)) ?? 'null');
if (process.env.SIZES) for (const [k, v] of [...Object.entries(facts.site), ...Object.entries(facts).filter(([q]) => q !== 'site')]) console.log(k.padEnd(10), 'as text', (gzipSync(JSON.stringify(text(v))).length / 1e3).toFixed(0).padStart(6), 'KB, with shapes', (gzipSync(packFacts(v, fine)).length / 1e3).toFixed(0).padStart(6), 'KB');
const top0: Head = { mats: mats as Head['mats'], screen: mats.findIndex((m) => m.name === 'screen.led'), open: [...LOOKOUT, SHUT], cols, rows, squares }, distant = new Set(site.marks.map((m) => m.far)), parts: [string, Uint8Array][] = [['facts', packFacts(facts, fine, (p) => distant.has(p))], ['lines', packLines(own)], ['beds', packLaid({ ...none, marks: beds })], ['heights', layers(spy.heights!, HF_W, RISE)], ['kinds', bands(own.kinds, HF_W)]];
if (process.env.SIZES) for (const [k, b] of parts) console.log(k.padEnd(10), (gzipSync(b, { level: 9 }).length / 1e3).toFixed(0).padStart(6), 'KB');
{ // houses that nobody walks under, and whatever else reaches the ground, as in src/app/world.ts
  const { bedsOf } = await import('../src/world/tree-beds.ts'), { sameCity } = await import('../src/world/city.ts'), { fetchLines } = await import('../src/shared/lines.ts'), { standLevel } = await import('../src/shared/level.ts'), file = await fetchLines<import('../src/shared/city-types.ts').BuildingsFile>('/data/buildings.json'); standLevel(file.buildings);
  const { buildings } = sameCity(file, site.city.roll, site.marks.flatMap((m) => m.buildings ?? [])), o: Outlines = { houses: buildings.filter((b) => b.y0 < 2.1 && b.y1 > 0.6).map((b) => b.outer), marks: site.marks.flatMap((m) => m.solid), tops: site.tops.flatMap((t) => t.solid), ground: own.solids, below: (site.below as { rings: number[][] }).rings, rings, trees: bedsOf(own).map((t) => [t.x, t.z, t.hx, t.hz, t.seed, t.ux, t.uz]) }; await Bun.write(join(folder, 'outlines.json'), JSON.stringify(o));
}
await write('base.bin', new Crate().note(top0).add(...parts.map(([, b]) => b)).bytes);
console.log(`${part}: ${squares.filter(Boolean).length} squares, ${site.marks.length} landmarks, ${Object.entries(sizes).map(([k, v]) => `${k} ${(v / 1e6).toFixed(2)}`).join(', ')} MB`); process.exit(0);
