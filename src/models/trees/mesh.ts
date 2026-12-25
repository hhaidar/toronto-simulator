/** Turns skeletons into wood meshes and leaf-card clouds at three levels of detail. */
import { Geo, rng, v3, type V3 } from '../../core/geo.ts';
import { cellSize, cellUV, type CellName } from './atlas.ts';
import type { Chain } from './grow.ts';

const TAU = Math.PI * 2, UP: V3 = [0, 1, 0];

// ---- wood ---------------------------------------------------------------------------------------------------------

/** Indices of the points a limb needs so that neither its line nor its radius strays further than `tol`. */
function simplify(p: V3[], r: number[], tol: number): number[] {
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  const go = (a: number, b: number): void => {
    let worst = 0, at = -1;
    const ab = v3.sub(p[b]!, p[a]!), l2 = v3.dot(ab, ab) || 1e-9;
    for (let i = a + 1; i < b; i++) {
      const t = Math.min(1, Math.max(0, v3.dot(v3.sub(p[i]!, p[a]!), ab) / l2)), e = v3.len(v3.sub(p[i]!, v3.add(p[a]!, v3.scale(ab, t)))) + 0.7 * Math.abs(r[i]! - (r[a]! + (r[b]! - r[a]!) * t));
      if (e > worst) { worst = e; at = i; }
    }
    if (worst > tol) { keep[at] = 1; go(a, at); go(at, b); }
  };
  go(0, p.length - 1);
  return [...keep.keys()].filter((i) => keep[i]);
}

export interface LimbOpts { sides: number; /** Metres per bark repeat, circumference is snapped to it. */ tile: number; root?: boolean; /** Close the end to a point. */ point?: boolean; seed?: number; /** Rewrites (u, v) for atlas-mapped bark. */ uv?: (u01: number, v: number) => [number, number] }

/** Tapered bark tube with root flare. */
export function limb(g: Geo, p: V3[], r: number[], o: LimbOpts): void {
  const n = p.length, { sides } = o, base = g.vertexCount, rmax = Math.max(...r), circ = TAU * rmax;
  const U = circ > o.tile * 0.7 ? Math.max(1, Math.round(circ / o.tile)) * o.tile : circ, ph = (o.seed ?? 0) * 1.7;
  let d0 = v3.norm(v3.sub(p[1]!, p[0]!)), t: V3 = v3.norm(v3.cross(Math.abs(d0[1]) > 0.9 ? [1, 0, 0] : UP, d0)), v = 0;
  for (let i = 0; i < n; i++) {
    const d = v3.norm(v3.sub(p[Math.min(n - 1, i + 1)]!, p[Math.max(0, i - 1)]!));
    t = v3.norm(v3.sub(t, v3.scale(d, v3.dot(t, d))));
    const s = v3.cross(d, t);
    if (i) v += v3.len(v3.sub(p[i]!, p[i - 1]!));
    const slope = i < n - 1 ? (r[i]! - r[i + 1]!) / (v3.len(v3.sub(p[i + 1]!, p[i]!)) || 1) : i ? (r[i - 1]! - r[i]!) / (v3.len(v3.sub(p[i]!, p[i - 1]!)) || 1) : 0;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU, c = Math.cos(a), q = Math.sin(a), y = p[i]![1];
      let R = r[i]!;
      if (o.root) R *= 1 + 0.045 * Math.sin(2 * a + y * 1.3 + ph) + 0.035 * Math.sin(3 * a - y * 2.1 + ph) + Math.exp(-y / 0.2) * (0.42 + 0.26 * Math.sin(4 * a + ph) + 0.12 * Math.sin(7 * a + ph * 2));
      const dir: V3 = [t[0] * c + s[0] * q, t[1] * c + s[1] * q, t[2] * c + s[2] * q], m = v3.norm(v3.add(dir, v3.scale(d, slope)));
      const w = o.uv ? o.uv(j / sides, v) : ([(j / sides) * U, v] as [number, number]);
      const q3 = v3.add(p[i]!, v3.scale(dir, o.point && i === n - 1 ? 0 : R)); if (o.root && !i) q3[1] = 0;
      g.v(q3, m, w[0], w[1]);
    }
    d0 = d;
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) {
    const a = base + i * (sides + 1) + j, b = a + sides + 1;
    if (o.point && i === n - 2) g.tri(a, a + 1, b); else { g.tri(a, a + 1, b + 1); g.tri(a, b + 1, b); }
  }
}

