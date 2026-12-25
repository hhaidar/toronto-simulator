/**
 * How a shop furnishes itself. A room is a model of one size, the fronts of the city are of all sizes; so its things stand where they fit and are never stretched: in a narrow
 * shop one sees a part of the room, in a wide one the things of its left end and of its right end meet in the middle, and behind a long front rooms stand side by side (room-row.ts).
 * Whoever comes in finds the way free.
 * All places here are metres: x along the front from its left end, y above the floor, z behind the front.
 */
import { roomRow, ROW_WALL } from '../shared/room-row.ts';
import { HALL_PAST } from '../shared/rooms.ts';
import type { Floor, ThingBox } from '../shared/solids.ts';

export interface Site {
  /** width of the front */ W: number; /** width, height, depth of the room */ R: readonly number[]; mirror: boolean; /** two ends of the room meet at `part` of the width */ double: boolean; /** else: which part of the room a narrow front shows, 0..1 */ part: number;
  /** its middle and width, and how far it is set back */ door: { u: number; w: number; deep: number } | null;
}
/** The room is there once, or twice where the front is wide, or several times in a row. */
export interface Half { /** a place of the house, x metres from its left wall (mirrored: from the right one), lies at shift + wide · x */ shift: number; wide: number; /** turned round */ mirror: boolean; /** the house of this half goes from here to here; in a row: the glass of this room */ from: number; to: number; /** for each thing: metres along the front and up beside its place in the model; first one ≥ GONE = left out */ moves: Float32Array; /** furnished like this other copy: both use the same moves */ like?: number }
export const GONE = 1e6; /** As metres up: stands and stretches with the house. */ const HOUSE = 1e5;
export interface Layout { halves: Half[]; things: readonly ThingBox[]; site: Site; /** rooms side by side, a wall between them: each is seen through its own glass alone */ row?: boolean }

/** What belongs together. `seat`: the table or counter of a chair or stool, else itself. `set`: a bar with its back wall, stools and lamps, a table with its benches: seen whole or not at all. */
export interface Sets { seat: Int32Array; set: Int32Array }
export function sets(things: readonly ThingBox[], staff: readonly { x: number; z: number }[]): Sets {
  const n = things.length, seat = Int32Array.from({ length: n }, (_, i) => i), up = seat.slice(), root = (i: number): number => { while (up[i] !== i) i = up[i]!; return i; }, join = (a: number, b: number) => { up[root(a)] = root(b); };
  const floor = (t: ThingBox) => t[1] < 0.12, chair = (t: ThingBox) => floor(t) && t[4] > 0.38 && t[4] < 1.3 && t[3] - t[0] < 0.8 && t[5] - t[2] < 0.8, gap = (a: ThingBox, b: ThingBox) => Math.hypot(Math.max(0, a[0] - b[3], b[0] - a[3]), Math.max(0, a[2] - b[5], b[2] - a[5]));
  for (let i = 1; i < n; i++) {
    const t = things[i]!; if (chair(t)) { let best = 0.5; for (let k = 1; k < n; k++) { const o = things[k]!; if (k === i || !floor(o) || o[4] < 0.6 || o[4] > 2 || (o[3] - o[0]) * (o[5] - o[2]) < 0.9 * (t[3] - t[0]) * (t[5] - t[2])) continue; const d = gap(t, o) + (chair(o) && o[4] > 0.8 ? 0.2 : 0); if (d < best) { best = d; seat[i] = k; } } if (seat[i] !== i) join(i, seat[i]!); continue; }
    // a table and its benches; shelves along a wall are each for themselves
    if (floor(t)) { for (let k = 1; k < i; k++) if (t[4] < 1.35 && floor(things[k]!) && things[k]![4] < 1.35 && !chair(things[k]!) && gap(t, things[k]!) < 0.13) join(i, k); continue; }
    // lamps and racks above a counter, pictures on a panel
    const flat = (t[3] - t[0]) * (t[5] - t[2]); for (let k = 1; k < n; k++) { const o = things[k]!; if (floor(o) && !chair(o) && Math.max(0, Math.min(t[3], o[3]) - Math.max(t[0], o[0])) * Math.max(0, Math.min(t[5], o[5]) - Math.max(t[2], o[2])) > 0.55 * flat) { join(i, k); break; } }
  }
  // whoever works there stands between the counter and the shelves behind
  for (const s of staff) { let last = 0; for (let k = 1; k < n; k++) { const t = things[k]!; if (floor(t) && !chair(t) && Math.hypot(Math.max(0, t[0] - s.x, s.x - t[3]), Math.max(0, t[2] - s.z, s.z - t[5])) < 0.8) { if (last) join(k, last); last = k; } } }
  for (let i = 1; i < n; i++) up[i] = root(i); return { seat, set: up };
}

