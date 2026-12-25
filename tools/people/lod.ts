/**
 * Levels of detail 0 and 1: drops what can never be seen, then collapses edges by a common error budget. The error also counts
 * how far a vertex would stray in a handful of real poses (so elbows and knees keep their loops) and is magnified on the head.
 */
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import type { PartKind } from './atlas.ts';
import { basis, directions, rasterise } from './raster.ts';
import { N, palette } from './rig.ts';
import { type Mesh, skinPoints } from './skin.ts';
import type { V3 } from './math.ts';

await MeshoptSimplifier.ready; await MeshoptEncoder.ready;

/** Front-facing pixels seen of every triangle, over many view directions and the given poses. */
export function visibility(m: Pick<Mesh, 'positions' | 'joints' | 'weights' | 'indices'>, poses: Float32Array[], views: number, pxPerMetre: number, opaque: (t: number, b0: number, b1: number) => boolean, focus?: { at: V3; size: number }[]): Uint32Array {
  const seen = new Uint32Array(m.indices.length / 3), dirs = directions(views);
  poses.forEach((M, i) => {
    const p = skinPoints(M, m), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < p.length; k++) { lo[k % 3] = Math.min(lo[k % 3]!, p[k]!); hi[k % 3] = Math.max(hi[k % 3]!, p[k]!); }
    const f = focus?.[i], c = f ? f.at : lo.map((v, k) => (v + hi[k]!) / 2), R = f ? f.size : Math.hypot(...lo.map((v, k) => hi[k]! - v)), S = Math.ceil(R * pxPerMetre), o: number[] = [c[0]!, c[1]!, c[2]!];
    for (const d of dirs) {
      const { right, up } = basis(d), r = rasterise(p, m.indices, right, up, d, o, pxPerMetre, S, S, opaque, false);
      for (const t of r.tri) if (t >= 0) seen[t]!++;
    }
  });
  return seen;
}

/** Keeps triangles that are visible, plus any that touch one (so no pinholes open up). */
export function keepVisible(m: Pick<Mesh, 'positions' | 'indices'>, seen: Uint32Array, min: number): number[] {
  const key = (v: number) => `${Math.round(m.positions[v * 3]! * 2e4)},${Math.round(m.positions[v * 3 + 1]! * 2e4)},${Math.round(m.positions[v * 3 + 2]! * 2e4)}`;
  const hot = new Set<string>(), out: number[] = [];
  for (let t = 0; t < seen.length; t++) if (seen[t]! >= min) for (let k = 0; k < 3; k++) hot.add(key(m.indices[t * 3 + k]!));
  for (let t = 0; t < seen.length; t++) { let n = 0; for (let k = 0; k < 3; k++) if (hot.has(key(m.indices[t * 3 + k]!))) n++; if (seen[t]! >= min || n >= 2) out.push(t); }
  return out;
}

/** How far a triangle faces away from the body's vertical axis (cards near the head). */
function outward(m: Pick<Mesh, 'positions' | 'indices'>, t: number): number {
  const p = [0, 1, 2].map((k) => { const v = m.indices[t * 3 + k]! * 3; return [m.positions[v]!, m.positions[v + 1]!, m.positions[v + 2]!]; }) as [number[], number[], number[]], u = p[1].map((x, i) => x - p[0][i]!), w = p[2].map((x, i) => x - p[0][i]!);
  const n = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!], c = [0, 1, 2].map((i) => (p[0][i]! + p[1][i]! + p[2][i]!) / 3);
  return n[0]! * c[0]! + n[1]! * 0.03 + n[2]! * c[2]!;
}

/** Hair cards come as front/back twins. Returns the outward one of each pair, and its twin (-1 = none). */
export function splitTwins(m: Pick<Mesh, 'positions' | 'indices'>, tris: number[]): { tri: number; twin: number }[] {
  const id = (v: number) => `${Math.round(m.positions[v * 3]! * 1e4)},${Math.round(m.positions[v * 3 + 1]! * 1e4)},${Math.round(m.positions[v * 3 + 2]! * 1e4)}`;
  const seen = new Map<string, { tri: number; twin: number }>();
  for (const t of tris) {
    const k = [0, 1, 2].map((i) => id(m.indices[t * 3 + i]!)).sort().join('|'), was = seen.get(k);
    if (!was) seen.set(k, { tri: t, twin: -1 }); else if (outward(m, t) > outward(m, was.tri)) { was.twin = was.tri; was.tri = t; } else was.twin = t;
  }
  return [...seen.values()];
}

