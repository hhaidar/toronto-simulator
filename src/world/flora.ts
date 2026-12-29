/**
 * Draws the plants that src/world/planting.ts has put into the ground: one instanced draw per kind and level of detail, for what stands in
 * view, and the soil of the beds. Every season has its own models; changing it swaps the meshes.
 */
import * as pc from 'playcanvas';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import { spent, storage, upload } from '../render/gpu.ts';
import type { Renderer } from '../render/renderer.ts';
import type { PlantMesh } from '../models/plants/kit.ts';
import { CELL, COLS, CX, CZ, ROWS, type Beds } from './planting.ts';
import { some } from '../render/some.ts';
import floraSrc from '../render/wgsl/flora.wgsl' with { type: 'text' };
import '../render/chunks.ts';

export interface PlantModel { id: string; far: readonly [number, number, number]; high: number; wide: number; big: boolean; /** [season][detail] */ meshes: PlantMesh[][] }
/** The eye, two cascades of the sun, and the eye once more for plants of which only a share of the pixels is drawn: dropping pixels costs the others their early test of depth. */
const VIEWS = 4, SOME = 3, LODS = 3, ROOM = 12000;
/** Two levels of detail share a plant from this much before their distance to this much behind it. */
const BLEND = 0.09;
/** Hands `n` corners of 24 bytes to the graphics card. */
const meshOf = (device: pc.GraphicsDevice, m: PlantMesh, idx: Uint16Array | Uint32Array = m.idx): pc.Mesh => rawMesh(device, m.data, [{ semantic: pc.SEMANTIC_POSITION, components: 3 }, { semantic: pc.SEMANTIC_NORMAL, components: 4, type: pc.TYPE_INT8, normalize: true }, { semantic: pc.SEMANTIC_COLOR, components: 4, type: pc.TYPE_UINT8, normalize: true }, { semantic: pc.SEMANTIC_TEXCOORD0, components: 4, type: pc.TYPE_UINT8, normalize: true }], m.n, idx, [-1, 0, -1], [1, 2, 1]);

export class Flora {
  stats = { plants: 0, triangles: 0, draws: 0 };
  private readonly pos: Float32Array; private readonly vis: pc.StorageBuffer; private readonly V: Uint32Array; private readonly item = new Uint32Array(ROOM); private readonly bucket = new Uint16Array(ROOM); private readonly count: Uint32Array; private readonly first: Uint32Array;
  private readonly draws: { mi: pc.MeshInstance; key: number; tris: Uint32Array }[] = []; private readonly meshes: (pc.Mesh | null)[][] = []; private readonly reach: Float32Array; private readonly own: { mi: pc.MeshInstance; x: number; z: number; r: number; far: number }[] = [];
  private season = -1; private x = 1e9; private y = 0; private z = 0; private a = 0; private b = 0; private c = 0; private k = 0;

