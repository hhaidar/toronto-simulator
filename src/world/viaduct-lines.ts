/**
 * What the shaders have to know about the expressway to let it age where it really does: where the middle of every elevated road runs, how its lanes lie, and where a bent stands below it,
 * since there the deck has its joint, and through the joint comes the water that stains everything underneath. Laid out like the centrelines of the streets (`Seg` in wgsl/road.wgsl), in a
 * list of cells of its own, so that the streets below pay nothing for it. `deckAt` in road.wgsl reads it.
 */
import type { StreetsFile } from '../shared/city-types.ts';
import { SHEET, SHEETS } from '../shared/sheets.ts';
import { VALLEY } from '../shared/valley.ts';

/** From west to east what was built anew: Dufferin to Strachan in 2024 and 2025, Jarvis to Cherry Street in 2019 to 2021. Everything between is from the early sixties, patched ever since. */
const REBUILT_THERE: readonly (readonly [from: number, to: number])[] = [[-3860, -2575], [735, 1960]];
/** The same in the metres of this map; they were written down in those of downtown. */
export const REBUILT = REBUILT_THERE.map(([a, b]): readonly [number, number] => (SHEET.id === 'valley' ? [a - SHEETS.toronto.parts[1]!.dx, b - SHEETS.toronto.parts[1]!.dx] : [a, b]));
/** Materials that wgsl/piers.wgsl draws: bents, and the barrier between the directions. In the table of materials (mats.ts) they say so by PIER - their index. */
const PIERS = ['road.bent', 'road.barrier'];
export const PIER = -200;
export const pierIndex = (name: string): number => PIERS.indexOf(name);
/** Metres from the road down to the underside of its girders, as in ramps.ts and tools/data/viaduct.ts. */
const THICK = 1.7;
/** Lowest height that the seven bits can tell, metres; steps of a quarter. */
const deepest = (valley: boolean): number => (valley ? 52 : 8); export const DEEPEST = deepest(VALLEY);
/** Such steps to a metre. */
const steps = (valley: boolean): number => (valley ? 2 : 4), STEPS = steps(VALLEY);

export interface DeckLine { a: [number, number]; b: [number, number]; t0: number; half: number; info: number; len: number; /** from how far away it is still wanted */ reach: number }

const u32 = (v: number): number => v >>> 0;
/** The same numbers as in wgsl/common.wgsl. */
const pcg = (v: number): number => { const s = u32(Math.imul(v, 747796405) + 2891336453), w = Math.imul((s >>> ((s >>> 28) + 4)) ^ s, 277803737) >>> 0; return u32((w >>> 22) ^ w); };
const hash1 = (h: number, k: number): number => (pcg(u32(h + Math.imul(k, 0x9e3779b9))) >>> 8) / 16777216;
/** A number for a piece of road whose asphalt is that old: `asphalt` asks hash1(id + 17, 3) for its age. */
function idOf(age: number, seed: number): number { let best = 1, off = 9; for (let i = 0; i < 400; i++) { const id = pcg(seed * 977 + i) & 0xffff, d = Math.abs(hash1(id + 17, 3) - age); if (d < off) { off = d; best = id; } if (off < 0.02) break; } return best; }
const heightBits = (y: number): number => Math.max(0, Math.min(127, Math.round((y + DEEPEST) * STEPS))) << 9;
/** The parkway from the photographs of 2024 to 2026: full of tar between Queen Street and the viaduct at Bloor Street, much better kept from there to the north. */
const parkwayAge = (z: number, r: number): number => 0.30 + 0.12 * r + 0.46 * Math.min(1, Math.max(0, (z - 700) / 1500));
export const isRebuilt = (x: number): boolean => REBUILT.some(([a, b]) => x > a && x < b);

