/**
 * The signs of the city as tools/ready-signs.ts has hung them up once for everybody. Their pictures lie in cards, one for every corner of the city, instead of in pages in which they lie as they come: so whoever stands somewhere
 * needs ten small pictures instead of a square out of every page (render/cards.ts). `base.bin` is what there is to know of all signs; their shapes lie in files by place, fine ones and those for the distance apart.
 */
import type { Mat } from '../core/materials.ts';
import { type Crate, type Opened, Row, steps } from '../shared/dense.ts';
import type { CutList } from './cuts.ts';
import type { Glazing } from './fronts.ts';
import type { PackedGeo } from './pack.ts';

/** Pixels along the side of a card. */ export const CARD = 1024;
/** Small copies of so many cards, a quarter as wide, make one picture. */ export const IN_ONE = 16;
/** Metres along the side of the squares whose shapes share a file. */ const NEAR = 240, FAR = 480;
const square = (what: string, side: number, x: number, z: number): string => `${what}/${Math.floor(x / side)}_${Math.floor(z / side)}.bin`;
export const nearFile = (x: number, z: number): string => square('near', NEAR, x, z), farFile = (x: number, z: number): string => square('far', FAR, x, z);
export const cardFile = (k: number): string => `card/${k}.webp`, smallFile = (k: number): string => `small/${k}.webp`;

/** Signs of a square of 120 metres, seen from close by, from the street and from afar. The shapes have no corners here. */
export interface HungTile { x: number; z: number; lods: PackedGeo[] }
export interface Hung {
  /** The materials with the numbers that they have in these files. */ mats: Mat[]; /** In the order in which their shapes lie in the files, see `inFiles`. */ tiles: HungTile[]; glazing: Glazing; cuts: CutList;
  /** How many cards there are. The first of them are needed everywhere. */ cards: number; common: number; /** Flat [card, x, z, …]: where something hangs that is painted on it. */ near: Float32Array<ArrayBuffer>;
}
interface Note { mats: Mat[]; tiles: number; levels: number; cards: number; common: number; stickers: Glazing['stickers']; colours: string[]; boards: number; numbers: number; places: number; things: number; moving: number }

/** Where the shapes of a tile lie: file and number in it, for each of its levels. */
/** The files of all that can be seen from a place, the nearest first: fine shapes up to 150 metres (and what is only a little farther, where few pixels are drawn), the others up to 900. */
export function signsAround(tiles: readonly { x: number; z: number }[], { x, z }: { x: number; z: number }): string[] {
  const l = new Map<string, number>(), add = (f: string, d: number): void => { if (d < (l.get(f) ?? Infinity)) l.set(f, d); }; for (const t of tiles) { const d = Math.hypot(t.x - x, t.z - z); if (d < 250) add(nearFile(t.x, t.z), d); if (d < 1150) add(farFile(t.x, t.z), d + 250); } return [...l].sort((a, b) => a[1] - b[1]).map(([f]) => f);
}
export function inFiles(tiles: readonly { x: number; z: number }[]): (readonly [file: string, k: number])[][] {
  const n = new Map<string, number>(), take = (f: string): readonly [string, number] => { const k = n.get(f) ?? 0; n.set(f, k + 1); return [f, k]; };
  return tiles.map(({ x, z }) => [take(nearFile(x, z)), take(nearFile(x, z)), take(farFile(x, z))]);
}