/** Three-sided needle for twigs: 3 triangles. */
export function spike(g: Geo, a: V3, b: V3, r: number): void {
  const d = v3.norm(v3.sub(b, a)), t = v3.norm(v3.cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : UP, d)), s = v3.cross(d, t), L = v3.len(v3.sub(b, a)), k = g.vertexCount;
  for (let j = 0; j < 3; j++) { const q = (j / 3) * TAU, n: V3 = v3.add(v3.scale(t, Math.cos(q)), v3.scale(s, Math.sin(q))); g.v(v3.add(a, v3.scale(n, r)), n, j * r * 2, 0); g.v(b, v3.norm(v3.add(n, v3.scale(d, 0.6))), j * r * 2, L); }
  for (let j = 0; j < 3; j++) { const m = (j + 1) % 3; g.tri(k + j * 2, k + m * 2, k + j * 2 + 1); }
}

/** Finest twig: one triangle from a hair-wide base to a point, facing `n`. Needs a two-sided material. */
export function sliver(g: Geo, a: V3, b: V3, width: number, n: V3): void {
  const d = v3.norm(v3.sub(b, a)), s = v3.scale(v3.norm(v3.cross(d, n)), width / 2), m = v3.norm(v3.sub(n, v3.scale(d, v3.dot(n, d))));
  const L = v3.len(v3.sub(b, a)); g.tri(g.v(v3.sub(a, s), m, 0, 0), g.v(v3.add(a, s), m, width, 0), g.v(b, m, width / 2, L));
}

/** The point of a line that is closest to `q`. */
function nearestOn(P: V3[], q: V3): V3 {
  let best = P[0]!, bd = 1e9;
  for (let i = 1; i < P.length; i++) { const a = P[i - 1]!, ab = v3.sub(P[i]!, a), s = v3.add(a, v3.scale(ab, Math.min(1, Math.max(0, v3.dot(v3.sub(q, a), ab) / (v3.dot(ab, ab) || 1e-9))))), d = v3.len(v3.sub(q, s)); if (d < bd) { bd = d; best = s; } }
  return best;
}

export interface WoodLod {
  budget: number;
  /** Allowed deviation in metres for thick and thin wood. */ tol: [number, number];
  /** Side counts by radius, thickest first. */ sides: [number, number][]; min: number;
  /** Thinnest drawn radius, so distant limbs do not vanish between pixels. */ minR: number;
  /** Chains thinner than this become straight-ish spikes. */ spikeR: number;
}

/**
 * Mesh chains outwards from the trunk, most important first, until the triangle budget is used up. A limb is only drawn
 * if the limb carrying it is, and starts on the line as drawn, not as grown, so nothing floats. Returns the skeleton
 * nodes that ended up on drawn wood, each with its place there.
 */
