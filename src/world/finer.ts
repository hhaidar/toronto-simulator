/**
 * A finer body for somebody one sees from close by: every edge gets a corner in its middle, moved out onto the curve that the normals at its ends describe, so that knees, thighs and sleeves
 * are round instead of angular. Made while loading (`finer` of a Figure), so it costs no download. Whatever `where` leaves out stays as it is, and no gaps open next to it.
 */
import type { PeopleLod } from './people-assets.ts';

/** How far a new corner goes from the straight edge to the curve. */ const ROUND = 0.75;

export function finer(l: PeopleLod, where: (x: number, y: number, z: number, corner: number) => boolean): PeopleLod {
  const n = l.vertexCount, P = [...l.positions.subarray(0, n * 3)], N = [...l.normals.subarray(0, n * 3)], U = [...l.uvs.subarray(0, n * 2)], J = [...l.joints.subarray(0, n * 4)], W = [...l.weights.subarray(0, n * 4)], out: number[] = [];
  // corners in the same place (where pieces of the picture meet) share one normal here, or the surface would tear between them
  const same = new Map<string, number>(), of = new Uint32Array(n), M: number[] = []; for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3]! * 1e4)},${Math.round(P[i * 3 + 1]! * 1e4)},${Math.round(P[i * 3 + 2]! * 1e4)}`; let q = same.get(k); if (q === undefined) { same.set(k, (q = same.size)); M.push(0, 0, 0); } of[i] = q; for (let c = 0; c < 3; c++) M[q * 3 + c]! += N[i * 3 + c]!; }
  for (let q = 0; q < M.length; q += 3) { const h = Math.hypot(M[q]!, M[q + 1]!, M[q + 2]!) || 1; for (let c = 0; c < 3; c++) M[q + c]! /= h; }
  const inside = Array.from({ length: n }, (_, i) => where(P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!, i)), mids = new Map<number, number>();
  const middle = (a: number, b: number): number => {
    if (!inside[a] || !inside[b] || of[a] === of[b]) return -1; const key = Math.min(a, b) * n + Math.max(a, b), known = mids.get(key); if (known !== undefined) return known;
    if (of[a]! > of[b]!) [a, b] = [b, a]; const id = P.length / 3, A = a * 3, B = b * 3, na = of[a]! * 3, nb = of[b]! * 3, d = [0, 1, 2].map((c) => (P[B + c]! - P[A + c]!) / 2), dot = (m: number): number => d[0]! * M[m]! + d[1]! * M[m + 1]! + d[2]! * M[m + 2]!, bend = M[na]! * M[nb]! + M[na + 1]! * M[nb + 1]! + M[na + 2]! * M[nb + 2]!, k = bend < 0.1 ? 0 : ROUND / 2, ea = dot(na), eb = -dot(nb);
    for (let c = 0; c < 3; c++) P.push((P[A + c]! + P[B + c]!) / 2 - k * (ea * M[na + c]! + eb * M[nb + c]!));
    const m = [0, 1, 2].map((c) => N[A + c]! + N[B + c]!), h = Math.hypot(m[0]!, m[1]!, m[2]!) || 1; N.push(m[0]! / h, m[1]! / h, m[2]! / h); U.push((U[a * 2]! + U[b * 2]!) / 2, (U[a * 2 + 1]! + U[b * 2 + 1]!) / 2);
    const w = new Map<number, number>(); for (const v of [a, b]) for (let c = 0; c < 4; c++) { const q = W[v * 4 + c]!; if (q) w.set(J[v * 4 + c]!, (w.get(J[v * 4 + c]!) ?? 0) + q); } const top = [...w].sort((p, q) => q[1] - p[1] || p[0] - q[0]).slice(0, 4), sum = top.reduce((s, q) => s + q[1], 0); let left = 255; const share = top.map(([, q]) => { const r = Math.round((q / sum) * 255); left -= r; return r; }); share[0]! += left; for (let c = 0; c < 4; c++) { J.push(top[c]?.[0] ?? 0); W.push(share[c] ?? 0); }
    mids.set(key, id); return id;
  };
  for (let t = 0; t < l.indexCount; t += 3) {
    const v = [l.indices[t]!, l.indices[t + 1]!, l.indices[t + 2]!], m = [0, 1, 2].map((k) => middle(v[k]!, v[(k + 1) % 3]!)), cut = m.filter((q) => q >= 0).length;
    if (!cut) out.push(...v); else if (cut === 3) out.push(v[0]!, m[0]!, m[2]!, m[0]!, v[1]!, m[1]!, m[2]!, m[1]!, v[2]!, m[0]!, m[1]!, m[2]!);
    else { const k = cut === 1 ? m.findIndex((q) => q >= 0) : (m.findIndex((q) => q < 0) + 1) % 3, [a, b, c] = [v[k]!, v[(k + 1) % 3]!, v[(k + 2) % 3]!], p = m[k]!; if (cut === 1) out.push(a, p, c, p, b, c); else { const q = m[(k + 1) % 3]!; out.push(p, b, q, a, p, q, a, q, c); } }
  }
  return { vertexCount: P.length / 3, indexCount: out.length, positions: new Float32Array(P), normals: new Float32Array(N), uvs: new Float32Array(U), joints: new Uint8Array(J), weights: new Uint8Array(W), indices: new Uint32Array(out) };
}

/** Smooths out what is uneven where `how` (0..1) says so: old folds under a new cuff, a dent in a shin. Every corner moves towards the middle of its neighbours, `rounds` times; normals follow. `full`: every second time it goes back out, which takes the bumps away and leaves the size. */
export function relax(l: PeopleLod, how: (x: number, y: number, z: number) => number, rounds: number, full = false): PeopleLod {
  const n = l.vertexCount, P = l.positions, same = new Map<string, number>(), of = new Uint32Array(n), Q: number[] = [], w: number[] = []; for (let i = 0; i < n; i++) { const x = P[i * 3]!, y = P[i * 3 + 1]!, z = P[i * 3 + 2]!, k = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`; let q = same.get(k); if (q === undefined) { same.set(k, (q = same.size)); Q.push(x, y, z); w.push(how(x, y, z)); } of[i] = q; }
  const near = w.map(() => new Set<number>()); for (let t = 0; t < l.indexCount; t += 3) for (let k = 0; k < 3; k++) { const a = of[l.indices[t + k]!]!, b = of[l.indices[t + (k + 1) % 3]!]!; if (a !== b) { near[a]!.add(b); near[b]!.add(a); } }
  let at = Float64Array.from(Q); for (let r = 0; r < rounds; r++) { const to = at.slice(); for (let q = 0; q < w.length; q++) { const f = w[q]!, e = near[q]!; if (f <= 0 || !e.size) continue; for (let c = 0; c < 3; c++) { let s = 0; for (const b of e) s += at[b * 3 + c]!; to[q * 3 + c]! += f * (full && r % 2 ? -0.63 : 0.6) * (s / e.size - at[q * 3 + c]!); } } at = to; }
  const M = new Float64Array(at.length); for (let t = 0; t < l.indexCount; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => of[l.indices[t + k]!]! * 3) as [number, number, number], d = [0, 1, 2].map((k) => at[b + k]! - at[a + k]!), e = [0, 1, 2].map((k) => at[c + k]! - at[a + k]!), m = [d[1]! * e[2]! - d[2]! * e[1]!, d[2]! * e[0]! - d[0]! * e[2]!, d[0]! * e[1]! - d[1]! * e[0]!]; for (const q of [a, b, c]) for (let k = 0; k < 3; k++) M[q + k]! += m[k]!; }
  const positions = new Float32Array(P), normals = new Float32Array(l.normals); for (let i = 0; i < n; i++) { const q = of[i]!, f = Math.min(1, w[q]! * 1.5); if (f <= 0) continue; const h = Math.hypot(M[q * 3]!, M[q * 3 + 1]!, M[q * 3 + 2]!) || 1, m = [0, 1, 2].map((k) => normals[i * 3 + k]! * (1 - f) + (M[q * 3 + k]! / h) * f), g = Math.hypot(...m) || 1; for (let k = 0; k < 3; k++) { positions[i * 3 + k] = at[q * 3 + k]!; normals[i * 3 + k] = m[k]! / g; } }
  return { ...l, positions, normals };
}

