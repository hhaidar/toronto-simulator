/**
 * What stands up out of the woods of the Don Valley and is seen from its rim: the lattice towers of the power line along the river with their wires (`power` in streets.json, tools/valley/power.ts), and the brick
 * chimney of the old Valley Brickworks with its name in white letters. Places after OpenStreetMap, shapes and heights read off photographs (docs/credits/landmarks.md).
 */
import type { Geo, V3 } from '../core/geo.ts';
import { defineMaterial, M } from '../core/materials.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { valleyAt } from '../shared/valley.ts';
import type { Column, Place } from './spans.ts';

const RUST = defineMaterial('marks.rust', { color: [0.215, 0.15, 0.115], rough: 0.85, metal: 0.2 }), GREY = defineMaterial('marks.grey', { color: [0.42, 0.43, 0.43], rough: 0.6, metal: 0.4 }), WIRE = defineMaterial('marks.wire', { color: [0.2, 0.2, 0.205], rough: 0.6 }), GLASS = defineMaterial('marks.insulator', { color: [0.3, 0.33, 0.33], rough: 0.3 });
const BRICK = defineMaterial('marks.brick', { color: [0.6, 0.46, 0.3], rough: 0.92, tex: 'brick_buff' }), SOOT = defineMaterial('marks.soot', { color: [0.33, 0.27, 0.21], rough: 0.95, tex: 'brick_buff' }), WHITE = defineMaterial('marks.white', { color: [0.74, 0.72, 0.66], rough: 0.85 });
/** Of a tower: its height, the height of each cross arm with the reach of its two ends, half its width at the foot. */
interface Kind { top: number; arms: readonly (readonly [y: number, out: number])[]; foot: number }
const TALL: Kind = { top: 32.5, arms: [[29.4, 3.7], [24.6, 6.1], [19.8, 4.8]], foot: 3.4 }, TALLER: Kind = { top: 42, arms: [[38, 4.6], [32, 7.4], [26, 6]], foot: 4.2 }, /** where the line passes below the viaduct */ LOW: Kind = { top: 19.5, arms: [[16.4, 5.2]], foot: 2.4 };
const STRING = 1.3, SAG = 0.028, /** So far above a road a wire has to stay. */ ROOM = 9.5;
/** A taller tower of the same make. */
const taller = (k: Kind, by: number): Kind => (by ? { top: k.top + by, arms: k.arms.map(([y, out]) => [y + by, out] as const), foot: k.foot + by * 0.06 } : k);
/** How much taller each tower has to be, so that the wires clear the streets that cross the valley high above its feet. */
function growth(p: readonly number[], feet: readonly number[], kind: Kind, edges: StreetsFile['edges']): number[] {
  const more = feet.map(() => 0), hang = kind.arms.at(-1)![0] - STRING; if (kind === LOW) return more;
  for (let i = 0; i + 1 < feet.length; i++) { const ax = p[i * 2]!, az = p[i * 2 + 1]!, bx = p[i * 2 + 2]! - ax, bz = p[i * 2 + 3]! - az, L = Math.hypot(bx, bz); let need = 0;
    for (const e of edges) for (let j = 0; j + 3 < e.pts.length; j += 2) { const cx = e.pts[j]! - ax, cz = e.pts[j + 1]! - az, dx = e.pts[j + 2]! - e.pts[j]!, dz = e.pts[j + 3]! - e.pts[j + 1]!, d = bx * dz - bz * dx; if (Math.abs(d) < 1e-9) continue; const t = (cx * dz - cz * dx) / d, q = (cx * bz - cz * bx) / d; if (t < 0 || t > 1 || q < 0 || q > 1) continue;
      const road = e.elev ? e.elev[j / 2]! + (e.elev[j / 2 + 1]! - e.elev[j / 2]!) * q : 0, a = feet[i]! + more[i]!, wire = a + (feet[i + 1]! + more[i + 1]! - a) * t + hang - 4 * SAG * L * t * (1 - t); if (wire > road - 6) need = Math.max(need, road + ROOM - wire); }
    more[i]! += need; more[i + 1]! += need; }
  return more;
}

export function valleyMarks(s: StreetsFile, at: Place, columns: Column[]): void { const done = new Set<string>(); for (const l of s.power ?? []) line(l, s.edges, at, columns, done); if ((s.power ?? []).length) chimney(at, columns); }

