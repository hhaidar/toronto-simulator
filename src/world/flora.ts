/**
 * Draws the plants that src/world/planting.ts has put into the ground: one instanced draw per kind and level of detail, for what stands in
 * view, and the soil of the beds. Every season has its own models; changing it swaps the meshes. Only the squares around the visitor are
 * on the graphics chip (greens.ts), all in one buffer, where each of them has a stretch of its own.
 */
import * as pc from 'playcanvas';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import { spent, storage, upload } from '../render/gpu.ts';
import type { Renderer } from '../render/renderer.ts';
import type { PlantMesh } from '../models/plants/kit.ts';
import { type Gardener, type Greens, SIGHT } from './greens.ts';
import { CELL, CELLS, COLS, CX, CZ, type PlantSquare, ROWS, WIDE } from './plant-squares.ts';
import { some } from '../render/some.ts';
import floraSrc from '../render/wgsl/flora.wgsl' with { type: 'text' };
import '../render/chunks.ts';

export interface PlantModel { id: string; far: readonly [number, number, number]; high: number; wide: number; big: boolean; /** [season][detail] */ meshes: PlantMesh[][] }
/** The eye, two cascades of the sun, and the eye once more for plants of which only a share of the pixels is drawn: dropping pixels costs the others their early test of depth. */
const VIEWS = 4, SOME = 3, LODS = 3, ROOM = 12000;
/** Behind the list of plants in view: one entry for each sheet of soil that is here, and how many plants there is room for at first. */
const SOIL = ROOM + 64, SHEETS = 128, PLANTS = 65536;
/** A square of plants on the chip: where its stretch begins, how many it has there, and how far away anything in each cell is still seen. */
interface Here { q: PlantSquare; from: number; room: number; reach: Float32Array; soil: { mi: pc.MeshInstance; mesh: pc.Mesh; view: number; slot: number; x: number; z: number; r: number; far: number }[] }
/** Two levels of detail share a plant from this much before their distance to this much behind it. */
const BLEND = 0.09;
/** Hands `n` corners of 24 bytes to the graphics card. */
const meshOf = (device: pc.GraphicsDevice, m: PlantMesh, idx: Uint16Array | Uint32Array = m.idx): pc.Mesh => rawMesh(device, m.data, [{ semantic: pc.SEMANTIC_POSITION, components: 3 }, { semantic: pc.SEMANTIC_NORMAL, components: 4, type: pc.TYPE_INT8, normalize: true }, { semantic: pc.SEMANTIC_COLOR, components: 4, type: pc.TYPE_UINT8, normalize: true }, { semantic: pc.SEMANTIC_TEXCOORD0, components: 4, type: pc.TYPE_UINT8, normalize: true }], m.n, idx, [-1, 0, -1], [1, 2, 1]);

export class Flora {
  stats = { plants: 0, triangles: 0, draws: 0 };
  private inst: pc.StorageBuffer; private readonly here = new Map<number, Here>(); private readonly slots = Array.from({ length: SHEETS }, (_, i) => i); private readonly mats: pc.ShaderMaterial[]; private readonly layers: pc.Layer[]; private readonly vis: pc.StorageBuffer; private readonly V: Uint32Array; private readonly item = new Uint32Array(ROOM); private readonly bucket = new Uint16Array(ROOM); private readonly count: Uint32Array; private readonly first: Uint32Array;
  private readonly draws: { mi: pc.MeshInstance; key: number; tris: Uint32Array }[] = []; private readonly meshes: (pc.Mesh | null)[][] = [];
  private season = -1; private x = 1e9; private y = 0; private z = 0; private a = 0; private b = 0; private c = 0; private k = 0;

