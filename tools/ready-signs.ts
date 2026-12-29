/**
 * Hangs up all signs of the joined map once for everybody (src/world/ready-signs.ts). It needs to know which houses make room for landmarks, so it runs after tools/ready.ts has raised the parts, started by tools/lib/ready.ts:
 *   bun tools/ready-signs.ts <folder of the first part> <folder of the second> <folder>
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { asPage } from './lib/as-page.ts';
import type { Outlines } from './ready.ts';

const folder = process.argv.at(-1)!, parts = process.argv.slice(2, -1); if (parts.length < 2) throw new Error('where are the parts, and where to?'); await asPage('#sheet=toronto');
const { HALVES } = await import('../src/shared/halves.ts'), { fetchLines } = await import('../src/shared/lines.ts'), { fetchLand } = await import('../src/shared/joined-land.ts'), { LAND_PATH, setLand } = await import('../src/shared/rise.ts'), { frontOf } = await import('../src/shared/shops.ts'), { dataPath } = await import('../src/shared/at.ts');
const { buildSignTiles, glazingOf } = await import('../src/world/signs.ts'), { addRoadSigns } = await import('../src/world/roadsigns.ts'), { Cutter } = await import('../src/world/cuts.ts'), { packGeo, renumber, sameParts } = await import('../src/world/pack.ts'), { materialTable } = await import('../src/core/materials.ts'), { insideAny } = await import('../src/world/rings.ts');
const { Crate } = await import('../src/shared/dense.ts'), { bare, isFine, outline, packShape } = await import('../src/world/ready-shapes.ts'), { CARD, cardFile, farFile, nearFile, packHung, smallFile } = await import('../src/world/ready-signs.ts'), { deal, inCard, paint } = await import('./lib/cards.ts');
type Tile = import('../src/world/signs.ts').SignTile; type Rect = import('./lib/cards.ts').Rect; type Use = import('./lib/cards.ts').Use; type Mat = import('../src/core/materials.ts').Mat;

const [b, s, road, land] = await Promise.all([fetchLines<import('../src/shared/city-types.ts').BuildingsFile>('/data/buildings.json'), fetchLines<import('../src/world/signs.ts').SignsFile>('/data/signs.json'), fetchLines<import('../src/world/roadsigns-types.ts').RoadSignsFile>('/data/roadsigns.json'), fetchLand(LAND_PATH)]); setLand(land);
const clear = (await Promise.all(parts.map(async (p, k) => { const { rings } = (await Bun.file(join(p, 'outlines.json')).json()) as Outlines, { dx, dz } = HALVES[k]!; return rings.map((r) => r.map((v, i) => v + (i & 1 ? dz : dx))); }))).flat();

// as in src/workers/build.ts, only that the tiles that share a file come one after the other
const loose = new Cutter<Tile>(3), all = buildSignTiles(b, s, { skip: (q) => insideAny(clear, q.outer) }); addRoadSigns(all, road, s, 120, [0, 1], loose);
const files = (t: Tile): string => `${farFile(t.x, t.z)} ${nearFile(t.x, t.z)}`, hung = all.filter((t) => t.lods[0].vertexCount).sort((p, q) => (files(p) < files(q) ? -1 : files(p) > files(q) ? 1 : p.x - q.x || p.z - q.z)), cuts = loose.list(hung), tiles = hung.map((t) => ({ x: t.x, z: t.z, lods: t.lods.map(packGeo) })); for (const { lods } of tiles) for (const p of lods.slice(1)) sameParts('signs', p, lods[0]!);

// every picture that there is, and where it is needed: triangles that hang together show one picture
const P = s.pageSize, painted = materialTable().map((m) => m.atlas === 'signs'), rects: Rect[] = [], known = new Map<string, number>(), rectOf = (r: Rect): number => { const k = r.join(); let i = known.get(k); if (i === undefined) known.set(k, (i = rects.push(r) - 1)); return i; };
{ const q = s.rects ?? []; for (let i = 0; i < q.length; i += 5) rectOf([q[i]!, q[i + 1]!, q[i + 2]!, q[i + 3]!, q[i + 4]!]); for (const r of [...Object.values(s.road ?? {}), ...Object.values(s.extras ?? {}), ...s.signs]) rectOf([r.page, r.x, r.y, r.w, r.h]); }
const CELL = 16, grid = new Map<number, number[]>(), cellOf = (p: number, x: number, y: number): number => (p * 512 + Math.floor(x / CELL)) * 512 + Math.floor(y / CELL); rects.forEach(([p, x, y, w, h], i) => { for (let a = Math.floor(x / CELL); a <= Math.floor((x + w) / CELL); a++) for (let c = Math.floor(y / CELL); c <= Math.floor((y + h) / CELL); c++) { const k = cellOf(p, a * CELL, c * CELL), l = grid.get(k); if (l) l.push(i); else grid.set(k, [i]); } });
/** A stretch of a shape with one picture: its corners, and where it is. */ interface Patch { tile: number; lod: number; rect: number; corners: number[]; x: number; z: number }
const patches: Patch[] = []; let unknown = 0;
tiles.forEach((t, tile) => t.lods.forEach((g, lod) => {
  const f = new Float32Array(g.buf), u = new Uint16Array(g.buf), up = new Int32Array(g.n).map((_, i) => i), root = (i: number): number => { while (up[i] !== i) { up[i] = up[up[i]!]!; i = up[i]!; } return i; }, first = new Map<number, number>();
  for (const idx of [g.opaque, g.cut]) if (idx) for (let i = 0; i < idx.length; i += 3) { const a = idx[i]!, c = idx[i + 1]!, d = idx[i + 2]!; if (!painted[u[a * 14 + 12]!] || a === c) continue; const p = root(a), q = root(c), r = root(d); up[q] = p; up[r] = p; }
  for (const idx of [g.opaque, g.cut]) if (idx) for (let i = 0; i < idx.length; i += 3) { const a = idx[i]!, c = idx[i + 1]!, d = idx[i + 2]!; if (!painted[u[a * 14 + 12]!] || a === c) continue; const r = root(a); if (first.has(r)) continue; const U = (f[a * 7 + 4]! + f[c * 7 + 4]! + f[d * 7 + 4]!) / 3, V = (f[a * 7 + 5]! + f[c * 7 + 5]! + f[d * 7 + 5]!) / 3, page = Math.floor(U), x = (U - page) * P, y = V * P, hit = (grid.get(cellOf(page, x, y)) ?? []).find((k) => { const [, X, Y, W, H] = rects[k]!; return x >= X - 0.5 && x <= X + W + 0.5 && y >= Y - 0.5 && y <= Y + H + 0.5; }); if (hit === undefined) { unknown++; continue; } first.set(r, patches.push({ tile, lod, rect: hit, corners: [], x: 0, z: 0 }) - 1); }
  for (let i = 0; i < g.n; i++) { const k = first.get(root(i)); if (k === undefined || !painted[u[i * 14 + 12]!]) continue; const p = patches[k]!; p.corners.push(i); p.x += t.x + f[i * 7]!; p.z += t.z + f[i * 7 + 2]!; }
})); if (unknown) throw new Error(`${unknown} pieces of signs show no picture that signs.json knows`);
for (const p of patches) { p.x /= p.corners.length; p.z /= p.corners.length; }

