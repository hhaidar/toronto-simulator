/** Which squares of the sign pages are seen from where, so that those around the visitor can come first (src/render/late.ts). Runs in the worker that hangs the signs. */
import { materialTable } from '../core/materials.ts';
import type { BuildingsFile } from '../shared/city-types.ts';
import { frontOf } from '../shared/shops.ts';
import type { PackedGeo } from './pack.ts';
import type { SignsFile } from './signs.ts';

/** Places are kept to the metre of a grid this wide. */ const CELL = 16, ROW = 4096, HALF = 2048;

/** Flat [square, x, z, …], once for every cell of the grid where something hangs that needs the square. A page is `across` squares wide; they are numbered row by row, page after page. */
export function squaresNear(tiles: readonly { x: number; z: number; lods: readonly PackedGeo[] }[], b: BuildingsFile, s: SignsFile, side: number): Float32Array<ArrayBuffer> {
  const across = s.pageSize / side, per = across * across, all = new Set<number>(), painted = materialTable().map((m) => m.atlas === 'signs'); let last = -1;
  const add = (square: number, x: number, z: number): void => { const k = square * ROW * ROW + (Math.floor(x / CELL) + HALF) * ROW + Math.floor(z / CELL) + HALF; if (k !== last) all.add((last = k)); };
  for (const t of tiles) { const g = t.lods[0]!, f = new Float32Array(g.buf), u = new Uint16Array(g.buf); for (let i = 0; i < g.n; i++) if (painted[u[i * 14 + 12]!]) { const o = i * 7, p = Math.floor(f[o + 4]! + 1e-5), q = Math.min(across - 1, Math.max(0, Math.floor((f[o + 4]! - p) * across))), r = Math.min(across - 1, Math.max(0, Math.floor(f[o + 5]! * across))); add(p * per + r * across + q, t.x + f[o]!, t.z + f[o + 2]!); } }
  // behind the glass of the shops, drawn by the walls: stickers, which are the same everywhere, and house numbers
  const squaresOf = (page: number, x: number, y: number, w: number, h: number): number[] => { const o: number[] = []; for (let r = Math.floor(y / side); r * side < y + h; r++) for (let q = Math.floor(x / side); q * side < x + w; q++) o.push(page * per + r * across + q); return o; };
  const common = [...new Set(Object.values(s.extras ?? {}).flatMap((r) => squaresOf(r.page, r.x, r.y, r.w, r.h)))], n = s.numbers ?? [], q = s.rects ?? [], own = new Map<number, number[]>(); for (let i = 0; i < n.length; i += 4) { const r = n[i + 1]! * 5; own.set(n[i]!, squaresOf(q[r]!, q[r + 1]!, q[r + 2]!, q[r + 3]!, q[r + 4]!)); }
  b.shops.forEach((shop, i) => { const at = frontOf(b.buildings[shop.b]!, shop); for (const k of common) add(k, at.x, at.z); for (const k of own.get(i) ?? []) add(k, at.x, at.z); });
  const out = new Float32Array(all.size * 3); let i = 0; for (const k of all) { const c = k % (ROW * ROW); out[i++] = Math.floor(k / (ROW * ROW)); out[i++] = (Math.floor(c / ROW) - HALF + 0.5) * CELL; out[i++] = ((c % ROW) - HALF + 0.5) * CELL; } return out;
}
