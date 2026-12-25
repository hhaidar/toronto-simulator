/** Small parts shared by the plain modern buildings along St. George Street. */
import type { Geo } from '../../core/geo.ts';
import { Face, lerp, slab } from './kit.ts';
import { litGlass } from './mats.ts';

/** Plain wall from v0 to v1, all of the face or from u0 to u1. */
export const plain = (g: Geo, f: Face, v0: number, v1: number, u0 = 0, u1 = f.len, d = 0): void => { g.quad(f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d)); };
/** Windows side by side, some lit after dark, with bars between them; `n` of them, set at depth d. */
export function panes(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v0: number, v1: number, d: number, n: number, bar: number, seed: number, o: { w?: number; cross?: number[]; out?: number } = {}): void {
  const { w = 0.05, cross = [], out = 0.06 } = o, m = hi ? n : Math.max(1, Math.round(n / 8)); for (let i = 0; i < m; i++) { const s = Math.sin(seed * 12.9 + i * 78.2) * 43758.5; g.use(litGlass(s - Math.floor(s))); plain(g, f, v0, v1, lerp(u0, u1, i / m), lerp(u0, u1, (i + 1) / m), d); }
  if (!hi) return; g.use(bar); for (let i = 0; i <= n; i++) { const u = lerp(u0, u1, i / n); slab(g, f, u - w / 2, v0, u + w / 2, v1, d, d + out, 'tb'); } for (const t of [0, ...cross, 1]) { const v = lerp(v0, v1, t); slab(g, f, u0, v - w / 2, u1, v + w / 2, d, d + out * 0.8, 'lr'); }
}
/** The four sides of an opening whose glass lies back by `d`. */
export function jamb(g: Geo, f: Face, u0: number, u1: number, v0: number, v1: number, d: number): void { g.quad(f.p(u0, v0, 0), f.p(u0, v0, -d), f.p(u0, v1, -d), f.p(u0, v1, 0)); g.quad(f.p(u1, v0, -d), f.p(u1, v0, 0), f.p(u1, v1, 0), f.p(u1, v1, -d)); g.quad(f.p(u0, v1, -d), f.p(u1, v1, -d), f.p(u1, v1, 0), f.p(u0, v1, 0)); g.quad(f.p(u0, v0, 0), f.p(u1, v0, 0), f.p(u1, v0, -d), f.p(u0, v0, -d)); }
