/**
 * The ground of a city that lies ready (ready.ts): complete squares around the visitor, which come and go while he walks, and beyond them a plain sheet that takes its colours from the map of what lies where, with
 * the bridges, cuts and quays that one sees from afar. Every square brings along how far it is to the kerbs and walls in it, and what light can hit there beside houses and landmarks. At most one square goes to the
 * chip in a frame, the nearest first.
 */
import * as pc from 'playcanvas';
import type { Opener } from '../app/opener.ts';
import { letGo, storage, tex2D } from '../render/gpu.ts';
import { whereabouts } from '../render/late.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import { ofPart } from '../render/part-wgsl.ts';
import type { Block, RayBlocks } from '../render/ray-blocks.ts';
import type { EdgeMaps, Renderer, WorldBuffers } from '../render/renderer.ts';
import groundSrc from '../render/wgsl/ground.wgsl' with { type: 'text' };
import marksSrc from '../render/wgsl/marks.wgsl' with { type: 'text' };
import { sheet } from '../shared/dense.ts';
import { lineFree } from '../shared/line.ts';
import { rest } from '../shared/breathe.ts';
import { LEAN } from '../shared/device.ts';
import { HALVES, unseen } from '../shared/halves.ts';
import { riseAt } from '../shared/rise.ts';
import type { Square } from '../workers/open.ts';
import { type Head, RISE } from './ready.ts';
import { swarded, swardMap } from './sward-map.ts';
import { COARSE, type Lines, TILE } from './ready-ground.ts';
import { EDGE_SIDE } from './ready-rings.ts';

/** Complete squares lie this near, metres; from the air farther ones come as well, up to WIDE. */ const REACH = LEAN ? 420 : 720, WIDE = 1700;
/** What is this near comes before the first picture. */ const FIRST = 420;
/** Who is so much farther away than that goes again. */ const SPARE = 160;
/** Maps of the distances to kerbs, one for each square that is here. */ export const LAYERS = LEAN ? 14 : 40;
/** Squares on their way at the same time. */ const AT_ONCE = 6;
/** The sheet lies so much lower than the ground that it stands in for. */ const LOWER = 0.04;
const FORMAT = [{ semantic: pc.SEMANTIC_POSITION, components: 3 }, { semantic: pc.SEMANTIC_TEXCOORD0, components: 3 }];

interface Here { mis: pc.MeshInstance[]; buffers: pc.StorageBuffer[]; mesh: pc.Mesh; layer: number; block: Block | null }
interface Part { half: number; x0: number; z0: number; cols: number; rows: number; has: number[]; ground: pc.ShaderMaterial; paint: pc.ShaderMaterial; far: pc.ShaderMaterial; plain: (pc.MeshInstance[] | null)[]; first: number; here: Map<number, Here>; asked: Set<number> }
interface Ready { p: Part; i: number; q: Square }

export class GroundSquares {
  /** see `EdgeMaps` */ readonly edgeMaps: EdgeMaps; readonly edges: pc.Texture; /** which layer of `edges` belongs to which square, one more than that; 0 if it is not here */ readonly table: pc.StorageBuffer;
  private readonly parts: Part[]; private readonly layers = Array.from({ length: LAYERS }, (_, i) => i); private readonly quad: pc.Mesh; private queue: Ready[] = []; private flying = 0; private at = { x: 1e9, z: 1e9, reach: 0 };
  stats = { squares: 0, triangles: 0 };