  constructor(device: pc.GraphicsDevice, r: Renderer, private readonly models: PlantModel[], private readonly p: Beds) {
    this.pos = new Float32Array(p.plants); const inst = storage(device, p.plants.byteLength + 32); upload(inst, this.pos); this.V = new Uint32Array(ROOM + 64); this.vis = storage(device, (ROOM + 64 + p.soil.length) * 4); const K = models.length * LODS * VIEWS; this.count = new Uint32Array(K); this.first = new Uint32Array(K);
    this.reach = new Float32Array(p.starts.length - 1); for (let c = 0; c + 1 < p.starts.length; c++) { let far = 0; for (let i = p.starts[c]!; i < p.starts[c + 1]!; i++) far = Math.max(far, models[p.kinds[i]!]!.far[2]); this.reach[c] = far; }
    const mat = wgslMaterial('Flora', floraSrc, { attributes: { aPos: pc.SEMANTIC_POSITION, aNrm: pc.SEMANTIC_NORMAL, aCol: pc.SEMANTIC_COLOR, aUv: pc.SEMANTIC_TEXCOORD0 }, cull: pc.CULLFACE_NONE }), partly = wgslMaterial('FloraSome', floraSrc, { attributes: { aPos: pc.SEMANTIC_POSITION, aNrm: pc.SEMANTIC_NORMAL, aCol: pc.SEMANTIC_COLOR, aUv: pc.SEMANTIC_TEXCOORD0 }, cull: pc.CULLFACE_NONE, defines: { SOME: true } }), bind: Record<string, any> = { frame: r.frame.buffer, plants: inst, plantVis: this.vis }; for (const k in bind) { mat.setParameter(k, bind[k]); partly.setParameter(k, bind[k]); }
    const layers = [r.gLayer, ...r.shadowLayers, r.gLayer], add: pc.MeshInstance[][] = [[], [], [], []], make = (mesh: pc.Mesh, fade: number, view = 0): pc.MeshInstance => { const mi = new pc.MeshInstance(mesh, view === SOME ? partly : mat, new pc.GraphNode()); mi.cull = false; mi.setInstancing(true as any); (mi as any).instancingCount = 0; mi.visible = false; mi.setParameter('visBase', 0); mi.setParameter('fade', fade); return mi; };
    models.forEach((m, kind) => { for (let lod = 0; lod < LODS; lod++) {
      const bySeason = m.meshes.map((s) => (s[lod]!.n ? meshOf(device, s[lod]!) : null)), any = bySeason.find((q) => q); if (!any) continue; const tris = Uint32Array.from(m.meshes, (s) => s[lod]!.tris);
      for (let view = 0; view < VIEWS; view++) { if ((view === 1 && (lod === 0 || m.high < 0.2)) || (view === 2 && (lod < 2 || !m.big))) continue; const mi = make(any, m.far[2], view); this.draws.push({ mi, key: (kind * LODS + lod) * VIEWS + view, tris }); this.meshes.push(bySeason); add[view]!.push(mi); }
    } });
    // soil: a few large sheets, each its own instance at the end of the list
    const extra = Uint32Array.from(p.soil, (s) => s.plant); upload(this.vis, extra, (ROOM + 64) * 4, extra.length); p.soil.forEach((s, i) => { const mesh = meshOf(device, s.mesh), mi = make(mesh, 1e5); mi.setParameter('visBase', ROOM + 64 + i); (mi as any).instancingCount = 1; this.own.push({ mi, x: s.x, z: s.z, r: s.r, far: s.tall ? 420 : 170 }); add[0]!.push(mi); if (s.tall) for (const [view, far] of [[1, 27], [2, 75]] as const) { const dark = make(mesh, 1e5, view); dark.setParameter('visBase', ROOM + 64 + i); (dark as any).instancingCount = 1; this.own.push({ mi: dark, x: s.x, z: s.z, r: s.r, far }); add[view]!.push(dark); } });
    layers.forEach((l, i) => { if (add[i]!.length) l.addMeshInstances(add[i]!, true); });
    for (const { mesh } of [...models.flatMap((m) => m.meshes.flat().map((mesh) => ({ mesh }))), ...p.soil]) { spent(mesh.data, mesh.idx); mesh.data = new ArrayBuffer(0) as typeof mesh.data; mesh.idx = new Uint16Array(0); } // on the graphics chip now
  }

  setSeason(s: number): void { if (s === this.season) return; this.season = s; this.draws.forEach((d, i) => { const m = this.meshes[i]![s]; if (m) d.mi.mesh = m; }); this.x = 1e9; }