/** Behind the door nothing stands for this long. */
const FREE = 1.7;
type Box = [number, number, number, number, number, number];
const meet = (a: Box, b: Box, gap = -0.03): boolean => a[0] < b[3] + gap && a[3] > b[0] - gap && a[1] < b[4] + gap && a[4] > b[1] - gap && a[2] < b[5] + gap && a[5] > b[2] - gap;

export function furnish(site: Site, things: readonly ThingBox[], of: Sets, floors: readonly Floor[] = []): Layout {
  const { W, R, part, door } = site, w = R[0]!, row = roomRow(W, w, door?.u, door?.w, site.double ? part * W : 0), halves: Half[] = [], half = (shift: number, wide: number, from: number, to: number, mirror = site.mirror) => halves.push({ shift, wide, mirror, from, to, moves: new Float32Array((things.length + floors.length) * 2) }), aside = new Set<string>();
  if (row) row.mirrored.forEach((turned, k) => half(row.first + k * row.pace, row.wide, k ? row.seams[k - 1]! + ROW_WALL : 0, k < row.n - 1 ? row.seams[k]! - ROW_WALL : W, turned !== site.mirror));
  else if (site.double) { const c = part * W, a = Math.max(1, c / w), b = Math.max(1, (W - c) / w); half(0, a, 0, c); half(W - b * w, b, c, W); } else if (W > w) half(0, W / w, -1e3, 1e3); else half(-(w - W) * part, 1, -1e3, 1e3);
  const place = (h: Half, t: ThingBox): Box => { const a = h.mirror ? w - t[3] : t[0], b = h.mirror ? w - t[0] : t[3], d = (h.wide - 1) * (a < 0.12 ? 0 : b > w - 0.12 ? w : (a + b) / 2) + h.shift; return [a + d, t[1], t[2], b + d, t[4], t[5]]; };
  const all = halves.map((h) => things.map((t) => place(h, t))), mid = (b: Box) => (b[0] + b[3]) / 2, off = (h: number, i: number) => { halves[h]!.moves[i * 2] = GONE; }, there = (h: number, i: number) => halves[h]!.moves[i * 2]! < GONE;
  for (const [n, h] of halves.entries()) for (let i = 1; i < things.length; i++) { const t = things[i]!, b = all[n]![i]!; h.moves[i * 2] = b[0] - h.shift - (h.mirror ? w - t[3] : t[0]); if (halves.length < 2 && (mid(b) < h.from || mid(b) >= h.to)) off(n, i); }
  // where the two ends meet: what leans on the wall that is not there, or lies more than half beyond the middle, is left out with all that belongs to it; of two in each other's way the one closer to the middle
  if (halves.length > 1 && !row) {
    const c = halves[0]!.to, size = new Float32Array(things.length), over = [size.slice(), size.slice()], lean = [new Uint8Array(things.length), new Uint8Array(things.length)], out = (n: number, s: number) => { for (let i = 1; i < things.length; i++) if (of.set[i] === s) off(n, i); };
    for (let i = 1; i < things.length; i++) { const s = of.set[i]!; size[s]! += things[i]![3] - things[i]![0]; for (const n of [0, 1]) { const b = all[n]![i]!, w0 = halves[n]!.shift, w1 = w0 + halves[n]!.wide * w; over[n]![s]! += n ? Math.max(0, Math.min(b[3], c) - b[0]) : Math.max(0, b[3] - Math.max(b[0], c)); if (n ? b[0] < w0 + 0.3 && b[3] - b[0] < 0.6 * w : b[3] > w1 - 0.3 && b[3] - b[0] < 0.6 * w) lean[n]![s] = 1; } }
    for (const n of [0, 1]) for (let s = 1; s < things.length; s++) if (of.set[s] === s && (lean[n]![s] || over[n]![s]! > 0.5 * size[s]!)) out(n, s);
    for (let i = 1; i < things.length; i++) if (there(0, i) && all[0]![i]![3] > c - 4) for (let k = 1; k < things.length; k++) if (there(1, k) && there(0, i) && meet(all[0]![i]!, all[1]![k]!)) { const a = c - mid(all[0]![i]!), b = mid(all[1]![k]!) - c; if (a < b) out(0, of.set[i]!); else out(1, of.set[k]!); }
    // the same sign or picture does not hang twice side by side
    for (let i = 1; i < things.length; i++) { const t = things[i]!; if (there(0, i) && there(1, i) && t[1] > 0.6 && t[5] - t[2] < 0.3 && t[5] > R[2]! - 0.5 && Math.abs(mid(all[1]![i]!) - mid(all[0]![i]!)) < 2.5) off(c - mid(all[0]![i]!) < mid(all[1]![i]!) - c ? 0 : 1, i); }
  }
  // the way in: what stands there moves aside if there is room, or is not there
  if (door) {
    const x0 = door.u - door.w / 2 - 0.12, x1 = door.u + door.w / 2 + 0.12, z1 = door.deep + FREE, way: Box = [x0, 0.07, -1, x1, 2, z1], floor = (b: Box) => b[1] < 0.35;
    for (let n = 0; n < halves.length; n++) for (let i = 1; i < things.length; i++) {
      const b = all[n]![i]!; if (!there(n, i) || !floor(b) || !meet(b, way)) continue; let best = 0; for (const d of [x0 - b[3] - 0.02, x1 - b[0] + 0.02]) { if (Math.abs(d) > 0.75 || (best && Math.abs(d) > Math.abs(best))) continue; const m: Box = [b[0] + d, b[1], b[2], b[3] + d, b[4], b[5]]; if (m[0] < Math.max(0.05, halves[n]!.from) || m[3] > Math.min(W - 0.05, halves[n]!.to) || all.some((l, q) => l.some((o, k) => k > 0 && !(q === n && k === i) && there(q, k) && meet(m, o)))) continue; best = d; }
      if (best) { halves[n]!.moves[i * 2]! += best; b[0] += best; b[3] += best; if (Math.abs(best) > 0.3) aside.add(`${n},${i}`); } else off(n, i);
    }
    // no chair without its table
    for (let n = 0; n < halves.length; n++) for (let i = 1; i < things.length; i++) if (of.seat[i] !== i && there(n, i) && !there(n, of.seat[i]!)) off(n, i);
  }
  // where a thing is missing, or has gone aside, lies the floor without its shadow
  for (const [n, h] of halves.entries()) floors.forEach(({ of: i, bare }, k) => { const at = (things.length + k) * 2; h.moves[at] = (!there(n, i) || aside.has(`${n},${i}`)) === bare ? 0 : GONE; h.moves[at + 1] = HOUSE; });
  if (row) share(halves); return { halves, things, site, row: row !== null };
}

