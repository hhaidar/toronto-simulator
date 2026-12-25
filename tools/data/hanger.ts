/**
 * Hangs stacks of sheets for traffic and parking on whatever stands closest to where they belong: signal, lamp, post of a street name, a post that
 * is there already, and only then a post of its own; never over a road, in the way of a streetcar, in a wall or before another sign.
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { CURB_H } from '../../src/shared/geo-ref.ts';
import { armY, plateSize, type Plate } from '../../src/world/roadsigns-types.ts';
import type { Corridor } from './extras/corridor.ts';
import { yawOf, type Site } from './extras/site.ts';
import { PointGrid, r2, r3 } from './streets-geom.ts';

export type V2 = [number, number];
export const TRAFFIC_POST = 'traffic_post';
/** What roadsigns.ts knows: upright things (radius, from, to, whose), plates that hang (from, to, heights), poles, corners. */
export interface Hanging {
  site: Site; way: Corridor; things: PointGrid<[r: number, y0: number, y1: number, of: string]>; hung: [ax: number, az: number, bx: number, bz: number, y0: number, y1: number][]; apart(p: readonly number[], q: readonly number[]): number;
  /** posts of the names, x and z */ namePosts: V2[]; posts: StreetsFile['furniture']; lamps: number[]; wooden: ReadonlySet<number>; poleOf: Record<'signal' | 'lamp' | 'wood', (y: number) => number>;
  corners(n: number): { p: V2; arms: { d: V2; edges: number[]; name: string; w: number }[] }[]; schools: V2[]; order(id: string): number; tally(k: string): void; R(): number;
}
export interface Ask { /** how far a pole may stand from the wished place */ reach?: number; /** only on this signal */ signal?: number; /** no post of its own */ borrow?: boolean; /** centre of a wide sheet, off the pole along the sheet */ off?: number; /** lower edge above the pavement */ low?: number; /** stickers on its back */ party?: boolean; /** for a post on an island */ tight?: boolean }
export interface Hanger { plates: Plate[]; /** what hangs where */ near: PointGrid<string>; mount(ids: string[], at: V2, look: V2, o?: Ask): boolean; onArm(i: number, id: string): boolean }

