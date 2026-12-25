/**
 * Baked sculptures (tools/landmarks/sculpt): a coarse form of each is part of the program, statues-data.ts, and stands there from the start; the fine ones lie in a file
 * of their own that is fetched when somebody comes near (src/world/visits.ts).
 */
import { Geo, m4 } from '../../core/geo.ts';
import type { PackedGeo } from '../../world/pack.ts';
import { ROUGH } from './statues-data.ts';

/** One statue in the axes of its landmark. `pitch` as in objects.ts; `mirror`: left and right changed. */
export interface StatueAt { item: string; x: number; y: number; z: number; yaw: number; s: number; mat: number; mirror?: boolean; pitch?: number; /** scale of the height, if it is another */ h?: number }
export interface StatueSet { /** fine versions */ file: string; list: StatueAt[] }

interface Net { n: number; pos: Float32Array; nrm: Int8Array; idx: Uint16Array }
/** Reads one mesh as bake.ts wrote it: every number less the one before, high and low bytes apart. Normals: x, y, z and how deep in a fold, 0 to 100. */
export function readNet(b: Uint8Array, at: number): { net: Net; end: number } {
  const d = new DataView(b.buffer, b.byteOffset + at, 24), n = d.getUint32(0, true), t = d.getUint32(4, true), step = d.getFloat32(20, true), pos = new Float32Array(n * 3), nrm = new Int8Array(n * 4), idx = new Uint16Array(t * 3); let o = at + 24;
  for (let a = 0; a < 3; a++) { const lo = d.getFloat32(8 + a * 4, true); let was = 0; for (let i = 0; i < n; i++) { const z = (b[o + i]! << 8) | b[o + n + i]!; was = (was + (z & 1 ? -((z + 1) >> 1) : z >> 1)) & 65535; pos[i * 3 + a] = lo + was * step; } o += n * 2; }
  const x = new Int8Array(n), y = new Int8Array(n); for (const q of [x, y]) { let was = 0; for (let i = 0; i < n; i++) { was = (was + b[o + i]!) & 255; q[i] = was; } o += n; }
  for (let i = 0; i < n; i++) { let u = x[i]! / 127, v = y[i]! / 127; const w = 1 - Math.abs(u) - Math.abs(v); if (w < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)]; const l = 127 / (Math.hypot(u, v, w) || 1); nrm[i * 4] = Math.round(u * l); nrm[i * 4 + 1] = Math.round(v * l); nrm[i * 4 + 2] = Math.round(w * l); nrm[i * 4 + 3] = b[o + i]!; } o += n;
  let top = 0; const m = t * 3; for (let i = 0; i < m; i++) { const q = (b[o + i]! << 8) | b[o + m + i]!; idx[i] = top - q; if (!q) top++; } return { net: { n, pos, nrm, idx }, end: o + m * 2 };
}
/** The same mesh as the GPU wants it, in one material; the other way round if it is the counterpart. */
export function packNet({ n, pos, nrm, idx }: Net, mat: number, mirror: boolean): PackedGeo {
  const buf = new ArrayBuffer(n * 28), f = new Float32Array(buf), i8 = new Int8Array(buf), u16 = new Uint16Array(buf), s = mirror ? -1 : 1, min: [number, number, number] = [1e9, 1e9, 1e9], max: [number, number, number] = [-1e9, -1e9, -1e9]; let r = 0;
  for (let i = 0; i < n; i++) { const x = pos[i * 3]! * s, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!, b = i * 28 + 12; f[i * 7] = x; f[i * 7 + 1] = y; f[i * 7 + 2] = z; [x, y, z].forEach((v, a) => { if (v < min[a]!) min[a] = v; if (v > max[a]!) max[a] = v; }); r = Math.max(r, x * x + z * z); i8[b] = nrm[i * 4]! * s; i8[b + 1] = nrm[i * 4 + 1]!; i8[b + 2] = nrm[i * 4 + 2]!; i8[b + 3] = nrm[i * 4 + 3]!; u16[i * 14 + 12] = mat; }
  const opaque = mirror ? idx.slice() : idx; if (mirror) for (let i = 0; i < opaque.length; i += 3) { const a = opaque[i + 1]!; opaque[i + 1] = opaque[i + 2]!; opaque[i + 2] = a; } return { buf, n, min, max, opaque, cut: null, tris: idx.length / 3, panes: 0, halls: 0, ways: 0, r: Math.sqrt(r), parts: [] };
}

const cache = new Map<string, Geo>();
function rough(item: string, mat: number): Geo | null {
  const key = `${item} ${mat}`, hit = cache.get(key); if (hit) return hit; const text = ROUGH[item]; if (!text) return null; const bin = atob(text), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  const { net } = readNet(b, 0), g = new Geo(); g.use(mat); for (let i = 0; i < net.n; i++) { const a = net.nrm[i * 4]!, c = net.nrm[i * 4 + 1]!, e = net.nrm[i * 4 + 2]!, l = Math.hypot(a, c, e) || 1; g.v([net.pos[i * 3]!, net.pos[i * 3 + 1]!, net.pos[i * 3 + 2]!], [a / l, c / l, e / l]); } for (let i = 0; i < net.idx.length; i += 3) g.tri(net.idx[i]!, net.idx[i + 1]!, net.idx[i + 2]!); cache.set(key, g); return g;
}
/** All statues of a landmark in their coarse form, as one mesh in its axes. */
export function roughStatues(list: readonly StatueAt[]): Geo {
  const g = new Geo(); for (const q of list) { const o = rough(q.item, q.mat); if (o) g.append(o, m4.mul(m4.translate(q.x, q.y, q.z), m4.mul(m4.rotY(q.yaw), m4.mul(m4.rotX(q.pitch ?? 0), m4.scale(q.mirror ? -q.s : q.s, q.h ?? q.s, q.s))))); } return g;
}
