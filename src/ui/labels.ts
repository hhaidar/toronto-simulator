/** Street names set along their streets, the names of parks and buildings in the middle of them, those of shops inside their doors. Layout happens once per zoom step in world space, so names hold still while the map is dragged. */
import { beyond } from '../shared/core.ts';
import { WORLD } from '../shared/geo-ref.ts';
import { STRIP } from '../shared/valley-side.ts';
import { along, type Chain, type CityMap, type MapInk } from './citymap.ts';

export interface Placed {
  text: string; rank: number; size: number;
  /** World position of the middle and direction. */ x: number; z: number; angle: number;
  /** Curved streets: x, z, angle for every letter. */ glyphs: Float32Array | null; /** All but streets: the name in lines. */ lines?: readonly string[]; /** A shop: where its door is. */ dot?: readonly [number, number]; /** It stands where nobody can go. */ far: boolean;
}

/** By importance of the street; then parks, squares, buildings and shops. */ const MIN_SCALE = [1.9, 0.82, 0.44, 0.2, 0, 0, 1.15, 3.2], SIZE = [10, 10.6, 11, 12, 11.4, 11.4, 10.6, 10], WEIGHT = [500, 600, 600, 700, 600, 600, 550, 550], PARK = 4, SQUARE = 5, HOUSE = 6, SHOP = 7;
/** From here on buildings and shops have names, pixels per metre. */ export const CLOSE = MIN_SCALE[HOUSE]!;
const TRACK = 0.075, SPACING = 440;
export const labelFont = (rank: number, size: number): string => `${WEIGHT[rank]!} ${size}px "TO Sign",system-ui,sans-serif`;
const tracking = (rank: number, size: number): number => (rank === 2 || rank === 3 ? size * TRACK : 0);

let pen: CanvasRenderingContext2D | null = null;
const widths = new Map<string, number>();
function measure(text: string, rank: number, size: number): number {
  const k = `${rank}|${size}|${text}`; let w = widths.get(k);
  if (w === undefined) {
    pen ??= document.createElement('canvas').getContext('2d')!;
    pen.font = labelFont(rank, size);
    w = pen.measureText(text).width + tracking(rank, size) * text.length;
    if (widths.size > 9000) widths.clear(); widths.set(k, w);
  }
  return w;
}

/** The same from the widths of its letters, a percent off at most: there are too many buildings and shops to set every name for real while somebody zooms. */
const letters = new Map<string, number>();
function roughly(text: string, size: number): number {
  let w = 0; for (const c of text) { let a = letters.get(c); if (a === undefined) { if (c >= '\u2e80') a = 100; else { pen ??= document.createElement('canvas').getContext('2d')!; pen.font = labelFont(SHOP, 100); a = pen.measureText(c).width; } letters.set(c, a); } w += a; } return (w * size) / 100;
}

/** A long name in two lines of about the same length. */
function lines(name: string): string[] { const w = name.split(' '); if (name.length < 14 || w.length < 2) return [name]; let best: string[] = [name], n = 1e9; for (let i = 1; i < w.length; i++) { const l = [w.slice(0, i).join(' '), w.slice(i).join(' ')], m = Math.max(l[0]!.length, l[1]!.length); if (m < n) { n = m; best = l; } } return best; }