/** The points a line needs to stay within 4 cm of where it was drawn, and its height within 5 cm: the map has one every six metres, and every piece is work for each pixel nearby. */
function fewer(p: readonly number[], y: readonly number[]): { p: number[]; y: number[] } {
  const n = p.length / 2, q = [p[0]!, p[1]!], h = [y[0]!]; let from = 0;
  const fits = (to: number): boolean => { const ax = p[from * 2]!, az = p[from * 2 + 1]!, dx = p[to * 2]! - ax, dz = p[to * 2 + 1]! - az, L = Math.hypot(dx, dz); if (L > 64 || L < 1e-6) return false;
    for (let i = from + 1; i < to; i++) { const x = p[i * 2]! - ax, z = p[i * 2 + 1]! - az, t = (x * dx + z * dz) / (L * L); if (t < 0 || t > 1 || Math.abs(x * dz - z * dx) / L > 0.04 || Math.abs(y[from]! + (y[to]! - y[from]!) * t - y[i]!) > 0.05) return false; } return true; };
  for (let i = 2; i < n; i++) if (!fits(i)) { from = i - 1; q.push(p[from * 2]!, p[from * 2 + 1]!); h.push(y[from]!); }
  if (n > 1) { q.push(p[n * 2 - 2]!, p[n * 2 - 1]!); h.push(y[n - 1]!); } return { p: q, y: h };
}
/** The strip of land with the expressway on it, in cells of its own: finer than those of the streets, since every line in a cell is work for each pixel in it. */
const gridOf = (valley: boolean): { x: number; z: number; cell: number; w: number; h: number } => { const v = SHEETS.valley; return valley ? { x: v.minX, z: v.minZ, cell: 16, w: (v.maxX - v.minX) / 16, h: (v.maxZ - v.minZ) / 16 } : { x: -4208, z: 264, cell: 8, w: 708, h: 56 }; };
export const DECK_GRID = gridOf(VALLEY);
/** Does a square cell with its middle at (x, z) hold anything that asks for this line? The shader takes what lies beside it up to `reach`, and a little past its ends (deckAt). */
function wanted(l: DeckLine, x: number, z: number, cell: number): boolean {
  const dx = l.b[0] - l.a[0], dz = l.b[1] - l.a[1], n = Math.hypot(dx, dz) || 1, ux = dx / n, uz = dz / n, px = x - l.a[0], pz = z - l.a[1], half = (cell / 2) * (Math.abs(ux) + Math.abs(uz)) + 0.1, past = l.info & 1 ? 0 : 0.4 + 0.22 * l.reach, t = px * ux + pz * uz;
  return Math.abs(pz * ux - px * uz) < l.reach + half && t > -past - half && t < n + past + half;
}

