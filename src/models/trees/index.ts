/** Procedural street trees: 8 species, 2-3 variants, three levels of detail, winter branching and leaf cards. */
import { Geo, rng, v3, type V3 } from '../../core/geo.ts';
import { cellSize, cellUV } from './atlas.ts';
import { growConifer } from './conifer.ts';
import { chains, growBroadleaf, type Chain, type Skeleton } from './grow.ts';
import { emitCards, mergeCards, sliver, spread, woodMesh, type Card, type LimbOpts, type NormalField, type WoodLod } from './mesh.ts';
import { BARK, LEAF, SPECIES, type SpeciesDef } from './species.ts';

export interface TreeModel {
  /** TreeSpecies value from src/shared/city-types.ts. */
  species: number;
  variant: number;
  /** Natural height in metres; the runtime scales instances. */
  height: number;
  /** Trunk + branches, near to far. */
  wood: Geo[];
  /** Leaf cards using atlas 'leaves', near to far. Hidden in winter for deciduous species. */
  leaves: Geo[];
  /** Switch distances in metres, wood.length - 1 of them. */
  lodDist: number[];
}

/** Triangles allowed per level, wood + leaves. */
export const TREE_BUDGET = [6000, 1400, 160] as const;

interface Twig { a: V3; b: V3; d: V3 }

const WOOD: WoodLod[] = [
  { budget: 1900, tol: [0.05, 0.07], sides: [[0.11, 9], [0.07, 6], [0.042, 5], [0.026, 4]], min: 3, minR: 0.0045, spikeR: 0.013 },
  { budget: 330, tol: [0.1, 0.17], sides: [[0.075, 6], [0.045, 4]], min: 3, minR: 0.012, spikeR: 0.04 },
  { budget: 40, tol: [0.45, 0.6], sides: [[0.07, 4]], min: 3, minR: 0.024, spikeR: 0.08 },
];
/** Winter twig slivers per level: how many, how much longer and how much wider than life. */
const SLIVER = [[850, 1, 1], [190, 1.35, 2.6], [26, 1.7, 6]] as const;

/** Leafy side shoots at the ends and along the thin branches: where leaf cards attach. */
function shoots(sk: Skeleton, def: SpeciesDef, size: number, seed: number): Twig[] {
  const r = rng(seed), out: Twig[] = [], droop = def.droop;
  for (const n of sk.nodes) {
    if (n.parent < 0 || n.r > 0.02) continue;
    if (n.p[1] < def.variants[0]!.clear * def.fork || (Math.hypot(n.p[0] - sk.centre[0], n.p[2] - sk.centre[2]) < 0.75 && n.p[1] < sk.centre[1] * 0.85)) continue; // the fork stays open
    const tip = n.kids.length === 0, m = tip ? 3 : n.r < 0.011 ? 1 + (r() < 0.45 ? 1 : 0) : r() < 0.5 ? 1 : 0;
    const t = v3.norm(v3.cross(Math.abs(n.d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n.d)), s = v3.cross(n.d, t);
    for (let i = 0; i < m; i++) {
      const a = r() * 6.283, open = tip && i === 0 ? 0.12 : 0.55 + 0.5 * r(), c = Math.cos(open), q = Math.sin(open);
      const away = v3.norm(v3.sub(n.p, sk.centre));
      const d = v3.norm([n.d[0] * c + (t[0] * Math.cos(a) + s[0] * Math.sin(a)) * q + away[0] * 0.2, n.d[1] * c + (t[1] * Math.cos(a) + s[1] * Math.sin(a)) * q - droop * (0.3 + 0.5 * r()) + away[1] * 0.12, n.d[2] * c + (t[2] * Math.cos(a) + s[2] * Math.sin(a)) * q + away[2] * 0.2]);
      out.push({ a: n.p, b: v3.add(n.p, v3.scale(d, (tip ? 0.42 : 0.3) * size * (0.75 + 0.6 * r()))), d });
    }
  }
  return out;
}

/**
 * Bare twigs on every thin branch that was actually drawn: leaders with side twigs, each a single sliver. They give the
 * winter crown its haze and are what the eye reads as "tree" once the leaves are gone.
 */
function winterTwigs(g: Geo, sk: Skeleton, on: Map<number, V3>, def: SpeciesDef, [count, long, wide]: readonly [number, number, number], seed: number, size: number): void {
  const r = rng(seed), { open, opposite, weep } = def.twigs, len = def.twigs.len * size, limit = g.triangleCount + count;
  const hosts: { id: number; k: number }[] = [];
  for (const id of on.keys()) { const n = sk.nodes[id]!; if (n.parent < 0 || n.r > 0.03) continue; const end = !n.kids.some((k) => on.has(k)); hosts.push({ id, k: r() * (end ? 0.35 : 0.5 + n.r * 22) }); }
  if (!hosts.length) return;
  hosts.sort((a, b) => a.k - b.k);
  g.use(def.sliver);
  const turn = (d: V3, a: number, o: number, lift: number): V3 => { const t = v3.norm(v3.cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d)), s = v3.cross(d, t), c = Math.cos(o), q = Math.sin(o); return v3.norm([d[0] * c + (t[0] * Math.cos(a) + s[0] * Math.sin(a)) * q, d[1] * c + (t[1] * Math.cos(a) + s[1] * Math.sin(a)) * q + lift, d[2] * c + (t[2] * Math.cos(a) + s[2] * Math.sin(a)) * q]); };
  const rnd = (): V3 => v3.norm([r() - 0.5, r() - 0.5, r() - 0.5]);
  for (let round = 0; round < 8 && g.triangleCount < limit; round++) for (const { id } of hosts) {
    if (g.triangleCount >= limit) break;
    const n = sk.nodes[id]!, foot = on.get(id)!, end = !n.kids.some((k) => on.has(k)), a = r() * 6.283, away = v3.norm(v3.sub(n.p, sk.centre));
    const o = end && round === 0 ? 0.1 : open * (0.75 + 0.5 * r()), d = turn(n.d, a, o, -weep * (0.4 + 0.6 * r())), dir = v3.norm(v3.add(d, v3.scale(away, 0.25))), L = len * long * (0.65 + 0.7 * r()), w = 0.0085 * wide;
    const tip = v3.add(foot, v3.scale(dir, L)); sliver(g, foot, tip, w, rnd());
    const m = long > 2 ? 0 : long > 1 ? 1 : 3; // side twigs on the fresh leader
    for (let i = 0; i < m; i++) {
      const s = 0.22 + (0.55 * (i + 0.6 * r())) / m, p = v3.add(foot, v3.scale(dir, L * s)), b = r() * 6.283, l = L * (0.62 - 0.4 * s) * (0.8 + 0.5 * r());
      for (const e of opposite ? [0, Math.PI] : [0]) if (g.triangleCount < limit) sliver(g, p, v3.add(p, v3.scale(turn(dir, b + e, open * (0.8 + 0.4 * r()), -weep * 0.4), l)), w * 0.62, rnd());
    }
  }
}

