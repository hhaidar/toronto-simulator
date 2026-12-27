/**
 * Draws the animals of src/sim/wildlife.ts: skins that bend with two joints per corner, movements read frame by frame from one buffer, three
 * levels of detail, and the cords that dogs are led on.
 */
import * as pc from 'playcanvas';
import { rawMesh, wgslMaterial } from '../render/material.ts';
import { storage, upload } from '../render/gpu.ts';
import type { Renderer } from '../render/renderer.ts';
import { BEAST, DOG_MAX, type WildState } from '../sim/beasts.ts';
import type { PackedBeast } from '../workers/nature.ts';
import type { Shine } from './shine.ts';
import critterSrc from '../render/wgsl/critter.wgsl' with { type: 'text' };
import leadSrc from '../render/wgsl/lead.wgsl' with { type: 'text' };
import '../render/chunks.ts';

/** What each kind calls the things it does (DOES), first come first served. */
const CALLED: string[][] = [['stand'], ['walk'], ['run', 'walk'], ['peck', 'graze', 'dig', 'sniff', 'forage', 'stand'], ['preen', 'stand'], ['sit', 'stand'], ['alert', 'stare', 'stand'], ['forage', 'walk'], ['swim', 'stand'], ['dip', 'swim', 'stand'], ['fly', 'stand'], ['glide', 'fly', 'stand'], ['land', 'fly', 'stand'], ['climb', 'walk'], ['cling', 'stand'], ['eat', 'stand'], ['reach', 'stand'], ['peek', 'stand'], ['duck', 'stand'], ['rise', 'fly', 'stand'], ['squat', 'sit', 'stand']];
/** Length from tip to tail (m), kind by kind: decides how far away an animal is still worth its details. */
const LONG = [0.34, 0.48, 0.95, 0.58, 1.5, 0.17, 0.46, 0.8, 1.0, 0.95, 0.9, 0.8, 0.62];
const WORDS = 28, FADE = 0.2, FEW = 3;
/** Floats per cord; its length; how far it keeps from the middle of a person, and from the ground (m). */ const CORD = 20, LEASH = 1.72, BODY = 0.24, CLEAR = 0.03;
/** Puts a person's hand into `out`: the one that holds a lead, 1 right, -1 left. */ export type Hand = (who: number, side: number, out: [number, number, number]) => boolean;

export class Critters {
  stats = { drawn: 0, triangles: 0 };
  /** What the eyes of raccoons throw back; World sets it. */ shine: Shine | null = null;
  private readonly f: Float32Array; private readonly u: Uint32Array; private readonly V: Uint32Array; private readonly inst: pc.StorageBuffer; private readonly vis: pc.StorageBuffer;
  private readonly draws: { mi: pc.MeshInstance; view: number; kind: number; lod: number; tris: number }[] = []; private readonly clipOf: Uint8Array[]; private readonly coatAt: number[] = [];
  // per slot: who it was in the last frame, the movement it does, the one it comes from and how much of that is left
  private readonly last: Uint32Array; private readonly now: Uint8Array; private readonly old: Uint8Array; private readonly left: Float32Array; private readonly oldAt: Float32Array; private readonly lod: Uint8Array;
  private readonly cords: Float32Array; private readonly cordBuf: pc.StorageBuffer; private readonly cord: pc.MeshInstance[] = []; private readonly heldBy: Uint32Array; private readonly at: [number, number, number] = [0, 0, 0]; private readonly tag: [number, number, number] = [0, 0, 0]; private readonly neck: number[];

