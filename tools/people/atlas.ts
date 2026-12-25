/**
 * One square colour image per person.
 *
 * The source has a 2048² body, head and hair-card sheet. Their UV islands are found in pixel space (so mirrored parts that share
 * texels stay together), given a texel density by importance, packed as bitmasks with 90° turns and resampled in linear light.
 * The head island is additionally warped so the face gets about twice the density of the back of the head.
 */
import type { RawAvatar } from './fbx.ts';
import type { Image } from './tga.ts';

export type PartKind = 'body' | 'hand' | 'shoe' | 'sole' | 'head' | 'scalp' | 'eye' | 'mouth' | 'hair' | 'glasses';
/** Texels per metre at global scale 1; the packer finds the largest global scale that fits. */
const DENSITY: Record<PartKind, number> = { body: 470, hand: 640, shoe: 480, sole: 130, head: 620, scalp: 520, eye: 1500, mouth: 260, hair: 560, glasses: 700 };

export interface Island {
  kind: PartKind; material: number; tris: number[];
  /** source rectangle, pixels of the source sheet */ x0: number; y0: number; w: number; h: number;
  /** source pixels → island pixels before packing */ fx: (x: number) => number; fy: (y: number) => number; ix: (x: number) => number; iy: (y: number) => number;
  /** size in atlas pixels */ aw: number; ah: number;
  px: number; py: number; rot: number;
}

interface Tri2 { m: number; t: number; p: [number, number, number, number, number, number] }

/** Connected pixel regions covered by triangles, per sheet. */
function findIslands(a: RawAvatar, uvPx: Float32Array, sizes: [number, number][], tris: number[]): { material: number; tris: number[] }[] {
  const out: { material: number; tris: number[] }[] = [], G = 1024;
  for (let m = 0; m < sizes.length; m++) {
    const mine = tris.filter((t) => a.material[t] === m);
    if (!mine.length) continue;
    const grid = new Int32Array(G * G).fill(-1), par: number[] = [];
    const find = (x: number): number => { while (par[x] !== x) { par[x] = par[par[x]!]!; x = par[x]!; } return x; };
    const sx = G / sizes[m]![0], sy = G / sizes[m]![1], own = new Map<number, number>();
    for (const t of mine) {
      const q = [0, 1, 2].flatMap((k) => { const v = a.indices[t * 3 + k]!; return [uvPx[v * 2]! * sx, uvPx[v * 2 + 1]! * sy]; }) as Tri2['p'];
      const id = par.length; par.push(id); own.set(t, id);
      cover(q, G, G, 0.1, (o) => { if (grid[o]! < 0) grid[o] = id; else { const r = find(grid[o]!), s = find(id); if (r !== s) par[s] = r; } });
    }
    const groups = new Map<number, number[]>();
    for (const t of mine) { const r = find(own.get(t)!); let g = groups.get(r); if (!g) groups.set(r, (g = [])); g.push(t); }
    for (const g of groups.values()) out.push({ material: m, tris: g });
  }
  return out;
}

/** Calls hit(offset) for every cell whose centre is within `grow` cells of the triangle. */
function cover(p: Tri2['p'], w: number, h: number, grow: number, hit: (o: number) => void): void {
  const [ax, ay, bx, by, cx, cy] = p, s = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax) < 0 ? -1 : 1;
  const e = (x0: number, y0: number, x1: number, y1: number) => { const nx = (y0 - y1) * s, ny = (x1 - x0) * s, l = Math.hypot(nx, ny) || 1; return [nx / l, ny / l, -(nx * x0 + ny * y0) / l]; };
  const E = [e(ax, ay, bx, by), e(bx, by, cx, cy), e(cx, cy, ax, ay)], r = grow + 0.71;
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - r)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx) + r)), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - r)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy) + r));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (E.every((q) => q[0]! * (x + 0.5) + q[1]! * (y + 0.5) + q[2]! >= -r)) hit(y * w + x);
}

/** Monotone map with a density bump: returns [forward, inverse, total length]. `d(x)` is the relative density at x in 0..1. */
function warp(len: number, scale: number, d: (x: number) => number): [(x: number) => number, (x: number) => number, number] {
  const K = 256, acc = new Float64Array(K + 1);
  for (let i = 0; i < K; i++) acc[i + 1] = acc[i]! + (d((i + 0.5) / K) * len * scale) / K;
  const f = (x: number) => { const q = Math.max(0, Math.min(K - 1e-9, (x / len) * K)), i = Math.floor(q); return acc[i]! + (acc[i + 1]! - acc[i]!) * (q - i); };
  const inv = (y: number) => { let lo = 0, hi = K; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (acc[m]! <= y) lo = m; else hi = m; } const s = acc[lo + 1]! - acc[lo]!; return ((lo + (s > 0 ? (y - acc[lo]!) / s : 0)) / K) * len; };
  return [f, inv, acc[K]!];
}

