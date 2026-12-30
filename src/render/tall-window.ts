/**
 * The heights around the visitor on a joined map: a window of four by four squares (world/tall.ts), a number every 1.25 m. It moves by whole squares, and what comes in on one side takes the place of what went out on
 * the other: a spot always lies in the same place of the picture, wherever the window is. What lies outside is known every five metres.
 */
import * as pc from 'playcanvas';
import { rest } from '../shared/breathe.ts';
import { WORLD } from '../shared/geo-ref.ts';
import { HALVES } from '../shared/halves.ts';
import { ACROSS, openTall, SQUARE, type Tall } from '../world/tall.ts';
import { heightFormat } from './floatmap.ts';
import { letGo, tex2D } from './gpu.ts';
import { CELL, FIRST_X, FIRST_Z, SIDE } from './tall-wgsl.ts';

/** Numbers to a side of a square and of the window. */ const N = SQUARE / CELL, W = SIDE;
/** So far from the middle the visitor may go before the window follows, metres. */ const SLACK = SQUARE / 2 + 40;
/** Squares that stay open: neighbours want the same ones. */ const KEPT = 6;
interface Source { n: number; cols: number; rows: number; /** numbers of the window to one of its own */ by: number; /** its corner, counted in numbers of the window */ x: number; z: number; packed: Promise<Uint8Array<ArrayBuffer>[]>; open: Map<number, Promise<Float32Array<ArrayBuffer>>>; /** how many of them stay open */ kept: number }

export class TallWindow {
  readonly tex: pc.Texture; private readonly px: Float32Array<ArrayBuffer> | Float16Array<ArrayBuffer>; private readonly from: Source[];
  /** Goes up when the window has a new place and everything is in it. */ version = 0;
  /** Between these borders the picture holds what belongs there: x and z, from and to. While the window moves they are closer together. */ rect: [number, number, number, number] = [0, 0, -1, -1];
  /** Its first square, and which square lies in each place. */ private x = 1e6; private z = 1e6; private readonly slots = new Int32Array(ACROSS * ACROSS).fill(-1); private ready: { s: number; x: number; z: number; px: TallWindow['px'] }[] = []; private busy = false;

  constructor(private readonly device: pc.GraphicsDevice, parts: readonly (Tall & { packed: Promise<Uint8Array<ArrayBuffer>[]> })[], private readonly far: { height: Float32Array; w: number; cell: number }) {
    const f = heightFormat(device), half = f === pc.PIXELFORMAT_R16F; this.px = half ? new Float16Array(W * W) : new Float32Array(W * W); this.tex = letGo(tex2D(device, 'cityNear', W, W, f, { wrap: true, filter: half }));
    this.from = parts.map((p, k) => { const h = HALVES[k]!; return { n: p.n, cols: p.cols, rows: p.rows, by: h.cell / CELL, x: (h.minX + h.dx - FIRST_X) / CELL, z: (h.minZ + h.dz - FIRST_Z) / CELL, packed: p.packed, open: new Map(p.open.map(([i, v]) => [i, Promise.resolve(v)])), kept: p.open.length < p.cols * p.rows ? KEPT : Infinity }; }); // (without finished files all of them are here, and nobody packs any)
    for (const s of this.from) if (![s.by, s.x, s.z].every(Number.isInteger)) throw new Error('the heights of the parts do not lie on one grid');
  }

