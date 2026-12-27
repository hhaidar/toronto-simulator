/**
 * Railways and trails of the Don Valley sheet (`tracks` in streets.json, made by tools/valley/tracks.ts): a bed of ballast with two rails, or a ribbon of asphalt, and what carries them over water and roads:
 * plate girders of black steel on tapered concrete piers under a railway, as at the Half-Mile Bridge, and a light deck with railings under a trail.
 */
import { defineMaterial, M } from '../core/materials.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { CURB_H } from '../shared/geo-ref.ts';
import { footing, valleyAt } from '../shared/valley.ts';
import { onBelleville, onRiverdale } from '../shared/spans.ts';
import type { Column, Place } from './spans.ts';

const IRON = defineMaterial('ways.iron', { color: [0.052, 0.046, 0.043], rough: 0.7 }), PIER = defineMaterial('ways.pier', { color: [0.56, 0.5, 0.4], rough: 0.92, tex: 'concrete_wall' }), RAILING = defineMaterial('ways.railing', { color: [0.13, 0.1, 0.075], rough: 0.65 });
/** Height of the rails over their bed; metres from one pier to the next; depth of the girders. */
const HEAD = 0.17, BAY = 33, DEEP = 2.5, /** as much air a road below keeps */ PASS = 4.4;
type Track = NonNullable<StreetsFile['tracks']>[number];

/** Its points with the direction to the right, metres along, and whether the ground lies well below. */
function laid(t: Track): { n: number; x: (i: number, o: number) => number; z: (i: number, o: number) => number; y: number[]; run: number[]; free: boolean[]; dir: (i: number) => [number, number] } {
  const p = t.pts, n = p.length / 2, dir = (i: number): [number, number] => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[b * 2]! - p[a * 2]!, dz = p[b * 2 + 1]! - p[a * 2 + 1]!, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; }, d = Array.from({ length: n }, (_, i) => dir(i)), run = [0]; for (let i = 1; i < n; i++) run.push(run[i - 1]! + Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!));
  const x = (i: number, o: number): number => p[i * 2]! - d[i]![1] * o, z = (i: number, o: number): number => p[i * 2 + 1]! + d[i]![0] * o;
  return { n, x, z, y: t.elev, run, dir: (i) => d[i]!, free: t.elev.map((y, i) => [-t.half, 0, t.half].every((o) => y - valleyAt(x(i, o), z(i, o)) > 1.1)) };
}

/** What is part of the ground: `v` takes a corner (x, y, z and the two numbers of its surface) and gives its number, `q` four of them. */
export function wayRibbons(s: StreetsFile, v: (x: number, y: number, z: number, a: number, b: number, what: 'track' | 'path' | 'side') => number, q: (a: number, b: number, c: number, d: number) => void): void {
  (s.tracks ?? []).forEach((t, k) => {
    const w = laid(t), rail = t.kind !== 'trail', lift = 0.01 + (k % 5) * 0.003;
    const band = (o0: number, y0: number | null, o1: number, y1: number | null, what: 'track' | 'path' | 'side', on: (i: number) => boolean = () => true): void => { let a = -1, b = -1; for (let i = 0; i < w.n; i++) {
      if (!on(i) && !(i && on(i - 1))) { a = -1; continue; } const corner = (o: number, y: number | null): number => { const x = w.x(i, o), z = w.z(i, o), low = Math.min(w.y[i]! - 0.3, valleyAt(x, z) + CURB_H - 0.15); return v(x, y === null ? (w.free[i] ? w.y[i]! - 0.42 : low) : w.y[i]! + y, z, what === 'track' ? k * 8 + o : x, what === 'track' ? w.run[i]! : z, what); }, c = corner(o0, y0), d = corner(o1, y1); if (a >= 0) q(a, b, d, c); a = c; b = d; } };
    band(-t.half, lift, t.half, lift, rail ? 'track' : 'path'); for (const e of [-1, 1]) { const out = e * (t.half + (rail ? 0.75 : 0.3)); if (e < 0) band(out, null, -t.half, lift, 'side'); else band(t.half, lift, out, null, 'side'); }
    if (rail) for (const c of [-0.7525, 0.7525]) { band(c - 0.036, HEAD, c + 0.036, HEAD, 'track'); band(c - 0.07, lift, c - 0.036, HEAD, 'track'); band(c + 0.036, HEAD, c + 0.07, lift, 'track'); }
  });
}

