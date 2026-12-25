/**
 * Draws what lies below ground: pieces of stations and tunnels that stay, trains that move. All of it is one program (metro.wgsl), compiled
 * before the first picture; the geometry comes and goes with the distance to the camera.
 */
import * as pc from 'playcanvas';
import { Geo } from '../core/geo.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import { storage, upload } from '../render/gpu.ts';
import type { MetroLight } from '../render/metro.ts';
import type { Renderer, WorldBuffers } from '../render/renderer.ts';
import { S, surfaceOf, surfaceTable } from './metro-surfaces.ts';
import type { Spot } from './metro-rays.ts';
import { packed, type PackedGeo } from './pack.ts';
import metroSrc from '../render/wgsl/metro.wgsl' with { type: 'text' };

const SLOTS = 2048, WORDS = 16, FORMAT = [
  { semantic: pc.SEMANTIC_POSITION, components: 3 }, { semantic: pc.SEMANTIC_NORMAL, components: 4, type: pc.TYPE_INT8, normalize: true },
  { semantic: pc.SEMANTIC_TEXCOORD0, components: 2 }, { semantic: pc.SEMANTIC_ATTR10, components: 2, type: pc.TYPE_UINT16, asInt: true },
];
interface Piece { /** lowest and highest state of the light in which it is drawn */ from: number; until: number; mi: pc.MeshInstance; mesh: pc.Mesh; first: number; slots: number; on: boolean; far: number; /** bounding sphere, of a mover around its origin */ c: [number, number, number]; r: number; tris: number; /** movers: eight numbers now, eight before, and the frame they were set in */ now: Float32Array | null; when: Int32Array | null }
export type Handle = number;

export class MetroDraw {
  readonly light: MetroLight; stats = { pieces: 0, triangles: 0 };
  private readonly mat: pc.ShaderMaterial; private readonly insts: pc.StorageBuffer; private readonly f = new Float32Array(SLOTS * WORDS); private readonly parts: pc.StorageBuffer; private partCount = 0;
  private pieces = new Map<Handle, Piece>(); private next = 1; private free: [number, number][] = [[0, SLOTS]]; private frame = 1;

  constructor(private readonly device: pc.GraphicsDevice, private readonly r: Renderer, w: WorldBuffers) {
    this.light = r.metro; this.insts = storage(device, this.f); this.parts = storage(device, 256 * 16);
    this.mat = wgslMaterial('Metro', metroSrc, { attributes: { aPos: pc.SEMANTIC_POSITION, aNrm: pc.SEMANTIC_NORMAL, aUv: pc.SEMANTIC_TEXCOORD0, aMat: pc.SEMANTIC_ATTR10 } });
    const bind: Record<string, any> = { frame: r.frame.buffer, mInst: this.insts, mParts: this.parts, mSurf: storage(device, surfaceTable()), pbrA: w.pbrA, pbrB: w.pbrB }; for (const k in bind) this.mat.setParameter(k, bind[k]);
    this.show(this.add(new Geo().use(S.concrete).box(0, 0, 0, 1, 1, 1), { x: 0, y: -900, z: 0, yaw: 0 }), false); // something to compile the program with
  }

  /** Something that stays where it is. `far`: from which distance on nobody sees it. `from`, `until`: drawn in which states of the light (0 street, 1 stairs, 2 below). */
  add(g: Geo | PackedGeo, at: Spot, far = 260, from = 2, until = 2): Handle {
    const p = packed(g), h = this.make(p, 1, far, from, until), q = this.pieces.get(h)!, s = Math.sin(at.yaw), c = Math.cos(at.yaw), mx = (p.min[0] + p.max[0]) / 2, my = (p.min[1] + p.max[1]) / 2, mz = (p.min[2] + p.max[2]) / 2;
    q.c = [at.x + c * mx + s * mz, at.y + my, at.z - s * mx + c * mz]; q.r = Math.hypot(p.max[0] - p.min[0], p.max[1] - p.min[1], p.max[2] - p.min[2]) / 2;
    this.f.set([at.x, at.y, at.z, at.yaw, at.x, at.y, at.z, at.yaw], q.first * WORDS); this.insts.write(q.first * 64, this.f, q.first * WORDS, WORDS); return h;
  }
  /** Something that moves, up to `slots` of them at once. Only those are drawn whose place was set in this frame. */
  mover(g: Geo | PackedGeo, slots: number, far = 260, from = 1): Handle { const p = packed(g), h = this.make(p, slots, far, from, 2), q = this.pieces.get(h)!; q.c = [0, 0, 0]; q.r = Math.max(p.r, Math.abs(p.min[1]), Math.abs(p.max[1])) + 0.5; q.now = new Float32Array(slots * 16); q.when = new Int32Array(slots).fill(-9); return h; }
  /** Where a moving thing is in this frame, and how far its doors on either side stand open, 0..1. */
  set(h: Handle, slot: number, x: number, y: number, z: number, yaw: number, pitch = 0, left = 0, right = 0): void {
    const q = this.pieces.get(h); if (!q?.now) return; const n = q.now, o = slot * 16, w = q.when!; if (w[slot] !== this.frame) { if (w[slot] === this.frame - 1) n.copyWithin(o + 8, o, o + 8); }
    const fresh = w[slot]! < this.frame - 1; w[slot] = this.frame; n[o] = x; n[o + 1] = y; n[o + 2] = z; n[o + 3] = yaw; n[o + 4] = pitch; n[o + 5] = left; n[o + 6] = right; if (fresh) n.copyWithin(o + 8, o, o + 8);
  }
  show(h: Handle, on: boolean): void { const q = this.pieces.get(h); if (q) q.on = on; }
  drop(h: Handle): void { const q = this.pieces.get(h); if (!q) return; this.r.deep.removeMeshInstances([q.mi], true); q.mesh.destroy(); this.free.push([q.first, q.slots]); this.pieces.delete(h); }

