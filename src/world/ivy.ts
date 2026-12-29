/**
 * Where ivy grows on old brick: on walls away from the shops, from one to three places in the ground. A few stems carry it over the first metre,
 * then it branches, closes, and frays again towards its edge, where single shoots run ahead. Windows are cut free.
 */
import { north } from '../shared/northern.ts';
import { downtown } from '../shared/sheets.ts';
import type { Drape } from '../models/landmarks/campus-plan.ts';
import type { BuildingsFile } from '../shared/city-types.ts';
import { hash2, Rand, type Mask } from '../sim/util.ts';
import type { IvyWall } from '../models/landmarks/uoft-ivy.ts';

const STEP = 0.3, CELL = 0.33, ROW = 1024, SHARE = 0.075;
/** Fixes one piece to a wall that looks along `yaw`; `turn` is the way it grows, in radians from straight up, seen from the wall's own right-handed side. */
export type Stick = (kind: 'ivy' | 'ivyLoose' | 'ivyShoot' | 'ivyWood', x: number, y: number, z: number, yaw: number, size: number, turn: number) => void;

type Cell = { u: number; y: number; a: number }; type Put = (kind: Parameters<Stick>[0], u: number, y: number, size: number, turn: number) => void;
/** Leaves on every cell: closed inside, loose towards the edge, single shoots beyond it. */
function dress(cells: Map<number, Cell>, pane: (u: number, y: number, gap: number) => number, L: number, most: number, R: Rand, put: Put): void {
  for (const [id, c] of cells) {
    let m = 0, du = 0, dy = 0; for (let e = -1; e <= 1; e++) for (let k = -1; k <= 1; k++) if ((e || k) && cells.has(id + e * ROW + k)) { m++; du += e; dy += k; } const beside = pane(c.u, c.y, 0.4) !== 0;
    if (m >= 7) put('ivy', c.u, c.y, beside ? 0.72 : R.range(0.92, 1.1), R.range(-0.5, 0.5)); else if (m >= 3) put('ivyLoose', c.u, c.y, beside ? 0.72 : R.range(0.85, 1.1), R.range(-0.9, 0.9)); else put('ivyShoot', c.u, c.y - 0.1, R.range(0.8, 1.1), c.a);
    if (m < 7 && R.next() < 0.6) { const t = Math.max(-1.9, Math.min(1.9, Math.atan2(-du, -dy + 1.2) + R.range(-0.35, 0.35))), size = R.range(0.7, 1.15), u = c.u + Math.sin(t) * 0.16, y = c.y + Math.cos(t) * 0.16; if (u > 0.4 && u < L - 0.4 && y < most && [0.3, 0.7].every((o) => !pane(u + Math.sin(t) * o * size, y + Math.cos(t) * o * size, 0.02))) put('ivyShoot', u, y, size, t); }
  }
}