  constructor(private readonly device: pc.GraphicsDevice, r: Renderer, private readonly models: PlantModel[], greens: Greens) {
    this.inst = storage(device, PLANTS * 32); this.V = new Uint32Array(SOIL); this.vis = storage(device, (SOIL + SHEETS) * 4); const K = models.length * LODS * VIEWS; this.count = new Uint32Array(K); this.first = new Uint32Array(K);
    const mat = wgslMaterial('Flora', floraSrc, { attributes: { aPos: pc.SEMANTIC_POSITION, aNrm: pc.SEMANTIC_NORMAL, aCol: pc.SEMANTIC_COLOR, aUv: pc.SEMANTIC_TEXCOORD0 }, cull: pc.CULLFACE_NONE }), partly = wgslMaterial('FloraSome', floraSrc, { attributes: { aPos: pc.SEMANTIC_POSITION, aNrm: pc.SEMANTIC_NORMAL, aCol: pc.SEMANTIC_COLOR, aUv: pc.SEMANTIC_TEXCOORD0 }, cull: pc.CULLFACE_NONE, defines: { SOME: true } }), bind: Record<string, any> = { frame: r.frame.buffer, plants: this.inst, plantVis: this.vis }; for (const k in bind) { mat.setParameter(k, bind[k]); partly.setParameter(k, bind[k]); }
    this.mats = [mat, partly]; const layers = (this.layers = [r.gLayer, ...r.shadowLayers, r.gLayer]), add: pc.MeshInstance[][] = [[], [], [], []], make = (this.make = (mesh: pc.Mesh, fade: number, view = 0): pc.MeshInstance => { const mi = new pc.MeshInstance(mesh, view === SOME ? partly : mat, new pc.GraphNode()); mi.cull = false; mi.setInstancing(true as any); (mi as any).instancingCount = 0; mi.visible = false; mi.setParameter('visBase', 0); mi.setParameter('fade', fade); return mi; });
    models.forEach((m, kind) => { for (let lod = 0; lod < LODS; lod++) {
      const bySeason = m.meshes.map((s) => (s[lod]!.n ? meshOf(device, s[lod]!) : null)), any = bySeason.find((q) => q); if (!any) continue; const tris = Uint32Array.from(m.meshes, (s) => s[lod]!.tris);
      for (let view = 0; view < VIEWS; view++) { if ((view === 1 && (lod === 0 || m.high < 0.2)) || (view === 2 && (lod < 2 || !m.big))) continue; const mi = make(any, m.far[2], view); this.draws.push({ mi, key: (kind * LODS + lod) * VIEWS + view, tris }); this.meshes.push(bySeason); add[view]!.push(mi); }
    } });
    layers.forEach((l, i) => { if (add[i]!.length) l.addMeshInstances(add[i]!, true); });
    for (const mesh of models.flatMap((m) => m.meshes.flat())) this.sent(mesh);
    greens.tell(this);
  }
  private readonly make: (mesh: pc.Mesh, fade: number, view?: number) => pc.MeshInstance;
  /** On the graphics chip now. */ private sent(m: PlantMesh): void { spent(m.data, m.idx); m.data = new ArrayBuffer(0); m.idx = new Uint16Array(0); }

  /** A stretch for so many in a row. There is always room: the buffer grows if a place has more plants than any before. */
  private stretch(n: number): number {
    let at = 0; for (const h of [...this.here.values()].sort((a, b) => a.from - b.from)) { if (h.from - at >= n) break; at = h.from + h.room; } const need = (at + n) * 32; if (need <= this.inst.byteSize) return at;
    const old = this.inst; this.inst = storage(this.device, Math.max(need, old.byteSize * 2)); for (const h of this.here.values()) upload(this.inst, h.q.plants, h.from * 32); for (const m of this.mats) m.setParameter('plants', this.inst as any); this.later(() => old.destroy()); return at;
  }
  /** Once the frame that is on its way has been drawn. */ private later(f: () => void): void { void (this.device as unknown as { wgpu: GPUDevice }).wgpu.queue.onSubmittedWorkDone().then(f); }
  /** see Gardener */ come(k: number, q: PlantSquare): void {
    const M = this.models, room = q.plants.length / 8, from = this.stretch(room), reach = new Float32Array(q.starts.length - 1); upload(this.inst, q.plants, from * 32); if (M.length) for (let c = 0; c < reach.length; c++) { let far = 0; for (let i = q.starts[c]!; i < q.starts[c + 1]!; i++) far = Math.max(far, M[q.kinds[i]!]!.far[2]); reach[c] = far; }
    const soil: Here['soil'] = []; for (const s of q.soil) {
      const slot = this.slots.pop(); if (slot === undefined) { console.warn('more sheets of soil than there is room for'); break; } const mesh = meshOf(this.device, s.mesh); mesh.incRefCount(); this.sent(s.mesh); upload(this.vis, Uint32Array.of(from + s.plant), (SOIL + slot) * 4, 1);
      for (const [view, far] of s.tall ? [[0, 420], [1, 27], [2, 75]] as const : [[0, 170]] as const) { const mi = this.make(mesh, 1e5, view); mi.setParameter('visBase', SOIL + slot); (mi as any).instancingCount = 1; soil.push({ mi, mesh, view, slot: view ? -1 : slot, x: s.x, z: s.z, r: s.r, far }); this.layers[view]!.addMeshInstances([mi], true); }
    } this.here.set(k, { q, from, room, reach, soil }); this.x = 1e9;
  }
  go(k: number): void { const h = this.here.get(k); if (!h) return; this.here.delete(k); this.x = 1e9; for (const s of h.soil) { this.layers[s.view]!.removeMeshInstances([s.mi], true); if (s.slot >= 0) this.slots.push(s.slot); } this.later(() => { for (const s of h.soil) { s.mi.destroy(); if (s.slot >= 0) s.mesh.destroy(); } }); }

  setSeason(s: number): void { if (s === this.season) return; this.season = s; this.draws.forEach((d, i) => { const m = this.meshes[i]![s]; if (m) d.mi.mesh = m; }); this.x = 1e9; }

