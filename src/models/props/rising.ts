/** The upper end of a tower that is going up: bare floors on walls of concrete, tables of formwork, rails, nets and tarpaulins, the outside hoist and luffing cranes. */
import { m4, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { inRing } from '../../world/rings.ts';
import type { Kit, PropSpec } from './kit.ts';
import { P } from './mats.ts';
import { middleOf, RISING, type Crane, type Paint, type Rising } from './rising-plan.ts';

const RAW = defineMaterial('rise.concrete', { color: [0.57, 0.56, 0.53], rough: 0.92, tex: 'concrete_wall', texSize: 4 });
/** Undersides: bulbs hang there at night. */
const CEILING = defineMaterial('rise.ceiling', { color: [0.47, 0.46, 0.44], rough: 0.92, emissive: [1, 0.77, 0.48], emit: 0.16, channel: Emit.Night, noSnow: true });
const NET = defineMaterial('rise.net', { color: [0.9, 0.36, 0.09], rough: 0.95, translucent: 0.5, noSnow: true }), TARP = defineMaterial('rise.tarp', { color: [0.79, 0.81, 0.82], rough: 0.7, translucent: 0.45, emissive: [1, 0.8, 0.55], emit: 0.2, channel: Emit.Night, noSnow: true });
const BULB = defineMaterial('rise.bulb', { color: [0.9, 0.86, 0.78], rough: 0.4, emissive: [1, 0.84, 0.6], emit: 9, channel: Emit.Night, noSnow: true });
const PAINT: Record<Paint, number> = { white: P.white, yellow: P.yellow, red: P.red, orange: P.orange, blue: P.blue }, SLAB = 0.22, rnd = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

export const rising = (r: Rising): PropSpec => ({
  lodDist: [170, 480], maxDist: 5000, solid: 0,
  build(k) {
    const [ox, oz] = middleOf(r), g = k.g, ring = r.ring.map((v, i) => v - (i & 1 ? oz : ox)), n = ring.length / 2, H = r.floors * r.floorH, bar = (a: V3, b: V3, w: number): void => { g.tube([a, b], w * k.pick(1, 1.25, 2), 3, false); };
    const [cx0, cz0, cx1, cz1] = [r.core[0] - ox, r.core[1] - oz, r.core[2] - ox, r.core[3] - oz] as const, top = r.coreTop - r.y, near = (x: number, z: number, m: number): boolean => (x > cx0 - m && x < cx1 + m && z > cz0 - m && z < cz1 + m) || r.cranes.some((c) => Math.abs(c.at[0] - ox - x) < m + 1.4 && Math.abs(c.at[1] - oz - z) < m + 1.4);
    /** An upright board between two points. */
    const board = (ax: number, az: number, bx: number, bz: number, y0: number, y1: number): void => { g.quad2([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]); };
    g.use(RAW).cap(ring, 0.03); for (let i = 1; i <= r.floors; i++) { g.use(RAW).extrude(ring, i * r.floorH - SLAB, i * r.floorH, { top: i === r.floors || k.mid }); g.use(CEILING).cap(ring, i * r.floorH - SLAB, false); }
    for (let e = 0; e < n; e++) {
      const x0 = ring[e * 2]!, z0 = ring[e * 2 + 1]!, x1 = ring[((e + 1) % n) * 2]!, z1 = ring[((e + 1) % n) * 2 + 1]!, L = Math.hypot(x1 - x0, z1 - z0); if (L < 1.5) continue;
      const tx = (x1 - x0) / L, tz = (z1 - z0) / L, m = Math.max(1, Math.round(L / 6.6)), at = (u: number, d: number, y: number): V3 => [x0 + tx * u + tz * d, y, z0 + tz * u - tx * d]; // d metres in from the edge
      for (let q = 0; q < m; q++) {
        const u = ((q + 0.5) * L) / m, a = at(u - 0.15, 1, 0), b = at(u + 0.15, 1, 0), c = at(u + 0.15, 3.7, 0), d = at(u - 0.15, 3.7, 0); if (!inRing(ring, c[0], c[2]) || near(c[0], c[2], 0)) continue;
        g.use(RAW); for (const [s, t] of [[a, b], [b, c], [c, d], [d, a]] as const) g.quad([s[0], 0, s[2]], [t[0], 0, t[2]], [t[0], H, t[2]], [s[0], H, s[2]]);
        if (k.mid) { g.use(P.rust); for (const v of [1.2, 2, 2.8, 3.5]) { const s = at(u, v, H); bar(s, [s[0], H + 1.3, s[2]], 0.03); } }
        g.use(BULB); for (let i = 0; i < r.floors; i++) { const s = at(u + 1.6, 2.6 + rnd(i, q) * 1.5, (i + 1) * r.floorH - SLAB - 0.12); if (inRing(ring, s[0], s[2])) g.quad([s[0] - 0.16, s[1], s[2] - 0.16], [s[0] + 0.16, s[1], s[2] - 0.16], [s[0] + 0.16, s[1], s[2] + 0.16], [s[0] - 0.16, s[1], s[2] + 0.16]); }
      }
      for (let i = 0; i <= r.floors; i++) { // rails at every open edge, nets where people work, tarpaulins a few floors below, where the concrete sets
        const y = i * r.floorH, a = at(0.1, 0.12, y), b = at(L - 0.1, 0.12, y);
        if (k.mid) { g.use(P.ply); for (const h of [0.55, 1.07]) bar([a[0], y + h, a[2]], [b[0], y + h, b[2]], 0.035); if (k.near) for (let u = 0.1; u < L; u += 2.4) { const p = at(u, 0.12, y); bar(p, [p[0], y + 1.12, p[2]], 0.035); } }
        if (i >= r.floors - 1) { g.use(NET); board(a[0], a[2], b[0], b[2], y + 0.04, y + 1.02); }
        if (r.floors > 4 && (i === r.floors - 3 || i === r.floors - 2)) { g.use(TARP); for (let q = 0; q < m; q++) if (rnd(e * 7 + i, q) < 0.42) { const p = at((q * L) / m + 0.1, 0.3, 0), s = at(((q + 1) * L) / m - 0.1, 0.3, 0); board(p[0], p[2], s[0], s[2], y + 0.05, y + r.floorH - SLAB); } }
      }
    }
    // tables of formwork carry the next floor over two thirds of the plan
    const Y = H + r.floorH - SLAB, [bx, bz] = [0, 1].map((o) => ring.filter((_, i) => i % 2 === o)).map((l) => [Math.min(...l), Math.max(...l)]) as [number[], number[]], w = 2.5, d = 4.9;
    for (let x = bx[0]! + w / 2 + 0.3; x < bx[1]!; x += w) for (let z = bz[0]! + d / 2 + 0.3; z < bz[1]!; z += d) {
      if (z > bz[0]! + (bz[1]! - bz[0]!) * 0.66 || ![[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, b]) => inRing(ring, x + (a! * w) / 2, z + (b! * d) / 2)) || near(x, z, 1.6)) continue;
      k.mat(P.ply).box(x, Y - 0.04, z, w - 0.05, 0.07, d - 0.05, 0); if (!k.mid) continue; k.mat(P.galv); for (const s of [-0.8, 0.8]) { k.box(x + s, Y - 0.2, z, 0.12, 0.22, d - 0.3, 0); for (const t of k.near ? [-1.9, -0.6, 0.6, 1.9] : [-1.7, 1.7]) bar([x + s, H, z + t], [x + s, Y - 0.3, z + t], 0.035); }
    }
    // the forms that climb with the shafts, and the platforms around them
    const cx = (cx0 + cx1) / 2, cz = (cz0 + cz1) / 2, sx = cx1 - cx0, sz = cz1 - cz0; k.mat(P.ply).box(cx, top - 1.5, cz0 - 0.14, sx + 0.56, 4, 0.24, 0).box(cx, top - 1.5, cz1 + 0.14, sx + 0.56, 4, 0.24, 0).box(cx0 - 0.14, top - 1.5, cz, 0.24, 4, sz, 0).box(cx1 + 0.14, top - 1.5, cz, 0.24, 4, sz, 0);
    for (const y of [top - 3.6, top + 0.35]) { k.mat(P.greyWood); for (const s of [-1, 1]) k.box(cx, y, cz + s * (sz / 2 + 0.85), sx + 2.9, 0.07, 1.1, 0).box(cx + s * (sx / 2 + 0.85), y, cz, 1.1, 0.07, sz + 0.6, 0); if (k.mid) { g.use(P.yellow); const a = sx / 2 + 1.4, b = sz / 2 + 1.4; for (const h of [0.55, 1.1]) for (const [p, q] of [[[-a, -b], [a, -b]], [[a, -b], [a, b]], [[a, b], [-a, b]], [[-a, b], [-a, -b]]] as const) bar([cx + p[0], y + h, cz + p[1]], [cx + q[0], y + h, cz + q[1]], 0.03); } }
    if (k.mid) { k.mat(P.red); for (const y of [top - 2.7, top - 1.5, top - 0.3]) for (const s of [-1, 1]) k.box(cx, y, cz + s * (sz / 2 + 0.32), sx + 0.5, 0.16, 0.12, 0).box(cx + s * (sx / 2 + 0.32), y, cz, 0.12, 0.16, sz + 0.5, 0); }
    if (r.hoist) hoist(k, r.hoist.at[0] - ox, r.hoist.at[1] - oz, r.hoist.out, r.hoist.y0 - r.y, H + 3.4, r);
    for (const c of r.cranes) k.at(m4.trs([c.at[0] - ox, 0, c.at[1] - oz], c.yaw), (q) => luffing(q, c, c.y - r.y, H));
  },
});

