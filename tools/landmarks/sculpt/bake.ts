/**
 * Bakes the sculptures of Exhibition Place: `nice -n 15 bun tools/landmarks/sculpt/bake.ts` (about three minutes), or only one file: `… bake.ts peace`.
 * Writes public/assets/gates.bin and peace.bin (fine, gzip; the page fetches one when somebody comes near) and src/models/landmarks/statues-data.ts (coarse, part of the program:
 * what stands there until then and what is seen from afar). Nothing in here is chance: the same sources give the same bytes.
 */
import { MeshoptEncoder } from 'meshoptimizer';
import { mesh, simplify, type Net, type Part } from './field.ts';
import * as F from './figures.ts';
import { victory, victoryHead } from './victory.ts';
import * as A from './peace.ts';

interface Item { name: string; parts: Part[]; cell: number; near: number; mid: number; far: number; floor?: number }
const FILES: Record<string, () => Item[]> = { gates: () => [
  { name: 'victory', parts: victory(), cell: 0.016, near: 46000, mid: 9000, far: 1300 }, { name: 'head', parts: victoryHead(), cell: 0.0075, near: 11000, mid: 1500, far: 110, floor: 2.86 },
  { name: 'vessel', parts: F.vessel(), cell: 0.022, near: 24000, mid: 6000, far: 420 }, { name: 'rower', parts: F.rower(), cell: 0.018, near: 9000, mid: 2200, far: 130 }, { name: 'seahorse', parts: F.seahorse(), cell: 0.018, near: 9000, mid: 2400, far: 130 },
  { name: 'bees', parts: F.bees(), cell: 0.017, near: 15000, mid: 3500, far: 170 }, { name: 'plenty', parts: F.plenty(), cell: 0.017, near: 15000, mid: 3500, far: 170 }, { name: 'keystone', parts: F.keystone(), cell: 0.013, near: 7000, mid: 1600, far: 90 },
  { name: 'capital', parts: F.capital(), cell: 0.016, near: 12000, mid: 2600, far: 130 }, { name: 'rosette', parts: F.rosette(), cell: 0.012, near: 420, mid: 110, far: 0 },
  { name: 'sheaf', parts: F.sheaf(), cell: 0.018, near: 9000, mid: 2200, far: 130 }, { name: 'smith', parts: F.smith(), cell: 0.018, near: 9000, mid: 2200, far: 130 }, { name: 'crest', parts: F.crest2(), cell: 0.016, near: 8000, mid: 2000, far: 110 },
  { name: 'carriers', parts: F.carriers(), cell: 0.016, near: 13000, mid: 2800, far: 150 }, { name: 'lionhead', parts: F.lionhead(), cell: 0.013, near: 4500, mid: 900, far: 0 }, { name: 'rockwork', parts: F.rockwork(), cell: 0.014, near: 3200, mid: 700, far: 0 },
], peace: () => [
  { name: 'angel', parts: A.angel(), cell: 0.0135, near: 52000, mid: 9500, far: 1300 }, { name: 'angelhead', parts: A.angelHead(), cell: 0.0062, near: 13000, mid: 1500, far: 110, floor: 2.86 },
  { name: 'orb', parts: A.orb(), cell: 0.014, near: 14000, mid: 3000, far: 160 }, { name: 'sphinx', parts: A.sphinx(), cell: 0.013, near: 13000, mid: 2600, far: 150 },
] };
const only = process.argv.slice(2), files = Object.keys(FILES).filter((f) => !only.length || only.includes(f)); if (!files.length) throw new Error('unknown file');

