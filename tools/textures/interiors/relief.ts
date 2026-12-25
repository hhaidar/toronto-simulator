/**
 * How well do the layers of a room stand in for the room itself? Rebuilds the view of somebody passing by from the pictures and their
 * depth, with the same steps as roomView() in rooms.wgsl, and puts it next to the truth (traced from that eye point).
 *   bun tools/textures/interiors/relief.ts <room…> [--sheet /abs/out.png] [--size 1024] [--spp 200] [--coarse 8] [--fine 8] [--keep dir]
 * Columns: truth, layers with depth, plain box mapping without depth.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { flags } from '../../lib/browser.ts';
import { denoise } from './denoise.ts';
import { develop, exposure } from './develop.ts';
import { heal } from './heal.ts';
import { renderRooms, type Take } from './render.ts';
import { EYE_Y, EYE_Z } from './scene.ts';

type V = [number, number, number];
/** `w[level]`: 1 / (1 + distance behind the window / EYE_Z), which is linear on every plane; level > 0 = nearest thing in the surroundings. */
interface Layer { n: number; c: Float32Array; w: Float32Array[]; /** metres */ thick: Float32Array }
function layer(t: Take, walls = false): Layer {
  const n = t.size, E = n * n * 12, w0 = new Float32Array(n * n), thick = new Float32Array(n * n), w = [w0]; for (let i = 0; i < w0.length; i++) { w0[i] = 1 / (1 + t.film[E + i * 3 + 1]! / EYE_Z); thick[i] = t.film[E + i * 3 + 2]!; }
  for (let m = n / 2, src = w0; m >= 4; m /= 2) { const s = m * 2, d = new Float32Array(m * m); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { let q = 0; for (let b = -1; b < 3; b++) for (let a = -1; a < 3; a++) { const X = x * 2 + a, Y = y * 2 + b; if (X >= 0 && Y >= 0 && X < s && Y < s) q = Math.max(q, src[Y * s + X]!); } d[y * m + x] = q; } w.push(d); src = d; }
  const c = denoise(t.film, n, { room: t.room, eye: t.eye }); return { n, c: walls ? heal(c, t.film, n) : c, w, thick };
}
const colour = (l: Layer, u: number, v: number): V => { const n = l.n, X = Math.min(n - 1.001, Math.max(0, u * n - 0.5)), Y = Math.min(n - 1.001, Math.max(0, (1 - v) * n - 0.5)), i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j, o: V = [0, 0, 0]; for (const [a, b, k] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]] as const) { const q = ((j + b) * n + i + a) * 4; for (let c = 0; c < 3; c++) o[c]! += l.c[q + c]! * k; } return o; };
const near = (l: Layer, u: number, v: number, lv = 0) => { const L = Math.min(l.w.length - 1, Math.max(0, lv)), n = l.n >> L; return l.w[L]![Math.min(n - 1, Math.max(0, Math.floor((1 - v) * n))) * n + Math.min(n - 1, Math.max(0, Math.floor(u * n)))]!; };

/** Where a ray from the window point `o` (metres) leaves the box. */
const leave = ([W, H, D]: V, o: V, d: V) => Math.min(d[0] > 0 ? (W - o[0]) / d[0] : d[0] < 0 ? -o[0] / d[0] : 1e9, d[1] > 0 ? (H - o[1]) / d[1] : d[1] < 0 ? -o[1] / d[1] : 1e9, D / -d[2]);
const project = ([W, H]: V, p: V): V => { const w = 1 / (1 - p[2] / EYE_Z); return [((p[0] - W / 2) * w) / W + 0.5, ((p[1] - EYE_Y) * w + EYE_Y) / H, w]; };

export const count = { rays: 0, reads: 0 };
export function relief(A: Layer, B: Layer, C: Layer, room: V, o: V, d: V, N: number, M: number): V {
  const t = leave(room, o, d), P0 = project(room, o), P1 = project(room, [o[0] + d[0] * t, o[1] + d[1] * t, d[2] * t]), P = (k: number): V => [P0[0] + (P1[0] - P0[0]) * k, P0[1] + (P1[1] - P0[1]) * k, P0[2] + (P1[2] - P0[2]) * k], back = (a: number, b: number) => EYE_Z * (1 / a - 1 / b);
  const solid = (l: Layer, u: number, v: number) => 0.03 + Math.min(1.5, l.thick[Math.min(l.n - 1, Math.max(0, Math.floor((1 - v) * l.n))) * l.n + Math.min(l.n - 1, Math.max(0, Math.floor(u * l.n)))]!);
  const hit = (l: Layer, a: number, b: number): V | undefined => { for (let i = 0; i < 5; i++) { const m = (a + b) / 2, p = P(m); count.reads++; if (p[2] < near(l, p[0], p[1]) - 0.0015) b = m; else a = m; } const p = P(b); count.reads++; return back(p[2], near(l, p[0], p[1])) < solid(l, p[0], p[1]) ? colour(l, p[0], p[1]) : undefined; };
  count.rays++; const len = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]) * A.n, lv = Math.max(0, Math.ceil(Math.log2(Math.max(1, len / N))) - 1);
  let inA = false, inB = false;
  for (let i = 0; i < N; i++) {
    const a = i / N, b = (i + 1) / N, m = P((a + b) / 2), e = P(b); count.reads++; if (e[2] > Math.max(near(A, m[0], m[1], lv), near(B, m[0], m[1], lv - Math.log2(A.n / B.n))) - 0.002) { inA = inB = false; continue; }
    for (let j = 1, was = a; j <= M; j++) {
      // from in front of a surface to behind it: crossed, or only passed behind its edge; hit() looks closer. Behind it already: inside the thing?
      const s = a + ((b - a) * j) / M, p = P(s), wa = near(A, p[0], p[1]), wb = near(B, p[0], p[1]), nowA = p[2] < wa - 0.002, nowB = p[2] < wb - 0.002, slack = back(p[2], P(was)[2]); count.reads++;
      if (nowA) { if (inA) { if (back(p[2], wa) < solid(A, p[0], p[1]) + slack) return colour(A, p[0], p[1]); } else { const c = hit(A, was, s); if (c) return c; } }
      if (nowB) { if (inB) { if (back(p[2], wb) < solid(B, p[0], p[1]) + slack) return colour(B, p[0], p[1]); } else { const c = hit(B, was, s); if (c) return c; } }
      inA = nowA; inB = nowB; was = s;
    }
  }
  const e = P1, flat = (l: Layer) => Math.abs(back(e[2], near(l, e[0], e[1]))) < 0.1; return colour(flat(A) ? A : flat(B) ? B : C, e[0], e[1]);
}
/** The old way: everything painted on the walls of the box. */
function plain(A: Layer, room: V, o: V, d: V): V { const t = leave(room, o, d), p = project(room, [o[0] + d[0] * t, o[1] + d[1] * t, d[2] * t]); return colour(A, p[0], p[1]); }