  private make(p: PackedGeo, slots: number, far: number, from: number, until: number): Handle {
    const v = new Uint16Array(p.buf); for (let i = 12; i < v.length; i += 14) { const s = surfaceOf(v[i]!); if (s === undefined) throw new Error(`material ${v[i]} is no surface of metro-surfaces.ts`); v[i] = s; }
    const k = this.free.findIndex((q) => q[1] >= slots); if (k < 0) throw new Error('no room for another piece below ground'); const at = this.free[k]!, first = at[0]; at[0] += slots; at[1] -= slots; if (!at[1]) this.free.splice(k, 1);
    const mesh = rawMesh(this.device, p.buf, FORMAT, p.n, p.opaque!, p.min, p.max), mi = new pc.MeshInstance(mesh, this.mat, new pc.GraphNode()); mi.cull = false; mi.setInstancing(true as any); (mi as any).instancingCount = 1; mi.visible = false; mi.setParameter('first', first); mi.setParameter('partBase', this.partCount);
    if (p.parts.length) { upload(this.parts, new Float32Array(p.parts.flatMap((q) => [q.pivot[0], q.pivot[2], q.radius ?? 0, 0])), this.partCount * 16); this.partCount += p.parts.length; }
    this.r.deep.addMeshInstances([mi], true); this.pieces.set(this.next, { from, until, mi, mesh, first, slots, on: true, far, c: [0, 0, 0], r: 0, tris: p.tris, now: null, when: null }); return this.next++;
  }

  /** Once per frame, after everything has moved. */
  update(cam: { x: number; y: number; z: number }, planes: Float32Array): void {
    const out = (x: number, y: number, z: number, r: number, far: number) => { if ((x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2 > (far + r) ** 2) return true; for (let p = 0; p < 20; p += 4) if (planes[p]! * x + planes[p + 1]! * y + planes[p + 2]! * z + planes[p + 3]! < -r) return true; return false; };
    let pieces = 0, tris = 0; const f = this.f, state = this.light.state;
    for (const q of this.pieces.values()) {
      let n = 0; if (state < q.from || state > q.until) n = 0; else if (q.on && !q.now) n = out(...q.c, q.r, q.far) ? 0 : 1;
      else if (q.on && q.now) { const a = q.now, w = q.when!; for (let s = 0; s < q.slots; s++) { if (w[s] !== this.frame) continue; const o = s * 16, x = a[o]!, y = a[o + 1]!, z = a[o + 2]!; if (out(x, y, z, q.r, q.far)) continue; const i = (q.first + n++) * WORDS; for (let k = 0; k < 4; k++) { f[i + k] = a[o + k]!; f[i + 4 + k] = a[o + 8 + k]!; } f[i + 8] = a[o + 4]!; f[i + 9] = a[o + 12]!; f[i + 10] = a[o + 5]!; f[i + 11] = a[o + 6]!; f[i + 12] = a[o + 13]!; f[i + 13] = a[o + 14]!; } if (n) this.insts.write(q.first * 64, f, q.first * WORDS, n * WORDS); }
      if (q.mi.visible !== n > 0) q.mi.visible = n > 0; if (n) { (q.mi as any).instancingCount = n; pieces++; tris += n * q.tris; }
    }
    this.frame++; this.stats.pieces = pieces; this.stats.triangles = tris;
  }
}
