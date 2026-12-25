/**
 * Doors of landmarks that are neither shop doors (`doors` in kit.ts) nor church portals: steel doors for staff and deliveries with frame, hinges, lever and kick plate, garage doors
 * in panels, boarded oak doors on strap hinges. All on a face of the wall, u along it, v up, d out of it; only for models seen close by.
 */
import type { Geo, V2 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { lancet } from './church-kit.ts';
import { type Face, lerp, sheet, slab } from './kit.ts';
import { GL, L } from './mats.ts';

/** Dark joint round a leaf. */
const GAP = defineMaterial('lm.door.gap', { color: [0.03, 0.03, 0.032], rough: 0.9, noSnow: true }), KICK = defineMaterial('lm.door.kick', { color: [0.5, 0.51, 0.52], rough: 0.42, metal: 0.7 }), IRON = defineMaterial('lm.door.iron', { color: [0.045, 0.045, 0.05], rough: 0.55, metal: 0.4 });

export interface Steel { leaf: number; /** The frame; as the leaf when left out. */ frame?: number; /** Side of the hinges seen from outside; a pair has them outside. */ hinge?: 'l' | 'r'; leaves?: 1 | 2; /** Window in the leaf. */ pane?: 'slot' | 'half'; /** No kick plate. */ bare?: boolean; /** Plane of the wall. */ d?: number }
/** Steel door between u0 and u1 (outside of the frame), v0 threshold, v1 top of the frame. */
export function steelDoor(g: Geo, f: Face, u0: number, u1: number, v0: number, v1: number, o: Steel): void {
  const { leaf, frame = leaf, hinge = 'l', leaves = 1, d = 0 } = o, t = 0.055, D = d + 0.05, F = d + 0.026, a = u0 + t, b = u1 - t, top = v1 - t, w = (b - a) / leaves;
  g.use(frame); slab(g, f, u0, v0, a, v1, d, D, 'b'); slab(g, f, b, v0, u1, v1, d, D, 'b'); slab(g, f, a, top, b, v1, d, D, 'lr'); g.use(GAP); sheet(g, f, [[a, v0], [b, v0], [b, top], [a, top]], [], d + 0.012); g.use(KICK); slab(g, f, a, v0, b, v0 + 0.018, d, D + 0.02, 'b');
  for (let i = 0; i < leaves; i++) {
    const x0 = a + i * w + 0.006, x1 = a + (i + 1) * w - 0.006, left = leaves === 2 ? i === 0 : hinge === 'l', lo = v0 + 0.024, hi = top - 0.006, m = left ? x1 - 0.075 : x0 + 0.075, s = left ? -1 : 1, hx = left ? x0 : x1; g.use(leaf); slab(g, f, x0, lo, x1, hi, d + 0.012, F, 'tblr');
    g.use(L.alu); for (const v of [lo + 0.2, lerp(lo, hi, 0.5), hi - 0.2]) slab(g, f, hx - 0.012, v - 0.055, hx + 0.012, v + 0.055, F, F + 0.016); // hinges
    const lv = v0 + 1.03; slab(g, f, m - 0.024, lv - 0.12, m + 0.024, lv + 0.09, F, F + 0.01); slab(g, f, m - 0.011, lv - 0.011, m + 0.011, lv + 0.011, F + 0.01, F + 0.055, 'tb'); slab(g, f, Math.min(m, m + s * 0.125), lv - 0.01, Math.max(m, m + s * 0.125), lv + 0.012, F + 0.045, F + 0.064); // plate and lever
    if (!o.bare) { g.use(KICK); slab(g, f, x0 + 0.02, lo + 0.015, x1 - 0.02, lo + 0.27, F, F + 0.003); }
    if (o.pane) { const p0 = o.pane === 'slot' ? (left ? x1 - 0.33 : x0 + 0.17) : x0 + 0.13, p1 = o.pane === 'slot' ? p0 + 0.16 : x1 - 0.13, q0 = o.pane === 'slot' ? v0 + 1.2 : v0 + 1.05, q1 = Math.min(hi - 0.14, v0 + (o.pane === 'slot' ? 1.85 : 1.95)); g.use(frame); slab(g, f, p0 - 0.03, q0 - 0.03, p1 + 0.03, q1 + 0.03, F, F + 0.012); g.use(GL.dim); g.quad(f.p(p0, q0, F + 0.014), f.p(p1, q0, F + 0.014), f.p(p1, q1, F + 0.014), f.p(p0, q1, F + 0.014)); }
    g.use(L.alu); slab(g, f, left ? x0 + 0.06 : x1 - 0.3, hi - 0.1, left ? x0 + 0.3 : x1 - 0.06, hi - 0.045, F, F + 0.045); // closer
  }
}
/** Garage door of wide panels, a row of panes in one of them, rails at the sides, a rubber lip on the ground. */
export function panelDoor(g: Geo, f: Face, u0: number, u1: number, v0: number, v1: number, leaf: number, frame: number, o: { d?: number; /** Row of panes, counted from the ground; -1: none. */ panes?: number; rows?: number } = {}): void {
  const { d = 0, panes = 2, rows = Math.max(4, Math.round((v1 - v0) / 0.55)) } = o, a = u0 + 0.08, b = u1 - 0.08, top = v1 - 0.1, h = (top - v0 - 0.05) / rows, n = Math.max(2, Math.round((b - a) / 0.75)), w = (b - a) / n;
  g.use(frame); slab(g, f, u0, v0, a, v1, d, d + 0.07, 'b'); slab(g, f, b, v0, u1, v1, d, d + 0.07, 'b'); slab(g, f, a, top, b, v1, d, d + 0.07, 'lr'); g.use(GAP); sheet(g, f, [[a, v0], [b, v0], [b, top], [a, top]], [], d + 0.01); slab(g, f, a, v0, b, v0 + 0.05, d + 0.01, d + 0.045, 'lrb');
  for (let r = 0; r < rows; r++) {
    const y0 = v0 + 0.05 + r * h, y1 = y0 + h - 0.012; g.use(leaf); slab(g, f, a, y0, b, y1, d + 0.01, d + 0.03, 'lr'); if (h < 0.3) continue;
    for (let i = 0; i < n; i++) { const p = a + i * w + 0.07, q = a + (i + 1) * w - 0.07; g.use(leaf); slab(g, f, p, y0 + 0.08, q, y1 - 0.08, d + 0.03, d + 0.042); if (r !== panes) continue; g.use(GL.dim); g.quad(f.p(p + 0.03, y0 + 0.11, d + 0.05), f.p(q - 0.03, y0 + 0.11, d + 0.05), f.p(q - 0.03, y1 - 0.11, d + 0.05), f.p(p + 0.03, y1 - 0.11, d + 0.05)); }
  }
  g.use(L.alu); slab(g, f, (a + b) / 2 - 0.09, v0 + 0.62, (a + b) / 2 + 0.09, v0 + 0.65, d + 0.03, d + 0.075);
}
/** Oak leaf of upright boards in a pointed arch (c middle, w width, vs where the arch springs), two strap hinges, ring and lock plate. */
export function oakDoor(g: Geo, f: Face, c: number, w: number, sill: number, vs: number, oak: number, o: { d?: number; hinge?: 'l' | 'r'; seg?: number; iron?: number; k?: number } = {}): void {
  const { d = 0, hinge = 'l', seg = 7, iron = IRON, k = 1 } = o, n = Math.max(5, Math.round(w / 0.16)), b = w / n, head = lancet(c, w, sill, vs, k, seg), s = hinge === 'l' ? 1 : -1, hx = c - (s * w) / 2;
  const topAt = (u: number): number => { let v = vs; for (let i = 0; i < head.length; i++) { const p = head[i]!, q = head[(i + 1) % head.length]!; if ((p[0] - u) * (q[0] - u) <= 0 && Math.abs(q[0] - p[0]) > 1e-6) v = Math.max(v, lerp(p[1], q[1], (u - p[0]) / (q[0] - p[0]))); } return v; };
  g.use(GAP); sheet(g, f, head, [], d); g.use(oak); for (let i = 0; i < n; i++) { const p = c - w / 2 + i * b + 0.006, q = p + b - 0.012, m = (p + q) / 2, l: V2[] = [[p, sill + 0.012], [q, sill + 0.012], [q, topAt(q) - 0.012], [m, topAt(m) - 0.012], [p, topAt(p) - 0.012]]; sheet(g, f, l, [], d + 0.022); g.quad(f.p(p, sill, d), f.p(p, sill, d + 0.022), f.p(p, l[4]![1], d + 0.022), f.p(p, l[4]![1], d)); g.quad(f.p(q, sill, d + 0.022), f.p(q, sill, d), f.p(q, l[2]![1], d), f.p(q, l[2]![1], d + 0.022)); }
  g.use(iron); const D = d + 0.022, H = vs - sill; for (const v of [sill + 0.2 * H, sill + 0.88 * H]) { const e = hx + s * w * 0.72, z = Math.min(hx, e), y = Math.max(hx, e); slab(g, f, z, v - 0.028, y, v + 0.028, D, D + 0.014); g.quad2(f.p(e, v - 0.09, D + 0.012), f.p(e + s * 0.13, v, D + 0.012), f.p(e, v + 0.09, D + 0.012), f.p(e - s * 0.05, v, D + 0.012)); for (let i = 0; i < 4; i++) { const u = hx + s * w * (0.1 + 0.18 * i); slab(g, f, u - 0.014, v - 0.014, u + 0.014, v + 0.014, D + 0.014, D + 0.026); } }
  const r = c + s * (w / 2 - 0.16), v = sill + 1.0; slab(g, f, r - 0.05, v - 0.13, r + 0.05, v + 0.1, D, D + 0.008); g.tube(Array.from({ length: 13 }, (_, i) => f.p(r + Math.sin((i / 12) * Math.PI * 2) * 0.055, v - 0.045 + Math.cos((i / 12) * Math.PI * 2) * 0.055, D + 0.026)), 0.009, 4, false);
}
