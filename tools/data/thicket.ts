/** Writes public/data/thicket.bin, see src/shared/thicket.ts: plants that nobody steps over, hedges, fences and boards round building sites, but never the middle of a footpath.  bun tools/data/thicket.ts [--check] */
import { baked } from '../lib/where.ts';
import { ground } from '../sim/town.ts';
import { linesOf, plantsOf } from '../sim/greenery.ts';
import { packThicket, SIDE } from '../../src/shared/thicket.ts';

const t = await ground(), P = await plantsOf(t), cells = new Set<number>(), W = 32768, key = (i: number, j: number): number => (j + 16384) * W + (i + 16384), s = t.streets;
const free = new Set<number>(); /** Kept free on each side of the line that people walk along, metres. */ const HALF = 0.5;
for (const e of s.walkEdges) { const a = s.walkNodes[e.a]!, b = s.walkNodes[e.b]!, L = Math.hypot(b.x - a.x, b.z - a.z) || 1e-3, ux = (b.x - a.x) / L, uz = (b.z - a.z) / L; for (let d = 0; d <= L; d += 0.2) for (let o = -HALF; o <= HALF; o += 0.25) free.add(key(Math.floor((a.x + ux * d - uz * o) / SIDE), Math.floor((a.z + uz * d + ux * o) / SIDE))); }
for (const [x, z, r] of P.list) { const R = r + 0.08; for (let j = Math.floor((z - R) / SIDE); j <= Math.floor((z + R) / SIDE); j++) for (let i = Math.floor((x - R) / SIDE); i <= Math.floor((x + R) / SIDE); i++) if (Math.hypot((i + 0.5) * SIDE - x, (j + 0.5) * SIDE - z) < R) cells.add(key(i, j)); }
const plants = cells.size; for (const [x0, z0, x1, z1] of await linesOf(t)) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.1)); for (let k = 0; k <= n; k++) cells.add(key(Math.floor((x0 + ((x1 - x0) * k) / n) / SIDE), Math.floor((z0 + ((z1 - z0) * k) / n) / SIDE))); }
const fences = cells.size - plants; let open = 0; for (const k of free) if (cells.delete(k)) open++;
/** Nobody gets further from the paths than this, metres. */ const REACH = 5, all = cells.size, near = new Set<number>(); for (const e of s.walkEdges) { const a = s.walkNodes[e.a]!, b = s.walkNodes[e.b]!, x0 = Math.floor((Math.min(a.x, b.x) - REACH) / 2), x1 = Math.floor((Math.max(a.x, b.x) + REACH) / 2), z0 = Math.floor((Math.min(a.z, b.z) - REACH) / 2), z1 = Math.floor((Math.max(a.z, b.z) + REACH) / 2), dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1e-6; for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const x = i * 2 + 1 - a.x, z = j * 2 + 1 - a.z, t = Math.max(0, Math.min(1, (x * dx + z * dz) / l)); if (Math.hypot(x - dx * t, z - dz * t) < REACH + 1) near.add(key(i, j)); } }
for (const k of cells) { const j = Math.floor(k / W) - 16384, i = (k % W) - 16384; if (!near.has(key(Math.floor((i * SIDE) / 2), Math.floor((j * SIDE) / 2)))) cells.delete(k); }
const runs: [number, number, number][] = []; for (const k of [...cells].sort((a, b) => a - b)) { const j = Math.floor(k / W) - 16384, i = (k % W) - 16384, l = runs.at(-1); if (l && l[0] === j && l[2] === i - 1) l[2] = i; else runs.push([j, i, i]); }
const out = packThicket(runs), file = baked('thicket.bin'), was = Bun.file(file), same = (await was.exists()) && Buffer.from(await was.arrayBuffer()).equals(Buffer.from(out));
console.log(`${cells.size} cells (${plants} with plants, ${fences} more with fences, ${open} left open where people walk, ${all - cells.size} out of reach), ${(out.length / 1000).toFixed(0)} KB`);
if (process.argv.includes('--check')) { console.log(same ? 'thicket.bin fits the city' : 'thicket.bin does not fit the city any more: run bun tools/data/thicket.ts'); process.exit(same ? 0 : 1); } else { await Bun.write(file, out); console.log(same ? 'nothing new' : 'written'); process.exit(0); }
