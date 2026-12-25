/**
 * Leaves that come down in autumn: a few in calm air, many in a gust. The trees round the visitor let them go; each sails or tumbles to the ground, lies there a
 * while, where gusts push it along until something stops it, and is gone. Moved here, a small step every frame; leaffall.wgsl draws them all at once.
 */
import * as pc from 'playcanvas';
import { rng } from '../core/geo.ts';
import { TREE_CUTS } from '../models/trees/atlas.ts';
import { storage, upload } from '../render/gpu.ts';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import type { Renderer } from '../render/renderer.ts';
import leafSrc from '../render/wgsl/leaffall.wgsl' with { type: 'text' };
import { type EnvState, Season } from '../shared/env.ts';
import type { Grown, Standing } from './fartrees.ts';
import type { Objects } from './objects.ts';

/** Leaves in the air and on the ground together at most, how far away trees let them go, metres, and words of a leaf for the shader. */
const MOST = 640, REACH = 36, WORDS = 16;
/** Trees are kept by squares of so many metres. */
const CELL = 40;
/** Seconds a leaf needs to appear and to go. */
const FADE = 0.6;
/** Which trees have leaves with lobes, in the order of TreeSpecies; the others' are oval. */
const LOBED = [true, true, false, false, false, false, false, false];
const TAU = Math.PI * 2;
/** Leaves a second from a crown 5 m wide in a wind of v m/s. */
const shed = (v: number): number => Math.min(8, 1.1 + 0.15 * v * v);
/** Trees close by shed more of them, those further off fewer: from there one sees hardly any. */
const nearer = (d: number): number => Math.max(0.2, 2.6 - d / 8);
interface Crown { x: number; z: number; foot: number; top: number; r: number; /** how many leaves it has next to one 5 m wide */ share: number; species: number }
/** What leaves need to know of the city: the height of the ground, whether something stands there, and where somebody of no width gets to who wants to go from (x, z) by (dx, dz). */
export interface Floor { ground(x: number, z: number): number; blocked(x: number, z: number, r?: number): boolean; move(x: number, z: number, dx: number, dz: number, r: number): [number, number] }
const enum Is { Free, Falling, Lying, Going }

export class LeafFall {
  readonly stats = { drawn: 0 };
  private readonly cells = new Map<string, Crown[]>(); private near: Crown[] = []; private nx = Infinity; private nz = Infinity; private clock = -1;
  private readonly rand = rng(1106); private readonly mi: pc.MeshInstance; private readonly buf: pc.StorageBuffer; private readonly data = new Float32Array(MOST * WORDS);
  private readonly is = new Uint8Array(MOST); private readonly at = new Float32Array(MOST * 3); private readonly was = new Float32Array(MOST * 3); private readonly turn = new Float32Array(MOST * 3);
  /** Beat of its swing, how fast that goes, how wide it is, how fast it sinks, how fast it spins, seconds in its state, seconds it will lie, size, seed. */ private readonly own = new Float32Array(MOST * 9); private readonly sort = new Uint8Array(MOST);

  constructor(device: pc.GraphicsDevice, r: Renderer, obj: Objects, kinds: readonly Grown[], trees: readonly Standing[], leaves: pc.Texture, private readonly floor: Floor) {
    const shape = kinds.map((k) => obj.shape(k.leaf));
    for (const t of trees) {
      const k = kinds[t.kind]!, s = shape[t.kind]!; if (k.evergreen || t.y > 1 || t.seed >= 0.93) continue; // (those on terraces, and those that stay green)
      const c = { x: t.x, z: t.z, foot: t.y + s.foot * t.sy, top: t.y + s.top * t.sy, r: s.r * 0.85 * t.sx, share: Math.min(1.6, (s.r * t.sx) ** 2 / 6.25), species: k.species }, key = `${Math.floor(t.x / CELL)},${Math.floor(t.z / CELL)}`, l = this.cells.get(key); if (l) l.push(c); else this.cells.set(key, [c]);
    }
    const mat = wgslMaterial('LeafFall', leafSrc, { attributes: { aPos: pc.SEMANTIC_POSITION }, cull: pc.CULLFACE_NONE }), bind: Record<string, unknown> = { frame: r.frame.buffer, fallen: (this.buf = storage(device, this.data.byteLength)), leavesTex: leaves }; for (const k in bind) mat.setParameter(k, bind[k] as any);
    const mesh = rawMesh(device, new Float32Array([-1, -1, 0, -1, 1, -1, -1, 1, 0, 1, 1, 1]), [{ semantic: pc.SEMANTIC_POSITION, components: 2 }], 6, new Uint16Array([0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4]), [-1, -1, -1], [1, 1, 1]); // folded along its rib
    const mi = (this.mi = new pc.MeshInstance(mesh, mat, new pc.GraphNode())); mi.cull = false; mi.setInstancing(true as any); (mi as any).instancingCount = 0; mi.visible = false; r.gLayer.addMeshInstances([mi], true);
  }

