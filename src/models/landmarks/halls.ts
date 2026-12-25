/**
 * Halls behind the big glass fronts of landmarks. The panes are part of the model; what stands behind them (timber ribs, galleries,
 * stairs, visitors, the wall at the back) is worked out per pixel by src/render/wgsl/hall.wgsl from the numbers below.
 *
 * Give the glass `hall('agoLobby')` as material and metres on its surface as uv: u to the right seen from outside, v up. Panes, bars and
 * ribs are counted in these metres; floors, galleries and the back wall stand in the frame of the hall.
 */
import { defineMaterial, Emit } from '../../core/materials.ts';
import { ADD, FOURTH, RING as LOB, STORE, GROUND_RING as LOBLAWS_RING } from './loblaws-plan.ts';
import { lineEnds } from './stackt-plan.ts';

/** Bars in a row: one every `every` metres (one of them at 0), `half` their width, from `a` to `b` metres behind the glass. */
export interface Bars { every: number; half: number; a: number; b: number }
type RGB = [number, number, number];
export interface Hall {
  /** Where the glass line begins and ends on the plan (world): walk with the building on the left. */ from: [number, number]; to: [number, number];
  /** How far the line bulges out of this chord in the middle. */ bow?: number;
  /** Heights of floor and ceiling, distance of the back wall from the glass line (0 = a screen of glass that stands in the open). */ floor: number; ceil: number; deep: number;
  /** Galleries: height of a storey, how far they reach out of the back wall. */ storey?: number; gallery?: number;
  /** Panes: width, height; half width of the bars outside, upright and level (0 = none). */ pane: [number, number, number, number];
  posts?: Bars; rails?: Bars; /** Heavy ones further in, leaning by `lean` metres a metre. */ ribs?: Bars; lean?: number;
  /** Stairs: from (x, height) to (x, height), this far behind the glass line. */ stair?: [number, number, number, number, number];
  /** Visitors on a metre of floor, how far behind the glass; distance between lamps. */ people?: number; stand?: number; lamps?: number;
  /** When they come: 1 before the curtain rises, in the interval and after, 2 from noon until the last film, 3 while the museum is open, 4 in office hours, 5 from the first train to the last. */ life?: 1 | 2 | 3 | 4 | 5;
  /** Daylight just behind the glass, daylight from above on the back wall, strength of the lamps, 0 white … 1 warm. */ light: [number, number, number, number];
  /** Bars and ribs, back wall, floor, bars outside. */ bars: RGB; wall: RGB; ground: RGB; trim: RGB;
  /** How much the glass mirrors, straight on (coated double glazing 0.15). */ mirror?: number;
  /** White pattern burnt into the glass of the traced rooms (fritAt in hall.wgsl): share of the places that have a patch. */ frit?: number;
  /** What the back wall is made of. */ skin?: 'plain' | 'sheets' | 'slats' | 'shelves' | 'louvres';
  /** Escalators in the traced rooms: which way along the front they climb (1 or -1), height of the lower and of the upper floor. The picture of a moving step is looked up where it was a moment ago. */ rides?: [number, number, number];
  /** Instead of all this rooms out of ROOM_ORDER (src/shared/rooms.ts), traced beforehand, with their furniture and people, side by side behind the glass: only `from`, `to`, `floor`, `ceil`, `pane` and `mirror` count. */ rooms?: readonly Behind[];
  /** Panes of another hall in the same front, through which nobody of this one is to be seen: from, to (metres from the left end), height of their upper edge in the world. */ others?: readonly [u0: number, u1: number, top: number];
}
/** A room, from where to where, and where people walk in, in metres from the left end of the front; `until`: an office where the last one turns off the lamps at this hour (else they burn as long as lobbies.ts says). */
export type Behind = readonly [room: string, u0: number, u1: number, door?: number, until?: number];
const none: Bars = { every: 1e4, half: 0, a: 0, b: 0 };
/** No hall at all, but something drawn on a plain pane (see laceAt, beaconAt, tickerAt): 1 cast-iron fence, 1.56 m high, 2 stone balusters, 62 cm high, uv in metres; 3 lamps of a weather beacon; 4 running line of lights, 62 cm high; the ironwork of Osgoode Hall: 5 its fence between base and finials, 2.32 m high, 6 a leaf of its gates, 1.24 x 2.36 m, 7 arcade and crest over them, uv.x from the middle. */
const open = (kind: 1 | 2 | 3 | 4 | 5 | 6 | 7, bars: RGB): Hall => ({ from: [0, 0], to: [1, 0], floor: 0, ceil: 0, deep: -kind, pane: [9, 9, 0, 0], light: [0, 0, 0, 0], bars, wall: bars, ground: bars, trim: bars });

