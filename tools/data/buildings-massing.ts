/**
 * From detailed 3-D models to a few clean prisms per building.
 *
 *   1. Paint each model's faces into a height field and keep only what can be seen from above.
 *   2. Split merged rows into separate properties with straight party-wall cuts taken from OpenStreetMap / 2025 parts.
 *   3. In every property find the few roof levels that explain most of its volume, then peel it from the bottom up: whatever
 *      rises out of the middle of a lower roof is stacked on it, whatever shares its outer walls is cut out and starts at the ground.
 */
import type { Face, Model } from './buildings-source.ts';
import type { Look } from './buildings-style.ts';
import { asOuter, bounds, closeGaps, fromRings, inShape, intersect, isSimple, offset, openThin, perimeter, pointSeg, rasterize, ringArea, shapeArea, signedArea, simplifyRing, squareUp, subtract, unionRings, unionShapes, type Grid, type Ring, type Shape } from './buildings-geom.ts';
import { isRaised, type OsmIndex } from './buildings-tags.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import type { Skin } from '../../src/shared/skin.ts';

export interface Block {
  shape: Shape;
  y0: number; y1: number;
  tier: 0 | 1 | 2;
  /** Eaves height is y1 and a pitched roof rises above it to this height; 0 for flat roofs. */ ridge: number;
  /** Index into the OSM building list, -1 when unmapped. */ unit: number;
  /** Blocks with the same number belong to one property. */ prop: number;
  model: string;
  detailed: boolean;
  /** Nothing below: a bridge or a deep overhang. */ hangs: boolean;
  /** Set by `correct` in buildings-repair.ts. Heights before the correction: they keep the block's place in the list. */ was?: { y0: number; y1: number }; /** goes to the end of the list, so that nothing else changes its number */ late?: boolean; /** clothes */ look?: Partial<Look>; /** what a corrected block brings along besides them; an empty name is none */ own?: { name?: string; skin?: Skin; tier?: 0 | 1 | 2 };
}

const C = 0.5;

interface Field { g: Grid; h: Float32Array; low: Float32Array; open: Uint8Array }

/** Height of the topmost and lowest surface in every half-metre cell, and which cells you could walk into at street level. */
function heightField(m: Model): Field {
  const x0 = Math.floor(m.box[0]) - 2, z0 = Math.floor(m.box[1]) - 2, w = Math.ceil((m.box[2] - x0 + 2) / C), h = Math.ceil((m.box[3] - z0 + 2) / C);
  const g: Grid = { x0, z0, c: C, w, h }, H = new Float32Array(w * h), low = new Float32Array(w * h).fill(1e9), wall = new Uint8Array(w * h), open = new Uint8Array(w * h);
  for (const f of m.faces) rasterize(g, f.rings, (k) => {
    const x = x0 + ((k % w) + 0.5) * C, z = z0 + (Math.floor(k / w) + 0.5) * C, y = Math.min(f.hi, Math.max(f.lo, f.a * x + f.b * z + f.c));
    if (y > H[k]!) H[k] = y;
    if (y > 1.8 && y < low[k]!) low[k] = y;
  });
  for (let i = 0; i < m.cut.length; i += 4) { // walls at eye level, drawn thick enough that a flood cannot leak diagonally
    const ax = m.cut[i]!, az = m.cut[i + 1]!, bx = m.cut[i + 2]!, bz = m.cut[i + 3]!, n = Math.max(1, Math.ceil((Math.hypot(bx - ax, bz - az) / C) * 3));
    for (let q = 0; q <= n; q++) {
      const cx = Math.floor((ax + ((bx - ax) * q) / n - x0) / C), cz = Math.floor((az + ((bz - az) * q) / n - z0) / C);
      if (cx >= 0 && cz >= 0 && cx < w && cz < h) wall[cz * w + cx] = 1;
    }
  }
  const stack: number[] = [];
  for (let i = 0; i < w; i++) stack.push(i, (h - 1) * w + i);
  for (let j = 0; j < h; j++) stack.push(j * w, j * w + w - 1);
  while (stack.length) {
    const k = stack.pop()!;
    if (open[k] || wall[k]) continue;
    open[k] = 1;
    const i = k % w;
    if (i > 0) stack.push(k - 1);
    if (i < w - 1) stack.push(k + 1);
    if (k >= w) stack.push(k - w);
    if (k < w * (h - 1)) stack.push(k + w);
  }
  return { g, h: H, low, open };
}

