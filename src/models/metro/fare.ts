/** Where one pays: rows of gates from wall to wall with the booth of the collector, and what stands and hangs in the halls behind them. */
import { Geo } from '../../core/geo.ts';
import { S, surface } from '../../world/metro-surfaces.ts';
import { posterArt } from './art.ts';
import { bins3, facing, poster, put, rectOn } from './parts.ts';
import { Face, line, pipe, plate, Site, type V2 } from './kit.ts';
import { clearTo } from './dress.ts';
import { gates } from './hall.ts';

/** Slats of a blind that is let down behind glass. */ const BLIND = surface('booth.blind', { color: [0.6, 0.59, 0.54], rough: 0.07, pattern: { kind: 'tiles', w: 1000, h: 0.05, joint: 0.006, jointColor: [0.2, 0.2, 0.19], tone: 0.02 } });
const W = 2.2, D = 1.6;

/** The booth in which somebody sold tokens once. It is closed: blinds down, a notice at the window. Origin: floor, middle; the counter looks to +Z. */
function booth(): Geo {
  const g = new Geo(), x = W / 2, z = D / 2; g.use(S.steelBlack).box(0, 0.05, 0, W - 0.06, 0.1, D - 0.06, 'yY'); g.use(S.stainless).bevelBox(0, 0.55, 0, W, 0.9, D, 0.02); g.use(S.glossBlack).bevelBox(0, 1.02, 0, W + 0.12, 0.05, D + 0.12, 0.012); g.use(S.steelBlack);
  for (const e of [-1, 1]) for (const k of [-1, 1]) g.box(e * (x - 0.04), 1.57, k * (z - 0.04), 0.08, 1.06, 0.08, 'yY'); for (const e of [-1, 1]) { g.box(e * 0.4, 1.57, z - 0.03, 0.05, 1.06, 0.05, 'yY'); g.box(e * 0.4, 1.57, -z + 0.03, 0.05, 1.06, 0.05, 'yY'); g.box(e * (x - 0.03), 1.57, 0, 0.05, 1.06, 0.05, 'yY'); }
  const sides = [new Face([-x, 0, z - 0.035], 1, 0, W), new Face([x, 0, -z + 0.035], -1, 0, W), new Face([x - 0.035, 0, z], 0, -1, D), new Face([-x + 0.035, 0, -z], 0, 1, D)]; for (const f of sides) rectOn(g, f, BLIND, 0.06, 1.045, f.len - 0.06, 2.1, 0);
  g.use(S.steelBlack).bevelBox(0, 2.27, 0, W + 0.1, 0.36, D + 0.1, 0.015); for (const [f, w] of [[new Face([-x, 0, z + 0.05], 1, 0, W), W], [new Face([x, 0, -z - 0.05], -1, 0, W), W]] as const) line(g, f, 'sans', 'Collector', w / 2, 2.22, 0.13, S.signWhite, { d: 0.002 });
  // counter: a tray under the window, a grille to speak through, a notice
  const f = new Face([0, 0, z - 0.03], 1, 0, 1); g.use(S.stainless).box(0, 1.06, z + 0.02, 0.34, 0.025, 0.2, 'Y'); plate(g.use(S.mesh), f, Array.from({ length: 20 }, (_, i) => [Math.cos((i / 20) * Math.PI * 2) * 0.085, 1.45 + Math.sin((i / 20) * Math.PI * 2) * 0.085] as V2), [], 0.004);
  rectOn(g, f, S.signWhite, 0.5, 1.4, 0.95, 1.72, 0.005); line(g, f, 'sans', 'Booth closed', 0.725, 1.61, 0.05, S.red, { d: 0.006 }); line(g, f, 'sans', 'Please tap your card', 0.725, 1.53, 0.026, S.black, { d: 0.006 }); line(g, f, 'sans', 'at the gates', 0.725, 1.485, 0.026, S.black, { d: 0.006 }); return g;
}
function boothAt(site: Site, x: number, z: number, y: number, yaw: number): void {
  put(site, booth(), x, y, z, yaw, 'h', 80); const c = Math.cos(yaw), s = Math.sin(yaw), turned = Math.abs(s) > 0.7; site.rays.use(S.stainless).box(x, y + 0.52, z, turned ? D : W, 1.04, turned ? W : D, 'y'); site.rays.use(BLIND).box(x, y + 1.57, z, turned ? D : W, 1.06, turned ? W : D, 'yY'); site.rays.use(S.steelBlack).box(x, y + 2.27, z, turned ? D : W, 0.36, turned ? W : D);
  for (const k of [-0.42, 0.42]) site.blocks.push({ x: x + s * k - c * 0.7, z: z + c * k + s * 0.7, x1: x + s * k + c * 0.7, z1: z + c * k - s * 0.7, r: 0.42, y0: y, y1: y + 2.45 }); site.marks.push({ x, z, r: 1.6 });
}
/** Rods of steel between posts, from one place to another: one sees through. */
function fence(site: Site, x0: number, z0: number, x1: number, z1: number, y: number): void {
  const L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.12) return; const ux = (x1 - x0) / L, uz = (z1 - z0) / L, n = Math.max(1, Math.round(L / 1.4)), p = L / n;
  const m = Math.max(2, Math.round(p / 0.115)); for (let i = 0; i < n; i++) for (let k = 1; k < m; k++) { const a = (i + k / m) * p, x = x0 + ux * a, z = z0 + uz * a; pipe(site.g(z, 'h', 34).use(S.stainless), [x, y + 0.1, z], [x, y + 1.06, z], 0.007, 5); }
  for (let i = 0; i <= n; i++) { const x = x0 + ux * i * p, z = z0 + uz * i * p; pipe(site.g(z, 'h', 70).use(S.stainless), [x, y, z], [x, y + 1.06, z], 0.024, 8); } pipe(site.g((z0 + z1) / 2, 'h', 70).use(S.stainless), [x0, y + 1.07, z0], [x1, y + 1.07, z1], 0.024, 8); pipe(site.g((z0 + z1) / 2, 'h', 70).use(S.stainless), [x0, y + 0.1, z0], [x1, y + 0.1, z1], 0.012, 6);
  site.blocks.push({ x: x0, z: z0, x1, z1, r: 0.05, y0: y, y1: y + 1.1 });
}
/** Across a wide hall: gates in front of the stair, the booth next to them, a railing on both sides up to the walls. */
export function fareLine(site: Site, x: number, z: number, yaw: number, y: number): void {
  const ux = Math.cos(yaw), uz = -Math.sin(yaw), a = clearTo(site, x, z, -ux, -uz, y), b = clearTo(site, x, z, ux, uz, y), w = Math.min(5.5, a + b), e = b > a ? 1 : -1, far = Math.max(a, b), near = Math.min(a, b), m = Math.min(0, near - w / 2) * -e; // (moved off the nearer wall)
  gates(site, x + ux * m, z + uz * m, w, yaw, y); const at = (o: number): [number, number] => [x + ux * o * e, z + uz * o * e], g = m * e + w / 2, room = far - g > W + 0.1; if (room) boothAt(site, ...at(g + W / 2 + 0.04), y, yaw);
  if (near > w / 2 - m * e) fence(site, ...at(-near), ...at(m * e - w / 2), y); const from = g + (room ? W + 0.08 : 0); if (far > from) fence(site, ...at(from), ...at(far), y);
}