export function woodMesh(g: Geo, list: Chain[], lod: WoodLod, bark: (c: Chain, r: number) => number, tile: number, special?: (c: Chain) => LimbOpts['uv'] | undefined): Map<number, V3> {
  const cost = (sides: number, pts: number, point: boolean) => (pts - 1) * sides * 2 - (point ? sides : 0), limit = g.triangleCount + lod.budget, on = new Map<number, V3>();
  const info = list.map((c) => { const len = c.p.reduce((s, q, i) => (i ? s + v3.len(v3.sub(q, c.p[i - 1]!)) : 0), 0), rm = Math.max(...c.r.slice(c.parent < 0 ? 0 : 1)); return { len, rm, w: len * (rm + 0.004) }; });
  const open = list.map((c, k) => (c.parent < 0 ? k : -1)).filter((k) => k >= 0);
  while (open.length) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (info[open[i]!]!.w > info[open[bi]!]!.w) bi = i;
    const k = open.splice(bi, 1)[0]!, c = list[k]!, { rm, len } = info[k]!, root = c.parent < 0;
    if (!root && len < 0.2) continue;
    const r = c.r.map((x) => Math.max(lod.minR, x)), thin = Math.min(1, Math.max(0, (0.05 - rm) / 0.04));
    const keep = simplify(c.p, r, lod.tol[0] + (lod.tol[1] - lod.tol[0]) * thin);
    let sides = lod.min; for (const [R, s] of lod.sides) if (rm >= R) { sides = s; break; }
    let P = keep.map((i) => c.p[i]!), Q = keep.map((i) => r[i]!);
    if (root) { // rings where the flare needs them
      const ys = lod.budget > 1000 ? [0, 0.07, 0.18, 0.42, 0.9] : lod.budget > 100 ? [0, 0.16, 0.6] : [0, 0.4], np: V3[] = [], nr: number[] = [];
      for (const y of ys) { let i = 1; while (i < c.p.length - 1 && c.p[i]![1] < y) i++; const a = c.p[i - 1]!, b = c.p[i]!, t = Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1] || 1))); np.push(v3.lerp(a, b, t)); nr.push(r[i - 1]! + (r[i]! - r[i - 1]!) * t); }
      const lastY = ys.at(-1)! + 0.25; Q = [...nr, ...keep.filter((i) => c.p[i]![1] > lastY).map((i) => r[i]!)]; P = [...np, ...P.filter((q) => q[1] > lastY)];
    }
    const uv = special?.(c), point = !root || Q.at(-1)! < 0.03;
    if (uv && rm > 0.02) { // atlas bark wants rings on tile borders
      const at: number[] = [0]; for (let i = 1; i < P.length; i++) at.push(at[i - 1]! + v3.len(v3.sub(P[i]!, P[i - 1]!)));
      const np: V3[] = [P[0]!], nr = [Q[0]!];
      for (let i = 1; i < P.length; i++) { for (let q = Math.floor(at[i - 1]! / tile) + 1; q * tile < at[i]! - 0.02; q++) { const t = (q * tile - at[i - 1]!) / (at[i]! - at[i - 1]!); if (t > 0.02) { np.push(v3.lerp(P[i - 1]!, P[i]!, t)); nr.push(Q[i - 1]! + (Q[i]! - Q[i - 1]!) * t); } } np.push(P[i]!); nr.push(Q[i]!); }
      P = np; Q = nr;
    }
    if (!root) P[0] = on.get(c.id[0]!) ?? P[0]!;
    let left = limit - g.triangleCount;
    if (rm < lod.spikeR && P.length > 3) { const m = Math.round((c.p.length - 1) * 0.5); P = [P[0]!, c.p[m]!, P.at(-1)!]; Q = [Q[0]!, r[m]!, Q.at(-1)!]; }
    if (cost(sides, P.length, point) > left) { sides = 3; P = [P[0]!, P.at(-1)!]; Q = [Q[0]!, Q.at(-1)!]; }
    left -= cost(sides, P.length, point); if (left < 0) break;
    g.use(bark(c, rm));
    limb(g, P, Q, { sides, tile, root, point, seed: k, uv: uv && rm > 0.02 ? uv : undefined });
    c.id.forEach((i, j) => { if (!on.has(i)) on.set(i, nearestOn(P, c.p[j]!)); });
    open.push(...c.kids);
  }
  return on;
}

// ---- foliage --------------------------------------------------------------------------------------------------------

export interface Card {
  /** Where the shoot is attached, its direction and the facing of the card. */ p: V3; a: V3; n: V3;
  /** Length along the shoot in metres. */ w: number;
  cell: CellName;
  /** 0 lit outside … 2 deep inside. */ lvl: 0 | 1 | 2;
  /** Fraction of the card lying behind the attachment point. */ back?: number;
  /** Roof angle in radians, see emitCards. */ fold?: number;
}

