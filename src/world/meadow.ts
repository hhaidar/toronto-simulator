/**
 * Standing grass on the Don Valley's own ground: high and in tussocks where nobody mows, short beside roads and trails, a tuft here and there below the trees. How it stands comes with the squares of plants (greens.ts); this
 * keeps a map of the nearest 256 m of it, with the height of the ground, and says which tiles of blades are to be drawn. Blades get fewer and wider with the distance, so that the slopes stay covered as far as one sees grass.
 * Where there is none nearby, there is nothing to do.
 */
import * as pc from 'playcanvas';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import { storage, upload } from '../render/gpu.ts';
import type { Renderer } from '../render/renderer.ts';
import { CURB_H } from '../shared/geo-ref.ts';
import { SWARD } from '../shared/meadow.ts';
import { valleyAt } from '../shared/valley.ts';
import { Rand } from '../sim/util.ts';
import type { Greens } from './greens.ts';
import { SIZE, swardMap } from './sward-map.ts';
import { fnOf } from './turf.ts';
import roadSrc from '../render/wgsl/road.wgsl' with { type: 'text' };
import meadowSrc from '../render/wgsl/meadow.wgsl' with { type: 'text' };
import '../render/chunks.ts';

export const MEADOW_WGSL = meadowSrc.replace('//LAWN', `${fnOf(roadSrc, 'lawnAt').replace('DOWNTOWN && p.y > -1460.0 && !valleyHere(p)', 'false')}\n${fnOf(roadSrc, 'wildAt')}`);
/** Metres along one block of the map, and blocks in a row. */ const BLOCK = 16, ROW = SIZE / BLOCK;
/** Metres along a tile, blades on a square metre, levels of a blade (turf.ts), and where the ring comes in and goes out. */
const RINGS = [
  { side: 2, thick: 420, levels: 3, reach: [-2, -1, 8, 11.5] }, { side: 4, thick: 135, levels: 2, reach: [8, 11.5, 20, 27] }, { side: 8, thick: 44, levels: 2, reach: [20, 27, 42, 53] }, { side: 16, thick: 14, levels: 2, reach: [42, 53, 74, 94] },
] as const;
const ROOM = 256;
/** Height of the grass by the way it stands, in steps of 4 mm; how it stands, as the shader wants it. */
const HIGH = [0, 14, 150, 52] as const, WILD = [0, 0, 127, 255] as const;

export class Meadow {
  readonly stats = { tiles: 0, triangles: 0 };
  private readonly map = new Uint8Array(SIZE * SIZE * 4); private readonly tex: pc.Texture; private readonly buf: pc.StorageBuffer; private readonly T = new Float32Array(ROOM * RINGS.length * 4);
  /** Which block lies in every place of the map, and the highest grass in it. */ private readonly has = new Int32Array(ROW * ROW).fill(-1); private readonly most = new Uint8Array(ROW * ROW);
  private readonly rings: { mi: pc.MeshInstance; tris: number }[]; private x = 1e9; private z = 1e9; private a = 0; private b = 0; private c = 0;

  constructor(device: pc.GraphicsDevice, r: Renderer, private readonly greens: Greens) {
    this.tex = swardMap(device); this.buf = storage(device, ROOM * RINGS.length * 16);
    this.rings = RINGS.map(({ side, thick, levels, reach }, k) => {
      const { mesh, tris } = bladesOf(device, thick * side * side, levels, 171 + k), mat = wgslMaterial(k ? 'Meadow far' : 'Meadow', MEADOW_WGSL, { attributes: { aPos: pc.SEMANTIC_POSITION, aOwn: pc.SEMANTIC_COLOR }, cull: pc.CULLFACE_NONE }), bind: Record<string, any> = { frame: r.frame.buffer, meadowTiles: this.buf, meadow: this.tex, reach: [...reach], side, first: k * ROOM }; for (const n in bind) mat.setParameter(n, bind[n]);
      const mi = new pc.MeshInstance(mesh, mat, new pc.GraphNode()); mi.cull = false; mi.setInstancing(true as any); (mi as any).instancingCount = 0; mi.visible = false; return { mi, tris };
    }); r.gLayer.addMeshInstances(this.rings.map((q) => q.mi), true);
  }

