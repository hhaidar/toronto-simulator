/**
 * The far level of detail (≤ 350 triangles): one closed skin wrapped around body, clothes and hair, with a front and a back
 * photograph of the full model as its texture. No UV seams beyond the silhouette, so it neither sparkles nor bleeds in the
 * small mip levels that matter at 25 m and more.
 */
import { MeshoptSimplifier } from 'meshoptimizer';
import { toLinear, toSrgb } from './atlas.ts';
import { rasterise } from './raster.ts';
import { N, type Pose, type Rig, clonePose, packWeights } from './rig.ts';
import { type Mesh, blend, skinMatrices, skinNormals, skinPoints, unskin } from './skin.ts';
import { reorder } from './lod.ts';
import { type V3, qaxis, qmul } from './math.ts';

/** Bind pose with the legs apart, so trousers do not weld together at the crotch. */
export function starPose(rig: Rig): Pose {
  const p = clonePose({ root: rig.bindPos[0]!, rot: rig.bindRot });
  for (const [s, a] of [['L', -1], ['R', 1]] as const) for (const b of ['thigh', 'calf', 'foot', 'toe']) { const i = N[b + s]!; p.rot[i] = qmul(qaxis([0, 0, 1], a * 0.2), p.rot[i]!); }
  return p;
}

export interface FarSheet { /** atlas rectangle */ x: number; y: number; w: number; h: number }

/** Cuts partly transparent triangles into small ones and keeps the opaque bits, so hair has its real outline. */
function opaqueOnly(m: Mesh, pos: Float32Array, atlas: Uint8Array, size: number, soft: (t: number) => boolean): { pos: Float32Array; idx: Uint32Array; from: Uint32Array; bary: Float32Array } {
  const P: number[] = [], I: number[] = [], from: number[] = [], bary: number[] = [];
  const alpha = (t: number, a: number, b: number) => { const c = 1 - a - b, i = m.indices.subarray(t * 3, t * 3 + 3); let u = 0, v = 0; [a, b, c].forEach((w, k) => { u += m.uvs[i[k]! * 2]! * w; v += m.uvs[i[k]! * 2 + 1]! * w; }); return atlas[(Math.min(size - 1, (v * size) | 0) * size + Math.min(size - 1, (u * size) | 0)) * 4 + 3]! > 127; };
  const add = (t: number, c: [number, number][]) => { for (const [a, b] of c) { const w = [a, b, 1 - a - b]; for (let k = 0; k < 3; k++) { let s = 0; for (let q = 0; q < 3; q++) s += pos[m.indices[t * 3 + q]! * 3 + k]! * w[q]!; P.push(s); } bary.push(a, b); from.push(t); I.push(I.length); } };
  for (let t = 0; t < m.indices.length / 3; t++) {
    if (!soft(t)) { add(t, [[1, 0], [0, 1], [0, 0]]); continue; }
    const K = 6;
    for (let i = 0; i < K; i++) for (let j = 0; j < K - i; j++) for (const up of [true, false]) {
      if (!up && i + j >= K - 1) continue;
      const c: [number, number][] = up ? [[i + 1, j], [i, j + 1], [i, j]] : [[i + 1, j], [i + 1, j + 1], [i, j + 1]], s = c.map(([a, b]) => [a / K, b / K] as [number, number]);
      const mx = (s[0]![0] + s[1]![0] + s[2]![0]) / 3, my = (s[0]![1] + s[1]![1] + s[2]![1]) / 3;
      if (alpha(t, mx, my)) add(t, s);
    }
  }
  return { pos: Float32Array.from(P), idx: Uint32Array.from(I), from: Uint32Array.from(from), bary: Float32Array.from(bary) };
}

/**
 * Membranes over the openings of the clothes (hem, cuffs, collar): one triangle from every open edge to the middle of its opening. With
 * them the inside cannot be reached from outside and the remesher returns one closed skin. Without, it lines a skirt or an open coat
 * with a second skin that eats half of the triangles and, sharing vertices with the outer one, makes normals that cancel out.
 */
