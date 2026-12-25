/**
 * Plan of the Eaton Centre from Trinity Way down to Queen Street and of the houses across Yonge Street that have their own models: outlines and shops at
 * pavement level, as square-plan.ts has them for the square. tools/data/buildings-hand.ts puts them into buildings.json. Only what opens to the
 * street is named; every other window looks into the galleria.
 */
import { arcRing, s, empty, type Gone, type GroundFloor } from './square-plan.ts';

const EC = { name: 'CF Toronto Eaton Centre', osm: 'w4321312', use: 3 } as const, STONE: [number, number, number] = [204, 192, 168], WHITE: [number, number, number] = [214, 215, 213], GLASS: [number, number, number] = [74, 96, 104], STEEL: [number, number, number] = [176, 180, 180], INK: [number, number, number] = [58, 61, 66];

/** Lines the models and the plan share. Yonge Street front, west to east: back of its rooms, wall, wall of the portal at number 250. */
export const Y = { in: 284.5, wall: 297, gate: 298, stone: 296.6, slate: 296.3, deep: 294.7 } as const;
/** From south to north along Yonge Street: Queen Street corner house, glass front with the subway door, three stores, main gate, arched stone fronts, number 250, Trinity Way. */
export const Q = { corner: -571.6, glass: -600.2, brick: -623.2, louvre: -646.4, gateS: -669.4, gateN: -698.4, small: -710.7, arch: -728.7, board: -752.2, slate: -764.9, slot0: -767.7, slot1: -788.5, slateN: -791, way: -805.9 } as const;
/** Round corner of number 250 at Trinity Way. */
export const ROUND = { x: 288.3, z: -797.9, r: 8 } as const;
/** Everything west of the rooms on Yonge Street: Trinity Square, James Street, Queen Street. */
export const BODY = [227.2, -816.9, 227.2, -804, 195.9, -803.9, 196.4, -694.3, 204, -692, 211.9, -683.3, 211.8, -675.1, 204.7, -665.3, 196.4, -662.6, 196.8, -655.3, 200.2, -655.3, 200.3, -597.7, 196.8, -595.2, 195.9, -569.4, 197.4, -564.8, 198.9, -565.4, 212, -552.7, 211.3, -551.1, 237.9, -550.3, 249.2, -557.3, 249.8, -549.9, 271.8, -550.1, 271.8, Q.corner, Y.in, Q.corner, Y.in, Q.way, 273.3, Q.way, 273.3, -816.9];
/** 2 Queen Street West with its round corner. */
export const JAMIESON = [271.8, Q.corner, 271.8, -545.9, 291.5, -545.9, ...arcRing(291.5, -550.9, 5, 90, 0, 2).slice(2), 296.5, Q.corner];

const MALL: GroundFloor = {
  ...EC, y1: 5.2, style: 12, wall: WHITE, glass: GLASS, trim: STEEL, groundH: 5, bayW: 4, outer: BODY, frontage: [0, 1, 2, 8, 12, 13, 17, 20],
  shops: [s(1, 13, 29, 'Trattoria Mercatto', 'restaurant', 'italian'), s(20, 1, 12, 'Collectors Vault', 'home', 'gifts')],
};
const CORNER: GroundFloor = {
  name: '2 Queen Street West', osm: 'w4321312', use: 3, y1: 5.6, style: 9, wall: [206, 194, 168], glass: [70, 84, 88], trim: [66, 54, 42], groundH: 5.4, bayW: 4.9, outer: JAMIESON, frontage: [1, 2, 3, 4],
  shops: [empty(1, 1, 9.6), empty(1, 10.2, 19.4), empty(2, 0.15, 3.68), empty(3, 0.15, 3.68), empty(4, 0.4, 10), empty(4, 10.6, 20.3)],
};
const strip = (z0: number, z1: number, x: number, wall: [number, number, number], shops: GroundFloor['shops'] = [], more: Partial<GroundFloor> = {}): GroundFloor => ({ ...EC, y1: 5.2, style: 12, wall, glass: GLASS, trim: STEEL, groundH: 5, bayW: 3.9, outer: [Y.in, z1, Y.in, z0, x, z0, x, z1], frontage: [2], shops, ...more });
const NUMBER_250: GroundFloor = {
  ...EC, name: '250 Yonge Street', y1: 5.2, style: 12, wall: [88, 93, 99], glass: [62, 74, 80], trim: INK, groundH: 5, bayW: 4,
  outer: [Y.in, Q.way, Y.in, Q.slate, Y.slate, Q.slate, Y.slate, Q.slot0, Y.deep, Q.slot0, Y.deep, Q.slot1, Y.slate, Q.slot1, ...arcRing(ROUND.x, ROUND.z, ROUND.r, 0, -90, 3)], frontage: [4, 6, 7, 8, 9],
  shops: [s(4, 9.4, 20.4, 'Ever New', 'fashion', 'fashion')],
};
export const YONGE_FLOORS: GroundFloor[] = [
  MALL, CORNER, strip(Q.corner, Q.glass, Y.wall, WHITE), strip(Q.glass, Q.brick, Y.wall, [150, 92, 72]), strip(Q.brick, Q.louvre, Y.wall, WHITE), strip(Q.louvre, Q.gateS, Y.wall, STONE, [s(2, 10.6, 22.2, 'Milestones', 'restaurant', 'bistro')]),
  strip(Q.gateS, Q.gateN, Y.gate, STONE), strip(Q.gateN, Q.arch, Y.stone, STONE), strip(Q.arch, Q.board, Y.stone, [196, 176, 142]), strip(Q.board, Q.slate, Y.stone, STONE), NUMBER_250,
];
const box = (x0: number, z0: number, x1: number, z1: number): number[] => [x0, z0, x0, z1, x1, z1, x1, z0];
/** Parts of the City's model that go. `y` = where the part starts. */
export const YONGE_GONE: Gone[] = [
  { osm: 'w4321312', ring: box(230, -690, 275, -650), y: [0, 1] }, { osm: 'w4321312', ring: box(290, -816, 300, -560), y: [0, 1] }, { osm: 'w4321312', ring: box(230, -545, 250, -530), y: [5, 7] }, { osm: 'w4321312', ring: box(230, -700, 245, -685), y: [16, 17] },
  { osm: 'w4321312', ring: box(280, -580, 292, -560), y: [16, 30] }, { osm: 'w4321312', ring: box(265, -810, 285, -730), y: [24, 145] }, { osm: 'w4321312', ring: box(242, -712, 250, -698), y: [24, 25] },
];