/** Vertices in the order in which the triangles ask for them, everything in small whole numbers. One mesh: vertex count, triangle count, low corner and step, then planes of bytes, each number less the one before. */
function write(n: Net): Uint8Array {
  const idx = new Uint32Array(n.idx), [order, nv] = MeshoptEncoder.reorderMesh(idx, true, true); // (it puts `idx` into the new order itself)
  if (nv > 65535) throw new Error('too many corners'); const pos = new Uint16Array(nv * 3), oct = new Int8Array(nv * 2), shut = new Uint8Array(nv), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < n.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3]!, n.pos[i]!); hi[i % 3] = Math.max(hi[i % 3]!, n.pos[i]!); } const step = Math.max(hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!) / 65535;
  order.forEach((to, i) => { if (to >= nv) return; for (let a = 0; a < 3; a++) pos[to * 3 + a] = Math.round((n.pos[i * 3 + a]! - lo[a]!) / step); let [x, y, z] = [n.nrm[i * 3]!, n.nrm[i * 3 + 1]!, n.nrm[i * 3 + 2]!]; const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s; z /= s; if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)]; oct[to * 2] = Math.round(x * 127); oct[to * 2 + 1] = Math.round(y * 127); shut[to] = Math.round((1 - Math.min(1, Math.max(0, n.open[i]!))) * 100); });
  const head = new ArrayBuffer(24), d = new DataView(head); d.setUint32(0, nv, true); d.setUint32(4, idx.length / 3, true); lo.forEach((v, i) => d.setFloat32(8 + i * 4, v, true)); d.setFloat32(20, step, true); const out: number[][] = [];
  for (let a = 0; a < 3; a++) { const h: number[] = [], l: number[] = []; let was = 0; for (let i = 0; i < nv; i++) { const v = pos[i * 3 + a]!, q = (v - was) & 65535; was = v; const zig = q < 32768 ? q * 2 : (65535 - q) * 2 + 1; h.push(zig >> 8); l.push(zig & 255); } out.push(h, l); }
  for (let a = 0; a < 2; a++) { let was = 0; out.push(Array.from({ length: nv }, (_, i) => { const v = oct[i * 2 + a]!, q = (v - was) & 255; was = v; return q; })); } out.push([...shut]);
  { const h: number[] = [], l: number[] = []; let top = 0; for (const i of idx) { const q = top - i; if (q < 0) throw new Error('order'); if (q === 0) top++; h.push(q >> 8); l.push(q & 255); } out.push(h, l); }
  const body = Uint8Array.from(out.flat()), r = new Uint8Array(24 + body.length); r.set(new Uint8Array(head)); r.set(body, 24); return r;
}
const pack = (parts: Uint8Array[]): Uint8Array => { const r = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { r.set(p, o); o += p.length; } return r; };
await MeshoptEncoder.ready; const data = new URL('../../../src/models/landmarks/statues-data.ts', import.meta.url), rough = new Map<string, string>(only.length ? Object.entries(((await import(data.pathname)) as { ROUGH: Record<string, string> }).ROUGH) : []);
for (const file of files) {
  const fine: { name: string; levels: Uint8Array[] }[] = [];
  for (const it of FILES[file]!()) {
    const t = performance.now(), full = mesh(it.parts, it.cell, it.floor); const levels: Net[] = []; for (const q of [it.near, it.mid]) levels.push(await simplify(full, q, 0.2)); const far = it.far ? await simplify(levels[1]!, it.far, 1) : null; fine.push({ name: it.name, levels: levels.map(write) }); if (far) rough.set(it.name, Buffer.from(write(far)).toString('base64'));
    console.log(it.name, full.idx.length / 3, '->', levels.map((l) => l.idx.length / 3).join(', '), far ? far.idx.length / 3 : '-', `${((performance.now() - t) / 1000).toFixed(1)} s`);
  }
  const table = JSON.stringify(fine.map((f) => [f.name, f.levels.map((l) => l.length)])), head = new TextEncoder().encode(table), n = new Uint8Array(4); new DataView(n.buffer).setUint32(0, head.length, true); const gz = Bun.gzipSync(pack([n, head, ...fine.flatMap((f) => f.levels)]) as Uint8Array<ArrayBuffer>, { level: 9 }); await Bun.write(new URL(`../../../public/assets/${file}.bin`, import.meta.url), gz); console.log(`${file}.bin`, gz.length);
}
await Bun.write(data, `/** Written by tools/landmarks/sculpt/bake.ts, do not edit: the sculptures of Exhibition Place as they are seen from afar. */\nexport const ROUGH: Record<string, string> = {\n${[...rough].map(([k, v]) => `  ${k}: '${v}',`).join('\n')}\n};\n`);