  private square(s: Source, i: number): Promise<Float32Array<ArrayBuffer>> { let p = s.open.get(i); if (p) s.open.delete(i); else { p = s.packed.then((l) => openTall(l[i]!, s.n)); p.catch(() => s.open.delete(i)); } s.open.set(i, p); return p; }
  /** The highest of what the parts know of a square of the window. */
  private async compose(sx: number, sz: number): Promise<TallWindow['px']> {
    const out = new Float32Array(N * N), X = sx * N, Z = sz * N;
    for (const s of this.from) {
      const size = s.n * s.by, c0 = Math.max(0, Math.floor((X - s.x) / size)), c1 = Math.min(s.cols - 1, Math.floor((X + N - 1 - s.x) / size)), r0 = Math.max(0, Math.floor((Z - s.z) / size)), r1 = Math.min(s.rows - 1, Math.floor((Z + N - 1 - s.z) / size));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const h = await this.square(s, r * s.cols + c), ox = s.x + c * size, oz = s.z + r * size, x0 = Math.max(X, ox), x1 = Math.min(X + N, ox + size), z0 = Math.max(Z, oz), z1 = Math.min(Z + N, oz + size), up = s.by === 1 ? 0 : Math.log2(s.by);
        for (let z = z0; z < z1; z++) { const row = ((z - oz) >> up) * s.n, o = (z - Z) * N - X; for (let x = x0; x < x1; x++) { const v = h[row + ((x - ox) >> up)]!; if (v > out[o + x]! || out[o + x] === 0) out[o + x] = v; } }
      }
    }
    return this.px instanceof Float32Array ? out : new Float16Array(out);
  }

  /** The first window, before there is any picture. */
  async open(x: number, z: number): Promise<void> { this.aim(x, z); while (this.busy || this.ready.length) { if (!this.put()) await rest(); await new Promise<void>((ok) => setTimeout(ok, 0)); } }
  /** Every frame, with the place of the eye. */
  look(x: number, z: number): void { if (!this.busy && !this.ready.length && (Math.abs(x - FIRST_X - (this.x + ACROSS / 2) * SQUARE) > SLACK || Math.abs(z - FIRST_Z - (this.z + ACROSS / 2) * SQUARE) > SLACK)) this.aim(x, z); }
  private aim(x: number, z: number): void {
    const X = Math.round((x - FIRST_X) / SQUARE) - ACROSS / 2, Z = Math.round((z - FIRST_Z) / SQUARE) - ACROSS / 2, edge = CELL; if (X === this.x && Z === this.z) return;
    const x0 = Math.max(X, this.x), x1 = Math.min(X, this.x) + ACROSS, z0 = Math.max(Z, this.z), z1 = Math.min(Z, this.z) + ACROSS; this.x = X; this.z = Z; this.rect = x1 > x0 && z1 > z0 ? [FIRST_X + x0 * SQUARE + edge, FIRST_Z + z0 * SQUARE + edge, FIRST_X + x1 * SQUARE - edge, FIRST_Z + z1 * SQUARE - edge] : [0, 0, -1, -1];
    const want: { s: number; x: number; z: number; d: number }[] = []; for (let b = 0; b < ACROSS; b++) for (let a = 0; a < ACROSS; a++) { const sx = X + a, sz = Z + b, s = (((sz % ACROSS) + ACROSS) % ACROSS) * ACROSS + (((sx % ACROSS) + ACROSS) % ACROSS); if (this.slots[s] !== name(sx, sz)) want.push({ s, x: sx, z: sz, d: Math.hypot(FIRST_X + (sx + 0.5) * SQUARE - x, FIRST_Z + (sz + 0.5) * SQUARE - z) }); }
    this.busy = true; void (async () => { try { for (const q of want.sort((a, b) => a.d - b.d)) { this.ready.push({ ...q, px: await this.compose(q.x, q.z) }); await rest(); } } catch (err) { console.warn('heights around the visitor did not come:', err); } finally { this.busy = false; for (const s of this.from) while (s.open.size > s.kept) s.open.delete(s.open.keys().next().value!); } })();
  }
  /** Puts one square into its place. False: there is none to put. */
  put(): boolean {
    const q = this.ready.shift(); if (!q) return false; const a = (q.s % ACROSS) * N, b = Math.floor(q.s / ACROSS) * N; for (let j = 0; j < N; j++) this.px.set(q.px.subarray(j * N, j * N + N) as never, (b + j) * W + a); this.slots[q.s] = name(q.x, q.z);
    (this.device as unknown as { wgpu: GPUDevice }).wgpu.queue.writeTexture({ texture: (this.tex as unknown as { impl: { gpuTexture: GPUTexture } }).impl.gpuTexture, origin: [a, b] }, q.px, { bytesPerRow: N * q.px.BYTES_PER_ELEMENT }, [N, N]);
    if (!this.busy && !this.ready.length) { this.rect = [FIRST_X + this.x * SQUARE + CELL, FIRST_Z + this.z * SQUARE + CELL, FIRST_X + (this.x + ACROSS) * SQUARE - CELL, FIRST_Z + (this.z + ACROSS) * SQUARE - CELL]; this.version++; } return true;
  }
  /** Opens what is needed to know that exactly around a place far away too, for whoever wants to go there; good for this one question. */
  async around(x: number, z: number, r: number): Promise<(x: number, z: number) => number> {
    const got = new Map<number, TallWindow['px']>(), of = (v: number, o: number): number => Math.floor((v - o) / SQUARE);
    for (let sz = of(z - r, FIRST_Z); sz <= of(z + r, FIRST_Z); sz++) for (let sx = of(x - r, FIRST_X); sx <= of(x + r, FIRST_X); sx++) if (this.slots[(((sz % ACROSS) + ACROSS) % ACROSS) * ACROSS + (((sx % ACROSS) + ACROSS) % ACROSS)] !== name(sx, sz)) got.set(name(sx, sz), await this.compose(sx, sz));
    if (!this.busy) for (const s of this.from) while (s.open.size > s.kept) s.open.delete(s.open.keys().next().value!);
    return (u, v) => { const i = Math.floor((u - FIRST_X) / CELL), j = Math.floor((v - FIRST_Z) / CELL), sx = Math.floor(i / N), sz = Math.floor(j / N), q = got.get(name(sx, sz)); return q ? q[(j - sz * N) * N + i - sx * N]! : this.at(u, v); };
  }
  /** How high it is built at a place: to the centimetre near by, elsewhere the highest within five metres. */
  at(x: number, z: number): number {
    const i = Math.floor((x - FIRST_X) / CELL), j = Math.floor((z - FIRST_Z) / CELL), sx = Math.floor(i / N), sz = Math.floor(j / N), a = ((sx % ACROSS) + ACROSS) % ACROSS, b = ((sz % ACROSS) + ACROSS) % ACROSS; if (this.slots[b * ACROSS + a] === name(sx, sz)) return this.px[(b * N + j - sz * N) * W + a * N + i - sx * N]!;
    const { height, w, cell } = this.far, u = Math.floor((x - WORLD.minX) / cell), v = Math.floor((z - WORLD.minZ) / cell); return u < 0 || v < 0 || u >= w ? 0 : height[v * w + u] ?? 0;
  }
}
const name = (sx: number, sz: number): number => (sz + 2048) * 4096 + sx + 2048;