  update(cam: { x: number; y: number; z: number }, env: EnvState): void {
    const t = env.time, dt = Math.max(0, Math.min(0.05, this.clock < 0 ? 0 : t - this.clock)); this.clock = t;
    if (env.season !== Season.Autumn || cam.y > 60) { if (this.mi.visible) { this.mi.visible = false; this.is.fill(Is.Free); this.nx = Infinity; } return; }
    if (Math.hypot(cam.x - this.nx, cam.z - this.nz) > 5) this.look(cam.x, cam.z, env);
    const wx = Math.cos(env.windDir), wz = Math.sin(env.windDir);
    /** Metres a second in the gust that is passing: the same gusts bend the trees (uber.wgsl). */ const gust = (x: number, z: number): number => { const ph = (x * 0.8253 - z * 0.5646) * -0.06; return env.wind * (0.55 + 0.45 * Math.sin(t * 0.7 + ph) * Math.sin(t * 0.31 + ph * 1.7 + 1)); };
    if (dt > 0) { let free = 0; const m = this.near.length, from = Math.floor(this.rand() * m); for (let j = 0; j < m; j++) { const c = this.near[(from + j) % m]!; if (this.rand() < shed(gust(c.x, c.z)) * c.share * nearer(Math.hypot(c.x - cam.x, c.z - cam.z)) * dt) { while (free < MOST && this.is[free] !== Is.Free) free++; if (free === MOST) break; this.let(free, c, this.rand()); } } }
    const A = this.at, W = this.was, T = this.turn, O = this.own, D = this.data; let n = 0;
    for (let i = 0; i < MOST; i++) {
      const s = this.is[i]!; if (s === Is.Free) continue; const a = i * 3, o = i * 9; let x = A[a]!, y = A[a + 1]!, z = A[a + 2]!; W[a] = x; W[a + 1] = y; W[a + 2] = z; O[o + 5] = O[o + 5]! + dt; const v = gust(x, z);
      if (s === Is.Falling) {
        const b = (O[o] = O[o]! + O[o + 1]! * dt), wide = O[o + 2]!, swing = Math.cos(b) * wide * O[o + 1]!, dx = (wx * v * 0.42 + Math.cos(T[a]!) * swing) * dt, dz = (wz * v * 0.42 + Math.sin(T[a]!) * swing) * dt;
        const y0 = y; y -= O[o + 3]! * (wide > 0 ? 0.7 + 0.6 * Math.cos(b) ** 2 : 1) * dt; if (y < 3) { if (y0 >= 3 && this.floor.blocked(x, z, 0.05)) { this.is[i] = Is.Free; continue; } /* it has drifted into a house */ [x, z] = this.floor.move(x, z, dx, dz, 0.06); } else { x += dx; z += dz; }
        T[a] = T[a]! + O[o + 4]! * dt; if (wide > 0) { T[a + 1] = 0.85 * Math.sin(b); T[a + 2] = 0.35 * Math.sin(b * 0.7 + 1); } else T[a + 2] = b;
        if (y < 2) { const g = this.floor.ground(x, z) + 0.006 + 0.008 * O[o + 8]!; if (y <= g) { y = g; this.is[i] = Is.Lying; O[o + 5] = 0; T[a + 1] = 0.16 * (O[o + 8]! - 0.5); T[a + 2] = Math.round(T[a + 2]! / Math.PI) * Math.PI; } }
      } else if (s === Is.Lying) {
        const push = Math.hypot(x - cam.x, z - cam.z) < 14 ? Math.max(0, v - 4.5) * (0.5 + O[o + 8]!) * 0.3 : 0; // a gust takes it along, in little hops; further away nobody sees that
        if (push > 0) { [x, z] = this.floor.move(x, z, wx * push * dt, wz * push * dt, 0.06); O[o] = O[o]! + push * 9 * dt; T[a] = T[a]! + O[o + 4]! * push * dt; y = this.floor.ground(x, z) + 0.006 + 0.008 * O[o + 8]! + Math.min(0.05, push * 0.04) * Math.abs(Math.sin(O[o]!)); }
        if (O[o + 5]! > O[o + 6]!) { this.is[i] = Is.Going; O[o + 5] = 0; }
      } else if (O[o + 5]! > FADE) { this.is[i] = Is.Free; continue; }
      const far = Math.hypot(x - cam.x, z - cam.z); if (far > REACH + 14 || y < -0.5) { this.is[i] = Is.Free; continue; }
      A[a] = x; A[a + 1] = y; A[a + 2] = z; const q = n++ * WORDS, k = this.sort[i]!, cut = TREE_CUTS[k]!, there = (s === Is.Going ? 1 - O[o + 5]! / FADE : s === Is.Falling ? Math.min(1, O[o + 5]! / FADE) : 1) * Math.min(1, (REACH + 14 - far) / 8);
      D[q] = x; D[q + 1] = y; D[q + 2] = z; D[q + 3] = O[o + 7]! * there; D[q + 4] = W[a]!; D[q + 5] = W[a + 1]!; D[q + 6] = W[a + 2]!; D[q + 7] = LOBED[k] ? 1 : 0; D[q + 8] = T[a]!; D[q + 9] = T[a + 1]!; D[q + 10] = T[a + 2]!; D[q + 11] = O[o + 8]!; D[q + 12] = cut[0]; D[q + 13] = cut[1];
    }
    this.stats.drawn = n; this.mi.visible = n > 0; if (n) { (this.mi as any).instancingCount = n; upload(this.buf, D, 0, n * WORDS); }
  }

