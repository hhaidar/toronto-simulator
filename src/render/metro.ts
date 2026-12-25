/**
 * Light and rays below ground (metrolight.wgsl, metrohit.wgsl): rows of lamps, the cars of trains, the stairs to the street, and a tree
 * of its own for the rays. The passes of the renderer have twins for it, compiled with METRO; in the street none of this costs anything.
 */
import type * as pc from 'playcanvas';
import type { V3 } from '../core/geo.ts';
import type { Bvh } from './bvh.ts';
import { registerChunk, storage, upload } from './gpu.ts';
import rt from './wgsl/rt.wgsl' with { type: 'text' };
import light from './wgsl/metrolight.wgsl' with { type: 'text' };
import hit from './wgsl/metrohit.wgsl' with { type: 'text' };

registerChunk('metro_light', light); registerChunk('metro_hit', hit);
// the same search as in the city, on other buffers. Coarse walls may lie a finger's breadth in front of the fine ones, no more
registerChunk('metro_rt', `var<storage, read> mNodes: array<BvhNode>;\nvar<storage, read> mPrims: array<Prim>;\n${rt.slice(rt.indexOf('fn blocks('))}`.replace(/\bbvhNodes\b/g, 'mNodes').replace(/\bbvhPrims\b/g, 'mPrims').replace(/\bblocks\b/g, 'mBlocks').replace(/\btraceClosest\b/g, 'mClosest').replace(/\btraceAny\b/g, 'mAny').replace(/return det > 0\.0 \|\|[^;]*;/, 'return det > 0.0 || t > 0.3;'));

/** A straight row of lamps. */
export interface LampRow {
  a: V3; b: V3; /** metres across */ width: number; /** linear, as bright as the lamp itself looks; about 6 for a bright one over a platform */ color: V3;
  /** 1: a flat lamp that shines downwards, 0: a bare tube. Usually about 0.8. */ down: number;
  /** What it lights: from this height to that one, and so far to the left (negative) and right of its direction. Keep to the walls of the room, floor and ceiling included. */ room: [number, number, number, number];
  /** How far its light goes past both ends; nothing if walls stand there. */ ends?: [number, number];
  /** Length of one lamp with the gap behind it, and that gap, where they do not touch. */ beat?: [number, number];
}
/** A car of a train: closed below the windows and above them. Heights from the floor of the car. */
export interface CarBox { x: number; y: number; z: number; yaw: number; pitch: number; /** half */ w: number; /** half */ l: number; under: number; sill: number; head: number; top: number }
/** Stairs between the street and the first room below. */
export interface Well { x: number; z: number; yaw: number; /** half */ w: number; /** half */ l: number; /** lowest spot */ y0: number }

const ROWS = 64, CARS = 24, WELLS = 8, TOP = 64, FAR = 170;
interface Tree { nodes: Uint32Array; prims: Uint32Array; n0: number; p0: number; box: number[]; sent: boolean }

export class MetroLight {
  /** 0 up in the street, 1 on the stairs or close to them, 2 below: the city is not drawn. */ state: 0 | 1 | 2 = 0;
  /** What shines in from the street, seen from so far below that the city is not drawn. */ sky: V3 = [0, 0, 0];
  readonly light: pc.StorageBuffer; nodes: pc.StorageBuffer; prims: pc.StorageBuffer;
  private readonly f = new Float32Array((2 + ROWS * 5 + CARS * 3 + WELLS * 2) * 4); private all = new Map<string, LampRow[]>(); private moving: LampRow[] = []; private boxes: CarBox[] = []; private stairs: Well[] = [];
  private trees = new Map<string, Tree>(); private room = [0, 0];

  constructor(private readonly device: pc.GraphicsDevice) { this.light = storage(device, this.f); this.nodes = storage(device, TOP * 64); this.prims = storage(device, 48); this.arrange(); }

  /** Lamps of a station or a tunnel; null takes them away. */
  rows(id: string, rows: LampRow[] | null): void { if (rows) this.all.set(id, rows); else this.all.delete(id); }
  /** Trains near the camera, and the lamps in them. Every frame. */
  cars(boxes: CarBox[], rows: LampRow[]): void { this.boxes = boxes; this.moving = rows; }
  wells(list: Well[]): void { this.stairs = list; }
  /** What rays can hit, sorted (raysOf, buildBvh); null takes it away. */
  tree(id: string, t: Bvh | null): void {
    if (t) { const f = new Float32Array(t.nodes), box = [0, 1, 2].map((k) => Math.min(f[k]!, f[8 + k]!)).concat([4, 5, 6].map((k) => Math.max(f[k]!, f[8 + k]!))); if (t.nodeCount === 1 && f[8]! > 1e8) for (let k = 0; k < 3; k++) { box[k] = f[k]!; box[3 + k] = f[4 + k]!; } this.trees.set(id, { nodes: new Uint32Array(t.nodes), prims: new Uint32Array(t.prims), n0: -1, p0: -1, box, sent: false }); }
    else if (!this.trees.delete(id)) return; this.arrange();
  }