/** Lets a joint bend in a wider curve where `how` (0..1) says so: what each bone has to say there is shared with the neighbours, `rounds` times. A sleeve then folds softly at the elbow instead of breaking. */
export function supple(l: PeopleLod, how: (x: number, y: number, z: number) => number, rounds: number): PeopleLod {
  const n = l.vertexCount, P = l.positions, same = new Map<string, number>(), of = new Uint32Array(n), w: number[] = []; let has: Map<number, number>[] = [];
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3]! * 1e4)},${Math.round(P[i * 3 + 1]! * 1e4)},${Math.round(P[i * 3 + 2]! * 1e4)}`; let q = same.get(k); if (q === undefined) { same.set(k, (q = same.size)); w.push(how(P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!)); const m = new Map<number, number>(); for (let c = 0; c < 4; c++) { const v = l.weights[i * 4 + c]!; if (v) m.set(l.joints[i * 4 + c]!, (m.get(l.joints[i * 4 + c]!) ?? 0) + v / 255); } has.push(m); } of[i] = q; }
  const near = w.map(() => new Set<number>()); for (let t = 0; t < l.indexCount; t += 3) for (let k = 0; k < 3; k++) { const a = of[l.indices[t + k]!]!, b = of[l.indices[t + (k + 1) % 3]!]!; if (a !== b) { near[a]!.add(b); near[b]!.add(a); } }
  for (let r = 0; r < rounds; r++) has = has.map((m, q) => { const f = w[q]! * 0.6, e = near[q]!; if (f <= 0 || !e.size) return m; const to = new Map<number, number>(); for (const [b, v] of m) to.set(b, v * (1 - f)); for (const o of e) for (const [b, v] of has[o]!) to.set(b, (to.get(b) ?? 0) + (v * f) / e.size); return to; });
  const joints = new Uint8Array(l.joints), weights = new Uint8Array(l.weights); for (let i = 0; i < n; i++) { const q = of[i]!; if (w[q]! <= 0) continue; const top = [...has[q]!].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4), sum = top.reduce((s, v) => s + v[1], 0); let left = 255; const share = top.map(([, v]) => { const g = Math.round((v / sum) * 255); left -= g; return g; }); share[0]! += left; for (let c = 0; c < 4; c++) { joints[i * 4 + c] = top[c]?.[0] ?? 0; weights[i * 4 + c] = share[c] ?? 0; } }
  return { ...l, joints, weights };
}
