/** Sorts the pictures of the signs into cards, one for every corner of the city (src/world/ready-signs.ts), and paints these from the pages. */
import sharp from 'sharp';
import { CARD, IN_ONE } from '../../src/world/ready-signs.ts';
import { quarter } from './small.ts';

/** Where a picture lies: page or card, corner, size. */ export type Rect = readonly [page: number, x: number, y: number, w: number, h: number];
/** Somebody needs the picture `rect` there. */ export interface Use { rect: number; x: number; z: number }
/** The edge of every picture goes on for so many pixels, so that no neighbour shines in from afar. */ const EDGE = 4;
/** Pictures that are needed in more places than this lie in cards that are always there. */ const EVERYWHERE = 24;
/** Uses that are closer together than this are one. */ const SAME = 40;

/** Puts one rectangle beside the other, each as low as it can lie. */
class Skyline {
  private readonly top: { x: number; y: number; w: number }[] = [{ x: 0, y: 0, w: CARD }];
  add(w: number, h: number): [number, number] | null {
    const t = this.top; let best: { i: number; x: number; y: number; cost: number } | null = null;
    for (let i = 0; i < t.length; i++) { const x = t[i]!.x; if (x + w > CARD) break; let y = 0, left = w, lost = 0; for (let k = i; left > 0; k++) { y = Math.max(y, t[k]!.y); left -= t[k]!.w; } if (y + h > CARD) continue; left = w; for (let k = i; left > 0; k++) { lost += (y - t[k]!.y) * Math.min(left, t[k]!.w); left -= t[k]!.w; } const cost = (y + h) * CARD + lost; if (!best || cost < best.cost) best = { i, x, y, cost }; }
    if (!best) return null; const { i, x, y } = best; let end = x + w, k = i; while (k < t.length && t[k]!.x + t[k]!.w <= end) k++; const rest = k < t.length && t[k]!.x < end ? { x: end, y: t[k]!.y, w: t[k]!.x + t[k]!.w - end } : null; end = rest ? k + 1 : k; t.splice(i, end - i, { x, y: y + h, w }, ...(rest ? [rest] : []));
    for (let q = t.length - 1; q > 0; q--) if (t[q]!.y === t[q - 1]!.y) { t[q - 1]!.w += t[q]!.w; t.splice(q, 1); } return [x, y];
  }
}
/** Place along a curve that goes through all of a square of 4096 cells and never jumps. */
function along(x: number, y: number): number { let d = 0; for (let q = 2048; q > 0; q >>= 1) { const a = x & q ? 1 : 0, b = y & q ? 1 : 0; d += q * q * ((3 * a) ^ b); if (!b) { if (a) { x = 4095 - x; y = 4095 - y; } [x, y] = [y, x]; } } return d; }

export interface Card { /** number of a picture → its corner here */ at: Map<number, [number, number]>; /** where it is needed */ uses: Use[] }
/** How large a picture is in its card: a few are wider than one. */ export const inCard = ([, , , w, h]: Rect): [number, number] => { const s = Math.min(1, (CARD - 2 * EDGE) / Math.max(w, h)); return [Math.round(w * s), Math.round(h * s)]; };

/** Cards for all pictures that somebody uses, those that are needed everywhere first. */
export function deal(rects: readonly Rect[], uses: readonly Use[], everywhere: ReadonlySet<number>): { cards: Card[]; common: number } {
  const by = new Map<number, Use[]>(); for (const u of uses) { const l = by.get(u.rect); if (!l) by.set(u.rect, [u]); else if (!l.some((o) => Math.hypot(o.x - u.x, o.z - u.z) < SAME)) l.push(u); }
  const pack = (l: readonly number[]): Card['at'] | null => { const s = new Skyline(), at: Card['at'] = new Map(); for (const r of [...l].sort((a, b) => inCard(rects[b]!)[1] - inCard(rects[a]!)[1] || a - b)) { const [w, h] = inCard(rects[r]!), p = s.add(w + 2 * EDGE, h + 2 * EDGE); if (!p) return null; at.set(r, [p[0] + EDGE, p[1] + EDGE]); } return at; }, cards: Card[] = [];
  /** As many as fit, from the front. */
  const fill = (l: readonly Use[]): void => {
    for (let i = 0; i < l.length; ) {
      const size = (r: number): number => { const [w, h] = inCard(rects[r]!); return (w + 2 * EDGE) * (h + 2 * EDGE); }, own = new Set<number>(); let area = 0, end = i; while (end < l.length) { const r = l[end]!.rect; if (!own.has(r)) { if (own.size && area + size(r) > CARD * CARD) break; own.add(r); area += size(r); } end++; }
      let lo = i, hi = end + 1, best: Card['at'] | null = null; while (hi - lo > 1) { const m = (lo + hi) >> 1, at = pack([...new Set(l.slice(i, m).map((u) => u.rect))]); if (at) { best = at; lo = m; } else hi = m; } if (!best) throw new Error(`a picture does not fit: ${rects[l[i]!.rect]!.join()}`); cards.push({ at: best, uses: l.slice(i, lo) }); i = lo;
    }
  };
  const often = [...by].filter(([r, l]) => everywhere.has(r) || l.length > EVERYWHERE); fill(often.map(([, l]) => l[0]!)); const common = cards.length, known = new Set(often.map(([r]) => r));
  fill([...by].flatMap(([r, l]) => (known.has(r) ? [] : l)).map((u) => ({ u, d: along(Math.floor((u.x + 6000) / 4), Math.floor((u.z + 10000) / 4)) })).sort((a, b) => a.d - b.d || a.u.rect - b.u.rect).map((q) => q.u)); return { cards, common };
}

