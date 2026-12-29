/**
 * Clear panes in front of the rooms landmarks have really built (`panes` in LandmarkBuild, kinds in models/landmarks/panes.ts), drawn over the finished picture by clearglass.wgsl.
 * What stands opposite is mirrored without rays: along each street a table says every two metres how far away the next house is, how high, and what it looks like.
 */
import * as pc from 'playcanvas';
import type { Geo } from '../core/geo.ts';
import type { Pane, Street } from '../models/landmarks/panes.ts';
import type { LandmarkDef } from '../models/landmarks/types.ts';
import { storage } from '../render/gpu.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import type { Renderer } from '../render/renderer.ts';
import src from '../render/wgsl/clearglass.wgsl' with { type: 'text' };
import type { BuildingRec } from '../shared/city-types.ts';
import { nearOnly } from './strands.ts';

/** The table starts so many metres before the street and ends as many after it; metres of one entry; how far it looks; metres from which the panes are drawn. All but the last also in clearglass.wgsl. */
const BEYOND = 150, CELL = 2, SIGHT = 70, REACH = 700, KIND = 20;
const packed = (c: readonly number[]): number => (c[0]! | (c[1]! << 8) | (c[2]! << 16) | (255 << 24)) >>> 0, tenths = (v: number): number => Math.max(1, Math.min(255, Math.round(v * 10)));

/** Middle and reach of every house, by which those far from a street are put aside. */
const rounds = (houses: readonly BuildingRec[]): Float64Array => { const r = new Float64Array(houses.length * 3); houses.forEach(({ outer: o }, i) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let k = 0; k < o.length; k += 2) { x0 = Math.min(x0, o[k]!); x1 = Math.max(x1, o[k]!); z0 = Math.min(z0, o[k + 1]!); z1 = Math.max(z1, o[k + 1]!); } r[i * 3] = (x0 + x1) / 2; r[i * 3 + 1] = (z0 + z1) / 2; r[i * 3 + 2] = Math.hypot(x1 - x0, z1 - z0) / 2; }); return r; };
/** Along the left side of a street, seen from there: what stands across from every two metres. */
export function opposite([x0, z0, x1, z1]: Street, houses: readonly BuildingRec[], round = rounds(houses)): Uint32Array {
  const L = Math.hypot(x1 - x0, z1 - z0), tx = (x1 - x0) / L, tz = (z1 - z0) / L, nx = -tz, nz = tx, n = Math.ceil((L + 2 * BEYOND) / CELL), dist = new Float32Array(n).fill(1e9), who = new Int32Array(n).fill(-1), hits: [number, number, number][][] = Array.from({ length: n }, () => []);
  houses.forEach((b, id) => {
    const cx = round[id * 3]! - x0, cz = round[id * 3 + 1]! - z0, r = round[id * 3 + 2]! + 0.01, q0 = cx * nx + cz * nz, s0 = cx * tx + cz * tz; if (q0 - r > SIGHT || q0 + r < 6 || s0 + r < -BEYOND || s0 - r > L + BEYOND) return;
    const o = b.outer, m = o.length / 2; let near = 1e9; for (let i = 0; i < m; i++) { const q = (o[i * 2]! - x0) * nx + (o[i * 2 + 1]! - z0) * nz; near = Math.min(near, q); } if (near > SIGHT) return;
    for (let i = 0, j = m - 1; i < m; j = i++) {
      const sa = (o[j * 2]! - x0) * tx + (o[j * 2 + 1]! - z0) * tz + BEYOND, sb = (o[i * 2]! - x0) * tx + (o[i * 2 + 1]! - z0) * tz + BEYOND, qa = (o[j * 2]! - x0) * nx + (o[j * 2 + 1]! - z0) * nz, qb = (o[i * 2]! - x0) * nx + (o[i * 2 + 1]! - z0) * nz; if (Math.abs(sa - sb) < 0.05) continue;
      for (let c = Math.max(0, Math.ceil(Math.min(sa, sb) / CELL - 0.5)), e = Math.min(n - 1, Math.floor(Math.max(sa, sb) / CELL - 0.5)); c <= e; c++) { const q = qa + ((qb - qa) * ((c + 0.5) * CELL - sa)) / (sb - sa); if (q < 6 || q > SIGHT) continue; hits[c]!.push([q, b.y1, id]); if (b.y0 < 3 && q < dist[c]!) { dist[c] = q; who[c] = id; } }
    }
  });
  const out = new Uint32Array(n * 4); hits.forEach((h, c) => { if (who[c]! < 0) return; const b = houses[who[c]!]!, top = h.reduce((y, [q, y1]) => (q < dist[c]! + 5 ? Math.max(y, y1) : y), 0); out.set([Math.round(dist[c]! * 100), Math.round(top * 100), packed(b.wall), (tenths(b.floorH) | (tenths(b.groundH) << 8) | (tenths(b.bayW) << 16) | ((who[c]! & 255) << 24)) >>> 0], c * 4); });
  return out;
}