  update(season: number, cam: { x: number; y: number; z: number }, planes: Float32Array, lodScale: number): void {
    this.setSeason(season); const F = planes; // nothing to do while the eye rests
    if (Math.abs(cam.x - this.x) + Math.abs(cam.y - this.y) + Math.abs(cam.z - this.z) < 0.12 && Math.abs(F[0]! - this.a) + Math.abs(F[2]! - this.b) + Math.abs(F[9]! - this.c) < 0.02 && this.k === lodScale) return; this.x = cam.x; this.y = cam.y; this.z = cam.z; this.a = F[0]!; this.b = F[2]!; this.c = F[9]!; this.k = lodScale;
    const { kinds, starts } = this.p, pos = this.pos, M = this.models, item = this.item, bucket = this.bucket, count = this.count, first = this.first, up = Math.max(0, cam.y - 2); count.fill(0); let n = 0;
    const c0 = Math.max(0, Math.floor((cam.x - 215 - CX) / CELL)), c1 = Math.min(COLS - 1, Math.floor((cam.x + 215 - CX) / CELL)), d0 = Math.max(0, Math.floor((cam.z - 215 - CZ) / CELL)), d1 = Math.min(ROWS - 1, Math.floor((cam.z + 215 - CZ) / CELL));
    if (up < 220) for (let j = d0; j <= d1; j++) for (let i = c0; i <= c1; i++) {
      const c = j * COLS + i, from = starts[c]!, to = starts[c + 1]!; if (from === to) continue; const mx = CX + (i + 0.5) * CELL, mz = CZ + (j + 0.5) * CELL, dc = Math.hypot(mx - cam.x, mz - cam.z) - CELL * 0.71; if (Math.max(0, dc) * lodScale > this.reach[c]!) continue;
      let out = false; const R = -(CELL * 0.71 + 3.5); for (let p = 0; p < 20; p += 4) if (F[p]! * mx + F[p + 1]! * 1 + F[p + 2]! * mz + F[p + 3]! < R) { out = true; break; } if (out) continue; const whole = dc > 34;
      for (let q = from; q < to && n < ROOM - 3; q++) {
        const o = q * 8, x = pos[o]!, y = pos[o + 1]!, z = pos[o + 2]!, dx = x - cam.x, dz = z - cam.z, dy = y - cam.y, d = Math.sqrt(dx * dx + dz * dz + dy * dy) * lodScale, m = M[kinds[q]!]!, far = m.far; if (d > far[2]) continue;
        if (!whole) { out = false; for (let p = 0; p < 20; p += 4) if (F[p]! * x + F[p + 1]! * y + F[p + 2]! * z + F[p + 3]! < -(m.wide + m.high + 0.6 + d * 0.03)) { out = true; break; } if (out) continue; }
        const e = d * (0.88 + 0.24 * (pos[o + 6]! % 1)), T = e < far[0] * (1 + BLEND) ? 0 : 1, share = (e / far[T]! - 1 + BLEND) / (2 * BLEND), key = (kinds[q]! * LODS + T) * VIEWS, a = some(q, share, true), b = some(q, share, false); if (a !== null) { const at = a === q ? key : key + SOME; item[n] = a; bucket[n++] = at; count[at]!++; } if (b !== null) { const at = key + VIEWS + (b === q ? 0 : SOME); item[n] = b; bucket[n++] = at; count[at]!++; }
        if (d < 27 && m.high >= 0.2) { const k2 = (kinds[q]! * LODS + (d < 7 ? 1 : 2)) * VIEWS + 1; item[n] = q; bucket[n++] = k2; count[k2]!++; } else if (d < 75 && m.big && n < ROOM - 2) { const k2 = (kinds[q]! * LODS + 2) * VIEWS + 2; item[n] = q; bucket[n++] = k2; count[k2]!++; }
      }
    }
    let at = 0; for (let k = 0; k < count.length; k++) { first[k] = at; at += count[k]!; } const V = this.V; for (let i = 0; i < n; i++) V[first[bucket[i]!]!++] = item[i]!; if (n) upload(this.vis, V, 0, n);
    let tris = 0, draws = 0, seen = 0; for (let i = 0; i < this.draws.length; i++) { const d = this.draws[i]!, k = this.meshes[i]![this.season] ? count[d.key]! : 0; if (k || d.mi.visible) d.mi.visible = k > 0; if (k) { (d.mi as any).instancingCount = k; d.mi.setParameter('visBase', first[d.key]! - count[d.key]!); tris += k * d.tris[this.season]!; draws++; if (d.key % VIEWS === 0) seen += k; } }
    for (const s of this.own) { const d = Math.hypot(s.x - cam.x, s.z - cam.z); let vis = d < s.r + s.far && up < 200; if (vis) for (let p = 0; p < 20; p += 4) if (F[p]! * s.x + F[p + 2]! * s.z + F[p + 3]! < -s.r - 2) { vis = false; break; } s.mi.visible = vis; if (vis) draws++; } this.stats.plants = seen; this.stats.triangles = tris; this.stats.draws = draws;
  }
}
