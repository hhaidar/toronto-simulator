/**
 * What stands entirely behind other things is not drawn. From a street the next row of houses hides most of the city, but its towers, its trees and its squares of ground all went through the graphics chip in every
 * frame, a tenth of the time it has. So whoever draws something fixed hands in a box around it. Once the picture has its depths, a small program compares every box with them, and its answers arrive two or three
 * frames later. For that they are careful: a box counts as larger than it is, the more so the faster the picture moves, it has to be hidden for a while before it is left out, and what is near, new, or not in the
 * picture always counts as seen. No answers, no hiding: below ground and after a jump everything is drawn as it was.
 */
import * as pc from 'playcanvas';
import { liftAt } from '../shared/rise.ts';
import { type Kernel, KernelPass, storage } from './gpu.ts';

/** Boxes there is room for, a multiple of 32, and blocks of a picture: `BLOCK` pixels wide, as in unseen.wgsl. */
const MOST = 2 ** 15, BLOCK = 16, BLOCKS = 40000;
/** How long something has to be hidden before it is left out, seconds: a bus that drives by hides a lot, but not for long. */
const HOLD = 1.5;
/** The answers come so much later, seconds, and what hides others is hardly ever closer, metres. That is how far its edge may have moved in the picture meanwhile. */
const LATE = 0.06, NEAREST = 7;
/** Whoever goes farther than this from one frame to the next, metres, or turns by more, radians, has jumped and sees something else altogether. */
const JUMP = 5, SPIN = 0.7;
/** Boxes that go to the chip in one frame, how much room is left around each, metres, and how close together the land below it is looked at. */
const AT_ONCE = 2000, ROOM = 0.6, STEP = 24;
/** Bits that are set. */ const many = (v: number): number => { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; };
type Chip = { impl: { buffer: GPUBuffer } };
type Flat = readonly [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number];
interface Eye { frustum: pc.Frustum }