/** Copies that are alike share their places in the buffer. */
function share(halves: Half[]): void { const same = new Map<string, number>(); halves.forEach((h, i) => { const key = h.moves.map((v) => Math.round(v * 1e3)).join(), like = same.get(key); if (like === undefined) same.set(key, i); else { h.like = like; h.moves = halves[like]!.moves; } }); }

/** What a building has only one of (`once`: places on the floor of the room, like the desk with the porter, or on a wall, like the picture behind it): the sets of these things. */
export function ones(things: readonly ThingBox[], of: Sets, once: readonly (readonly [number, number, number?])[]): Set<number> {
  const one = new Set<number>(); for (const [x, z, y] of once) { let to = -1, best = 0.6; for (let i = 1; i < things.length; i++) { const t = things[i]!; if (y === undefined ? t[1] >= 0.35 : y < t[1] || y > t[4]) continue; const d = Math.hypot(Math.max(0, t[0] - x, x - t[3]), Math.max(0, t[2] - z, z - t[5])); if (d < best) { best = d; to = i; } } if (to > 0) one.add(of.set[to]!); } return one;
}

/**
 * A hall without side walls goes on as far as the front does: one copy beside the other, the first one `begin` metres before the front, the last ones `HALL_PAST` metres at least past both ends of
 * the glass: where they stop, the flat picture shows. What a building has only one of stands behind the doors alone; such things bring the floor with their shadow along (solid.ts). Everything
 * else on the floor stands in every copy, because its shadow is painted there; what lies or hangs higher is missing here and there. Copies that are alike share their places in the buffer.
 */