/** What carries them. `columns` takes the piers. */
export function wayBridges(s: StreetsFile, at: Place, columns: Column[]): void {
  // where a pier would stand on a road, or on a track that passes below
  const box = (p: readonly number[]): [number, number, number, number] => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]!); c = Math.max(c, p[i]!); b = Math.min(b, p[i + 1]!); d = Math.max(d, p[i + 1]!); } return [a - 14, b - 14, c + 14, d + 14]; };
  const lines = [...s.edges.map((e) => ({ p: e.pts, r: e.width / 2 + 2.6, t: null as Track | null, b: box(e.pts) })), ...(s.tracks ?? []).map((t) => ({ p: t.pts, r: t.half + 1.9, t, b: box(t.pts) }))];
  const busy = (x: number, z: number, y: number, own: Track): boolean => lines.some(({ p, r, t, b }) => { if (t === own || x < b[0] || x > b[2] || z < b[1] || z > b[3]) return false; for (let i = 2; i < p.length; i += 2) { const ax = p[i - 2]!, az = p[i - 1]!, dx = p[i]! - ax, dz = p[i + 1]! - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * k - x, az + dz * k - z) < r && (!t || t.elev[i / 2]! < y - 2)) return true; } return false; });
  /** Metres from the lowest road that crosses between i and j up to the bed of the track. */
  const room = (t: Track, w: ReturnType<typeof laid>, i: number, j: number): number => { let m = Infinity; for (const e of s.edges) { const p = e.pts; for (let k = 2; k < p.length; k += 2) for (let a = i; a < j; a++) { const x0 = w.x(a, 0), z0 = w.z(a, 0), dx = w.x(a + 1, 0) - x0, dz = w.z(a + 1, 0) - z0, ex = p[k]! - p[k - 2]!, ez = p[k + 1]! - p[k - 1]!, d = dx * ez - dz * ex; if (Math.abs(d) < 1e-6) continue; const qx = p[k - 2]! - x0, qz = p[k - 1]! - z0, u = (qx * ez - qz * ex) / d, v = (qx * dz - qz * dx) / d; if (u < 0 || u > 1 || v < 0 || v > 1) continue; const h = e.elev?.length ? e.elev[k / 2 - 1]! + (e.elev[k / 2]! - e.elev[k / 2 - 1]!) * v : 0, y = w.y[a]! + (w.y[a + 1]! - w.y[a]!) * u; if (y > h + 2) m = Math.min(m, y - h); } } return m; };
  for (const t of s.tracks ?? []) {
    const w = laid(t), rail = t.kind !== 'trail'; for (let i = 0; i + 1 < w.n; i++) {
      if (!w.free[i] && !w.free[i + 1]) continue; let j = i + 1; while (j + 1 < w.n && (w.free[j] || w.free[j + 1])) j++; const L = w.run[j]! - w.run[i]!, deep = !rail ? 0.55 : Math.max(0.7, Math.min(L > 24 ? DEEP : 1.25, room(t, w, i, j) - 0.38 - PASS)); if (rail && L < 140 && onBelleville((w.x(i, 0) + w.x(j, 0)) / 2, (w.z(i, 0) + w.z(j, 0)) / 2)) { i = j; continue; } // (a wall with arches: rail-arches.ts)
      // girders, piece by piece along the bend
      for (let k = i; k < j; k++) {
        const cx = (w.x(k, 0) + w.x(k + 1, 0)) / 2, cz = (w.z(k, 0) + w.z(k + 1, 0)) / 2, c = at(cx, cz), g = c.geo, P = (e: number, o: number, y: number): [number, number, number] => [w.x(k + e, o) - c.x, w.y[k + e]! + y, w.z(k + e, o) - c.z];
        g.use(rail ? IRON : RAILING); for (const o of rail ? [-1.05, 1.05] : [-t.half + 0.1, t.half - 0.1]) { const h = rail ? 0.16 : 0.12, top = -0.38, a = o - h, b = o + h; g.quad(P(0, a, top - deep), P(1, a, top - deep), P(1, a, top), P(0, a, top)); g.quad(P(1, b, top - deep), P(0, b, top - deep), P(0, b, top), P(1, b, top)); g.quad(P(0, b, top - deep), P(1, b, top - deep), P(1, a, top - deep), P(0, a, top - deep)); }
        const e = t.half + (rail ? 0.75 : 0.3); g.use(rail ? IRON : M.concrete).quad(P(0, e, -0.4), P(1, e, -0.4), P(1, -e, -0.4), P(0, -e, -0.4));
        if (rail) { g.use(IRON); for (const o of [-1.24, 1.24]) { const d = Math.sign(o) * 0.1; for (const f of [0, 0.5]) { const x = (a: number): number => w.x(k, a) + (w.x(k + 1, a) - w.x(k, a)) * f, z = (a: number): number => w.z(k, a) + (w.z(k + 1, a) - w.z(k, a)) * f, y = w.y[k]! + (w.y[k + 1]! - w.y[k]!) * f; g.box(x(o + d * 0.2) - c.x, y - 0.38 - deep / 2, z(o + d * 0.2) - c.z, 0.16, deep, 0.16, 'yY'); } } } else { // railings
          g.use(RAILING); for (const o of [-t.half - 0.12, t.half + 0.12]) { for (const y of [0.2, 0.55, 0.9, 1.3]) g.tube([P(0, o, y), P(1, o, y)], y > 1 ? 0.045 : 0.025, y > 1 ? 6 : 4, false); for (const f of [0, 0.25, 0.5, 0.75]) { const x = w.x(k, o) + (w.x(k + 1, o) - w.x(k, o)) * f - c.x, z = w.z(k, o) + (w.z(k + 1, o) - w.z(k, o)) * f - c.z, y = w.y[k]! + (w.y[k + 1]! - w.y[k]!) * f; g.box(x, y + 0.45, z, 0.07, 1.7, 0.07, 'yY'); } }
        }
      }
      if (!rail && onRiverdale(t.pts)) { i = j; continue; } // (its arches are in don-bridges.ts)
      // piers: evenly, but never on a road or on a track below; an abutment at either end
      const n = Math.max(1, Math.round(L / (rail ? BAY : 26))), spot = (m: number): { x: number; z: number; y: number; k: number } => { let k = i; while (k + 1 < j && w.run[k + 1]! < m) k++; const f = (m - w.run[k]!) / (w.run[k + 1]! - w.run[k]! || 1); return { x: w.x(k, 0) + (w.x(k + 1, 0) - w.x(k, 0)) * f, z: w.z(k, 0) + (w.z(k + 1, 0) - w.z(k, 0)) * f, y: w.y[k]! + (w.y[k + 1]! - w.y[k]!) * f, k }; };
      for (let b = 0; b <= n; b++) {
        const end = b === 0 || b === n; let m = w.run[i]! + (L * b) / n, p = spot(m); if (!end) { let ok = false; for (let off = 0; off <= 14 && !ok; off += 1) for (const g of off ? [-off, off] : [0]) { const q = spot(m + g); if (!busy(q.x, q.z, q.y, t)) { p = q; m += g; ok = true; break; } } if (!ok) continue; } else { const from = b ? w.run[j]! - 0.4 : w.run[i]! + 0.4; let ok = false; for (let off = 0; off <= 12 && !ok; off += 0.5) { const q = spot(from + (b ? -off : off)); if (!busy(q.x, q.z, q.y, t)) { p = q; ok = true; } } if (!ok) continue; }
        const [dx, dz] = w.dir(p.k), top = p.y - 0.38 - deep, wide = rail ? 2.1 : t.half, thick = rail ? 1.15 : 0.45, foot = Math.min(...[[0, 0], [wide, thick], [-wide, thick], [wide, -thick], [-wide, -thick]].map(([o, a]) => valleyAt(p.x - dz * o! + dx * a!, p.z + dx * o! + dz * a!))) - 1; if (top - foot < 0.4) continue;
        const c = at(p.x, p.z), g = c.geo.use(rail ? PIER : M.concrete), R = (y: number, k: number): [number, number, number][] => ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([o, a]) => [p.x - dz * o * wide * k + dx * a * thick * k - c.x, y, p.z + dx * o * wide * k + dz * a * thick * k - c.z]), tall = top - foot, block = (y0: number, k0: number, y1: number, k1: number): void => { const a = R(y0, k0), e = R(y1, k1); for (let u = 0; u < 4; u++) { const v = (u + 1) % 4; g.quad(a[u]!, a[v]!, e[v]!, e[u]!); } g.quad(e[3]!, e[2]!, e[1]!, e[0]!); };
        if (rail) { block(foot, 1 + tall * 0.018, top - 0.8, 1); block(top - 0.8, 1.14, top, 1.14); } else block(foot, 1, top, 1); if (footing(p.x, p.z) < -0.5 || tall > 2.5) columns.push([p.x, p.z, wide * 1.05]);
      }
      i = j;
    }
  }
}
