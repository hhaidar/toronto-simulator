/** What lies and stands on the roofs of the Loblaws block: beds of low plants behind the old parapet, on the south side the terrace of the offices with its parasols under the glass box, machines. Model space. */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { clean, ringRect } from './kit.ts';
import { ADD, OX, OZ, RING } from './loblaws-plan.ts';
import { W } from './loblaws-walls.ts';
import { GL } from './mats.ts';
import type { Piece } from './types.ts';
import { bench, table, tub } from './well-parts.ts';

const sedum = [defineMaterial('lm.lob.sedum', { color: [0.23, 0.27, 0.12], rough: 0.95, tex: 'grass' }), defineMaterial('lm.lob.sedum.red', { color: [0.34, 0.22, 0.14], rough: 0.95, tex: 'grass' })] as const, slabs = defineMaterial('lm.lob.pavers', { color: [0.55, 0.54, 0.51], rough: 0.9, tex: 'pavers_granite' }), deck = defineMaterial('lm.lob.deck', { color: [0.46, 0.36, 0.27], rough: 0.82, tex: 'wood_planks' });
const edge = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(x0 - OX, z0 - OZ, x1 - OX, z1 - OZ);

/** A bed with a rim of gravel around it, cut into pieces: every third one of another colour. */
function beds(g: Geo, x0: number, z0: number, x1: number, z1: number, y: number): void {
  const wide = x1 - x0 > z1 - z0, L = wide ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / 9)); for (let i = 0; i < n; i++) { const a = (L * i) / n + (i ? 0.5 : 0), b = (L * (i + 1)) / n - (i < n - 1 ? 0.5 : 0); g.use(sedum[i % 3 === 1 ? 1 : 0]); g.extrude(wide ? edge(x0 + a, z0, x0 + b, z1) : edge(x0, z0 + a, x1, z0 + b), y, y + 0.14, { top: true }); }
}
/** Fan in its ring, lying on a machine. */
function fan(g: Geo, x: number, y: number, z: number, r: number): void { g.use(W.dark).cylinder([x, y, z], [x, y + 0.3, z], r, r, 8, 'top'); g.use(W.silver); for (let i = 0; i < 2; i++) { const a = (i * Math.PI) / 2, c = Math.cos(a) * r * 0.94, s = Math.sin(a) * r * 0.94; g.quad([x - c - s * 0.09, y + 0.315, z - s + c * 0.09], [x + c - s * 0.09, y + 0.315, z + s + c * 0.09], [x + c + s * 0.09, y + 0.315, z + s - c * 0.09], [x - c + s * 0.09, y + 0.315, z - s - c * 0.09]); } }

export function roofs(g: Geo, x: Geo | null): void {
  // behind the parapet of 1928, around the glass
  const [wx, , , , ex, sz, , nz] = RING, L = ADD.low.r, y = 17.36; beds(g, wx! + 1.7, nz! + 13, L[0] - 1.4, sz! - 1.6, y); beds(g, wx! + 4, nz! + 2, ex! - 8, L[1] - 3.4, y); beds(g, L[2] + 2.2, nz! + 13, ex! - 1.7, sz! - 6.4, y);
  // boards along the south side, behind the parapet; what stands on them is a piece of its own
  const H = ADD.high; g.use(deck); g.cap(edge(L[0], L[3] + 0.05, ex! - 6, sz! - 0.75), y + 0.03); g.use(GL.rail); for (const [a, b] of [[wx! + 1.2, ex! - 1.2]] as const) g.quad2([a - OX, 17.4, sz! - 0.62 - OZ], [b - OX, 17.4, sz! - 0.62 - OZ], [b - OX, 18.92, sz! - 0.62 - OZ], [a - OX, 18.92, sz! - 0.62 - OZ]);
  // on the top roof: cooling towers, air handlers, ducts, vents; a path of slabs to the hatch
  const P = ADD.plant, top = P.v[1] + 0.02, low = H.v[1] + 0.34, box = (X: number, Z: number, Y: number, w: number, h: number, d: number, m: number): void => { g.use(m).box(X - OX, Y + h / 2, Z - OZ, w, h, d, 'y'); };
  for (let i = 0; i < 4; i++) { const X = -1732 + i * 6.4; box(X, 625, top, 5, 2.1, 4.6, W.silver); if (x) { for (const s of [-1.2, 1.2]) fan(x, X + s - OX, top + 2.1, 625 - OZ, 0.95); x.use(W.dark); for (const v of [0.5, 1.1, 1.6]) x.box(X - OX, top + v, 625 - OZ, 5.04, 0.09, 4.64, 'yY'); } }
  for (const [X, Z, w, d] of [[-1692, 625, 3, 6], [-1692, 636, 3.4, 5], [-1705, 634, 5, 3], [-1718, 634.2, 6, 2.6]] as const) { box(X, Z, top, w, 1.7, d, W.white); if (x) { x.use(W.dark); x.box(X - OX, top + 0.85, Z - OZ, w + 0.03, 0.5, d + 0.03, 'yY'); } }
  for (const [X, Z] of [[-1748, 626], [-1745, 642], [-1720, 644.5], [-1702, 645], [-1682, 624]] as const) { box(X, Z, low, 1.4, 1, 1.4, W.silver); if (x) fan(x, X - OX, low + 1, Z - OZ, 0.5); } g.use(slabs); g.cap(edge(-1752, 640.6, -1698, 641.6), low + 0.01); g.cap(edge(-1752, 641.6, -1751, 647), low + 0.01); if (!x) return;
  x.use(W.silver); for (const Z of [629.5, 630.4]) x.tube([[-1734 - OX, top + 0.4, Z - OZ], [-1696 - OX, top + 0.4, Z - OZ], [-1693 - OX, top + 0.4, Z - OZ + 3]], 0.16, 6); for (let i = 0; i < 7; i++) { const X = -1747 + i * 8.7 - OX; x.cylinder([X, low, 638.4 - OZ + (i % 2)], [X, low + 0.8, 638.4 - OZ + (i % 2)], 0.13, 0.13, 8, 'top'); }
}