/** Ivy on walls of landmarks: the wall from `a` to `b`, seen from outside from left to right, and how high it stands there (metres along the wall, height); windows [u, y, width, height]. */
interface Green { a: readonly [number, number]; b: readonly [number, number]; low: number; line: readonly (readonly [number, number])[]; panes: readonly (readonly [number, number, number, number])[] }
const each = (n: number, from: number, step: number, y: number, w: number, h: number): [number, number, number, number][] => Array.from({ length: n }, (_, i) => [from + i * step, y, w, h]);
const GREEN: readonly Green[] = downtown([ // Pitman Hall, the corner to the court (photograph of 2025)
  { a: [658.5, -1226.3], b: [658.5, -1209.75], low: 0.1, line: [[2.2, 0.4], [3.4, 5.6], [5.6, 7.4], [8, 9.4], [10.6, 11.8], [13.2, 12.6], [15, 11.6], [16.5, 11.9]], panes: [...each(4, 1.475, 4, 1.4, 1.6, 1.5), ...each(6, 0.675, 2.75, 7.15, 1.45, 1.45), ...each(6, 0.675, 2.75, 9.93, 1.45, 1.45)] },
  { a: [658.5, -1209.75], b: [698.8, -1209.75], low: 5.8, line: [[0.05, 11.6], [1.4, 10.6], [2.4, 9.4], [3.6, 9.6], [4.8, 8.2], [6.3, 6.4]], panes: [...each(14, 1.55, 2.75, 7.15, 1.45, 1.45), ...each(14, 1.55, 2.75, 9.93, 1.45, 1.45)] },
]);
/** Hills and hollows between 0 and 1, one unit across: where a cover is thin. */
const soft = (x: number, y: number): number => { const i = Math.floor(x), j = Math.floor(y), s = x - i, t = y - j, u = s * s * (3 - 2 * s), v = t * t * (3 - 2 * t), h = (p: number, q: number): number => hash2(i + p + 4001, j + q + 71); return (h(0, 0) * (1 - u) + h(1, 0) * u) * (1 - v) + (h(0, 1) * (1 - u) + h(1, 1) * u) * v; };
export function greenWalls(R: Rand, stick: Stick): void {
  for (const { a, b, low, line, panes } of GREEN) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux, yaw = Math.atan2(-nx, -nz), cells = new Map<number, Cell>(), last = line[line.length - 1]!;
    const pane = (u: number, y: number, gap: number): number => { for (const [x, v, w, h] of panes) if (u > x - gap && u < x + w + gap && y > v - gap && y < v + h + gap) return u < x + w / 2 ? x - gap - u : x + w + gap - u; return 0; }, top = (u: number): number => { for (let i = 1; i < line.length; i++) { const [x0, y0] = line[i - 1]!, [x1, y1] = line[i]!; if (u >= x0 && u <= x1) return y0 + ((y1 - y0) * (u - x0)) / (x1 - x0); } return 0; };
    for (let i = Math.ceil(line[0]![0] / CELL); i * CELL < Math.min(last[0], L - 0.1); i++) for (let j = Math.ceil(low / CELL); j * CELL < 14; j++) { const u = i * CELL + R.range(-0.06, 0.06), y = j * CELL + R.range(-0.06, 0.06); if (y > top(u) - 0.9 * hash2(i, 61) - 0.3 || pane(u, y, 0.12) || soft(u * 0.62 + a[0], y * 0.5) > 0.46 + 0.17 * (top(u) - y)) continue; if (low > 1 && y < low + 0.8 * hash2(i, 67)) continue; cells.set(i * ROW + j, { u, y, a: R.range(-0.4, 0.4) }); }
    dress(cells, pane, L, 14, R, (kind, u, y, size, turn) => stick(kind, a[0] + ux * u + nx * 0.03, y - 0.15, a[1] + uz * u + nz * 0.03, yaw, size, -turn));
  }
}

/** Old walls of the landmarks, covered on purpose: closed in the middle, loose along the edge and beside the windows, with shoots that run on. */
export function drape(plots: readonly Drape[], stick: Stick): void {
  for (const [k, p] of plots.entries()) {
    const L = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), ux = (p.b[0] - p.a[0]) / L, uz = (p.b[1] - p.a[1]) / L, nx = -uz, nz = ux, yaw = Math.atan2(-nx, -nz), D = 0.46;
    const top = (u: number): number => { let i = 0; while (i + 2 < p.top.length && u > p.top[i + 1]![0]) i++; const a = p.top[i]!, b = p.top[i + 1]!, t = Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * t; };
    /** Metres to the next edge or window; below 0 it is outside. */
    const free = (u: number, y: number): number => { let m = Math.min(u - p.u0, p.u1 - u, top(u) - y); for (const [c, w, v0, v1] of p.panes) m = Math.min(m, Math.max(Math.abs(u - c) - w / 2, v0 - y, y - v1)); return m; };
    const put = (kind: Parameters<Stick>[0], u: number, y: number, size: number, turn: number): void => stick(kind, p.a[0] + ux * u + nx * 0.012, y, p.a[1] + uz * u + nz * 0.012, yaw, size, turn);
    for (let j = 0; j * D < 16; j++) for (let i = 0; i * D < p.u1 - p.u0; i++) {
      const r = (n: number): number => hash2(k * 911 + i * 31 + n, j * 17 + n * 7), u = p.u0 + (i + 0.5 + (r(1) - 0.5) * 0.5) * D, y = 0.22 + (j + (r(2) - 0.5) * 0.5) * D, m = free(u, y); if (m < 0.06) continue;
      if (j < 3 && r(3) < 0.5) put('ivyWood', u, y, 1, (r(4) - 0.5) * 0.5);
      if (m > 0.3) put('ivy', u, y, 0.95 + 0.25 * r(5), r(6) - 0.5); else put('ivyLoose', u, y, 0.75 + 0.2 * r(5), (r(6) - 0.5) * 1.6);
      if (top(u) - y < 0.75 && u - p.u0 > 0.4 && p.u1 - u > 0.4 && r(7) < 0.75) put('ivyShoot', u, y + 0.3, 0.8 + 0.5 * r(8), (r(9) - 0.5) * 1.1);
    }
  }
}