export function deckLines(s: StreetsFile): DeckLine[] {
  const out: DeckLine[] = [], bents = (s.bents ?? []) as [number, number, number, number, number, number, number, ...number[]][];
  // ---- joints: one across the deck above every bent, always seen from the same side
  const joints = bents.map(([x, z, nx, nz, top, b0, b1], i) => {
    const p: [number, number] = [x + nx * (b0 - 1.4), z + nz * (b0 - 1.4)], q: [number, number] = [x + nx * (b1 + 1.4), z + nz * (b1 + 1.4)], turned = Math.abs(nz) > 0.05 ? nz > 0 : nx < 0;
    return { a: turned ? q : p, b: turned ? p : q, y: top + THICK, info: (1 | heightBits(top + THICK) | ((i & 0xffff) << 16)) >>> 0 };
  });
  for (const j of joints) out.push({ a: j.a, b: j.b, t0: 0, half: 0, info: j.info, len: 0, reach: 13 });
  // ---- roads, in pieces that end where the height changes or where somebody has laid new asphalt: that is always at a joint
  s.edges.forEach((e, ei) => {
    if (!e.elev || e.cls === 'pedestrian') return; const { p, y: elev } = fewer(e.pts, e.elev), n = p.length / 2, at: number[] = [0]; for (let i = 1; i < n; i++) at.push(at[i - 1]! + Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!));
    const L = at[n - 1]!, crossed: number[] = [];
    for (let i = 1; i < n; i++) for (const j of joints) {
      const ax = p[i * 2 - 2]!, az = p[i * 2 - 1]!, dx = p[i * 2]! - ax, dz = p[i * 2 + 1]! - az, ex = j.b[0] - j.a[0], ez = j.b[1] - j.a[1], det = dx * ez - dz * ex; if (Math.abs(det) < 1e-6 || Math.abs(j.a[0] - ax) > 60 || Math.abs(j.a[1] - az) > 60) continue;
      const t = ((j.a[0] - ax) * ez - (j.a[1] - az) * ex) / det, u = ((j.a[0] - ax) * dz - (j.a[1] - az) * dx) / det; if (t < 0 || t >= 1 || u < 0 || u > 1 || Math.abs(elev[i - 1]! + (elev[i]! - elev[i - 1]!) * t - j.y) > 1.2) continue; crossed.push(at[i - 1]! + (at[i]! - at[i - 1]!) * t);
    }
    crossed.sort((a, b) => a - b); const ends: number[] = []; let last = 0, h = pcg(ei * 31 + 7);
    const wants = (): number => { h = pcg(h); return (VALLEY ? 4 : 1) * (55 + 110 * (h / 2 ** 32)); }; let want = wants();
    for (const t of crossed.length ? crossed : Array.from({ length: Math.floor(L / 90) }, (_, i) => (i + 1) * 90)) if (t - last > want && L - t > 25) { ends.push(t); last = t; want = wants(); }
    ends.push(L); let k = 0; const ageOf = (x: number, z: number): number => { h = pcg(h); const r = h / 2 ** 32; h = pcg(h); const q = h / 2 ** 32; return VALLEY && !(isRebuilt(x) && z > 4500) ? parkwayAge(z, r) : isRebuilt(x) ? 0.02 + 0.2 * r : q < 0.2 ? 0.12 + 0.2 * r : 0.5 + 0.48 * r; };
    let id = idOf(ageOf(p[0]!, p[1]!), ei * 64 + k);
    for (let i = 1; i < n; i++) {
      const cut = [at[i - 1]!, ...ends.filter((t) => t > at[i - 1]! + 0.05 && t < at[i]! - 0.05), at[i]!], steep = Math.abs(elev[i]! - elev[i - 1]!), all: number[] = []; for (let q = 1; q < cut.length; q++) { const m = Math.max(1, Math.ceil(((cut[q]! - cut[q - 1]!) / Math.max(0.01, at[i]! - at[i - 1]!)) * steep)); for (let r = 0; r < m; r++) all.push(cut[q - 1]! + ((cut[q]! - cut[q - 1]!) * r) / m); } all.push(at[i]!);
      const span = Math.max(0.01, at[i]! - at[i - 1]!), spot = (t: number): [number, number, number] => { const f = (t - at[i - 1]!) / span; return [p[i * 2 - 2]! + (p[i * 2]! - p[i * 2 - 2]!) * f, p[i * 2 - 1]! + (p[i * 2 + 1]! - p[i * 2 - 1]!) * f, elev[i - 1]! + (elev[i]! - elev[i - 1]!) * f]; };
      for (let q = 1; q < all.length; q++) {
        const t0 = all[q - 1]!, t1 = all[q]!; if (t1 - t0 < 1e-3) continue; const [ax, az, ay] = spot(t0), [bx, bz, by] = spot(t1); while (k < ends.length - 1 && t0 >= ends[k]! - 0.06) id = idOf(ageOf(ax, az), ei * 64 + ++k);
        out.push({ a: [ax, az], b: [bx, bz], t0, half: e.width / 2, info: ((Math.min(7, e.fwd) << 1) | (Math.min(7, e.back) << 4) | heightBits((ay + by) / 2) | (id << 16)) >>> 0, len: L, reach: e.width / 2 + 5 });
      }
    }
  });
  return out;
}
/**
 * For every cell the lines (by number) that can be the answer of `deckAt` somewhere in it. Of those that pass by, most lose everywhere against a nearer one at the same height; they are left out.
 * Asked at 25 points, 2 m apart, with so much to spare that no place in between can come out differently.
 */
