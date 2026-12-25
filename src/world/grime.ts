/**
 * What the years leave on a city: names and throw-ups, rust below iron, grease below vents, stains and gum on the pavement, droppings, litter.
 * All of it lies as flat pictures on finished walls and ground, blended over their colour in one draw call: bricks, joints, wetness and light stay
 * those of the wall, and no shader of the city grows for it. Pictures: tools/art/grime.ts; places: grime-places.ts, grime-rail.ts and the small
 * paint of extras.json (prints.ts). Nothing appears at once, everything fades in over the last third of the way.
 */
import * as pc from 'playcanvas';
import { storage, upload } from '../render/gpu.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import type { Renderer } from '../render/renderer.ts';
import { FURTHEST, Marks, PICTURES } from './grime-marks.ts';
import { GRIME, GRIME_PAGE } from './grime-page.ts';
import grimeSrc from '../render/wgsl/grime.wgsl' with { type: 'text' };

/** Metres per cell of the map, how many can be shown at a time, how far one walks between two looks at the map. */
const CELL = 32, MOST = 4096, STEP = 3;
const still = new pc.BlendState(false, pc.BLENDEQUATION_ADD, pc.BLENDMODE_ONE, pc.BLENDMODE_ZERO, pc.BLENDEQUATION_ADD, pc.BLENDMODE_ONE, pc.BLENDMODE_ZERO, false, false, false, false);
/** Only the colour of what lies there changes: not what it is, where it faces, how it moves or what it gives off. */
const over = new pc.BlendState(true, pc.BLENDEQUATION_ADD, pc.BLENDMODE_SRC_ALPHA, pc.BLENDMODE_ONE_MINUS_SRC_ALPHA, pc.BLENDEQUATION_ADD, pc.BLENDMODE_ZERO, pc.BLENDMODE_ONE, true, true, true, false); for (const i of [1, 2, 3]) over.setAttachment(i, still);
/** For src/app/cast.ts, which asks for the program early. */
export const GRIME_DRAW = { src: grimeSrc, cull: pc.CULLFACE_NONE, blend: over, depthWrite: false } as const;

/** Pictures of one level in one cell: their numbers, those that are seen from furthest away first, and how far that is. */
interface Heap { list: Uint32Array; far: Float32Array }
export class Grime {
  /** How many are on the way to the graphics chip. */ shown = 0;
  private readonly cells: { x: number; z: number; heaps: Heap[] }[] = []; private readonly vis = new Uint32Array(MOST); private readonly buffer: pc.StorageBuffer; private readonly mesh: pc.MeshInstance; private lx = Infinity; private lz = Infinity; private off = false;

  constructor(device: pc.GraphicsDevice, r: Renderer, page: pc.Texture, marks: Marks) {
    const by = new Map<number, number[]>(); for (let i = 0; i < marks.n; i++) { const k = (Math.floor(marks.x(i) / CELL) + 1024) * 2048 + Math.floor(marks.z(i) / CELL) + 1024, l = by.get(k); if (l) l.push(i); else by.set(k, [i]); }
    for (const [k, all] of by) this.cells.push({ x: (Math.floor(k / 2048) - 1024 + 0.5) * CELL, z: ((k % 2048) - 1024 + 0.5) * CELL, heaps: [0, 1, 2].map((v) => { const l = all.filter((i) => marks.level(i) === v).sort((a, b) => marks.reach(b) - marks.reach(a) || a - b); return { list: Uint32Array.from(l), far: Float32Array.from(l, (i) => marks.reach(i)) }; }) });
    const rects = new Float32Array(PICTURES.length * 4); PICTURES.forEach((id, i) => rects.set(GRIME[id]!.map((q) => q / GRIME_PAGE), i * 4));
    const { src, ...how } = GRIME_DRAW, mat = wgslMaterial('Grime', src, { attributes: { aPos: pc.SEMANTIC_POSITION }, ...how }); this.buffer = storage(device, MOST * 4);
    const bind: Record<string, unknown> = { frame: r.frame.buffer, marks: storage(device, marks.pack()), markVis: this.buffer, markRects: storage(device, rects), grimeTex: page }; for (const k in bind) mat.setParameter(k, bind[k] as any);
    this.mesh = new pc.MeshInstance(rawMesh(device, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), [{ semantic: pc.SEMANTIC_POSITION, components: 2 }], 4, new Uint16Array([0, 1, 3, 0, 3, 2]), [-1e5, -1e5, -1e5], [1e5, 1e5, 1e5]), mat, new pc.GraphNode());
    this.mesh.setInstancing(true as any); this.mesh.instancingCount = 0; this.mesh.cull = false; this.mesh.visible = false; r.gLayer.addMeshInstances([this.mesh], true);
  }

  /** Picks what is near. Only after a few steps: whatever comes in is still invisible there. */
  update(cam: { x: number; z: number }): void {
    if (this.off || Math.abs(cam.x - this.lx) + Math.abs(cam.z - this.lz) < STEP) return; this.lx = cam.x; this.lz = cam.z; const rim = CELL * Math.SQRT1_2 + STEP, near: { d: number; heaps: Heap[] }[] = []; let n = 0;
    for (const c of this.cells) { const d = Math.hypot(c.x - cam.x, c.z - cam.z) - rim; if (d < FURTHEST) near.push({ d, heaps: c.heaps }); }
    for (let level = 0; level < 3; level++) for (const { d, heaps } of near) { const { list, far } = heaps[level]!; for (let i = 0; i < list.length && far[i]! > d && n < MOST; i++) this.vis[n++] = list[i]!; }
    if (n) upload(this.buffer, this.vis, 0, n); this.shown = n; this.mesh.instancingCount = n; this.mesh.visible = n > 0;
  }
  /** Shows or hides all of it, to compare. */
  set on(v: boolean) { this.off = !v; if (v) this.lx = Infinity; else this.mesh.visible = false; }
}
