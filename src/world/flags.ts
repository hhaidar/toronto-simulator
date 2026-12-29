/**
 * Every flag in the city, drawn together: on the poles of the streets, on landmarks, on roofs. How the cloth hangs or flies is worked out in the shader
 * (flag.wgsl) from the wind of the moment; here is only decided which ones are in sight and how finely they are drawn.
 */
import * as pc from 'playcanvas';
import { FLAG_KINDS, LONG, type FlagAt } from '../shared/flags.ts';
import type { Packer } from '../render/bc.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import { storage, upload } from '../render/gpu.ts';
import type { Renderer } from '../render/renderer.ts';
import flagSrc from '../render/wgsl/flag.wgsl' with { type: 'text' };
import '../render/chunks.ts';

/** Knots of the net along and across for near, middle and far; up to where the first two are used; sight ends. */
const NETS = [[24, 9], [11, 4], [5, 1]] as const, UNTIL = [38, 150, Infinity], REACH = 1200;
/** One picture on the sheet and how many are in a row. */
const W = 512, H = 256, COLS = 4, WORDS = 12;

export class FlagList {
  readonly data: number[] = [];
  get count(): number { return this.data.length / WORDS; }
  add(list: readonly FlagAt[], x: number, y: number, z: number, yaw: number): void {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    for (const f of list) {
      const [a, b, d] = f.at, [i, j, k] = f.up ?? [0, 1, 0], px = x + c * a + s * d, pz = z - s * a + c * d, r = Math.sin(px * 12.9898 + pz * 78.233) * 43758.5453;
      this.data.push(px, y + b, pz, f.h, c * i + s * k, j, -s * i + c * k, FLAG_KINDS.indexOf(f.kind), r - Math.floor(r), LONG[f.kind] ?? 2, f.kind === 'windsock' ? 1 : 0, 0);
    }
  }
}

export class Flags {
  stats = { seen: 0 };
  private readonly data: Float32Array; private readonly vis: pc.StorageBuffer | null = null; private readonly ids: Uint32Array; private readonly draws: { mi: pc.MeshInstance; view: number; net: number }[] = [];

  constructor(device: pc.GraphicsDevice, r: Renderer, list: FlagList, pack: Packer, sheet: Promise<ImageBitmap | null>) {
    const n = list.count; this.data = new Float32Array(list.data); this.ids = new Uint32Array(n * 3); if (!n) return;
    const skip = pack.compressed ? 0 : 1, tex = pack.array('flags', W >> skip, H >> skip, FLAG_KINDS.length, 7, 'colour', { aniso: 8 });
    void pack.later(sheet.then((img) => { if (!img) { console.warn('flags are bare: no pictures'); return; } const src = pack.sheet(img); img.close(); for (let i = 0; i < FLAG_KINDS.length; i++) pack.colour(src, [(i % COLS) * W, Math.floor(i / COLS) * H, W, H], tex, i, undefined, skip); pack.flush(src); }));
    const mat = wgslMaterial('Flags', flagSrc, { attributes: { aPos: pc.SEMANTIC_POSITION }, cull: pc.CULLFACE_NONE }), bind: Record<string, unknown> = { frame: r.frame.buffer, flags: storage(device, this.data), flagVis: (this.vis = storage(device, this.ids.byteLength)), flagsTex: tex, reach: REACH }; for (const k in bind) mat.setParameter(k, bind[k] as any);
    const nets = NETS.map(([a, b]) => { const P: number[] = [], I: number[] = []; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { P.push(i / a, j / b); if (i < a && j < b) { const k = j * (a + 1) + i; I.push(k, k + 1, k + a + 2, k, k + a + 2, k + a + 1); } } return rawMesh(device, new Float32Array(P), [{ semantic: pc.SEMANTIC_POSITION, components: 2 }], P.length / 2, new Uint16Array(I), [-1, -1, -1], [1, 1, 1]); });
    const layers = [r.gLayer, ...r.shadowLayers]; for (const [view, net] of [[0, 0], [0, 1], [0, 2], [1, 1], [2, 1]] as const) { const mi = new pc.MeshInstance(nets[net]!, mat, new pc.GraphNode()); mi.cull = false; mi.setInstancing(true as any); (mi as any).instancingCount = 0; mi.visible = false; mi.setParameter('visBase', 0); this.draws.push({ mi, view, net }); layers[view]!.addMeshInstances([mi], true); }
  }

  /** `planes` and `casc` as for the objects: what the camera sees, and what the two maps of the sun's shadows cover. */
  update(cam: { x: number; y: number; z: number }, planes: Float32Array, lodScale: number, casc: { x: number; z: number; r: number }[]): void {
    if (!this.vis) return; const D = this.data, n = D.length / WORDS; let top = 0, seen = 0;
    for (const q of this.draws) {
      const from = top;
      for (let i = 0; i < n; i++) {
        const o = i * WORDS, x = D[o]!, y = D[o + 1]!, z = D[o + 2]!, long = D[o + 3]! * 2, d = Math.hypot(x - cam.x, y - cam.y, z - cam.z); if (d > REACH) continue;
        if (q.view) { const c = casc[q.view - 1]!, R = c.r + long + y * 1.5; if ((x - c.x) ** 2 + (z - c.z) ** 2 > R * R || d > (q.view === 1 ? 60 : 160)) continue; }
        else { const e = d * lodScale, net = e <= UNTIL[0] ? 0 : e <= UNTIL[1] || D[o + 10] ? 1 : 2; if (net !== q.net) continue; /* a sleeve needs more than one mesh around it */ let out = false; for (let p = 0; p < 20; p += 4) if (planes[p]! * x + planes[p + 1]! * y + planes[p + 2]! * z + planes[p + 3]! < -long * 1.3) { out = true; break; } if (out) continue; seen++; }
        this.ids[top++] = i;
      }
      const k = top - from; q.mi.visible = k > 0; if (k) { (q.mi as any).instancingCount = k; q.mi.setParameter('visBase', from); }
    }
    if (top) upload(this.vis, this.ids, 0, top); this.stats.seen = seen;
  }
}