function lids(m: Mesh, pos: Float32Array, soft: (t: number) => boolean): number[] {
  const ids = new Map<string, number>(), at: V3[] = [], spot = (v: number) => { const p = tri2(pos, v), s = p.map((x) => Math.round(x * 1e4)).join(); let i = ids.get(s); if (i === undefined) { i = at.length; ids.set(s, i); at.push(p); } return i; };
  const edges = new Map<string, [a: number, b: number, tris: number]>();
  for (let t = 0; t < m.indices.length / 3; t++) if (!soft(t)) {
    const q = [0, 1, 2].map((k) => spot(m.indices[t * 3 + k]!));
    for (let k = 0; k < 3; k++) { const a = q[k]!, b = q[(k + 1) % 3]!, s = a < b ? `${a},${b}` : `${b},${a}`, e = edges.get(s); if (e) e[2]++; else if (a !== b) edges.set(s, [a, b, 1]); }
  }
  const open = [...edges.values()].filter((e) => e[2] === 1), par = at.map((_, i) => i), find = (x: number): number => { while (par[x] !== x) { par[x] = par[par[x]!]!; x = par[x]!; } return x; };
  for (const [a, b] of open) par[find(a)] = find(b);
  const rims = new Map<number, Set<number>>(); for (const [a, b] of open) { const r = find(a), s = rims.get(r) ?? new Set(); s.add(a).add(b); rims.set(r, s); }
  const mid = new Map([...rims].map(([r, s]) => [r, [0, 1, 2].map((k) => [...s].reduce((x, v) => x + at[v]![k]!, 0) / s.size)]));
  return open.flatMap(([a, b]) => [...at[a]!, ...at[b]!, ...mid.get(find(a))!]);
}

function closest(p: V3, a: V3, b: V3, c: V3): [number, number, number, number] {
  // Ericson, closest point on triangle: returns barycentrics and squared distance
  const s = (u: V3, v: V3): V3 => [u[0] - v[0], u[1] - v[1], u[2] - v[2]], d = (u: V3, v: V3) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const ab = s(b, a), ac = s(c, a), ap = s(p, a), d1 = d(ab, ap), d2 = d(ac, ap);
  const fin = (u: number, v: number, w: number): [number, number, number, number] => { const x = a[0] * u + b[0] * v + c[0] * w - p[0], y = a[1] * u + b[1] * v + c[1] * w - p[1], z = a[2] * u + b[2] * v + c[2] * w - p[2]; return [u, v, w, x * x + y * y + z * z]; };
  if (d1 <= 0 && d2 <= 0) return fin(1, 0, 0);
  const bp = s(p, b), d3 = d(ab, bp), d4 = d(ac, bp); if (d3 >= 0 && d4 <= d3) return fin(0, 1, 0);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return fin(1 - v, v, 0); }
  const cp = s(p, c), d5 = d(ab, cp), d6 = d(ac, cp); if (d6 >= 0 && d5 <= d6) return fin(0, 0, 1);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return fin(1 - w, 0, w); }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return fin(0, 1 - w, w); }
  const q = 1 / (va + vb + vc); return fin(va * q, vb * q, vc * q);
}

