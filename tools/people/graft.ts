/** The head of one avatar on the body of another. All men of the library have one skeleton (their joints are 0.0 mm apart) and necks that end below the collar, so nothing has to be bent. */
import type { RawAvatar } from './fbx.ts';

/** Without the pieces that lie wholly in one of the boxes [x0, y0, z0, x1, y1, z1], before anything is measured: what they covered is there afterwards. */
export function shed(a: RawAvatar, boxes: readonly (readonly number[])[]): RawAvatar {
  const root = Int32Array.from({ length: a.vertexCount }, (_, i) => i), find = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]!]!; return i; }; for (let t = 0; t < a.indices.length; t += 3) for (const k of [0, 2]) root[find(a.indices[t + k]!)] = find(a.indices[t + 1]!);
  const out = boxes.map((b) => { const far = new Set<number>(); for (const v of a.indices) if ([0, 1, 2].some((c) => a.positions[v * 3 + c]! < b[c]! || a.positions[v * 3 + c]! > b[c + 3]!)) far.add(find(v)); return far; }), stays = Array.from(a.material, (_, t) => t).filter((t) => out.every((far) => far.has(find(a.indices[t * 3]!))));
  return { ...a, indices: Uint32Array.from(stays.flatMap((t) => [a.indices[t * 3]!, a.indices[t * 3 + 1]!, a.indices[t * 3 + 2]!])), material: Uint8Array.from(stays, (t) => a.material[t]!) };
}

/** Hair pinned up: without the loose strands (whatever its picture cuts out, but for the lashes) and the pieces in the boxes, such as hairpins. */
export function pinned(a: RawAvatar, boxes: readonly (readonly number[])[]): RawAvatar {
  const lash = (t: number): boolean => [0, 1, 2].every((k) => { const v = a.indices[t * 3 + k]! * 3; return Math.abs(a.positions[v]!) < 0.056 && a.positions[v + 1]! > 1.592 && a.positions[v + 1]! < 1.634 && a.positions[v + 2]! < -0.02; }), stays = Array.from(a.material, (_, t) => t).filter((t) => !/opacity/i.test(a.materials[a.material[t]!]!) || lash(t));
  return shed({ ...a, indices: Uint32Array.from(stays.flatMap((t) => [a.indices[t * 3]!, a.indices[t * 3 + 1]!, a.indices[t * 3 + 2]!])), material: Uint8Array.from(stays, (t) => a.material[t]!) }, boxes);
}

export function graft(body: RawAvatar, head: RawAvatar): RawAvatar {
  const top = (a: RawAvatar, m: number): boolean => /head|opacity/i.test(a.materials[m]!), bone = (j: number): number => { const i = body.bones.indexOf(head.bones[j]!); if (i < 0) throw new Error(`the body has no ${head.bones[j]}`); return i; };
  const materials: string[] = [], material: number[] = [], indices: number[] = [], from: [RawAvatar, number][] = [];
  for (const [a, mine] of [[body, false], [head, true]] as const) { const at = new Map<number, number>(), mat = new Map<number, number>(); for (let t = 0; t < a.material.length; t++) { const m = a.material[t]!; if (top(a, m) !== mine) continue; if (!mat.has(m)) { mat.set(m, materials.length); materials.push(a.materials[m]!); } material.push(mat.get(m)!); for (let k = 0; k < 3; k++) { const v = a.indices[t * 3 + k]!; if (!at.has(v)) { at.set(v, from.length); from.push([a, v]); } indices.push(at.get(v)!); } } }
  const n = from.length, take = <T extends Float32Array | Uint16Array>(to: T, k: number, get: (a: RawAvatar) => ArrayLike<number>, turn?: (v: number) => number): T => { from.forEach(([a, v], i) => { for (let c = 0; c < k; c++) { const x = get(a)[v * k + c]!; to[i * k + c] = turn && a === head ? turn(x) : x; } }); return to; };
  return { ...body, vertexCount: n, positions: take(new Float32Array(n * 3), 3, (a) => a.positions), normals: take(new Float32Array(n * 3), 3, (a) => a.normals), uvs: take(new Float32Array(n * 2), 2, (a) => a.uvs), joints: take(new Uint16Array(n * 4), 4, (a) => a.joints, bone), weights: take(new Float32Array(n * 4), 4, (a) => a.weights), indices: Uint32Array.from(indices), material: Uint8Array.from(material), materials };
}
