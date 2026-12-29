/**
 * Butterflies over the flowers near the walker, on warm dry days: monarchs, cabbage whites, swallowtails. Which plant has one is fixed, so they
 * are there again when somebody comes back. They fly in the vertex shader; here is only decided which ones are close.
 */
import * as pc from 'playcanvas';
import type { EnvState } from '../shared/env.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import { storage, upload } from '../render/gpu.ts';
import type { Renderer } from '../render/renderer.ts';
import type { PlantModel } from './flora.ts';
import type { Greens } from './greens.ts';
import { CELL, CELLS, COLS, CX, CZ, ROWS, WIDE } from './plant-squares.ts';
import flutterSrc from '../render/wgsl/flutter.wgsl' with { type: 'text' };
import '../render/chunks.ts';

const MOST = 14, REACH = 20, BLOOM = ['annual', 'daisy', 'spike', 'sedum', 'daylily', 'spirea', 'hydrangea'];
/** Half a butterfly as outlines around a middle: x outwards, y forwards. */
const FORE = [0.52, 0.42, 0, 0.1, 0.22, 0.42, 0.6, 0.76, 0.96, 0.86, 1, 0.66, 0.8, 0.24, 0.3, 0.02], HIND = [0.42, -0.18, 0, 0.06, 0.4, 0.08, 0.76, 0.06, 0.86, -0.18, 0.7, -0.48, 0.4, -0.62, 0.14, -0.46, 0, -0.16];

export class Flutter {
  stats = { flying: 0 };
  private readonly mi: pc.MeshInstance; private readonly buf: pc.StorageBuffer; private readonly T = new Float32Array(MOST * 8); private readonly near = new Float32Array(MOST); private readonly kinds: Uint8Array; private x = 1e9; private z = 0; private n = 0; private season = -1;

  constructor(device: pc.GraphicsDevice, r: Renderer, private readonly models: PlantModel[], private readonly greens: Greens) {
    this.kinds = Uint8Array.from(models, (m) => (BLOOM.includes(m.id) ? 1 : 0)); this.buf = storage(device, MOST * 32);
    const P: number[] = [], I: number[] = [], v = (x: number, y: number, part: number, rim: number): number => { P.push(x, y, part, rim); return P.length / 4 - 1; };
    for (const e of [-1, 1]) for (const [part, l] of [[1, FORE], [2, HIND]] as const) { const c = v(e * l[0]!, l[1]!, part, 0); let first = -1, was = -1; for (let i = 2; i < l.length; i += 2) { const q = v(e * l[i]!, l[i + 1]!, part, l[i]! < 0.05 ? 0.15 : 1); if (was >= 0) I.push(c, was, q); else first = q; was = q; } I.push(c, was, first); }
    for (const part of [3, 4]) { const a = v(0, 0.42, part, 0), b = v(-0.05, 0.2, part, 0), c = v(0.05, 0.2, part, 0), d = v(0, -0.42, part, 0); I.push(a, b, c, c, b, d); }
    const mat = wgslMaterial('Flutter', flutterSrc, { attributes: { aPos: pc.SEMANTIC_POSITION }, cull: pc.CULLFACE_NONE }); mat.setParameter('frame', r.frame.buffer as any); mat.setParameter('homes', this.buf as any);
    const mi = new pc.MeshInstance(rawMesh(device, new Float32Array(P), [{ semantic: pc.SEMANTIC_POSITION, components: 4 }], P.length / 4, new Uint16Array(I), [-1, -1, 0], [1, 1, 4]), mat, new pc.GraphNode()); mi.cull = false; mi.setInstancing(true as any); (mi as any).instancingCount = 0; mi.visible = false; this.mi = mi; r.gLayer.addMeshInstances([mi], true);
  }

  update(env: EnvState, cam: { x: number; y: number; z: number }): void {
    const good = env.season < 3 && env.rain < 0.05 && env.night < 0.15 && env.temperature > 13 && cam.y < 8; if (!good) { this.mi.visible = false; this.stats.flying = 0; return; }
    if (Math.abs(cam.x - this.x) + Math.abs(cam.z - this.z) > 1.5 || env.season !== this.season) { this.x = cam.x; this.z = cam.z; this.season = env.season; this.pick(cam); } this.mi.visible = this.n > 0; this.stats.flying = this.n;
  }
  /** The nearest plants that have one; the furthest gives way when there are too many. */
  private pick(cam: { x: number; z: number }): void {
    const T = this.T, d = this.near; let n = 0; const i0 = Math.max(0, Math.floor((cam.x - REACH - CX) / CELL)), i1 = Math.min(COLS - 1, Math.floor((cam.x + REACH - CX) / CELL)), j0 = Math.max(0, Math.floor((cam.z - REACH - CZ) / CELL)), j1 = Math.min(ROWS - 1, Math.floor((cam.z + REACH - CZ) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const own = Math.floor(j / CELLS) * WIDE + Math.floor(i / CELLS), s = this.greens.here.get(own); if (!s) continue; const { kinds, starts, plants: F } = s, c = (j % CELLS) * CELLS + (i % CELLS); for (let q = starts[c]!, to = starts[c + 1]!; q < to; q++) {
      const h = Math.imul(q + own * 7919 + 17, 2654435761) >>> 0; if (h % 23 || !this.kinds[kinds[q]!]) continue; const o = q * 8, y = F[o + 1]!, far = Math.hypot(F[o]! - cam.x, F[o + 2]! - cam.z); if (far > REACH || y > 1) continue; let k = n; if (n === MOST) { k = 0; for (let e = 1; e < n; e++) if (d[e]! > d[k]!) k = e; if (d[k]! <= far) continue; } else n++;
      const m = this.models[kinds[q]!]!; d[k] = far; const t = k * 8, sort = (h >>> 9) % 10; T[t] = F[o]!; T[t + 1] = y + m.high * F[o + 4]! * 0.97; T[t + 2] = F[o + 2]!; T[t + 3] = (h >>> 12) % 997; T[t + 4] = this.season === 2 ? 0 : sort < 3 ? 0 : sort < 8 ? 1 : 2; T[t + 5] = F[o + 3]!;
    } }
    this.n = n; if (n) { (this.mi as any).instancingCount = n; upload(this.buf, T, 0, n * 8); }
  }
}