  constructor(device: pc.GraphicsDevice, r: Renderer, private readonly beasts: PackedBeast[], coats: pc.Texture, private readonly max: number) {
    let total = 0; const base = beasts.map((b) => { const o = total; total += b.frames.length; return o; }), bones = storage(device, total * 4); beasts.forEach((b, i) => upload(bones, b.frames, base[i]! * 4));
    let layer = 0; for (const b of beasts) { this.coatAt.push(layer); layer += b.coats; }
    this.clipOf = beasts.map((b) => Uint8Array.from(CALLED, (names) => Math.max(0, b.clips.findIndex((c) => c.name === names.find((n) => b.clips.some((q) => q.name === n))))));
    this.f = new Float32Array(max * WORDS); this.u = new Uint32Array(this.f.buffer); this.V = new Uint32Array(max * FEW); this.inst = storage(device, max * WORDS * 4); this.vis = storage(device, max * FEW * 4 + 64);
    this.last = new Uint32Array(max); this.now = new Uint8Array(max); this.old = new Uint8Array(max); this.left = new Float32Array(max); this.oldAt = new Float32Array(max); this.lod = new Uint8Array(max); this.neck = beasts.map((b) => (b.hook ? b.names.indexOf('neck') : -1));
    const mat = wgslMaterial('Critters', critterSrc, { attributes: { aPos: pc.SEMANTIC_POSITION, aNrm: pc.SEMANTIC_NORMAL, aUv: pc.SEMANTIC_TEXCOORD0, aJoint: pc.SEMANTIC_ATTR10 }, cull: pc.CULLFACE_NONE }), bind: Record<string, any> = { frame: r.frame.buffer, critters: this.inst, critVis: this.vis, bones, coats }; for (const k in bind) mat.setParameter(k, bind[k]);
    const layers = [r.gLayer, ...r.shadowLayers], add: pc.MeshInstance[][] = [[], [], []];
    beasts.forEach((b, kind) => b.lods.forEach((m, lod) => {
      const mesh = rawMesh(device, m.data, [{ semantic: pc.SEMANTIC_POSITION, components: 3 }, { semantic: pc.SEMANTIC_NORMAL, components: 4, type: pc.TYPE_INT8, normalize: true }, { semantic: pc.SEMANTIC_TEXCOORD0, components: 2, type: pc.TYPE_UINT16, normalize: true }, { semantic: pc.SEMANTIC_ATTR10, components: 4, type: pc.TYPE_UINT8, asInt: true }], m.n, m.idx, [-1, 0, -1], [1, 1, 1]);
      for (let view = 0; view < 3; view++) { if ((view === 1 && lod === 0) || (view === 2 && (lod < 2 || LONG[kind]! < 0.5))) continue; const mi = new pc.MeshInstance(mesh, mat, new pc.GraphNode()); mi.cull = false; mi.setInstancing(true as any); (mi as any).instancingCount = 0; mi.visible = false; mi.setParameter('visBase', 0); mi.setParameter('boneBase', base[kind]! / 4); mi.setParameter('joints', b.joints); mi.setParameter('fine', view === 0 && lod < 2 ? 1 : 0); this.draws.push({ mi, view, kind, lod, tris: m.tris }); add[view]!.push(mi); }
    }));
    // cords
    this.cords = new Float32Array(DOG_MAX * CORD); this.cordBuf = storage(device, DOG_MAX * CORD * 4); this.heldBy = new Uint32Array(DOG_MAX); const N = 14, S = 4, P: number[] = [], I: number[] = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= S; j++) { const a = (j / S) * Math.PI * 2; P.push(Math.cos(a), Math.sin(a), i / N); if (i < N && j < S) { const q = i * (S + 1) + j; I.push(q, q + 1, q + S + 2, q, q + S + 2, q + S + 1); } }
    const cordMat = wgslMaterial('Leads', leadSrc, { attributes: { aPos: pc.SEMANTIC_POSITION }, cull: pc.CULLFACE_NONE }); cordMat.setParameter('frame', r.frame.buffer as any); cordMat.setParameter('leads', this.cordBuf as any); const cordMesh = rawMesh(device, new Float32Array(P), [{ semantic: pc.SEMANTIC_POSITION, components: 3 }], P.length / 3, new Uint16Array(I), [-1, -1, -1], [1, 1, 1]);
    for (const view of [0, 1]) { const mi = new pc.MeshInstance(cordMesh, cordMat, new pc.GraphNode()); mi.cull = false; mi.setInstancing(true as any); (mi as any).instancingCount = 0; mi.visible = false; this.cord.push(mi); add[view]!.push(mi); }
    layers.forEach((l, i) => { if (add[i]!.length) l.addMeshInstances(add[i]!, true); });
  }

  /** Where in a movement: by the metres covered when the feet are on the ground, by the clock otherwise. */
  private phase(kind: number, clip: number, s: WildState, i: number): number { const c = this.beasts[kind]!.clips[clip]!; return c.stride > 0 ? s.dist[i]! / (c.stride * s.size[i]!) : s.age[i]! / c.secs; }
  /** Two neighbouring frames and how far between them. */
  private frames(kind: number, clip: number, p: number, word: number, part: number): void { const c = this.beasts[kind]!.clips[clip]!, x = (p - Math.floor(p)) * c.frames, a = Math.min(c.frames - 1, Math.floor(x)); this.u[word] = ((c.first + a) | ((c.first + ((a + 1) % c.frames)) << 16)) >>> 0; this.f[part] = x - a; }

  update(s: WildState, dt: number, cam: { x: number; y: number; z: number }, planes: Float32Array, lodScale: number, casc: { x: number; z: number; r: number }[], /** height of the waves */ wave: ((x: number, z: number) => number) | null, hand: Hand | null): void {
    const f = this.f, u = this.u, n = Math.min(this.max, s.n); let any = false;
    for (let i = 0; i < n; i++) {
      const kind = s.kind[i]!; if (kind === BEAST.None) { this.last[i] = 0; continue; } any = true; const o = i * WORDS, fresh = this.last[i] !== s.id[i], want = this.clipOf[kind]![s.does[i]!]!;
      if (fresh) { this.last[i] = s.id[i]!; this.now[i] = this.old[i] = want; this.left[i] = 0; } else if (want !== this.now[i]) { this.old[i] = this.now[i]!; this.oldAt[i] = this.phase(kind, this.old[i]!, s, i); this.now[i] = want; this.left[i] = 1; }
      f.copyWithin(o + 4, o, o + 3); f.copyWithin(o + 12, o + 8, o + 12); u[o + 18] = u[o + 16]!; u[o + 19] = u[o + 17]!; f[o + 22] = f[o + 20]!; f[o + 23] = f[o + 21]!; f[o + 25] = f[o + 24]!;
      f[o] = s.x[i]!; f[o + 1] = s.y[i]! + (s.on[i] === 1 && wave ? wave(s.x[i]!, s.z[i]!) : 0); f[o + 2] = s.z[i]!; f[o + 3] = s.size[i]!; u[o + 7] = ((this.coatAt[kind]! + Math.min(s.coat[i]!, this.beasts[kind]!.coats - 1)) | ((Math.imul(s.id[i]!, 40503) & 0xffff) << 6)) >>> 0;
      // turn, then nod, then roll; on a trunk it turns about its own back instead of rolling
      const a = s.yaw[i]! / 2, b = s.pitch[i]! / 2, c = s.roll[i]! / 2, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sc = Math.sin(c), cc = Math.cos(c), x = ca * sb, y = sa * cb, z = -sa * sb, w = ca * cb, q = o + 8;
      if (s.on[i] === 2) { f[q] = x * cc - z * sc; f[q + 1] = y * cc + w * sc; f[q + 2] = z * cc + x * sc; f[q + 3] = w * cc - y * sc; } else { f[q] = x * cc + y * sc; f[q + 1] = y * cc - x * sc; f[q + 2] = z * cc + w * sc; f[q + 3] = w * cc - z * sc; }
      this.left[i] = Math.max(0, this.left[i]! - dt / FADE); this.frames(kind, this.now[i]!, this.phase(kind, this.now[i]!, s, i), o + 16, o + 20); if (this.left[i]! > 0) this.frames(kind, this.old[i]!, this.oldAt[i]!, o + 17, o + 21); else u[o + 17] = u[o + 16]!; const k = this.left[i]!; f[o + 24] = k * k * (3 - 2 * k);
      f[o + 26] = kind === BEAST.Raccoon && this.shine ? this.shine.at(f[o]!, f[o + 1]! + 0.4, f[o + 2]!, -Math.sin(s.yaw[i]!), -Math.cos(s.yaw[i]!), cam) : 0;
      if (fresh) { f.copyWithin(o + 4, o, o + 3); f.copyWithin(o + 12, o + 8, o + 12); u[o + 18] = u[o + 16]!; u[o + 19] = u[o + 17]!; f[o + 22] = f[o + 20]!; f[o + 23] = f[o + 21]!; f[o + 25] = f[o + 24]!; }
    }
    if (any) upload(this.inst, f, 0, n * WORDS); this.pick(s, n, cam, planes, lodScale, casc); this.leads(s, dt, cam, hand);
  }

  /** Who is seen, in which detail, by the eye and by the two shadow maps. */
  private pick(s: WildState, n: number, cam: { x: number; y: number; z: number }, planes: Float32Array, lodScale: number, casc: { x: number; z: number; r: number }[]): void {
    const f = this.f, V = this.V; let top = 0, tris = 0, drawn = 0;
    for (let view = 0; view < FEW; view++) {
      const c = view ? casc[view - 1]! : null;
      for (let i = 0; i < n; i++) {
        const kind = s.kind[i]!; this.lod[i] = 255; if (kind === BEAST.None) continue; const o = i * WORDS, x = f[o]!, y = f[o + 1]! + 0.1, z = f[o + 2]!, L = LONG[kind]! * f[o + 3]!, dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) * lodScale;
        if (!view) { if (d > 330 * L + 20) continue; let out = false; const R = -(L * 1.1 + 0.1); for (let p = 0; p < 20; p += 4) if (planes[p]! * x + planes[p + 1]! * y + planes[p + 2]! * z + planes[p + 3]! < R) { out = true; break; } if (!out) this.lod[i] = d < 12 * L + 1 ? 0 : d < 42 * L + 2 ? 1 : 2; }
        else { const ex = x - c!.x, ez = z - c!.z, R = c!.r + 1; if (ex * ex + ez * ez < R * R && d < (view === 1 ? 42 : 95) && y < 12) this.lod[i] = view === 1 && d < 16 * L + 1 ? 1 : 2; }
      }
      for (const q of this.draws) { if (q.view !== view) continue; const first = top; for (let i = 0; i < n; i++) if (this.lod[i] === q.lod && s.kind[i] === q.kind) V[top++] = i; const k = top - first, was = q.mi.visible; if (k || was) q.mi.visible = k > 0; if (k) { (q.mi as any).instancingCount = k; q.mi.setParameter('visBase', first); tris += k * q.tris; if (!view) drawn += k; } }
    }
    if (top) upload(this.vis, V, 0, top); this.stats.drawn = drawn; this.stats.triangles = tris;
  }

  /** The ring on the collar, carried by the neck exactly as the shader bends it. */
  private ring(i: number, kind: number): void {
    const b = this.beasts[kind]!, o = i * WORDS, u = this.u, f = this.f, M = b.frames, J = b.joints * 12, h = b.hook!, c = this.neck[kind]! * 12, now = u[o + 16]!, old = u[o + 17]!, a0 = (now & 0xffff) * J + c, a1 = (now >>> 16) * J + c, b0 = (old & 0xffff) * J + c, b1 = (old >>> 16) * J + c, t = f[o + 20]!, s = f[o + 21]!, k = f[o + 24]! < 0.004 ? 0 : f[o + 24]!, z = f[o + 3]!; let X = 0, Y = 0, Z = 0;
    for (let r = 0; r < 3; r++) { let v = 0; for (let e = 0; e < 4; e++) { const n = r * 4 + e; let m = M[a0 + n]! + (M[a1 + n]! - M[a0 + n]!) * t; if (k) m += (M[b0 + n]! + (M[b1 + n]! - M[b0 + n]!) * s - m) * k; v += m * (e < 3 ? h[e]! : 1); } v *= z; if (r === 0) X = v; else if (r === 1) Y = v; else Z = v; }
    // turned by the same quaternion as the skin
    const qx = f[o + 8]!, qy = f[o + 9]!, qz = f[o + 10]!, qw = f[o + 11]!, cx = qy * Z - qz * Y + qw * X, cy = qz * X - qx * Z + qw * Y, cz = qx * Y - qy * X + qw * Z, g = this.tag; g[0] = f[o]! + X + 2 * (qy * cz - qz * cy); g[1] = f[o + 1]! + Y + 2 * (qz * cx - qx * cz); g[2] = f[o + 2]! + Z + 2 * (qx * cy - qy * cx);
  }

  /** How much of a person is drawn, less than 1 right before the eye: the lead in their hand goes with them. */ share: ((who: number) => number) | null = null;
  private leads(s: WildState, dt: number, cam: { x: number; z: number }, hand: Hand | null): void {
    const F = this.cords, G = this.gone, a = this.at, b = this.tag, first = s.n - DOG_MAX; let n = 0;
    for (let i = first; i < s.n; i++) {
      const j = s.lead[i]!, kind = s.kind[i]!, q = i - first; if (kind === BEAST.None || j < 0 || this.neck[kind]! < 0 || Math.abs(s.x[i]! - cam.x) + Math.abs(s.z[i]! - cam.z) > 60 || !hand || !hand(j, s.hold[i]!, a)) { this.heldBy[q] = 0; continue; }
      this.ring(i, kind); const g = q * 10, p = n++ * CORD, same = this.heldBy[q] === s.id[i], ax = a[0], ay = a[1], az = a[2], bx = b[0], by = b[1], bz = b[2], dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      // hangs by its length, the rest is wound around the hand; but never onto the ground
      const H = (ay + by) / 2 - s.y[i]! - CLEAR, most = H > Math.abs(dy) / 2 ? (H + Math.sqrt(H * H - (dy * dy) / 4)) / 2 : 0, sag = Math.min(most, Math.sqrt(0.375 * d * Math.max(0.006, Math.min(0.2, LEASH - d))));
      // in plan: how it passes the middle of its person, in front or behind, and how far it has to bow out for that
      const l2 = dx * dx + dz * dz, ox = s.ox[i]! - ax, oz = s.oz[i]! - az, l = Math.sqrt(l2) || 1, u = Math.max(0.12, Math.min(0.88, (ox * dx + oz * dz) / (l2 || 1))), nx = -dz / l, nz = dx / l, off = -(ox * nx + oz * nz), beside = (ox * dx + oz * dz) / (l2 || 1); let side = same ? G[g + 9]! : off < 0 ? -1 : 1; if (off * side < -BODY * 0.8 || beside < 0 || beside > 1) side = off < 0 ? -1 : 1;
      const bow = beside > 0.02 && beside < 0.98 ? Math.min(0.5, Math.max(0, BODY - off * side) / (4 * u * (1 - u))) * side : 0, e = same ? Math.min(1, dt * 14) : 1, wx = same ? G[g + 7]! + (nx * bow - G[g + 7]!) * e : nx * bow, wz = same ? G[g + 8]! + (nz * bow - G[g + 8]!) * e : nz * bow;
      if (!same) { G[g] = ax; G[g + 1] = ay; G[g + 2] = az; G[g + 3] = sag; G[g + 4] = bx; G[g + 5] = by; G[g + 6] = bz; G[g + 7] = wx; G[g + 8] = wz; }
      F[p] = ax; F[p + 1] = ay; F[p + 2] = az; F[p + 3] = sag; F[p + 4] = bx; F[p + 5] = by; F[p + 6] = bz; F[p + 7] = ((s.id[i]! * 0.61803) % 1) + Math.round((1 - (this.share?.(j) ?? 1)) * 255); /* the colour behind the point, before it what is missing */ for (let k = 0; k < 7; k++) F[p + 8 + k] = G[g + k]!; F[p + 16] = wx; F[p + 17] = wz; F[p + 18] = G[g + 7]!; F[p + 19] = G[g + 8]!; for (let k = 0; k < 7; k++) G[g + k] = F[p + k]!; G[g + 7] = wx; G[g + 8] = wz; G[g + 9] = side; this.heldBy[q] = s.id[i]!;
    }
    for (const mi of this.cord) { mi.visible = n > 0; if (n) (mi as any).instancingCount = n; } if (n) upload(this.cordBuf, F, 0, n * CORD);
  }
  /** Each cord in the last frame: hand, sag, ring, bow, and the side on which it passes its person. */ private readonly gone = new Float32Array(DOG_MAX * 10);
}
