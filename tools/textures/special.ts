/** Layers that need more than grading: re-laid pavers and planks, crossed cracks, composed snow. */
import { rng } from '../../src/core/geo.ts';
import type { TexName } from '../../src/core/materials.ts';
import { blur, clamp, integrate, mean, plane, resize, sample, slopes, tileNoise, type Plane } from './lib/img.ts';
import type { LayerDef, Work } from './pbr.ts';

type Load = (def: LayerDef) => Promise<Work>;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const chans = (w: Work): Plane[] => [{ w: w.c.w, h: w.c.h, d: w.c.r }, { w: w.c.w, h: w.c.h, d: w.c.g }, { w: w.c.w, h: w.c.h, d: w.c.b }, w.nx, w.ny, w.rough, w.h, w.ao];
const pack = (p: Plane[]): Work => ({ c: { w: p[0]!.w, h: p[0]!.h, r: p[0]!.d, g: p[1]!.d, b: p[2]!.d }, nx: p[3]!, ny: p[4]!, rough: p[5]!, h: p[6]!, ao: p[7]! });
const NX = 3, NY = 4;

/** Even out slow brightness and hue drift before patches from different places are put side by side. */
function even(w: Work, sigma: number): Work {
  const ch = chans(w), N = w.c.w * w.c.h;
  for (let k = 0; k < 3; k++) { const p = ch[k]!, lo = blur(p, sigma), m = mean(p.d), o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = Math.min(1, p.d[i]! * (m / Math.max(1e-4, lo.d[i]!))); ch[k] = { ...p, d: o }; }
  for (const k of [NX, NY]) { const p = ch[k]!, lo = blur(p, sigma); ch[k] = { ...p, d: p.d.map((v, i) => v - lo.d[i]!) }; }
  return pack(ch);
}

interface Relay { src: number; out: number; phase: number; seed: number; skip: [number, number][]; mossy?: number; tone: (r: () => number) => number }
/**
 * 90° herringbone re-laid stone by stone. In both scans a stone's cell (c, r) satisfies (c − r − phase) mod 4:
 * 0/1 = left/right half of a lying stone, 3/2 = top/bottom half of a standing one. Every slot of a larger field gets
 * a random undamaged stone together with half of its joints, so no repeat and no broken paver survives.
 */
async function herringbone(def: LayerDef, load: Load, o: Relay): Promise<Work> {
  const M = 88, m = 7, r = rng(o.seed), S = M * o.src, D = M * o.out;
  const src = chans(even(await load(def), 260)).map((p) => resize(p, S, S));
  const mod = (a: number, n: number) => ((a % n) + n) % n;
  const lying: [number, number][] = [], standing: [number, number][] = [];
  const cells: { c: number; r: number; v: boolean; g: number }[] = [];
  for (let y = 0; y < o.src; y++) for (let x = 0; x < o.src; x++) {
    const p = mod(x - y - o.phase, 4), v = p === 3; if (p !== 0 && p !== 3) continue;
    if (o.skip.some(([a, b]) => a === x && b === y)) continue;
    let g = 0, n = 0;
    for (let j = 0; j < (v ? 2 : 1) * M; j += 4) for (let i = 0; i < (v ? 1 : 2) * M; i += 4) { const q = mod(y * M + j, S) * S + mod(x * M + i, S); g += src[1]!.d[q]! - 0.5 * (src[0]!.d[q]! + src[2]!.d[q]!); n++; }
    cells.push({ c: x, r: y, v, g: g / n });
  }
  const cut = o.mossy === undefined ? Infinity : cells.map((c) => c.g).sort((a, b) => a - b)[Math.floor(cells.length * o.mossy)]!;
  for (const c of cells) if (c.g <= cut) (c.v ? standing : lying).push([c.c, c.r]);
  const acc = src.map(() => new Float32Array(D * D)), wt = new Float32Array(D * D);
  let last = -1;
  const odd: [number, number][] = [];
  /** Tones well off the average keep their distance from each other. */
  const toneAt = (x: number, y: number): number => {
    let t = o.tone(r);
    if (Math.abs(Math.log(t)) > 0.16) {
      const far = odd.every(([a, b]) => { const dx = Math.abs(a - x), dy = Math.abs(b - y); return Math.hypot(Math.min(dx, o.out - dx), Math.min(dy, o.out - dy)) > 3.4; });
      if (far) odd.push([x, y]); else t = Math.exp((r() - 0.5) * 0.2);
    }
    return t;
  };
  for (let y = 0; y < o.out; y++) for (let x = 0; x < o.out; x++) {
    const p = mod(x - y - o.phase, 4), v = p === 3; if (p !== 0 && p !== 3) continue;
    const list = v ? standing : lying; let k = Math.floor(r() * list.length); if (k === last) k = (k + 1) % list.length; last = k;
    const [sx, sy] = list[k]!, w = (v ? 1 : 2) * M, h = (v ? 2 : 1) * M, fx = r() < 0.5, fy = r() < 0.5, tone = toneAt(x, y), warm = 1 + (r() - 0.5) * 0.05;
    for (let j = -m; j < h + m; j++) for (let i = -m; i < w + m; i++) {
      const dx = Math.min(i + 0.5, w - i - 0.5), dy = Math.min(j + 0.5, h - j - 0.5);
      const a = smooth(-m, m, dx) * smooth(-m, m, dy); if (a <= 0) continue;
      const q = mod(y * M + j, D) * D + mod(x * M + i, D), s = mod(sy * M + (fy ? h - 1 - j : j), S) * S + mod(sx * M + (fx ? w - 1 - i : i), S);
      const face = smooth(3, 8, Math.min(dx, dy)), t = 1 + (tone - 1) * face;
      wt[q]! += a;
      for (let c = 0; c < src.length; c++) {
        let u = src[c]!.d[s]!;
        if (c < 3) u *= t * (c === 0 ? warm : c === 2 ? 2 - warm : 1); else if (c === NX && fx) u = -u; else if (c === NY && fy) u = -u;
        acc[c]![q]! += u * a;
      }
    }
  }
  for (const a of acc) for (let i = 0; i < wt.length; i++) a[i]! /= wt[i]!;
  return pack(acc.map((d) => ({ w: D, h: D, d })));
}

