/** Canadian Broadcasting Centre, seen through its doors: the high lobby on Front Street, the way from Simcoe Park, and behind both the atrium with white galleries, red rails and the green lift tower under the glass roof. */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { BEHIND, C, DRUM, H, HALL, LOBBY, OPEN, STOREY, WIDE } from './cbc-plan.ts';
import { mural } from './cbc-parts.ts';
import { HALLS, hall, type HallName } from './halls.ts';
import { Face, rect, sheet, slab } from './kit.ts';
import { downlights } from './well-parts.ts';

const FLOOR = 0.19, S = H.soffit;
/** Level strip between two rings with the same number of corners. */
function strip(g: Geo, a: readonly number[], b: readonly number[], y: number, up: boolean): void { const n = a.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = (r: readonly number[], k: number): V3 => [r[k * 2]!, y, r[k * 2 + 1]!]; if (up) g.quad(p(a, i), p(b, i), p(b, j), p(a, j)); else g.quad(p(a, j), p(b, j), p(b, i), p(a, i)); } }
/** Traced room in a wall of the hall, framed in black. */
function window(g: Geo, id: HallName, top: number): void { const q = HALLS[id], f = Face.from(q.from[0], q.from[1], q.to[0], q.to[1], q.floor), h = top - q.floor; g.use(hall(id)); g.quad(f.p(0, 0), f.p(f.len, 0), f.p(f.len, h), f.p(0, h), [[0, 0], [f.len, 0], [f.len, h], [0, h]]); g.use(C.black); for (const u of [0, 1, 2, 3].map((i) => (i / 3) * (f.len - 0.09))) slab(g, f, u, 0, u + 0.09, h, 0, 0.07, 'tb'); slab(g, f, 0, h - 0.12, f.len, h, 0, 0.09); }
const wall = (g: Geo, a: V2, b: V2, y0: number, y1: number, mat: number): Face => { const f = Face.from(a[0], a[1], b[0], b[1]); g.use(mat); sheet(g, f, rect(0, y0, f.len, y1)); return f; };

