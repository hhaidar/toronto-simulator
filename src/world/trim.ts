/** Draws the relief of the facades that trim-boxes.ts works out. */
import * as pc from 'playcanvas';
import type { Renderer, WorldBuffers } from '../render/renderer.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import type { TrimData, TrimSet } from './trim-boxes.ts';
import trimSrc from '../render/wgsl/trim.wgsl' with { type: 'text' };
export * from './trim-boxes.ts';

/** Three quads for a box (the faces towards the camera), six for a balcony (slab and railing). */
function quads(device: pc.GraphicsDevice, n: number): pc.Mesh {
  const v = new Float32Array(n * 4 * 3), i = new Uint16Array(n * 6);
  for (let q = 0; q < n; q++) { [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([a, b], k) => v.set([a!, b!, q], (q * 4 + k) * 3)); i.set([0, 1, 2, 0, 2, 3].map((k) => q * 4 + k), q * 6); }
  return rawMesh(device, v, [{ semantic: pc.SEMANTIC_POSITION, components: 3 }], n * 4, i, [-1e5, -1e5, -1e5], [1e5, 1e5, 1e5]);
}

export class Trim {
  private readonly items: { mi: pc.MeshInstance; c: TrimSet['chunks'][number]; range: number }[] = [];
  triangles = 0;
  constructor(device: pc.GraphicsDevice, private readonly r: Renderer, w: WorldBuffers, d: TrimData, /** the data of both, on the chip */ [boxes, balconies]: readonly pc.StorageBuffer[]) {
    for (const [set, name, n, range, buf] of [[d.boxes, 'Relief', 3, 0.22, boxes!], [d.balconies, 'Balconies', 6, 0.46, balconies!]] as const) {
      if (!set.count) continue;
      const m = wgslMaterial(`Trim${name}`, trimSrc, { attributes: { aPos: pc.SEMANTIC_POSITION }, cull: pc.CULLFACE_NONE }), mesh = quads(device, n);
      const bind: Record<string, any> = { frame: r.frame.buffer, bldgs: w.bldgs, walls: w.walls, shops: w.shops, pbrA: w.pbrA, pbrB: w.pbrB, interiors: w.interiors, trims: buf }; for (const k in bind) m.setParameter(k, bind[k]); m.setParameter('reliefRange', range);
      for (const c of set.chunks) {
        const mi = new pc.MeshInstance(mesh, m, new pc.GraphNode()); mi.setInstancing(true); mi.instancingCount = c.count; mi.cull = false; mi.setParameter('firstTrim', c.first); mi.visible = false;
        this.items.push({ mi, c, range });
      }
    }
    r.gLayer.addMeshInstances(this.items.map((q) => q.mi), true);
  }
  /** Show the chunks in view that are close enough for their relief to cover more than about a pixel. */
  update(cam: { x: number; y: number; z: number }): void {
    const P = this.r.planes, [, h] = this.r.renderSize, perM = (2 * Math.tan((this.r.camera.camera!.fov * Math.PI) / 360)) / Math.max(h, 1); this.triangles = 0;
    for (const q of this.items) {
      const c = q.c, cy = c.top / 2, R = Math.hypot(c.r, cy), dy = Math.max(0, cam.y - c.top); let on = Math.hypot(Math.max(0, Math.hypot(c.x - cam.x, c.z - cam.z) - c.r), dy) * perM < q.range * 1.4;
      for (let k = 0; on && k < 5; k++) if (P[k * 4]! * c.x + P[k * 4 + 1]! * cy + P[k * 4 + 2]! * c.z + P[k * 4 + 3]! < -R) on = false;
      q.mi.visible = on; if (on) this.triangles += c.count * (q.range > 0.4 ? 12 : 6);
    }
  }
}
