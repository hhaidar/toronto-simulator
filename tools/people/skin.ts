/** Linear blend skinning on the CPU, the same maths as the shader. */
import { NODES, type Pose, type Rig, joints } from './rig.ts';
import { type V3, qinv, qmat, qmul } from './math.ts';

export interface Mesh { positions: Float32Array; normals: Float32Array; uvs: Float32Array; joints: Uint8Array; weights: Uint8Array; indices: Uint32Array }

/** 3x4 row-major matrix per palette bone (node - 1). */
export function skinMatrices(rig: Rig, p: Pose): Float32Array {
  const at = joints(rig, p), out = new Float32Array((NODES.length - 1) * 12);
  for (let n = 1; n < NODES.length; n++) {
    const m = qmat(qmul(p.rot[n]!, qinv(rig.bindRot[n]!))), b = rig.bindPos[n]!, o = (n - 1) * 12;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) out[o + r * 4 + c] = m[r * 3 + c]!;
      out[o + r * 4 + 3] = at[n]![r]! - (m[r * 3]! * b[0] + m[r * 3 + 1]! * b[1] + m[r * 3 + 2]! * b[2]);
    }
  }
  return out;
}

/** Blended matrix of one vertex. */
export function blend(M: Float32Array, js: ArrayLike<number>, ws: ArrayLike<number>, v: number, out: Float64Array): Float64Array {
  out.fill(0);
  for (let k = 0; k < 4; k++) { const w = ws[v * 4 + k]! / 255; if (w > 0) { const o = js[v * 4 + k]! * 12; for (let i = 0; i < 12; i++) out[i]! += M[o + i]! * w; } }
  return out;
}
export function skinPoints(M: Float32Array, m: Pick<Mesh, 'positions' | 'joints' | 'weights'>): Float32Array {
  const n = m.positions.length / 3, out = new Float32Array(n * 3), B = new Float64Array(12);
  for (let v = 0; v < n; v++) {
    blend(M, m.joints, m.weights, v, B);
    const x = m.positions[v * 3]!, y = m.positions[v * 3 + 1]!, z = m.positions[v * 3 + 2]!;
    for (let r = 0; r < 3; r++) out[v * 3 + r] = B[r * 4]! * x + B[r * 4 + 1]! * y + B[r * 4 + 2]! * z + B[r * 4 + 3]!;
  }
  return out;
}
export function skinNormals(M: Float32Array, m: Pick<Mesh, 'normals' | 'joints' | 'weights'>): Float32Array {
  const n = m.normals.length / 3, out = new Float32Array(n * 3), B = new Float64Array(12);
  for (let v = 0; v < n; v++) {
    blend(M, m.joints, m.weights, v, B);
    const x = m.normals[v * 3]!, y = m.normals[v * 3 + 1]!, z = m.normals[v * 3 + 2]!;
    let l = 0; for (let r = 0; r < 3; r++) { const q = B[r * 4]! * x + B[r * 4 + 1]! * y + B[r * 4 + 2]! * z; out[v * 3 + r] = q; l += q * q; }
    l = Math.sqrt(l) || 1; for (let r = 0; r < 3; r++) out[v * 3 + r]! /= l;
  }
  return out;
}
/** Inverse of a 3x4 affine matrix applied to a point (or, with `dir`, a direction). */
export function unskin(B: Float64Array, p: V3, dir = false): V3 {
  const [a, b, c, tx, d, e, f, ty, g, h, i, tz] = B as unknown as [number, number, number, number, number, number, number, number, number, number, number, number];
  const x = p[0] - (dir ? 0 : tx), y = p[1] - (dir ? 0 : ty), z = p[2] - (dir ? 0 : tz);
  const A = e * i - f * h, D = -(d * i - f * g), G = d * h - e * g, det = a * A + b * D + c * G, s = 1 / det;
  return [(A * x - (b * i - c * h) * y + (b * f - c * e) * z) * s, (D * x + (a * i - c * g) * y - (a * f - c * d) * z) * s, (G * x - (a * h - b * g) * y + (a * e - b * d) * z) * s];
}