/** Builds the far mesh and paints its two pictures into `atlas` (RGBA, size²). */
export function buildFar(rig: Rig, src: Mesh, soft: (t: number) => boolean, atlas: Uint8Array, size: number, sheet: FarSheet, budget: number, poses: Float32Array[]): { mesh: Mesh; error: number } {
  const M = skinMatrices(rig, starPose(rig)), pos = skinPoints(M, src), nrm = skinNormals(M, src);
  const cut = opaqueOnly(src, pos, atlas, size, soft);
  const lid = lids(src, pos, soft), whole = new Float32Array(cut.pos.length + lid.length); whole.set(cut.pos); whole.set(lid, cut.pos.length);
  const soup = MeshoptSimplifier.remesh(Uint32Array.from({ length: whole.length / 3 }, (_, i) => i), whole, 3, 200, ['Solve']);
  // weld
  const ids = new Map<string, number>(), V: number[] = [], I: number[] = [];
  for (let k = 0; k < soup.length; k += 3) { const s = `${Math.round(soup[k]! * 1e5)},${Math.round(soup[k + 1]! * 1e5)},${Math.round(soup[k + 2]! * 1e5)}`; let i = ids.get(s); if (i === undefined) { i = V.length / 3; ids.set(s, i); V.push(soup[k]!, soup[k + 1]!, soup[k + 2]!); } I.push(i); }
  let P: Float32Array = Float32Array.from(V), idx: Uint32Array = Uint32Array.from(I);
  idx = outside(P, idx);

  // the nearest spot of the full model: source triangle and barycentrics; if asked for, only among triangles that face the same way as `g`
  const T = cut.idx.length / 3, box = new Float32Array(T * 6), face = new Float32Array(T * 3);
  for (let t = 0; t < T; t++) { const a = tri(cut.pos, t, 0), b = tri(cut.pos, t, 1), c = tri(cut.pos, t, 2); face.set(normal(a, b, c), t * 3); for (let k = 0; k < 3; k++) { box[t * 6 + k] = Math.min(a[k]!, b[k]!, c[k]!); box[t * 6 + 3 + k] = Math.max(a[k]!, b[k]!, c[k]!); } }
  const nearest = (p: V3, g?: V3): { s: number; B: V3 } => {
    let best = Infinity, bt = 0, bb = [1, 0, 0];
    for (let t = 0; t < T; t++) {
      let q = 0; for (let k = 0; k < 3; k++) { const e = Math.max(box[t * 6 + k]! - p[k]!, 0, p[k]! - box[t * 6 + 3 + k]!); q += e * e; } if (q >= best) continue;
      if (g && face[t * 3]! * g[0] + face[t * 3 + 1]! * g[1] + face[t * 3 + 2]! * g[2] <= 0) continue;
      const r = closest(p, tri(cut.pos, t, 0), tri(cut.pos, t, 1), tri(cut.pos, t, 2)); if (r[3] < best) { best = r[3]; bt = t; bb = [r[0], r[1], r[2]]; }
    }
    const B: V3 = [0, 0, 0]; for (let k = 0; k < 3; k++) { const a = cut.bary[(bt * 3 + k) * 2]!, b = cut.bary[(bt * 3 + k) * 2 + 1]!; B[0] += a * bb[k]!; B[1] += b * bb[k]!; B[2] += (1 - a - b) * bb[k]!; }
    return { s: cut.from[bt * 3]!, B };
  };
  // weights and normals from there
  const bind = (at: Float32Array) => {
    const n = at.length / 3, j = new Uint8Array(n * 4), w = new Uint8Array(n * 4), nr = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) {
      const { s, B } = nearest(tri2(at, v));
      const inf = new Map<number, number>(); for (let c = 0; c < 3; c++) { const u = src.indices[s * 3 + c]!; for (let k = 0; k < 4; k++) { const q = (src.weights[u * 4 + k]! / 255) * B[c]!; if (q > 0) inf.set(src.joints[u * 4 + k]!, (inf.get(src.joints[u * 4 + k]!) ?? 0) + q); } for (let k = 0; k < 3; k++) nr[v * 3 + k]! += nrm[u * 3 + k]! * B[c]!; }
      packWeights([...inf], j, w, v);
    }
    return { j, w, nr };
  };
  // simplify in the star pose; displacement in real poses keeps knees and elbows bendable
  const first = MeshoptSimplifier.simplify(idx, P, 3, 9000, 0.02, ['ErrorAbsolute'])[0]; ({ P, idx } = pack(P, first));
  const b0 = bind(P), n = P.length / 3, inv = new Float32Array(n * 3), B = new Float64Array(12);
  for (let v = 0; v < n; v++) { blend(M, b0.j, b0.w, v, B); inv.set(unskin(B, [P[v * 3]!, P[v * 3 + 1]!, P[v * 3 + 2]!]), v * 3); }
  const moved = poses.map((q) => skinPoints(q, { positions: inv, joints: b0.j, weights: b0.w })), A = 3 + poses.length * 3, at = new Float32Array(n * A), head = N.head! - 1;
  const mag = new Float32Array(n), Q = new Float32Array(n * 3), hc: V3 = [0, rig.bindPos[N.neck!]![1], rig.bindPos[N.neck!]![2]];
  for (let v = 0; v < n; v++) { let h = 0; for (let k = 0; k < 4; k++) if (b0.j[v * 4 + k] === head) h += b0.w[v * 4 + k]! / 255; const s = (mag[v] = 1 + 0.5 * h); for (let k = 0; k < 3; k++) Q[v * 3 + k] = hc[k]! + (P[v * 3 + k]! - hc[k]!) * s; let i = v * A; for (let k = 0; k < 3; k++) at[i++] = b0.nr[v * 3 + k]!; for (const q of moved) for (let k = 0; k < 3; k++) at[i++] = (q[v * 3 + k]! - P[v * 3 + k]!) * s; }
  const ext = [0, 1, 2].map((k) => { let a = Infinity, b = -Infinity; for (let v = 0; v < n; v++) { a = Math.min(a, Q[v * 3 + k]!); b = Math.max(b, Q[v * 3 + k]!); } return b - a; }), E = Math.max(...ext);
  const w = [0.02, 0.02, 0.02, ...poses.flatMap(() => [0.35, 0.35, 0.35])].map((x) => x / E);
  const [less, err] = MeshoptSimplifier.simplifyWithAttributes(idx, Q, 3, at, A, w, null, budget * 3, 1, ['Prune']);
  const keep = new Map<number, number>(), order: number[] = []; for (const v of less) if (!keep.has(v)) { keep.set(v, order.length); order.push(v); }
  const f: Mesh = { positions: new Float32Array(order.length * 3), normals: new Float32Array(order.length * 3), uvs: new Float32Array(0), joints: new Uint8Array(order.length * 4), weights: new Uint8Array(order.length * 4), indices: Uint32Array.from(less, (v) => keep.get(v)!) };
  const S = new Float32Array(order.length * 3); order.forEach((v, i) => { S.set(P.subarray(v * 3, v * 3 + 3), i * 3); f.positions.set(inv.subarray(v * 3, v * 3 + 3), i * 3); f.joints.set(b0.j.subarray(v * 4, v * 4 + 4), i * 4); f.weights.set(b0.w.subarray(v * 4, v * 4 + 4), i * 4); });

  // photographs: front (from -Z) and back, in the star pose
  const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; for (let v = 0; v < order.length; v++) for (let k = 0; k < 2; k++) { lo[k] = Math.min(lo[k]!, S[v * 3 + k]!); hi[k] = Math.max(hi[k]!, S[v * 3 + k]!); }
  const half = sheet.w / 2, ppm = Math.min((half - 8) / (hi[0]! - lo[0]!), (sheet.h - 8) / (hi[1]! - lo[1]!)), cx = (lo[0]! + hi[0]!) / 2, SS = 4;
  const bottom = lo[1]! - (sheet.h / ppm - (hi[1]! - lo[1]!)) / 2;
  const px = (x: number, y: number, back: boolean): [number, number] => [sheet.x + (back ? half : 0) + half / 2 + (back ? -1 : 1) * -(x - cx) * ppm * 1, sheet.y + sheet.h - (y - bottom) * ppm];
  for (const back of [false, true]) {
    const W = half * SS, H = sheet.h * SS, dir = [0, 0, back ? -1 : 1], right = [back ? 1 : -1, 0, 0];
    const alphaAt = (t: number, a: number, b: number): number => { const [u, v] = uvAt(src, t, a, b); return (Math.min(size - 1, (v * size) | 0) * size + Math.min(size - 1, (u * size) | 0)) * 4; };
    const r = rasterise(pos, src.indices, right, [0, 1, 0], dir, [cx, bottom + sheet.h / ppm / 2, 0], ppm * SS, W, H, (t, a, b) => !soft(t) || atlas[alphaAt(t, a, b) + 3]! > 127);
    const sum = new Float32Array(half * sheet.h * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x, t = r.tri[o]!; if (t < 0) continue; const q = alphaAt(t, r.b0[o]!, r.b1[o]!), d = (((y / SS) | 0) * half + ((x / SS) | 0)) * 4; for (let k = 0; k < 3; k++) sum[d + k]! += toLinear(atlas[q + k]!); sum[d + 3]!++; }
    fill(sum, half, sheet.h);
    for (let y = 0; y < sheet.h; y++) for (let x = 0; x < half; x++) { const s = (y * half + x) * 4, d = ((sheet.y + y) * size + sheet.x + (back ? half : 0) + x) * 4; for (let k = 0; k < 3; k++) atlas[d + k] = toSrgb(sum[s + k]!); atlas[d + 3] = 255; }
  }

  // every triangle takes the picture it faces; vertices on the silhouette are split, and each half is lit like the model over its own
  // triangles: a mean over all of them would point sideways, and a flat chest between two such edges would look dark
  const out: { v: number; back: boolean }[] = [], mapv = new Map<number, number>(), oi: number[] = [];
  const light: number[] = [], K = 5;
  for (let t = 0; t < f.indices.length / 3; t++) {
    const [a, b, c] = [0, 1, 2].map((k) => tri2(S, f.indices[t * 3 + k]!)) as [V3, V3, V3], nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), back = nz > 0;
    for (let k = 0; k < 3; k++) { const v = f.indices[t * 3 + k]!, key = v * 2 + (back ? 1 : 0); let i = mapv.get(key); if (i === undefined) { i = out.length; out.push({ v, back }); light.push(0, 0, 0); mapv.set(key, i); } oi.push(i); }
    const g = normal(a, b, c), size = Math.hypot(...g);
    for (let i = 0; i < K; i++) for (let j = 0; j < K - i; j++) {
      const u = (i + 1 / 3) / K, v = (j + 1 / 3) / K, w = [u, v, 1 - u - v], { s, B } = nearest([0, 1, 2].map((k) => a[k]! * w[0]! + b[k]! * w[1]! + c[k]! * w[2]!) as V3, g);
      for (let e = 0; e < 3; e++) { let q = g[e]! * 1e-3; for (let k = 0; k < 3; k++) q += nrm[src.indices[s * 3 + k]! * 3 + e]! * B[k]! * size; for (let k = 0; k < 3; k++) light[oi[t * 3 + k]! * 3 + e]! += q * w[k]!; }
    }
  }
  const N2 = out.length, mesh: Mesh = { positions: new Float32Array(N2 * 3), normals: new Float32Array(N2 * 3), uvs: new Float32Array(N2 * 2), joints: new Uint8Array(N2 * 4), weights: new Uint8Array(N2 * 4), indices: Uint32Array.from(oi) };
  out.forEach(({ v, back }, i) => {
    mesh.positions.set(f.positions.subarray(v * 3, v * 3 + 3), i * 3); mesh.joints.set(f.joints.subarray(v * 4, v * 4 + 4), i * 4); mesh.weights.set(f.weights.subarray(v * 4, v * 4 + 4), i * 4);
    const [x, y] = px(S[v * 3]!, S[v * 3 + 1]!, back); mesh.uvs[i * 2] = x / size; mesh.uvs[i * 2 + 1] = y / size;
    blend(M, f.joints, f.weights, v, B); const q = unskin(B, [light[i * 3]!, light[i * 3 + 1]!, light[i * 3 + 2]!], true), l = Math.hypot(...q) || 1; mesh.normals.set(q.map((e) => e / l), i * 3);
  });
  return { mesh: reorder(mesh), error: err * E };
}