export function climb(b: BuildingsFile, solid: Mask, R: Rand, stick: Stick): void {
  for (const q of b.buildings) {
    const house = q.style === 10; if ((!house && q.style !== 7) || q.y0 > 0.5 || q.y1 < 5 || hash2(q.seed, 41) > SHARE) continue; const r = q.outer, n = r.length / 2; let a2 = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; a2 += r[i * 2]! * r[j * 2 + 1]! - r[j * 2]! * r[i * 2 + 1]!; } const ccw = a2 > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      if (q.frontage.includes(i)) continue; const j = (i + 1) % n, ax = r[i * 2]!, az = r[i * 2 + 1]!, dx = r[j * 2]! - ax, dz = r[j * 2 + 1]! - az, L = Math.hypot(dx, dz); if (L < 4) continue; const ux = dx / L, uz = dz / L, nx = uz * ccw, nz = -ux * ccw; if ([1.5, 4].some((o) => solid.at(ax + ux * L * 0.5 + nx * o, az + uz * L * 0.5 + nz * o))) continue;
      // the windows as src/render/wgsl/facade.wgsl draws them; without shops the ground floor has none. How far to step aside from one, 0 = no window near
      const bw = L / Math.max(1, Math.round(L / q.bayW)), w = Math.min(bw * (house ? 0.42 : 0.52), house ? 1.05 : 1.15), F = q.floorH, low = house ? 0.75 : 0.62, high = F - (house ? 0.5 : 0.62), pane = (u: number, y: number, gap: number): number => { const v = y - q.groundH; if (v < -gap) return 0; const h = v - Math.floor(v / F) * F; if (h < low - gap || h > high + gap) return 0; const m = (((u % bw) + bw) % bw) - bw / 2, d = w / 2 + gap - Math.abs(m); return d > 0 ? (m < 0 ? -d : d) : 0; };
      const top = Math.min(q.y1 - 0.6, 4.5 + 6.5 * hash2(q.seed + i, 43)), broad = Math.min(L * 0.55, 2 + 4.5 * hash2(q.seed + i, 53)), root = L * (0.2 + 0.6 * hash2(q.seed + i, 47)), yaw = Math.atan2(-nx, -nz), put = (kind: Parameters<Stick>[0], u: number, y: number, size: number, turn: number): void => stick(kind, ax + ux * u + nx * 0.012, y, az + uz * u + nz * 0.012, yaw, size, turn * ccw);
      cover({ L, top, broad, root, y1: q.y1, seed: i, pane, put }, R);
    }
  }
}