  /** Writes a block of the map: how the grass stands on every metre, softened a little, and how high the ground lies. */
  private write(bi: number, bj: number, s: number): void {
    const g = this.greens, x0 = bi * BLOCK, z0 = bj * BLOCK, ox = (bi & (ROW - 1)) * BLOCK, oz = (bj & (ROW - 1)) * BLOCK, W = BLOCK + 2, kinds = KINDS; for (let j = 0, o = 0; j < W; j++) for (let i = 0; i < W; i++, o++) kinds[o] = g.sward(x0 + i - 0.5, z0 + j - 0.5); let most = 0;
    for (let j = 0; j < BLOCK; j++) for (let i = 0; i < BLOCK; i++) {
      const o = (j + 1) * W + i + 1, k = kinds[o]!, y = Math.round((CURB_H + valleyAt(x0 + i + 0.5, z0 + j + 0.5) + 100) * 100), at = ((oz + j) * SIZE + ox + i) * 4; let high = 0;
      if (k !== SWARD.none) { let sum = 0, n = 0; for (const [d, w] of ROUND) { const v = kinds[o + d]!; if (v) { sum += HIGH[v]! * w; n += w; } } high = Math.max(1, Math.round(sum / n)); if (high > most) most = high; } this.map[at] = high; this.map[at + 1] = WILD[k]!; this.map[at + 2] = y >> 8; this.map[at + 3] = y & 255;
    }
    this.has[s] = (bj + 4096) * 8192 + bi + 4096; this.most[s] = most;
  }