const CELL = 4, GUTTER = 2.5;

interface Mask { w: number; h: number; rows: Uint32Array; words: number }
function maskOf(is: Island, tri: (t: number, k: number) => [number, number], rot: number): Mask {
  const W = is.aw, H = is.ah, turn = (x: number, y: number): [number, number] => (rot === 0 ? [x, y] : rot === 1 ? [H - y, x] : rot === 2 ? [W - x, H - y] : [y, W - x]);
  const cw = Math.ceil((rot & 1 ? H : W) / CELL) + 2, ch = Math.ceil((rot & 1 ? W : H) / CELL) + 2, words = Math.ceil(cw / 32) + 1, rows = new Uint32Array(ch * words);
  for (const t of is.tris) {
    const p = [0, 1, 2].flatMap((k) => { const [x, y] = tri(t, k), q = turn(x, y); return [q[0] / CELL + 1, q[1] / CELL + 1]; }) as Tri2['p'];
    cover(p, cw, ch, GUTTER / CELL, (o) => { const x = o % cw, y = (o / cw) | 0; rows[y * words + (x >> 5)]! |= 1 << (x & 31); });
  }
  return { w: cw, h: ch, rows, words };
}

/** Bottom-left packing of bitmasks into a grid of `N` cells; returns false if something does not fit. */
function pack(items: { is: Island; masks: Mask[] }[], N: number, reserve: number[][]): boolean {
  const words = Math.ceil(N / 32) + 2, grid = new Uint32Array(N * words);
  for (const [rx, ry, rw, rh] of reserve as [number, number, number, number][]) for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) grid[y * words + (x >> 5)]! |= 1 << (x & 31);
  for (const { is, masks } of items) {
    let best = Infinity, bx = 0, by = 0, br = -1;
    masks.forEach((m, r) => {
      if (m.w > N || m.h > N) return;
      for (let y = 0; y <= N - m.h; y++) {
        if ((y + m.h) * 1.0 + y * 0.6 >= best) break;
        for (let x = 0; x <= N - m.w; x++) {
          const s = x & 31, o = x >> 5; let ok = true;
          for (let j = 0; j < m.h && ok; j++) for (let k = 0; k < m.words; k++) {
            const v = m.rows[j * m.words + k]!; if (!v) continue;
            const g = (y + j) * words + o + k;
            if ((grid[g]! & (v << s)) || (s && grid[g + 1]! & (v >>> (32 - s)))) { ok = false; break; }
          }
          if (!ok) continue;
          const c = (y + m.h) + y * 0.6 + x * 0.002;
          if (c < best) { best = c; bx = x; by = y; br = r; }
          break;
        }
      }
    });
    if (br < 0) return false;
    const m = masks[br]!, s = bx & 31, o = bx >> 5;
    for (let j = 0; j < m.h; j++) for (let k = 0; k < m.words; k++) { const v = m.rows[j * m.words + k]!; if (!v) continue; const g = (by + j) * words + o + k; grid[g]! |= v << s; if (s) grid[g + 1]! |= v >>> (32 - s); }
    is.px = (bx + 1) * CELL; is.py = (by + 1) * CELL; is.rot = br;
  }
  return true;
}

export interface AtlasPlan { size: number; islands: Island[]; /** new texture coordinates 0..1, v down */ uvs: Float32Array; scale: number; used: number; /** island index per vertex, and per texel (gutter included, -1 = free; filled by bakeAtlas) */ island: Int16Array; owner: Int16Array }