export interface LodInput { mesh: Mesh; tris: number[]; kinds: PartKind[]; /** visible pixels per triangle */ seen: Uint32Array; /** real poses the shape has to survive */ poses: Float32Array[]; headAt: V3; /** tip of the nose, more or less */ faceAt: V3; handAt: { L: V3; R: V3 }; /** is this texture position on the vertex's own island? */ onIsland(v: number, x: number, y: number): boolean }
export interface LodOptions {
  budget: number; /** magnification of errors */ head: number; hand: number; normal: number; uv: number;
  /** hair cards: share of the budget they may take, and the error allowed on them (magnified metres) */ hair: number; hairError: number;
  /** triangles kept per eyeball, and for teeth and tongue together */ eye: number; mouth: number; /** metres the eyeballs move forward, so that coarse lids do not swallow them */ eyeOut?: number; /** extra weight of the normals on the front of the face */ face: number; prune: boolean; skip?: PartKind[]; /** weight of the jaw moves to the head: the mouth stays shut */ shut?: boolean; /** vertices that must stay where they are */ hold?: Set<number>;
}

export function buildLod(inp: LodInput, o: LodOptions): { mesh: Mesh; error: number; parts: Record<string, number> } {
  const { mesh: m, poses } = inp, n = m.positions.length / 3, headBones = new Set([palette(N.head!), palette(N.jaw!)]);
  const handBones = { L: new Set<number>(), R: new Set<number>() };
  for (const [name, i] of Object.entries(N)) { const q = /^(hand|thumb|thumbTip|index|indexTip|fingers|fingersTip)([LR])$/.exec(name); if (q) handBones[q[2] as 'L' | 'R'].add(palette(i)); }
  const share = (v: number, set: Set<number>) => { let s = 0; for (let k = 0; k < 4; k++) if (set.has(m.joints[v * 4 + k]!)) s += m.weights[v * 4 + k]!; return s / 255; };

  // magnified copy of the bind pose
  const P = new Float32Array(n * 3), mag = new Float32Array(n), anchor: V3[] = new Array(n);
  for (let v = 0; v < n; v++) {
    const h = share(v, headBones), l = share(v, handBones.L), r = share(v, handBones.R), c = (anchor[v] = h > 0.01 ? inp.headAt : l > r ? inp.handAt.L : inp.handAt.R);
    const s = 1 + (o.head - 1) * h + (o.hand - 1) * Math.max(l, r); mag[v] = s;
    for (let k = 0; k < 3; k++) P[v * 3 + k] = c[k]! + (m.positions[v * 3 + k]! - c[k]!) * s;
  }
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < P.length; k++) { lo[k % 3] = Math.min(lo[k % 3]!, P[k]!); hi[k % 3] = Math.max(hi[k % 3]!, P[k]!); }
  const extent = Math.max(...lo.map((v, k) => hi[k]! - v));

  // attributes: normal (stronger where shading makes the likeness: eyes, nose, mouth), uv, displacement in each pose
  const A = 5 + poses.length * 3, at = new Float32Array(n * A), moved = poses.map((M) => skinPoints(M, m)), F = inp.faceAt;
  for (let v = 0; v < n; v++) {
    const s = mag[v]!, q = Math.hypot(m.positions[v * 3]! - F[0], (m.positions[v * 3 + 1]! - F[1]) * 0.85, m.positions[v * 3 + 2]! - F[2]), f = share(v, headBones) * Math.max(0, Math.min(1, (0.115 - q) / 0.05)); let i = v * A;
    for (let k = 0; k < 3; k++) at[i++] = m.normals[v * 3 + k]! * s * (1 + o.face * f);
    for (let k = 0; k < 2; k++) at[i++] = m.uvs[v * 2 + k]! * s;
    for (const q of moved) for (let k = 0; k < 3; k++) at[i++] = (q[v * 3 + k]! - m.positions[v * 3 + k]!) * s;
  }
  const weigh = (normal: number, uv: number, pose: number) => [normal, normal, normal, uv, uv, ...poses.flatMap(() => [pose, pose, pose])].map((x) => x / extent);
  const w = weigh(o.normal, o.uv, 0.5), wh = weigh(0.004, 0.25, 0); // cards: outline and strands matter, bending does not

  const use = inp.tris.filter((t) => !o.skip?.includes(inp.kinds[t]!)), kind = (...ks: PartKind[]) => use.filter((t) => ks.includes(inp.kinds[t]!)), idxOf = (ts: number[]) => Uint32Array.from(ts.flatMap((t) => [m.indices[t * 3]!, m.indices[t * 3 + 1]!, m.indices[t * 3 + 2]!]));
  const lock = new Uint8Array(n); for (const v of o.hold ?? []) lock[v] = 1;
  const run = (idx: Uint32Array, e: number, prune: boolean, weights: number[], target = 0): Part => {
    if (!idx.length) return { idx, p: P, at };
    const i = idx.slice(), p = P.slice(), a = at.slice(), [count] = MeshoptSimplifier.simplifyWithUpdate(i, p, 3, a, A, weights, lock, Math.min(target * 3, i.length), e, prune ? ['ErrorAbsolute', 'Prune'] : ['ErrorAbsolute']);
    return { idx: i.slice(0, count), p, at: a };
  };
  // eyeballs: small, but nobody forgives a missing one
  const eyes = groups(m, kind('eye')).map((g) => run(idxOf(g), 0.05, false, w, o.eye)), eyeTris = eyes.reduce((s, q) => s + q.idx.length / 3, 0);
  // teeth and tongue only close the dark gap of a talking mouth
  const teeth = run(idxOf(kind('mouth')), 0.05, true, w, o.mouth);

  // hair: thin the strips a little, then keep the sides that show most for their triangles; glasses go first, people are known by them
  const cards = splitTwins(m, kind('hair', 'glasses')), twinOf = new Map(cards.map((c) => [c.tri, c.twin])), room = o.budget * o.hair, strips = groups(m, cards.map((c) => c.tri), false);
  const thin = (e: number) => strips.map((g) => run(idxOf(g), e, false, wh)), size = (l: Part[]) => l.reduce((s, q, i) => s + (q.idx.length / 3) * (twinOf.get(strips[i]![0]!)! >= 0 ? 2 : 1), 0);
  let hairE = 2e-4, hair = thin(hairE); while (size(hair) > room && hairE < o.hairError) { hairE = Math.min(o.hairError, hairE * 1.5); hair = thin(hairE); }
  const sides = hair.flatMap((q, i) => [false, true].map((back) => ({ q, back, cost: q.idx.length / 3, first: inp.kinds[strips[i]![0]!] === 'glasses', seen: strips[i]!.reduce((s, t) => { const u = back ? twinOf.get(t)! : t; return s + (u < 0 ? 0 : inp.seen[u]!); }, 0) }))).filter((x) => x.cost && x.seen).sort((x, y) => Number(y.first) - Number(x.first) || y.seen / y.cost - x.seen / x.cost);
  let hairTris = 0; const fronts: Part[] = [], backs: Part[] = [];
  for (const x of sides) if (hairTris + x.cost <= room) { hairTris += x.cost; (x.back ? backs : fronts).push(x.q); }

  const solid = idxOf(use.filter((t) => !['eye', 'mouth', 'hair', 'glasses'].includes(inp.kinds[t]!))), left = o.budget - eyeTris - hairTris - teeth.idx.length / 3;
  let e0 = 1e-5, e1 = 0.3, body = run(solid, e0, o.prune, w), error = e0;
  if (body.idx.length / 3 > left) for (let i = 0; i < 18; i++) { const e = Math.sqrt(e0 * e1), q = run(solid, e, o.prune, w); if (q.idx.length / 3 <= left) { e1 = e; body = q; error = e; } else e0 = e; }

  const fixed = (q: Part): Mesh => {
    const r: Mesh = { ...m, positions: m.positions.slice(), normals: m.normals.slice(), uvs: m.uvs.slice() };
    for (const v of new Set(q.idx)) {
      const c = anchor[v]!, s = mag[v]!, i = v * A; let l = 0;
      for (let k = 0; k < 3; k++) { r.positions[v * 3 + k] = c[k]! + (q.p[v * 3 + k]! - c[k]!) / s; l += q.at[i + k]! ** 2; }
      l = Math.sqrt(l) || 1; for (let k = 0; k < 3; k++) r.normals[v * 3 + k] = q.at[i + k]! / l;
      const tu = q.at[i + 3]! / s, tv = q.at[i + 4]! / s; if (inp.onIsland(v, tu, tv)) { r.uvs[v * 2] = tu; r.uvs[v * 2 + 1] = tv; } // else keep the original spot
    }
    return r;
  };
  const shut = o.shut ?? false, piece = (q: Part, back = false, out = 0) => { const r = fixed(q); if (out) for (const v of new Set(q.idx)) r.positions[v * 3 + 2]! -= out; return compact(r, q.idx, shut, back); };
  // outward side of every card first, then the inward sides: right with back-face culling, and without it the outward one wins the depth test
  const mesh = join(piece(body), piece(teeth), ...eyes.map((q) => piece(q, false, o.eyeOut)), ...fronts.map((q) => piece(q)), ...backs.map((q) => piece(q, true)));
  return { mesh, error, parts: { solid: body.idx.length / 3, teeth: teeth.idx.length / 3, cards: hairTris, strips: strips.length * 2, kept: fronts.length + backs.length, hairMm: Math.round(hairE * 1e4) / 10 } };
}