export function furnishHall(site: Site, begin: number, things: readonly ThingBox[], of: Sets, once: readonly (readonly [number, number, number?])[], rnd: (n: number) => number): Layout {
  const { W, R, door } = site, w = R[0]!, halves: Half[] = [], n = things.length, left = Math.ceil(Math.max(0, HALL_PAST - begin) / w); for (let s = -begin - left * w; s < W + HALL_PAST; s += w) halves.push({ shift: s, wide: 1, mirror: site.mirror, from: -GONE, to: GONE, moves: new Float32Array(n * 2) });
  const at = door ? door.u : W / 2, main = Math.max(0, halves.findIndex((h) => at < h.shift + w)), one = ones(things, of, once), low = new Set<number>(); for (let i = 1; i < n; i++) if (things[i]![1] < 0.35) low.add(of.set[i]!);
  halves.forEach((h, i) => {
    if (i !== main) for (let k = 1; k < n; k++) { const s = of.set[k]!; if (one.has(s) || ((i - main) & 1 && !low.has(s) && rnd((i - left) * 131 + s) < 0.3)) h.moves[k * 2] = GONE; }
  });
  share(halves); return { halves, things, site };
}

/** Through which part of a front, from where to where, somebody `along` it and `out` metres before it sees what stands between a and b up to `deep` metres behind the glass. Whoever stands close looks far to both sides. */
export function through(a: number, b: number, along: number, out: number, deep: number): [number, number] { const k = deep / (Math.max(out, 0.02) + deep); return [Math.min(a, a + (along - a) * k), Math.max(b, b + (along - b) * k)]; }

/** Where a place for somebody has got to, once or several times or not at all, and whether the room is turned round there: whoever sits goes with the chair, whoever stands at a counter with the counter. */
export function seats(l: Layout, x: number, z: number, y: number, sits: boolean): { u: number; mirror: boolean }[] {
  const { W, R, door } = l.site, out: { u: number; mirror: boolean }[] = [];
  // the thing that this place belongs to: the smallest one around a seat, else the nearest one that stands on the floor
  let to = -1, best = sits ? 0.3 : 1; for (let i = 1; i < l.things.length; i++) { const t = l.things[i]!; if (t[1] > (sits ? 0.4 : 1.08) + y || t[4] < 0.3 + y) continue; const d = Math.hypot(Math.max(0, t[0] - x, x - t[3]), Math.max(0, t[2] - z, z - t[5])) + (sits ? 0.02 : 0.005) * (t[3] - t[0]); if (d < best) { best = d; to = i; } }
  for (const h of l.halves) {
    const m = h.mirror ? R[0]! - x : x; let u = h.shift + h.wide * m; if (to > 0) { const d = h.moves[to * 2]!; if (d >= GONE) continue; u = h.shift + m + d; } else if (u < h.from || u >= h.to) continue; if (u < 0.3 || u > W - 0.3) continue;
    if (door && !sits && Math.abs(u - door.u) < door.w / 2 + 0.35 && z < door.deep + FREE) continue; out.push({ u, mirror: h.mirror });
  }
  return out;
}