/** Boardwalk: every board of the scan becomes a strip that can be shifted and turned; boards butt on joists and are screwed down. */
async function planks(def: LayerDef, load: Load): Promise<Work> {
  const w = even(await load(def), 420), S = w.c.w, src = chans(w), r = rng(4711);
  const col = new Float32Array(S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) col[x]! += src[1]!.d[y * S + x]! / S;
  const c1 = blur({ w: S, h: 1, d: col }, 3).d, avg = mean(c1), gaps: number[] = [];
  for (let x = 0; x < S; x++) { let low = c1[x]! < avg * 0.45; for (let k = -40; low && k <= 40; k++) if (c1[(x + k + S) % S]! < c1[x]! || (k < 0 && c1[(x + k + S) % S]! === c1[x]!)) low = false; if (low) gaps.push(x); }
  if (gaps.length < 6) throw new Error(`planks: found only ${gaps.length} gaps`);
  const strips = gaps.map((g, i) => ({ x: g, w: (gaps[(i + 1) % gaps.length]! - g + S) % S || S }));
  // 2 m of deck at 1 px/mm-ish; 18 boards, boards 2 m long, joists every 0.4 m
  const D = 2048, mm = D / 2000, B = 18, pick: number[] = [];
  for (let i = 0; i < B; i++) { let k = Math.floor(r() * strips.length); while (k === pick[i - 1] || k === pick[i - 2] || (i === B - 1 && k === pick[0])) k = (k + 1) % strips.length; pick.push(k); }
  const tot = pick.reduce((a, k) => a + strips[k]!.w, 0), out = src.map(() => new Float32Array(D * D)), wt = new Float32Array(D * D), m = 3;
  let x0 = 0;
  const boards: { x: number; w: number; joint: number }[] = [];
  let prev = -1;
  for (let b = 0; b < B; b++) {
    const st = strips[pick[b]!]!, bw = (st.w / tot) * D, off = r() * S, fx = r() < 0.5, fy = r() < 0.5, tone = Math.exp((r() - 0.5) * 0.34), warm = 1 + (r() - 0.5) * 0.08;
    let j = Math.floor(r() * 5); while (j === prev || (b === B - 1 && j === boards[0]!.joint)) j = (j + 1) % 5; prev = j;
    boards.push({ x: x0, w: bw, joint: j });
    const jy = (j + 0.5) * 400 * mm;
    for (let x = Math.floor(x0 - m); x <= x0 + bw + m; x++) {
      const u = (x + 0.5 - x0) / bw, dx = Math.min(x + 0.5 - x0, x0 + bw - x - 0.5), a = smooth(-m, m, dx); if (a <= 0) continue;
      const sx = st.x + (fx ? 1 - u : u) * st.w;
      for (let y = 0; y < D; y++) {
        // mirrored at the joint, so the 1 m scan fills a 2 m board without a seam
        const t = (((y + 0.5 - jy) % D) + D) % D, k = t < D / 2 ? t : D - t, sy = off + (fy ? -k : k) * (S / 1000 / mm), q = y * D + ((x % D) + D) % D;
        const mir = (t < D / 2) === fy;
        wt[q]! += a;
        for (let c = 0; c < src.length; c++) { let v = sample(src[c]!, sx, sy); if (c < 3) v *= tone * (c === 0 ? warm : c === 2 ? 2 - warm : 1); else if (c === NX && fx) v = -v; else if (c === NY && mir) v = -v; out[c]![q]! += v * a; }
      }
    }
    x0 += bw;
  }
  for (const o of out) for (let i = 0; i < wt.length; i++) o[i]! /= wt[i]!;
  // butt joints and screw heads, as a small height field that is folded into colour, normal and occlusion
  const cut = plane(D, D);
  const dent = (cx: number, cy: number, rad: number, depth: number) => { for (let j = -rad - 2; j <= rad + 2; j++) for (let i = -rad - 2; i <= rad + 2; i++) { const d = Math.hypot(i, j), q = ((Math.round(cy + j) % D) + D) % D * D + ((Math.round(cx + i) % D) + D) % D; cut.d[q] = Math.max(cut.d[q]!, depth * (1 - smooth(rad - 1.2, rad + 1.2, d))); } };
  for (const b of boards) {
    const jy = (b.joint + 0.5) * 400 * mm;
    for (let x = Math.ceil(b.x + 3); x < b.x + b.w - 3; x++) for (let k = -4; k <= 4; k++) { const q = (((Math.round(jy) + k) % D) + D) % D * D + (x % D); cut.d[q] = Math.max(cut.d[q]!, 1 - smooth(1.2, 3.4, Math.abs(k))); }
    for (let j = 0; j < 5; j++) for (const e of [22, b.w - 22]) for (const s of j === b.joint ? [-16, 16] : [0]) dent(b.x + e + (r() - 0.5) * 5, (j + 0.5) * 400 * mm + s + (r() - 0.5) * 6, 3.6, 0.55);
  }
  const soft = blur(cut, 0.9), halo = blur(cut, 5), sl = slopes({ w: D, h: D, d: soft.d.map((v) => -v * 2.2) }), hm = mean(out[6]!);
  for (let i = 0; i < D * D; i++) {
    const k = clamp(soft.d[i]! * 1.15), f = 1 - 0.86 * k - 0.25 * Math.min(1, halo.d[i]! * 2) * (1 - k);
    for (let c = 0; c < 3; c++) out[c]![i]! *= f;
    out[NX]![i] = out[NX]![i]! * (1 - k) + sl.nx.d[i]!; out[NY]![i] = out[NY]![i]! * (1 - k) + sl.ny.d[i]!;
    out[6]![i]! -= k * hm * 0.8; out[7]![i]! *= 1 - 0.6 * k;
  }
  return pack(out.map((d) => ({ w: D, h: D, d })));
}