/** Connected pieces, joined where positions coincide or only through shared vertices. */
function groups(m: Pick<Mesh, 'positions' | 'indices'>, tris: number[], byPlace = true): number[][] {
  const at = new Map<string | number, number>(), par = tris.map((_, i) => i), find = (x: number): number => { while (par[x] !== x) { par[x] = par[par[x]!]!; x = par[x]!; } return x; };
  tris.forEach((t, i) => { for (let k = 0; k < 3; k++) { const v = m.indices[t * 3 + k]!, s = byPlace ? `${Math.round(m.positions[v * 3]! * 2e4)},${Math.round(m.positions[v * 3 + 1]! * 2e4)},${Math.round(m.positions[v * 3 + 2]! * 2e4)}` : v, j = at.get(s); if (j === undefined) at.set(s, i); else par[find(i)] = find(j); } });
  const g = new Map<number, number[]>(); tris.forEach((t, i) => { const r = find(i), q = g.get(r); if (q) q.push(t); else g.set(r, [t]); });
  return [...g.values()];
}

interface Part { idx: Uint32Array; p: Float32Array; at: Float32Array }

/** Gathers the used vertices and orders everything for the vertex cache. `back` turns the triangles around (normals stay: hair is lit as a volume). */
function compact(m: Mesh, tris: Uint32Array, shut: boolean, back = false): Mesh {
  const map = new Map<number, number>(), order: number[] = [], idx: number[] = [];
  const use = (v: number) => { let i = map.get(v); if (i === undefined) { i = order.length; order.push(v); map.set(v, i); } return i; };
  for (let t = 0; t < tris.length; t += 3) { const a = use(tris[t]!), b = use(tris[t + 1]!), c = use(tris[t + 2]!); idx.push(a, back ? c : b, back ? b : c); }
  const n = order.length, r: Mesh = { positions: new Float32Array(n * 3), normals: new Float32Array(n * 3), uvs: new Float32Array(n * 2), joints: new Uint8Array(n * 4), weights: new Uint8Array(n * 4), indices: Uint32Array.from(idx) };
  order.forEach((v, i) => {
    r.positions.set(m.positions.subarray(v * 3, v * 3 + 3), i * 3); r.normals.set(m.normals.subarray(v * 3, v * 3 + 3), i * 3); r.uvs.set(m.uvs.subarray(v * 2, v * 2 + 2), i * 2);
    for (let a = 0; a < 4; a++) { const j = m.joints[v * 4 + a]!; r.joints[i * 4 + a] = shut && j === palette(N.jaw!) ? palette(N.head!) : j; r.weights[i * 4 + a] = m.weights[v * 4 + a]!; }
  });
  return reorder(r);
}