export function deckCells(lines: readonly DeckLine[]): number[][] {
  const { x: X, z: Z, cell: C, w: W, h: H } = DECK_GRID, near: number[][] = Array.from({ length: W * H }, () => []);
  lines.forEach((l, i) => {
    const r = l.reach * 1.3 + 0.5, lo = (v: number, o: number): number => Math.max(0, Math.floor((v - r - o) / C)), hi = (v: number, o: number, n: number): number => Math.min(n - 1, Math.floor((v + r - o) / C));
    for (let z = lo(Math.min(l.a[1], l.b[1]), Z); z <= hi(Math.max(l.a[1], l.b[1]), Z, H); z++) for (let x = lo(Math.min(l.a[0], l.b[0]), X); x <= hi(Math.max(l.a[0], l.b[0]), X, W); x++) if (wanted(l, X + (x + 0.5) * C, Z + (z + 0.5) * C, C)) near[z * W + x]!.push(i);
  });
  const STEP = (1.42 * C) / 8, SPARE = 0.4 * C; // from a point to the farthest place it speaks for; by how much two distances can change on the way there
  return near.map((all, c) => {
    if (all.length < 2) return all; const x0 = X + (c % W) * C, z0 = Z + Math.floor(c / W) * C, keep = new Set<number>(), at = all.map((i) => { const l = lines[i]!, dx = l.b[0] - l.a[0], dz = l.b[1] - l.a[1], n = Math.hypot(dx, dz) || 1; return { i, l, n, ux: dx / n, uz: dz / n, joint: (l.info & 1) === 1, y: ((l.info >>> 9) & 127) * 0.25 }; });
    for (let k = 0; k < 25 && keep.size < all.length; k++) {
      const px = x0 + ((k % 5) * C) / 4, pz = z0 + (Math.floor(k / 5) * C) / 4;
      const here = at.map((q) => { const ax = px - q.l.a[0], az = pz - q.l.a[1], t = ax * q.ux + az * q.uz, s = Math.abs(az * q.ux - ax * q.uz), past = Math.max(-t, t - q.n, 0); return { q, d: q.joint ? s : s - q.l.half + 0.5 * past, may: q.joint ? past < STEP : past < 0.4 + 0.22 * s + 1.3 * STEP && s - q.l.half < 5 + 2 * STEP, sure: t > STEP && t < q.n - STEP && (q.joint || s - q.l.half < 5 - 2 * STEP) }; });
      for (const a of here) if (a.may && !here.some((b) => b.sure && b.q.joint === a.q.joint && Math.abs(b.q.y - a.q.y) < 0.6 && b.d + SPARE < a.d)) keep.add(a.q.i);
    }
    return all.filter((i) => keep.has(i));
  });
}
/** The rebuilt stretches for the shader: 1 where everything is as old as the road, less where it is new. */
export const deckWgsl = (valley: boolean, g = gridOf(valley)): string => `const DECK_LOW = ${deepest(valley).toFixed(1)}; const DECK_STEP = ${(1 / steps(valley)).toFixed(2)}; const DECK_JOINTS = ${!valley}; const PARKWAY = ${valley}; const DECK_AT = vec2f(${g.x.toFixed(1)}, ${g.z.toFixed(1)}); const DECK_CELL = ${g.cell.toFixed(1)}; const DECK_W = ${g.w}; const DECK_H = ${g.h};\n/** How long the salt has had its way with the expressway here, 0 to 1. */\nfn yearsAt(x: f32) -> f32 { var k = 1.0; ${REBUILT.map(([a, b]) => `k = min(k, 1.0 - 0.7 * smoothstep(${a.toFixed(1)}, ${(a + 1).toFixed(1)}, x) * smoothstep(${b.toFixed(1)}, ${(b - 1).toFixed(1)}, x));`).join(' ')} return k; }`;