/** Paints the cards from the pages; `done` gets one after the other as a file, and a small copy of every sixteen. */
export async function paint(rects: readonly Rect[], cards: readonly Card[], pages: readonly string[], card: (k: number, b: Uint8Array) => Promise<unknown>, small: (k: number, b: Uint8Array) => Promise<unknown>): Promise<void> {
  const out = cards.map(() => Buffer.alloc(CARD * CARD * 4)), of = new Map<number, { card: number; r: number }[]>(); cards.forEach((c, k) => { for (const r of c.at.keys()) { const p = rects[r]![0], l = of.get(p); if (l) l.push({ card: k, r }); else of.set(p, [{ card: k, r }]); } });
  for (const [p, l] of of) {
    const { data, info } = await sharp(pages[p]!).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), src = new Uint32Array(data.buffer, data.byteOffset, info.width * info.height);
    for (const { card: k, r } of l) {
      const [, X, Y, W, H] = rects[r]!, [w, h] = inCard(rects[r]!), [x0, y0] = cards[k]!.at.get(r)!, dst = new Uint32Array(out[k]!.buffer, out[k]!.byteOffset, CARD * CARD);
      if (w === W && h === H) { for (let y = -EDGE; y < h + EDGE; y++) { const row = (Y + Math.min(H - 1, Math.max(0, y))) * info.width + X, to = (y0 + y) * CARD + x0; for (let x = -EDGE; x < w + EDGE; x++) dst[to + x] = src[row + Math.min(W - 1, Math.max(0, x))]!; } continue; }
      const d = out[k]!; for (let y = -EDGE; y < h + EDGE; y++) for (let x = -EDGE; x < w + EDGE; x++) { // smaller: the mean of what lies under each pixel, by how solid it is
        const a = Math.min(w - 1, Math.max(0, x)), b = Math.min(h - 1, Math.max(0, y)), u0 = Math.floor((a * W) / w), u1 = Math.max(u0 + 1, Math.ceil(((a + 1) * W) / w)), v0 = Math.floor((b * H) / h), v1 = Math.max(v0 + 1, Math.ceil(((b + 1) * H) / h)), s = [0, 0, 0, 0, 0]; for (let v = v0; v < v1; v++) for (let u = u0; u < u1; u++) { const o = ((Y + v) * info.width + X + u) * 4, al = data[o + 3]! + 0.01; for (let c = 0; c < 3; c++) s[c] = s[c]! + data[o + c]! * al; s[3] = s[3]! + data[o + 3]!; s[4] = s[4]! + al; }
        const o = ((y0 + y) * CARD + x0 + x) * 4; for (let c = 0; c < 3; c++) d[o + c] = Math.round(s[c]! / s[4]!); d[o + 3] = Math.round(s[3]! / ((u1 - u0) * (v1 - v0)));
      }
    }
  }
  const S = CARD / 4, raw = { width: CARD, height: CARD, channels: 4 as const }, jobs: (() => Promise<unknown>)[] = [];
  for (let s = 0; s * IN_ONE < cards.length; s++) { const sheet = Buffer.alloc(CARD * CARD * 4); for (let k = s * IN_ONE; k < Math.min(cards.length, (s + 1) * IN_ONE); k++) { const q = quarter(out[k]!, CARD, CARD), c = k % 4, r = Math.floor((k % IN_ONE) / 4); for (let y = 0; y < S; y++) q.copy(sheet, ((r * S + y) * CARD + c * S) * 4, y * S * 4, (y + 1) * S * 4); } jobs.push(async () => small(s, new Uint8Array(await sharp(sheet, { raw }).webp({ quality: 80, alphaQuality: 69, exact: true, smartSubsample: true, effort: 5 }).toBuffer()))); }
  for (const [k, d] of out.entries()) jobs.push(async () => card(k, new Uint8Array(await sharp(d, { raw }).webp({ quality: 88, alphaQuality: 92, exact: true, smartSubsample: true, effort: 4 }).toBuffer())));
  await Promise.all(Array.from({ length: 8 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await j(); }));
}