/** Places to the centimetre, those of what can come loose to a millimetre. */ const CM = 100, MM = 1024;
const row = (l: ArrayLike<number>, unit = 1, from = 0, by = 1): Row => { const r = new Row(); for (let i = from; i < l.length; i += by) r.step(Math.round(l[i]! * unit)); return r; };
/** What of a sign moves in the wind: only the finest level says so, the others go by the same numbers. */ const KINDS = ['hang', 'skirt'] as const;
export function packHung(c: Crate, h: Hung): void {
  const parts = h.tiles.flatMap((t) => t.lods[0]!.parts), lods = h.tiles.flatMap((t) => t.lods), colours = [...new Set(h.glazing.boards.values())], boards = [...h.glazing.boards].sort((a, b) => a[0] - b[0]), numbers = [...h.glazing.numbers].sort((a, b) => a[0] - b[0]), at = h.cuts.at, wide = 4 * h.cuts.levels, things = at.length / 15;
  c.note({ mats: h.mats, tiles: h.tiles.length, levels: lods.length / h.tiles.length, cards: h.cards, common: h.common, stickers: h.glazing.stickers, colours, boards: boards.length, numbers: numbers.length, places: h.near.length / 3, things, moving: parts.length } satisfies Note)
    .add(row(h.tiles.map((t) => t.x)), row(h.tiles.map((t) => t.z)), row(lods.map((p) => p.n)), row(lods.map((p) => p.tris)), row(lods.map((p) => Math.ceil(p.r * CM))), ...[0, 1, 2].flatMap((k) => [row(lods.map((p) => Math.floor(p.min[k]! * CM))), row(lods.map((p) => Math.ceil(p.max[k]! * CM)))]))
    .add(row(h.tiles.map((t) => t.lods[0]!.parts.length)), row(parts.map((p) => { const k = KINDS.indexOf(p.kind as 'hang'); if (k < 0 || Object.keys(p).some((q) => !['kind', 'pivot', 'radius'].includes(q))) throw new Error(`nobody has written down yet how to keep this part of a sign: ${JSON.stringify(p)}`); return k; })), ...[0, 1, 2].map((k) => row(parts.map((p) => p.pivot[k]!), MM)), row(parts.map((p) => p.radius ?? 0.3), MM))
    .add(row(boards.map((b) => b[0])), row(boards.map((b) => colours.indexOf(b[1]))), row(numbers.map((q) => q[0])), ...[0, 1, 2, 3, 4].map((k) => row(numbers.map((q) => q[1].rect[k]!))), row(numbers.map((q) => q[1].w), CM), row(numbers.map((q) => q[1].h), CM))
    .add(...[0, 1, 2].map((k) => row(h.near, 1, k, 3)), ...Array.from({ length: 15 }, (_, k) => row(at, k ? MM : 1, k, 15)), ...Array.from({ length: wide }, (_, k) => row(h.cuts.ranges, 1, k, wide)));
}
export function openHung(o: Opened): Hung {
  const q = o.note<Note>(), n = q.tiles * q.levels, take = (k: number): Int32Array => steps(o.next(), k), [tx, tz, corners, tris, r] = [take(q.tiles), take(q.tiles), take(n), take(n), take(n)] as [Int32Array, Int32Array, Int32Array, Int32Array, Int32Array], [x0, x1, y0, y1, z0, z1] = Array.from({ length: 6 }, () => take(n)) as [Int32Array, Int32Array, Int32Array, Int32Array, Int32Array, Int32Array];
  const many = take(q.tiles), [kind, px, py, pz, pr] = Array.from({ length: 5 }, () => take(q.moving)) as [Int32Array, Int32Array, Int32Array, Int32Array, Int32Array]; let m = 0; const move = (n: number): PackedGeo['parts'] => Array.from({ length: n }, () => { const i = m++; return { kind: KINDS[kind[i]!]!, pivot: [px[i]! / MM, py[i]! / MM, pz[i]! / MM], radius: pr[i]! / MM }; });
  const tiles = Array.from({ length: q.tiles }, (_, t): HungTile => ({ x: tx[t]!, z: tz[t]!, lods: Array.from({ length: q.levels }, (_, l): PackedGeo => { const i = t * q.levels + l; return { buf: new ArrayBuffer(0), opaque: null, cut: null, n: corners[i]!, tris: tris[i]!, r: r[i]! / CM, min: [x0[i]! / CM, y0[i]! / CM, z0[i]! / CM], max: [x1[i]! / CM, y1[i]! / CM, z1[i]! / CM], panes: 0, halls: 0, ways: 0, parts: l ? [] : move(many[t]!) }; }) }));
  const shop = take(q.boards), colour = take(q.boards), own = take(q.numbers), rect = Array.from({ length: 5 }, () => take(q.numbers)), w = take(q.numbers), h = take(q.numbers), near = new Float32Array(q.places * 3); for (let k = 0; k < 3; k++) { const v = take(q.places); for (let i = 0; i < v.length; i++) near[i * 3 + k] = v[i]!; }
  const at = new Float32Array(q.things * 15), wide = 4 * q.levels, ranges = new Int32Array(q.things * wide); for (let k = 0; k < 15; k++) { const v = take(q.things), s = k ? 1 / MM : 1; for (let i = 0; i < v.length; i++) at[i * 15 + k] = v[i]! * s; } for (let k = 0; k < wide; k++) { const v = take(q.things); for (let i = 0; i < v.length; i++) ranges[i * wide + k] = v[i]!; }
  return {
    mats: q.mats, tiles, cards: q.cards, common: q.common, near, cuts: { at, ranges, levels: q.levels },
    glazing: { stickers: q.stickers, pageSize: CARD, boards: new Map(Array.from(shop, (s, i) => [s, q.colours[colour[i]!]!])), numbers: new Map(Array.from(own, (s, i) => [s, { rect: rect.map((l) => l[i]!) as [number, number, number, number, number], w: w[i]! / CM, h: h[i]! / CM }])) },
  };
}
