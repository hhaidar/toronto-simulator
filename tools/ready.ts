/**
 * Raises one part of the joined map as the page does without this (src/workers/site.ts) and writes it down ready for use: see src/world/ready.ts. Runs in a process of its own for each part, started by tools/lib/ready.ts:
 *   bun tools/ready.ts city|valley <folder>
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const [part, folder] = process.argv.slice(2), ROOT = join(import.meta.dir, '..'), PAGE = 'http://files/'; if (!part || !folder) throw new Error('which part, and where to?');
// what the worker has in a browser
const g = globalThis as unknown as Record<string, unknown>; g.location = { hash: `#sheet=${part}&of=toronto`, search: '', href: PAGE }; g.postMessage ??= () => {};
g.fetch = async (u: string | URL | Request): Promise<Response> => { const url = new URL(typeof u === 'string' ? u : u instanceof URL ? u.href : u.url), f = Bun.file(join(ROOT, 'public', decodeURIComponent(url.pathname))); return (await f.exists()) ? new Response(await f.arrayBuffer()) : new Response('there is no such file', { status: 404 }); };
await import('./lib/flat-canvas.ts');
const { pageIs } = await import('../src/shared/at.ts'), { build } = await import('../src/workers/site.ts'), { WORLD } = await import('../src/shared/geo-ref.ts'), { HF_W } = await import('../src/world/city.ts'), { Crate, bands, layers } = await import('../src/shared/dense.ts');
const { cutTiles } = await import('./lib/ground-tiles.ts'), { packLaid, packLines, packPrims, TILE } = await import('../src/world/ready-ground.ts'), { packNear } = await import('../src/world/ready-rings.ts'), { isFine, outline, packShape, bare } = await import('../src/world/ready-shapes.ts'), { packFacts } = await import('../src/world/ready-facts.ts'), { RISE } = await import('../src/world/ready.ts');
const { LOOKOUT } = await import('../src/models/landmarks/cn-tower.ts'), { SHUT } = await import('../src/models/landmarks/stackt-box.ts'), { landAt } = await import('../src/shared/land.ts');
type Site = import('../src/workers/site.ts').PackedSite; type Top = import('../src/workers/site.ts').PackedTop; type Rays = import('../src/workers/site.ts').PackedRays; type Shape = import('../src/world/pack.ts').PackedGeo; type Facts = import('../src/world/ready.ts').Facts; type Head = import('../src/world/ready.ts').Head;

pageIs(PAGE); const got = {} as { rings: number[][]; site: Site; top: Top; rays: Rays }, spy: import('../src/workers/site.ts').Spy = { steps: [], gone: [], under: [] };
await build(false, (m) => { Object.assign(got, m); }, false, [], spy); const { rings, site, top, rays } = got, mats = site.mats; for (const f of site.failed) console.warn('left out:', f);
const fine = (m: number): boolean => isFine(mats[m]!), sizes: Record<string, number> = {};
const write = async (name: string, b: Uint8Array): Promise<void> => { const small = gzipSync(b, { level: 9 }), kind = name.replace(/\d+\.bin$/, '*'); sizes[kind] = (sizes[kind] ?? 0) + small.length; await Bun.write(join(folder, name), small); };
mkdirSync(folder, { recursive: true });

// the ground: every square with its paint, the kerbs and walls nearby, and what rays can hit there beside houses and landmarks
const { cols, rows, tiles, far, ranges } = cutTiles(site.ground, WORLD.minX, WORLD.minZ, WORLD.sizeX, WORLD.sizeZ), [ground, , bridges, rest] = spy.steps as [number, number, number, number], f = rays.prims, u = new Uint32Array(f.buffer), n = f.length / 12, at: number[][] = tiles.map(() => []);
for (let i = 0; i < n; i = i + 1 === ground ? bridges : i + 1) { if (i >= ground && i < bridges) { i = bridges - 1; continue; } const o = i * 12, k = (u[o + 3]! & 1) === 1 ? 2 : 3, x = f[o]! + (f[o + 4]! + f[o + 8]!) / k, z = f[o + 2]! + (f[o + 6]! + f[o + 10]!) / k, c = Math.min(cols - 1, Math.max(0, Math.floor((x - WORLD.minX) / TILE))), r = Math.min(rows - 1, Math.max(0, Math.floor((z - WORLD.minZ) / TILE))); at[r * cols + c]!.push(i); }
const list = (l: number[]): Uint8Array => { const p = new Float32Array(l.length * 12); l.forEach((i, k) => p.set(f.subarray(i * 12, i * 12 + 12), k * 12)); return packPrims(p, l.length); }, none = { v: new Float32Array(0), idx: new Uint32Array(0), marks: new ArrayBuffer(0) };
const squares = await Promise.all(tiles.map(async (t, k) => { if (!t && !at[k]!.length) return 0; const x = WORLD.minX + (k % cols) * TILE, z = WORLD.minZ + Math.floor(k / cols) * TILE; await write(`ground/${k}.bin`, new Crate().add(packLaid(t ?? none), packNear(site.edges, x, z), list(at[k]!)).bytes); return 1; }));
{ // from afar: bridges, cuts and quays, and how high the land lies every fifteen metres
  const { COARSE } = await import('../src/world/ready-ground.ts'), step = TILE / COARSE, w = cols * COARSE + 1, h = rows * COARSE + 1, land = Float32Array.from({ length: w * h }, (_, i) => landAt(WORLD.minX + (i % w) * step, WORLD.minZ + Math.floor(i / w) * step));
  await write('far.bin', new Crate().note({ ranges, w, h }).add(packLaid(far), layers(land, w, RISE)).bytes);
}
// near shapes, all of a landmark in one file, in the order in which the facts have them
const shapes = (l: Shape[]): Uint8Array => { const c = new Crate(); for (const p of l) { const q = new Crate(); packShape(q, p, fine); c.add(q.bytes); } return c.bytes; }, head = (p: Shape): Shape => bare(outline(p));
await Promise.all([...site.marks.map((m, i) => write(`marks/${i}.bin`, shapes([m.geo, ...m.pieces.flatMap((q) => q.lods)]))), ...site.express.parts.map((q, i) => write(`bridges/${i}.bin`, shapes(q.lods))), ...site.tiles.map((q, i) => write(`below/${i}.bin`, shapes(q.lods)))]);

const heads = <T extends { lods: Shape[] }>(l: T[]): T[] => l.map((q) => ({ ...q, lods: q.lods.map(head) })), { height: _h, city: _c, ground: own, over: _o, edges: _e, mats: _m, ...plain } = site, beds = (() => { const m = new Uint32Array(own.marks), l: number[] = []; for (let i = 0; i < own.markCount; i++) if (m[i * 12 + 7] === 11) l.push(...m.subarray(i * 12, i * 12 + 12)); return Uint32Array.from(l).buffer; })();
const facts: Facts = { rings, gone: spy.gone, site: { ...plain, marks: site.marks.map((m) => ({ ...m, geo: head(m.geo), pieces: heads(m.pieces) })), express: { ...site.express, parts: heads(site.express.parts) }, tiles: heads(site.tiles) }, ground: { vents: own.vents, solids: own.solids }, under: spy.under, track: top.track };
const text = (v: unknown): unknown => JSON.parse(JSON.stringify(v, (_k, q: unknown) => (q instanceof Float64Array || q instanceof Float32Array || q instanceof Int32Array || (q && typeof q === 'object' && 'opaque' in q) ? 0 : q)) ?? 'null');
if (process.env.SIZES) for (const [k, v] of [...Object.entries(facts.site), ...Object.entries(facts).filter(([q]) => q !== 'site')]) console.log(k.padEnd(10), 'as text', (gzipSync(JSON.stringify(text(v))).length / 1e3).toFixed(0).padStart(6), 'KB, with shapes', (gzipSync(packFacts(v, fine)).length / 1e3).toFixed(0).padStart(6), 'KB');
const top0: Head = { mats: mats as Head['mats'], screen: mats.findIndex((m) => m.name === 'screen.led'), open: [...LOOKOUT, SHUT], cols, rows, squares }, distant = new Set(site.marks.map((m) => m.far)), parts: [string, Uint8Array][] = [['facts', packFacts(facts, fine, (p) => distant.has(p))], ['lines', packLines(own)], ['beds', packLaid({ ...none, marks: beds })], ['heights', layers(spy.heights!, HF_W, RISE)], ['kinds', bands(own.kinds, HF_W)]];
if (process.env.SIZES) for (const [k, b] of parts) console.log(k.padEnd(10), (gzipSync(b, { level: 9 }).length / 1e3).toFixed(0).padStart(6), 'KB');
await write('base.bin', new Crate().note(top0).add(...parts.map(([, b]) => b)).bytes);
console.log(`${part}: ${squares.filter(Boolean).length} squares, ${site.marks.length} landmarks, ${Object.entries(sizes).map(([k, v]) => `${k} ${(v / 1e6).toFixed(2)}`).join(', ')} MB`); process.exit(0);