/** @param floor height below which nothing hangs: street trees are pruned so that people walk below them. */
function leafCloud(sk: Skeleton, tw: Twig[], def: SpeciesDef, seed: number, count: number, size: number, floor: number): Card[] {
  const r = rng(seed), nClump = Math.round(count * def.clumpShare), out: Card[] = [];
  const make = (t: Twig, clump: boolean): void => {
    const away = v3.norm(v3.sub(t.b, sk.centre)), w = clump ? def.clumpW : def.shootW, W = (w[0] + (w[1] - w[0]) * r()) * size;
    let a = v3.norm([t.d[0] + away[0] * 0.35 + (r() - 0.5) * 0.5, t.d[1] + away[1] * 0.2 - def.droop * 0.5 + (r() - 0.5) * 0.5, t.d[2] + away[2] * 0.35 + (r() - 0.5) * 0.5]);
    // blades turn to the light, partly outwards, never all alike; not too flat, or whoever stands below sees nothing but edges
    const n: V3 = [away[0] * 0.8 + (r() - 0.5) * 1.6, 0.4 + away[1] * 0.4 + (r() - 0.5) * 1.3, away[2] * 0.8 + (r() - 0.5) * 1.6];
    for (let k = 0; k < 3 && t.a[1] + Math.min(0, a[1] * W) - W * 0.32 < floor; k++) a = v3.norm([a[0], a[1] + 0.55, a[2]]);
    if (t.a[1] + Math.min(0, a[1] * W) - W * 0.32 < floor) return;
    const mid = v3.add(t.a, v3.scale(a, W * 0.4)), dep = sk.depth(mid) + (r() - 0.5) * 0.08;
    out.push({ p: t.a, a, n, w: W, cell: clump ? def.clump : def.shoot, lvl: dep < 0.24 ? 0 : dep < 0.46 ? 1 : 2, back: clump ? 0.3 : 0.06, fold: clump ? 0 : 0.42 + 0.25 * r() });
  };
  for (const t of spread(tw, (q) => v3.lerp(q.a, q.b, 0.5), nClump, seed + 1)) make(t, true);
  for (const t of spread(tw, (q) => q.b, count - nClump, seed + 2)) make(t, false);
  return out;
}

