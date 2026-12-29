/**
 * Blades of grass that stand up around the walker, up to 13 m away. The lawn itself is drawn by ground.wgsl; this gives it a third dimension.
 * No lawn near, no work: a street costs nothing.
 */
import { edgesEverywhere } from '../render/part-wgsl.ts';
import * as pc from 'playcanvas';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import { storage, upload } from '../render/gpu.ts';
import type { Renderer } from '../render/renderer.ts';
import { Rand } from '../sim/util.ts';
import type { Lawns } from './planting.ts';
import roadSrc from '../render/wgsl/road.wgsl' with { type: 'text' };
import turfSrc from '../render/wgsl/turf.wgsl' with { type: 'text' };
import '../render/chunks.ts';
import { RELIEFS, landAt } from '../shared/land.ts';

/** One function out of a shader file, so that there is only one place that knows the colour of the lawn. */
const cut = (src: string, name: string): string => { const a = src.indexOf(`fn ${name}(`), line = src.indexOf('\n', a), one = src.slice(a, line); if (a < 0) throw new Error(`${name} is gone from road.wgsl`); return one.trimEnd().endsWith('}') ? one : src.slice(a, src.indexOf('\n}', a) + 2); };
export const TURF_WGSL = turfSrc.replace('//LAWN', `${edgesEverywhere()}\n${cut(roadSrc, 'lawnAt')}`);
const HILLS = RELIEFS.length > 0, BLOCK = 8, SIDE = 5, RES = 32, SPAN = BLOCK * SIDE, PIX = SIDE * RES, NEAR = 5.2, FAR = 13, ROOM = 700;

/** Blades of one tile: root x, z and corner number; four random numbers. `levels` 3: a blade that bends, 2: a triangle. */
function tile(device: pc.GraphicsDevice, blades: number, levels: number, seed: number): { mesh: pc.Mesh; tris: number } {
  const R = new Rand(seed), n = blades * (levels * 2 - 1), data = new ArrayBuffer(n * 16), f = new Float32Array(data), u = new Uint8Array(data), idx: number[] = [], side = Math.ceil(Math.sqrt(blades)); let k = 0;
  for (let b = 0; b < blades; b++) { const x = ((b % side) + R.next()) / side, z = (Math.floor(b / side) + R.next()) / (blades / side), own = [0, 1, 2, 3].map(() => Math.floor(R.next() * 256)), at = k, corners = levels === 3 ? [0, 1, 2, 3, 4] : [0, 1, 4]; for (const c of corners) { f[k * 4] = x; f[k * 4 + 1] = z; f[k * 4 + 2] = c; u.set(own, k * 16 + 12); k++; } if (levels === 3) idx.push(at, at + 1, at + 2, at + 2, at + 1, at + 3, at + 2, at + 3, at + 4); else idx.push(at, at + 1, at + 2); }
  return { mesh: rawMesh(device, data, [{ semantic: pc.SEMANTIC_POSITION, components: 3 }, { semantic: pc.SEMANTIC_COLOR, components: 4, type: pc.TYPE_UINT8, normalize: true }], n, new Uint16Array(idx), [0, 0, 0], [1, 1, 4]), tris: idx.length / 3 };
}

export class Turf {
  stats = { tiles: 0, triangles: 0 };
  private readonly tex: pc.Texture; private readonly map = new Uint8Array(PIX * PIX); private readonly has = new Int32Array(SIDE * SIDE).fill(-1); private readonly T = new Float32Array(ROOM * 4); private readonly buf: pc.StorageBuffer; private readonly near: pc.MeshInstance; private readonly wide: pc.MeshInstance; private readonly tris: [number, number]; private x = 1e9; private z = 0; private a = 0; private b = 0;