/** Two quarter turns of the same cracked asphalt blended in patches, so cracks run both ways and end instead of repeating as long lines. */
async function crossedCracks(def: LayerDef, load: Load): Promise<Work> {
  const full = chans(even(await load(def), 150)), S = full[0]!.w, wob = tileNoise(S, S, 9, 40);
  // the scan's one wide crack (x ≈ 0.12) is patched with sound asphalt from x + 0.13, except for a tapering half metre
  const a = full.map((p) => { const o = plane(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, u = x / S, v = y / S, n = wob.d[i]! * 0.02, band = smooth(0.055, 0.075, u + n) * (1 - smooth(0.165, 0.185, u + n)), keep = smooth(0.28, 0.36, v + n * 2) * (1 - smooth(0.5, 0.6, v + n * 2)), k = band * (1 - keep);
    o.d[i] = p.d[i]! * (1 - k) + p.d[y * S + ((x + Math.round(0.13 * S)) % S)]! * k;
  } return o; });
  const turn = (p: Plane[], ox: number, oy: number, mirror: boolean): Plane[] => {
    const t = p.map((q) => { const o = plane(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const X = mirror ? S - 1 - x : x; o.d[y * S + x] = q.d[((X + oy) % S) * S + ((S - 1 - y + ox) % S)]!; } return o; });
    // new (x, y_image) = old (…): image-space vector turns with the picture; OpenGL y is minus image y
    const nx = plane(S, S), ny = plane(S, S);
    for (let i = 0; i < S * S; i++) { const vx = t[NX]!.d[i]!, vy = -t[NY]!.d[i]!; nx.d[i] = mirror ? -vy : vy; ny.d[i] = vx; }
    t[NX] = nx; t[NY] = ny; return t;
  };
  const b = turn(a, 700, 260, false), c = turn(a, 1400, 1100, true), n1 = tileNoise(S, S, 4, 77), n2 = tileNoise(S, S, 5, 12), n3 = tileNoise(S, S, 48, 5);
  const o = a.map(() => plane(S, S));
  for (let i = 0; i < S * S; i++) {
    const j = n3.d[i]! * 0.05, u = smooth(-0.04, 0.04, n1.d[i]! + 0.06 + j), v = smooth(-0.04, 0.04, n2.d[i]! + j);
    for (let k = 0; k < a.length; k++) o[k]!.d[i] = a[k]!.d[i]! * (1 - u) + (b[k]!.d[i]! * v + c[k]!.d[i]! * (1 - v)) * u;
  }
  return pack(o);
}

