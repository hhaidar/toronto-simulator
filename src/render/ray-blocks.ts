/**
 * What light can hit, in blocks: the houses of a part of the map are one, every square of the ground near the visitor another. Each has a tree of its own, sorted by a worker, and a small tree over all of them says
 * which ones a ray has to look into. So squares can come and go while the city is running, and the shaders walk through one tree as ever (rt.wgsl). A list of rooms says what is free on the chip.
 */
import * as pc from 'playcanvas';
import { rest } from '../shared/breathe.ts';
import type { Bvh } from './bvh.ts';
import { storage } from './gpu.ts';

/** Bytes of a node and of a primitive. */ const NODE = 64, PRIM = 48;
/** So many blocks at most; the small tree has a node less, and lies at the front. */ const MOST = 160;
interface Block { nodes: number; nodeCount: number; prims: number; primCount: number; /** lowest and highest corner */ box: Float32Array }

interface Room { nodes: number; prims: number }

/** Free stretches of a row, in order. */
class Rooms {
  private free: [from: number, n: number][]; constructor(from: number, n: number) { this.free = [[from, n]]; }
  take(n: number): number { const k = this.free.findIndex((f) => f[1] >= n); if (k < 0) return -1; const f = this.free[k]!, at = f[0]; if (f[1] === n) this.free.splice(k, 1); else { f[0] += n; f[1] -= n; } return at; }
  give(from: number, n: number): void { let k = this.free.findIndex((f) => f[0] > from); if (k < 0) k = this.free.length; this.free.splice(k, 0, [from, n]); for (const i of [k, k - 1]) { const a = this.free[i], b = this.free[i + 1]; if (a && b && a[0] + a[1] === b[0]) { a[1] += b[1]; this.free.splice(i + 1, 1); } } }
}

export class RayBlocks {
  readonly nodes: pc.StorageBuffer; readonly prims: pc.StorageBuffer; private readonly nodeRooms: Rooms; private readonly primRooms: Rooms; private readonly blocks = new Set<Block>(); private readonly top = new ArrayBuffer(MOST * NODE);
  /** Where the large blocks go, whenever they come. */ private readonly kept: (Room & { [k in 'nodeCount' | 'primCount']: number })[];
  /** Room for `large` blocks, and for so many nodes and primitives of others, besides the small tree. */
  constructor(device: pc.GraphicsDevice, large: readonly { nodes: number; prims: number }[], more: { nodes: number; prims: number }) {
    const nodes = large.reduce((n, l) => n + l.nodes, more.nodes), prims = large.reduce((n, l) => n + l.prims, more.prims); if (prims >= 1 << 24) throw new Error('more than a leaf of the tree can count');
    this.nodes = storage(device, (nodes + MOST) * NODE); this.prims = storage(device, prims * PRIM); this.nodeRooms = new Rooms(MOST, nodes); this.primRooms = new Rooms(0, prims); this.kept = large.map((l) => ({ nodes: this.nodeRooms.take(l.nodes), prims: this.primRooms.take(l.prims), nodeCount: l.nodes, primCount: l.prims })); this.sort();
  }

  /** Null when there is no room for it. Its numbers are changed on the way, and it may go afterwards. `calm`: a large one goes to the chip in pieces, and is not seen before all of it is there. */
  private put(b: Bvh, room = this.room(b)): { block: Block; pieces: [pc.StorageBuffer, number, Uint8Array<ArrayBuffer>][] } | null {
    if (!room) return null; const { nodes, prims } = room;
    const u = new Uint32Array(b.nodes), f = new Float32Array(b.nodes), later = (r: number): number => (r & 0x80000000 ? (r + prims) >>> 0 : r + nodes), box = new Float32Array(6); for (let c = 0; c < 3; c++) { box[c] = Math.min(f[c]!, f[8 + c]!); box[3 + c] = Math.max(f[4 + c]!, f[12 + c]!); } for (let i = 0; i < u.length; i += 16) { u[i + 3] = later(u[i + 3]!); u[i + 7] = later(u[i + 7]!); }
    return { block: { nodes, nodeCount: b.nodeCount, prims, primCount: Math.max(1, b.primCount), box }, pieces: [[this.nodes, nodes * NODE, new Uint8Array(b.nodes)], [this.prims, prims * PRIM, new Uint8Array(b.prims)]] };
  }
  private room(b: Bvh): Room | null { const nodes = this.nodeRooms.take(b.nodeCount), prims = nodes < 0 ? -1 : this.primRooms.take(Math.max(1, b.primCount)); if (prims >= 0) return { nodes, prims }; if (nodes >= 0) this.nodeRooms.give(nodes, b.nodeCount); return null; }
  add(b: Bvh): Block | null { const q = this.put(b); if (!q) return null; for (const [to, at, p] of q.pieces) to.write(at, p as never, 0, p.length); this.blocks.add(q.block); this.sort(); return q.block; }
  /** The large block that room `k` was kept for. */
  async addLarge(b: Bvh, k: number): Promise<Block> { const l = this.kept[k]!, q = this.put(b, b.nodeCount > l.nodeCount || b.primCount > l.primCount ? null! : l), PIECE = 2 ** 22; if (!q) throw new Error(`no room for the rays of the houses: ${b.nodeCount} nodes of ${l.nodeCount}, ${b.primCount} primitives of ${l.primCount}`); for (const [to, at, p] of q.pieces) for (let o = 0; o < p.length; o += PIECE) { await rest(); const s = p.subarray(o, o + PIECE); to.write(at + o, s as never, 0, s.length); } this.blocks.add(q.block); this.sort(); return q.block; }
  drop(b: Block): void { if (!this.blocks.delete(b)) return; this.nodeRooms.give(b.nodes, b.nodeCount); this.primRooms.give(b.prims, b.primCount); this.sort(); }

  /** The small tree anew: halves of what is left, across the longer side. */
  private sort(): void {
    const all = [...this.blocks], f = new Float32Array(this.top), u = new Uint32Array(this.top); if (all.length > MOST) throw new Error('too many blocks'); let n = 0;
    const side = (at: number, l: Block[]): void => { f.fill(1e9, at, at + 3); f.fill(-1e9, at + 4, at + 7); for (const { box } of l) for (let c = 0; c < 3; c++) { f[at + c] = Math.min(f[at + c]!, box[c]!); f[at + 4 + c] = Math.max(f[at + 4 + c]!, box[3 + c]!); } };
    const build = (l: Block[]): number => {
      if (!l.length) return 0x80000000; if (l.length === 1) return l[0]!.nodes; const id = n++, at = id * 16, wide = [0, 2].map((c) => Math.max(...l.map(({ box: b }) => b[c]! + b[3 + c]!)) - Math.min(...l.map(({ box: b }) => b[c]! + b[3 + c]!))), c = wide[0]! >= wide[1]! ? 0 : 2;
      const s = [...l].sort((a, b) => a.box[c]! + a.box[3 + c]! - b.box[c]! - b.box[3 + c]!), half = s.length >> 1, [a, b] = [s.slice(0, half), s.slice(half)]; side(at, a); side(at + 8, b); u[at + 3] = build(a); u[at + 7] = build(b); return id;
    };
    if (all.length < 2) { n = 1; side(0, all); side(8, []); u[3] = all[0]?.nodes ?? 0x80000000; u[7] = 0x80000000; } else build(all); const b = new Uint8Array(this.top, 0, n * NODE); this.nodes.write(0, b as never, 0, b.length);
  }
}
export type { Block };
