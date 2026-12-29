/** Draw calls for the ground mesh and the painted markings. */
import * as pc from 'playcanvas';
import type { GroundMesh, Tile } from './ground-mesh.ts';
import type { Renderer, WorldBuffers } from '../render/renderer.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import { filled, spent, storage } from '../render/gpu.ts';
import { type Half, HALVES } from '../shared/halves.ts';
import { ofPart } from '../render/part-wgsl.ts';
import groundSrc from '../render/wgsl/ground.wgsl' with { type: 'text' };
import { swarded, swardMap } from './sward-map.ts';
import marksSrc from '../render/wgsl/marks.wgsl' with { type: 'text' };

/** A piece of a mesh, on the same buffers. */
function partOf(device: pc.GraphicsDevice, whole: pc.Mesh, t: Tile): pc.Mesh {
  const m = new pc.Mesh(device), [a, b] = [t.min, t.max]; m.vertexBuffer = whole.vertexBuffer; m.indexBuffer[0] = whole.indexBuffer[0]!; m.primitive[0] = { ...whole.primitive[0], base: t.base, count: t.count } as any;
  m.aabb = new pc.BoundingBox(new pc.Vec3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new pc.Vec3((b[0] - a[0]) / 2, (b[1] - a[1]) / 2, (b[2] - a[2]) / 2)); return m;
}

/** `g`: the ground of part `h` of the map, whose programs look things up in lists and maps of its own. */
export function addGround(device: pc.GraphicsDevice, r: Renderer, g: Omit<GroundMesh, 'kindAt'>, w: WorldBuffers, edgeData: Uint16Array, h: Half): pc.MeshInstance[] {
  const k = HALVES.indexOf(h), edges = filled(device, 'edges', h.w, h.h, pc.PIXELFORMAT_RG16F, edgeData); spent(edgeData);
  const buffers = { segs: storage(device, new Uint8Array(g.segs)), segCells: storage(device, g.segCells), segIdx: storage(device, g.segIdx) };
  const bind: Record<string, any> = { frame: r.frame.buffer, bldgs: w.bldgs, walls: w.walls, shops: w.shops, pbrA: w.pbrA, pbrB: w.pbrB, interiors: w.interiors, edges, ...buffers };
  const big = 9000, ground = wgslMaterial('Ground', ofPart(groundSrc, k), { attributes: { aPos: pc.SEMANTIC_POSITION, aDat: pc.SEMANTIC_TEXCOORD0 }, defines: swarded(k) });
  for (const n in bind) ground.setParameter(n, bind[n]); if (swarded(k)['SWARD']) { ground.setParameter('meadow', swardMap(device)); ground.setParameter('groundKinds', w.groundKinds); }
  const mesh = rawMesh(device, g.vertices, [{ semantic: pc.SEMANTIC_POSITION, components: 3 }, { semantic: pc.SEMANTIC_TEXCOORD0, components: 3 }], g.vertices.length / 6, g.indices, [-big, -5, -big], [big, 60, big]);
  const tiles = g.tiles.map((t) => new pc.MeshInstance(partOf(device, mesh, t), ground, new pc.GraphNode()));

  const paint = wgslMaterial('Marks', ofPart(marksSrc, k), { attributes: { aPos: pc.SEMANTIC_POSITION }, cull: pc.CULLFACE_NONE });
  for (const n in bind) paint.setParameter(n, bind[n]);
  paint.setParameter('marks', storage(device, new Uint8Array(g.marks)));
  const quad = rawMesh(device, new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), [{ semantic: pc.SEMANTIC_POSITION, components: 2 }], 4, new Uint16Array([0, 1, 2, 0, 2, 3]), [-big, -1, -big], [big, 1, big]);
  const b = new pc.MeshInstance(quad, paint, new pc.GraphNode()); b.cull = false;
  b.setInstancing(true as any); (b as any).instancingCount = g.markCount;
  const list = g.markCount ? [...tiles, b] : tiles;
  r.gLayer.addMeshInstances(list, true); (r.edges ??= { maps: [] }).maps.push(edges);
  return list;
}
