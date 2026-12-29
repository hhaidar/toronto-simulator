/**
 * The bodies of all people in one pair of buffers. Everybody in sight is then drawn by a single mesh instance per view with a list of what to draw, however many different
 * people there are; with a mesh instance for each of them a busy corner took more than a hundred. Without `indirect-first-instance` there is one for each body and level.
 * The finest shapes may come later: their room is kept, and until then the next level is drawn in their place.
 */
import * as pc from 'playcanvas';
import type { PeopleAssets, PersonModel } from './people-assets.ts';

type Layout = { semantic: string; components: number; type?: number; normalize?: boolean; asInt?: boolean }[];
interface Part { first: number; count: number; base: number }
const sizeOf = (p: PersonModel, lod: number): { vertices: number; indices: number } => (lod || !p.late ? { vertices: p.lods[lod]!.vertexCount, indices: p.lods[lod]!.indexCount } : p.late);

export class Bodies {
  /** By view: camera, near shadow, far shadow. */ readonly views: pc.MeshInstance[][] = [[], [], []];
  private readonly parts: Part[] = []; private readonly from: number[] = []; private readonly many: Uint32Array; /** What is drawn for each part: itself, or the one after it. */ private readonly as: Uint16Array; private readonly lists: pc.DrawCommands[] = []; private readonly gpu: GPUDevice;
  private readonly vb: pc.VertexBuffer; private readonly ib: pc.IndexBuffer; private nv = 0; private ni = 0; private readonly stride = 32; private readonly together: boolean;
  constructor(private readonly device: pc.GraphicsDevice, A: PeopleAssets, private readonly mat: pc.Material, layout: Layout) {
    let ni = 0, nv = 0, k = 0; for (const p of A.people) { this.from.push(k); for (let l = 0; l < p.lods.length; l++, k++) { const { vertices, indices } = sizeOf(p, l); nv += vertices; ni += indices + (indices & 1); } } this.from.push(k); this.many = new Uint32Array(k); this.as = Uint16Array.from({ length: k }, (_, i) => i);
    this.gpu = (device as unknown as { wgpu: GPUDevice }).wgpu; this.together = (device as unknown as { supportsIndirectFirstInstance?: boolean }).supportsIndirectFirstInstance === true; this.ib = new pc.IndexBuffer(device, pc.INDEXFORMAT_UINT16, ni, pc.BUFFER_STATIC, new ArrayBuffer(ni * 2)); this.forget(this.ib);
    const format = new pc.VertexFormat(device, layout.map((l) => ({ semantic: l.semantic, components: l.components, type: l.type ?? pc.TYPE_FLOAT32, normalize: l.normalize ?? false, asInt: l.asInt ?? false })) as any); this.vb = new pc.VertexBuffer(device, format, nv, { data: new ArrayBuffer(nv * this.stride) } as any); this.forget(this.vb);
    for (const p of A.people) for (let l = 0; l < p.lods.length; l++) { const { vertices, indices } = sizeOf(p, l); if (!l && p.late) this.as[this.parts.length]!++; this.parts.push({ first: this.ni, count: indices, base: this.nv }); this.nv += vertices; this.ni += indices + (indices & 1); }
  }
  /** The engine keeps a copy of everything for a lost device; megabytes that nobody needs. */ private forget(b: pc.VertexBuffer | pc.IndexBuffer): void { (b as unknown as { storage: ArrayBuffer }).storage = new ArrayBuffer(0); }
  private raw(b: pc.VertexBuffer | pc.IndexBuffer): GPUBuffer { return (b as unknown as { impl: { buffer: GPUBuffer } }).impl.buffer; }
  /** Fills the room of a shape. */
  put(person: number, lod: number, data: ArrayBuffer, indices: Uint32Array | Uint16Array): pc.Mesh {
    const k = this.from[person]! + lod, p = this.parts[k]!; if (indices.length !== p.count) throw new Error(`body ${person} has ${indices.length} corners at level ${lod}, room is for ${p.count}`); const short = new Uint16Array(p.count + (p.count & 1)); short.set(indices);
    this.gpu.queue.writeBuffer(this.raw(this.vb), p.base * this.stride, data); this.gpu.queue.writeBuffer(this.raw(this.ib), p.first * 2, short); this.as[k] = k; return this.mesh(p);
  }
  private mesh(p: Part): pc.Mesh { const m = new pc.Mesh(this.device); m.vertexBuffer = this.vb; m.indexBuffer[0] = this.ib; m.primitive[0] = { type: pc.PRIMITIVE_TRIANGLES, base: p.first, baseVertex: p.base, count: p.count, indexed: true } as any; m.aabb = new pc.BoundingBox(new pc.Vec3(0, 1, 0), new pc.Vec3(1, 1, 1)); return m; }
  finish(): this {
    const one = (p: Part) => { const mi = new pc.MeshInstance(this.mesh(p), this.mat, new pc.GraphNode()); mi.cull = false; mi.setInstancing(true as any); (mi as any).instancingCount = 0; mi.visible = false; mi.setParameter('visBase', 0); return mi; };
    for (let v = 0; v < 3; v++) { if (!this.together) { this.views[v] = this.parts.map(one); continue; } const mi = one(this.parts[0]!); this.views[v] = [mi]; this.lists.push(mi.setMultiDraw(null as any, this.parts.length) as pc.DrawCommands); } return this;
  }
  /** Sorts the people of a view by body and level (`lod` 255 = not to be seen), puts their slots into `V` from `top` on, and says where that ends. */
  fill(view: number, n: number, person: Uint8Array, lod: Uint8Array, V: Uint32Array, top: number, stats: { triangles: number; drawn: number }): number {
    const many = this.many.fill(0), P = this.parts, F = this.from, as = this.as; for (let i = 0; i < n; i++) if (lod[i] !== 255) { const f = F[person[i]!]!, k = as[f + Math.min(F[person[i]! + 1]! - f - 1, lod[i]!)]!; many[k]!++; }
    let at = top, draws = 0; for (let k = 0; k < P.length; k++) { const c = many[k]!; if (!this.together) { const mi = this.views[view]![k]!; mi.visible = c > 0; if (c) { (mi as any).instancingCount = c; mi.setParameter('visBase', at); } } else if (c) this.lists[view]!.add(draws++, P[k]!.count, c, P[k]!.first, P[k]!.base, at); if (c) stats.triangles += (c * P[k]!.count) / 3; many[k] = at; at += c; }
    if (view === 0) stats.drawn += at - top; for (let i = 0; i < n; i++) if (lod[i] !== 255) { const f = F[person[i]!]!; V[many[as[f + Math.min(F[person[i]! + 1]! - f - 1, lod[i]!)]!]!++] = i; }
    if (this.together) { const mi = this.views[view]![0]!; mi.visible = draws > 0; (mi as any).instancingCount = 1; this.lists[view]!.update(draws); } return at;
  }
}