/** Bins behind the gates, posters on long walls, a booth where none stands yet. Comes last: everything else is in its place. */
export function dressHall(site: Site, y: number): void {
  const near = (x: number, z: number, r: number) => site.blocks.some((b) => { if (b.y1 < y + 0.2 || b.y0 > y + 1.6) return false; const dx = (b.x1 ?? b.x) - b.x, dz = (b.z1 ?? b.z) - b.z, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((x - b.x) * dx + (z - b.z) * dz) / l)) : 0; return Math.hypot(b.x + dx * t - x, b.z + dz * t - z) < b.r + r; });
  const stair = (x: number, z: number, r: number) => site.flights.some((q) => { const a = q.p(q.f.kind === 'street' ? q.run : 0, 0, 0); return Math.hypot(a[0] - x, a[2] - z) < r; });
  const walls = site.walls.filter((w) => w.kind === 0 && Math.abs(w.y0 - y) < 0.01 && w.f.len > 2).map((w) => new Face([w.f.o[0], y, w.f.o[2]], w.f.ux, w.f.uz, w.f.len));
  /** Is there a stretch of wall, `half` to each side of u, with `deep` metres of floor in front of it? */
  const free = (f: Face, u: number, half: number, deep: number): boolean => { if (u < half + 0.12 || u > f.len - half - 0.12) return false; const m = f.p(u, 0, 0); if (site.marks.some((q) => Math.hypot(q.x - m[0], q.z - m[2]) < q.r + half)) return false; for (const k of [-half, 0, half]) { const p = f.p(u + k, 0, 0.06); if (clearTo(site, p[0], p[2], f.nx, f.nz, y) < deep) return false; for (let d = 0.3; d < Math.min(deep, 2); d += 0.4) { const q = f.p(u + k, 0, d); if (near(q[0], q[2], 0.2)) return false; } } return true; };
  /** The place of that kind next to a row of gates, not nearer than `from`. */
  const by = (q: { x: number; z: number }, half: number, deep: number, from: number, to: number, stairs: number): { f: Face; u: number } | null => { let best = null, d = to; for (const f of walls) for (let u = half + 0.2; u < f.len - half; u += 0.25) { const p = f.p(u, 0, 0.5), e = Math.hypot(p[0] - q.x, p[2] - q.z); if (e < from || e >= d || stair(p[0], p[2], stairs) || !free(f, u, half, deep)) continue; d = e; best = { f, u }; } return best; };
  if (!site.marks.some((m) => m.r === 1.6)) { let best: { f: Face; u: number } | null = null, d = 1e9; for (const q of site.gates) { const p = by(q, 1.3, D + 2.7, 2.4, 40, 3); if (!p) continue; const a = p.f.p(p.u, 0, 0), e = Math.hypot(a[0] - q.x, a[2] - q.z); if (e < d) { d = e; best = p; } } if (best) { const a = best.f.p(best.u, 0, D / 2 + 0.14); boothAt(site, a[0], a[2], y, facing(best.f)); } }
  for (const q of site.gates) { const p = by(q, 0.58, 2.9, 1.7, 12, 2.2); if (!p) continue; const a = p.f.p(p.u, 0, 0), c = p.f.p(p.u, 0, 0.24); put(site, bins3(), a[0], y, a[2], facing(p.f), 'h', 45); site.rays.use(S.stainless).box(c[0], y + 0.52, c[2], Math.abs(p.f.ux) > 0.7 ? 1.02 : 0.44, 1.04, Math.abs(p.f.ux) > 0.7 ? 0.44 : 1.02, 'y'); site.blocks.push({ x: c[0] - p.f.ux * 0.28, z: c[2] - p.f.uz * 0.28, x1: c[0] + p.f.ux * 0.28, z1: c[2] + p.f.uz * 0.28, r: 0.23, y0: y, y1: y + 1.15 }); site.marks.push({ x: a[0], z: a[2], r: 0.75 }); }
  let k = Math.round(site.st.x) & 7, n = 0; for (const f of [...walls].sort((a, b) => b.len - a.len)) for (let u = 0.9; u < f.len - 0.5 && n < 16; u += 0.25) { if (!free(f, u, 0.42, 1.6)) continue; const p = f.p(u, 0, 0); poster(site.g(p[2], 'h', 40), f, u - 0.35, 0.95, 0.7, 1.056, posterArt[k++ % posterArt.length]!); site.marks.push({ x: p[0], z: p[2], r: 0.12 }); n++; u += n % 2 ? 0.75 : 5.5; }
}