  constructor(private readonly device: pc.GraphicsDevice, private readonly r: Renderer, w: WorldBuffers, lines: readonly Lines[], heads: readonly Head[], private readonly opener: Opener, private readonly rays: RayBlocks) {
    let first = 0; this.edges = letGo(tex2D(device, 'edges', EDGE_SIDE, EDGE_SIDE, pc.PIXELFORMAT_RG16F, { layers: LAYERS })); this.table = storage(device, new Uint32Array(heads.reduce((n, h) => n + h.cols * h.rows, 0))); this.edgeMaps = { maps: [this.edges], squares: this.table }; this.quad = rawMesh(device, new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), [{ semantic: pc.SEMANTIC_POSITION, components: 2 }], 4, new Uint16Array([0, 1, 2, 0, 2, 3]), [-1, -1, -1], [1, 1, 1]); this.quad.incRefCount();
    this.parts = heads.map((h, k): Part => {
      const l = lines[k]!, bind: Record<string, unknown> = { frame: r.frame.buffer, bldgs: w.bldgs, walls: w.walls, shops: w.shops, pbrA: w.pbrA, pbrB: w.pbrB, interiors: w.interiors, edges: this.edges, edgeSquares: this.table, segs: storage(device, new Uint8Array(l.segs)), segCells: storage(device, l.segCells), segIdx: storage(device, l.segIdx) };
      const material = (name: string, src: string, attributes: Record<string, string>, defines: Record<string, boolean> = {}, more: Record<string, unknown> = {}): pc.ShaderMaterial => { const m = wgslMaterial(name, ofPart(src, k), { attributes, defines, ...(name === 'Marks' ? { cull: pc.CULLFACE_NONE } : {}) }); for (const [n, v] of Object.entries({ ...bind, ...more })) m.setParameter(n, v as never); return m; }, both = { aPos: pc.SEMANTIC_POSITION, aDat: pc.SEMANTIC_TEXCOORD0 }, grass: Record<string, unknown> = swarded(k)['SWARD'] ? { meadow: swardMap(device), groundKinds: w.groundKinds } : {}, { dx, dz, minX, minZ } = HALVES[k]!;
      const p: Part = { half: k, x0: minX + dx, z0: minZ + dz, cols: h.cols, rows: h.rows, has: h.squares, ground: material('Ground', groundSrc, both, swarded(k), grass), paint: material('Marks', marksSrc, { aPos: pc.SEMANTIC_POSITION }), far: material('GroundFar', groundSrc, both, { SHEET: true, ...swarded(k) }, { groundKinds: w.groundKinds, ...grass }), plain: [], first, here: new Map(), asked: new Set() }; first += h.cols * h.rows; return p;
    });
  }

  /** So much of what light can hit comes with the squares around a visitor, at the place where it is most. */
  static room(heads: readonly Head[]): { nodes: number; prims: number } {
    let most = 0; const all = heads.flatMap((h, k) => { const { dx, dz, minX, minZ } = HALVES[k]!; return h.squares.flatMap((n, i) => (n > 1 ? [{ x: minX + dx + (i % h.cols) * TILE, z: minZ + dz + Math.floor(i / h.cols) * TILE, n: n - 1 }] : [])); }), R = REACH + SPARE;
    for (const a of all) { let n = 0; for (const b of all) if (Math.hypot(Math.max(0, Math.abs(a.x - b.x) - TILE), Math.max(0, Math.abs(a.z - b.z) - TILE)) < R) n += b.n; if (n > most) most = n; } const prims = Math.ceil(most * 1.2) + 1000; return { prims, nodes: Math.ceil(prims * 0.6) };
  }
  /** Lets the engine leave out what is not in view: the box of a square, lifted to where the land is there. The engine's camera does not climb with the land (renderer.ts), so the box sinks by as much as the visitor stands higher. */
  private seen(mi: pc.MeshInstance, a: readonly number[], b: readonly number[]): pc.MeshInstance {
    let lo = Infinity, hi = -Infinity; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const y = riseAt(a[0]! + ((b[0]! - a[0]!) * i) / 8, a[2]! + ((b[2]! - a[2]!) * j) / 8); if (y < lo) lo = y; if (y > hi) hi = y; } lo += a[1]! - 3; hi += b[1]! + 3;
    const y = (lo + hi) / 2, box = new pc.BoundingBox(new pc.Vec3((a[0]! + b[0]!) / 2, y, (a[2]! + b[2]!) / 2), new pc.Vec3((b[0]! - a[0]!) / 2 + 1, (hi - lo) / 2, (b[2]! - a[2]!) / 2 + 1)); mi.cull = true; mi.isVisibleFunc = (camera: { frustum: pc.Frustum }): boolean => { box.center.y = y - this.r.climbed; return camera.frustum.containsAabb(box); }; return this.r.unseen.watch(mi, [a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!]);
  }

  /** The plain sheet under everything that is not here yet, and what stands out of it. */
  async spread(): Promise<void> {
    const all = this.parts.map((p) => { const later = unseen(HALVES[p.half]!, whereabouts()); return [later ? lineFree('sight').then(() => this.lay(p)) : this.lay(p), later] as const; }); for (const [laid, later] of all) if (later) laid.catch((err: unknown) => console.warn('ground is missing in the distance:', err)); await Promise.all(all.flatMap(([laid, later]) => (later ? [] : [laid])));
  }
  private async lay(p: Part): Promise<void> {
    const { laid, ranges, w, land } = await this.opener.far(p.half); await rest(); const h = sheet(land, w, RISE), step = TILE / COARSE, add: pc.MeshInstance[] = [];
    const all = laid.idx.length ? rawMesh(this.device, laid.v, FORMAT, laid.v.length / 6, laid.idx, laid.min, laid.max) : null, whole = new Uint16Array(COARSE * COARSE * 6); for (let j = 0, o = 0; j < COARSE; j++) for (let i = 0; i < COARSE; i++) { const a = j * (COARSE + 1) + i, c = a + COARSE + 1; whole.set([a, c, a + 1, a + 1, c, c + 1], o); o += 6; }
    for (let i = 0; i < p.cols * p.rows; i++) {
      p.plain[i] = null; if (!p.has[i]) continue; if (i % 24 === 23) await rest(); const c = i % p.cols, r = Math.floor(i / p.cols), x = p.x0 + c * TILE, z = p.z0 + r * TILE, at = (a: number, b: number): number => h[Math.min(h.length / w - 1, Math.max(0, r * COARSE + b)) * w + Math.min(w - 1, Math.max(0, c * COARSE + a))]!; let hilly = false, lo = 0, hi = 0; for (let b = 0; b <= COARSE; b++) for (let a = 0; a <= COARSE; a++) { const y = at(a, b); if (y) hilly = true; if (y < lo) lo = y; if (y > hi) hi = y; }
      const n = hilly ? COARSE + 1 : 2, v = new Float32Array(n * n * 6), wide = hilly ? step : TILE; for (let b = 0, o = 0; b < n; b++) for (let a = 0; a < n; a++) { v[o++] = x + a * wide; v[o++] = (hilly ? at(a, b) : 0) - LOWER; v[o++] = z + b * wide; v[o++] = hilly ? (at(a + 1, b) - at(a - 1, b)) / (2 * step) : 0; v[o++] = hilly ? (at(a, b + 1) - at(a, b - 1)) / (2 * step) : 0; v[o++] = hilly ? 0.25 : 0; }
      const l = [this.seen(new pc.MeshInstance(rawMesh(this.device, v, FORMAT, n * n, hilly ? whole : new Uint16Array([0, 2, 1, 1, 2, 3]), [x, lo - 1, z], [x + TILE, hi + 1, z + TILE]), p.far, new pc.GraphNode()), [x, lo - 1, z], [x + TILE, hi + 1, z + TILE])], base = ranges[i]!, end = ranges[i + 1]!;
      if (all && end > base) { const m = new pc.Mesh(this.device); m.vertexBuffer = all.vertexBuffer; m.indexBuffer[0] = all.indexBuffer[0]!; m.primitive[0] = { ...all.primitive[0], base: base * 3, count: (end - base) * 3 } as never; l.push(this.seen(new pc.MeshInstance(m, p.ground, new pc.GraphNode()), [x, laid.min[1], z], [x + TILE, laid.max[1], z + TILE])); }
      if (p.here.has(i)) for (const q of l) q.visible = false; p.plain[i] = l; add.push(...l);
    } this.r.gLayer.addMeshInstances(add, true);
  }

  private far(p: Part, i: number, x: number, z: number): number { const a = p.x0 + (i % p.cols) * TILE, b = p.z0 + Math.floor(i / p.cols) * TILE; return Math.hypot(Math.max(a - x, 0, x - a - TILE), Math.max(b - z, 0, z - b - TILE)); }
  /** Until the first picture is seen, nothing comes that is not in it. */ private veiled = true; reveal(): void { this.veiled = false; }
  /** Every frame: asks for what has come near, lets go of what is far, and puts one square in its place. */
  look(x: number, z: number, high: number): void {
    if (this.veiled) return;
    const reach = Math.min(WIDE, REACH + Math.max(0, high - 20) * 4); if (Math.hypot(x - this.at.x, z - this.at.z) > 24 || Math.abs(reach - this.at.reach) > 60) { this.at = { x, z, reach }; this.clear(); this.wish(); }
    const q = this.queue.shift(); if (q) { this.seat(q); this.wish(); }
  }
  private clear(): void { const { x, z, reach } = this.at; for (const p of this.parts) for (const i of p.here.keys()) if (this.far(p, i, x, z) > reach + SPARE) this.leave(p, i); }
  private wish(): void {
    const { x, z, reach } = this.at; if (this.flying + this.queue.length >= AT_ONCE) return; const list: { p: Part; i: number; d: number }[] = [];
    for (const p of this.parts) { const c0 = Math.max(0, Math.floor((x - reach - p.x0) / TILE)), c1 = Math.min(p.cols - 1, Math.floor((x + reach - p.x0) / TILE)), r0 = Math.max(0, Math.floor((z - reach - p.z0) / TILE)), r1 = Math.min(p.rows - 1, Math.floor((z + reach - p.z0) / TILE)); for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const i = r * p.cols + c; if (!p.has[i] || p.here.has(i) || p.asked.has(i)) continue; const d = this.far(p, i, x, z); if (d < reach) list.push({ p, i, d }); } }
    for (const { p, i } of list.sort((a, b) => a.d - b.d).slice(0, AT_ONCE - this.flying - this.queue.length)) {
      p.asked.add(i); this.flying++; this.opener.square(p.half, i).then((q) => { this.queue.push({ p, i, q }); }, (err: unknown) => { console.warn('a square of the ground did not come:', err); setTimeout(() => p.asked.delete(i), 5000); }).finally(() => { this.flying--; });
    }
  }

  private seat({ p, i, q: { laid, edges, rays } }: Ready): void {
    p.asked.delete(i); if (p.here.has(i) || this.far(p, i, this.at.x, this.at.z) > this.at.reach + SPARE) return; const { v, idx, marks, min, max } = laid, box: [number[], number[]] = [[min[0], min[1], min[2]], [max[0], max[1], max[2]]], mis: pc.MeshInstance[] = [], buffers: pc.StorageBuffer[] = [], mesh = idx.length ? rawMesh(this.device, v, FORMAT, v.length / 6, idx, min, max) : this.quad;
    if (idx.length) mis.push(this.seen(new pc.MeshInstance(mesh, p.ground, new pc.GraphNode()), ...box));
    if (marks.byteLength) { const b = storage(this.device, new Uint8Array(marks)), m = new pc.MeshInstance(this.quad, p.paint, new pc.GraphNode()); buffers.push(b); m.setParameter('marks', b as never); m.setInstancing(true as never); (m as unknown as { instancingCount: number }).instancingCount = marks.byteLength / 48; mis.push(this.seen(m, ...box)); }
    const layer = this.layers.pop() ?? -1; if (layer >= 0) this.wgpu.queue.writeTexture({ texture: (this.edges as unknown as { impl: { gpuTexture: GPUTexture } }).impl.gpuTexture, origin: [0, 0, layer] }, edges, { bytesPerRow: EDGE_SIDE * 4 }, [EDGE_SIDE, EDGE_SIDE]);
    this.mark(p, i, layer + 1); p.here.set(i, { mis, buffers, mesh, layer, block: rays && this.rays.add(rays) }); this.r.gLayer.addMeshInstances(mis, true); for (const m of p.plain[i] ?? []) m.visible = false; this.stats.squares++; this.stats.triangles += idx.length / 3;
  }
  private leave(p: Part, i: number): void {
    const h = p.here.get(i)!; p.here.delete(i); for (const m of p.plain[i] ?? []) m.visible = true; this.mark(p, i, 0); if (h.layer >= 0) this.layers.push(h.layer); if (h.block) this.rays.drop(h.block); this.r.gLayer.removeMeshInstances(h.mis, true); for (const m of h.mis) this.r.unseen.leave(m); this.stats.squares--; if (h.mesh !== this.quad) this.stats.triangles -= h.mesh.primitive[0]!.count / 3;
    const gone = (): void => { for (const m of h.mis) m.destroy(); for (const b of h.buffers) b.destroy(); }; void this.wgpu.queue.onSubmittedWorkDone().then(gone); // (the frame that is on its way still draws it)
  }
  private mark(p: Part, i: number, v: number): void { this.table.write((p.first + i) * 4, new Uint32Array([v]) as never, 0, 1); }
  private get wgpu(): GPUDevice { return (this.device as unknown as { wgpu: GPUDevice }).wgpu; }
  /** Brings what the first picture shows from near by, before there are any frames. */
  async arrive(x: number, z: number): Promise<void> {
    this.at = { x, z, reach: FIRST }; const near: { p: Part; i: number; d: number }[] = []; for (const p of this.parts) for (let i = 0; i < p.has.length; i++) if (p.has[i]) { const d = this.far(p, i, x, z); if (d < FIRST) near.push({ p, i, d }); }
    await Promise.all(near.sort((a, b) => a.d - b.d).map(async ({ p, i }) => { p.asked.add(i); try { const q = await this.opener.square(p.half, i); await rest(); this.seat({ p, i, q }); } finally { p.asked.delete(i); } })); this.at.reach = 0;
  }
}