const tri = (p: Float32Array, t: number, k: number): V3 => [p[t * 9 + k * 3]!, p[t * 9 + k * 3 + 1]!, p[t * 9 + k * 3 + 2]!];
const tri2 = (p: Float32Array, v: number): V3 => [p[v * 3]!, p[v * 3 + 1]!, p[v * 3 + 2]!];
function uvAt(m: Mesh, t: number, a: number, b: number): [number, number] { const c = 1 - a - b, i = m.indices[t * 3]! * 2, j = m.indices[t * 3 + 1]! * 2, k = m.indices[t * 3 + 2]! * 2; return [m.uvs[i]! * a + m.uvs[j]! * b + m.uvs[k]! * c, m.uvs[i + 1]! * a + m.uvs[j + 1]! * b + m.uvs[k + 1]! * c]; }
function pack(P: Float32Array, idx: Uint32Array): { P: Float32Array; idx: Uint32Array } { const m = new Map<number, number>(), o: number[] = []; const out = Uint32Array.from(idx, (v) => { let i = m.get(v); if (i === undefined) { i = o.length / 3; m.set(v, i); o.push(P[v * 3]!, P[v * 3 + 1]!, P[v * 3 + 2]!); } return i; }); return { P: Float32Array.from(o), idx: out }; }
const normal = (a: V3, b: V3, c: V3): V3 => [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
/** Keeps the connected shells whose signed volume is positive and large: the inside skin of a thick shell has a negative one. */
function outside(P: Float32Array, idx: Uint32Array): Uint32Array {
  const par = Int32Array.from({ length: P.length / 3 }, (_, i) => i), find = (x: number): number => { while (par[x] !== x) { par[x] = par[par[x]!]!; x = par[x]!; } return x; };
  for (let t = 0; t < idx.length; t += 3) { const a = find(idx[t]!); par[find(idx[t + 1]!)] = a; par[find(idx[t + 2]!)] = a; }
  const vol = new Map<number, number>();
  for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [tri2(P, idx[t]!), tri2(P, idx[t + 1]!), tri2(P, idx[t + 2]!)], r = find(idx[t]!); vol.set(r, (vol.get(r) ?? 0) + (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6); }
  const out: number[] = []; for (let t = 0; t < idx.length; t += 3) if (vol.get(find(idx[t]!))! > 2e-6) out.push(idx[t]!, idx[t + 1]!, idx[t + 2]!);
  if (process.env.VERBOSE) console.log('shells', [...vol.values()].filter((v) => Math.abs(v) > 1e-6).map((v) => (v * 1000).toFixed(3) + ' l').join(' '));
  return Uint32Array.from(out);
}
/** Divides by coverage and grows the picture outwards over empty texels. */
function fill(a: Float32Array, w: number, h: number): void {
  let front: number[] = []; const done = new Uint8Array(w * h);
  for (let o = 0; o < w * h; o++) { const c = a[o * 4 + 3]!; if (c > 0) { for (let k = 0; k < 3; k++) a[o * 4 + k]! /= c; done[o] = 1; front.push(o); } }
  while (front.length) {
    const next = new Map<number, number[]>();
    for (const o of front) { const x = o % w, y = (o / w) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const X = x + dx, Y = y + dy, q = Y * w + X; if (X < 0 || Y < 0 || X >= w || Y >= h || done[q]) continue; const s = next.get(q) ?? [0, 0, 0, 0]; for (let k = 0; k < 3; k++) s[k]! += a[o * 4 + k]!; s[3]!++; next.set(q, s); } }
    front = []; for (const [q, s] of next) { for (let k = 0; k < 3; k++) a[q * 4 + k] = s[k]! / s[3]!; done[q] = 1; front.push(q); }
  }
}