/** `scale` in CSS pixels per metre, `em` the interface text size, `keepOut` boxes [x0, z0, x1, z1, …] in scaled world units that names must not touch. */
const SHIFTS = [0, 0.12, -0.12, 0.24, -0.24, 0.36, -0.36, 0.48, -0.48];
export function layoutLabels(map: CityMap, scale: number, em: number, keepOut: readonly number[] = []): Placed[] { const g = layInSteps(map, scale, em, keepOut); for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** The same with a pause now and then: the thousands of shops of a map seen from close by take longer than a frame lasts. */
export function* layInSteps(map: CityMap, scale: number, em: number, keepOut: readonly number[] = []): Generator<void, Placed[]> {
  const out: Placed[] = [], taken: number[] = [], grid = new Map<number, number[]>(), names = new Map<string, number[]>();
  const G = 40, cellOf = (x: number, y: number) => Math.floor(x / G) * 8192 + Math.floor(y / G);
  /** No other name there. */
  const clear = (x: number, y: number, r: number): boolean => {
    for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) {
      const l = grid.get(cellOf(x + i * G, y + k * G));
      if (l) for (const j of l) { const dx = taken[j]! - x, dy = taken[j + 1]! - y, rr = taken[j + 2]! + r; if (dx * dx + dy * dy < rr * rr) return false; }
    }
    return true;
  };
  const free = (x: number, y: number, r: number): boolean => { for (let i = 0; i < keepOut.length; i += 4) if (x > keepOut[i]! - r && x < keepOut[i + 2]! + r && y > keepOut[i + 1]! - r && y < keepOut[i + 3]! + r) return false; return clear(x, y, r); };
  const grow = Math.max(0.94, Math.min(1.5, 1 + 0.17 * Math.log2(scale / 0.75))) * (em / 15);
  const p = [0, 0, 0], samples = new Float32Array(3 * 80);

  const place = (c: Chain, mid: number, w: number, size: number, bend: number): boolean => {
    const half = w / 2 / scale;
    if (mid - half < 2 || mid + half > c.length - 2) return false;
    const n = Math.min(79, Math.ceil(w / size) + 1), r = size * 0.72;
    along(c, mid, p); const a0 = p[2]!, mx = p[0]!, mz = p[1]!;
    for (const q of names.get(c.name) ?? []) { const o = out[q]!; if (Math.hypot(o.x - mx, o.z - mz) * scale < SPACING * 0.62) return false; }
    for (let i = 0; i <= n; i++) {
      along(c, mid - half + (2 * half * i) / n, p);
      if (p[0]! < WORLD.minX + 6 || p[0]! > WORLD.maxX - 6 || p[1]! < WORLD.minZ + 6 || p[1]! > WORLD.maxZ - 6) return false;
      let d = Math.abs(p[2]! - a0) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d;
      if (d > bend || !free(p[0]! * scale, p[1]! * scale, r)) return false;
      samples[i * 3] = p[0]!; samples[i * 3 + 1] = p[1]!; samples[i * 3 + 2] = p[2]!;
    }
    // straight enough for one stroke of text?
    const ax = samples[0]!, az = samples[1]!, bx = samples[n * 3]!, bz = samples[n * 3 + 1]!, L = Math.hypot(bx - ax, bz - az) || 1;
    let off = 0; for (let i = 1; i < n; i++) off = Math.max(off, Math.abs(((samples[i * 3]! - ax) * (bz - az) - (samples[i * 3 + 1]! - az) * (bx - ax)) / L));
    let angle = Math.atan2(bz - az, bx - ax);
    const flip = angle > Math.PI / 2 - 0.02 || angle <= -Math.PI / 2 - 0.02;
    if (flip) angle += angle > 0 ? -Math.PI : Math.PI;
    let glyphs: Float32Array | null = null;
    if (off * scale > 1.3) {
      glyphs = new Float32Array(c.text.length * 3);
      let run = 0; const ls = tracking(c.rank, size);
      for (let i = 0; i < c.text.length; i++) {
        const cw = measure(c.text[i]!, c.rank, size) , at = run + (cw - ls) / 2; run += cw;
        const d = flip ? mid + half - (at / w) * 2 * half : mid - half + (at / w) * 2 * half;
        // each letter follows the line over a little more than its own width, so a kink becomes a curve
        const s = (size * 0.95) / scale; along(c, d - s, p); const px = p[0]!, pz = p[1]!; along(c, d + s, p);
        glyphs[i * 3] = (px + p[0]!) / 2; glyphs[i * 3 + 1] = (pz + p[1]!) / 2; glyphs[i * 3 + 2] = Math.atan2(p[1]! - pz, p[0]! - px) + (flip ? Math.PI : 0);
      }
    }
    for (let i = 0; i <= n; i++) { const x = samples[i * 3]! * scale, y = samples[i * 3 + 1]! * scale, k = cellOf(x, y), j = taken.length; taken.push(x, y, r); const l = grid.get(k); if (l) l.push(j); else grid.set(k, [j]); }
    const list = names.get(c.name); if (list) list.push(out.length); else names.set(c.name, [out.length]);
    out.push({ text: c.text, rank: c.rank, size, x: glyphs ? mx : (ax + bx) / 2, z: glyphs ? mz : (az + bz) / 2, angle, glyphs, far: beyond(mx, mz) > STRIP });
    return true;
  };

  /** A name in one or two lines around the point X, Y of the scaled world, if nothing else stands there. */
  const block = (text: string, l: readonly string[], rank: number, size: number, w: number, X: number, Y: number, dot?: readonly [number, number]): boolean => {
    const h = l.length * size * 1.12; if (X - w / 2 < WORLD.minX * scale || X + w / 2 > WORLD.maxX * scale || Y - h / 2 < WORLD.minZ * scale || Y + h / 2 > WORLD.maxZ * scale) return false;
    for (let i = 0; i < keepOut.length; i += 4) if (X - w / 2 < keepOut[i + 2]! && X + w / 2 > keepOut[i]! && Y - h / 2 < keepOut[i + 3]! && Y + h / 2 > keepOut[i + 1]!) return false; const r = size * 0.72, n = Math.max(1, Math.ceil(w / size)); for (let i = 0; i <= n; i++) if (!clear(X - w / 2 + (w * i) / n, Y, r + h / 2 - size / 2)) return false;
    for (let i = 0; i <= n; i++) for (let k = 0; k < l.length; k++) { const x = X - w / 2 + (w * i) / n, y = Y + (k - (l.length - 1) / 2) * size * 1.12, id = cellOf(x, y), j = taken.length; taken.push(x, y, r); const c = grid.get(id); if (c) c.push(j); else grid.set(id, [j]); }
    out.push({ text, rank, size, x: X / scale, z: Y / scale, angle: 0, glyphs: null, lines: l, dot, far: beyond(X / scale, Y / scale) > STRIP }); return true;
  };
  const sizeOf = (rank: number): number => Math.round(SIZE[rank]! * Math.min(1.25, grow) * 2) / 2, wide = (l: readonly string[], rank: number, size: number): number => Math.max(...l.map((t) => measure(t, rank, size)));
  // parks first: a street can carry its name elsewhere, a park cannot
  for (const q of map.parks) { const side = Math.sqrt(q.area) * scale; if (side < 30) continue; const rank = /Park|Garden|Cemetery/.test(q.kind) ? PARK : SQUARE, size = sizeOf(rank), l = lines(q.name), w = wide(l, rank, size); if (side > w * 0.72) block(q.name, l, rank, size, w, q.x * scale, q.z * scale); }
  // what the parts of the city are called where there is nothing else to go by
  if (scale < 1.6) { const size = sizeOf(SQUARE); for (const [name, x, z] of map.hoods) { const l = lines(name); block(name, l, SQUARE, size, wide(l, SQUARE, size), x * scale, z * scale); } }
  let turn = 0; for (const c of map.chains) {
    if (++turn % 40 === 0) yield; if (scale < MIN_SCALE[c.rank]!) continue;
    const size = Math.round(SIZE[c.rank]! * grow * 2) / 2, w = measure(c.text, c.rank, size);
    if (c.length * scale < w * 1.06) continue;
    const n = Math.max(1, Math.round((c.length * scale) / SPACING)), slot = c.length / n;
    // a straight stretch if there is one near, a gentle bend if not
    for (let i = 0; i < n; i++) { const put = (bend: number): boolean => SHIFTS.some((o) => place(c, (i + 0.5 + o) * slot, w, size, bend)); if (!put(0.16)) put(0.55); }
  }
  // whoever looks closer reads what the buildings are called, and closer still the shops, each inside its own door
  if (scale > MIN_SCALE[HOUSE]!) { const size = sizeOf(HOUSE); for (const q of map.houses) { const side = q.side! * scale; if (side < 32) continue; if (++turn % 40 === 0) yield; const l = lines(q.name), w = Math.max(...l.map((t) => roughly(t, size))); if (side > w * 0.8) block(q.name, l, HOUSE, size, w, q.x * scale, q.z * scale); } }
  if (scale > MIN_SCALE[SHOP]!) { const size = sizeOf(SHOP); for (const q of map.shops) { if (++turn % 40 === 0) yield; const w = roughly(q.name, size), across = Math.abs(q.nx!) > Math.abs(q.nz!); block(q.name, [q.name], SHOP, size, w, q.x * scale - (across ? Math.sign(q.nx!) * (w / 2 + size * 0.7) : 0), q.z * scale - (across ? 0 : Math.sign(q.nz!) * size * 1.15), [q.x, q.z]); } }
  return out;
}