/** Panes as they come from the worker: `mat` counts in the list of kinds that comes with them. */
export type PaneMesh = Pick<Geo, 'vertexCount' | 'pos' | 'nrm' | 'uv' | 'mat' | 'idx'>;

export class ClearGlass {
  private made: pc.MeshInstance[] = []; private mat: pc.ShaderMaterial | null = null; private eye: Renderer | null = null;
  /** For the effects layer. */ get air(): pc.MeshInstance[] { return this.made; }
  attach(device: pc.GraphicsDevice, r: Renderer, maps: { lampMap: pc.Texture; groundKinds: pc.Texture }, marks: readonly { d: Pick<LandmarkDef, 'x' | 'z' | 'yaw'>; b: { panes?: PaneMesh } }[], list: readonly Pane[], houses: readonly BuildingRec[]): void {
    const some = marks.filter((m) => m.b.panes?.vertexCount); if (!some.length) return; const data = new Float32Array(list.length * KIND), rows: Uint32Array[] = [], at = new Map<Street, [number, number]>(); let used = 0, round: Float64Array | undefined;
    list.forEach((k, i) => {
      let first = 0, count = k.dark ? -1 : 0, a = [0, 0], t = [1, 0]; if (k.street) { const s = k.street, L = Math.hypot(s[2] - s[0], s[3] - s[1]); let e = at.get(s); if (!e) { const row = opposite(s, houses, (round ??= rounds(houses))); at.set(s, (e = [used, row.length / 4])); rows.push(row); used += row.length / 4; } [first, count] = e; a = [s[0], s[1]]; t = [(s[2] - s[0]) / L, (s[3] - s[1]) / L]; }
      data.set([...k.size, ...k.joint, ...k.metal, k.mirror, ...k.tint, k.clear, k.tilt ?? 0, k.bulge ?? 0, first, count, ...a, ...t], i * KIND);
    });
    const table = new Uint32Array(Math.max(4, used * 4)); let o = 0; for (const row of rows) { table.set(row, o); o += row.length; }
    const m = (this.mat = wgslMaterial('ClearGlass', src, { attributes: { aPos: pc.SEMANTIC_POSITION, aNormal: pc.SEMANTIC_NORMAL, aUv: pc.SEMANTIC_TEXCOORD0 }, cull: pc.CULLFACE_NONE, blend: new pc.BlendState(true, pc.BLENDEQUATION_ADD, pc.BLENDMODE_ONE, pc.BLENDMODE_ONE_MINUS_SRC_ALPHA), depthWrite: false, depthTest: false }));
    for (const { d, b } of some) {
      const g = b.panes!, n = g.vertexCount, { pos, nrm, uv, mat } = g, v = new Float32Array(n * 9), c = Math.cos(d.yaw), s = Math.sin(d.yaw), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let i = 0; i < n; i++) { const x = pos[i * 3]!, z = pos[i * 3 + 2]!, a = nrm[i * 3]!, e = nrm[i * 3 + 2]!, w = [d.x + x * c + z * s, pos[i * 3 + 1]!, d.z - x * s + z * c]; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k]!, w[k]!); hi[k] = Math.max(hi[k]!, w[k]!); } v.set([w[0]!, w[1]!, w[2]!, a * c + e * s, nrm[i * 3 + 1]!, e * c - a * s, uv[i * 2]!, uv[i * 2 + 1]!, mat[i]!], i * 9); }
      const mesh = rawMesh(device, v, [{ semantic: pc.SEMANTIC_POSITION, components: 3 }, { semantic: pc.SEMANTIC_NORMAL, components: 3 }, { semantic: pc.SEMANTIC_TEXCOORD0, components: 3 }], n, n < 65536 ? Uint16Array.from(g.idx) : Uint32Array.from(g.idx), lo, hi), mi = new pc.MeshInstance(mesh, m, new pc.GraphNode()); nearOnly(mi, REACH); this.made.push(mi);
    }
    m.setParameter('frame', r.frame.buffer as any); m.setParameter('kinds', storage(device, data) as any); m.setParameter('houses', storage(device, table) as any); m.setParameter('lampMap', maps.lampMap); m.setParameter('groundKinds', maps.groundKinds); m.setParameter('skyMap', r.sky.map); this.eye = r;
  }
  /** The scene depth is a new texture after every change of size. */
  setDepth(t: pc.Texture): void { this.mat?.setParameter('sceneDepth', t); }
  update(): void { if (this.mat && this.eye) for (const [k, v] of Object.entries(this.eye.sunHeights)) this.mat.setParameter(k, v); }
}
