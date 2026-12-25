/** Whorled conifers: straight leader, tiers of branches, foliage laid along them. */
import { rng, v3, type V3 } from '../../core/geo.ts';
import { pipe, type Node, type Skeleton } from './grow.ts';
import type { Card } from './mesh.ts';
import type { SpeciesDef } from './species.ts';

const TAU = Math.PI * 2;

export interface Conifer extends Skeleton { cards: Card[]; /** Bare spurs for close range. */ twigs: { a: V3; b: V3; r: number }[] }

export function growConifer(def: SpeciesDef, variant: number, seed: number): Conifer {
  const r = rng(seed), h = def.variants[variant]!, H = h.height, spruce = def.kind === 'spruce', nodes: Node[] = [], cards: Card[] = [], twigs: Conifer['twigs'] = [];
  const add = (p: V3, parent: number, d: V3): number => { nodes.push({ p, parent, d, kids: [], r: 0, tips: 0 }); if (parent >= 0) nodes[parent]!.kids.push(nodes.length - 1); return nodes.length - 1; };
  const ph = r() * TAU, bend = h.sweep * (spruce ? 0.4 : 3), axis = (y: number): V3 => [Math.sin(y * 0.42 + ph) * bend * (y / H), y, Math.cos(y * 0.37 + ph) * bend * (y / H)];
  let id = add([0, 0, 0], -1, [0, 1, 0]); const trunk = [id], N = Math.round(H / 0.24);
  for (let i = 1; i <= N; i++) { const p = axis((i / N) * H); id = add(p, id, v3.norm(v3.sub(p, nodes[id]!.p))); trunk.push(id); }
  const reach = (y: number) => { const t = (y - h.clear) / (H - h.clear); return spruce ? h.radius * Math.max(0.05, (1 - t) ** 0.82) * (t < 0.06 ? 0.86 : 1) : h.radius * Math.max(0.1, Math.sin(Math.min(1, 0.28 + t * 0.78) * Math.PI) ** 0.8 * (1 - 0.32 * t)); };
  const put = (p: V3, a: V3, n: V3, clump: boolean, k: number, lvl: 0 | 1 | 2, back = 0) => { const [lo, hi] = clump ? def.clumpW : def.shootW; cards.push({ p, a: v3.norm(a), n: v3.norm(n), w: (lo + (hi - lo) * r()) * k, cell: clump ? def.clump : def.shoot, lvl, back }); };

  let y = h.clear, a0 = r() * TAU;
  while (y < H - (spruce ? 0.45 : 0.5)) {
    const t = (y - h.clear) / (H - h.clear), R = reach(y), m = spruce ? Math.round(8 - 3.4 * t) : Math.round(5.4 - 1.2 * t), from = trunk[Math.round((y / H) * N)]!;
    a0 += 0.9 + r();
    for (let i = 0; i < m; i++) {
      const az = a0 + (i / m) * TAU + (r() - 0.5) * 0.45, L = R * (0.84 + 0.3 * r()), out: V3 = [Math.cos(az), 0, Math.sin(az)], side: V3 = [-out[2], 0, out[0]], dy = (r() - 0.5) * 0.18;
      // spruce boughs sag and turn up at the end, pine branches reach upwards
      const rise = spruce ? (s: number) => L * ((0.42 * t - 0.34) * s + (0.2 + 0.1 * t) * s * s) : (s: number) => L * ((0.1 + 0.55 * t) * s + 0.3 * s * s);
      const at = (s: number): V3 => { const c = nodes[from]!.p; return [c[0] + out[0] * L * s, Math.max(0.1, c[1] + dy + rise(s)), c[2] + out[2] * L * s]; };
      const k = Math.max(3, Math.round(L / 0.3)); let last = from;
      const pts: number[] = [];
      for (let j = 1; j <= k; j++) { const p = at(j / k), w = (r() - 0.5) * (spruce ? 0.05 : 0.14); const q: V3 = [p[0] + side[0] * w, p[1] + (r() - 0.5) * (spruce ? 0.03 : 0.08), p[2] + side[2] * w]; last = add(q, last, v3.norm(v3.sub(q, nodes[last]!.p))); pts.push(last); }
      if (spruce) {
        const n = Math.max(3, Math.round(L * 5.4 + 1.5));
        for (let j = 0; j < n; j++) {
          const s = 0.1 + (0.86 * (j + r() * 0.6)) / n, p = at(s), d = v3.norm(v3.sub(at(Math.min(1, s + 0.08)), at(s - 0.08))), sd = j % 2 ? 1 : -1, open = 0.75 * (1 - 0.55 * s), lvl = s > 0.62 ? 0 : s > 0.34 ? 1 : 2;
          const a = v3.add(d, v3.scale(side, sd * open)), flat = v3.add([0, 1, 0], v3.add(v3.scale(side, (r() - 0.5) * 0.9 + sd * 0.3), v3.scale(out, 0.25)));
          put(p, v3.add(a, [0, -0.12, 0]), flat, j % 5 < 2, Math.min(1, 0.5 + L * 0.3), lvl);
          // curtains hanging below the bough
          if (j % 2 === 0) put(v3.add(p, [0, -0.02, 0]), v3.add(v3.scale(d, 0.75), v3.add(v3.scale(side, sd * 0.35), [0, -0.55, 0])), v3.add(v3.scale(side, sd), v3.scale(out, 0.5 * (r() - 0.3))), false, Math.min(1.1, 0.5 + L * 0.32), Math.min(2, lvl + 1) as 1 | 2);
        }
        put(at(0.86), v3.sub(at(1), at(0.85)), [side[0] * 0.3, 1, side[2] * 0.3], false, Math.min(1, 0.55 + L * 0.3), 0);
      } else {
        // side shoots with needle brushes gathered at their ends
        const shoots = Math.max(3, Math.round(L * 3.1));
        for (let j = 0; j < shoots; j++) {
          const s = 0.3 + (0.7 * (j + r() * 0.5)) / shoots, p = at(s), sd = j % 2 ? 1 : -1, len = L * (0.16 + 0.3 * r()) * (1.25 - 0.7 * s), d: V3 = v3.norm([out[0] * 0.75 + side[0] * sd * 0.8, 0.28 + 0.4 * r(), out[2] * 0.75 + side[2] * sd * 0.8]), q = v3.add(p, v3.scale(d, len));
          let f = pts[Math.min(pts.length - 1, Math.floor(s * pts.length))]!; const st = Math.max(1, Math.round(len / 0.3));
          for (let e = 1; e <= st; e++) f = add(v3.lerp(p, q, e / st), f, d);
          const lvl = s > 0.6 ? 0 : 1, n = 3;
          for (let e = 0; e < n; e++) { const da: V3 = [d[0] + (r() - 0.5) * 1.1, d[1] + 0.12 + (r() - 0.5) * 0.7, d[2] + (r() - 0.5) * 1.1]; put(v3.lerp(p, q, 0.45 + 0.4 * r()), da, [r() - 0.5, 0.75, r() - 0.5], e === 0, 1, lvl as 0 | 1, 0.12); }
        }
        for (let e = 0; e < 4; e++) put(at(0.8), [out[0] + (r() - 0.5) * 0.9, 0.5 + (r() - 0.5) * 0.8, out[2] + (r() - 0.5) * 0.9], [r() - 0.5, 0.75, r() - 0.5], e < 1, 1, 0, 0.1);
      }
    }
    y += spruce ? 0.4 - 0.16 * t : 0.66 - 0.2 * t + (r() - 0.5) * 0.12;
  }
  // leader: spruce ends in a spire, pine in a small brush
  for (let i = 0; i < (spruce ? 11 : 9); i++) { const s = i / 10, p = axis(H - 0.05 - s * (spruce ? 0.8 : 0.5)), a = i * 2.4; put(p, [Math.cos(a) * (0.35 + s * 0.5), spruce ? 0.85 : 0.7, Math.sin(a) * (0.35 + s * 0.5)], [Math.cos(a), 0.5, Math.sin(a)], false, spruce ? 0.5 + 0.4 * s : 0.9, 0); }
  pipe(nodes, h.trunkR, spruce ? 0.007 : 0.008);
  const trunkSet = new Set(trunk); // the leader keeps a plain linear taper
  for (const i of trunkSet) { const q = nodes[i]!.p[1] / H; nodes[i]!.r = Math.max(0.012, h.trunkR * (1 - q) ** 0.9 * 1.04); }
  for (let i = 0; i < nodes.length; i++) { const n = nodes[i]!; if (!trunkSet.has(i)) n.r = Math.min(n.r, 0.016 + 0.012 * (1 - n.p[1] / H) + (spruce ? 0 : 0.014)); }
  return { nodes, clumps: [], height: H, centre: axis(h.clear + (H - h.clear) * 0.3), cards, twigs, depth: (p) => { const c = axis(p[1]); return 1 - Math.min(1, Math.hypot(p[0] - c[0], p[2] - c[2]) / Math.max(0.2, reach(Math.min(H, Math.max(h.clear, p[1]))))); } };
}