export function hanger(c: Hanging): Hanger {
  const { site, way, things, hung, R, tally } = c, { streets, road, land, solid } = site, plates: Plate[] = [], near = new PointGrid<string>(8), ownPosts: V2[] = [];
  /** May a sheet hang here: centre (x, z), facing `look`, between y0 and y1? */
  const open = (x: number, z: number, look: V2, w: number, y0: number, y1: number, own: string): boolean => {
    const ax = -look[1], az = look[0], n = Math.max(4, Math.ceil(w / 0.1)); for (let i = 0; i <= n; i++) {
      const s = -w / 2 + (w * i) / n, px = x + ax * s, pz = z + az * s; if (road.inside(px, pz) || !land.inside(px, pz) || way.body.at(px, pz) < 255 || solid.inside(px, pz) || solid.near(px, pz, 0.12).d < Infinity) return false;
      for (const q of things.within(px, pz, 5)) { const [r, a, b, of] = q.v; if (of === own && a === 0) continue; if (q.d < r + 0.05 && b > y0 - 0.03 && a < y1 + 0.03) return false; }
    }
    const me = [x + (ax * w) / 2, z + (az * w) / 2, x - (ax * w) / 2, z - (az * w) / 2]; for (const h of hung) if (Math.abs(h[0] - x) < 6 && Math.abs(h[1] - z) < 6 && h[5] > y0 - 0.03 && h[4] < y1 + 0.03 && c.apart(me, h) < 0.075) return false;
    return true;
  };
  /** How much stands between a sheet and those who drive towards it: poles and trunks in the first metres of their line of sight. */
  const hidden = (x: number, z: number, look: V2, y: number, own: string): number => { let n = 0; for (const q of things.within(x + look[0] * 8, z + look[1] * 8, 8)) { const [r, a, b, of] = q.v; if (of === own || a > y || b < y || r > 1) continue; const dx = q.x - x, dz = q.z - z, d = dx * look[0] + dz * look[1], o = Math.abs(dx * look[1] - dz * look[0] + d * 0.11); if (d > 0.4 && o < r + 0.2) n += d < 6 ? 1 : 0.5; } return n; };
  const stuck = (x: number, z: number): number => (R() < (Math.abs(z + 539) < 60 && x < -330 ? 0.5 : x < -1100 && z < -900 ? 0.55 : 0.12) ? c.order(`stuck|${1 + Math.floor(R() * 3)}`) : -1);
  function mount(ids: string[], at: V2, look: V2, o: Ask = {}): boolean {
    const size = ids.map(plateSize), H = size.reduce((a, s) => a + s[1] + 0.012, -0.012), W = Math.max(...size.map((s) => s[0])), { reach = 4, low = 2.12, off = 0 } = o; let best: { x: number; z: number; r: (y: number) => number; own: string; y: number; cost: number; off: number } | null = null;
    const offer = (x: number, z: number, r: (y: number) => number, own: string, top: number, cost: number): void => {
      for (const u of off ? [off, -off] : [0]) for (let y = CURB_H + low; y + H <= CURB_H + top + 1e-6; y += 0.09) { const k = cost + (y - CURB_H - low) * 1.1; if (best && k >= best.cost) break; const q = r(y - CURB_H) + 0.03, cx = x + look[0] * q - look[1] * u, cz = z + look[1] * q + look[0] * u; if (open(cx, cz, look, W, y, y + H, own)) { const c2 = k + hidden(cx, cz, look, y + H - size[0]![1] / 2, own) * 1.6; if (!best || c2 < best.cost) best = { x, z, r, own, y, cost: c2, off: u }; break; } }
    };
    /** Not across a street. */
    const same = (x: number, z: number): boolean => { const l = Math.hypot(x - at[0], z - at[1]); return l < 0.4 || !road.crosses(at[0], at[1], x, z); };
    streets.signals.forEach(([x, z, , , , arm = 2], i) => { const d = Math.hypot(x - at[0], z - at[1]); if (o.signal !== undefined ? i === o.signal : d < reach && same(x, z)) offer(x, z, c.poleOf.signal, `s${i}`, arm ? 6.2 : 4.6, d * 0.4); });
    if (o.signal === undefined) {
      streets.lamps.forEach(([x, z, , kind], i) => { const d = Math.abs(x - at[0]) < reach && Math.abs(z - at[1]) < reach ? Math.hypot(x - at[0], z - at[1]) : 1e9; if (kind === 0 && d < reach && same(x, z)) offer(x, z, c.wooden.has(i) ? c.poleOf.wood : c.poleOf.lamp, `l${i}`, 4.4, d * 0.4); });
      for (const [l, r, top, k] of [[c.namePosts, 0.03, 3.3, 'n'], [ownPosts, 0.025, 3.5, 'o']] as const) l.forEach(([x, z], i) => { const d = Math.hypot(x - at[0], z - at[1]); if (d < reach && same(x, z)) offer(x, z, () => r, `${k}${i}`, top, d * 0.4); });
      if (!o.borrow) { const a: V2 = [-look[1], look[0]]; let tries = 0; for (const [u, v] of SPOTS) { const x = at[0] + look[0] * u + a[0] * v, z = at[1] + look[1] * u + a[1] * v, cost = 2.4 + Math.hypot(u, v) * 0.6; if (Math.hypot(u, v) > Math.min(reach, 7)) break; if (best && cost > (best as { cost: number }).cost) break; if (!same(x, z) || !site.fits(x, z, 0.08, o.tight ? { lane: -1, wall: 0.1, kerb: 0.12 } : { lane: 0.1, wall: 0.3, kerb: 0.22 }) || way.body.at(x, z) < 255) continue; if (++tries > 40) break; offer(x, z, () => 0.025, 'new', 3.5, cost); } }
    }
    if (!best) return false; const q: { x: number; z: number; r: (y: number) => number; own: string; y: number; off: number } = best;
    if (q.own === 'new') { c.posts.push([TRAFFIC_POST, r3(q.x), r3(q.z), r2(yawOf(look[0], look[1]))]); ownPosts.push([q.x, q.z]); site.claim(q.x, q.z, 0.25); things.add(q.x, q.z, [0.03, 0, 3.6, `o${ownPosts.length - 1}`]); tally('posts for traffic signs'); } else if (q.own[0] === 'l') c.lamps.push(Number(q.own.slice(1)));
    let top = q.y + H; const yaw = yawOf(look[0], look[1]) + (R() - 0.5) * 0.12, roll = R() < 0.12 ? (R() - 0.5) * 0.16 : (R() - 0.5) * 0.03, back = o.party !== false && size[0]![1] > 0.5 ? stuck(q.x, q.z) : -1;
    ids.forEach((id, i) => { const [, h] = size[i]!, y = top - h / 2; const p: Plate = [r3(q.x), r3(y), r3(q.z), r3(yaw), r3(q.r(y - CURB_H)), c.order(id), r2(q.off), r3(roll)]; if (i === 0 && back >= 0) p.push(back); plates.push(p); top -= h + 0.012; });
    const e = q.r(q.y - CURB_H) + 0.03, cx = q.x + look[0] * e - look[1] * q.off, cz = q.z + look[1] * e + look[0] * q.off; hung.push([cx - (look[1] * W) / 2, cz + (look[0] * W) / 2, cx + (look[1] * W) / 2, cz - (look[0] * W) / 2, q.y, q.y + H]); near.add(q.x, q.z, ids[0]!); return true;
  }
  /** Beside the head on the long arm of a signal; nothing hangs where a pantograph passes. */
  function onArm(i: number, id: string): boolean {
    const [x, z, yaw, , , arm = 2] = streets.signals[i]!; if (arm !== 2) return false; const u = 3.4, [w] = plateSize(id), nx = Math.cos(yaw), nz = -Math.sin(yaw); for (let v = u - w / 2 - 0.1; v <= u + w / 2 + 0.1; v += 0.1) if (way.pan.at(x + nx * v, z + nz * v) < 255) return false;
    plates.push([r3(x + nx * u), r3(CURB_H + armY(u) - 0.46), r3(z + nz * u), r3(yaw), -u, c.order(id), 0, 0]); return true;
  }
  const SPOTS: V2[] = []; for (let u = -9; u <= 9; u += 0.45) for (let v = -9; v <= 9; v += 0.45) SPOTS.push([u, v]); SPOTS.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));

  return { plates, near, mount, onArm };
}