/** The faces you would see from an aircraft, merged into one clean plan per quarter metre of height. */
class Levels {
  private readonly plans: { y: number; shapes: Shape[] }[] = [];
  private readonly memo = new Map<number, Shape[]>();

  constructor(m: Model, f: Field, private readonly rough: boolean) {
    const by = new Map<number, Ring[]>();
    for (const face of m.faces) {
      if (!visible(face, f)) continue;
      const y = Math.round(((face.lo + face.hi) / 2) * 4) / 4, l = by.get(y);
      if (l) l.push(...face.rings); else by.set(y, [...face.rings]);
    }
    for (const [y, rings] of [...by].sort((a, b) => a[0] - b[0])) {
      const simple = rings.every((r) => r.length === 6) || rings.length > 400;
      this.plans.push({ y, shapes: simple ? unionRings(rings) : unionShapes(rings.length === 1 ? fromRings(rings) : fromFaces(m.faces, y, f)) });
    }
  }

  /** Clean plan of everything at or above height t. */
  above(t: number): Shape[] {
    const key = Math.round(t * 4);
    let s = this.memo.get(key);
    if (!s) {
      s = unionShapes(this.plans.filter((p) => p.y >= t).flatMap((p) => p.shapes));
      const high = t > 25;
      s = this.rough
        ? neat(openThin(closeGaps(s, high ? 1 : 0.7), high ? 1.2 : 0.9), high ? 5 : 3, high ? 24 : 12, high ? 13 : 9, 14)
        : neat(openThin(closeGaps(s, 0.3), 0.6), 1.6, 7, 8, 8);
      this.memo.set(key, s);
    }
    return s;
  }
}

const fromFaces = (faces: Face[], y: number, f: Field): Shape[] => faces.filter((q) => Math.round(((q.lo + q.hi) / 2) * 4) / 4 === y && visible(q, f)).flatMap((q) => (q.rings.length === 1 ? [{ outer: asOuter(q.rings[0]!), holes: [] }] : fromRings(q.rings)));

function visible(face: Face, f: Field): boolean {
  if (face.hi < 1.8) return false;
  let hit = false, any = false;
  rasterize(f.g, face.rings, (k) => { any = true; if (!hit && face.hi >= f.h[k]! - 0.2) hit = true; });
  if (any) return hit;
  const r = face.rings[0]!, [x0, z0, x1, z1] = bounds(r), i = Math.floor(((x0 + x1) / 2 - f.g.x0) / C), j = Math.floor(((z0 + z1) / 2 - f.g.z0) / C);
  return i >= 0 && j >= 0 && i < f.g.w && j < f.g.h && face.hi >= f.h[j * f.g.w + i]! - 0.4;
}

/** Straightens outlines and drops crumbs and pinholes. */
export function tidy(s: Shape[], tol: number, minArea: number): Shape[] {
  const out: Shape[] = [];
  for (const q of s) {
    if (ringArea(q.outer) < minArea) continue;
    const outer = simplifyRing(q.outer, tol, Math.max(0.35, tol)), holes = q.holes.filter((h) => ringArea(h) > Math.max(9, minArea / 2)).map((h) => simplifyRing(h, tol, Math.max(0.35, tol)));
    if (outer.length < 6 || signedArea(outer) >= 0) continue;
    if (isSimple(outer)) out.push({ outer, holes: holes.filter((h) => h.length >= 6 && signedArea(h) > 0 && isSimple(h)) });
    else out.push(...fromRings([outer, ...holes]).filter((r) => ringArea(r.outer) >= minArea));
  }
  return out;
}

/** Straightens a plan with right angles kept; `run` is how many metres of wall may ask for one more corner. */
export function neat(s: Shape[], free: number, most: number, run: number, minArea: number): Shape[] {
  return tidy(s, 0.12, minArea).flatMap((q) => {
    const outer = squareUp(q.outer, free, most, 4 + perimeter(q.outer) / run), holes = q.holes.map((h) => squareUp(h, free, most, 4 + perimeter(h) / run));
    return tidy([{ outer, holes }], 0.1, minArea);
  });
}

/** Removes only what rounding left behind, so neighbours stay flush. Subtracting nearly equal outlines leaves hair-thin whiskers along whole walls. */
const polish = (s: Shape[], minArea: number): Shape[] => tidy(openThin(s, 0.16), 0.045, minArea);

// ------------------------------------------------------------------------------------------------------- roof levels

/**
 * Best k flat levels for a set of heights: minimises misplaced volume plus a fixed price per level (dynamic programming over a
 * half-metre histogram). Returns ascending levels with the threshold below each one.
 */