if (import.meta.main) {
  const { pos, f } = flags(), size = Number(f.size ?? 1024), spp = Number(f.spp ?? 200), n1 = Number(f.coarse ?? 8), n2 = Number(f.fine ?? 8), N = 512, tiles: { png: Buffer; w: number }[] = [], W = Number(f.width ?? 7);
  const eyes: V[] = [[-0.35 * W, 1.65, 2.6], [0.2 * W, 1.65, 2.2], [1.35 * W, 1.65, 2.6]], eye: V = [W / 2, EYE_Y, EYE_Z];
  const shots = [{ id: 'a', size, spp, hide: 0, eye }, { id: 'b', size: size / 2, spp, hide: 2, eye }, { id: 'c', size: size / 2, spp, hide: 3, eye }, ...eyes.map((q, i) => ({ id: `e${i}`, size: N, spp, hide: 0, eye: q }))], look = async (name: string, r: { takes: Map<string, Take> }): Promise<void> => {
    const a = r.takes.get('a')!, k = exposure(a.film, size, a.ev), A = layer(a), B = layer(r.takes.get('b')!), C = layer(r.takes.get('c')!, true), room = a.room, w = Math.round((N * room[0]) / room[1]), err = [0, 0]; count.rays = count.reads = 0;
    if (Math.abs(room[0] - W) > 0.01) throw new Error(`${name} is ${room[0]} m wide: pass --width ${room[0]}`);
    for (const [i, from] of eyes.entries()) {
      const T = r.takes.get(`e${i}`)!, truth = denoise(T.film, N, { room, eye: from }), out = [new Float32Array(N * N * 4), new Float32Array(N * N * 4)];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const o: V = [((x + 0.5) / N) * room[0], (1 - (y + 0.5) / N) * room[1], 0], q: V = [o[0] - from[0], o[1] - from[1], -from[2]], l = Math.hypot(...q), d: V = [q[0] / l, q[1] / l, q[2] / l], i4 = (y * N + x) * 4, c = relief(A, B, C, room, o, d, n1, n2), b = plain(A, room, o, d);
        for (let m = 0; m < 3; m++) { out[0]![i4 + m] = c[m]!; out[1]![i4 + m] = b[m]!; }
      }
      const T8 = develop(truth, N, k), pics = [T8, ...out.map((q) => develop(q, N, k))]; pics.slice(1).forEach((p, q) => { let s = 0; for (let m = 0; m < p.length; m++) s += Math.abs(p[m]! - T8[m]!); err[q]! += s / p.length / eyes.length; });
      for (const p of pics) tiles.push({ w, png: await sharp(p, { raw: { width: N, height: N, channels: 3 } }).resize(w, N, { fit: 'fill' }).png().toBuffer() });
    }
    console.log(`${name}: mean difference to the truth ${err[0]!.toFixed(1)} with depth, ${err[1]!.toFixed(1)} without (of 255); ${(count.reads / count.rays).toFixed(1)} depth reads per pixel`);
  };
  // --keep dir: the films stay there, and a second run with the same folder starts from them, without the graphics chip
  const dir = f.keep && resolve(f.keep), has = (n: string) => dir && existsSync(join(dir, `${n}.json`));
  for (const n of pos.filter(has)) { const l = JSON.parse(readFileSync(join(dir!, `${n}.json`), 'utf8')) as Take[], takes = new Map<string, Take>(); for (const t of l) takes.set(t.id, { ...t, film: new Float32Array(await Bun.file(join(dir!, `${n}.${t.id}.f32`)).arrayBuffer()) }); await look(n, { takes }); }
  const rest = pos.filter((n) => !has(n)); if (rest.length) await renderRooms(rest, { shots, done: async (n, r) => { if (dir) { for (const t of r.takes.values()) await Bun.write(join(dir, `${n}.${t.id}.f32`), new Uint8Array(t.film.buffer, t.film.byteOffset, t.film.byteLength)); await Bun.write(join(dir, `${n}.json`), JSON.stringify([...r.takes.values()].map(({ film, ...i }) => (void film, i)))); } await look(n, r); } });
  if (f.sheet) { const cw = Math.max(...tiles.map((t) => t.w)) + 4, rows = Math.ceil(tiles.length / 3); await sharp({ create: { width: 3 * cw, height: rows * (N + 4), channels: 3, background: '#181818' } }).composite(tiles.map((t, i) => ({ input: t.png, left: (i % 3) * cw + 2, top: Math.floor(i / 3) * (N + 4) + 2 }))).png().toFile(resolve(f.sheet)); console.log('wrote', resolve(f.sheet)); }
}