/** Normals fan out from the crown centre and, more strongly, from the middles of the foliage masses around a point. */
function crownField(sk: Skeleton): NormalField {
  return (q) => {
    const c = v3.norm(v3.sub(q, sk.centre)); let x = 0, y = 0, z = 0, W = 1e-6;
    for (const k of sk.clumps) {
      const dx = q[0] - k.c[0], dy = q[1] - k.c[1], dz = q[2] - k.c[2], l2 = (dx * dx + dy * dy + dz * dz) / (k.r * k.r); if (l2 > 5) continue;
      const w = Math.exp(-1.8 * l2), s = w / (k.r * Math.max(0.4, Math.sqrt(l2))); x += dx * s; y += dy * s; z += dz * s; W += w;
    }
    const f = 0.62 * Math.min(1, W * 3) / W;
    return v3.norm([c[0] * 0.6 + x * f, c[1] * 0.6 + y * f + 0.18, c[2] * 0.6 + z * f]);
  };
}
const coneField = (sk: Skeleton, lift: number): NormalField => (q) => { const d: V3 = [q[0] - sk.centre[0], 0, q[2] - sk.centre[2]], l = Math.hypot(d[0], d[2]) || 1, k = Math.min(1, l / 0.5); return v3.norm([(d[0] / l) * k, lift + (1 - k) * 0.6, (d[2] / l) * k]); };

/** Birch bark lives in the leaf atlas: wrap it once or twice round the stem and mirror it up the stem. */
const BIRCH_TILE = cellSize('birch_bark')[1];
function birchUV(rm: number): NonNullable<LimbOpts['uv']> {
  const [u0, v0, u1, v1] = cellUV('birch_bark', 3), wraps = Math.max(1, Math.round((Math.PI * 2 * rm) / 0.36));
  return (u, v) => { const x = u * wraps, fx = x - Math.floor(x), m = Math.floor(x) % 2 ? 1 - fx : fx, t = v / BIRCH_TILE, k = Math.floor(t + 1e-4), ft = Math.min(1, Math.max(0, t - k)), y = k % 2 ? 1 - ft : ft; return [u0 + (wraps > 1 ? m : u) * (u1 - u0), v0 + y * (v1 - v0)]; };
}

function buildTree(def: SpeciesDef, variant: number): TreeModel {
  const seed = def.species * 1009 + variant * 97 + 11, h = def.variants[variant]!, broad = def.kind === 'broadleaf';
  const con = broad ? undefined : growConifer(def, variant, seed), sk: Skeleton = con ?? growBroadleaf(h, seed), list = chains(sk.nodes);
  const size = h.leaf ?? 1, share = h.cards ?? 1, tw = broad ? shoots(sk, def, size, seed + 5) : [], field = broad ? crownField(sk) : coneField(sk, def.kind === 'spruce' ? 0.45 : 0.6);
  const wood: Geo[] = [], leaves: Geo[] = [];
  const barkOf = (c: Chain, r: number) => (r < 0.013 ? def.twig : def.birch && r < 0.026 && c.level > 0 ? def.twig : def.bark), special = def.birch ? (c: Chain) => birchUV(Math.max(...c.r)) : undefined, tile = def.birch ? BIRCH_TILE : 1;
  for (let l = 0; l < 3; l++) {
    const g = new Geo(), W = broad ? WOOD[l]! : { ...WOOD[l]!, budget: [1500, 300, 42][l]! }, on = woodMesh(g, list, W, barkOf, tile, special);
    if (broad) winterTwigs(g, sk, on, def, [Math.round(SLIVER[l]![0] * Math.min(1, share * 1.6)), SLIVER[l]![1], SLIVER[l]![2]], seed + 21, size);
    wood.push(g);
  }
  // near: folded shoots outside, flat clumps filling in behind; further out: fewer, larger clumps
  const room = (l: number) => TREE_BUDGET[l]! - wood[l]!.triangleCount - 4;
  let near: Card[];
  if (broad) { const n = Math.floor((Math.min(def.cards * 2, room(0)) * share) / (4 * (1 - def.clumpShare) + 2 * def.clumpShare)); near = leafCloud(sk, tw, def, seed + 41, n, size, h.clear * 0.92); }
  else near = spread(con!.cards, (c) => v3.add(c.p, v3.scale(c.a, c.w * 0.5)), Math.min(def.cards, Math.floor(room(0) / 2)), seed + 41);
  const mid = mergeCards(near, Math.floor((room(1) / 2) * share), def.clump, 0.95, seed + 51), far = mergeCards(near, Math.floor((room(2) / 2) * Math.sqrt(share)), def.clump, broad ? 1.3 : 1.02, seed + 61, 0.4, 0.75);
  for (const c of [near, mid, far]) { const g = new Geo(); emitCards(g, c, LEAF, field, 0.09); leaves.push(g); }
  return { species: def.species, variant, height: sk.height, wood, leaves, lodDist: share < 1 ? [24, 60] : [30, 80] };
}

export function buildTrees(): TreeModel[] {
  return SPECIES.flatMap((def) => def.variants.map((_, v) => buildTree(def, v)));
}