/** Decides where everything goes. `reserve` = rectangles in atlas pixels kept free (multiples of 4). */
export function planAtlas(a: RawAvatar, images: (Image | null)[], keep: number[], size: number, reserve: number[][], tune: Partial<Record<PartKind, number>> = {}): AtlasPlan {
  const sizes = images.map((m): [number, number] => (m ? [m.width, m.height] : [2048, 2048]));
  const uvPx = new Float32Array(a.vertexCount * 2), vm = new Uint8Array(a.vertexCount);
  for (let t = 0; t < a.material.length; t++) for (let k = 0; k < 3; k++) vm[a.indices[t * 3 + k]!] = a.material[t]!;
  for (let v = 0; v < a.vertexCount; v++) { const [w, h] = sizes[vm[v]!]!; uvPx[v * 2] = Math.max(0, Math.min(1, a.uvs[v * 2]!)) * w; uvPx[v * 2 + 1] = (1 - Math.max(0, Math.min(1, a.uvs[v * 2 + 1]!))) * h; }
  const boneW = (t: number, re: RegExp) => { let s = 0; for (let k = 0; k < 3; k++) { const v = a.indices[t * 3 + k]!; for (let j = 0; j < 4; j++) if (re.test(a.bones[a.joints[v * 4 + j]!]!)) s += a.weights[v * 4 + j]!; } return s / 3; };
  const found = findIslands(a, uvPx, sizes, keep);

  const describe = found.map((f) => {
    let area3 = 0, area2 = 0, ny = 0, yMax = -9, yMin = 9; const c: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    let hand = 0, foot = 0, eye = 0, mouth = 0;
    for (const t of f.tris) {
      const v = [0, 1, 2].map((k) => a.indices[t * 3 + k]!) as [number, number, number], P = v.map((i) => [a.positions[i * 3]!, a.positions[i * 3 + 1]!, a.positions[i * 3 + 2]!]) as [number[], number[], number[]];
      const e1 = P[1].map((x, i) => x - P[0][i]!), e2 = P[2].map((x, i) => x - P[0][i]!), n = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!], A = Math.hypot(...n) / 2;
      const U = v.map((i) => [uvPx[i * 2]!, uvPx[i * 2 + 1]!]) as [number[], number[], number[]];
      area3 += A; area2 += Math.abs((U[1][0]! - U[0][0]!) * (U[2][1]! - U[0][1]!) - (U[1][1]! - U[0][1]!) * (U[2][0]! - U[0][0]!)) / 2; ny += n[1]! / 2;
      for (const u of U) { c[0] = Math.min(c[0], u[0]!); c[1] = Math.min(c[1], u[1]!); c[2] = Math.max(c[2], u[0]!); c[3] = Math.max(c[3], u[1]!); }
      for (const p of P) { yMax = Math.max(yMax, p[1]!); yMin = Math.min(yMin, p[1]!); }
      hand += A * boneW(t, /_(Hand|Finger)/); foot += A * boneW(t, /_(Foot|Toe)/); eye += A * boneW(t, /^[LR]Eye$/); mouth += A * boneW(t, /Tongue|Jaw|Lip|Mouth/);
    }
    const name = a.materials[f.material]!.toLowerCase(), head = name.includes('head');
    let kind: PartKind = 'body';
    if (name.includes('glasses')) kind = 'glasses';
    else if (name.includes('opacity')) kind = 'hair';
    else if (head && eye > area3 * 0.5) kind = 'eye';
    else if (head && f.tris.length > 700) kind = 'head';
    else if (head && mouth > area3 * 0.4 && area3 < 0.03) kind = 'mouth';
    else if (head) kind = 'scalp';
    else if (hand > area3 * 0.5) kind = 'hand';
    else if (foot > area3 * 0.5) kind = -ny > area3 * 0.8 && yMax < 0.06 ? 'sole' : 'shoe';
    return { ...f, kind, area3, area2, box: c, yMin, yMax };
  });

  let best: AtlasPlan | null = null;
  const attempt = (g: number, order: number): AtlasPlan | null => {
    const islands = describe.map((d): Island => {
      const den = DENSITY[d.kind] * (tune[d.kind] ?? 1), s = Math.min(1, (g * den) / Math.sqrt(d.area2 / d.area3)), w = d.box[2] - d.box[0], h = d.box[3] - d.box[1];
      let fx: Island['fx'], fy: Island['fy'], ix: Island['ix'], iy: Island['iy'], aw: number, ah: number;
      if (d.kind === 'head') {
        // the face sits in the middle of a cylindrical unwrap: raise density there, lower it over scalp and nape
        const bump = (x: number, c: number, r: number, lo: number, hi: number) => { const q = Math.max(0, Math.min(1, (Math.abs(x - c) - r) / 0.16)); return hi + (lo - hi) * q * q * (3 - 2 * q); };
        [fx, ix, aw] = warp(w, s, (x) => bump(x, 0.5, 0.13, 0.62, 2.0));
        [fy, iy, ah] = warp(h, s, (y) => bump(y, d.box[1] + y * h > 0 ? 0.42 : 0.42, 0.13, 0.68, 1.7));
      } else { fx = fy = (x) => x * s; ix = iy = (x) => x / s; aw = w * s; ah = h * s; }
      return { kind: d.kind, material: d.material, tris: d.tris, x0: d.box[0], y0: d.box[1], w, h, fx, fy, ix, iy, aw: Math.max(2, aw), ah: Math.max(2, ah), px: 0, py: 0, rot: 0 };
    });
    const items = islands.map((is) => ({ is, masks: [0, 1, 2, 3].map((r) => maskOf(is, (t, k) => { const v = a.indices[t * 3 + k]!; return [is.fx(uvPx[v * 2]! - is.x0), is.fy(uvPx[v * 2 + 1]! - is.y0)]; }, r)) }));
    const key = [(i: Island) => i.aw * i.ah, (i: Island) => Math.max(i.aw, i.ah), (i: Island) => i.aw + i.ah][order]!;
    items.sort((p, q) => key(q.is) - key(p.is));
    if (!pack(items, size / CELL, reserve.map((r) => r.map((v) => v / CELL)))) return null;
    const uvs = new Float32Array(a.vertexCount * 2), island = new Int16Array(a.vertexCount).fill(-1);
    for (const [id, is] of islands.entries()) for (const t of is.tris) for (let k = 0; k < 3; k++) {
      const v = a.indices[t * 3 + k]!, [x, y] = toAtlas(is, is.fx(uvPx[v * 2]! - is.x0), is.fy(uvPx[v * 2 + 1]! - is.y0));
      uvs[v * 2] = x / size; uvs[v * 2 + 1] = y / size; island[v] = id;
    }
    return { size, island, owner: new Int16Array(0), islands, uvs, scale: g, used: islands.reduce((s, i) => s + i.aw * i.ah, 0) / size / size };
  };
  for (let order = 0; order < 3; order++) {
    let lo = best?.scale ?? 0.4, hi = 1.8;
    if (best && !attempt(lo * 1.01, order)) continue;
    for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2, p = attempt(m, order); if (p) { lo = m; if (!best || p.scale > best.scale) best = p; } else hi = m; }
  }
  if (!best) throw new Error('atlas: nothing fits');
  return best;
}

