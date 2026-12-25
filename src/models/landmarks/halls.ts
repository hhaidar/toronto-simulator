/**
 * Halls behind the big glass fronts of landmarks. The panes are part of the model; what stands behind them (timber ribs, galleries,
 * stairs, visitors, the wall at the back) is worked out per pixel by src/render/wgsl/hall.wgsl from the numbers below.
 *
 * Give the glass `hall('agoLobby')` as material and metres on its surface as uv: u to the right seen from outside, v up. Panes, bars and
 * ribs are counted in these metres; floors, galleries and the back wall stand in the frame of the hall.
 */
import { defineMaterial, Emit } from '../../core/materials.ts';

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
  /** What the back wall is made of. */ skin?: 'plain' | 'sheets' | 'slats' | 'shelves' | 'louvres';
  /** Escalators in the traced rooms: which way along the front they climb (1 or -1), height of the lower and of the upper floor. The picture of a moving step is looked up where it was a moment ago. */ rides?: [number, number, number];
  /** Instead of all this rooms out of ROOM_ORDER (src/shared/rooms.ts), traced beforehand, with their furniture and people, side by side behind the glass: only `from`, `to`, `floor`, `ceil`, `pane` and `mirror` count. */ rooms?: readonly Behind[];
  /** Panes of another hall in the same front, through which nobody of this one is to be seen: from, to (metres from the left end), height of their upper edge in the world. */ others?: readonly [u0: number, u1: number, top: number];
}
/** A room, from where to where, and where people walk in, in metres from the left end of the front. */
export type Behind = readonly [room: string, u0: number, u1: number, door?: number];
const none: Bars = { every: 1e4, half: 0, a: 0, b: 0 };
/** No hall at all, but something drawn on a plain pane (see laceAt, beaconAt, tickerAt): 1 cast-iron fence, 1.56 m high, 2 stone balusters, 62 cm high, uv in metres; 3 lamps of a weather beacon; 4 running line of lights, 62 cm high; the ironwork of Osgoode Hall: 5 its fence between base and finials, 2.32 m high, 6 a leaf of its gates, 1.24 x 2.36 m, 7 arcade and crest over them, uv.x from the middle. */
const open = (kind: 1 | 2 | 3 | 4 | 5 | 6 | 7, bars: RGB): Hall => ({ from: [0, 0], to: [1, 0], floor: 0, ceil: 0, deep: -kind, pane: [9, 9, 0, 0], light: [0, 0, 0, 0], bars, wall: bars, ground: bars, trim: bars });

/** Plain panes with traced rooms behind them, from the left end of the front to the right, as seen from the street, in the world. The light is what rays and far models see of it: strength, 0 white … 1 warm. */
const behind = (from: [number, number], to: [number, number], floor: number, ceil: number, light: [number, number], ...rooms: Behind[]): Hall => ({ from, to, floor, ceil, deep: 1, pane: [99, 99, 0, 0], light: [0, 0, ...light], bars: [0, 0, 0], wall: [0, 0, 0], ground: [0, 0, 0], trim: [0.3, 0.28, 0.24], rooms });
/** What the foyers of the Four Seasons Centre share: pale floors and ceilings, dark-stained slats, warm light, hardly any mirror in the low-iron glass. */
const FOYER = { floor: 0.15, storey: 4.15, lamps: 1.75, life: 1, light: [0.44, 0.22, 1.2, 0.58], bars: [0.74, 0.75, 0.76], wall: [0.37, 0.255, 0.17], ground: [0.62, 0.55, 0.46], trim: [0.5, 0.52, 0.53], mirror: 0.075, rails: { every: 4.15, half: 0.035, a: 0.3, b: 0.42 } } satisfies Partial<Hall>;

