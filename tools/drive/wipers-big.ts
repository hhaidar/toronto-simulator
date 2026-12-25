/**
 * The part of wipers.ts for buses, trucks and trams, whose wipers are laid out in kit/wipers.ts. Besides whether a blade lies on the glass and stays inside its frame: whether its arm goes into the
 * sheet metal, whether the two come too near to each other on their way, how much of the street ahead they keep clear, and how far below the horizon the driver sees them at rest.
 */
import { v3, type Geo, type PartDef, type V2, type V3 } from '../../src/core/geo.ts';
import { CABINS, type CabinKind } from '../../src/models/vehicles/kit/cabins.ts';
import { WIPE } from '../../src/models/vehicles/kit/features.ts';
import { VM } from '../../src/models/vehicles/kit/mats.ts';
import { type Wiper, WIPERS } from '../../src/models/vehicles/kit/wiper-list.ts';

/** From wipers.ts. */
export interface Tools { hit(o: V3, d: V3, a: V3, b: V3, c: V3): number | null; wiped(q: V3, up: V3, rise: readonly number[], a: number): V3 }
const STEPS = 24, at = (g: Geo, i: number): V3 => [g.pos[i * 3]!, g.pos[i * 3 + 1]!, g.pos[i * 3 + 2]!], normal = (p: PartDef): V3 => [p.radius!, Math.sqrt(Math.max(0, 1 - p.radius! ** 2 - p.rate! ** 2)), p.rate!];
/** As `carried` in uber.wgsl. */
const carried = (q: V3, up: V3, rise: readonly number[], half: number, a: number): V3 => { const u = v3.norm([-up[2], 0, up[0]]), w = v3.cross(u, up), s = Math.sin(half - a), e = s / Math.sin(half); return v3.add(v3.add(q, v3.scale(up, rise[1]! * (1 - e * e))), v3.scale(v3.add(v3.scale(u, s - Math.sin(half)), v3.scale(w, Math.cos(half - a) - Math.cos(half))), rise[0]!)); };
/** Where a point of the part is when the wipers are the share `k` of their way up. */
const move = (p: PartDef, q: V3, k: number, wiped: Tools['wiped']): V3 => { const r = v3.sub(q, p.pivot), a = WIPE * (p.turn ?? 1), up = normal(p); return v3.add(p.pivot, p.kind === 'blade' ? carried(r, up, p.rise!, a / 2, a * k) : wiped(r, up, p.rise ?? [0, 0], a * k)); };
const apart = (a: V2, b: V2, c: V2, d: V2): number => { const s = (p: V2, q: V2, r: V2): number => { const x = q[0] - p[0], y = q[1] - p[1], t = Math.max(0, Math.min(1, ((r[0] - p[0]) * x + (r[1] - p[1]) * y) / (x * x + y * y))); return Math.hypot(r[0] - p[0] - t * x, r[1] - p[1] - t * y); }, o = (p: V2, q: V2, r: V2): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0 ? 0 : Math.min(s(a, b, c), s(a, b, d), s(c, d, a), s(c, d, b)); };

