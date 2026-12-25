/**
 * Finds the eyes in a body and marks them for the graphics chip, so that people can blink and glance aside (lids.wgsl). A closed lid lies on the eyeball, so it is
 * enough to paint the ball from the top down in the colour of the lid above it: no new triangles, and nothing to bake. Eyeballs are the only loose parts of the head
 * that are as large as an eye and there twice, one on either side.
 */
import type { PeopleLod } from './people-assets.ts';

/** Where the pupils are in the pose the mesh was made in: half their distance, height, and the front of the balls. */
export interface Eyes { half: number; y: number; z: number }
/** Bone of the head, and the height (m) from the middle of an eye that the marks reach. */ const HEAD = 5, REACH = 0.013;

/** `out`: vertices as the crowd has them, 32 bytes each: byte 15 is free, and so are bytes 25 to 27 where only the head moves a vertex. An eyeball gets its height there (1 to 127, 64 in the middle) and the place of its lid in the picture (two times 12 bits), the upper lashes -127. */
export function markEyes(l: PeopleLod, out: ArrayBuffer): Eyes | null {
  const n = l.vertexCount, P = l.positions, up = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) if (l.joints[i * 4] === HEAD && l.weights[i * 4]! > 250) up[i] = i;
  const find = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; };
  for (let i = 0; i < l.indexCount; i += 3) { const a = l.indices[i]!, b = l.indices[i + 1]!, c = l.indices[i + 2]!; if (up[a]! < 0 || up[b]! < 0 || up[c]! < 0) continue; up[find(a)] = find(b); up[find(c)] = find(b); }
  interface Part { v: number[]; lo: number[]; hi: number[] } const parts = new Map<number, Part>();
  for (let i = 0; i < n; i++) if (up[i]! >= 0) { const r = find(i); let g = parts.get(r); if (!g) parts.set(r, (g = { v: [], lo: [9, 9, 9], hi: [-9, -9, -9] })); g.v.push(i); for (let k = 0; k < 3; k++) { g.lo[k] = Math.min(g.lo[k]!, P[i * 3 + k]!); g.hi[k] = Math.max(g.hi[k]!, P[i * 3 + k]!); } }
  const mid = (g: Part, k: number): number => (g.lo[k]! + g.hi[k]!) / 2, size = (g: Part, k: number): number => g.hi[k]! - g.lo[k]!, all = [...parts.values()];
  const balls = all.filter((g) => size(g, 0) > 0.018 && size(g, 0) < 0.038 && size(g, 1) > 0.012 && size(g, 1) < 0.032 && size(g, 2) < 0.022 && Math.abs(mid(g, 0)) > 0.018 && Math.abs(mid(g, 0)) < 0.042);
  let two: [Part, Part] | null = null, best = 0.008; for (const a of balls) for (const b of balls) if (mid(a, 0) < 0 && mid(b, 0) > 0) { const d = Math.abs(mid(a, 0) + mid(b, 0)) + Math.abs(mid(a, 1) - mid(b, 1)) + Math.abs(a.lo[2]! - b.lo[2]!) * 0.5; if (d < best) { best = d; two = [a, b]; } }
  if (!two) return null; const eye = two[1], ex = mid(eye, 0), ey = mid(eye, 1), ez = eye.lo[2]!, close = new Map<number, number>(); // the skin is the largest part with corners all around the eye; lashes and hair are cards of their own
  for (let i = 0; i < n; i++) if (up[i]! >= 0 && (P[i * 3]! - ex) ** 2 + (P[i * 3 + 1]! - ey) ** 2 + (P[i * 3 + 2]! - ez - 0.006) ** 2 < 0.019 ** 2) { const r = find(i); if (r !== find(eye.v[0]!)) close.set(r, (close.get(r) ?? 0) + 1); }
  let face = -1; for (const [r, k] of close) if (k >= 6 && parts.get(r)!.v.length > (parts.get(face)?.v.length ?? 0)) face = r;
  const I = new Int8Array(out), U = new Uint8Array(out);
  // the skin above the right eye serves both, or a lock of hair or the shadow of a cap painted on one side would give somebody two different lids
  let lid = -1, least = 9; for (let i = 0; i < n; i++) { if (up[i]! < 0 || find(i) !== face) continue; const d = (P[i * 3]! - ex) ** 2 + (P[i * 3 + 1]! - ey - 0.014) ** 2 + (P[i * 3 + 2]! - ez) ** 2 * 0.25; if (d < least && P[i * 3 + 1]! > ey + 0.008) { least = d; lid = i; } } if (lid < 0) return null;
  const u = Math.round(Math.max(0, Math.min(1, l.uvs[lid * 2]!)) * 4095), v = Math.round(Math.max(0, Math.min(1, l.uvs[lid * 2 + 1]!)) * 4095);
  for (const g of two) {
    const x = mid(g, 0), y = mid(g, 1);
    for (const i of g.v) { const o = i * 32; I[o + 15] = Math.max(1, Math.min(127, Math.round(64 + (63 * (P[i * 3 + 1]! - y)) / REACH))); U[o + 25] = u & 255; U[o + 26] = (u >> 8) | ((v & 15) << 4); U[o + 27] = v >> 4; U[o + 28] = 255; U[o + 29] = U[o + 30] = U[o + 31] = 0; }
    for (const q of all) if (q !== g && size(q, 0) > 0.018 && size(q, 0) < 0.042 && size(q, 1) < 0.0125 && Math.abs(mid(q, 0) - x) < 0.008 && mid(q, 1) > y + 0.0015 && mid(q, 1) < y + 0.01) for (const i of q.v) I[i * 32 + 15] = -127;
  }
  return { half: (mid(two[1], 0) - mid(two[0], 0)) / 2, y: (mid(two[0], 1) + mid(two[1], 1)) / 2, z: Math.min(two[0].lo[2]!, two[1].lo[2]!) };
}