  /** Puts the trees behind one another and a small one over them. */
  private arrange(): void {
    let n = TOP, p = 0; const l = [...this.trees.values()].slice(0, TOP - 1); for (const t of l) { if (t.n0 !== n || t.p0 !== p) { t.n0 = n; t.p0 = p; t.sent = false; } n += t.nodes.length / 16; p += t.prims.length / 12; }
    if (n > this.room[0]! || p > this.room[1]!) { this.nodes.destroy(); this.prims.destroy(); this.room = [Math.ceil(n * 1.4), Math.ceil(p * 1.4) + 4]; this.nodes = storage(this.device, this.room[0]! * 64); this.prims = storage(this.device, this.room[1]! * 48); for (const t of l) t.sent = false; }
    for (const t of l) if (!t.sent) { const q = t.nodes.slice(); for (let i = 3; i < q.length; i += 4) if (i % 16 === 3 || i % 16 === 7) q[i] = q[i]! & 0x80000000 ? q[i]! + t.p0 : q[i]! + t.n0; upload(this.nodes, q, t.n0 * 64); upload(this.prims, t.prims, t.p0 * 48); t.sent = true; }
    const f = new Float32Array(TOP * 16), u = new Uint32Array(f.buffer); let used = 0;
    const over = (a: Tree[]) => a.reduce((b, t) => b.map((v, k) => (k < 3 ? Math.min(v, t.box[k]!) : Math.max(v, t.box[k]!))), [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
    const node = (a: Tree[]): number => {
      if (a.length === 1) return a[0]!.n0; const id = used++, b = over(a), k = [0, 1, 2].sort((i, j) => b[3 + j]! - b[j]! - (b[3 + i]! - b[i]!))[0]!; a = [...a].sort((s, t) => s.box[k]! + s.box[3 + k]! - t.box[k]! - t.box[3 + k]!); const h = a.length >> 1, L = a.slice(0, h), R = a.slice(h);
      const bl = over(L), br = over(R), l_ = node(L), r_ = node(R), o = id * 16; f.set(bl.slice(0, 3), o); u[o + 3] = l_; f.set(bl.slice(3), o + 4); u[o + 7] = r_; f.set(br.slice(0, 3), o + 8); f.set(br.slice(3), o + 12); return id;
    };
    if (l.length > 1) node(l); else { const far = [1e9, 1e9, 1e9]; f.set(l[0]?.box.slice(0, 3) ?? far, 0); f.set(l[0]?.box.slice(3) ?? far, 4); u[3] = l[0]?.n0 ?? 0x80000000; f.set(far, 8); f.set(far, 12); u[7] = 0x80000000; }
    upload(this.nodes, u);
  }

  /** Numbers for this frame. Only the rows next to the camera count. */
  commit(cam: { x: number; y: number; z: number }): void {
    if (!this.state) return; const f = this.f, near: { r: LampRow; d: number }[] = [];
    const take = (r: LampRow) => { const ux = r.b[0] - r.a[0], uy = r.b[1] - r.a[1], uz = r.b[2] - r.a[2], L = ux * ux + uy * uy + uz * uz, t = Math.max(0, Math.min(1, ((cam.x - r.a[0]) * ux + (cam.y - r.a[1]) * uy + (cam.z - r.a[2]) * uz) / L)), d = Math.hypot(r.a[0] + ux * t - cam.x, r.a[1] + uy * t - cam.y, r.a[2] + uz * t - cam.z); if (d < FAR) near.push({ r, d }); };
    for (const l of this.all.values()) l.forEach(take); this.moving.forEach(take); if (near.length > ROWS) { near.sort((a, b) => a.d - b.d); near.length = ROWS; }
    const cars = this.boxes.slice(0, CARS), wells = this.stairs.slice(0, WELLS); f.set([this.state, near.length, cars.length, wells.length, ...this.sky, 0]); let o = 8;
    for (const { r } of near) { const L = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1], r.b[2] - r.a[2]); f.set([...r.a, r.width, (r.b[0] - r.a[0]) / L, (r.b[1] - r.a[1]) / L, (r.b[2] - r.a[2]) / L, L, ...r.color, r.down, ...r.room, ...(r.ends ?? [0, 0]), ...(r.beat ?? [1, 0])], o); o += 20; }
    for (const c of cars) { f.set([c.x, c.y, c.z, c.w, Math.cos(c.yaw), Math.sin(c.yaw), c.l, Math.sin(c.pitch), c.under, c.sill, c.head, c.top], o); o += 12; }
    for (const w of wells) { f.set([w.x, w.z, Math.cos(w.yaw), Math.sin(w.yaw), w.w, w.l, w.y0, 0.12], o); o += 8; }
    upload(this.light, f, 0, o);
  }
}