  constructor(device: pc.GraphicsDevice, r: Renderer, private readonly lawns: Lawns, /** of every part of the map */ edges: readonly pc.Texture[]) {
    this.tex = new pc.Texture(device, { name: 'lawnEdges', width: PIX, height: PIX, format: pc.PIXELFORMAT_R8, mipmaps: false, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, levels: [this.map] }); this.buf = storage(device, ROOM * 16);
    const src = TURF_WGSL, add: pc.MeshInstance[] = [], make = (name: string, t: { mesh: pc.Mesh }, reach: number[]): pc.MeshInstance => { const mat = wgslMaterial(name, src, { attributes: { aPos: pc.SEMANTIC_POSITION, aOwn: pc.SEMANTIC_COLOR }, cull: pc.CULLFACE_NONE }), bind: Record<string, any> = { frame: r.frame.buffer, turfTiles: this.buf, field: this.tex, edges: edges[0]!, ...(edges[1] ? { edges1: edges[1] } : {}), reach }; for (const k in bind) mat.setParameter(k, bind[k]); const mi = new pc.MeshInstance(t.mesh, mat, new pc.GraphNode()); mi.cull = false; mi.setInstancing(true as any); (mi as any).instancingCount = 0; mi.visible = false; mi.setParameter('first', 0); add.push(mi); return mi; };
    const a = tile(device, 676, 3, 71), b = tile(device, 256, 2, 72); this.near = make('Turf', a, [NEAR, NEAR + 1.4, -2, -1]); this.wide = make('Turf far', b, [FAR - 4.5, FAR, NEAR - 0.6, NEAR + 1.2]); this.tris = [a.tris, b.tris]; r.gLayer.addMeshInstances(add, true);
  }

