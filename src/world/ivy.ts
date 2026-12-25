/**
 * Where ivy grows on old brick: on walls away from the shops, from one to three places in the ground. A few stems carry it over the first metre,
 * then it branches, closes, and frays again towards its edge, where single shoots run ahead. Windows are cut free.
 */
import type { BuildingsFile } from '../shared/city-types.ts';
import { hash2, type Mask, type Rand } from '../sim/util.ts';

const STEP = 0.3, CELL = 0.33, ROW = 1024, SHARE = 0.075;
/** Fixes one piece to a wall that looks along `yaw`; `turn` is the way it grows, in radians from straight up, seen from the wall's own right-handed side. */
export type Stick = (kind: 'ivy' | 'ivyLoose' | 'ivyShoot' | 'ivyWood', x: number, y: number, z: number, yaw: number, size: number, turn: number) => void;

export function climb(b: BuildingsFile, solid: Mask, R: Rand, stick: Stick): void {
  for (const q of b.buildings) {
    const house = q.style === 10; if ((!house && q.style !== 7) || q.y0 > 0.5 || q.y1 < 5 || hash2(q.seed, 41) > SHARE) continue; const r = q.outer, n = r.length / 2; let a2 = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; a2 += r[i * 2]! * r[j * 2 + 1]! - r[j * 2]! * r[i * 2 + 1]!; } const ccw = a2 > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      if (q.frontage.includes(i)) continue; const j = (i + 1) % n, ax = r[i * 2]!, az = r[i * 2 + 1]!, dx = r[j * 2]! - ax, dz = r[j * 2 + 1]! - az, L = Math.hypot(dx, dz); if (L < 4) continue; const ux = dx / L, uz = dz / L, nx = uz * ccw, nz = -ux * ccw; if ([1.5, 4].some((o) => solid.at(ax + ux * L * 0.5 + nx * o, az + uz * L * 0.5 + nz * o))) continue;
      // the windows as src/render/wgsl/facade.wgsl draws them; without shops the ground floor has none. How far to step aside from one, 0 = no window near
      const bw = L / Math.max(1, Math.round(L / q.bayW)), w = Math.min(bw * (house ? 0.42 : 0.52), house ? 1.05 : 1.15), F = q.floorH, low = house ? 0.75 : 0.62, high = F - (house ? 0.5 : 0.62), pane = (u: number, y: number, gap: number): number => { const v = y - q.groundH; if (v < -gap) return 0; const h = v - Math.floor(v / F) * F; if (h < low - gap || h > high + gap) return 0; const m = (((u % bw) + bw) % bw) - bw / 2, d = w / 2 + gap - Math.abs(m); return d > 0 ? (m < 0 ? -d : d) : 0; };
      const top = Math.min(q.y1 - 0.6, 4.5 + 6.5 * hash2(q.seed + i, 43)), broad = Math.min(L * 0.55, 2 + 4.5 * hash2(q.seed + i, 53)), root = L * (0.2 + 0.6 * hash2(q.seed + i, 47)), yaw = Math.atan2(-nx, -nz), put = (kind: Parameters<Stick>[0], u: number, y: number, size: number, turn: number): void => stick(kind, ax + ux * u + nx * 0.012, y, az + uz * u + nz * 0.012, yaw, size, turn * ccw);
      const path: { u: number; y: number; a: number }[] = [], cells = new Map<number, { u: number; y: number; a: number }>();
      const grow = (u: number, y: number, a: number, goal: number, wood: boolean): void => { while (y < goal) {
        const aside = pane(u, y, 0.24); if (aside) { u += aside; a *= 0.3; } if (u < 0.35 || u > L - 0.35) return; if (wood && y < 1.5) put('ivyWood', u + Math.sin(a) * STEP * 0.5, y + Math.cos(a) * STEP * 0.5, 1, a);
        path.push({ u, y, a }); if (y > 0.85 + 0.35 * hash2(Math.round(u * 4), i)) { const id = Math.round(u / CELL) * ROW + Math.round(y / CELL); if (!cells.has(id)) cells.set(id, { u, y, a }); } const b = a; a = y < 0.6 ? a : a * 0.84 + R.range(-0.5, 0.5); u += Math.sin(b) * STEP; y += Math.max(0.07, Math.cos(b) * STEP);
      } };
      const roots = Math.max(1, Math.round(broad / 2.2)); for (let k = 0; k < roots; k++) { const at = root + (k - (roots - 1) / 2) * 1.9 + R.range(-0.7, 0.7), m = 1 + R.int(3), lean = R.range(-0.3, 0.3); for (let e = 0; e < m; e++) grow(at + (e - 1) * 0.07, 0.0, lean + (m > 1 ? e / (m - 1) - 0.5 : 0) * R.range(0.35, 0.8) + R.range(-0.12, 0.12), top * R.range(0.6, 1), true); }
      for (let k = Math.round(broad * 6); k > 0 && path.length; k--) { const p = path[R.int(path.length)]!, o = path[R.int(path.length)]!, s = p.y < o.y ? p : o; if (s.y < 0.8) continue; grow(s.u, s.y, s.a + (R.next() < 0.5 ? -1 : 1) * R.range(0.4, 1.4), s.y + (top - s.y) * R.next() ** 0.8, false); }
      // gaps inside close, twice
      for (let pass = 0; pass < 2; pass++) { const more: [number, { u: number; y: number; a: number }][] = []; for (const id of cells.keys()) for (let e = -1; e <= 1; e++) for (let k = -1; k <= 1; k++) { const at = id + e * ROW + k; if (cells.has(at) || more.some((o) => o[0] === at)) continue; let m = 0; for (let f = -1; f <= 1; f++) for (let h = -1; h <= 1; h++) if ((f || h) && cells.has(at + f * ROW + h)) m++; const u = Math.floor(at / ROW) * CELL, y = (at % ROW) * CELL; if (m >= 5 && y > 1 && u > 0.35 && u < L - 0.35 && !pane(u, y, 0.2)) more.push([at, { u: u + R.range(-0.08, 0.08), y: y + R.range(-0.08, 0.08), a: 0 }]); } for (const [at, c] of more) cells.set(at, c); }
      for (const [id, c] of cells) {
        let m = 0, du = 0, dy = 0; for (let e = -1; e <= 1; e++) for (let k = -1; k <= 1; k++) if ((e || k) && cells.has(id + e * ROW + k)) { m++; du += e; dy += k; } const beside = pane(c.u, c.y, 0.4) !== 0;
        if (m >= 7) put('ivy', c.u, c.y, beside ? 0.72 : R.range(0.92, 1.1), R.range(-0.5, 0.5)); else if (m >= 3) put('ivyLoose', c.u, c.y, beside ? 0.72 : R.range(0.85, 1.1), R.range(-0.9, 0.9)); else put('ivyShoot', c.u, c.y - 0.1, R.range(0.8, 1.1), c.a);
        if (m < 7 && R.next() < 0.6) { const t = Math.max(-1.9, Math.min(1.9, Math.atan2(-du, -dy + 1.2) + R.range(-0.35, 0.35))), size = R.range(0.7, 1.15), u = c.u + Math.sin(t) * 0.16, y = c.y + Math.cos(t) * 0.16; if (u > 0.4 && u < L - 0.4 && y < q.y1 - 1 && [0.3, 0.7].every((o) => !pane(u + Math.sin(t) * o * size, y + Math.cos(t) * o * size, 0.02))) put('ivyShoot', u, y, size, t); }
      }
    }
  }
}