  update(cam: { x: number; y: number; z: number }, F: Float32Array): void {
    const R = RINGS.at(-1)!.reach[3], over = cam.y - valleyAt(cam.x, cam.z); if (over > R) { if (this.stats.tiles) for (const { mi } of this.rings) mi.visible = false; this.stats.tiles = 0; this.x = 1e9; return; }
    // the map first, a few blocks a frame, the nearest first
    const bx = Math.floor(cam.x / BLOCK), bz = Math.floor(cam.z / BLOCK); let fresh = 0; for (const [i, j] of NEAREST) { const a = bx + i, b = bz + j, s = (b & (ROW - 1)) * ROW + (a & (ROW - 1)); if (this.has[s] === (b + 4096) * 8192 + a + 4096 || !this.greens.knows((a + 0.5) * BLOCK, (b + 0.5) * BLOCK)) continue; this.write(a, b, s); if (++fresh >= (this.stats.tiles ? 6 : 60)) break; }
    if (fresh) { (this.tex.lock() as unknown as Uint8Array).set(this.map); this.tex.unlock(); }
    if (!fresh && Math.abs(cam.x - this.x) + Math.abs(cam.z - this.z) < 0.2 && Math.abs(F[0]! - this.a) + Math.abs(F[1]! - this.b) + Math.abs(F[2]! - this.c) < 0.015) return; this.x = cam.x; this.z = cam.z; this.a = F[0]!; this.b = F[1]!; this.c = F[2]!;
    this.stats.tiles = this.stats.triangles = 0; RINGS.forEach(({ side, reach }, k) => {
      const T = this.T, from = k * ROOM; let n = 0; if (over < reach[3]) {
        const r = side * 0.71 + 0.6, x0 = Math.floor((cam.x - reach[3]) / side), x1 = Math.floor((cam.x + reach[3]) / side), z0 = Math.floor((cam.z - reach[3]) / side), z1 = Math.floor((cam.z + reach[3]) / side);
        for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
          const x = i * side, z = j * side, mx = x + side / 2, mz = z + side / 2, d = Math.hypot(mx - cam.x, mz - cam.z); if (d > reach[3] + r || (d < reach[0] - r && over < 2.5)) continue; const s = this.blockAt(x, z); if (s < 0 || !this.most[s] || (k > 1 && this.most[s]! < 24)) continue;
          if (this.blockAt(x - 1, z - 1) < 0 || this.blockAt(x + side, z - 1) < 0 || this.blockAt(x - 1, z + side) < 0 || this.blockAt(x + side, z + side) < 0) continue; // (its neighbours are asked as well: heights are drawn from four spots)
          const y = CURB_H + valleyAt(mx, mz); let out = false; for (let p = 0; p < 20; p += 4) if (F[p]! * mx + F[p + 1]! * y + F[p + 2]! * mz + F[p + 3]! < -r - side * 0.25) { out = true; break; } if (out || n >= ROOM) continue; const o = (from + n++) * 4; T[o] = x; T[o + 1] = z; T[o + 2] = (i * 7 + j * 13) & 3;
        }
      }
      const { mi, tris } = this.rings[k]!; mi.visible = n > 0; if (n) { (mi as any).instancingCount = n; upload(this.buf, T.subarray(from * 4, (from + n) * 4), from * 16, n * 4); } this.stats.tiles += n; this.stats.triangles += n * tris;
    });
  }
  /** Place of the block that a spot lies in, or -1 while it is not known. */
  private blockAt(x: number, z: number): number { const a = Math.floor(x / BLOCK), b = Math.floor(z / BLOCK), s = (b & (ROW - 1)) * ROW + (a & (ROW - 1)); return this.has[s] === (b + 4096) * 8192 + a + 4096 ? s : -1; }
}
const KINDS = new Uint8Array((BLOCK + 2) ** 2), ROUND = [-1, 0, 1].flatMap((j) => [-1, 0, 1].map((i) => [j * (BLOCK + 2) + i, i && j ? 1 : i || j ? 2 : 4] as const));
/** All blocks that can be seen from the middle one, the nearest first. */
const NEAREST = Array.from({ length: (ROW - 1) ** 2 }, (_, k) => [(k % (ROW - 1)) - 7, Math.floor(k / (ROW - 1)) - 7] as const).sort((p, q) => Math.hypot(...p) - Math.hypot(...q));

/** Blades of a tile: root and corner number, four random numbers. As in turf.ts, but as large as the ring wants them. */
function bladesOf(device: pc.GraphicsDevice, blades: number, levels: number, seed: number): { mesh: pc.Mesh; tris: number } {
  const R = new Rand(seed), corners = levels === 3 ? [0, 1, 2, 3, 4] : [0, 1, 4], n = blades * corners.length, data = new ArrayBuffer(n * 16), f = new Float32Array(data), u = new Uint8Array(data), idx: number[] = [], side = Math.ceil(Math.sqrt(blades)); let k = 0; if (n > 65535) throw new Error('too many blades for one tile');
  for (let b = 0; b < blades; b++) { const x = ((b % side) + R.next()) / side, z = (Math.floor(b / side) + R.next()) / (blades / side), own = [0, 1, 2, 3].map(() => Math.floor(R.next() * 256)), at = k; for (const c of corners) { f[k * 4] = x; f[k * 4 + 1] = z; f[k * 4 + 2] = c; u.set(own, k * 16 + 12); k++; } if (levels === 3) idx.push(at, at + 1, at + 2, at + 2, at + 1, at + 3, at + 2, at + 3, at + 4); else idx.push(at, at + 1, at + 2); }
  return { mesh: rawMesh(device, data, [{ semantic: pc.SEMANTIC_POSITION, components: 3 }, { semantic: pc.SEMANTIC_COLOR, components: 4, type: pc.TYPE_UINT8, normalize: true }], n, new Uint16Array(idx), [0, 0, 0], [1, 1, 4]), tris: idx.length / 3 };
}