/** Removes triangles and the vertices only they used; everything else keeps its order. */
export function without(m: Mesh, gone: Set<number>): Mesh {
  if (!gone.size) return m;
  const keep = Array.from({ length: m.indices.length / 3 }, (_, t) => t).filter((t) => !gone.has(t)), map = new Map<number, number>(), order: number[] = [], idx: number[] = [];
  for (const t of keep) for (let k = 0; k < 3; k++) { const v = m.indices[t * 3 + k]!; let i = map.get(v); if (i === undefined) { i = order.length; order.push(v); map.set(v, i); } idx.push(i); }
  const pick = <T extends Float32Array | Uint8Array>(a: T, n: number, make: (l: number) => T): T => { const r = make(order.length * n); order.forEach((v, i) => { for (let k = 0; k < n; k++) r[i * n + k] = a[v * n + k]!; }); return r; }, f = (l: number) => new Float32Array(l), b = (l: number) => new Uint8Array(l);
  return { positions: pick(m.positions, 3, f), normals: pick(m.normals, 3, f), uvs: pick(m.uvs, 2, f), joints: pick(m.joints, 4, b), weights: pick(m.weights, 4, b), indices: Uint32Array.from(idx) };
}

/** Vertex-cache and fetch order. */
export function reorder(m: Mesh): Mesh {
  if (!m.indices.length) return { ...m, positions: new Float32Array(0), normals: new Float32Array(0), uvs: new Float32Array(0), joints: new Uint8Array(0), weights: new Uint8Array(0) };
  const idx = m.indices.slice(), [remap, unique] = MeshoptEncoder.reorderMesh(idx, true, false);
  const n = unique, r: Mesh = { positions: new Float32Array(n * 3), normals: new Float32Array(n * 3), uvs: new Float32Array(n * 2), joints: new Uint8Array(n * 4), weights: new Uint8Array(n * 4), indices: idx };
  for (let v = 0; v < remap.length; v++) {
    const i = remap[v]!; if (i === 0xffffffff) continue;
    r.positions.set(m.positions.subarray(v * 3, v * 3 + 3), i * 3); r.normals.set(m.normals.subarray(v * 3, v * 3 + 3), i * 3); r.uvs.set(m.uvs.subarray(v * 2, v * 2 + 2), i * 2);
    r.joints.set(m.joints.subarray(v * 4, v * 4 + 4), i * 4); r.weights.set(m.weights.subarray(v * 4, v * 4 + 4), i * 4);
  }
  return r;
}
/** Concatenates meshes. */
export function join(...ms: Mesh[]): Mesh {
  const n = ms.reduce((s, m) => s + m.positions.length / 3, 0), k = ms.reduce((s, m) => s + m.indices.length, 0);
  const r: Mesh = { positions: new Float32Array(n * 3), normals: new Float32Array(n * 3), uvs: new Float32Array(n * 2), joints: new Uint8Array(n * 4), weights: new Uint8Array(n * 4), indices: new Uint32Array(k) };
  let v = 0, i = 0;
  for (const m of ms) {
    r.positions.set(m.positions, v * 3); r.normals.set(m.normals, v * 3); r.uvs.set(m.uvs, v * 2); r.joints.set(m.joints, v * 4); r.weights.set(m.weights, v * 4);
    for (let q = 0; q < m.indices.length; q++) r.indices[i + q] = m.indices[q]! + v;
    v += m.positions.length / 3; i += m.indices.length;
  }
  return r;
}