export function roofLevels(h: number[], cellArea: number, price: number, minStep: (y: number) => number): { y: number; from: number }[] {
  if (!h.length) return [];
  const bins = new Map<number, number>();
  for (const v of h) { const b = Math.round(v * 2); bins.set(b, (bins.get(b) ?? 0) + cellArea); }
  const ys = [...bins.keys()].sort((a, b) => a - b), n = ys.length, y = ys.map((b) => b / 2), W = [0], WY = [0];
  for (let i = 0; i < n; i++) { const w = bins.get(ys[i]!)!; W.push(W[i]! + w); WY.push(WY[i]! + w * y[i]!); }
  const median = (a: number, b: number) => { const want = (W[a]! + W[b + 1]!) / 2; let lo = a, hi = b; while (lo < hi) { const m = (lo + hi) >> 1; if (W[m + 1]! >= want) hi = m; else lo = m + 1; } return lo; };
  const cost = (a: number, b: number) => { const m = median(a, b), q = y[m]!; return q * (W[m + 1]! - W[a]!) - (WY[m + 1]! - WY[a]!) + (WY[b + 1]! - WY[m + 1]!) - q * (W[b + 1]! - W[m + 1]!); };
  const best = [0], prev = [-1];
  for (let e = 1; e <= n; e++) {
    let bc = Infinity, bp = 0;
    for (let s = 0; s < e; s++) { const c = best[s]! + cost(s, e - 1) + price; if (c < bc - 1e-9) { bc = c; bp = s; } }
    best.push(bc); prev.push(bp);
  }
  const cuts: [number, number][] = [];
  for (let e = n; e > 0; e = prev[e]!) cuts.unshift([prev[e]!, e - 1]);
  const out = cuts.map(([a, b]) => ({ y: y[median(a, b)]!, w: W[b + 1]! - W[a]!, from: a ? (y[a - 1]! + y[a]!) / 2 : 0 }));
  for (let i = 1; i < out.length;) {
    const p = out[i - 1]!, q = out[i]!;
    if (q.y - p.y >= minStep(q.y)) { i++; continue; }
    out.splice(i - 1, 2, { y: p.w >= q.w ? p.y : q.y, w: p.w + q.w, from: p.from });
    i = Math.max(1, i - 1);
  }
  return out;
}

const cellsIn = (f: Field, s: Shape, take?: (k: number) => boolean): number[] => {
  const v: number[] = [];
  rasterize(f.g, [s.outer, ...s.holes], (k) => { if (f.h[k]! > 1.5 && (!take || take(k))) v.push(f.h[k]!); });
  return v;
};
const median = (v: number[]) => { if (!v.length) return 0; const s = v.slice().sort((a, b) => a - b); return s[s.length >> 1]!; };

/** Share of a shape's outline that runs through the inside of its parent rather than along the parent's own walls. */
function interiorShare(c: Shape, parent: Shape): number {
  const rings = [parent.outer, ...parent.holes];
  let inner = 0, total = 0;
  const o = c.outer, n = o.length;
  for (let i = 0; i < n; i += 2) {
    const ax = o[i]!, az = o[i + 1]!, bx = o[(i + 2) % n]!, bz = o[(i + 3) % n]!, L = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.round(L / 2));
    for (let q = 0; q < k; q++) {
      const x = ax + ((bx - ax) * (q + 0.5)) / k, z = az + ((bz - az) * (q + 0.5)) / k;
      let d = Infinity;
      for (const r of rings) for (let j = 0; j < r.length && d > 0.3; j += 2) d = Math.min(d, pointSeg(x, z, r[j]!, r[j + 1]!, r[(j + 2) % r.length]!, r[(j + 3) % r.length]!).d);
      total += L / k;
      if (d > 0.3) inner += L / k;
    }
  }
  return total ? inner / total : 0;
}

// ------------------------------------------------------------------------------------------------------- party walls

interface Line { x: number; z: number; dx: number; dz: number }

function halves(s: Shape, l: Line): [Shape[], Shape[]] {
  const B = 4000, { x, z, dx, dz } = l, a: Ring = [x - dx * B, z - dz * B, x + dx * B, z + dz * B, x + dx * B - dz * B, z + dz * B + dx * B, x - dx * B - dz * B, z - dz * B + dx * B];
  const side = [{ outer: asOuter(a), holes: [] }];
  return [intersect([s], side), subtract([s], side)];
}