/** Plain panes with traced rooms behind them, from the left end of the front to the right, as seen from the street, in the world. The light is what rays and far models see of it: strength, 0 white … 1 warm. */
const behind = (from: [number, number], to: [number, number], floor: number, ceil: number, light: [number, number], ...rooms: Behind[]): Hall => ({ from, to, floor, ceil, deep: 1, pane: [99, 99, 0, 0], light: [0, 0, ...light], bars: [0, 0, 0], wall: [0, 0, 0], ground: [0, 0, 0], trim: [0.3, 0.28, 0.24], rooms });
/** Student Learning Centre of Toronto Metropolitan University: what stands in front of its floors from the south, from Yonge Street and from the library; white pattern in the glass, thick towards the sun. */
const SLC_AT = [6.19, 11.14, 16.09, 21.04, 25.99, 35.89, 40.84, 45.79, 51] as const, SLC_ROOMS: Record<'S' | 'W' | 'E', { a: [number, number]; b: [number, number]; much: number }> = { S: { a: [317.6, -1126.9], b: [353.2, -1126.9], much: 0.94 }, W: { a: [313.4, -1171], b: [316.6, -1128.6], much: 0.94 }, E: { a: [353.3, -1127], b: [353.3, -1176], much: 0.3 } };
/** Only the double storey is high enough for the study hall (6.4 m): in any other its ceiling would stand above the next floor, and those who walk there would be seen in the air. */
const SLC_KINDS: readonly (readonly string[])[] = [['openplan', 'loft', 'openplan'], ['loft', 'openplan', 'books', 'openplan'], ['openplan', 'meeting', 'loft', 'openplan']];
const SLC = Object.fromEntries((['S', 'W', 'E'] as const).flatMap((s) => [0, 1, 2, 3, 4, 5, 6, 7].map((j): [string, Hall] => { const { a, b, much } = SLC_ROOMS[s], L = Math.hypot(b[0] - a[0], b[1] - a[1]), kinds = SLC_KINDS[(j + (s === 'W' ? 3 : s === 'E' ? 1 : 0)) % SLC_KINDS.length]!, rooms: Behind[] = j === 4 ? [['campus', 0, L]] : kinds.map((k, i): Behind => [k, (L * i) / kinds.length, (L * (i + 1)) / kinds.length]); return [`slc${s}${j}`, { ...behind(a, b, SLC_AT[j]! + 0.35, SLC_AT[j + 1]! - 0.45, [1.25, 0.25], ...rooms), pane: [1.5, 2.475, 0.034, 0.042], trim: [0.2, 0.225, 0.225], mirror: 0.12, frit: much * [0.92, 0.8, 1, 0.86, 0.74, 0.95, 0.84, 1][j]! }]; }))) as Record<`slc${'S' | 'W' | 'E'}${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}`, Hall>;
/** Kerr Hall of Toronto Metropolitan University: three storeys behind every wall, class rooms, offices and laboratories; capital letters = towards the streets, small ones = towards the Quad. The bars of its steel windows are counted from the lower left corner of each. */
const KERR_AT: Record<string, readonly [[number, number], [number, number], number]> = { S: [[424.7, -1133.4], [584.9, -1133.4], 8], E: [[585.6, -1132.6], [585.6, -1293.7], 8], N: [[585.2, -1293.8], [423.4, -1293.8], 8], W: [[423.3, -1294], [423.3, -1133.3], 8], a: [[561.6, -1156.7], [532.5, -1156.7], 2], b: [[532.5, -1150.2], [476.5, -1150.2], 3], c: [[476.5, -1156.9], [447.3, -1156.9], 2], d: [[447.35, -1156.9], [447.35, -1186.4], 2], e: [[454.9, -1186.4], [454.9, -1262.1], 4], n: [[454.9, -1267.9], [561.7, -1267.9], 5], o: [[560.9, -1269.7], [560.9, -1156.7], 6] };
type KerrSide = 'S' | 'E' | 'N' | 'W' | 'a' | 'b' | 'c' | 'd' | 'e' | 'n' | 'o';
const KERR_ROOMS = ['openplan', 'meeting', 'openplan', 'books', 'meeting', 'openplan', 'loft'] as const;
const KERR = Object.fromEntries(Object.entries(KERR_AT).flatMap(([k, [a, b, n]], i) => [0, 1, 2].map((j): [string, Hall] => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [`kerr${k}${j}`, { ...behind(a, b, 2.95 + 4.15 * j, 6.5 + 4.15 * j, [0.85, 0.35], ...Array.from({ length: n }, (_, q): Behind => [KERR_ROOMS[(q * 3 + i * 2 + j) % KERR_ROOMS.length]!, (L * q) / n, (L * (q + 1)) / n])), pane: [2 / 3, 0.8, 0.026, 0.026], trim: [0.5, 0.5, 0.47], mirror: 0.15 }]; }))) as Record<`kerr${KerrSide}${0 | 1 | 2}`, Hall>;
/** Library and podium of Toronto Metropolitan University, the three open storeys under the closed block: south and east side of the library, the side of the podium towards Mandela Walk. */
const STACKS = (a: [number, number], b: [number, number], floor: number, ceil: number, ...kinds: string[]): Hall => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { ...behind(a, b, floor, ceil, [1, 0.35], ...kinds.map((k, i): Behind => [k, (L * i) / kinds.length, (L * (i + 1)) / kinds.length])), pane: [1.6, 9, 0.035, 0], trim: [0.09, 0.09, 0.09], mirror: 0.13 }; };
const LIBRARY = {
  libS0: STACKS([366.7, -1131.3], [400.8, -1131.3], 0.15, 3.6, 'cafe', 'reception', 'openplan'), libS1: STACKS([366.7, -1131.3], [400.8, -1131.3], 3.75, 7.35, 'books', 'openplan', 'books'), libS2: STACKS([366.7, -1131.3], [400.8, -1131.3], 8, 11.7, 'openplan', 'books', 'books'),
  libE0: STACKS([400.8, -1131.3], [400.8, -1153], 0.15, 3.6, 'openplan', 'reception'), libE1: STACKS([400.8, -1131.3], [400.8, -1153], 3.75, 7.35, 'books', 'openplan'), libE2: STACKS([400.8, -1131.3], [400.8, -1153], 8, 11.7, 'books', 'openplan'),
  podE0: STACKS([394.4, -1177], [394.4, -1258], 2.6, 5.7, 'openplan', 'cafe', 'meeting', 'openplan'), podE1: STACKS([395.4, -1172.4], [395.4, -1268], 6.4, 9.8, 'openplan', 'meeting', 'books', 'loft', 'openplan'), podE2: STACKS([395.4, -1172.4], [395.4, -1268], 12.9, 16.3, 'loft', 'openplan', 'meeting', 'openplan', 'books'),
};
const CAMPUS = {
  storeE: STACKS([401.2, -1086.3], [401.2, -1105], 0.15, 3.6, 'streetwear', 'books'), storeN: STACKS([399.8, -1106.76], [391.3, -1106.76], 0.15, 3.6, 'streetwear'), chang: STACKS([441.45, -1058.04], [425.6, -1058.04], 0.15, 3.9, 'lobby', 'openplan'),
  dccE: STACKS([588.64, -960.5], [588.64, -1002.4], 0.15, 5.2, 'openplan', 'loft', 'lobby', 'openplan'), dccE1: STACKS([588.64, -960.5], [588.64, -1002.4], 6.25, 11.3, 'loft', 'openplan', 'meeting', 'books'), dccN: STACKS([588.64, -1002.4], [588.64, -1024.2], 0.15, 4.3, 'cafe', 'openplan'), dccN1: STACKS([588.64, -1002.4], [588.64, -1024.2], 5.25, 9.4, 'openplan', 'loft'), dccS: STACKS([556.9, -960.46], [588.6, -960.46], 0.15, 4.9, 'openplan', 'cafe'), dccS1: STACKS([556.9, -960.46], [588.6, -960.46], 6.25, 11.3, 'meeting', 'openplan'),
  tedN: STACKS([171.4, -973.96], [84.95, -973.96], 0.15, 3.6, 'cosmetics', 'streetwear', 'shelves', 'furniture', 'shelves', 'streetwear'), tedW: STACKS([81.11, -968.2], [81.11, -918.2], 0.15, 3.4, 'streetwear', 'furniture', 'shelves', 'market'), tedC: STACKS([84.92, -973.96], [81.11, -970.16], 0.15, 3.7, 'shelves'), tedH: STACKS([181.65, -973.56], [171.4, -973.56], 0.15, 4.1, 'lobby', 'reception'),
  rccS: STACKS([647.8, -1141.6], [657.8, -1141.6], 0.15, 3.1, 'lobby'), rccN: STACKS([657.75, -1151.1], [647.7, -1151.1], 0.15, 3.1, 'openplan'), pitS: STACKS([658.5, -1210.1], [698.8, -1210.1], 0.15, 5.4, 'cafe', 'lobby', 'reception', 'loft', 'openplan'), pitE: STACKS([699.15, -1209.75], [699.15, -1188.7], 0.15, 5.4, 'lobby', 'books', 'loft'),
  heid: STACKS([516.94, -1073.9], [516.94, -1060.6], 0.15, 3.1, 'lobby', 'openplan'),
  variW: STACKS([614.99, -1103.1], [614.99, -971.95], 0.15, 3.1, 'lobby', 'openplan', 'loft', 'openplan', 'cafe', 'loft', 'openplan', 'meeting', 'loft', 'openplan'), variN: STACKS([626.8, -1103.14], [614.95, -1103.14], 0.15, 3.2, 'lobby', 'reception'),
  sheE: STACKS([716.44, -1284.4], [716.44, -1297.6], 0.1, 3.3, 'lobby', 'reception'), sheN: STACKS([716.4, -1297.64], [710.7, -1297.64], 0.1, 3.3, 'lobby'),
  sccA0: STACKS([556.65, -1103.4], [547.5, -1103.4], 0.15, 3.85, 'lobby'), sccA1: STACKS([556.65, -1103.4], [547.5, -1103.4], 5.1, 8.8, 'openplan'), sccB0: STACKS([547.5, -1103.9], [538, -1103.9], 0.15, 3.85, 'cafe'), sccB1: STACKS([547.5, -1103.9], [538, -1103.9], 5.1, 8.8, 'loft'),
};
/** What the foyers of the Four Seasons Centre share: pale floors and ceilings, dark-stained slats, warm light, hardly any mirror in the low-iron glass. */
const FOYER = { floor: 0.15, storey: 4.15, lamps: 1.75, life: 1, light: [0.44, 0.22, 1.2, 0.58], bars: [0.74, 0.75, 0.76], wall: [0.37, 0.255, 0.17], ground: [0.62, 0.55, 0.46], trim: [0.5, 0.52, 0.53], mirror: 0.075, rails: { every: 4.15, half: 0.035, a: 0.3, b: 0.42 } } satisfies Partial<Hall>;