const cloth = { red: defineMaterial('lm.lob.parasol', { color: [0.7, 0.05, 0.07], rough: 0.8 }), blue: defineMaterial('lm.lob.parasol.blue', { color: [0.08, 0.47, 0.66], rough: 0.8 }) } as const;
/** Parasol of 3 m, open or folded on its pole. */
function parasol(g: Geo, x: number, y: number, z: number, open: boolean): void {
  g.use(W.silver).cylinder([x, y, z], [x, y + 2.55, z], 0.03, 0.03, 5, false); g.use(W.dark).cylinder([x, y, z], [x, y + 0.1, z], 0.32, 0.32, 8, 'top'); g.use(open ? cloth.red : cloth.blue); if (!open) { g.cylinder([x, y + 1.05, z], [x, y + 2.6, z], 0.17, 0.05, 6, 'top'); return; }
  const n = 8, rim = (i: number, v: number): V3 => { const a = ((i + 0.5) * Math.PI * 2) / n; return [x + Math.cos(a) * 1.5, v, z + Math.sin(a) * 1.5]; }, up: V3 = [x, y + 2.75, z]; for (let i = 0; i < n; i++) { const a = rim(i, y + 2.2), b = rim(i + 1, y + 2.2), c = rim(i, y + 2.05), d = rim(i + 1, y + 2.05); for (const [p, q, r] of [[up, b, a], [up, a, b]] as const) { const e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], f = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], m: V3 = [e[1]! * f[2]! - e[2]! * f[1]!, e[2]! * f[0]! - e[0]! * f[2]!, e[0]! * f[1]! - e[1]! * f[0]!], l = Math.hypot(...m), k = m.map((v) => v / l) as V3; g.tri(g.v(p, k, 0, 0), g.v(q, k, 0, 0), g.v(r, k, 0, 0)); } g.quad(b, a, c, d); }
}
/** Tables, tubs and parasols on that terrace. */
export function TERRACE(): Piece {
  const g = new Geo(), y = 17.4, Z = RING[5] - 2.6 - OZ, x0 = ADD.low.r[0] + 4 - OX; for (let i = 0; i < 14; i++) { const x = x0 + i * 5.1; if (i % 7 === 6) { bench(g, x, y, Z - 1.6, 1, 0); continue; } if (i % 3 === 2) { tub(g, false, x, y, Z, 0.5, 0.6); continue; } if (i % 3 === 0) table(g, x + 0.45, y, Z, 0.4 + i); if (i % 2 === 1 || i === 0) parasol(g, x, y, Z + 0.4, i % 4 < 2); }
  return { id: 'loblaws.terrace', lods: [clean(g)], maxDist: 130, at: [[0, 0, 0, 0]] };
}
