/**
 * Does the atlas hold up as interior mapping? Rebuilds rooms behind a window from slanted eye points, with the same maths the
 * façade shader uses, and checks that maths against a room whose geometry is known exactly.
 *   bun tools/textures/interiors/parallax.ts [--cells 0,1,8] [--sheet /abs/out.png] [--atlas /abs/interiors.webp]
 */
import { resolve } from 'node:path';
import sharp from 'sharp';
import { v3, type V3 } from '../../../src/core/geo.ts';
import { flags } from '../../lib/browser.ts';
import { CELLS } from './cells.ts';

const root = resolve(import.meta.dir, '../../..');
type Box = [number, number, number];
export interface Picture { px: Uint8Array | Uint8ClampedArray | Buffer; size: number }

/** Where a ray entering the window at `o` (metres, origin = window centre) leaves the box room, in unit-box coordinates. */
export function hitBox(o: V3, d: V3, room: Box): V3 {
  const a: V3 = [o[0] / room[0], o[1] / room[1], 0], q: V3 = [d[0] / room[0], d[1] / room[1], d[2] / room[2]]; let t = -1 / Math.min(q[2], -1e-6);
  for (const i of [0, 1] as const) if (Math.abs(q[i]) > 1e-9) t = Math.min(t, ((q[i] > 0 ? 0.5 : -0.5) - a[i]) / q[i]); return v3.add(a, v3.scale(q, t));
}
/** Atlas-cell coordinates of a point of the unit box (0..1, v down). Depth cancels out: one picture serves rooms of any depth. */
export const cellUv = (p: V3): [number, number] => [p[0] / (1 - p[2]) + 0.5, 0.5 - p[1] / (1 - p[2])];

function sample(im: Picture, x0: number, y0: number, cell: number, u: number, v: number): V3 {
  const X = Math.min(cell - 1.001, Math.max(0, u * cell - 0.5)), Y = Math.min(cell - 1.001, Math.max(0, v * cell - 0.5)), i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j, o: V3 = [0, 0, 0];
  for (const [a, b, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]] as const) { const k = ((y0 + j + b) * im.size + x0 + i + a) * 3; for (let c = 0; c < 3; c++) { const s = im.px[k + c]! / 255; o[c]! += w * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4); } } return o;
}
const srgb = (v: number) => Math.max(0, Math.min(255, Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))));

/** Picture of one window from an eye point in metres relative to the window centre (z > 0 is the street side). */
export function look(im: Picture, x0: number, y0: number, cell: number, room: Box, eye: V3, w: number, h: number, fov = 60, aim: V3 = [0, 0, -0.6]): Buffer {
  const f = v3.norm(v3.sub(aim, eye)), r = v3.norm(v3.cross(f, [0, 1, 0])), u = v3.cross(r, f), k = Math.tan((fov * Math.PI) / 360), out = Buffer.alloc(w * h * 3), S = 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sum: V3 = [0, 0, 0];
    for (let s = 0; s < S * S; s++) {
      const X = (((x + ((s % S) + 0.5) / S) / w) * 2 - 1) * k * (w / h), Y = (1 - ((y + (Math.floor(s / S) + 0.5) / S) / h) * 2) * k, d = v3.norm(v3.add(f, v3.add(v3.scale(r, X), v3.scale(u, Y))));
      let c: V3 = [0.012, 0.014, 0.018]; if (d[2] < 0) { const t = -eye[2] / d[2], p = v3.add(eye, v3.scale(d, t)), ex = Math.abs(p[0]) - room[0] / 2, ey = Math.abs(p[1]) - room[1] / 2; if (ex < 0 && ey < 0) c = sample(im, x0, y0, cell, ...cellUv(hitBox(p, d, room))); else if (Math.max(ex, ey) < 0.07) c = [0.02, 0.02, 0.022]; else c = [0.055, 0.05, 0.046]; }
      for (let q = 0; q < 3; q++) sum[q]! += c[q]! / (S * S);
    }
    for (let q = 0; q < 3; q++) out[(y * w + x) * 3 + q] = srgb(sum[q]!);
  }
  return out;
}