export function inside(g: Geo, hi: boolean): void {
  // terrazzo in three colours, dark lines between them
  g.use(C.tile).cap(WIDE, FLOOR); if (!hi) return; g.cap(HALL, FLOOR - 0.004); const at: readonly (readonly [number, number[]])[] = [[C.sky, [-610, 62, -610.5, 79.4, -601, 79.4, -599.5, 63]], [C.clay, [-598, 63, -599.6, 79.4, -586, 79.2, -586, 66]], [C.sky, [-597, 53.4, -596.4, 61.6, -585.6, 64.2, -585.6, 53.4]], [C.clay, [-600, 85.4, -596, 97, -588, 97, -586, 85.4]], [C.sky, [-590, 100, -588.5, 114, -578, 114, -578, 100]], [C.clay, [-584, 91, -584, 97.8, -574, 99.6, -574, 92]]];
  for (const [m, r] of at) { const n = r.length / 2, cx = r.reduce((s, v, i) => s + (i % 2 ? 0 : v), 0) / n, cz = r.reduce((s, v, i) => s + (i % 2 ? v : 0), 0) / n; g.use(C.black).cap(r.map((v, i) => { const c = i % 2 ? cz : cx; return c + (v - c) * 1.04; }), FLOOR + 0.006); g.use(m).cap([...r], FLOOR + 0.012); }
  // white galleries, two storeys to an opening; the lowest ones are doors to the halls
  for (const f of Face.ring(OPEN)) {
    const n = Math.max(1, Math.round(f.len / 8.2)), b = f.len / n, holes: V2[][] = []; for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) { const v0 = k ? 6.8 + STOREY * 2 * (k - 1) + 0.66 : FLOOR + 0.01, v1 = k ? 6.8 + STOREY * 2 * k - 0.7 : 5.4; if (v1 < H.terrace) holes.push(rect(i * b + 0.75, v0, (i + 1) * b - 0.75, v1)); }
    g.use(C.white); sheet(g, f, rect(0, -0.1, f.len, H.roof), holes); g.use(C.red); slab(g, f, 0, 5.75, f.len, 6, 0, 0.03, 'lr');
    for (const q of holes) { const [u0, v0] = q[0]!, [u1, v1] = q[2]!, um = (u0 + u1) / 2, vm = (v0 + v1) / 2; if (v0 < 2) continue; g.use(C.white); slab(g, f, um - 0.32, v0, um + 0.32, v1, -0.5, -0.02, 'tb'); slab(g, f, u0, vm - 0.35, u1, vm + 0.35, -0.5, -0.04, 'lr'); g.use(C.rail); for (const v of [v0, vm + 0.35]) for (const y of [0.35, 0.62, 0.95]) slab(g, f, u0, v + y, u1, v + y + 0.07, -0.3, -0.24, 'lr'); }
    if (f.len > 15) { g.use(C.white); for (let i = 0; i < n; i++) { const p = f.p(Math.max(1.2, i * b), 0, 0.75); if (p[0] < -603.5 && p[2] > 52 && p[2] < 70) continue;  g.cylinder([p[0], FLOOR, p[2]], [p[0], 28, p[2]], 0.6, 0.6, 14, false); } }
  }
  for (let k = 0; k < 9; k++) { const y = 6.8 + STOREY * k; if (y > H.terrace) break; for (const up of [true, false]) { g.use(up ? C.tile : C.soffit); strip(g, OPEN, BEHIND, y - (up ? 0 : 0.5), up); } }
  // walls of the ground floor behind them, open to the south where the hall begins
  Face.ring(BEHIND).forEach((f) => { const a = f.p(0, 0), b = f.p(f.len, 0), south = Math.abs(f.n[2]) > 0.9 && a[2] > 80; if (!south) { wall(g, [a[0], a[2]], [b[0], b[2]], FLOOR - 0.02, S, C.white); return; } const cut = (x: number): V2 => { const t = (x - a[0]) / (b[0] - a[0]); return [x, a[2] + (b[2] - a[2]) * t]; }, e: V2[] = [cut(-614.8), cut(-604.5)].sort((p, q) => (p[0] - q[0]) * Math.sign(b[0] - a[0])); wall(g, e[0]!, e[1]!, FLOOR - 0.02, S, C.white); });
  const w = wall(g, [-590.6, 118], [-604.5, 83.55], FLOOR - 0.02, S, C.white), e1 = wall(g, [-575.3, 102.1], [-575.3, 118], FLOOR - 0.02, S, C.white), e2 = wall(g, [-581, 83.2], [-570.4, 89.9], FLOOR - 0.02, S, C.white); wall(g, [-570.4, 102.05], [-575.3, 102.05], FLOOR - 0.02, S, C.white); for (const f of [w, e1, e2]) { g.use(C.red); slab(g, f, 0, 5.5, f.len, 5.75, 0, 0.03, 'lr'); }
  window(g, 'cbcDesk', 4.2); window(g, 'cbcKiosk', 4.2); window(g, 'cbcFar', 4.6); mural(g, hi, w, 27.5, FLOOR, 36, 5.3, 1.7, 31); mural(g, hi, e2, 3, FLOOR, 9.6, 5.3, 1.7, 9);
  // lid of the high lobby, stage with its screen before the lift tower
  g.use(C.soffit).cap(LOBBY, DRUM.y0 - 0.05, false); downlights(g, [-589, 113, -577, 113], DRUM.y0 - 0.06, 3, 0.2); downlights(g, [-589, 106, -577, 106], DRUM.y0 - 0.06, 3, 0.2); downlights(g, [-594, 96, -575, 96], S - 0.01, 3.2, 0.16); downlights(g, [-600, 86, -583, 86], S - 0.01, 3.2, 0.16);
  const s = Face.from(-608.6, 72.2, -601.6, 62); g.use(C.black); slab(g, s, 0, FLOOR, s.len, 1.05, -1.2, 1.6); slab(g, s, 1.2, 1.05, s.len - 1.2, 6.3, -0.3, 0); g.use(C.screen); slab(g, s, 2.6, 2.1, s.len - 2.6, 5.6, 0, 0.05, ''); g.use(C.gemRed); slab(g, s, 2.6, 2.25, s.len - 5.4, 2.75, 0.05, 0.06, ''); g.use(C.gem); slab(g, s, 3.2, 3.2, 4.6, 5.1, 0.05, 0.06, ''); g.use(C.redDark); for (const u of [0.2, s.len - 0.95]) for (let k = 0; k < 4; k++) slab(g, s, u, 1.4 + k * 1.2, u + 0.75, 2.4 + k * 1.2, 0, 0.06, '');
  // desk of the porters, benches round the columns
  const d = Face.from(-585.5, 101.5, -580, 101.5); g.use(C.tile); slab(g, d, 0, FLOOR, d.len, 1.12, -0.7, 0); g.use(C.red); slab(g, d, 0, 0.5, d.len, 0.72, 0, 0.02, 'lr'); g.use(C.black); slab(g, d, -0.05, 1.12, d.len + 0.05, 1.17, -0.75, 0.05);
}