// what sticks on the glass of the shops, drawn by the walls: the same everywhere, only that every house has its own number
const glazing = glazingOf(s), everywhere = new Set(Object.values(glazing.stickers).map((q) => rectOf(q.rect))), doors = [...glazing.numbers].flatMap(([shop, q]) => { const o = b.shops[shop]; if (!o) return []; const { x, z } = frontOf(b.buildings[o.b]!, o); return [{ shop, q, rect: rectOf(q.rect), x, z }]; });
const { cards, common } = deal(rects, [...patches.map((p): Use => ({ rect: p.rect, x: p.x, z: p.z })), ...doors, ...[...everywhere].map((rect) => ({ rect, x: 0, z: 0 }))], everywhere), on = new Map<number, number[]>(); cards.forEach((c, k) => { for (const r of c.at.keys()) { const l = on.get(r); if (l) l.push(k); else on.set(r, [k]); } });
/** The card nearest to a place that has the picture. */ const cardFor = (rect: number, x: number, z: number): number => { const l = on.get(rect)!; if (l.length === 1) return l[0]!; let best = l[0]!, d = Infinity; for (const k of l) for (const u of cards[k]!.uses) if (u.rect === rect) { const q = (u.x - x) ** 2 + (u.z - z) ** 2; if (q < d) { d = q; best = k; } } return best; };
const near = new Map<string, [number, number, number]>(), seen = (k: number, x: number, z: number): void => { if (k < common) return; const a = Math.floor(x / 16) * 16 + 8, c = Math.floor(z / 16) * 16 + 8; near.set(`${k},${a},${c}`, [k, a, c]); };
for (const p of patches) {
  const k = cardFor(p.rect, p.x, p.z), [page, X, Y, W, H] = rects[p.rect]!, [w, h] = inCard(rects[p.rect]!), [x0, y0] = cards[k]!.at.get(p.rect)!, f = new Float32Array(tiles[p.tile]!.lods[p.lod]!.buf); if (p.lod < 2) seen(k, p.x, p.z);
  for (const i of p.corners) { const u = (((f[i * 7 + 4]! - page) * P - X) * w) / W, v = ((f[i * 7 + 5]! * P - Y) * h) / H; if (u < -1 || v < -1 || u > w + 1 || v > h + 1) throw new Error(`a corner lies beside its picture: ${u}, ${v} of ${w} x ${h}`); f[i * 7 + 4] = k + (x0 + u) / CARD; f[i * 7 + 5] = (y0 + v) / CARD; }
}
const moved = (rect: Rect, k: number): [number, number, number, number, number] => { const [x, y] = cards[k]!.at.get(rectOf(rect))!; return [k, x, y, ...inCard(rect)]; };
for (const { shop, q, rect, x, z } of doors) { const k = cardFor(rect, x, z); seen(k, x, z); glazing.numbers.set(shop, { ...q, rect: moved(q.rect, k) }); } for (const n of glazing.numbers.keys()) if (!b.shops[n]) glazing.numbers.delete(n); for (const n in glazing.stickers) { const q = glazing.stickers[n]!; glazing.stickers[n] = { ...q, rect: moved(q.rect, on.get(rectOf(q.rect))![0]!) }; }