/** Largest error, in texels of a 1024 cell and in metres on the wall, between the shader maths and true geometry. */
function proof(): { texels: number; metres: number; bend: number } {
  let texels = 0, metres = 0, bend = 0;
  for (const room of [[6.4, 3.7, 7], [3, 2.8, 5], [12, 3.4, 7.5]] as Box[]) for (let i = 0; i < 4000; i++) {
    // a point on a wall of the real room, seen from a random eye point out on the street through the window
    const q = (n: number) => { const s = Math.sin(n * 127.1 + i * 311.7) * 43758.5453; return s - Math.floor(s); }, side = Math.floor(q(1) * 5), a = q(2) - 0.5, b = -q(3), p: V3 = side === 0 ? [a * room[0], (q(4) - 0.5) * room[1], -room[2]] : side < 3 ? [(side === 1 ? -0.5 : 0.5) * room[0], a * room[1], b * room[2]] : [a * room[0], (side === 3 ? -0.5 : 0.5) * room[1], b * room[2]];
    const eye: V3 = [(q(5) - 0.5) * 30, (q(6) - 0.7) * 12, 0.5 + q(7) * 14], d = v3.norm(v3.sub(p, eye)), t = -eye[2] / d[2], w = v3.add(eye, v3.scale(d, t)); if (Math.abs(w[0]) > room[0] / 2 || Math.abs(w[1]) > room[1] / 2) continue;
    // where the picture shows that point: the camera that took it stood `depth` in front of the window on its axis
    const cam: V3 = [0, 0, room[2]], e = v3.sub(p, cam), k = -room[2] / e[2], want = [(e[0] * k) / room[0] + 0.5, 0.5 - (e[1] * k) / room[1]], hit = hitBox(w, d, room), got = cellUv(hit);
    texels = Math.max(texels, Math.abs(got[0] - want[0]!) * 1024, Math.abs(got[1] - want[1]!) * 1024); metres = Math.max(metres, v3.len(v3.sub([hit[0] * room[0], hit[1] * room[1], hit[2] * room[2]], p)));
  }
  // the four long edges of the room must come out as straight lines from any eye point: distance of the middle from the chord
  for (let i = 0; i < 200; i++) { const room: Box = [6.4, 3.7, 7], eye: V3 = [Math.sin(i * 1.7) * 7, Math.cos(i * 2.3) * 2.5, 1.2 + (i % 9)]; for (const sx of [-0.5, 0.5]) for (const sy of [-0.5, 0.5]) { const pr = [0.08, 0.5, 0.92].map((z) => { const p: V3 = [sx * room[0], sy * room[1], -z * room[2]], d = v3.sub(p, eye), s = 1 / -d[2]; return [d[0] * s, d[1] * s]; }), [A, B, Cc] = pr as [number[], number[], number[]], l = Math.hypot(Cc[0]! - A[0]!, Cc[1]! - A[1]!); bend = Math.max(bend, Math.abs((Cc[0]! - A[0]!) * (A[1]! - B[1]!) - (A[0]! - B[0]!) * (Cc[1]! - A[1]!)) / Math.max(1e-6, l)); } }
  return { texels, metres, bend };
}

if (import.meta.main) {
  const { f } = flags(), p = proof(); console.log(`shader maths against true geometry: worst error ${p.texels.toExponential(1)} texels, ${p.metres.toExponential(1)} m; room edges off straight by ${p.bend.toExponential(1)}`);
  // a grid room, painted with the atlas camera, then seen from the side: straight lines must stay straight
  const n = 1024, grid = Buffer.alloc(n * n * 3); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x + 0.5) / n - 0.5, v = 0.5 - (y + 0.5) / n, m = Math.max(Math.abs(u), Math.abs(v)), z = m <= 0.25 ? 1 : 0.5 / m - 1, P: V3 = [u * (1 + z), v * (1 + z), -z], back = m <= 0.25, wall = !back && Math.abs(u) > Math.abs(v), g = (q: number, k: number) => { const t = (q + 10) * k; return Math.abs(t - Math.round(t)) < 0.045; }, line = back ? g(P[0] + 0.5, 6) || g(P[1] + 0.5, 4) : wall ? g(P[2], 7) || g(P[1] + 0.5, 4) : g(P[2], 7) || g(P[0] + 0.5, 6), c = back ? [208, 200, 186] : wall ? (u < 0 ? [186, 92, 70] : [70, 120, 150]) : v < 0 ? [120, 130, 96] : [226, 224, 216]; for (let q = 0; q < 3; q++) grid[(y * n + x) * 3 + q] = line ? 28 : c[q]!; }
  const file = f.atlas ?? resolve(root, 'public/textures/interiors.webp'), at = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true }), atlas: Picture = { px: at.data, size: at.info.width }, meta = (await Bun.file(resolve(root, 'public/textures/interiors.json')).json()) as { cells: { kind: string; depth: number; width?: number; height?: number }[] };
  const eyes: V3[] = [[-7.5, -0.6, 3.2], [-3.4, -0.4, 3.6], [0, -0.3, 4.6], [3.4, -0.4, 3.6], [7.5, -0.6, 3.2], [1.5, -3.6, 4.2]], W = 460, H = 330, rows: { im: Picture; x: number; y: number; room: Box }[] = [{ im: { px: grid, size: n }, x: 0, y: 0, room: [6.4, 3.7, 7] }];
  for (const c of (f.cells ?? '0,1,8,12').split(',').map(Number)) { const m = meta.cells[c]!, s = atlas.size / 4; rows.push({ im: atlas, x: (c % 4) * s, y: Math.floor(c / 4) * s, room: [m.width ?? 6, m.height ?? 3.6, m.depth] }); console.log(`cell ${c}: ${CELLS[c]!.kind}`); }
  const tiles = rows.flatMap((r, j) => eyes.map((e, i) => ({ input: look(r.im, r.x, r.y, r.im.size === n ? n : atlas.size / 4, r.room, e, W, H, 62), raw: { width: W, height: H, channels: 3 as const }, left: i * (W + 4), top: j * (H + 4) })));
  const out = f.sheet ?? resolve(root, 'data/raw/textures/interiors/parallax.png'); await sharp({ create: { width: eyes.length * (W + 4) - 4, height: rows.length * (H + 4) - 4, channels: 3, background: '#000' } }).composite(tiles).png().toFile(out); console.log('wrote', out);
}