/** Direction leaves appear to face at a point of the crown. */
export type NormalField = (q: V3) => V3;

/**
 * Cards to triangles. `fold` > 0 bends a card along its shoot like a roof, so it never disappears edge-on (4 triangles
 * instead of 2).
 */
export function emitCards(g: Geo, cards: Card[], mats: [number, number, number], field: NormalField, own = 0.14): void {
  for (const c of cards) {
    const [cw, ch] = cellSize(c.cell), h = (c.w * ch) / cw, [u0, v0, u1, v1] = cellUV(c.cell), b = c.back ?? 0, fold = c.fold ?? 0;
    let n = v3.norm(v3.sub(c.n, v3.scale(c.a, v3.dot(c.n, c.a))));
    const p0 = v3.add(c.p, v3.scale(c.a, -b * c.w)), p1 = v3.add(c.p, v3.scale(c.a, (1 - b) * c.w));
    // face the card outwards so front faces and bent normals agree
    if (v3.dot(field(v3.lerp(p0, p1, 0.5)), n) < 0) n = v3.scale(n, -1);
    const s = v3.cross(n, c.a), k = Math.cos(fold) * h * 0.5, q = Math.sin(fold) * h * 0.5;
    const put = (x: V3, m: V3, u: number, v: number) => g.v(x, v3.norm(v3.add(v3.scale(field(x), 1 - own), v3.scale(m, own))), u, v);
    const hi = v3.sub(v3.scale(s, k), v3.scale(n, q)), lo = v3.sub(v3.scale(s, -k), v3.scale(n, q));
    const low = Math.min(p0[1], p1[1]) + Math.min(hi[1], lo[1]) + 0.12 * h; // the corners of a cell are empty
    if (low < 0.04) { p0[1] += 0.04 - low; p1[1] += 0.04 - low; }
    g.use(mats[c.lvl]);
    if (!fold) {
      const i = [put(v3.add(p0, lo), n, u0, v1), put(v3.add(p1, lo), n, u1, v1), put(v3.add(p1, hi), n, u1, v0), put(v3.add(p0, hi), n, u0, v0)] as const;
      g.tri(i[0], i[1], i[2]); g.tri(i[0], i[2], i[3]);
    } else {
      const vm = (v0 + v1) / 2, i = [put(v3.add(p0, lo), n, u0, v1), put(v3.add(p1, lo), n, u1, v1), put(p1, n, u1, vm), put(p0, n, u0, vm), put(v3.add(p1, hi), n, u1, v0), put(v3.add(p0, hi), n, u0, v0)] as const;
      g.tri(i[0], i[1], i[2]); g.tri(i[0], i[2], i[3]); g.tri(i[3], i[2], i[4]); g.tri(i[3], i[4], i[5]);
    }
  }
}

/**
 * Merge a cloud of cards into about `target` larger ones by snapping to a grid whose pitch is found by bisection.
 * `upright` 0..1 turns them to face the horizon, which fills the silhouette seen from far away.
 */