  /** The trees round a place. Somebody who has just turned up there finds the air full already. */
  private look(x: number, z: number, env: EnvState): void {
    const fresh = Math.hypot(x - this.nx, z - this.nz) > 30, near: Crown[] = []; this.nx = x; this.nz = z;
    for (let i = Math.floor((x - REACH) / CELL); i <= Math.floor((x + REACH) / CELL); i++) for (let j = Math.floor((z - REACH) / CELL); j <= Math.floor((z + REACH) / CELL); j++) for (const c of this.cells.get(`${i},${j}`) ?? []) if (Math.hypot(c.x - x, c.z - z) < REACH) near.push(c);
    this.near = near; if (!fresh) return; this.is.fill(Is.Free); let i = 0;
    for (const c of near) for (let k = shed(env.wind * 0.6) * c.share * nearer(Math.hypot(c.x - x, c.z - z)) * 9 * this.rand(); k > 0.5 && i < MOST * 0.7; k--) { this.let(i, c, this.rand()); const a = i * 3; this.at[a + 1] = 0.3 + (this.at[a + 1]! - 0.3) * this.rand(); this.own[i * 9 + 5] = 1; i++; }
  }

  /** A crown lets a leaf go, from its shell and rather from below. */
  private let(i: number, c: Crown, seed: number): void {
    const R = this.rand, w = R() * TAU, d = c.r * Math.sqrt(R()), a = i * 3, o = i * 9, tumbles = R() < 0.25, h = c.foot + (c.top - c.foot) * (0.08 + 0.6 * R() ** 1.5);
    this.is[i] = Is.Falling; this.sort[i] = c.species; this.at.set([c.x + Math.cos(w) * d, h, c.z + Math.sin(w) * d], a); this.was.set(this.at.subarray(a, a + 3), a); this.turn.set([R() * TAU, 0, 0], a);
    this.own.set([R() * TAU, tumbles ? 7 + 5 * R() : 2.1 + 1.3 * R(), tumbles ? 0 : 0.16 + 0.2 * R(), (tumbles ? 1.35 : 1) * (0.85 + 0.5 * R()), (R() - 0.5) * 2.4, 0, 4 + 9 * R(), (LOBED[c.species] ? 0.055 : 0.04) * (0.75 + 0.6 * R()), seed], o);
  }
}