/** Mast on the wall with two cabins, a gate at every open floor. */
function hoist(k: Kit, x: number, z: number, [nx, nz]: [number, number], y0: number, y1: number, r: Rising): void {
  k.at(m4.trs([x + nx * 1.5, 0, z + nz * 1.5], Math.atan2(-nx, -nz)), (q) => { // local -Z looks away from the wall
    const g = q.g, t = q.pick(1, 1.25, 2), h = 0.36, step = q.pick(1.5, 3, 12); q.mat(P.galv); for (const a of [-h, h]) for (const b of [-h, h]) g.box(a, (y0 + y1) / 2, b, 0.075 * t, y1 - y0, 0.075 * t, 'yY');
    let i = 0; for (let y = y0; y < y1 - step; y += step, i++) for (const s of [-h, h]) { const u = i % 2 ? h : -h; g.tube([[u, y, s], [-u, y + step, s]], 0.03 * t, 3, false); if (q.mid) g.tube([[s, y, u], [s, y + step, -u]], 0.03 * t, 3, false); }
    for (let y = y0 + 6; y < y1 - 3; y += 9) for (const s of [-1, 1]) g.tube([[s * h, y, h], [s * 1.1, y, 1.5]], 0.04 * t, 3, false);
    for (const [s, y] of [[-1, y0 + (y1 - y0) * 0.42], [1, r.floorH * (r.floors - 2) + 0.1]] as const) { q.mat(P.yellow).box(s * 1.45, y + 1.35, -0.1, 1.5, 2.6, 3.1, 0.02); q.mat(P.dark).box(s * 1.45, y + 1.5, -0.1, 1.54, 1.3, 2.6, 0); }
    q.mat(P.orange); for (let f = 0; f < r.floors; f++) for (const s of [-1, 1]) q.box(s * 1.45, f * r.floorH + 1.05, 1.42, 1.5, 1.9, 0.05, 0);
  });
}

