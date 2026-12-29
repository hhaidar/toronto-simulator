/**
 * Fences: woven wire, railings, pipes and chains are drawn by one shader on one rectangle per straight run (fence.wgsl), board fences and walls are models.
 * Placed by tools/data/fences.ts. Optional: without public/data/fences.json the city looks as before.
 */
import { fetchLines } from '../shared/lines.ts';
import { ask } from '../shared/ask.ts';
import * as pc from 'playcanvas';
import { FENCE_HEIGHT, FENCE_SPECS, STAINS } from '../models/props/fences.ts';
import { toModel } from '../models/props/kit.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import { storage } from '../render/gpu.ts';
import type { Renderer } from '../render/renderer.ts';
import shadeSrc from '../render/wgsl/fenceshade.wgsl' with { type: 'text' };
import src from '../render/wgsl/fence.wgsl' with { type: 'text' };
import { at } from '../shared/at.ts';
import { landStops } from '../shared/rise.ts';
import { BAY, CLIMB, FENCES, grounded, SOLID_KINDS, WEAVE, type FencesFile } from './fences-types.ts';
import type { Objects } from './objects.ts';
import type { Relief } from './relief.ts';
import { nearOnly } from './strands.ts';
import { VALLEY } from '../shared/valley.ts';
import { veilRuns } from './veil.ts';

const TILE = 128, RUN = 16, STICK = 8;
interface Tile { runs: number[]; sticks: number[]; lo: number[]; hi: number[]; reach: number }
const packed = (c: readonly number[], a: number): number => ((Math.round(c[0]! * 255) | (Math.round(c[1]! * 255) << 8) | (Math.round(c[2]! * 255) << 16) | (Math.round(a * 255) << 24)) >>> 0);
const tone = (x: number, z: number): number => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
/** A thin outline around a line, closed on all sides. */
const thin = (x0: number, z0: number, x1: number, z1: number, w: number): number[] => { const L = Math.hypot(x1 - x0, z1 - z0) || 1, ex = ((x1 - x0) / L) * w, ez = ((z1 - z0) / L) * w; return [x0 - ex - ez, z0 - ez + ex, x1 + ex - ez, z1 + ez + ex, x1 + ex + ez, z1 + ez - ex, x0 - ex + ez, z0 - ez - ex]; };

type Run = [kind: number, h: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number];
/** A run is one straight rectangle between its ends, so it ends where the slope of the land changes, and the next one begins there. */
function bent(q: Run): Run[] {
  const [kind, h, x0, y0, z0, x1, y1, z1] = q, L = Math.hypot(x1 - x0, z1 - z0), cuts = [0]; for (const t of landStops(x0, z0, x1, z1)) if ((t - cuts[cuts.length - 1]!) * L > 0.8 && (1 - t) * L > 0.8) cuts.push(t); if (cuts.length < 2) return [q];
  cuts.push(1); return cuts.slice(1).map((t, i) => { const s = cuts[i]!; return [kind, h, x0 + (x1 - x0) * s, y0 + (y1 - y0) * s, z0 + (z1 - z0) * s, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t]; });
}

export class Fences {
  private mat: pc.ShaderMaterial | null = null; private made: pc.MeshInstance[] = []; private shades: pc.MeshInstance[] = []; private models: number[] = [];
  /** For the effects layer. */ get air(): pc.MeshInstance[] { return this.made; }
  private constructor(readonly file: FencesFile) {}
  static async load(): Promise<Fences | null> { try { return new Fences(await fetchLines<FencesFile>('/data/fences.json')); } catch (err) { console.warn('fences were left out:', err); return null; } }

  /** Lines on the ground with their height: [x0, z0, x1, z1, height]. */
  private *lines(): Generator<[number, number, number, number, number]> { for (const q of this.file.runs) if (grounded(q)) yield [q[2]!, q[4]!, q[5]!, q[7]!, q[1]!]; for (const [, h, x0, z0, x1, z1] of this.file.solids as [number, number, number, number, number, number][]) yield [x0, z0, x1, z1, h]; }
  /** Outlines for people who plan their ways. */
  outlines(): number[][] { return [...this.lines()].map(([x0, z0, x1, z1]) => thin(x0, z0, x1, z1, 0.16)); }