/** Island-local pixels → atlas pixels. */
function toAtlas(is: Island, x: number, y: number): [number, number] {
  const q = is.rot === 0 ? [x, y] : is.rot === 1 ? [is.ah - y, x] : is.rot === 2 ? [is.aw - x, is.ah - y] : [y, is.aw - x];
  return [q[0]! + is.px, q[1]! + is.py];
}
function fromAtlas(is: Island, X: number, Y: number): [number, number] {
  const x = X - is.px, y = Y - is.py;
  return is.rot === 0 ? [x, y] : is.rot === 1 ? [y, is.ah - x] : is.rot === 2 ? [is.aw - x, is.ah - y] : [is.aw - y, x];
}

const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
export const toSrgb = (v: number): number => { const c = v <= 0 ? 0 : v >= 1 ? 1 : v; return Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255); };
export const toLinear = (v: number): number => LIN[v]!;

/** Resamples every island into the atlas. Returns RGBA with colour extended under and beyond the cut-out. */
export function bakeAtlas(a: RawAvatar, plan: AtlasPlan, images: (Image | null)[]): Uint8Array {
  const S = plan.size, acc = new Float32Array(S * S * 4), own = new Int16Array(S * S).fill(-1), hair = new Uint8Array(S * S);
  plan.islands.forEach((is, id) => {
    const im = images[is.material], soft = is.kind === 'hair' || is.kind === 'glasses';
    // dilated footprint in atlas pixels
    const uv = (v: number): [number, number] => [plan.uvs[v * 2]! * S, plan.uvs[v * 2 + 1]! * S];
    for (const t of is.tris) {
      const p = [0, 1, 2].flatMap((k) => uv(a.indices[t * 3 + k]!)) as Tri2['p'];
      cover(p, S, S, GUTTER, (o) => { own[o] = id; if (soft) hair[o] = 1; });
    }
    if (!im) return;
    const W = im.width, H = im.height, D = im.data;
    const x0 = Math.max(0, Math.floor(is.px - 4)), y0 = Math.max(0, Math.floor(is.py - 4)), x1 = Math.min(S, Math.ceil(is.px + (is.rot & 1 ? is.ah : is.aw) + 4)), y1 = Math.min(S, Math.ceil(is.py + (is.rot & 1 ? is.aw : is.ah) + 4));
    for (let Y = y0; Y < y1; Y++) for (let X = x0; X < x1; X++) {
      const o = Y * S + X; if (own[o] !== id) continue;
      const c0 = fromAtlas(is, X, Y), c1 = fromAtlas(is, X + 1, Y + 1);
      const u0 = is.ix(Math.min(c0[0], c1[0])) + is.x0, u1 = is.ix(Math.max(c0[0], c1[0])) + is.x0, v0 = is.iy(Math.min(c0[1], c1[1])) + is.y0, v1 = is.iy(Math.max(c0[1], c1[1])) + is.y0;
      // average a slightly widened footprint (tent-ish), which keeps fabric from aliasing
      const du = Math.max(1, u1 - u0), dv = Math.max(1, v1 - v0), cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, nu = Math.max(2, Math.ceil(du * 1.3)), nv = Math.max(2, Math.ceil(dv * 1.3));
      let r = 0, g = 0, b = 0, al = 0, w = 0, r2 = 0, g2 = 0, b2 = 0;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const tx = (i + 0.5) / nu - 0.5, ty = (j + 0.5) / nv - 0.5, k = (1 - Math.abs(tx) * 1.2) * (1 - Math.abs(ty) * 1.2);
        const sx = Math.max(0, Math.min(W - 1, Math.floor(cu + tx * du * 1.3))), sy = Math.max(0, Math.min(H - 1, Math.floor(cv + ty * dv * 1.3))), q = (sy * W + sx) * 4, A = soft ? D[q + 3]! / 255 : 1;
        r += LIN[D[q]!]! * k * A; g += LIN[D[q + 1]!]! * k * A; b += LIN[D[q + 2]!]! * k * A; al += k * A; w += k;
        r2 += LIN[D[q]!]! * k; g2 += LIN[D[q + 1]!]! * k; b2 += LIN[D[q + 2]!]! * k;
      }
      const has = al > w * 0.02;
      acc[o * 4] = has ? r / al : r2 / w; acc[o * 4 + 1] = has ? g / al : g2 / w; acc[o * 4 + 2] = has ? b / al : b2 / w; acc[o * 4 + 3] = al / w;
    }
  });
  const out = new Uint8Array(S * S * 4), solid = new Uint8Array(S * S);
  for (let o = 0; o < S * S; o++) {
    if (own[o]! < 0) continue;
    for (let k = 0; k < 3; k++) out[o * 4 + k] = toSrgb(acc[o * 4 + k]!);
    const al = acc[o * 4 + 3]!;
    // cut-out: threshold below the mean so that thin strands keep their coverage, with a soft ramp for clean filtering
    out[o * 4 + 3] = hair[o] ? Math.round(Math.max(0, Math.min(1, (al - 0.36) * 2.6 + 0.5)) * 255) : 255;
    solid[o] = hair[o] && al < 0.12 ? 0 : 1; // colour of nearly empty texels comes from the strands next to them
  }
  spread(out, solid, own, S);
  plan.owner = own;
  return out;
}