// down to the materials that are there
const mats: Mat[] = [], ids = new Uint16Array(materialTable().length).fill(65535); for (const t of tiles) for (const g of t.lods) { const u = new Uint16Array(g.buf); for (let i = 12; i < u.length; i += 14) if (ids[u[i]!] === 65535) ids[u[i]!] = mats.push(materialTable()[u[i]!]!) - 1; } for (const t of tiles) for (const g of t.lods) renumber(g.buf, ids);

mkdirSync(folder, { recursive: true }); const sizes: Record<string, number> = {}, write = async (name: string, own: Uint8Array): Promise<void> => { const kind = name.replace(/\/.*/, ''); sizes[kind] = (sizes[kind] ?? 0) + own.length; await Bun.write(join(folder, name), own); }, zip = (c: InstanceType<typeof Crate>): Uint8Array => gzipSync(c.bytes, { level: 9 });
const shapes = new Map<string, InstanceType<typeof Crate>>(), fine = (m: number): boolean => isFine(mats[m]!); for (const t of tiles) t.lods.forEach((g, l) => { const name = l < 2 ? nearFile(t.x, t.z) : farFile(t.x, t.z), q = new Crate(); packShape(q, g, fine, l === 2); let c = shapes.get(name); if (!c) shapes.set(name, (c = new Crate())); c.add(q.bytes); });
for (const [name, c] of shapes) await write(name, zip(c)); const base = new Crate(); packHung(base, { mats, tiles: tiles.map((t) => ({ ...t, lods: t.lods.map((g) => bare(outline(g))) })), glazing, cuts, cards: cards.length, common, near: Float32Array.from([...near.values()].sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2]).flat()) }); await write('base.bin', zip(base));
await paint(rects, cards, s.pages.map((p) => join(import.meta.dir, '../public', dataPath(p.startsWith('/') ? p : `/textures/${p}`))), (k, d) => write(cardFile(k), d), (k, d) => write(smallFile(k), d));
console.log(`signs: ${tiles.length} tiles, ${cards.length} cards, ${common} of them everywhere, ${mats.length} materials, ${near.size} places; ${Object.entries(sizes).map(([k, v]) => `${k} ${(v / 1e6).toFixed(2)}`).join(', ')} MB`); process.exit(0);
