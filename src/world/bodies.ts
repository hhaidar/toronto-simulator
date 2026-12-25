/**
 * The bodies of all people in one pair of buffers. Everybody in sight is then drawn by a single mesh instance per view with a list of what to draw, however many different
 * people there are; with a mesh instance for each of them a busy corner took more than a hundred. Without `indirect-first-instance` there is one for each body and level.
 */
import * as pc from 'playcanvas';
import type { PeopleAssets } from './people-assets.ts';

type Layout = { semantic: string; components: number; type?: number; normalize?: boolean; asInt?: boolean }[];
interface Part { person: number; lod: number; first: number; count: number; base: number }

export class Bodies {
  /** By view: camera, near shadow, far shadow. */ readonly views: pc.MeshInstance[][] = [[], [], []];
  private readonly parts: Part[] = []; private readonly from: number[] = []; private readonly many: Uint32Array; private readonly lists: pc.DrawCommands[] = []; private readonly gpu: GPUDevice;
  private vb!: pc.VertexBuffer; private readonly ib: pc.IndexBuffer; private nv = 0; private ni = 0; private readonly stride = 32; private readonly together: boolean;
  constructor(private readonly device: pc.GraphicsDevice, private readonly A: PeopleAssets, private readonly mat: pc.Material) {
    let ni = 0, k = 0; for (const p of A.people) { this.from.push(k); for (const l of p.lods) { ni += l.indexCount + (l.indexCount & 1); k++; } } this.from.push(k); this.many = new Uint32Array(k);
    this.gpu = (device as unknown as { wgpu: GPUDevice }).wgpu; this.together = (device as unknown as { supportsIndirectFirstInstance?: boolean }).supportsIndirectFirstInstance === true; this.ib = new pc.IndexBuffer(device, pc.INDEXFORMAT_UINT16, ni, pc.BUFFER_STATIC, new ArrayBuffer(ni * 2)); this.forget(this.ib);
  }
  /** The engine keeps a copy of everything for a lost device; megabytes that nobody needs. */ private forget(b: pc.VertexBuffer | pc.IndexBuffer): void { (b as unknown as { storage: ArrayBuffer }).storage = new ArrayBuffer(0); }
  private raw(b: pc.VertexBuffer | pc.IndexBuffer): GPUBuffer { return (b as unknown as { impl: { buffer: GPUBuffer } }).impl.buffer; }
  /** The next level of the next person, in the order of the list. */
  add(data: ArrayBuffer, layout: Layout, vertices: number, indices: Uint32Array | Uint16Array): pc.Mesh {
    if (!this.vb) { let n = 0; for (const p of this.A.people) for (const l of p.lods) n += l.vertexCount; const format = new pc.VertexFormat(this.device, layout.map((l) => ({ semantic: l.semantic, components: l.components, type: l.type ?? pc.TYPE_FLOAT32, normalize: l.normalize ?? false, asInt: l.asInt ?? false })) as any); this.vb = new pc.VertexBuffer(this.device, format, n, { data: new ArrayBuffer(n * this.stride) } as any); this.forget(this.vb); }
    const i = this.parts.length, person = this.from.findIndex((f, k) => i >= f && i < this.from[k + 1]!), count = indices.length, short = new Uint16Array(count + (count & 1)); short.set(indices);
    this.gpu.queue.writeBuffer(this.raw(this.vb), this.nv * this.stride, data); this.gpu.queue.writeBuffer(this.raw(this.ib), this.ni * 2, short);
    const part = { person, lod: i - this.from[person]!, first: this.ni, count, base: this.nv }; this.parts.push(part); this.nv += vertices; this.ni += short.length; return this.mesh(part);
  }
  private mesh(p: Part): pc.Mesh { const m = new pc.Mesh(this.device); m.vertexBuffer = this.vb; m.indexBuffer[0] = this.ib; m.primitive[0] = { type: pc.PRIMITIVE_TRIANGLES, base: p.first, baseVertex: p.base, count: p.count, indexed: true } as any; m.aabb = new pc.BoundingBox(new pc.Vec3(0, 1, 0), new pc.Vec3(1, 1, 1)); return m; }
  finish(): this {
    const one = (p: Part) => { const mi = new pc.MeshInstance(this.mesh(p), this.mat, new pc.GraphNode()); mi.cull = false; mi.setInstancing(true as any); (mi as any).instancingCount = 0; mi.visible = false; mi.setParameter('visBase', 0); return mi; };
    for (let v = 0; v < 3; v++) { if (!this.together) { this.views[v] = this.parts.map(one); continue; } const mi = one(this.parts[0]!); this.views[v] = [mi]; this.lists.push(mi.setMultiDraw(null as any, this.parts.length) as pc.DrawCommands); } return this;
  }
  /** Sorts the people of a view by body and level (`lod` 255 = not to be seen), puts their slots into `V` from `top` on, and says where that ends. */
  fill(view: number, n: number, person: Uint8Array, lod: Uint8Array, V: Uint32Array, top: number, stats: { triangles: number; drawn: number }): number {
    const many = this.many.fill(0), P = this.parts, F = this.from; for (let i = 0; i < n; i++) if (lod[i] !== 255) { const f = F[person[i]!]!, k = f + Math.min(F[person[i]! + 1]! - f - 1, lod[i]!); many[k]!++; }
    let at = top, draws = 0; for (let k = 0; k < P.length; k++) { const c = many[k]!; if (!this.together) { const mi = this.views[view]![k]!; mi.visible = c > 0; if (c) { (mi as any).instancingCount = c; mi.setParameter('visBase', at); } } else if (c) this.lists[view]!.add(draws++, P[k]!.count, c, P[k]!.first, P[k]!.base, at); if (c) stats.triangles += (c * P[k]!.count) / 3; many[k] = at; at += c; }
    if (view === 0) stats.drawn += at - top; for (let i = 0; i < n; i++) if (lod[i] !== 255) { const f = F[person[i]!]!; V[many[f + Math.min(F[person[i]! + 1]! - f - 1, lod[i]!)]!++] = i; }
    if (this.together) { const mi = this.views[view]![0]!; mi.visible = draws > 0; (mi as any).instancingCount = 1; this.lists[view]!.update(draws); } return at;
  }
}