/** Fills colour of undefined texels from their nearest defined neighbours (breadth first); alpha outside islands copies too. */
function spread(px: Uint8Array, solid: Uint8Array, own: Int16Array, S: number): void {
  let front: number[] = []; const done = solid.slice();
  for (let o = 0; o < S * S; o++) if (solid[o]) { const x = o % S, y = (o / S) | 0; if ((x && !solid[o - 1]) || (x < S - 1 && !solid[o + 1]) || (y && !solid[o - S]) || (y < S - 1 && !solid[o + S])) front.push(o); }
  while (front.length) {
    const next: number[] = [], sum = new Map<number, [number, number, number, number, number]>();
    for (const o of front) {
      const x = o % S, y = (o / S) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const X = x + dx, Y = y + dy, q = Y * S + X; if (X < 0 || Y < 0 || X >= S || Y >= S || done[q]) continue;
        let s = sum.get(q); if (!s) { sum.set(q, (s = [0, 0, 0, 0, 0])); next.push(q); }
        for (let k = 0; k < 4; k++) s[k]! += px[o * 4 + k]!; s[4]++;
      }
    }
    for (const [q, s] of sum) { done[q] = 1; for (let k = 0; k < 3; k++) px[q * 4 + k] = Math.round(s[k]! / s[4]); if (own[q]! < 0) px[q * 4 + 3] = Math.round(s[3]! / s[4]); }
    front = next;
  }
}