/** One wall for the ivy: length, how high and how broad it grows, where the middle of its roots is, top of the wall; `pane` says how far to step aside from a window, 0 = none near. */
interface Wall { L: number; top: number; broad: number; root: number; y1: number; seed: number; pane: (u: number, y: number, gap: number) => number; put: (kind: Parameters<Stick>[0], u: number, y: number, size: number, turn: number) => void }
function cover({ L, top, broad, root, y1, seed, pane, put }: Wall, R: Rand): void {
  const path: { u: number; y: number; a: number }[] = [], cells = new Map<number, { u: number; y: number; a: number }>();
  const grow = (u: number, y: number, a: number, goal: number, wood: boolean): void => { while (y < goal) {
    const aside = pane(u, y, 0.24); if (aside) { u += aside; a *= 0.3; } if (u < 0.35 || u > L - 0.35) return; if (wood && y < 1.5) put('ivyWood', u + Math.sin(a) * STEP * 0.5, y + Math.cos(a) * STEP * 0.5, 1, a);
    path.push({ u, y, a }); if (y > 0.85 + 0.35 * hash2(Math.round(u * 4), seed)) { const id = Math.round(u / CELL) * ROW + Math.round(y / CELL); if (!cells.has(id)) cells.set(id, { u, y, a }); } const b = a; a = y < 0.6 ? a : a * 0.84 + R.range(-0.5, 0.5); u += Math.sin(b) * STEP; y += Math.max(0.07, Math.cos(b) * STEP);
  } };
  const roots = Math.max(1, Math.round(broad / 2.2)); for (let k = 0; k < roots; k++) { const at = root + (k - (roots - 1) / 2) * 1.9 + R.range(-0.7, 0.7), m = 1 + R.int(3), lean = R.range(-0.3, 0.3); for (let e = 0; e < m; e++) grow(at + (e - 1) * 0.07, 0.0, lean + (m > 1 ? e / (m - 1) - 0.5 : 0) * R.range(0.35, 0.8) + R.range(-0.12, 0.12), top * R.range(0.6, 1), true); }
  for (let k = Math.round(broad * 6); k > 0 && path.length; k--) { const p = path[R.int(path.length)]!, o = path[R.int(path.length)]!, s = p.y < o.y ? p : o; if (s.y < 0.8) continue; grow(s.u, s.y, s.a + (R.next() < 0.5 ? -1 : 1) * R.range(0.4, 1.4), s.y + (top - s.y) * R.next() ** 0.8, false); }
  // gaps inside close, twice
  for (let pass = 0; pass < 2; pass++) { const more: [number, { u: number; y: number; a: number }][] = []; for (const id of cells.keys()) for (let e = -1; e <= 1; e++) for (let k = -1; k <= 1; k++) { const at = id + e * ROW + k; if (cells.has(at) || more.some((o) => o[0] === at)) continue; let m = 0; for (let f = -1; f <= 1; f++) for (let h = -1; h <= 1; h++) if ((f || h) && cells.has(at + f * ROW + h)) m++; const u = Math.floor(at / ROW) * CELL, y = (at % ROW) * CELL; if (m >= 5 && y > 1 && u > 0.35 && u < L - 0.35 && !pane(u, y, 0.2)) more.push([at, { u: u + R.range(-0.08, 0.08), y: y + R.range(-0.08, 0.08), a: 0 }]); } for (const [at, c] of more) cells.set(at, c); }
  for (const [id, c] of cells) {
    let m = 0, du = 0, dy = 0; for (let e = -1; e <= 1; e++) for (let k = -1; k <= 1; k++) if ((e || k) && cells.has(id + e * ROW + k)) { m++; du += e; dy += k; } const beside = pane(c.u, c.y, 0.4) !== 0;
    if (m >= 7) put('ivy', c.u, c.y, beside ? 0.72 : R.range(0.92, 1.1), R.range(-0.5, 0.5)); else if (m >= 3) put('ivyLoose', c.u, c.y, beside ? 0.72 : R.range(0.85, 1.1), R.range(-0.9, 0.9)); else put('ivyShoot', c.u, c.y - 0.1, R.range(0.8, 1.1), c.a);
    if (m < 7 && R.next() < 0.6) { const t = Math.max(-1.9, Math.min(1.9, Math.atan2(-du, -dy + 1.2) + R.range(-0.35, 0.35))), size = R.range(0.7, 1.15), u = c.u + Math.sin(t) * 0.16, y = c.y + Math.cos(t) * 0.16; if (u > 0.4 && u < L - 0.4 && y < y1 - 1 && [0.3, 0.7].every((o) => !pane(u + Math.sin(t) * o * size, y + Math.cos(t) * o * size, 0.02))) put('ivyShoot', u, y, size, t); }
  }
}

/** A wall of the northern map on this one. */
export const ivyMoved = (w: IvyWall): IvyWall => ({ ...w, ...(w.line && { line: [...north(w.line[0], w.line[1]), ...north(w.line[2], w.line[3])] as const }), ...(w.arc && { arc: [...north(w.arc[0], w.arc[1]), w.arc[2], w.arc[3]] as const }) });
/** Ivy on the walls of landmarks, where photographs show it. */
export function climbLandmarks(walls: readonly IvyWall[], stick: Stick): void {
  walls.forEach((w, i) => {
    const at = w.arc ? (u: number): [number, number, number, number] => { const [x, z, r, a0] = w.arc!, a = (a0 * Math.PI) / 180 + u / r, c = Math.cos(a), s = -Math.sin(a); return [x + c * r, z + s * r, c, s]; } : (u: number): [number, number, number, number] => { const [ax, az, bx, bz] = w.line!, l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l; return [ax + dx * u, az + dz * u, -dz, dx]; };
    const pane = (u: number, y: number, gap: number): number => { for (const [u0, v0, u1, v1] of w.free) { if (y < v0 - gap || y > v1 + gap) continue; const m = u - (u0 + u1) / 2, d = (u1 - u0) / 2 + gap - Math.abs(m); if (d > 0) return m < 0 ? -d : d; } return 0; };
    for (const [k, [root, broad, top]] of w.grows.entries()) cover({ L: w.long, top, broad, root, y1: w.high, seed: i * 7 + k, pane, put: (kind, u, y, size, turn) => { const [x, z, nx, nz] = at(u); stick(kind, x + nx * 0.02, y, z + nz * 0.02, Math.atan2(-nx, -nz), size, -turn); } }, new Rand(4000 + i * 10 + k));
  });
}