export function mergeCards(cards: Card[], target: number, cell: CellName, grow: number, seed: number, jitter = 0.35, upright = 0): Card[] {
  if (cards.length <= target) return cards;
  const r = rng(seed), off: V3 = [r(), r(), r()], centre = cards.map((c) => v3.add(c.p, v3.scale(c.a, c.w * (0.5 - (c.back ?? 0)))));
  // the grid cell of every card as one number: 10 bits per axis, enough for 100 m at the finest pitch
  const cellsAt = (pitch: number) => centre.map((q) => ((Math.floor(q[0] / pitch + off[0]) & 1023) << 20) | ((Math.floor(q[1] / pitch + off[1]) & 1023) << 10) | (Math.floor(q[2] / pitch + off[2]) & 1023));
  let lo = 0.1, hi = 6, best = cellsAt(hi);
  for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2, c = cellsAt(mid); if (new Set(c).size > target) lo = mid; else { hi = mid; best = c; } }
  const groups = new Map<number, number[]>(); best.forEach((k, i) => { const l = groups.get(k); if (l) l.push(i); else groups.set(k, [i]); });
  const total = cards.reduce((s, c) => s + c.w * c.w, 0), out: Card[] = [];
  for (const l of groups.values()) {
    let p: V3 = [0, 0, 0], a: V3 = [0, 0, 0], n: V3 = [0, 0, 0], lvl = 0, area = 0;
    for (const i of l) { const c = cards[i]!; p = v3.add(p, centre[i]!); a = v3.add(a, c.a); n = v3.add(n, c.n); lvl += c.lvl; area += c.w * c.w; }
    p = v3.scale(p, 1 / l.length);
    const ax = v3.norm(v3.add(v3.norm(a), [(r() - 0.5) * 2 * jitter, (r() - 0.5) * 2 * jitter, (r() - 0.5) * 2 * jitter]));
    n = v3.norm(n); n = [n[0], n[1] * (1 - upright), n[2]];
    out.push({ p, a: ax, n: v3.norm(v3.add(n, [(r() - 0.5) * 2 * jitter, (r() - 0.5) * 2 * jitter, (r() - 0.5) * 2 * jitter])), w: Math.sqrt(area / l.length) * Math.min(1.5, 0.75 + 0.25 * Math.sqrt(l.length / (cards.length / groups.size))), cell, lvl: Math.min(2, Math.round(lvl / l.length)) as 0 | 1 | 2, back: 0.5 });
  }
  // scale so the summed leaf area shrinks only a little: big cards overlap less
  const now = out.reduce((s, c) => s + c.w * c.w, 0), k = Math.sqrt(total / now) * grow;
  for (const c of out) c.w *= k;
  return out;
}

const AROUND = [0, -1, 1]; // own cell first, where most darts that must go meet their neighbour
/**
 * Pick `n` well-spread entries by dart throwing: in random order, an entry stays if none that stayed before it is closer
 * than d, and bisection finds the widest d that still yields n of them. Entries that stayed hang in hashed cells of size
 * d, so every dart meets only its neighbours. Cells that share a bucket do no harm, because the distance decides.
 */
export function spread<T>(items: T[], pos: (t: T) => V3, n: number, seed: number): T[] {
  const N = items.length; if (N <= n) return items;
  const r = rng(seed), key = new Float64Array(N), at = new Float64Array(N * 3), head = new Int32Array(4096), next = new Int32Array(N);
  for (let i = 0; i < N; i++) key[i] = r() * 2 ** 52 + i; // random order, with the index in the low 20 bits
  const order = Array.from(key.sort(), (k) => items[k % 2 ** 20]!); order.forEach((t, i) => at.set(pos(t), i * 3));
  const bucket = (x: number, y: number, z: number) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & 4095;
  /** The first n darts that stay at spacing d, or all of them if there are fewer. */
  const pick = (d: number): number[] => {
    const out: number[] = [], d2 = d * d; head.fill(-1);
    dart: for (let i = 0; i < N && out.length < n; i++) {
      const x = at[i * 3]!, y = at[i * 3 + 1]!, z = at[i * 3 + 2]!, gx = Math.floor(x / d), gy = Math.floor(y / d), gz = Math.floor(z / d);
      for (const a of AROUND) for (const b of AROUND) for (const c of AROUND) for (let j = head[bucket(gx + a, gy + b, gz + c)]!; j >= 0; j = next[j]!) {
        const dx = at[j * 3]! - x, dy = at[j * 3 + 1]! - y, dz = at[j * 3 + 2]! - z; if (dx * dx + dy * dy + dz * dz < d2) continue dart;
      }
      const h = bucket(gx, gy, gz); next[i] = head[h]!; head[h] = i; out.push(i);
    }
    return out;
  };
  let lo = 0.02, hi = 2, best = pick(lo);
  for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2, s = pick(m); if (s.length >= n) { lo = m; best = s; } else hi = m; }
  return best.map((i) => order[i]!);
}