  /** High ones stop the visitor, low ones can be climbed. */
  collide(c: { ring(r: number[]): void; block(shape: Relief, x: number, y: number, z: number, yaw: number, size?: number): void }, feet: (x: number, z: number) => number): void {
    const shapes = new Map<string, Relief>();
    for (const [x0, z0, x1, z1, h] of this.lines()) {
      if (h > CLIMB) { c.ring(thin(x0, z0, x1, z1, 0.05)); continue; } const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 7)), nx = Math.max(1, Math.round(L / n / 0.1)), key = `${nx},${h}`, dx = (x1 - x0) / L, dz = (z1 - z0) / L;
      let s = shapes.get(key); if (!s) shapes.set(key, (s = { x: 0, z: -0.1, nx, nz: 2, h: new Float32Array(nx * 2).fill(h), reach: Math.hypot(nx * 0.1, 0.1) })); for (let i = 0; i < n; i++) { const u = (L * i) / n, x = x0 + dx * u, z = z0 + dz * u; c.block(s, x, feet(x, z), z, Math.atan2(-dz, dx)); }
    }
  }

  /** Board fences, gates and walls. Call before Objects.reserve(). */
  place(obj: Objects, feet: (x: number, z: number) => number): void {
    const ids = new Map<number, number>();
    for (const [kind, h, x0, z0, x1, z1, seed] of this.file.solids as [number, number, number, number, number, number, number][]) {
      const id = SOLID_KINDS[kind]!; let m = ids.get(kind); if (m === undefined) { const p = toModel(id, FENCE_SPECS[id]); ids.set(kind, (m = obj.addModel(`fence.${id}`, p.lods, { lodDist: p.lodDist, maxDist: p.maxDist, shadow: 120 }))); this.models.push(m); }
      const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L / BAY)), yaw = Math.atan2(dz, -dx); // (looks to the right of its direction)
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + dx * t, z = z0 + dz * t; obj.place(m, { x, y: feet(x, z), z, yaw, sx: L / n / BAY, sy: h / FENCE_HEIGHT[id], seed: tone(x, z), tint: STAINS[Math.floor(seed * STAINS.length) % STAINS.length]! }); }
    }
  }

  attach(device: pc.GraphicsDevice, r: Renderer, lampMap: pc.Texture): void {
    const tiles = new Map<string, Tile>(); // (whole words are kept as -1 - word in between)
    for (const [kind, h, x0, y0, z0, x1, y1, z1] of (this.file.runs as Run[]).concat(VALLEY ? veilRuns() : []).flatMap(bent)) {
      const k = FENCES[kind]; if (!k) continue; const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, key = `${Math.floor(mx / TILE)},${Math.floor(mz / TILE)}`, L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / k.post));
      let t = tiles.get(key); if (!t) tiles.set(key, (t = { runs: [], sticks: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], reach: 0 })); t.reach = Math.max(t.reach, k.reach);
      for (const [i, v] of [[0, x0], [0, x1], [1, Math.min(y0, y1) - 0.1], [1, Math.max(y0, y1) + h + 0.5], [2, z0], [2, z1]] as const) { t.lo[i] = Math.min(t.lo[i]!, v - 0.2); t.hi[i] = Math.max(t.hi[i]!, v + 0.2); }
      t.runs.push(x0, y0, z0, h, x1, y1, z1, -1 - (k.weave | ((k.trim ?? 0) << 4)), L / n, k.r, k.bar ?? 0, k.gap ?? 1, -1 - packed(k.paint, k.gloss), -1 - packed(k.cloth ?? [0, 0, 0], 0), k.reach, tone(mx, mz));
      for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n, y = y0 + ((y1 - y0) * i) / n; t.sticks.push(x, y - 0.05, z, k.r, x, y + h, z, 0); }
      if (k.weave !== WEAVE.Chain) for (let i = 0, m = k.weave === WEAVE.Rails ? Math.min(3, Math.floor((h - 0.12) / (k.gap ?? 1)) + 1) : 1; i < m; i++) { const y = h - 0.02 - i * (k.gap ?? 0); t.sticks.push(x0, y0 + y, z0, 0.021, x1, y1 + y, z1, 0); }
    }
    let nr = 0, ns = 0; for (const t of tiles.values()) { nr += t.runs.length / RUN; ns += t.sticks.length / STICK; } const runs = new Float32Array(nr * RUN), ru = new Uint32Array(runs.buffer), sticks = new Float32Array(ns * STICK);
    const attributes = { aPos: pc.SEMANTIC_POSITION }, m = (this.mat = wgslMaterial('Fences', src, { attributes, cull: pc.CULLFACE_NONE, blend: new pc.BlendState(true, pc.BLENDEQUATION_ADD, pc.BLENDMODE_ONE, pc.BLENDMODE_ONE_MINUS_SRC_ALPHA), depthWrite: false, depthTest: false })), sm = wgslMaterial('FenceShades', shadeSrc, { attributes, cull: pc.CULLFACE_NONE });
    const quad = (v: number[], lo: number[], hi: number[]): pc.Mesh => rawMesh(device, new Float32Array(v), [{ semantic: pc.SEMANTIC_POSITION, components: 2 }], 4, new Uint16Array([0, 1, 2, 0, 2, 3]), lo, hi); let a = 0, b = 0;
    for (const t of tiles.values()) {
      const n = t.runs.length / RUN, s = t.sticks.length / STICK; for (let i = 0; i < t.runs.length; i++) { const v = t.runs[i]!, o = i % RUN; if (o === 7 || o === 12 || o === 13) ru[a * RUN + i] = (-1 - v) >>> 0; else runs[a * RUN + i] = v; } sticks.set(t.sticks, b * STICK);
      const mi = new pc.MeshInstance(quad([0, 0, 1, 0, 1, 1, 0, 1], t.lo, t.hi), m, new pc.GraphNode()); mi.setInstancing(true as any); mi.instancingCount = n; nearOnly(mi, Math.max(400, t.reach)); mi.setParameter('first', a); this.made.push(mi);
      const si = new pc.MeshInstance(quad([0, -1, 1, -1, 1, 1, 0, 1], t.lo, t.hi), sm, new pc.GraphNode()); si.setInstancing(true as any); si.instancingCount = s; near(si, 70); si.setParameter('first', b); this.shades.push(si); a += n; b += s;
    }
    m.setParameter('frame', r.frame.buffer as any); m.setParameter('runs', storage(device, runs) as any); m.setParameter('lampMap', lampMap); m.setParameter('first', 0); sm.setParameter('frame', r.frame.buffer as any); sm.setParameter('sticks', storage(device, sticks) as any); sm.setParameter('first', 0);
    this.eye = r; for (const l of r.shadowLayers) l.addMeshInstances(this.shades, true);
  }
  private eye: Renderer | null = null;
  /** The scene depth is a new texture after every change of size. */
  setDepth(t: pc.Texture): void { this.mat?.setParameter('sceneDepth', t); }
  /** Once per frame: which of its maps tells how high the shadows of the houses reach, and where the eye is. */
  update(cam: { x: number; z: number }): void { if (this.mat && this.eye) { for (const [k, v] of Object.entries(this.eye.sunHeights)) this.mat.setParameter(k, v); eye.x = cam.x; eye.z = cam.z; } }
  /** For measuring what all of this costs. */
  show(on: boolean, obj?: Objects): void { for (const m of [...this.made, ...this.shades]) m.visible = on; if (obj) for (const m of this.models) obj.setHidden(m, !on); }
}
const eye = { x: 0, z: 0 };
/** The cameras of the shadow maps stand far off: near is what is near the visitor. */
function near(mi: pc.MeshInstance, reach: number): void { const b = mi.mesh!.aabb, lo = b.getMin().clone(), hi = b.getMax().clone(); mi.cull = true; mi.isVisibleFunc = (): boolean => eye.x > lo.x - reach && eye.x < hi.x + reach && eye.z > lo.z - reach && eye.z < hi.z + reach; }
