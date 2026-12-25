/**
 * Flat surfaces with the same corners and the same outline, but in triangles that are as round as they can be. Splitting a long outline gives thousands of slivers that reach over whole blocks, and
 * every one of them has to be cut wherever the land bends below it. Two triangles that share an edge swap it for the other diagonal of their quadrangle until no corner lies in the
 * circle around another triangle (Delaunay, after Lawson). Only level triangles take part whose corners say the same in every number after the place, or name the place itself (x, z) in the two numbers after it. `stride` numbers a corner, x y z first.
 */
export function rounder(v: Float32Array, stride: number, idx: Uint32Array): Uint32Array {
  const out = idx.slice(), n = idx.length, twin = new Int32Array(n).fill(-1), size = 1 << Math.ceil(Math.log2(n * 1.5 + 2)), mask = size - 1, slot = new Int32Array(size).fill(-1), next = (e: number): number => (e % 3 === 2 ? e - 2 : e + 1);
  const here = (a: number): boolean => v[a * stride + 3] === v[a * stride] && v[a * stride + 4] === v[a * stride + 2], same = (a: number, b: number): boolean => { if (v[a * stride + 1] !== v[b * stride + 1]) return false; for (let k = here(a) && here(b) ? 5 : 3; k < stride; k++) if (v[a * stride + k] !== v[b * stride + k]) return false; return true; };
  const place = (a: number, b: number): number => { let s = (Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca6b)) >>> 0; s = (s ^ (s >>> 15)) & mask; for (let e = slot[s]!; e >= 0 && !(out[e] === a && out[next(e)] === b); e = slot[s]!) s = (s + 1) & mask; return s; };
  for (let t = 0; t < n; t += 3) {
    const a = out[t]!, b = out[t + 1]!, c = out[t + 2]!; if (!same(a, b) || !same(a, c)) continue;
    for (let e = t; e < t + 3; e++) { const p = out[e]!, q = out[next(e)]!, other = slot[place(q, p)]!, s = place(p, q); if (other >= 0 && twin[other]! < 0) { twin[e] = other; twin[other] = e; } if (slot[s]! < 0) slot[s] = e; }
  }
  const todo: number[] = []; for (let e = 0; e < n; e++) if (twin[e]! > e) todo.push(e);
  const link = (e: number, f: number): void => { twin[e] = f; if (f >= 0) twin[f] = e; };
  for (let left = n * 12; todo.length && left > 0; left--) {
    const e = todo.pop()!, f = twin[e]!; if (f < 0) continue; const e1 = next(e), e2 = next(e1), f1 = next(f), f2 = next(f1), a = out[e]!, b = out[e1]!, c = out[e2]!, d = out[f2]!, ox = v[d * stride]!, oz = v[d * stride + 2]!;
    const ax = v[a * stride]! - ox, az = v[a * stride + 2]! - oz, bx = v[b * stride]! - ox, bz = v[b * stride + 2]! - oz, cx = v[c * stride]! - ox, cz = v[c * stride + 2]! - oz;
    const turn = (bx - ax) * (cz - az) - (bz - az) * (cx - ax), one = ax * cz - az * cx, two = bx * cz - bz * cx, way = Math.sign(turn); if (!way) continue; // a b c and b a d are to become d b c and c a d, twice `two` and -`one` large
    const inside = ((ax * ax + az * az) * two - (bx * bx + bz * bz) * one + (cx * cx + cz * cz) * (ax * bz - az * bx)) * way, far = Math.max(ax * ax + az * az, bx * bx + bz * bz, cx * cx + cz * cz); if (inside <= 1e-7 * far * far || two * way < 1e-5 * far || -one * way < 1e-5 * far) continue;
    const ta = twin[e2]!, tb = twin[f2]!; out[e] = d; out[f] = c; link(e, tb); link(f, ta); link(e2, f2); todo.push(e, e1, f, f1);
  }
  return out;
}