export class Unseen {
  /** Off: everything is drawn, to compare. */ on = true;
  readonly pass: pc.FramePass | null = null; readonly stats = { boxes: 0, hidden: 0, asked: 0 };
  private readonly f = new Float32Array(MOST * 8); private readonly bits = new Uint32Array(MOST / 32); private readonly since = new Float32Array(MOST); private readonly free: number[] = []; private readonly own = new Map<pc.MeshInstance, number>();
  private n = 0; private sent = 0; private readonly late: number[] = []; private now = 0; private frame = 0; private deaf = 0; private answered = -9; private live = false;
  private at = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 1 }; private pace = 0; private spin = 0; private readonly what = [0, 0, 0, 0];
  private readonly idle: GPUBuffer[] = []; private made = 0; private readonly boxes!: pc.StorageBuffer; private readonly behind!: pc.StorageBuffer;

  /** `kernels`: the two halves of unseen.wgsl, or nothing where everything is to be drawn. `look` gives them the picture. */
  constructor(private readonly device: pc.GraphicsDevice, kernels: { farthest: Kernel; unseen: Kernel } | null, look: () => { depth: pc.Texture; w: number; h: number; asleep: boolean }) {
    if (!kernels) return; const { farthest: a, unseen: b } = kernels, farthest = storage(device, BLOCKS * 4); this.boxes = storage(device, this.f.byteLength); this.behind = storage(device, this.bits.byteLength, pc.BUFFERUSAGE_COPY_SRC);
    a.set({ farthest }); b.set({ farthest, boxes: this.boxes, behind: this.behind, what: this.what }); let runs = false; const ask = (): void => { if (runs) this.ask(); };
    const before = (): boolean => {
      const p = look(), wide = Math.ceil(p.w / BLOCK), high = Math.ceil(p.h / BLOCK); runs = this.on && this.n > 0 && !p.asleep && wide * high <= BLOCKS; if (!runs) return false; this.send();
      a.set({ gbDepth: p.depth }).threads(wide, high); this.what[0] = this.sent; b.set({ what: this.what }).threads(this.sent); return true;
    };
    this.pass = new (class extends KernelPass { override execute(): void { super.execute(); ask(); } })(device, 'Unseen', [a, b], before);
  }

  /** A box around something fixed, on the flat world as everything is laid out. The number to ask with; -1 if there is no room for it. */
  add(b: Flat): number { if (!this.pass) return -1; const i = this.free.pop() ?? (this.n < MOST ? this.n++ : -1); if (i >= 0) this.put(i, b); return i; }
  /** Another size for a box. */
  put(i: number, [x0, y0, z0, x1, y1, z1]: Flat): void {
    if (i < 0) return; const n = Math.min(20, Math.ceil((x1 - x0) / STEP) + 1), m = Math.min(20, Math.ceil((z1 - z0) / STEP) + 1); let lo = Infinity, hi = -Infinity;
    for (let a = 0; a <= n; a++) for (let b = 0; b <= m; b++) { const x = x0 + ((x1 - x0) * a) / n, z = z0 + ((z1 - z0) * b) / m; lo = Math.min(lo, y0 + liftAt(x, y0, z)); hi = Math.max(hi, y1 + liftAt(x, y1, z)); }
    this.f.set([x0 - ROOM, lo - ROOM, z0 - ROOM, 0, x1 + ROOM, hi + ROOM, z1 + ROOM, 0], i * 8); this.bits[i >> 5]! &= ~(1 << (i & 31)); if (i < this.sent) this.late.push(i);
  }
  /** It is gone, its number is free. */
  drop(i: number): void { if (i < 0) return; this.f.fill(0, i * 8, i * 8 + 8); this.bits[i >> 5]! &= ~(1 << (i & 31)); if (i < this.sent) this.late.push(i); this.free.push(i); }
  /** Something fixed that the engine draws by itself, with its box; without one, that of its shape. */
  watch(mi: pc.MeshInstance, box?: Flat): pc.MeshInstance {
    if (!this.pass) return mi; const a = mi.mesh!.aabb, lo = a.getMin(), i = this.add(box ?? [lo.x, lo.y, lo.z, a.getMax().x, a.getMax().y, a.getMax().z]), seen = mi.isVisibleFunc as ((c: Eye) => boolean) | null; this.own.set(mi, i);
    mi.cull = true; mi.isVisibleFunc = (c: Eye): boolean => !this.hides(i) && (seen ? seen(c) : c.frustum.containsAabb(mi.aabb)); return mi;
  }
  /** No longer: it is taken away. */
  leave(mi: pc.MeshInstance): void { const i = this.own.get(mi); if (i !== undefined) { this.own.delete(mi); this.drop(i); } }

  /** Has it been behind other things for a while? */
  hides(i: number): boolean { return this.live && i >= 0 && (this.bits[i >> 5]! & (1 << (i & 31))) !== 0 && this.now - this.since[i]! > HOLD; }
  /** Everything may be seen again, and answers to what was asked before count for nothing. */
  forget(): void { this.bits.fill(0); this.deaf = this.frame + 1; }

  /** Where the visitor looks from in this frame, before anybody asks. `per` = pixels of the picture for a radian. */
  step(x: number, y: number, z: number, fx: number, fy: number, fz: number, dt: number, per: number): void {
    if (!this.pass) return; const a = this.at, way = Math.hypot(x - a.x, y - a.y, z - a.z), turn = Math.acos(Math.max(-1, Math.min(1, fx * a.fx + fy * a.fy + fz * a.fz))), t = Math.max(dt, 1 / 240), calm = Math.exp(-dt * 5); Object.assign(a, { x, y, z, fx, fy, fz }); this.now += dt; this.frame++;
    if (way > JUMP || turn > SPIN) { this.forget(); this.pace = this.spin = 0; } else { this.pace = Math.max(way / t, this.pace * calm); this.spin = Math.max(turn / t, this.spin * calm); }
    this.what[1] = Math.min(24, 2 + Math.ceil((((this.pace * LATE) / NEAREST + this.spin * LATE) * per) / BLOCK)); this.what[2] = this.spin > 0.03 ? 1 : 0; this.live = this.on && this.now - this.answered < 0.5;
  }

  /** New and changed boxes go to the chip, not all at once. */
  private send(): void {
    if (this.late.length) { for (const i of this.late) this.boxes.write(i * 32, this.f as never, i * 8, 8); this.late.length = 0; }
    if (this.sent < this.n) { const k = Math.min(AT_ONCE, this.n - this.sent); this.boxes.write(this.sent * 32, this.f as never, this.sent * 8, k * 8); this.sent += k; } this.stats.boxes = this.n - this.free.length;
  }
  private ask(): void {
    const dev = this.device as unknown as { wgpu: GPUDevice; getCommandEncoder(): GPUCommandEncoder }, bytes = Math.ceil(this.sent / 32) * 4, asked = this.frame; let q = this.idle.pop(); if (!q) { if (this.made > 3) return; this.made++; q = dev.wgpu.createBuffer({ label: 'Unseen', size: this.bits.byteLength, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }); }
    dev.getCommandEncoder().copyBufferToBuffer((this.behind as unknown as Chip).impl.buffer, 0, q, 0, bytes); this.stats.asked++; const b = q;
    setTimeout(() => void b.mapAsync(GPUMapMode.READ, 0, bytes).then(() => { this.hear(new Uint32Array(b.getMappedRange(0, bytes)), asked); b.unmap(); this.idle.push(b); }, () => { this.made--; })); // (the frame has to be on its way first)
  }
  private hear(words: Uint32Array, asked: number): void {
    if (asked < this.deaf) return; if (this.now - this.answered > 0.5) this.bits.fill(0); this.answered = this.now; let n = 0;
    for (let k = 0; k < words.length; k++) { const now = words[k]!, was = this.bits[k]!; if (now) n += many(now); if (now === was) continue; this.bits[k] = now; for (let fresh = now & ~was; fresh; fresh &= fresh - 1) this.since[k * 32 + 31 - Math.clz32(fresh & -fresh)] = this.now; }
    this.stats.hidden = n;
  }
}