/** Which property does each point belong to? -1 = unknown. */
type Labeller = (x: number, z: number) => number;

export interface Plot { shape: Shape; unit: number }

/**
 * Splits a merged outline into properties with straight cuts. Candidate lines are the mapped outlines' own edges; the cut that
 * puts the fewest square metres on the wrong side wins, and is nudged onto a wall of the 3-D model when one runs alongside.
 */
function plots(s: Shape, label: Labeller, edges: (unit: number) => Ring[], walls: Ring[], f: Field, depth = 0): Plot[] {
  const area = shapeArea(s), step = Math.max(0.5, Math.sqrt(area / 2200)), [x0, z0, x1, z1] = bounds(s.outer);
  const px: number[] = [], pz: number[] = [], pu: number[] = [], tally = new Map<number, number>();
  for (let z = z0 + step / 2; z < z1; z += step) for (let x = x0 + step / 2; x < x1; x += step) {
    if (!inShape(x, z, s)) continue;
    const u = label(x, z);
    px.push(x); pz.push(z); pu.push(u);
    if (u >= 0) tally.set(u, (tally.get(u) ?? 0) + 1);
  }
  const cell = step * step, ranked = [...tally].sort((a, b) => b[1] - a[1] || a[0] - b[0]), units = ranked.filter((t) => t[1] * cell > Math.max(14, Math.min(40, area * 0.03))).map((t) => t[0]);
  const whole: Plot[] = [{ shape: s, unit: ranked[0]?.[0] ?? -1 }];
  if (units.length < 2 || depth > 40) return whole;
  const slot = new Map(units.map((u, i) => [u, i])), n = units.length;
  let best: Line | null = null, bc = Infinity;
  const seen = new Set<string>();
  for (const u of units) for (const r of edges(u)) for (let i = 0; i < r.length; i += 2) {
    const ax = r[i]!, az = r[i + 1]!, bx = r[(i + 2) % r.length]!, bz = r[(i + 3) % r.length]!, L = Math.hypot(bx - ax, bz - az);
    if (L < 3 || Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(az, bz) < z0 || Math.min(az, bz) > z1) continue;
    let dx = (bx - ax) / L, dz = (bz - az) / L;
    if (dx < 0 || (dx === 0 && dz < 0)) { dx = -dx; dz = -dz; }
    const off = -ax * dz + az * dx, key = `${Math.round(Math.atan2(dz, dx) * 60)}/${Math.round(off * 2)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const L0 = new Float64Array(n), R0 = new Float64Array(n);
    let left = 0;
    for (let q = 0; q < px.length; q++) {
      const on = -px[q]! * dz + pz[q]! * dx > off, k = slot.get(pu[q]!);
      if (on) left++;
      if (k !== undefined) (on ? L0 : R0)[k]!++;
    }
    const small = Math.min(left, px.length - left) * cell;
    if (small < 14) continue;
    let wrong = 0, ls = 0, rs = 0;
    for (let k = 0; k < n; k++) { wrong += Math.min(L0[k]!, R0[k]!); if (L0[k]! > R0[k]!) ls++; else rs++; }
    if (!ls || !rs) continue;
    const c = (wrong * cell) / area + 0.004 * Math.abs(left / px.length - 0.5);
    if (c >= bc) continue;
    const l = { x: ax, z: az, dx, dz };
    if (!throughTower(l, s, f)) { bc = c; best = l; }
  }
  const again = (parts: Shape[]) => parts.flatMap((p) => plots(p, label, edges, walls, f, depth + 1));
  if (best && bc < Math.max(0.045, Math.min(0.1, 12 / area))) {
    const line = snapLine(best, walls, s), [a, b] = halves(s, line), A = polish(openThin(a, 0.35), 8), B = polish(openThin(b, 0.35), 8);
    if (A.length && B.length) return again([...A, ...B]);
  }
  // no straight cut: carve out the unit whose outline fits best
  for (const u of units.slice().reverse()) {
    const own = edges(u).map((r) => ({ outer: asOuter(r), holes: [] as Ring[] })), mine = openThin(intersect([s], own), 0.8), a = mine.reduce((q, m) => q + shapeArea(m), 0);
    if (a < 25 || a > area * 0.9 || mine.some((q) => ringThroughTower(q.outer, s, f))) continue;
    const rest = polish(openThin(subtract([s], mine), 1), 20);
    if (!rest.length) continue;
    const part = polish(openThin(subtract([s], rest), 0.4), 20);
    if (part.length) return [...part.map((shape) => ({ shape, unit: u })), ...again(rest)];
  }
  return whole;
}

const heightAt = (f: Field, x: number, z: number) => { const i = Math.floor((x - f.g.x0) / C), j = Math.floor((z - f.g.z0) / C); return i < 0 || j < 0 || i >= f.g.w || j >= f.g.h ? 0 : f.h[j * f.g.w + i]!; };

/** Would this cut slice a high-rise in two? */
function throughTower(l: Line, s: Shape, f: Field): boolean {
  const [x0, z0, x1, z1] = bounds(s.outer), far = Math.hypot(x1 - x0, z1 - z0);
  let bad = 0, n = 0;
  for (let t = -far; t <= far; t += 1) {
    const x = l.x + l.dx * t, z = l.z + l.dz * t;
    if (x < x0 || x > x1 || z < z0 || z > z1 || !inShape(x, z, s)) continue;
    const a = heightAt(f, x - l.dz * 2.5, z + l.dx * 2.5), b = heightAt(f, x + l.dz * 2.5, z - l.dx * 2.5);
    n++;
    if (Math.min(a, b) > 24 && Math.abs(a - b) < 2) bad++;
  }
  return bad > 6 && bad > n * 0.12;
}

/** The same question for a closed outline. */
function ringThroughTower(r: Ring, s: Shape, f: Field): boolean {
  let bad = 0, n = 0;
  for (let i = 0; i < r.length; i += 2) {
    const ax = r[i]!, az = r[i + 1]!, bx = r[(i + 2) % r.length]!, bz = r[(i + 3) % r.length]!, L = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L, nz = (bx - ax) / L;
    for (let t = 0.5; t < L; t += 1) {
      const x = ax + ((bx - ax) * t) / L, z = az + ((bz - az) * t) / L;
      if (!inShape(x + nx * 2.5, z + nz * 2.5, s)) continue;
      n++;
      const a = heightAt(f, x + nx * 2.5, z + nz * 2.5), b = heightAt(f, x - nx * 2.5, z - nz * 2.5);
      if (Math.min(a, b) > 24 && Math.abs(a - b) < 2) bad++;
    }
  }
  return bad > 6 && bad > n * 0.15;
}

/** Moves a cut onto a parallel wall of the model within 1.9 m, if enough of one runs along it. */
function snapLine(l: Line, walls: Ring[], s: Shape): Line {
  const [x0, z0, x1, z1] = bounds(s.outer), hist = new Map<number, number>();
  for (const r of walls) for (let i = 0; i < r.length; i += 2) {
    const ax = r[i]!, az = r[i + 1]!, bx = r[(i + 2) % r.length]!, bz = r[(i + 3) % r.length]!, L = Math.hypot(bx - ax, bz - az);
    if (L < 2.5 || Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(az, bz) < z0 || Math.min(az, bz) > z1) continue;
    if (Math.abs((bx - ax) * l.dz - (bz - az) * l.dx) / L > 0.05) continue;
    const d = -((ax + bx) / 2 - l.x) * l.dz + ((az + bz) / 2 - l.z) * l.dx;
    if (Math.abs(d) > 1.9) continue;
    const k = Math.round(d * 10);
    hist.set(k, (hist.get(k) ?? 0) + L);
  }
  let bk = 0, bw = 0;
  for (const [k, w] of hist) { const q = w * (1 - Math.abs(k) / 40); if (q > bw) { bw = q; bk = k; } }
  if (bw < 4) return l;
  const d = bk / 10;
  return { ...l, x: l.x - l.dz * d, z: l.z + l.dx * d };
}

// ------------------------------------------------------------------------------------------------------------ peeling

const minStep = (y: number) => (y < 12 ? 1.7 : y < 40 ? 2.4 : 3);
const coarseStep = (y: number) => (y < 12 ? 1.9 : y < 40 ? 2.8 : 3.4);
/** A roof box only reads from the street when it is this much higher than the roof around it. */
const boxStep = (y: number) => (y < 40 ? 2.9 : 3);

interface Ctx { f: Field; lv: Levels; detailed: boolean; emit: (s: Shape, y0: number, y1: number) => void }

/** Turns one property (or a part of it standing on y0) into prisms. */
function peel(ctx: Ctx, s: Shape, y0: number, depth: number, floor = 0): void {
  const { f, lv } = ctx, area = shapeArea(s), cells = cellsIn(f, s, (k) => f.h[k]! > floor);
  if (cells.length * C * C < Math.max(5, area * 0.2)) return;
  let use = cells;
  if (depth < 9) for (let guard = 0; guard < 6; guard++) {
    const levels = roofLevels(use, C * C, ctx.detailed ? 110 + 0.045 * area : 60 + 0.03 * area, ctx.detailed ? coarseStep : minStep);
    if (levels.length < 2) break;
    const t = levels[1]!.from, least = levels[1]!.y > 25 ? 32 : ctx.detailed ? 24 : 18;
    const high = openThin(intersect([s], lv.above(t)), ctx.detailed ? 1.15 : 0.8).filter((q) => shapeArea(q) >= least);
    if (!high.length) { use = use.filter((v) => v < t); continue; } // chimneys, parapets, whiskers
    const lofty = levels[0]!.y > 24, low = polish(openThin(subtract([s], high), lofty ? 1.7 : ctx.detailed ? 1.3 : 0.85), lofty ? 60 : ctx.detailed ? 22 : 14);
    if (!low.length) { use = use.filter((v) => v >= t); if (!use.length) break; continue; } // only a ledge below
    const top = polish(subtract([s], low), least);
    if (!top.length) { use = use.filter((v) => v < t); continue; }
    const base = levels[0]!.y;
    let ground: Shape[] = [s];
    const stacked: Shape[] = [], cut: Shape[] = [];
    const crown = base > 18 && base > 0.55 * levels[levels.length - 1]!.y;
    for (const c of top) {
      if (!crown && interiorShare(c, s) < 0.55) { cut.push(c); continue; }
      const up = median(cellsIn(f, c, (k) => f.h[k]! >= t)) - base;
      if (up >= boxStep(base) && shapeArea(c) >= (base > 40 ? 40 : 28)) stacked.push(c);
    }
    if (!stacked.length && !cut.length) { use = use.filter((v) => v < t); continue; }
    if (cut.length) ground = polish(subtract([s], cut), 12);
    for (const c of cut) peel(ctx, c, y0, depth + 1, t);
    for (const g of ground) {
      const kids = stacked.filter((c) => inShape(c.outer[0]!, c.outer[1]!, grown(g)));
      const roof = median(cellsIn(f, g, (k) => f.h[k]! < t && f.h[k]! > floor)) || base;
      if (roof <= y0 + 0.8) { for (const c of kids) peel(ctx, c, y0, depth + 1, t); continue; }
      ctx.emit(g, y0, roof);
      for (const c of kids) peel(ctx, c, roof, depth + 1, t);
    }
    return;
  }
  const y1 = median(use);
  if (y1 > y0 + 0.8) ctx.emit(s, y0, y1);
}
const grown = (s: Shape): Shape => offset([{ outer: s.outer, holes: [] }], 0.3)[0] ?? s;

// ------------------------------------------------------------------------------------------------------- whole city

export interface MassingOptions { index: OsmIndex }

/** A model made only of sloping triangles is a row of houses with real roofs. */
const isPitched = (m: Model) => {
  if (m.detailed) return false;
  let slope = 0, all = 0;
  for (const f of m.faces) { all += f.area; if (Math.hypot(f.a, f.b) > 0.06) slope += f.area; }
  return slope > 0.6 * all;
};

export function massing(models: Model[], o: MassingOptions): Block[] {
  const out: Block[] = [];
  let prop = 0;
  const done = new Set<string>();
  for (const m of models) {
    const twin = `${m.id}/${m.detailed}/${m.parts}/${m.box.map((v) => Math.round(v)).join()}`;
    if (done.has(twin)) continue;
    done.add(twin);
    const f = heightField(m), lv = new Levels(m, f, m.detailed), pitched = isPitched(m);
    const plan = pitched ? tidy(openThin(closeGaps(unionRings(m.faces.filter((q) => q.hi > 1.8).flatMap((q) => q.rings)), 0.03), 0.4), 0.2, 14) : lv.above(1.8).filter((s) => shapeArea(s) > 14);
    if (!plan.length) continue;
    const [dx, dz] = alignment(plan, o.index), list = o.index.list;
    const label: Labeller = (x, z) => o.index.at(x + dx, z + dz);
    const edges = (u: number) => list[u]!.shapes.map((s) => s.outer.map((v, i) => v - (i & 1 ? dz : dx)));
    const walls = m.detailed ? [] : m.faces.filter((q) => q.rings.length === 1 && q.rings[0]!.length > 6).map((q) => q.rings[0]!);
    for (const s of plan) for (const p of plots(s, label, edges, walls, f)) {
      const id = prop++;
      if (pitched) {
        const eave = eaves(p.shape, m), top = median(cellsIn(f, p.shape).sort((a, b) => b - a).slice(0, 24));
        out.push({ shape: p.shape, y0: 0, y1: eave, tier: 0, ridge: Math.max(top, eave + 1), unit: p.unit, prop: id, model: m.key, detailed: false, hangs: false });
        continue;
      }
      peel({
        f, lv, detailed: m.detailed, emit: (shape, y0, y1) => {
          let open = 0, n = 0;
          const low: number[] = [], votes = new Map<number, number>();
          rasterize(f.g, [shape.outer, ...shape.holes], (k) => {
            n++;
            if (f.open[k]) { open++; if (f.low[k]! < 1e8) low.push(f.low[k]!); }
            const u = label(f.g.x0 + ((k % f.g.w) + 0.5) * C, f.g.z0 + (Math.floor(k / f.g.w) + 0.5) * C);
            if (u >= 0) votes.set(u, (votes.get(u) ?? 0) + 1);
          });
          const [unit, share] = [...votes].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] ?? [-1, 0], from = median(low);
          // bridges and canopies float; a tower on columns is better drawn standing on the ground
          const hangs = y0 === 0 && open > n * 0.8 && low.length > n * 0.5 && from > 2.6 && y1 - from < 16;
          if (hangs && shapeArea(shape) < 45) return;
          // the model's roofs are single sheets: a small canopy is a foot or so thick, a wide roof as deep as its beams
          const thick = Math.min(1, 0.3 + shapeArea(shape) * 0.0007), u = share > n * 0.4 ? unit : p.unit, bridge = u >= 0 && isRaised(list[u]!.tags);
          out.push({ shape, y0: hangs ? Math.min(from, y1 - (bridge ? 1 : thick)) : y0, y1, tier: y0 > 0 || hangs ? 1 : 0, ridge: 0, unit: share > n * 0.4 ? unit : p.unit, prop: id, model: m.key, detailed: m.detailed, hangs });
        },
      }, p.shape, 0, 0);
    }
  }
  return out;
}

/** Eaves of a pitched roof: the usual height of roof corners along the outline. */
function eaves(s: Shape, m: Model): number {
  const v: number[] = [];
  for (const f of m.faces) { const r = f.rings[0]!; for (let i = 0; i < r.length; i += 2) {
    const x = r[i]!, z = r[i + 1]!, o = s.outer;
    for (let j = 0; j < o.length; j += 2) if (pointSeg(x, z, o[j]!, o[j + 1]!, o[(j + 2) % o.length]!, o[(j + 3) % o.length]!).d < 0.25) { v.push(f.a * x + f.b * z + f.c); break; }
  } }
  return v.length ? v.sort((a, b) => a - b)[Math.floor(v.length * 0.4)]! : 6;
}

/** OSM outlines were traced from aerial photos and sit up to 2 m off; find the shift that covers this model best. */
function alignment(plan: Shape[], idx: OsmIndex): [number, number] {
  const px: number[] = [], pz: number[] = [];
  for (const s of plan) {
    const [x0, z0, x1, z1] = bounds(s.outer), step = Math.max(1, Math.sqrt(((x1 - x0) * (z1 - z0)) / 1200));
    for (let z = z0 - 3; z < z1 + 3; z += step) for (let x = x0 - 3; x < x1 + 3; x += step) { px.push(x); pz.push(z); }
  }
  const inside = px.map((x, i) => (plan.some((s) => inShape(x, pz[i]!, s)) ? 1 : -0.6));
  let best = -Infinity, bx = 0, bz = 0;
  for (let dz = -2.5; dz <= 2.5; dz += 0.5) for (let dx = -2.5; dx <= 2.5; dx += 0.5) {
    let v = -0.004 * px.length * Math.hypot(dx, dz);
    for (let i = 0; i < px.length; i++) if (idx.at(px[i]! + dx, pz[i]! + dz) >= 0) v += inside[i]!;
    if (v > best) { best = v; bx = dx; bz = dz; }
  }
  return [bx, bz];
}

/**
 * One owner per spot. The city holds two sets of models (planning's detailed ones and automatic ones) and many buildings are in
 * both, a metre apart. Detailed models win, tall ones first. What another model adds beside them is kept only where a second
 * source shows a building (`support`, share of the shape 0..1): automatic outlines like to fill courtyards.
 */
export function oneOwner(all: Block[], support: (s: Shape) => number, log: (s: string) => void = () => {}): Block[] {
  const G: Grid = { x0: WORLD.minX - 100, z0: WORLD.minZ - 100, c: 1, w: WORLD.sizeX + 200, h: WORLD.sizeZ + 200 };
  const owner = new Int32Array(G.w * G.h).fill(-1), props = new Map<number, Block[]>();
  for (const b of all) { const l = props.get(b.prop); if (l) l.push(b); else props.set(b.prop, [b]); }
  const standing = (l: Block[]) => l.filter((b) => b.y0 === 0), area = (l: Block[]) => standing(l).reduce((a, b) => a + shapeArea(b.shape), 0), top = (l: Block[]) => Math.max(...l.map((b) => b.y1));
  const order = [...props.values()].sort((p, q) => Number(q[0]!.detailed) - Number(p[0]!.detailed) || top(q) - top(p) || area(q) - area(p) || p[0]!.prop - q[0]!.prop), out: Block[] = [];
  let dropped = 0, trimmed = 0;
  for (const l of order) {
    let n = 0;
    const by = new Map<number, number>();
    for (const b of l) if (b.y0 === 0 || b.hangs) rasterize(G, [b.shape.outer, ...b.shape.holes], (k) => { n++; if (owner[k]! >= 0) by.set(owner[k]!, (by.get(owner[k]!) ?? 0) + 1); });
    const hit = [...by.values()].reduce((a, v) => a + v, 0), id = l[0]!.prop;
    let mine = l;
    if (hit > 2) {
      const theirs = unionShapes([...by.keys()].flatMap((o) => standing(props.get(o) ?? []).map((b) => b.shape))), twice = hit / n >= 0.25;
      mine = l.flatMap((b) => polish(openThin(subtract([b.shape], theirs), twice ? 2.2 : 0.6), twice ? 90 : b.y0 ? 25 : 12).filter((s) => !twice || support(s) > 0.45).map((shape) => ({ ...b, shape })));
      if (!mine.some((b) => b.y0 === 0)) mine = [];
      if (mine.length) trimmed++; else {
        const o = [...by].sort((a, b) => b[1] - a[1])[0]![0], ot = top(props.get(o)!);
        if (Math.abs(ot - top(l)) > 15 && n > 300) log(`same spot twice: kept ${props.get(o)![0]!.model} (${ot.toFixed(0)} m), dropped ${l[0]!.model} (${top(l).toFixed(0)} m, ${n} m²) near ${l[0]!.shape.outer[0]!.toFixed(0)}, ${l[0]!.shape.outer[1]!.toFixed(0)}`);
        dropped += l.length;
        props.delete(id);
        continue;
      }
    }
    props.set(id, mine);
    for (const b of mine) { out.push(b); if (b.y0 === 0) rasterize(G, [b.shape.outer, ...b.shape.holes], (k) => { owner[k] = id; }); }
  }
  // a bridge modelled with both of the buildings it joins, or one that now runs through a solid neighbour
  const solid = out.filter((b) => b.y0 === 0), hung = out.filter((b) => b.hangs).sort((a, b) => shapeArea(b.shape) - shapeArea(a.shape)), gone = new Set<Block>();
  for (const [i, h] of hung.entries()) {
    const a = shapeArea(h.shape), [x0, z0, x1, z1] = bounds(h.shape.outer);
    const near = (b: Block) => { const q = bounds(b.shape.outer); return q[0] < x1 && q[2] > x0 && q[1] < z1 && q[3] > z0; };
    const others = [...solid.filter((b) => b.y1 > h.y0 + 1 && near(b)), ...hung.slice(0, i).filter((b) => !gone.has(b) && b.y0 < h.y1 && b.y1 > h.y0 && near(b))];
    if (!others.length) continue;
    const rest = polish(openThin(subtract([h.shape], others.map((b) => b.shape)), 0.8), 20), left = rest.reduce((q, s) => q + shapeArea(s), 0);
    if (left > a * 0.97) continue;
    if (left < a * 0.45 || !rest.length) { gone.add(h); continue; }
    h.shape = rest.reduce((p, q) => (shapeArea(q) > shapeArea(p) ? q : p));
  }
  log(`one owner per spot: ${dropped} duplicate blocks dropped, ${trimmed} properties trimmed, ${gone.size} bridges inside other buildings`);
  return out.filter((b) => !gone.has(b)).sort((a, b) => a.prop - b.prop || a.y0 - b.y0);
}