/** Fine grain of a real snow scan (two orientations) over soft wind-blown undulation. */
async function snow(def: LayerDef, load: Load): Promise<Work> {
  const s = even(await load(def), 60), a = chans(s), S = a[0]!.w, r2 = a.map((p) => resize(p, S / 2, S / 2)), H = S / 2, o = a.map(() => plane(S, S));
  const m = tileNoise(S, S, 7, 31);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, p = (y % H) * H + (x % H), q = ((x + 300) % H) * H + ((H - 1 - (y % H) + 170) % H), k = smooth(-0.12, 0.12, m.d[i]!);
    for (let c = 0; c < a.length; c++) o[c]!.d[i] = r2[c]!.d[p]! * (1 - k) + r2[c]!.d[q]! * k;
    o[NX]!.d[i] = r2[NX]!.d[p]! * (1 - k) - r2[NY]!.d[q]! * k; o[NY]!.d[i] = r2[NY]!.d[p]! * (1 - k) + r2[NX]!.d[q]! * k;
  }
  const h = plane(S, S);
  for (const [cells, amp, seed] of [[4, 11, 3], [7, 8, 9], [15, 3.4, 21], [31, 1.5, 8], [67, 0.6, 14]] as const) { const t = tileNoise(S, S, cells, seed); for (let i = 0; i < h.d.length; i++) h.d[i]! += t.d[i]! * amp; }
  const u = slopes(h, 0.62), b = blur(h, 24);
  for (let i = 0; i < S * S; i++) {
    o[NX]!.d[i] = o[NX]!.d[i]! * 0.95 + u.nx.d[i]!; o[NY]!.d[i] = o[NY]!.d[i]! * 0.95 + u.ny.d[i]!;
    // hollows a touch bluer and darker, crests cleaner
    const v = clamp(0.5 + (h.d[i]! - b.d[i]!) * 0.05), k = 0.965 + 0.035 * v;
    o[0]!.d[i]! *= k * k; o[1]!.d[i]! *= k; o[2]!.d[i]! *= 0.5 + 0.5 * k;
  }
  o[6] = integrate(resize(o[NX]!, 1024, 1024), resize(o[NY]!, 1024, 1024));
  o[6] = resize(o[6]!, S, S);
  return pack(o);
}

/** Verdigris seen from the street is mostly even, with darker rain streaks running down the sheet. */
async function copper(def: LayerDef, load: Load): Promise<Work> {
  const w = even(await load(def), 70), S = w.c.w, o = chans(w);
  const a = tileNoise(S, S, 64, 7), b = tileNoise(S, S, 24, 3), c = tileNoise(S, S, 3, 11);
  // noise read along a slow closed path in y: long vertical streaks that still wrap at the tile edge
  const pull = (n: Plane, x: number, y: number, k: number) => n.d[Math.min(S - 1, Math.floor((Math.sin((y / S) * Math.PI * 2) * 0.5 + 0.5) * k * S)) * S + x]!;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, k = 0.6 * pull(a, x, y, 0.03) + 0.8 * pull(b, x, y, 0.06) * (0.6 + c.d[i]!), d = Math.exp(-0.26 * Math.max(0, k) - 0.1 * Math.min(0, k)), p = Math.max(0, k);
    o[0]!.d[i]! *= d * (1 + 0.12 * p); o[1]!.d[i]! *= d; o[2]!.d[i]! *= d * (1 - 0.06 * p);
  }
  return pack(o);
}

export const CUSTOM: Partial<Record<TexName, (def: LayerDef, load: Load) => Promise<Work>>> = {
  asphalt_worn: crossedCracks,
  wood_planks: planks,
  snow,
  copper_patina: copper,
  // broken, cracked, holed or littered stones of the scan are left out; the mossiest third too
  pavers_brick: (d, l) => herringbone(d, l, { src: 16, out: 24, phase: 1, seed: 8, mossy: 0.68, tone: (r) => Math.exp((r() - 0.5) * 0.16),
    skip: [[1, 8], [5, 8], [6, 6], [11, 14], [14, 10], [2, 10], [13, 12], [10, 2], [9, 1], [13, 13], [6, 10], [15, 9], [12, 12], [8, 8], [14, 9]] }),
  // flamed granite: mostly mid grey, every eighth stone charcoal, a few pale ones
  pavers_granite: (d, l) => herringbone(d, l, { src: 12, out: 24, phase: 3, seed: 19, skip: [[7, 0]], tone: (r) => { const u = r(), e = Math.exp((r() - 0.5) * 0.2); return e * (u < 0.22 ? 0.72 : u < 0.3 ? 1.2 : 1); } }),
};