function line(l: NonNullable<StreetsFile['power']>[number], edges: StreetsFile['edges'], at: Place, columns: Column[], done: Set<string>): void {
  const n = l.pts.length / 2, kind = l.wires <= 3 ? LOW : l.high ? TALLER : TALL, x = (i: number): number => l.pts[i * 2]!, z = (i: number): number => l.pts[i * 2 + 1]!, feet = Array.from({ length: n }, (_, i) => valleyAt(x(i), z(i))), kinds = growth(l.pts, feet, kind, edges).map((by) => taller(kind, by));
  /** Across the line at tower i. */ const side = (i: number): [number, number] => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = x(b) - x(a), dz = z(b) - z(a), L = Math.hypot(dx, dz) || 1; return [-dz / L, dx / L]; };
  /** Where a wire hangs at tower i: arm and side, or the one on top. */ const hook = (i: number, a: number, e: number): V3 => { const [u, w] = side(i), arm = kinds[i]!.arms[a]; return arm ? [x(i) + u * arm[1] * e, feet[i]! + arm[0] - STRING, z(i) + w * arm[1] * e] : [x(i), feet[i]! + kinds[i]!.top, z(i)]; };
  for (let i = 0; i < n; i++) { const key = `${Math.round(x(i) / 4)},${Math.round(z(i) / 4)}`; if (done.has(key)) continue; done.add(key); /* (two lines may meet at one tower) */ const c = at(x(i), z(i)); tower(c.geo, x(i) - c.x, feet[i]!, z(i) - c.z, side(i), kinds[i]!, l.high ? GREY : RUST); columns.push([x(i), z(i), kinds[i]!.foot + 0.4]); }
  const runs: [number, number][] = [[-1, 0]]; kind.arms.forEach((_, a) => runs.push([a, -1], [a, 1])); if (kind === LOW) runs.push([0, 0]);
  for (let i = 0; i + 1 < n; i++) for (const [a, e] of runs) { const A = hook(i, a, e), B = hook(i + 1, a, e), L = Math.hypot(B[0] - A[0], B[2] - A[2]), k = Math.max(4, Math.round(L / 34)), p = (j: number): V3 => { const t = j / k; return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - 4 * SAG * L * t * (1 - t) * (a < 0 ? 0.7 : 1), A[2] + (B[2] - A[2]) * t]; }; for (let j = 0; j < k; j++) { const u = p(j), v = p(j + 1), c = at((u[0] + v[0]) / 2, (u[2] + v[2]) / 2); c.geo.use(WIRE).tube([[u[0] - c.x, u[1], u[2] - c.z], [v[0] - c.x, v[1], v[2] - c.z]], a < 0 ? 0.018 : 0.03, 3, false); } }
}
function tower(g: Geo, x: number, y: number, z: number, [ux, uz]: [number, number], k: Kind, steel: number): void {
  const waist = k.arms.at(-1)![0] - 1.6, half = (h: number): number => (h < waist ? k.foot + (1.05 - k.foot) * (h / waist) ** 0.86 : 1.05 + (0.5 - 1.05) * ((h - waist) / (k.top - 2.6 - waist))), P = (a: number, b: number, h: number): V3 => [x + ux * a - uz * b, y + h, z + uz * a + ux * b], CORNERS = [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const, bar = (a: V3, b: V3, r: number): void => { g.tube([a, b], r, 3, false); };
  g.use(M.concrete); for (const [a, b] of CORNERS) { const q = P(a * k.foot, b * k.foot, 0); g.cylinder([q[0], y - 2, q[2]], [q[0], y + 0.35, q[2]], 0.42, 0.36, 6, 'top'); }
  // four legs, crossed bars in each side, closer together towards the top
  g.use(steel); const head = k.top - 2.6, cuts = [0.2]; while (cuts.at(-1)! < head - 0.8) cuts.push(Math.min(head, cuts.at(-1)! + Math.max(2.5, half(cuts.at(-1)!) * 2 * 1.15)));
  for (let i = 0; i + 1 < cuts.length; i++) { const a = cuts[i]!, b = cuts[i + 1]!, p = half(a), q = half(b); CORNERS.forEach(([m, n], c) => { const [o, r] = CORNERS[(c + 1) % 4]!; bar(P(m * p, n * p, a), P(m * q, n * q, b), 0.095); bar(P(m * p, n * p, a), P(o * q, r * q, b), 0.045); bar(P(o * p, r * p, a), P(m * q, n * q, b), 0.045); bar(P(m * q, n * q, b), P(o * q, r * q, b), 0.045); }); }
  for (const [m, n] of CORNERS) bar(P(m * half(head), n * half(head), head), P(0, 0, k.top), 0.075);
  // the arms: two bars below, two that hold them from above, a string of insulators at the end
  for (const [h, out] of k.arms) for (const e of [-1, 1]) { const w = half(h), v = half(Math.min(head, h + 1.7)), tip = P(e * out, 0, h); for (const b of [-1, 1]) { bar(P(e * w, b * w, h), tip, 0.065); bar(P(e * v, b * v, Math.min(head, h + 1.7)), tip, 0.045); } g.use(GLASS).cylinder([tip[0], tip[1] - STRING, tip[2]], [tip[0], tip[1] - 0.12, tip[2]], 0.11, 0.11, 6, false).use(steel); }
  if (k === LOW) { const tip = P(0, 0, k.arms[0]![0]); g.use(GLASS).cylinder([tip[0], tip[1] - STRING, tip[2]], [tip[0], tip[1], tip[2]], 0.11, 0.11, 6, false); }
}

/** The square chimney, four metres wide at its foot and slimmer above, soot at its mouth; VALLEY runs down two of its sides. */
function chimney(at: Place, columns: Column[]): void {
  const X = -1898.9, Z = 614.9, H = 31.5, c = at(X, Z), g = c.geo, x = X - c.x, z = Z - c.z, y = valleyAt(X, Z), half = (h: number): number => 2 - 0.62 * (h / H), ring = (h: number, more = 0): V3[] => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [x + a! * (half(h) + more), y + h, z + b! * (half(h) + more)]);
  const shaft = (h0: number, h1: number, more = 0): void => { const a = ring(h0, more), b = ring(h1, more); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, L = 2 * half(h0); g.quad(a[i]!, a[j]!, b[j]!, b[i]!, [[0, h0], [L, h0], [L, h1], [0, h1]]); } };
  g.use(BRICK); shaft(-1.5, H - 1.6); shaft(-1.5, 2.2, 0.16); g.use(SOOT); shaft(H - 1.6, H, 0.1); for (const h of [H, H - 1.6]) { const o = ring(h, 0.1), i = ring(h, h === H ? -0.55 : 0); for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; if (h === H) g.quad(o[k]!, o[j]!, i[j]!, i[k]!); else g.quad(o[j]!, o[k]!, i[k]!, i[j]!); } } g.use(SOOT); { const i = ring(H - 0.6, -0.55); g.quad(i[0]!, i[1]!, i[2]!, i[3]!); }
  const WORD: Record<string, number[][]> = { V: [[-1, 1, 0, -1], [1, 1, 0, -1]], A: [[-1, -1, 0, 1], [1, -1, 0, 1], [-0.5, -0.2, 0.5, -0.2]], L: [[-0.8, 1, -0.8, -1], [-0.8, -1, 0.8, -1]], E: [[-0.8, 1, -0.8, -1], [-0.8, 1, 0.8, 1], [-0.8, 0, 0.6, 0], [-0.8, -1, 0.8, -1]], Y: [[-1, 1, 0, 0], [1, 1, 0, 0], [0, 0, 0, -1]] };
  g.use(WHITE); for (const face of [0, 1]) [...'VALLEY'].forEach((ch, i) => { const mid = H - 4 - i * 2.45; for (const [a, b, d, e] of WORD[ch] as [number, number, number, number][]) { const u0 = a * 0.62, v0 = mid + b * 0.85, u1 = d * 0.62, v1 = mid + e * 0.85, L = Math.hypot(u1 - u0, v1 - v0), nx = (-(v1 - v0) / L) * 0.14, ny = ((u1 - u0) / L) * 0.14, p = (u: number, v: number): V3 => (face ? [x + half(v) + 0.03, y + v, z - u] : [x + u, y + v, z + half(v) + 0.03]), q: V3[] = [p(u0 - nx, v0 - ny), p(u0 + nx, v0 + ny), p(u1 + nx, v1 + ny), p(u1 - nx, v1 - ny)]; if ((u0 - nx) * (v0 + ny) - (u0 + nx) * (v0 - ny) + (u0 + nx) * (v1 + ny) - (u1 + nx) * (v0 + ny) + (u1 + nx) * (v1 - ny) - (u1 - nx) * (v1 + ny) + (u1 - nx) * (v0 - ny) - (u0 - nx) * (v1 - ny) < 0) q.reverse(); g.quad(q[0]!, q[1]!, q[2]!, q[3]!); } });
  columns.push([X, Z, 2.7]);
}