/** Crane with a jib that is raised instead of a trolley that runs: the only kind that finds room between towers. It looks along -Z; `T` = turntable, `floor` = highest floor. */
function luffing(k: Kit, c: Crane, T: number, floor: number): void {
  const g = k.g, thick = k.pick(1, 1.25, 2.1), h = 0.95, bar = (a: V3, b: V3, r: number, n = 3): void => { g.tube([a, b], r * thick, n, false); }, mast = PAINT[c.mast], jib = PAINT[c.jib];
  g.use(mast); for (const x of [-h, h]) for (const z of [-h, h]) g.box(x, T / 2, z, 0.17 * thick, T + 0.6, 0.17 * thick, 'yY');
  const panels = Math.max(3, Math.round(T / k.pick(2.1, 2.9, 5.6))), p = T / panels, C = [[-h, -h], [h, -h], [h, h], [-h, h]] as const; for (let i = 0; i < panels; i++) for (let f = 0; f < 4; f++) { const a = C[f]!, b = C[(f + 1) % 4]!, [s, e] = (i + f) % 2 ? [a, b] : [b, a]; bar([s[0], i * p, s[1]], [e[0], (i + 1) * p, e[1]], 0.045); if (k.near) bar([a[0], (i + 1) * p, a[1]], [b[0], (i + 1) * p, b[1]], 0.04); }
  // turntable, machine deck with its winches, ballast at the back
  k.mat(P.greyLight).cyl([0, T, 0], [0, T + 0.7, 0], 1.4, 1.4, 18); const D = T + 1; g.beginPart({ kind: 'slew', pivot: [0, T, 0], radius: c.arc, level: [0, T, -Math.cos((c.up * Math.PI) / 180) * 47 - 3], rate: (c.at[0] * 0.137) % 1 + 1 }); k.mat(jib); for (const s of [-1, 1]) k.box(s * 1.15, D, 3, 0.22, 0.5, 9.6, 0.01); k.box(0, D, -1.6, 2.5, 0.5, 0.3, 0).box(0, D, 7.6, 2.5, 0.5, 0.3, 0); k.mat(P.galv).box(0, D + 0.27, 3, 2.3, 0.05, 9.4, 0);
  k.mat(P.concreteDark); for (const x of k.mid ? [-0.85, 0, 0.85] : [0]) k.box(x, D - 0.55, 7, k.mid ? 0.78 : 2.5, 2.3, 1.2, 0.03); if (k.mid) { k.mat(P.steel).cyl([-0.8, D + 0.8, 4.4], [0.8, D + 0.8, 4.4], 0.45, 0.45, 14); k.mat(P.grey).box(0, D + 0.8, 5.8, 1.9, 1.1, 1.2, 0.03); }
  // the frame that holds the jib
  const A = D + 11.2, top: V3 = [0, A, 3.6]; g.use(jib); for (const s of [-1, 1]) { bar([s * 1.1, D + 0.2, -0.4], [s * 0.35, A, 3.6], 0.12, 4); bar([s * 1.1, D + 0.2, 7.2], [s * 0.35, A, 3.6], 0.09, 4); if (k.mid) bar([s * 0.86, D + 3.6, 0.85], [s * 0.9, D + 3.6, 6.1], 0.06); } for (const t of k.mid ? [0.35, 0.7, 1] : [1]) bar([-1.1 + 0.75 * t, D + 0.2 + (A - D - 0.2) * t, -0.4 + 4 * t], [1.1 - 0.75 * t, D + 0.2 + (A - D - 0.2) * t, -0.4 + 4 * t], 0.07);
  // the jib: a lattice of four chords, pointed at both ends
  const a = (c.up * Math.PI) / 180, L = 47, [sy, cz] = [Math.sin(a), Math.cos(a)], half = (t: number): number => (t < 4 ? 0.3 + (0.45 * t) / 4 : t > 41 ? 0.75 - (0.52 * (t - 41)) / 6 : 0.75), at = (t: number, x: number, v: number): V3 => { const w = half(t), y = v * w; return [x * w, D + 0.6 + sy * t + cz * y, -1.7 - cz * t + sy * y]; }; // x and v = which chord
  for (const x of [-1, 1]) for (const v of [-1, 1]) g.tube([at(0, x, v), at(4, x, v), at(41, x, v), at(L, x, v)], 0.075 * thick, 4, false);
  const m = k.pick(26, 18, 9), s = L / m; for (let i = 0; i < m; i++) { const u = i * s, w = u + s, q = i % 2 ? 1 : -1; for (const e of [-1, 1]) { bar(at(u, e, q), at(w, e, -q), 0.035); if (k.mid) bar(at(u, q, e), at(w, -q, e), 0.033); } if (k.near) for (const e of [-1, 1]) { bar(at(w, e, -1), at(w, e, 1), 0.03); bar(at(w, -1, e), at(w, 1, e), 0.03); } }
  const tip = at(L, 0, 0); g.use(P.steel); for (const x of k.mid ? [-0.3, 0.3] : [0]) bar([x, top[1], top[2]], at(L - 2, x * 1.6, 1), 0.035); for (const x of k.near ? [-0.12, 0.12] : [0]) bar([x, top[1], top[2]], [x, D + 0.9, 4.4], 0.022);
  k.move(1.95, D + 0.75, -1.1, (q) => { q.mat(P.white).box(0, 0, 0, 1.25, 1.95, 1.7, 0.05); if (q.mid) { q.mat(P.glass).box(0, 0.12, -0.1, 1.29, 1.05, 1.62, 0); } });
  for (const [bx, by, bz] of [[top[0], top[1] + 0.35, top[2]], [tip[0], tip[1] + 0.4, tip[2]]] as V3[]) k.mat(P.beacon).ball([bx, by, bz], k.pick(0.14, 0.17, 0.25), 9, 6);
  // rope, block and hook, parked well above the deck
  const y = Math.min(tip[1] - 14, Math.max(floor + 9, T - 4)); g.endPart().beginPart({ kind: 'fall', pivot: [0, tip[1], 0], radius: c.arc, level: [0, y, 0], rate: (c.at[0] * 0.137) % 1 + 1 }); k.mat(P.dark); for (const x of k.near ? [-0.2, 0.2] : [0]) bar([x, tip[1], tip[2] - 0.3], [x * 0.7, y + 1, tip[2] - 0.3], 0.018); k.mat(P.red).box(0, y + 0.6, tip[2] - 0.3, 0.55, 0.85, 0.32, 0.04); k.mat(P.castIron).cyl([0, y + 0.2, tip[2] - 0.3], [0, y - 0.3, tip[2] - 0.3], 0.07, 0.07, 6); g.endPart();
}

export const risingModels: Record<string, PropSpec> = Object.fromEntries(RISING.map((r) => [`rising_${r.id}`, rising(r)]));