  /** How far every quarter of a metre of a block is from the edge of the lawn: 0.5 on it, 1 = 0.8 m inside. */
  private measure(bi: number, bj: number): void {
    const L = this.lawns, x0 = bi * BLOCK, z0 = bj * BLOCK, ox = (((bi % SIDE) + SIDE) % SIDE) * RES, oz = (((bj % SIDE) + SIDE) % SIDE) * RES, c = Math.floor((x0 - L.x0) / BLOCK) + L.n * Math.floor((z0 - L.z0) / BLOCK), known = x0 >= L.x0 && z0 >= L.z0 && x0 < L.x0 + L.n * BLOCK && z0 < L.z0 + L.m * BLOCK, from = known ? L.starts[c]! : 0, to = known ? L.starts[c + 1]! : 0, E = L.edges, cell = BLOCK / RES, flat = this.rugs.filter((q) => Math.abs(q[0]! - x0 - BLOCK / 2) < BLOCK / 2 + 1.9 && Math.abs(q[1]! - z0 - BLOCK / 2) < BLOCK / 2 + 1.9).map((q) => [q[0]!, q[1]!, Math.cos(q[2]!), Math.sin(q[2]!), ...(q[4] === 2 ? [0.5, 1.02] : q[4] === 3 ? [1.1, 1.1] : [1.3, 1.3])]);
    for (let j = 0; j < RES; j++) for (let i = 0; i < RES; i++) {
      const x = x0 + (i + 0.5) * cell, z = z0 + (j + 0.5) * cell; let b = 0.64, s = 0; for (let k = from; k < to; k++) { const o = L.items[k]! * 4, ax = E[o]!, az = E[o + 1]!, dx = E[o + 2]! - ax, dz = E[o + 3]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), ex = x - ax - dx * t, ez = z - az - dz * t, d = ex * ex + ez * ez; if (d < b) { b = d; s = dx * ez - dz * ex; } }
      let under = false; for (const [a, b, c, n, w, l] of flat) { const dx = x - a!, dz = z - b!; if (Math.abs(dx * c! - dz * n!) < w! && Math.abs(dx * n! + dz * c!) < l!) { under = true; break; } } if (under) { this.map[(oz + j) * PIX + ox + i] = 0; continue; }
      const inside = s === 0 ? this.lawn(x, z) : s > 0; this.map[(oz + j) * PIX + ox + i] = Math.round((0.5 + ((inside ? 1 : -1) * Math.sqrt(b)) / 1.6) * 255);
    }
  }
  /** Blankets (RUG in sim/spare.ts): the grass under them lies flat. */ private rugs: Float32Array[] = []; press(list: Float32Array[]): void {
    const same = (q: Float32Array, l: Float32Array[]): boolean => l.some((p) => p[0] === q[0] && p[1] === q[1]), news = [...list.filter((q) => !same(q, this.rugs)), ...this.rugs.filter((q) => !same(q, list))]; this.rugs = list;
    for (const q of news) for (let j = Math.floor((q[1]! - 1.9) / BLOCK); j <= Math.floor((q[1]! + 1.9) / BLOCK); j++) for (let i = Math.floor((q[0]! - 1.9) / BLOCK); i <= Math.floor((q[0]! + 1.9) / BLOCK); i++) { const s = (((j % SIDE) + SIDE) % SIDE) * SIDE + (((i % SIDE) + SIDE) % SIDE); if (this.has[s] === (j + 4096) * 8192 + i + 4096) { this.has[s] = -1; this.x = 1e9; } }
  }
  private lawn(x: number, z: number): boolean { const L = this.lawns, i = Math.floor((x - L.mx) * 2), j = Math.floor((z - L.mz) * 2); return i >= 0 && j >= 0 && i < L.mn && j < L.mm && ((L.mask[(j * L.mn + i) >>> 5]! >>> (i & 31)) & 1) === 1; }

  update(cam: { x: number; y: number; z: number }, F: Float32Array): void {
    const low = cam.y - landAt(cam.x, cam.z) < 6; if (!low) { this.near.visible = this.wide.visible = false; this.x = 1e9; return; }
    if (Math.abs(cam.x - this.x) + Math.abs(cam.z - this.z) < 0.2 && Math.abs(F[0]! - this.a) + Math.abs(F[2]! - this.b) < 0.015) return; this.x = cam.x; this.z = cam.z; this.a = F[0]!; this.b = F[2]!;
    // which blocks of the map are new? At most two a frame, nearest first is not needed: they are asked for 7 m ahead
    const ci = Math.floor(cam.x / BLOCK), cj = Math.floor(cam.z / BLOCK); let fresh = false; for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) { const s = (((j % SIDE) + SIDE) % SIDE) * SIDE + (((i % SIDE) + SIDE) % SIDE), id = (j + 4096) * 8192 + i + 4096; if (this.has[s] === id) continue; this.has[s] = id; this.measure(i, j); fresh = true; } if (fresh) { const l = this.tex.lock(); (l as unknown as Uint8Array).set(this.map); this.tex.unlock(); }
    const T = this.T, R = FAR, x0 = Math.floor(cam.x - R), x1 = Math.floor(cam.x + R), z0 = Math.floor(cam.z - R), z1 = Math.floor(cam.z + R); let a = 0, b = 0; // near tiles from the front, far ones from the back
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const mx = x + 0.5, mz = z + 0.5, d = Math.hypot(mx - cam.x, mz - cam.z), up = HILLS ? landAt(mx, mz) : 0; if (d > R + 0.7) continue; if (!this.lawn(mx, mz) && !this.lawn(x + 0.05, z + 0.05) && !this.lawn(x + 0.95, z + 0.05) && !this.lawn(x + 0.05, z + 0.95) && !this.lawn(x + 0.95, z + 0.95)) continue;
      let out = false; for (let p = 0; p < 20; p += 4) if (F[p]! * mx + F[p + 1]! * (0.15 + up) + F[p + 2]! * mz + F[p + 3]! < -0.95) { out = true; break; } if (out || a + b >= ROOM - 2) continue; const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
      // the turn of the tile in two bits and the slope of the land under it in twice ten
      const y = up, slope = (v: number): number => Math.max(0, Math.min(1023, Math.round(v * 400) + 512)), turn = Math.floor(h * 4) + 4 * slope(HILLS ? landAt(mx + 0.5, mz) - landAt(mx - 0.5, mz) : 0) + 4096 * slope(HILLS ? landAt(mx, mz + 0.5) - landAt(mx, mz - 0.5) : 0);
      if (d < NEAR + 2.1) { const o = a++ * 4; T[o] = x; T[o + 1] = z; T[o + 2] = turn; T[o + 3] = y; } if (d > NEAR - 1.4) { const o = (ROOM - ++b) * 4; T[o] = x; T[o + 1] = z; T[o + 2] = turn; T[o + 3] = y; }
    }
    this.near.visible = a > 0; this.wide.visible = b > 0; if (a) { (this.near as any).instancingCount = a; upload(this.buf, T, 0, a * 4); } if (b) { (this.wide as any).instancingCount = b; this.wide.setParameter('first', ROOM - b); upload(this.buf, T.subarray((ROOM - b) * 4), (ROOM - b) * 16, b * 4); } this.stats.tiles = a + b; this.stats.triangles = a * this.tris[0] + b * this.tris[1];
  }
}
