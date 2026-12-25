/** Writes people.json + <id>.bin in the layout read by src/world/people-assets.ts. */
import { packQuat, personLayout, type PeopleClip, type PeopleManifest, type PersonRecord } from '../../src/world/people-assets.ts';
import type { Q4, V3 } from './math.ts';

export interface MeshData { positions: Float32Array; normals: Float32Array; uvs: Float32Array; joints: Uint8Array; weights: Uint8Array; indices: Uint32Array; /** of a mesh that comes out of a file: its corners there, so that it goes back unchanged */ box?: { min: number[]; max: number[] } | undefined }
export interface PersonData {
  id: string; name: string; height: number; tags: string[]; image: string; lods: MeshData[];
  bindPos: V3[]; bindRot: Q4[];
  /** [frame] root position, [frame][node] rotation relative to the parent; all clips back to back */ root: V3[]; local: Q4[][];
  grips: Record<string, { pos: V3; rot: Q4 }>;
}

const r5 = (v: number) => Math.round(v * 1e5) / 1e5, r6 = (v: number) => Math.round(v * 1e6) / 1e6;

export function encodePerson(p: PersonData): { record: PersonRecord; data: Uint8Array } {
  const nodes = p.bindPos.length, frames = p.root.length;
  const L = personLayout(p.lods.map((l) => ({ vertices: l.positions.length / 3, indices: l.indices.length })), frames, nodes);
  const buf = new ArrayBuffer(L.size);
  const lods = p.lods.map((l, k) => {
    const s = L.meshes[k]!, n = l.positions.length / 3;
    if (n > 65535) throw new Error(`${p.id}: too many vertices`);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n * 3; i++) { const v = l.positions[i]!; if (v < min[i % 3]!) min[i % 3] = v; if (v > max[i % 3]!) max[i % 3] = v; }
    for (let a = 0; a < 3; a++) { min[a] = l.box?.min[a] ?? r6(min[a]! - 1e-6); max[a] = l.box?.max[a] ?? r6(max[a]! + 1e-6); }
    const qp = new Uint16Array(buf, s.positions, n * 3), qn = new Int8Array(buf, s.normals, n * 3), qu = new Uint16Array(buf, s.uvs, n * 2);
    for (let i = 0; i < n * 3; i++) { const a = i % 3; qp[i] = Math.round(((l.positions[i]! - min[a]!) / (max[a]! - min[a]!)) * 65535); qn[i] = Math.round(Math.max(-1, Math.min(1, l.normals[i]!)) * 127); }
    for (let i = 0; i < n * 2; i++) qu[i] = Math.round(Math.max(0, Math.min(1, l.uvs[i]!)) * 65535);
    new Uint8Array(buf, s.joints, n * 4).set(l.joints);
    new Uint8Array(buf, s.weights, n * 4).set(l.weights);
    new Uint16Array(buf, s.indices, l.indices.length).set(l.indices);
    return { vertices: n, indices: l.indices.length, min, max };
  });
  const rootMin = [Infinity, Infinity, Infinity], rootMax = [-Infinity, -Infinity, -Infinity];
  for (const r of p.root) for (let a = 0; a < 3; a++) { rootMin[a] = Math.min(rootMin[a]!, r[a]!); rootMax[a] = Math.max(rootMax[a]!, r[a]!); }
  for (let a = 0; a < 3; a++) { rootMin[a] = r6(rootMin[a]! - 1e-6); rootMax[a] = r6(rootMax[a]! + 1e-6); }
  const rt = new Uint16Array(buf, L.root, frames * 3), ro = new Uint16Array(buf, L.rotations, frames * nodes * 3);
  p.root.forEach((r, f) => { for (let a = 0; a < 3; a++) rt[f * 3 + a] = Math.round(((r[a]! - rootMin[a]!) / (rootMax[a]! - rootMin[a]!)) * 65535); });
  p.local.forEach((qs, f) => qs.forEach((q, b) => packQuat(q, ro, (f * nodes + b) * 3)));
  return {
    record: {
      id: p.id, name: p.name, height: r5(p.height), tags: p.tags, bin: `${p.id}.bin`, image: p.image, lods,
      bind: p.bindPos.flatMap((v, b) => [...v.map(r6), ...p.bindRot[b]!.map(r6)]), rootMin, rootMax,
      grips: Object.fromEntries(Object.entries(p.grips).map(([k, g]) => [k, [...g.pos.map(r5), ...g.rot.map(r5)]])),
    },
    data: new Uint8Array(buf),
  };
}

/** The three meshes of a finished person. */
export function meshesOf(record: PersonRecord, buf: ArrayBuffer): MeshData[] {
  return record.lods.map((l, k) => {
    const s = personLayout(record.lods, 0, 0).meshes[k]!, n = l.vertices, q = new Uint16Array(buf, s.positions, n * 3);
    return { positions: Float32Array.from(q, (v, i) => l.min[i % 3]! + ((l.max[i % 3]! - l.min[i % 3]!) * v) / 65535), normals: Float32Array.from(new Int8Array(buf, s.normals, n * 3), (v) => v / 127), uvs: Float32Array.from(new Uint16Array(buf, s.uvs, n * 2), (v) => v / 65535), joints: new Uint8Array(buf.slice(s.joints, s.joints + n * 4)), weights: new Uint8Array(buf.slice(s.weights, s.weights + n * 4)), indices: Uint32Array.from(new Uint16Array(buf, s.indices, l.indices)), box: { min: l.min, max: l.max } };
  });
}

export type Manifest = PeopleManifest;
export type Clip = PeopleClip & { phone?: boolean };
/** Puts finished lines into the list: where the same person stood, or before the last one for somebody new. Whoever comes last is whom a draw that runs over ends on, an ordinary passer-by; the order also decides who is met where. */
export function placed(people: PersonRecord[], made: readonly PersonRecord[]): void { for (const p of made) { const i = people.findIndex((q) => q.id === p.id); if (i < 0) people.splice(people.length - 1, 0, p); else people[i] = p; } }
