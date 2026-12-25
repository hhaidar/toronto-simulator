/**
 * What only those pay for who go there: the fine sculptures of a landmark lie in a file of their own. It is fetched when somebody comes near, put on the GPU piece by
 * piece, and takes the place of the coarse forms that are part of the program. Far away again, the coarse ones are back and the fine ones cost nothing in a frame.
 */
import type * as pc from 'playcanvas';
import type { Renderer, WorldBuffers } from '../render/renderer.ts';
import { packNet, readNet, roughStatues, type StatueAt, type StatueSet } from '../models/landmarks/statues.ts';
import { fetchFile } from '../shared/at.ts';
import { Objects } from './objects.ts';

/** Metres: from here on the file is fetched; from here on the coarse forms do. */
const FETCH = 340, COARSE = 800;
export type ObjectTextures = ConstructorParameters<typeof Objects>[3];
interface Visit { x: number; z: number; yaw: number; set: StatueSet; rough: number; state: 0 | 1 | 2; fine: Objects | null }

export class Visits {
  private list: Visit[] = [];
  constructor(private device: pc.GraphicsDevice, private r: Renderer, private w: WorldBuffers, private tex: ObjectTextures, private main: Objects) {}
  /** Before the big list of things is closed: the coarse forms belong to it. */
  add(x: number, z: number, yaw: number, set: StatueSet): void { const rough = this.main.addModel(`statues ${set.file}`, [roughStatues(set.list)], { shadow: 150 }); this.main.place(rough, { x, y: 0, z, yaw }); this.list.push({ x, z, yaw, set, rough, state: 0, fine: null }); }

  update(cam: { x: number; y: number; z: number }, planes: Float32Array, lodScale: number, cascades: { x: number; z: number; r: number }[]): void {
    for (const v of this.list) { const d = Math.hypot(cam.x - v.x, cam.z - v.z); if (!v.state && d < FETCH) { v.state = 1; void this.fetch(v); } const near = !!v.fine && d < COARSE; this.main.setHidden(v.rough, near); v.fine?.update(near ? cam : AWAY, planes, lodScale, cascades); }
  }

  private async fetch(v: Visit): Promise<void> {
    try {
      const r = await fetchFile(v.set.file); if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`); const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), n = new DataView(b.buffer).getUint32(0, true), table = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))) as [string, number[]][], o = new Objects(this.device, this.r, this.w, this.tex); let at = 4 + n;
      for (const [item, sizes] of table) {
        const nets = sizes.map((size) => { const q = readNet(b, at).net; at += size; return q; }), kinds = new Map<string, StatueAt[]>(); for (const q of v.set.list) if (q.item === item) { const k = `${q.mat} ${!!q.mirror}`, l = kinds.get(k); if (l) l.push(q); else kinds.set(k, [q]); }
        for (const l of kinds.values()) { const small = l.length > 20, id = o.addModel(item, nets.map((q) => packNet(q, l[0]!.mat, !!l[0]!.mirror)), { lodDist: [small ? 14 : 45], maxDist: small ? 120 : 1e9, shadow: small ? 0 : 150 }), c = Math.cos(v.yaw), s = Math.sin(v.yaw); for (const q of l) o.place(id, { x: v.x + q.x * c + q.z * s, y: q.y, z: v.z - q.x * s + q.z * c, yaw: v.yaw + q.yaw, sx: q.s, sy: q.h ?? q.s, pitch: q.pitch ?? 0 }); }
        await new Promise<void>((ok) => requestAnimationFrame(() => ok()));
      }
      o.finish(); v.fine = o; v.state = 2;
    } catch (err) { console.warn(`${v.set.file}: the coarse statues stay:`, err); v.state = 2; }
  }
}
const AWAY = { x: 1e7, y: 0, z: 1e7 };