export function big(id: keyof typeof WIPERS, what: string, g: Geo, { hit, wiped }: Tools): number {
  const moved = (p: PartDef, q: V3, k: number): V3 => move(p, q, k, wiped);
  const list: readonly Wiper[] = WIPERS[id], parts = g.parts, own = parts.map((p, i) => [p, i + 1] as const).filter(([p]) => p.kind === 'wipe' || p.kind === 'blade'), out: string[] = [], ends: [V2, V2][][] = []; let wrong = 0, tris = 0;
  const skin: [V3, V3, V3, number][] = []; for (let i = 0; i < g.idx.length; i += 3) { const [a, b, c] = [g.idx[i]!, g.idx[i + 1]!, g.idx[i + 2]!], n = g.part[a]!; if (n) { if (own.some((o) => o[1] === n)) tris++; continue; } const t = [at(g, a), at(g, b), at(g, c)] as const; if (Math.max(t[0][1], t[1][1], t[2][1]) > 0.6 && Math.min(t[0][2], t[1][2], t[2][2]) < 0.6 && !(Math.min(...t.map((q) => q[2])) > -1)) skin.push([...t, g.mat[a]!]); }
  /** The nearest thing under a place 4 cm above it, and how far that place is over it. */ const under = (q: V3, up: V3): [number, number] => { const o = v3.add(q, v3.scale(up, 0.04)), d = v3.scale(up, -1); let best = 9, mat = -1; for (const t of skin) { const h = hit(o, d, t[0], t[1], t[2]); if (h !== null && h > 0 && h < best) { best = h; mat = t[3]; } } return [best - 0.04, mat]; };
  const panes = (m: number): boolean => m === VM.cabin || m === VM.glass || m === VM.gloss; // (gloss: the black band round the glass)
  /** A number or a sticker lies on the pane, not beside it. */ const pane = (q: V3, m: number, up: V3): boolean => panes(m) || panes(under(v3.sub(q, v3.scale(up, 0.04 + under(q, up)[0] + 0.0005)), up)[1]);
  for (const w of list) {
    const near = own.filter(([p]) => Math.abs(p.pivot[0] - w.at[0]) < 0.2 && Math.abs(p.pivot[1] - w.at[1]) < 0.05); if (!near.length) { wrong++; out.push('missing WRONG'); continue; }
    let low = 1, high = -1, side = 0, all = 0, sunk = 1, rest = 0, n0 = 0; const path: [V2, V2][] = Array.from({ length: STEPS + 1 }, () => [[0, 0], [0, 0]]), [e0, e1] = w.blade, L = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]);
    for (const [p, n] of near) {
      const up = normal(p), ids = [...g.part.keys()].filter((i) => g.part[i] === n), along = (q: V3): number => ((q[0] - e0[0]) * (e1[0] - e0[0]) + (q[1] - e0[1]) * (e1[1] - e0[1])) / L, off = (q: V3): number => Math.abs((q[0] - e0[0]) * (e1[1] - e0[1]) - (q[1] - e0[1]) * (e1[0] - e0[0])) / L, isBlade = (q: V3): boolean => (p.kind === 'blade' || !w.twin) && off(q) < 0.016 * (w.wide ?? 1) && along(q) > -0.01 && along(q) < L + 0.01;
      const some = <T>(l: T[], m: number): T[] => l.filter((_, i) => i % Math.max(1, Math.floor(l.length / m)) === 0), pts = ids.map((i) => at(g, i)), blade = some(pts.filter(isBlade), 90), arm = some(pts.filter((q) => !isBlade(q) && v3.len(v3.sub(q, p.pivot)) > 0.05), 60);
      const tip = (q: V2): V3 => pts.filter(isBlade).reduce((a, b) => (Math.hypot(a[0] - q[0], a[1] - q[1]) < Math.hypot(b[0] - q[0], b[1] - q[1]) ? a : b));
      for (let k = 0; k <= STEPS; k++) {
        if (blade.length) { const a = moved(p, tip(e0), k / STEPS), b = moved(p, tip(e1), k / STEPS); path[k] = [[a[0], a[1]], [b[0], b[1]]]; }
        for (const q of blade) { const o = moved(p, q, k / STEPS), [h, m] = under(o, up); if (!k) { n0++; if (panes(m)) rest++; } else { all++; if (!pane(o, m, up)) side++; } low = Math.min(low, h); high = Math.max(high, h); }
        for (const q of arm) sunk = Math.min(sunk, under(moved(p, q, k / STEPS), up)[0]);
      }
    }
    const from = Math.abs(near[0]![0].pivot[2] - w.z); if (from > 0.01) { wrong++; out.push(`turns ${(from * 100).toFixed(1)} cm from where wiper-list.ts says WRONG`); }
    ends.push(path); const bad = low < -0.002 || high > 0.06 || side / all > 0.01 || sunk < 0; if (bad) wrong++;
    out.push(`blade ${L.toFixed(2)} m, over the glass ${(low * 100).toFixed(1)} to ${(high * 100).toFixed(1)} cm, off it ${((side / all) * 100).toFixed(1)} % under way, ${(100 - (rest / n0) * 100).toFixed(0)} % at rest, arm ${(sunk * 100).toFixed(1)} cm over the metal${bad ? ' WRONG' : ''}`);
  }
  if (ends.length > 1) { const d = Math.min(...ends[0]!.map((a, k) => apart(...a, ...ends[1]![k]!))), bad = d < 0.03; if (bad) wrong++; out.push(`${(d * 100).toFixed(1)} cm between the two${bad ? ' WRONG' : ''}`); }
  if (id in CABINS) { // what the driver looks through: 20 degrees to either side, 7 down, 6 up
    const c = CABINS[id as CabinKind], eye: V3 = [-c.hip[0], Math.min(c.hip[1] + 0.665, c.shell[3] - 0.07), c.hip[2] + 0.02]; let seen = 0, clean = 0;
    const inside = (p: V2): boolean => ends.some((path) => path.some((a, k) => { const b = path[k + 1]; if (!b) return false; const o = [a[0], a[1], b[1], b[0]] as V2[]; let r = false; for (let i = 0, j = 3; i < 4; j = i++) { const [x, y] = o[i]!, [u, v] = o[j]!; if (y > p[1] !== v > p[1] && p[0] < ((u - x) * (p[1] - y)) / (v - y) + x) r = !r; } return r; }));
    for (let yaw = -20; yaw <= 20; yaw += 2) for (let pitch = -7; pitch <= 6; pitch += 1) { const a = (yaw * Math.PI) / 180, e = (pitch * Math.PI) / 180, d: V3 = [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; let best = 9, mat = -1; for (const t of skin) { const h = hit(eye, d, t[0], t[1], t[2]); if (h !== null && h > 0.3 && h < best) { best = h; mat = t[3]; } } if (!panes(mat)) continue; seen++; if (inside([eye[0] + d[0] * best, eye[1] + d[1] * best])) clean++; }
    const top = Math.max(...own.flatMap(([, n]) => [...g.part.keys()].filter((i) => g.part[i] === n).map((i) => { const d = v3.sub(at(g, i), eye); return (Math.atan2(d[1], Math.hypot(d[0], d[2])) * 180) / Math.PI; }))), bad = clean / seen < 0.75 || (top > -9 && !list.some((w) => w.twin)); if (bad) wrong++;
    out.push(`${((clean / seen) * 100).toFixed(0)} % of the street ahead wiped, at rest ${Math.abs(top).toFixed(0)} degrees ${top < 0 ? 'below' : 'above'} the horizon${bad ? ' WRONG' : ''}`);
  }
  console.log(`${id.padEnd(16)} ${what.padEnd(7)} ${tris} triangles | ${out.join(' | ')}`); return wrong;
}