/** Harbour Terrace: flats behind mirror glass, one entry for each storey of the west (w), north (n) and south front (s); g = rooms behind its columns. Cuts = where one room ends and the next begins. */
const FLAT = ['living', 'bedroom', 'living', 'kitchen', 'living', 'study', 'bedroom'] as const, HT_LOW = [0, 6.2, 9.9, 13.6, ...[0, 1, 2, 3].flatMap((i) => [5.6, 9.87, 12.2].map((u) => 13.6 + 12.2 * i + u)), 67, 71.5, 75.2], HT_HIGH = [0, 4.3, 9, 13.6, ...[0, 1, 2, 3].flatMap((i) => [3.7, 8.1, 12.2].map((u) => 13.6 + 12.2 * i + u)), 67, 71.5, 75.2];
const flats = (from: [number, number], to: [number, number], j: number, cuts: readonly number[]): Hall => ({ ...behind(from, to, 5.12 + 2.83 * j, 7.75 + 2.83 * j, [0.18, 0.75], ...cuts.slice(1).map((u, i): Behind => [FLAT[(i * 5 + j * 3) % 7]!, cuts[i]!, u])), mirror: 0.42 });
const TERRACE = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].flatMap((j): [string, Hall][] => [[`htW${j}`, flats([-1086.85, 753], [-1086.85, 828.2], j, j < 3 ? HT_LOW : j < 5 ? HT_HIGH : HT_HIGH.slice(0, 4))], [`htN${j}`, flats([-1055.7, 753], [-1084.6, 753], j, [0, 4.2, 8.6, 13.2, 17.4, 20.6, 23.4, 28.9])], ...(j < 5 ? [[`htS${j}`, flats([-1084.6, 828.55], [-1064, 828.55], j, [0, 4.9, 9.9, 14.9, 20.6])] as [string, Hall]] : [])])) as Record<`ht${'W' | 'N' | 'S'}${0 | 1 | 2 | 3 | 4 | 5 | 6}`, Hall>;
type Side = 'W' | 'S' | 'E' | 'N';
type LobName = `lob${'Store' | 'Desk' | 5 | 6 | 7 | 8}${Side}` | 'lobLowN' | 'lobLowW' | 'lobJoeW' | 'lobJoeS' | 'lobPharm' | 'lobCafe' | 'lobDoor' | 'lobDoorE';
/** Loblaws at Bathurst Street and Lake Shore Boulevard West, one front for each side (from the south-west corner on) and height: W and S are the streets, N the courtyard. `store`: the shop floor behind the old windows, `desk` and 5 to 8 the offices of its digital people. */
const LOBLAWS = ((): Record<LobName, Hall> => {
  const [x0, z0, , z1, x1, z2, x2, z3] = LOB, inn = (r: readonly number[], d = 0): Record<Side, [[number, number], [number, number]]> => { const [a, b, c, e] = [r[0]! + d, r[1]! + d, r[2]! - d, r[3]! - d]; return { W: [[a, b], [a, e]], S: [[a, e], [c, e]], E: [[c, e], [c, b]], N: [[c, b], [a, b]] }; };
  const wall: Record<Side, [[number, number], [number, number]]> = { W: [[x0 + 0.2, z0], [LOB[2] + 0.2, z1]], S: [[LOB[2], z1 - 0.2], [x1, z2 - 0.2]], E: [[x1 - 0.2, z2], [x2 - 0.2, z3]], N: [[x2, z3 + 0.2], [x0, z0 + 0.2]] }, low = inn(ADD.low.r), box = inn(ADD.box.r, ADD.box.inset), high = inn(ADD.high.r), out: Partial<Record<LobName, Hall>> = {};
  const len = ([a, b]: [[number, number], [number, number]]): number => Math.hypot(b[0] - a[0], b[1] - a[1]), put = (n: LobName, w: [[number, number], [number, number]], v: readonly [number, number], light: [number, number], mirror: number, ...rooms: Behind[]): void => { out[n] = { ...behind(w[0], w[1], v[0], v[1], light, ...rooms), mirror }; };
  /** Offices along a front of this length: rows of desks, a meeting room now and then. People go home at different hours, a few lights stay on late. */
  const desks = (L: number, k: number): Behind[] => { const l: Behind[] = []; let u = 0; for (let i = k; L - u > 0.5; i++) { const room = (['openplan', 'meeting', 'openplan', 'bureau', 'openplan', 'reception'] as const)[i % 6]!, w = room === 'openplan' ? 14.6 : 7.3, e = L - u - w < 4 ? L : u + w; l.push([room, u, e, undefined, [22, 21.4, 24, 20.6, 22.6, 19.9, 23.3][(i * 3 + k * 2) % 7]!]); u = e; } return l; };
  (['W', 'S', 'E', 'N'] as const).forEach((s, i) => {
    const L = len(wall[s]); put(`lobStore${s}`, wall[s], STORE, [1.5, 0.35], 0.1, ['supermarket', 0, L]); put(`lobDesk${s}`, wall[s], FOURTH, [0.9, 0.4], 0.1, ...desks(L, i));
    put(`lob5${s}`, low[s], [ADD.low.v[0] + 0.1, ADD.low.v[1]], [0.9, 0.4], 0.2, ...desks(len(low[s]), i + 1)); put(`lob6${s}`, box[s], [ADD.box.v[0] + ADD.box.edge, ADD.box.mid[0]], [0.9, 0.35], 0.26, ...desks(len(box[s]), i + 2)); put(`lob7${s}`, box[s], [ADD.box.mid[1], ADD.box.v[1] - ADD.box.edge], [0.9, 0.35], 0.26, ...desks(len(box[s]), i + 4)); put(`lob8${s}`, high[s], [ADD.high.v[0] + 0.1, ADD.high.v[1]], [0.9, 0.4], 0.2, ...desks(len(high[s]), i + 3));
  });
  const L = [len(wall.W), len(wall.S), len(wall.N)] as const, G = [0.17, 5.6] as const; put('lobLowN', wall.N, G, [1.6, 0.35], 0.09, ['pharmacy', 0, 67], ['storehall', 67, 82], ['supermarket', 82, L[2]]); out.lobLowN!.rides = [-1, 0.17, 6.3]; put('lobLowW', wall.W, G, [1.6, 0.35], 0.09, ['supermarket', 0, 12.75], ['pharmacy', 12.75, 24.85]); put('lobJoeW', wall.W, G, [1.5, 0.3], 0.09, ['boutique', 24.85, 37], ['boutique', 37, L[0]]); put('lobJoeS', wall.S, G, [1.5, 0.3], 0.09, ['boutique', 0, 20.8]); put('lobPharm', wall.S, G, [1.6, 0.25], 0.09, ['pharmacy', 20.8, 70]); put('lobCafe', wall.S, G, [1.4, 0.7], 0.09, ['cafe', 70, 76.2]); { const p = (i: number): [number, number] => [LOBLAWS_RING[i * 2]!, LOBLAWS_RING[i * 2 + 1]! - 0.2], w: [[number, number], [number, number]] = [p(3), p(4)]; put('lobDoor', w, G, [1.3, 0.5], 0.09, ['reception', 0, len(w)]); } put('lobDoorE', wall.E, G, [1.2, 0.4], 0.09, ['bureau', 5.6, 13], ['bureau', 13, 20.4]);
  return out as Record<LobName, Hall>;
})();
export const HALLS = {
  /** Glass that stands in the open, nothing behind it. */
  sail: { from: [0, 0], to: [1, 0], floor: 0, ceil: 0, deep: 0, pane: [9, 9, 0, 0], light: [0, 0, 0, 0], bars: [0, 0, 0], wall: [0, 0, 0], ground: [0, 0, 0], trim: [0.5, 0.5, 0.5] },
  /** Art Gallery of Ontario, ground floor under the band of glass: entrance hall, and the shop towards McCaul Street. */
  agoLobby: {
    from: [-618.4, -1005.2], to: [-749.1, -1005.2], bow: 2.05, floor: 0.75, ceil: 6.32, deep: 14, pane: [3.112, 2.785, 0.04, 0.045], posts: { every: 3.112, half: 0.05, a: 0.05, b: 0.22 },
    life: 3, people: 0.3, stand: 3.6, lamps: 2.4, light: [0.34, 0.1, 1, 0.55], bars: [0.35, 0.36, 0.37], wall: [0.82, 0.8, 0.76], ground: [0.52, 0.5, 0.47], trim: [0.24, 0.25, 0.26], skin: 'sheets',
  },
  agoShop: {
    from: [-611, -1005.06], to: [-618.4, -1005.26], floor: 0.15, ceil: 4.35, deep: 7, pane: [2.47, 4.2, 0.045, 0.05], posts: { every: 2.47, half: 0.05, a: 0.05, b: 0.22 },
    life: 3, people: 0.3, stand: 2.6, lamps: 1.8, light: [0.34, 0.1, 1.15, 0.6], bars: [0.35, 0.36, 0.37], wall: [0.8, 0.79, 0.77], ground: [0.6, 0.48, 0.34], trim: [0.24, 0.25, 0.26], skin: 'shelves',
  },
  /** Union Station: the tall windows over the ramps, the doors at the foot of them, those at the way to the trains in the Great Hall. */
  unionUpper: { ...behind([16.24, 187.94], [-63.76, 187.26], 0.1, 12.4, [1.1, 0.8], ['greathall', 0, 80, 40]), others: [34.2, 45.8, 0.56] },
  unionDown: behind([-17.41, 220.56], [-30.67, 220.44], -2, 1.3, [1.6, 0.6], ['concourse', 0, 13.26, 6.63]),
  unionLow: behind([-10.5, 187.61], [-37.02, 187.39], -1.9, 0.6, [1.6, 0.6], ['concourse', 0, 26.52, 13.26]),
  /** Hall of the airport train, one long room beside the track: walls of upright wooden slats, a bench along the glass (the zero of its uv lies at the height of the seat), columns. */
  unionPearson: { from: [-312, 240.29], to: [-210, 232.87], bow: -0.36, floor: 6.86, ceil: 9.86, deep: 6.2, pane: [1.5, 2.15, 0, 0], rails: { every: 999, half: 0.045, a: 0.75, b: 1.2 }, ribs: { every: 8.5, half: 0.17, a: 3.3, b: 3.64 }, life: 5, people: 0.32, stand: 3.1, lamps: 2.1, light: [0.42, 0.08, 0.9, 0.62], bars: [0.5, 0.37, 0.24], wall: [0.6, 0.45, 0.3], ground: [0.4, 0.39, 0.37], trim: [0.2, 0.21, 0.225], skin: 'slats', mirror: 0.11 },
  /** Canoe Landing Campus: gymnasium and entrance hall behind the glass to the boulevard, the club rooms at its west end, the hall seen from the street and from the passage. */
  campusFront: behind([-1266.2, 436.8], [-1316.5, 434.7], 0.15, 4.95, [1.5, 0.6], ['campus', 0, 28.4], ['reception', 28.4, 41, 34], ['cafe', 41, 50.35, 45]), campusUpper: behind([-1266.2, 436.8], [-1316.5, 434.7], 5.3, 8.6, [1.3, 0.6], ['gym', 0, 24], ['openplan', 24, 50.35]),
  campusSmall: behind([-1316.5, 434.7], [-1346.2, 431.3], 0.15, 4.2, [1.4, 0.6], ['books', 0, 14], ['gallery', 14, 29.9]), campusEast: behind([-1266.35, 452.4], [-1266.2, 436.8], 0.15, 4.95, [1.5, 0.6], ['campus', 0, 15.6]), campusHall: behind([-1266.55, 485.95], [-1266.35, 452.4], 0.15, 3.6, [1.4, 0.6], ['gym', 0, 14], ['bureau', 14, 33.6]),
  campusSide: behind([-1283, 485.95], [-1266.55, 485.95], 0.15, 3.6, [1.4, 0.6], ['gym', 0, 16.4]), campusWest: behind([-1359.65, 437.6], [-1357.9, 467], 0.15, 3.9, [1.4, 0.6], ['openplan', 0, 14], ['meeting', 14, 29.5]),
  /** Canada Life: three floors of panelled offices behind the columns, the marble lobby below. */
  canadaLife: { from: [-346.02, -632.6], to: [-346.02, -667.1], floor: 6, ceil: 18.3, deep: 6.5, storey: 4.1, gallery: 6.3, pane: [9, 9, 0, 0], life: 4, people: 0.1, stand: 2.4, lamps: 2.3, light: [0.34, 0.12, 0.8, 0.6], bars: [0.3, 0.3, 0.25], wall: [0.62, 0.5, 0.36], ground: [0.34, 0.24, 0.16], trim: [0.3, 0.3, 0.25], skin: 'sheets', mirror: 0.13 },
  canadaLobby: { from: [-343.17, -632.6], to: [-343.17, -667.1], floor: 0.17, ceil: 4.95, deep: 11, pane: [9, 9, 0, 0], life: 4, people: 0.16, stand: 5, lamps: 3.66, light: [0.36, 0.1, 1.1, 0.8], bars: [0.3, 0.3, 0.25], wall: [0.76, 0.68, 0.54], ground: [0.5, 0.45, 0.38], trim: [0.3, 0.3, 0.25], skin: 'sheets', mirror: 0.12 },
  /** City Room of the opera house: four storeys of foyer, the back wall of wooden slats, a glass stair between the upper rings. */
  fourSeasons: { ...behind([-281.15, -514.25], [-281.15, -462.25], 0.15, 16.75, [1.5, 0.75], ['cityroom', 0, 52]), pane: [2.6, 4.15, 0.012, 0.014], mirror: 0.075, trim: [0.5, 0.52, 0.53] },
  /** Lower foyer along Queen Street, and its end with the doors. */
  fourSeasonsQueen: { ...FOYER, from: [-225.5, -527.75], to: [-269.05, -528], ceil: 12.6, deep: 7.5, gallery: 4, pane: [2.55, 4.15, 0.02, 0.022], posts: { every: 5.1, half: 0.05, a: 0.3, b: 0.42 }, people: 0.38, stand: 2.6, skin: 'louvres' },
  fourSeasonsDoor: { ...FOYER, from: [-269.05, -528], to: [-269.05, -514.25], ceil: 12.6, deep: 13, gallery: 7, pane: [2.31, 4.15, 0.02, 0.022], people: 0.5, stand: 3.2 },
  /** Royal Alexandra: lobby and first-floor foyer in cream and gold over red carpet. */
  royalAlex: { from: [-505.2, -169.95], to: [-488.8, -169.95], floor: 0.17, ceil: 11.2, deep: 7.5, storey: 5.55, gallery: 7.3, pane: [9, 9, 0, 0], life: 1, people: 0.42, stand: 3, lamps: 2.05, light: [0.32, 0.1, 1.35, 0.95], bars: [0.42, 0.3, 0.16], wall: [0.8, 0.69, 0.5], ground: [0.4, 0.07, 0.07], trim: [0.3, 0.3, 0.25], skin: 'sheets', mirror: 0.11 },
  /** Princess of Wales: lobby with two balconies behind the glass front, cherry wood over red carpet. */
  princess: { from: [-651.8, -169.95], to: [-619.7, -169.95], floor: 0.17, ceil: 16.9, deep: 9.5, storey: 5.58, gallery: 5.2, pane: [1.38, 2.42, 0.022, 0.024], posts: { every: 1.38, half: 0.03, a: 0.05, b: 0.2 }, stair: [3, 0.17, 12.5, 5.75, 3.2], life: 1, people: 0.5, stand: 3, lamps: 2.1, light: [0.42, 0.16, 1.35, 0.5], bars: [0.6, 0.6, 0.58], wall: [0.4, 0.268, 0.19], ground: [0.44, 0.09, 0.085], trim: [0.55, 0.56, 0.56], skin: 'sheets', mirror: 0.1 },
  /** TIFF Lightbox: lobby behind the arcade (and, 4 m further out, the west end of the front), the restaurant floor over it, its end on John Street. */
  tiffLobby: { from: [-788.4, -173.2], to: [-716.6, -173.2], floor: 0.17, ceil: 4.95, deep: 13, pane: [1.45, 4.78, 0.02, 0.024], posts: { every: 2.9, half: 0.04, a: 0.05, b: 0.3 }, life: 2, people: 0.6, stand: 3.4, lamps: 2.6, light: [0.3, 0.08, 1.25, 0.62], bars: [0.3, 0.31, 0.32], wall: [0.5, 0.16, 0.11], ground: [0.36, 0.35, 0.34], trim: [0.2, 0.205, 0.215], skin: 'sheets', mirror: 0.12 },
  tiffUpper: { from: [-788.4, -169.7], to: [-700.9, -169.7], floor: 5.9, ceil: 10.6, deep: 11, pane: [1.5, 3.1, 0.02, 0.024], posts: { every: 3, half: 0.05, a: 0.05, b: 0.25 }, life: 2, people: 0.34, stand: 2.2, lamps: 1.7, light: [0.36, 0.1, 1.15, 0.85], bars: [0.3, 0.31, 0.32], wall: [0.56, 0.38, 0.2], ground: [0.4, 0.3, 0.2], trim: [0.2, 0.205, 0.215], skin: 'slats', mirror: 0.12 },
  tiffCorner: { from: [-700.9, -169.7], to: [-700.9, -184.4], floor: 5.9, ceil: 10.6, deep: 11, pane: [1.47, 3.1, 0.02, 0.024], posts: { every: 2.94, half: 0.05, a: 0.05, b: 0.25 }, life: 2, people: 0.34, stand: 2.2, lamps: 1.7, light: [0.36, 0.1, 1.15, 0.85], bars: [0.3, 0.31, 0.32], wall: [0.56, 0.38, 0.2], ground: [0.4, 0.3, 0.2], trim: [0.2, 0.205, 0.215], skin: 'slats', mirror: 0.12 },
  /** 299 Queen Street West: studios of the television people on the ground floor, dark blue and full of lamps. */
  muchQueen: { from: [-636.6, -527.33], to: [-677.25, -527.38], floor: 0.17, ceil: 4.85, deep: 9, pane: [9, 9, 0, 0], life: 2, people: 0.42, stand: 3, lamps: 1.9, light: [0.3, 0.06, 1.5, 0.3], bars: [0.2, 0.2, 0.21], wall: [0.15, 0.17, 0.28], ground: [0.24, 0.24, 0.26], trim: [0.2, 0.2, 0.21], skin: 'sheets', mirror: 0.12 },
  muchJohn: { from: [-676.63, -528], to: [-676.68, -461.1], floor: 0.17, ceil: 4.85, deep: 8, pane: [9, 9, 0, 0], life: 2, people: 0.3, stand: 2.6, lamps: 2.2, light: [0.32, 0.08, 1.2, 0.4], bars: [0.2, 0.2, 0.21], wall: [0.56, 0.52, 0.46], ground: [0.3, 0.29, 0.28], trim: [0.2, 0.2, 0.21], skin: 'sheets', mirror: 0.12 },
  /** Scotiabank Theatre: ticket hall behind the doors in the middle of the block, the slanted tube with its escalators along Richmond Street, the upper lobby at the corner of John Street: one room, seen through all their panes. */
  scotiaLobby: { ...behind([-696, -441.8], [-748, -441.8], 0.17, 24.97, [1.5, 0.4], ['cinema', 0, 52]), rides: [-1, 0.17, 14.9] },
  /** Royal York: the three doors under the canopy, and the tall windows of the lobby on both sides of them, half a storey up. */
  royalYorkDoors: behind([-106.35, 133.5], [-90.15, 133.59], 0.12, 4.4, [1.5, 0.9], ['grandhotel', 0, 16.2, 8.1]),
  royalYork: { ...behind([-149.55, 133.56], [-4.75, 134.37], 2.5, 8.6, [1.3, 0.9], ['grandhotel', 0, 144.8]), others: [44.4, 58.2, 4.3] },
  /** Hall of City Hall behind the glass under the square's upper walk: the library's wing, the doors, the curve at the foot of the east tower. */
  cityHallWest: behind([-78.85, -719.81], [-38.69, -709.83], 0.12, 5.6, [1.2, 0.35], ['marble', 0, 41.38]),
  cityHall: behind([-38.69, -709.83], [-0.93, -709.53], 0.12, 5.6, [1.4, 0.35], ['marble', 0, 37.76, 24]),
  cityHallEast: behind([-0.93, -709.53], [33.63, -685.27], 0.12, 5.6, [1.2, 0.35], ['marble', 0, 42.22]),
  /** Union Building, 212 King Street West: the pub behind its red door and along Simcoe Street, the room west of the porch, the hall behind the porch. */
  pubKing: behind([-396.1, -171.37], [-388.92, -171.37], 1.95, 6.65, [0.75, 1], ['tavern', 0, 7.18, 3.4]), pubSimcoe: behind([-389.2, -171.01], [-389.2, -226.41], 1.95, 6.65, [0.75, 1], ['tavern', 0, 55.4]),
  kingRoom: behind([-413.85, -171.37], [-406.05, -171.37], 1.95, 6.9, [0.9, 0.85], ['pub', 0, 7.8]), kingHall: behind([-402.92, -172.61], [-399.92, -172.61], 1.8, 6, [0.32, 0.9], ['marble', 0, 3, 1.5]),
  /** 831 Dundas Street West: the bar Dundas Video, and what is behind the windows of the brick house beside it. */
  videoBar: behind([-2031.5, -1138.66], [-2038.55, -1138.79], 0.49, 3.79, [1.1, 0.9], ['videobar', 0, 7.05, 1.85]), dundasNext: behind([-2038.55, -1138.79], [-2062.48, -1139.24], 0.2, 3.5, [1.1, 0.8], ['bureau', 0, 23.93]),
  oldCityHall: behind([115.5, -578.1], [131.6, -578.1], 3, 8.8, [1.1, 0.85], ['bankhall', 0, 16.1, 8.05]),
  /** Roy Thomson Hall: the lobby runs all round the drum. */
  thomsonWest: behind([-462.82, -119.88], [-462.27, -48.88], 0.12, 3.35, [1.3, 0.75], ['foyer', 0, 71]),
  thomsonSouth: behind([-463.03, -49.62], [-390.43, -50.19], 0.12, 3.35, [1.3, 0.75], ['foyer', 0, 72.6]),
  thomsonEast: behind([-391.18, -49.43], [-391.73, -120.43], 0.12, 3.35, [1.3, 0.75], ['foyer', 0, 35.5, 22.2], ['foyer', 35.5, 71, 39.9]),
  thomsonNorth: behind([-390.97, -119.68], [-463.57, -119.12], 0.12, 3.35, [1.3, 0.75], ['foyer', 0, 72.6, 4.5]),
  /** The long hall of the arena along the square, with the way to the trains. */
  arenaNorth: behind([-35.72, 414.23], [-37.27, 438.78], 0.15, 4, [1.7, 0.4], ['concourse', 0, 24.6, 12.3]),
  arena: behind([-37.27, 438.78], [-31.13, 468.92], 0.15, 4, [1.7, 0.4], ['concourse', 0, 30.76, 15.38]),
  arenaSouth: behind([-31.13, 468.92], [-27.85, 485.09], 0.15, 4, [1.7, 0.4], ['concourse', 0, 16.5, 4.13]),
  /** Gates of the Rogers Centre, clockwise from the north-west. */
  gateNorthEast: behind([-698.85, 287.3], [-720.05, 287.3], 0.15, 4.2, [1.6, 0.4], ['concourse', 0, 21.2, 10.6]),
  gateEast: behind([-696.25, 420.8], [-696.25, 352.9], 0.15, 4.95, [1.6, 0.4], ['concourse', 0, 67.9, 20.3]),
  gateSouthEast: behind([-744.46, 473.07], [-736.72, 467.3], 0.15, 4.2, [1.6, 0.4], ['concourse', 0, 9.66, 4.83]),
  gateSouth: behind([-807.37, 490.7], [-797.53, 490.7], 0.15, 4.2, [1.6, 0.4], ['concourse', 0, 9.84, 4.92]),
  gateSouthWest: behind([-868.18, 467.3], [-860.44, 473.07], 0.15, 4.2, [1.6, 0.4], ['concourse', 0, 9.66, 4.83]),
  gateWest: behind([-908.65, 352.9], [-908.65, 420.8], 0.15, 4.95, [1.6, 0.4], ['concourse', 0, 67.9, 20.3]),
  gateNorthWest: behind([-884.85, 287.3], [-906.05, 287.3], 0.15, 4.2, [1.6, 0.4], ['concourse', 0, 21.2, 10.6]),
  /** St. Lawrence Market behind the three stone arches on Front Street; the front of the aquarium beside its shell. */
  marketArches: behind([807.95, -12.62], [757.96, -11.53], 0.1, 8, [1.6, 0.8], ['market', 0, 50, 25]),
  aquariumFront: behind([-560.4, 394.1], [-535.7, 394.1], 2.53, 5.9, [1.1, 0.1], ['aquarium', 0, 24.7, 11]),
  /** Foot of the CN Tower: the doors, and the shop under the red glass. */
  towerDoors: behind([-661.3, 310.98], [-655.1, 310.98], 0.12, 3, [1.5, 0.35], ['marble', 0, 6.2, 4.6]),
  towerShop: behind([-653.73, 313.986], [-640.749, 327.722], 0.1, 3.1, [1.6, 0.4], ['concourse', 0, 18.9]),
  /** The Well, pavement level: shops behind the arcade on the north side of the lane from west to east, then those on the south side from east to west. The rooms stand in the order seen from the lane; names are in the-well.ts. */
  wellN1: behind([-1325.6, 66.4], [-1283.8, 67.6], 0.15, 4.2, [1.5, 0.5], ['bank', 0, 13.2, 6.6], ['gifts', 13.2, 28.6, 21], ['gym', 28.6, 41.8, 35]), wellN2: behind([-1269.66, 69.07], [-1252.95, 73.22], 0.15, 4.2, [1.5, 0.6], ['furniture', 0, 17.2, 9]), wellN3: behind([-1252.95, 73.22], [-1237.21, 79.04], 0.15, 4.2, [1.5, 0.6], ['furniture', 0, 6], ['gallery', 6, 16.78, 11]),
  wellN4: behind([-1237.21, 79.04], [-1222.58, 85.7], 0.15, 4.2, [1.5, 0.6], ['boutique', 0, 16.07, 6]), wellN5: behind([-1209, 92.78], [-1165.5, 117.09], 0.15, 4.6, [1.5, 0.6], ['furniture', 0, 14.6, 7], ['gifts', 14.6, 29, 22], ['lobby', 29, 36.4, 32.7], ['cafe', 36.4, 49.8, 43]),
  wellS1: behind([-1286.8, 85.4], [-1321.8, 85.4], 0.15, 4.4, [1.5, 0.7], ['restaurant', 0, 14.6, 8], ['bakery', 14.6, 25.4, 20], ['gifts', 25.4, 35, 30]), wellS2: behind([-1169, 134.76], [-1236.3, 99.7], 0.15, 4.6, [1.5, 0.5], ['streetwear', 0, 20], ['lobby', 20, 28, 24], ['shoes', 28, 42, 35], ['jewelry', 42, 52, 47], ['cosmetics', 52, 75.88, 62]),
  wellS3: behind([-1236.3, 99.7], [-1252.8, 93.9], 0.15, 4.6, [1.5, 0.5], ['cosmetics', 0, 8.6], ['streetwear', 8.6, 17.49]), wellS4: behind([-1252.8, 93.9], [-1267.9, 90.3], 0.15, 4.6, [1.5, 0.5], ['streetwear', 0, 15.52, 5]),
  /** The gallery over them. */
  wellT1: behind([-1325.6, 66.4], [-1283.8, 67.6], 5.75, 9.7, [1.2, 0.5], ['restaurant', 0, 6.7, 3.4], ['trattoria', 6.7, 13.4, 11], ['restaurant', 13.4, 20, 16.7], ['openplan', 20, 27.2], ['meeting', 27.2, 34.5], ['openplan', 34.5, 41.8]), wellT2: behind([-1269.66, 69.07], [-1252.95, 73.22], 5.75, 9.7, [1.2, 0.4], ['clinic', 0, 17.2, 9]), wellT3: behind([-1252.95, 73.22], [-1237.21, 79.04], 5.75, 9.7, [1.2, 0.4], ['bureau', 0, 16.78, 8]), wellT4: behind([-1237.21, 79.04], [-1222.58, 85.7], 5.75, 9.7, [1.2, 0.4], ['gym', 0, 16.07, 8]),
  wellT5: behind([-1169, 134.76], [-1236.3, 99.7], 5.75, 9.7, [1.2, 0.5], ['openplan', 0, 6.8], ['meeting', 6.8, 13.6], ['openplan', 13.6, 20.4], ['meeting', 20.4, 27.2], ['openplan', 27.2, 34], ['noodles', 34, 41, 37.5], ['restaurant', 41, 48, 44.5], ['trattoria', 48, 55, 51.5], ['restaurant', 55, 62, 58.5], ['noodles', 62, 69, 65.5], ['trattoria', 69, 75.88, 72.4]), wellT6: behind([-1236.3, 99.7], [-1252.8, 93.9], 5.75, 9.7, [1.2, 0.5], ['gym', 0, 17.49, 8]), wellT7: behind([-1252.8, 93.9], [-1267.9, 90.3], 5.75, 9.7, [1.2, 0.5], ['reception', 0, 15.52, 8]), wellT8: behind([-1286.8, 85.4], [-1321.8, 85.4], 5.75, 9.9, [1.2, 0.7], ['restaurant', 0, 7, 3.5], ['trattoria', 7, 14, 10.5], ['restaurant', 14, 21, 17.5], ['diner', 21, 28, 24.5], ['restaurant', 28, 35, 31.5]), wellT9: behind([-1209, 92.78], [-1165.5, 117.09], 5.75, 9.7, [1.2, 0.5], ['openplan', 0, 7.1], ['meeting', 7.1, 14.2], ['openplan', 14.2, 21.3], ['reception', 21.3, 28.4, 24.8], ['openplan', 28.4, 35.5], ['meeting', 35.5, 42.6], ['openplan', 42.6, 49.8]),
  /** The sunken street: north side from west to east, south side from east to west, then West Avenue: west side, east side north and south of the lane. */
  wellL1: behind([-1326, 69.6], [-1283.4, 70.4], -5.45, -1.6, [1.6, 0.6], ['barber', 0, 8, 4], ['gallery', 8, 16, 12], ['optician', 16, 24, 20], ['nails', 24, 33, 28], ['convenience', 33, 42.6, 38]), wellL2: behind([-1270.46, 72.27], [-1253.92, 76.38], -5.45, -1.6, [1.6, 0.6], ['counter', 0, 17.04, 9]), wellL3: behind([-1253.92, 76.38], [-1238.47, 82.09], -5.45, -1.6, [1.6, 0.6], ['sushi', 0, 8.2, 4], ['pizza', 8.2, 16.47, 12]),
  wellL4: behind([-1238.47, 82.09], [-1223.95, 88.7], -5.45, -1.6, [1.6, 0.6], ['bakery', 0, 8, 4], ['tea', 8, 15.95, 12]), wellL5: behind([-1218.93, 91.01], [-1181.6, 111.88], -5.45, -1.6, [1.6, 0.5], ['gifts', 0, 8.7], ['furniture', 8.7, 17.4, 13], ['boutique', 17.4, 26], ['hair', 26, 34, 30], ['florist', 34, 42.78, 38]),
  wellL6: behind([-1284, 79.8], [-1332.6, 79.3], -5.45, -1.6, [1.6, 0.7], ['market', 0, 20, 10], ['counter', 20, 33, 26], ['diner', 33, 48.6, 40]), wellL7: behind([-1187.2, 122.33], [-1229.07, 99.64], -5.45, -1.6, [1.6, 0.6], ['noodles', 0, 12, 6], ['trattoria', 12, 26, 19], ['grocery', 26, 33.2], ['grocery', 33.2, 40.4, 37], ['bakery', 40.4, 47.62]), wellL8: behind([-1229.07, 99.64], [-1243.13, 93.25], -5.45, -1.6, [1.6, 0.7], ['market', 0, 15.44, 7]), wellL9: behind([-1243.13, 93.25], [-1257.48, 87.87], -5.45, -1.6, [1.6, 0.7], ['counter', 0, 15.33, 7]), wellL10: behind([-1257.48, 87.87], [-1271.34, 84.48], -5.45, -1.6, [1.6, 0.7], ['market', 0, 14.27, 7]),
  wellL11: behind([-1344.1, 108.3], [-1344.1, 61.7], -5.45, -1.6, [1.7, 0.3], ['pharmacy', 0, 8, 6], ['cosmetics', 8, 16], ['convenience', 16, 24], ['grocery', 24, 31.5], ['grocery', 31.5, 39, 34], ['bakery', 39, 46.6]), wellL12: behind([-1332.7, 61.7], [-1332.7, 69.9], -5.45, -1.6, [1.5, 0.7], ['tea', 0, 8.2, 4]), wellL13: behind([-1332.7, 79.2], [-1332.7, 108.3], -5.45, -1.6, [1.5, 0.5], ['clinic', 0, 15, 7], ['cafe', 15, 29.1, 22]),
  /** West Avenue at pavement level: numbers 455 and 480 on the west side, 437 and 460 on the east side. */
  wellW1: behind([-1350.55, 91.4], [-1349.5, 24], 0.15, 4.4, [1.5, 0.6], ['florist', 0, 10, 5], ['gallery', 10, 22, 16], ['books', 22, 54, 38], ['restaurant', 54, 67.4, 60]), wellW2: behind([-1352.35, 150.5], [-1351.45, 106], 0.15, 4.8, [1.5, 0.8], ['pub', 0, 18, 9], ['cafe', 18, 30, 24], ['roastery', 30, 44.5, 37]), wellW3: behind([-1324.77, 24], [-1325.55, 66], 0.15, 4.4, [1.5, 0.5], ['gallery', 0, 14, 7], ['boutique', 14, 29, 21], ['bank', 29, 42, 36]),
  wellW4: behind([-1321.8, 85.5], [-1322.6, 146], 0.15, 4.4, [1.5, 0.7], ['gifts', 0, 9], ['tea', 9, 20, 14], ['cafe', 20, 32, 26], ['trattoria', 32, 47, 39], ['gym', 47, 60.5, 54]), wellT10: behind([-1321.8, 85.5], [-1322.6, 146], 5.75, 9.9, [1.2, 0.6], ['restaurant', 0, 8, 4], ['trattoria', 8, 16, 12], ['restaurant', 16, 24, 20], ['gym', 24, 31.3], ['gym', 31.3, 38.6], ['reception', 38.6, 45.9, 42.2], ['gym', 45.9, 53.2], ['gym', 53.2, 60.5]),
  /** Front Street West from west to east, Spadina Avenue, Wellington Street West from east to west. */
  wellF1: behind([-1396.6, 158.42], [-1357.2, 156.2], 0.15, 4.8, [1.5, 0.7], ['cafe', 0, 12, 6], ['bureau', 12, 25, 18], ['pub', 25, 39.46, 32]), wellF2: behind([-1322.6, 152.62], [-1287.7, 150.5], 0.15, 4.4, [1.5, 0.6], ['gym', 0, 12.6, 6], ['lobby', 12.6, 20, 16], ['pizza', 20, 34.96, 27]), wellF3: behind([-1267.8, 148.95], [-1243.1, 146.8], 0.15, 3.9, [1.6, 0.5], ['lobby', 0, 8, 4], ['bank', 8, 24.79, 14]),
  wellF4: behind([-1243.1, 146.8], [-1168.8, 141.9], 0.15, 3.9, [1.6, 0.5], ['tea', 0, 11, 5], ['convenience', 11, 24, 18], ['bakery', 24, 36, 30], ['lobby', 36, 44, 40], ['streetwear', 44, 74.46, 60]), wellP1: behind([-1159.62, 116.4], [-1159.18, 78], 0.15, 9.4, [1.7, 0.4], ['marble', 0, 38.4, 19]), wellP2: behind([-1159.12, 76.6], [-1158.95, 62.6], 0.15, 4.6, [1.4, 0.5], ['bureau', 0, 14, 7]),
  /** The rounded ends of the shops and of the lobby at the corner, two glazed ends of houses where the lane bends. */
  wellC1: behind([-1167.76, 142.68], [-1164.16, 137.88], 0.15, 4.4, [1.5, 0.5], ['streetwear', 0, 6]), wellC2: behind([-1165.5, 117.85], [-1159.6, 117.85], 0.15, 9.4, [1.7, 0.4], ['marble', 0, 5.9]), wellC3: behind([-1222.324, 85.862], [-1217.721, 87.981], 0.15, 3.6, [1.4, 0.6], ['reception', 0, 5.07]), wellC4: behind([-1217.188, 88.251], [-1209.244, 92.69], 0.15, 3.6, [1.4, 0.6], ['florist', 0, 9.1, 4.5]),
  wellR1: behind([-1350, 22.35], [-1366.4, 22.15], 0.15, 4.3, [1.5, 0.8], ['restaurant', 0, 16.4, 8]), wellR2: behind([-1379.7, 21.95], [-1396.5, 21.65], 0.15, 4.3, [1.5, 0.8], ['pub', 0, 16.8, 8]), wellR3: behind([-1280.7, 23.45], [-1295, 23.25], 0.15, 4.3, [1.5, 0.8], ['restaurant', 0, 14.3, 7]), wellR4: behind([-1307, 23.05], [-1324.5, 22.75], 0.15, 4.3, [1.5, 0.7], ['diner', 0, 17.5, 8]),
  wellR5: behind([-1221, 24.65], [-1243.4, 24.25], 0.15, 4.3, [1.5, 0.8], ['trattoria', 0, 22.4, 10]), wellR6: behind([-1254.8, 24.05], [-1270.4, 23.85], 0.15, 4.3, [1.4, 0.9], ['cocktail', 0, 15.6, 7]),
  /** Canadian Broadcasting Centre. Front Street from west to east: sports bar at the corner, doors and window of the studio, newsstand, the high hall under the drum with the galleries of the atrium behind it, museum. */
  cbcPizza: behind([-673.2, 123.9], [-659.2, 123.9], 0.165, 4.6, [1.7, 0.7], ['pub', 0, 14, 10.6]), cbcPizzaWest: behind([-673.2, 101.8], [-673.2, 123.9], 0.165, 4.2, [1.6, 0.7], ['pub', 0, 22.1, 5]),
  cbcGouldDoor: behind([-618.9, 121.9], [-613, 121.9], 0.165, 3, [1.7, 0.7], ['foyer', 0, 5.9, 2.95]), cbcGould: behind([-611.9, 120.4], [-604.2, 120.4], 0.165, 5.6, [1.4, 0.6], ['gallery', 0, 7.7]), cbcNews: behind([-603.2, 120.4], [-593.6, 120.4], 0.165, 4.4, [1.7, 0.3], ['convenience', 0, 9.6, 4.8]),
  cbcHall: { from: [-590.3, 118], to: [-575.4, 118], floor: 0.165, ceil: 43, deep: 30, storey: 4.572, gallery: 6, pane: [1.49, 3.05, 0.03, 0.035], posts: { every: 4.967, half: 0.09, a: 0.06, b: 0.34 }, life: 4, people: 0.2, stand: 4.5, lamps: 3, light: [0.5, 0.5, 1.2, 0.5], bars: [0.6, 0.61, 0.62], wall: [0.86, 0.85, 0.82], ground: [0.52, 0.5, 0.52], trim: [0.12, 0.125, 0.13], mirror: 0.12 },
  /** In the walls of that hall: porters, coffee, a show at the far end of the atrium. */
  cbcDesk: behind([-592.6, 113], [-599.9, 95], 0.19, 4.2, [1.4, 0.5], ['reception', 0, 19.4]), cbcKiosk: behind([-575.32, 104], [-575.32, 116], 0.19, 4.2, [1.5, 0.6], ['cafe', 0, 12, 6]), cbcFar: behind([-604, 48.44], [-585, 48.44], 0.19, 4.6, [1.4, 0.4], ['gallery', 0, 19]),
  cbcMuseum: behind([-575.4, 122.1], [-569.5, 122.1], 0.165, 5.6, [1.4, 0.6], ['gifts', 0, 5.9, 2.95]),
  /** Simcoe Park from south to north: the way into the atrium, offices under the white roof, the breakfast place at the corner of Wellington Street. */
  cbcPark: { from: [-570.4, 102], to: [-570.4, 90], floor: 0.165, ceil: 34, deep: 26, storey: 4.572, gallery: 5, pane: [1.5, 2.9, 0.03, 0.035], life: 4, people: 0.18, stand: 4, lamps: 3, light: [0.45, 0.5, 1.2, 0.5], bars: [0.6, 0.61, 0.62], wall: [0.86, 0.85, 0.82], ground: [0.52, 0.5, 0.52], trim: [0.12, 0.125, 0.13], mirror: 0.12 },
  cbcArcade: behind([-569.5, 89.8], [-569.5, 61.3], 0.165, 4.2, [1.3, 0.4], ['cafe', 0, 12, 6], ['openplan', 12, 28.5]), cbcGrillEast: behind([-565.7, 24.7], [-565.7, 7], 0.165, 4.4, [1.4, 0.6], ['bureau', 0, 7.2], ['diner', 7.2, 17.7]),
  /** Wellington Street from east to west, John Street from north to south. */
  cbcGrill: behind([-565.7, 7], [-577.6, 7], 0.165, 4.4, [1.5, 0.7], ['diner', 0, 11.9, 4.45]), cbcNorth: behind([-577.6, 7], [-629.6, 7], 0.165, 4.4, [1.4, 0.4], ['openplan', 0, 17.8], ['bureau', 17.8, 35.9], ['reception', 35.9, 52, 47.45]), cbcBevy: behind([-655.3, 7], [-664.9, 7], 0.165, 4.4, [1.6, 0.7], ['cafe', 0, 9.6, 5]),
  cbcWest: behind([-675.3, 7], [-675.3, 45.2], 0.165, 4.4, [1.3, 0.4], ['meeting', 0, 9], ['bureau', 9, 27], ['openplan', 27, 38.2]), cbcJohn25: behind([-674.2, 45.4], [-674.2, 60.1], 0.165, 4.6, [1.5, 0.5], ['reception', 0, 14.7, 7.35]), cbcJohn: behind([-675.5, 82.5], [-675.5, 101.8], 0.165, 3.05, [1.6, 0.5], ['bank', 0, 11.5, 5.7], ['barber', 11.5, 19.3, 15.4]),
  ticker: open(4, [0.02, 0.02, 0.022]), ironFence: open(1, [0.13, 0.135, 0.14]), osgoodeFence: open(5, [0.075, 0.078, 0.082]), osgoodeLeaf: open(6, [0.07, 0.073, 0.077]), osgoodeCrest: open(7, [0.07, 0.073, 0.077]), osgoodeCarving: open(6, [0.66, 0.62, 0.53]), osgoodeBalusters: open(2, [0.8, 0.745, 0.63]), beacon: open(3, [0.3, 0.3, 0.3]),
  /** The same building: shops under its stand on Yonge Street and the floor over them, the doors at the top of the stairs, the lobby beside them, the way in from Gould Street. */
  ...KERR, ...LIBRARY, ...CAMPUS, ...SLC, slcShops: behind([314.12, -1175.4], [314.12, -1129.4], 0.15, 3.35, [1.5, 0.5], ['cafe', 0, 12.4, 6], ['streetwear', 12.4, 25, 19], ['convenience', 25, 46, 31]), slcOver: behind([314.12, -1175.4], [314.12, -1137.9], 3.75, 7.1, [1, 0.4], ['books', 0, 12.4], ['streetwear', 12.4, 25], ['openplan', 25, 37.5]),
  slcDoors: behind([317.6, -1146.5], [329.4, -1144.8], 3.14, 10.2, [1.5, 0.4], ['campus', 0, 11.92, 6]), slcSide: behind([329.4, -1144.8], [329.8, -1140.1], 3.14, 10.6, [1.5, 0.4], ['campus', 0, 4.72]), slcLobby: behind([329.8, -1140.1], [342.5, -1138.6], 3.14, 10.6, [1.5, 0.4], ['campus', 0, 12.79]), slcFlank: behind([342.5, -1138.6], [343.1, -1132.4], 0.15, 6.2, [1.5, 0.4], ['campus', 0, 6.23]), slcGould: behind([343.1, -1132.4], [350.6, -1132.4], 0.15, 6.2, [1.5, 0.4], ['campus', 0, 7.5, 3.7]),
  // The Image Centre and the School of Image Arts: gallery at the pond, coffee at the corner, labs and offices above
  imgPond: behind([454, -1107.4], [454, -1075.7], 0.15, 3.2, [1.2, 0.4], ['gallery', 0, 15], ['openplan', 15, 31.7]), imgSouth: behind([458.45, -1075.7], [458.45, -1027.83], 0.15, 3.2, [1, 0.4], ['openplan', 0, 47.9]), imgGould: behind([489.17, -1107.98], [453.45, -1107.98], 0.15, 3.2, [1.3, 0.6], ['cafe', 0, 12], ['gallery', 12, 35.7]), imgDoor: behind([489.17, -1090.5], [489.17, -1107.98], 0.15, 3.2, [1.5, 0.4], ['lobby', 0, 9.3, 3], ['cafe', 9.3, 17.5]), imgBack: behind([494.88, -1090.5], [489.17, -1090.5], 0.15, 3.2, [1.3, 0.4], ['gallery', 0, 5.7]), imgBond: behind([494.88, -1028.6], [494.88, -1090.5], 0.15, 3.2, [0.8, 0.3], ['loft', 0, 20.6], ['openplan', 20.6, 41.2], ['gallery', 41.2, 61.9]),
  imgNorth1: behind([494.89, -1107.98], [453.45, -1107.98], 3.9, 7.45, [1.35, 0.2], ['openplan', 0, 13], ['books', 13, 27], ['openplan', 27, 41.4]), imgNorth2: behind([494.89, -1107.98], [453.45, -1107.98], 8.5, 12.1, [1.35, 0.2], ['loft', 0, 13], ['openplan', 13, 36.9]), imgEast1: behind([494.88, -1025.02], [494.88, -1107.98], 3.9, 7.45, [1.2, 0.2], ['openplan', 0, 24], ['loft', 24, 47], ['openplan', 47, 75]), imgEast2: behind([494.88, -1025.02], [494.88, -1107.98], 8.5, 12.1, [1.2, 0.2], ['openplan', 0, 47], ['meeting', 47, 60], ['openplan', 60, 75]),
  ...LOBLAWS,
  ...TERRACE, htG: { ...behind([-1082.8, 760], [-1082.8, 820.2], 1.15, 4.6, [0.4, 0.5], ['bureau', 0, 8.14], ['openplan', 8.14, 16.28], ['lobby', 16.28, 24.42, 20.35], ['gym', 24.42, 36.63], ['bureau', 36.63, 44.77], ['openplan', 44.77, 60.2]), mirror: 0.2 }, htGN: { ...behind([-1067, 760], [-1082.8, 760], 1.15, 4.6, [0.4, 0.5], ['lobby', 0, 8.14, 4], ['bureau', 8.14, 15.8]), mirror: 0.2 },
  /** Gallery of the Enercare Centre along Princes' Boulevard: 250 m in a slight bow, buff walls behind green glass. */
  enercare: {
    from: [-3031.9, 632.8], to: [-2779.2, 618.4], bow: 11.6, floor: 0.15, ceil: 13.5, deep: 9.2, storey: 6.4, gallery: 2.6, pane: [1.525, 1.8, 0.03, 0.04], posts: { every: 3.05, half: 0.12, a: 0.06, b: 0.4 }, rails: { every: 1.8, half: 0.04, a: 0.05, b: 0.2 }, ribs: { every: 9.15, half: 0.18, a: 1.2, b: 1.7 },
    life: 4, people: 0.08, stand: 5, lamps: 3.05, light: [0.4, 0.35, 0.95, 0.45], bars: [0.42, 0.5, 0.48], wall: [0.5, 0.55, 0.42], ground: [0.36, 0.44, 0.4], trim: [0.5, 0.52, 0.52], mirror: 0.17,
  },
  // STACKT market: the shops in steel boxes that one looks into without going in
  stacktStreet: behind(...lineEnds('stacktStreet'), 0.235, 2.78, [1.1, 0.6], ['gifts', 0, 4.95], ['jewelry', 4.95, 7.425], ['bakery', 7.425, 12.375], ['cafe', 12.375, 17.325], ['tea', 17.325, 19.8], ['shoes', 19.8, 24.75], ['boutique', 24.75, 29.7]),
  stacktLane: behind(...lineEnds('stacktLane'), 0.235, 2.78, [1.1, 0.6], ['gifts', 0, 4.95], ['cosmetics', 4.95, 9.9], ['jewelry', 9.9, 17.325]),
  stacktNorth: behind(...lineEnds('stacktNorth'), 0.235, 2.78, [1.1, 0.6], ['streetwear', 0, 4.95], ['optician', 4.95, 9.9], ['sweets', 9.9, 12.375], ['boutique', 12.375, 17.325], ['gifts', 17.325, 19.8]),
  stacktRow: behind(...lineEnds('stacktRow'), 0.235, 2.78, [1.1, 0.6], ['gifts', 0, 4.95], ['cosmetics', 4.95, 7.425], ['hair', 7.425, 12.375], ['jewelry', 12.375, 14.85]),
  stacktCourt: behind(...lineEnds('stacktCourt'), 0.235, 2.78, [1.1, 0.6], ['counter', 0, 2.475], ['gallery', 2.475, 9.9], ['books', 9.9, 14.85], ['cosmetics', 14.85, 17.325], ['gifts', 17.325, 19.8]),
  stacktEnd: behind(...lineEnds('stacktEnd'), 0.235, 2.78, [1, 0.6], ['restaurant', 0, 7.425], ['bureau', 7.425, 14.85]),
} satisfies Record<string, Hall>;
export type HallName = keyof typeof HALLS;

