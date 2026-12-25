/** Draws the wires over the streets: every piece is one strip that faces the eye, see wire.wgsl. Belongs into the effects layer, which is drawn after everything solid. */
import * as pc from 'playcanvas';
import { storage } from '../render/gpu.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import src from '../render/wgsl/wire.wgsl' with { type: 'text' };
import type { Strands } from './wires.ts';

/** Lets the engine skip a fixed mesh that is out of view or farther away than `reach` metres: one short test per frame. */
export function nearOnly(mi: pc.MeshInstance, reach: number): void {
  const b = mi.mesh!.aabb, box = new pc.BoundingBox(b.center.clone(), b.halfExtents.clone()), x0 = box.getMin().x - reach, x1 = box.getMax().x + reach, z0 = box.getMin().z - reach, z1 = box.getMax().z + reach;
  mi.cull = true; mi.isVisibleFunc = (camera: { node: pc.GraphNode; frustum: pc.Frustum }): boolean => { const p = camera.node.getPosition(); return p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1 && camera.frustum.containsAabb(box); };
}

export class Lines {
  readonly meshInstances: pc.MeshInstance[];
  private readonly mat: pc.ShaderMaterial;
  constructor(device: pc.GraphicsDevice, frame: pc.StorageBuffer, lampMap: pc.Texture, s: Strands) {
    const m = (this.mat = wgslMaterial('Wires', src, { attributes: { aPos: pc.SEMANTIC_POSITION }, cull: pc.CULLFACE_NONE, blend: new pc.BlendState(true, pc.BLENDEQUATION_ADD, pc.BLENDMODE_ONE, pc.BLENDMODE_ONE_MINUS_SRC_ALPHA), depthWrite: false, depthTest: false }));
    m.setParameter('frame', frame as any); m.setParameter('wires', storage(device, new Uint8Array(s.data)) as any); m.setParameter('lampMap', lampMap); m.setParameter('first', 0);
    this.meshInstances = s.tiles.map(([first, n, x0, y0, z0, x1, y1, z1]) => {
      const mi = new pc.MeshInstance(rawMesh(device, new Float32Array([0, -1, 1, -1, 1, 1, 0, 1]), [{ semantic: pc.SEMANTIC_POSITION, components: 2 }], 4, new Uint16Array([0, 1, 2, 0, 2, 3]), [x0!, y0!, z0!], [x1!, y1!, z1!]), m, new pc.GraphNode());
      mi.setInstancing(true as any); mi.instancingCount = n!; nearOnly(mi, 440); mi.setParameter('first', first!); return mi;
    });
  }
  /** The scene depth is a new texture after every change of size. */
  setDepth(t: pc.Texture): void { this.mat.setParameter('sceneDepth', t); }
}