/** Draw the names that fall inside the view. `cx, cz` is the world point at the centre of a `w` × `h` CSS-pixel canvas. */
export function drawLabels(ctx: CanvasRenderingContext2D, list: readonly Placed[], cx: number, cz: number, scale: number, w: number, h: number, dpr: number, ink: MapInk): void {
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  ctx.strokeStyle = ink.halo; ctx.fillStyle = ink.label;
  const spaced = 'letterSpacing' in ctx;
  let rank = -1, size = -1, far = false; const fill = [ink.label, ink.label, ink.label, ink.label, ink.green, ink.quiet, ink.house, ink.shop];
  for (const l of list) {
    const x = (l.x - cx) * scale + w / 2, y = (l.z - cz) * scale + h / 2;
    if (x < -160 || y < -160 || x > w + 160 || y > h + 160) continue;
    if (l.rank !== rank || l.size !== size || l.far !== far) {
      rank = l.rank; size = l.size; far = l.far;
      ctx.font = labelFont(rank, size); ctx.lineWidth = size * 0.34; ctx.fillStyle = far ? ink.far[7] : fill[rank]!; ctx.strokeStyle = far ? ink.far[8] : ink.halo;
    }
    const ls = tracking(rank, size), drop = size * 0.35;
    if (l.dot) { ctx.setTransform(dpr, 0, 0, dpr, ((l.dot[0] - cx) * scale + w / 2) * dpr, ((l.dot[1] - cz) * scale + h / 2) * dpr); ctx.beginPath(); ctx.arc(0, 0, size * 0.22, 0, 2 * Math.PI); ctx.lineWidth = size * 0.2; ctx.stroke(); ctx.fill(); ctx.lineWidth = size * 0.34; }
    if (l.lines) { if (spaced) ctx.letterSpacing = '0px'; ctx.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr); l.lines.forEach((t, i, all) => { const v = drop + (i - (all.length - 1) / 2) * size * 1.12; ctx.strokeText(t, 0, v); ctx.fillText(t, 0, v); }); }
    else if (!l.glyphs) {
      if (spaced) ctx.letterSpacing = `${ls}px`;
      const c = Math.cos(l.angle) * dpr, s = Math.sin(l.angle) * dpr;
      ctx.setTransform(c, s, -s, c, x * dpr, y * dpr);
      ctx.strokeText(l.text, ls / 2, drop); ctx.fillText(l.text, ls / 2, drop);
    } else {
      if (spaced) ctx.letterSpacing = '0px';
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < l.text.length; i++) {
        const gx = (l.glyphs[i * 3]! - cx) * scale + w / 2, gy = (l.glyphs[i * 3 + 1]! - cz) * scale + h / 2, a = l.glyphs[i * 3 + 2]!;
        const c = Math.cos(a) * dpr, s = Math.sin(a) * dpr;
        ctx.setTransform(c, s, -s, c, gx * dpr, gy * dpr);
        if (pass) ctx.fillText(l.text[i]!, 0, drop); else ctx.strokeText(l.text[i]!, 0, drop);
      }
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (spaced) ctx.letterSpacing = '0px';
}