const NAMES = Object.keys(HALLS) as HallName[], PREFIX = 'lm.hall.';
/** Far models and rays see a plain pane that glows at night. */
const MATS = NAMES.map((k) => { const h: Hall = HALLS[k], [, , e, w] = h.light; if (h.deep < 0) return defineMaterial(PREFIX + k, { color: h.bars, rough: 0.55, noSnow: true }); return defineMaterial(PREFIX + k, { color: [0.12, 0.13, 0.13], rough: 0.03, glass: true, noSnow: true, emissive: [1, 0.95 - 0.17 * w, 0.88 - 0.38 * w], emit: 0.9 * e, channel: Emit.Interior }); });
export const hall = (k: HallName): number => MATS[NAMES.indexOf(k)]!;

/** For src/world/mats.ts: which hall a material shows, -1 = none. */
export const hallIndex = (material: string): number => (material.startsWith(PREFIX) ? NAMES.indexOf(material.slice(PREFIX.length) as HallName) : -1);
/** Every room behind the glass of landmarks, in the order of their records (see src/world/lobbies.ts). */
export const ROOM_PANES: readonly { hall: HallName; of: Behind }[] = NAMES.flatMap((hall) => ((HALLS[hall] as Hall).rooms ?? []).map((of) => ({ hall, of })));
/** The table as the shader reads it: struct Hall, 48 words each. `record` = number of the record in the buffer of the shops that belongs to the first of ROOM_PANES. */
export function hallData(record: number): Uint8Array {
  const f = new Float32Array(NAMES.length * 48), u = new Uint32Array(f.buffer), rgb = (c: RGB, top = 0) => (c.reduce((s, v, i) => s | (Math.round(v * 255) << (8 * i)), 0) | (top << 24)) >>> 0;
  NAMES.forEach((k, i) => {
    const h: Hall = HALLS[k], L = Math.hypot(h.to[0] - h.from[0], h.to[1] - h.from[1]), b = (q: Bars = none) => [q.every, q.half, q.a, q.b], s = h.stair ?? [0, 0, 0, 0, 0];
    f.set([...h.from, (h.to[0] - h.from[0]) / L, (h.to[1] - h.from[1]) / L, L, h.floor, h.ceil, h.deep, ...(h.rooms ? [...(h.rides ?? [0, 0, 0]), h.frit ?? 0] : [h.bow ?? 0, h.storey ?? 0, h.gallery ?? 0, h.stand ?? 3]), ...h.pane, ...b(h.posts), ...b(h.rails), ...b(h.ribs), s[0], s[1], s[2], s[3], h.lean ?? 0, s[4], h.people ?? 0, h.lamps ?? 3, ...h.light], i * 48);
    u.set([rgb(h.bars), rgb(h.wall, ['plain', 'sheets', 'slats', 'shelves', 'louvres'].indexOf(h.skin ?? 'plain')), rgb(h.ground), rgb(h.trim)], i * 48 + 40); f[i * 48 + 44] = h.mirror ?? 0.085; f[i * 48 + 45] = h.rooms ? record + ROOM_PANES.findIndex((p) => p.hall === k) + 1 : 0; f[i * 48 + 46] = h.rooms?.length ?? 0; f[i * 48 + 47] = h.life ?? 0;
  });
  return new Uint8Array(f.buffer);
}