  update(season: number, cam: { x: number; y: number; z: number }, planes: Float32Array, lodScale: number): void {
    this.setSeason(season); const F = planes; // nothing to do while the eye rests
    if (Math.abs(cam.x - this.x) + Math.abs(cam.y - this.y) + Math.abs(cam.z - this.z) < 0.12 && Math.abs(F[0]! - this.a) + Math.abs(F[2]! - this.b) + Math.abs(F[9]! - this.c) < 0.02 && this.k === lodScale) return; this.x = cam.x; this.y = cam.y; this.z = cam.z; this.a = F[0]!; this.b = F[2]!; this.c = F[9]!; this.k = lodScale;
    const M = this.models, item = this.item, bucket = this.bucket, count = this.count, first = this.first, up = Math.max(0, cam.y - 2); count.fill(0); let n = 0;
    const c0 = Math.max(0, Math.floor((cam.x - SIGHT - CX) / CELL)), c1 = Math.min(COLS - 1, Math.floor((cam.x + SIGHT - CX) / CELL)), d0 = Math.max(0, Math.floor((cam.z - SIGHT - CZ) / CELL)), d1 = Math.min(ROWS - 1, Math.floor((cam.z + SIGHT - CZ) / CELL));
    if (up < 220) for (let j = d0; j <= d1; j++) for (let i = c0; i <= c1; i++) {
      const h = this.here.get(Math.floor(j / CELLS) * WIDE + Math.floor(i / CELLS)); if (!h) continue; const { kinds, starts, plants: pos } = h.q, base = h.from, c = (j % CELLS) * CELLS + (i % CELLS), from = starts[c]!, to = starts[c + 1]!; if (from === to) continue; const mx = CX + (i + 0.5) * CELL, mz = CZ + (j + 0.5) * CELL, dc = Math.hypot(mx - cam.x, mz - cam.z) - CELL * 0.71; if (Math.max(0, dc) * lodScale > h.reach[c]!) continue;
      let out = false; const R = -(CELL * 0.71 + 3.5); for (let p = 0; p < 20; p += 4) if (F[p]! * mx + F[p + 1]! * 1 + F[p + 2]! * mz + F[p + 3]! < R) { out = true; break; } if (out) continue; const whole = dc > 34;
      for (let p = from; p < to && n < ROOM - 3; p++) {
        const o = p * 8, q = base + p, x = pos[o]!, y = pos[o + 1]!, z = pos[o + 2]!, dx = x - cam.x, dz = z - cam.z, dy = y - cam.y, d = Math.sqrt(dx * dx + dz * dz + dy * dy) * lodScale, kind = kinds[p]!, m = M[kind]!, far = m.far; if (d > far[2]) continue;
        if (!whole) { out = false; for (let e = 0; e < 20; e += 4) if (F[e]! * x + F[e + 1]! * y + F[e + 2]! * z + F[e + 3]! < -(m.wide + m.high + 0.6 + d * 0.03)) { out = true; break; } if (out) continue; }
        const e = d * (0.88 + 0.24 * (pos[o + 6]! % 1)), T = e < far[0] * (1 + BLEND) ? 0 : 1, share = (e / far[T]! - 1 + BLEND) / (2 * BLEND), key = (kind * LODS + T) * VIEWS, a = some(q, share, true), b = some(q, share, false); if (a !== null) { const at = a === q ? key : key + SOME; item[n] = a; bucket[n++] = at; count[at]!++; } if (b !== null) { const at = key + VIEWS + (b === q ? 0 : SOME); item[n] = b; bucket[n++] = at; count[at]!++; }
        if (d < 27 && m.high >= 0.2) { const k2 = (kind * LODS + (d < 7 ? 1 : 2)) * VIEWS + 1; item[n] = q; bucket[n++] = k2; count[k2]!++; } else if (d < 75 && m.big && n < ROOM - 2) { const k2 = (kind * LODS + 2) * VIEWS + 2; item[n] = q; bucket[n++] = k2; count[k2]!++; }
      }
    }
    let at = 0; for (let k = 0; k < count.length; k++) { first[k] = at; at += count[k]!; } const V = this.V; for (let i = 0; i < n; i++) V[first[bucket[i]!]!++] = item[i]!; if (n) upload(this.vis, V, 0, n);
    let tris = 0, draws = 0, seen = 0; for (let i = 0; i < this.draws.length; i++) { const d = this.draws[i]!, k = this.meshes[i]![this.season] ? count[d.key]! : 0; if (k || d.mi.visible) d.mi.visible = k > 0; if (k) { (d.mi as any).instancingCount = k; d.mi.setParameter('visBase', first[d.key]! - count[d.key]!); tris += k * d.tris[this.season]!; draws++; if (d.key % VIEWS === 0) seen += k; } }
    for (const h of this.here.values()) for (const s of h.soil) { const d = Math.hypot(s.x - cam.x, s.z - cam.z); let vis = d < s.r + s.far && up < 200; if (vis) for (let p = 0; p < 20; p += 4) if (F[p]! * s.x + F[p + 2]! * s.z + F[p + 3]! < -s.r - 2) { vis = false; break; } s.mi.visible = vis; if (vis) draws++; } this.stats.plants = seen; this.stats.triangles = tris; this.stats.draws = draws;
  }
}