/** Harbour Terrace: flats behind mirror glass, one entry for each storey of the west (w), north (n) and south front (s); g = rooms behind its columns. Cuts = where one room ends and the next begins. */
const FLAT = ['living', 'bedroom', 'living', 'kitchen', 'living', 'study', 'bedroom'] as const, HT_LOW = [0, 6.2, 9.9, 13.6, ...[0, 1, 2, 3].flatMap((i) => [5.6, 9.87, 12.2].map((u) => 13.6 + 12.2 * i + u)), 67, 71.5, 75.2], HT_HIGH = [0, 4.3, 9, 13.6, ...[0, 1, 2, 3].flatMap((i) => [3.7, 8.1, 12.2].map((u) => 13.6 + 12.2 * i + u)), 67, 71.5, 75.2];
const flats = (from: [number, number], to: [number, number], j: number, cuts: readonly number[]): Hall => ({ ...behind(from, to, 5.12 + 2.83 * j, 7.75 + 2.83 * j, [0.18, 0.75], ...cuts.slice(1).map((u, i): Behind => [FLAT[(i * 5 + j * 3) % 7]!, cuts[i]!, u])), mirror: 0.42 });
const TERRACE = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].flatMap((j): [string, Hall][] => [[`htW${j}`, flats([-1086.85, 753], [-1086.85, 828.2], j, j < 3 ? HT_LOW : j < 5 ? HT_HIGH : HT_HIGH.slice(0, 4))], [`htN${j}`, flats([-1055.7, 753], [-1084.6, 753], j, [0, 4.2, 8.6, 13.2, 17.4, 20.6, 23.4, 28.9])], ...(j < 5 ? [[`htS${j}`, flats([-1084.6, 828.55], [-1064, 828.55], j, [0, 4.9, 9.9, 14.9, 20.6])] as [string, Hall]] : [])])) as Record<`ht${'W' | 'N' | 'S'}${0 | 1 | 2 | 3 | 4 | 5 | 6}`, Hall>;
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
  ...TERRACE, htG: { ...behind([-1082.8, 760], [-1082.8, 820.2], 1.15, 4.6, [0.4, 0.5], ['bureau', 0, 8.14], ['openplan', 8.14, 16.28], ['lobby', 16.28, 24.42, 20.35], ['gym', 24.42, 36.63], ['bureau', 36.63, 44.77], ['openplan', 44.77, 60.2]), mirror: 0.2 }, htGN: { ...behind([-1067, 760], [-1082.8, 760], 1.15, 4.6, [0.4, 0.5], ['lobby', 0, 8.14, 4], ['bureau', 8.14, 15.8]), mirror: 0.2 },
  /** Gallery of the Enercare Centre along Princes' Boulevard: 250 m in a slight bow, buff walls behind green glass. */
  enercare: {
    from: [-3031.9, 632.8], to: [-2779.2, 618.4], bow: 11.6, floor: 0.15, ceil: 13.5, deep: 9.2, storey: 6.4, gallery: 2.6, pane: [1.525, 1.8, 0.03, 0.04], posts: { every: 3.05, half: 0.12, a: 0.06, b: 0.4 }, rails: { every: 1.8, half: 0.04, a: 0.05, b: 0.2 }, ribs: { every: 9.15, half: 0.18, a: 1.2, b: 1.7 },
    life: 4, people: 0.08, stand: 5, lamps: 3.05, light: [0.4, 0.35, 0.95, 0.45], bars: [0.42, 0.5, 0.48], wall: [0.5, 0.55, 0.42], ground: [0.36, 0.44, 0.4], trim: [0.5, 0.52, 0.52], mirror: 0.17,
  },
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
    f.set([...h.from, (h.to[0] - h.from[0]) / L, (h.to[1] - h.from[1]) / L, L, h.floor, h.ceil, h.deep, ...(h.rooms ? [...(h.rides ?? [0, 0, 0]), 0] : [h.bow ?? 0, h.storey ?? 0, h.gallery ?? 0, h.stand ?? 3]), ...h.pane, ...b(h.posts), ...b(h.rails), ...b(h.ribs), s[0], s[1], s[2], s[3], h.lean ?? 0, s[4], h.people ?? 0, h.lamps ?? 3, ...h.light], i * 48);
    u.set([rgb(h.bars), rgb(h.wall, ['plain', 'sheets', 'slats', 'shelves', 'louvres'].indexOf(h.skin ?? 'plain')), rgb(h.ground), rgb(h.trim)], i * 48 + 40); f[i * 48 + 44] = h.mirror ?? 0.085; f[i * 48 + 45] = h.rooms ? record + ROOM_PANES.findIndex((p) => p.hall === k) + 1 : 0; f[i * 48 + 46] = h.rooms?.length ?? 0; f[i * 48 + 47] = h.life ?? 0;
  });
  return new Uint8Array(f.buffer);
}
