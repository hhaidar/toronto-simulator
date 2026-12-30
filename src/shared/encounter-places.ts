/** Where the rare figures of world/encounters.ts turn up. Metres, x to the east, z to the south; `yaw` 0 looks north, a quarter turn more looks west. */
import { north } from './northern.ts';
import { DOWNTOWN, NORTHERN, SHEET } from './sheets.ts';

/** x, z, and metres above the pavement. */ export type Tread = readonly [x: number, z: number, high: number];
export interface EncounterPlace {
  act: 'strong' | 'star' | 'premier' | 'mayor' | 'chair'; /** sheet of the map (shared/sheets.ts), if it is not downtown */ sheet?: string; /** where the one stands whom all this is about, and which way they look */ x: number; z: number; yaw: number;
  /** hours of the day between which it may begin */ from: number; till: number; /** on how many of the parts of a day, if not as often as the others of its kind (encounters.ts) */ odds?: number;
  /** the star and the premier: the door that they come out of, and where their car stands at the kerb (its middle and which way it points) */ door?: readonly [x: number, z: number]; car?: readonly [x: number, z: number, yaw: number];
  /** from where one sees all of it, if that is not in front of them */ view?: readonly [x: number, z: number];
  /** instead of `door`, where the simulation knows neither door nor kerb: out of the house, from behind the wall to where they stand and wave, then down to the pavement; and the drive that the car takes, up to where it waits for a gap in the street, before the path of those who walk along it */ steps?: { out: readonly Tread[]; down: readonly Tread[] }; drive?: readonly (readonly [x: number, z: number])[];
}
export const ENCOUNTER_PLACES: readonly EncounterPlace[] = [
  // the strong man, on the pavement of the square, a few metres beside the lines on which people cross it: at the corner of Yonge Street, in the south, and at Dundas Street
  { act: 'strong', x: 323.5, z: -965, yaw: 1.1, from: 10, till: 22 }, { act: 'strong', x: 346, z: -941, yaw: 2.2, from: 10, till: 22 }, { act: 'strong', x: 357, z: -968.5, yaw: 0, from: 10, till: 22 },
  // the star, from the afternoon on; car and door are loading places and doors that the simulation knows (sim/bays.ts, sim/doors.ts), tools/encounters/places.ts finds them
  { act: 'star', x: 183.8, z: -383.7, yaw: -1.57, from: 15, till: 21.5, door: [181.3, -388.2], car: [178, -379.3, 1.57] }, // Temperance Street
  { act: 'star', x: -1078, z: -554.7, yaw: -1.58, from: 15, till: 24, door: [-1081.8, -560.6], car: [-1082.6, -549.1, 1.56] }, // Queen Street West
  { act: 'star', x: -956.4, z: -554.5, yaw: 1.56, from: 15, till: 21, door: [-950.6, -558.8], car: [-968.6, -547.9, 1.56] }, // Queen Street West
  { act: 'star', x: -1034.8, z: -554.3, yaw: 1.56, from: 15, till: 21, door: [-1043.4, -560.2], car: [-1034.6, -548.5, 1.56] }, // Queen Street West
  { act: 'star', x: -161.7, z: 48.6, yaw: 3.14, from: 15, till: 23.5, door: [-157.5, 44.1], car: [-165.9, 44.9, 0] }, // York Street
  { act: 'star', x: 503.1, z: 173, yaw: 1.86, from: 15, till: 22, door: [504, 167.3], car: [507.6, 177.1, 1.86] }, // The Esplanade
  { act: 'star', x: 469.7, z: 182.9, yaw: -1.28, from: 15, till: 22, door: [465.1, 178.8], car: [473.1, 187.4, 1.86] }, // The Esplanade
  { act: 'star', x: -542.2, z: -498.1, yaw: 3.14, from: 15, till: 23.5, door: [-539.5, -506.1], car: [-544.3, -504.7, 0] }, // Duncan Street
  { act: 'star', x: 480.8, z: -187, yaw: -3.14, from: 15, till: 24, door: [484.1, -200.3], car: [478.3, -188.9, 0] }, // Toronto Street
  { act: 'star', x: -407.2, z: -381.3, yaw: 1.57, from: 15, till: 23.5, door: [-393.6, -384.6], car: [-408.1, -378.8, 1.57] }, // Nelson Street
  { act: 'star', x: 564.5, z: -76.1, yaw: 1.57, from: 15, till: 22.5, door: [559.1, -74.2], car: [573.1, -78.2, 1.57] }, // Colborne Street
  { act: 'star', x: 562.7, z: -14.3, yaw: -1.57, from: 17.5, till: 24, door: [546.3, -16.3], car: [560.6, -11.8, 1.57] }, // Wellington Street East
  { act: 'star', x: -1175.3, z: -390.9, yaw: 1.55, from: 15, till: 24, door: [-1170.2, -395], car: [-1174.7, -386.7, 1.55] }, // Camden Street
  { act: 'star', x: -485.2, z: -604.5, yaw: 0, from: 15, till: 24, door: [-488.6, -602], car: [-481.9, -591.6, -3.14] }, // St. Patrick Street
  { act: 'star', x: 111.4, z: -1184.8, yaw: 1.57, from: 15, till: 22, door: [115.2, -1188], car: [105.2, -1179.4, 1.57] }, // Elm Street
  { act: 'star', x: 206.5, z: -1180.1, yaw: 1.57, from: 15, till: 21.5, door: [211.6, -1183.6], car: [207.1, -1176.6, 1.57] }, // Elm Street
  { act: 'star', x: 145.2, z: -1181.7, yaw: -1.57, from: 15, till: 23, door: [137.3, -1183.8], car: [144.2, -1179.3, 1.57] }, // Elm Street
  { act: 'star', x: 657.2, z: -599.3, yaw: -3.14, from: 15, till: 21, door: [660.1, -616.4], car: [654.8, -602.1, 0] }, // Dalhousie Street
  { act: 'star', x: -1110.5, z: -949.3, yaw: -0.01, from: 15, till: 23.5, door: [-1107.5, -945.7], car: [-1114.6, -947.2, -0.01] }, // Spadina Avenue
  { act: 'star', x: -973.8, z: -995.7, yaw: 0, from: 15, till: 21, door: [-977.5, -991.1], car: [-970.1, -994.7, 0] }, // Huron Street
  { act: 'star', x: -645.3, z: -1254.4, yaw: 1.56, from: 15, till: 22.5, door: [-644.7, -1257.7], car: [-635, -1249.8, -1.58] }, // Baldwin Street
  { act: 'star', x: -225.6, z: 750.2, yaw: -1.65, from: 15, till: 24, door: [-236.3, 745.8], car: [-226.7, 752.7, 1.49] }, // Queens Quay
  { act: 'star', x: 779.6, z: -384, yaw: 1.57, from: 15, till: 24, door: [783.2, -386.8], car: [788.5, -381.3, 1.57] }, // Lombard Street
  // the mayor, on the square in front of City Hall, with the back to it
  { act: 'mayor', x: -62, z: -655, yaw: 3.14, from: 9, till: 18.5 }, { act: 'mayor', x: -38, z: -639, yaw: 3.14, from: 9, till: 18.5 }, { act: 'mayor', x: -38, z: -591, yaw: 3.14, from: 9, till: 18.5 },
  // the premier, after an appointment of the day
  { act: 'premier', x: -161.2, z: 42, yaw: 0, from: 8, till: 17.5, door: [-157.5, 44.1], car: [-165.9, 45, 0] }, // York Street, round the corner from Front Street
  { act: 'premier', x: 480.8, z: -187.2, yaw: 0, from: 10, till: 16.5, door: [484.1, -172.1], car: [478.3, -188.9, 0] }, // Toronto Street
  { act: 'premier', x: -407.2, z: -381.3, yaw: 1.57, from: 8, till: 17.5, door: [-393.6, -384.6], car: [-408.1, -378.8, 1.57] }, // Nelson Street, by University Avenue
  { act: 'premier', x: -485.2, z: -590.5, yaw: -3.14, from: 8, till: 17.5, door: [-488.6, -602], car: [-481.9, -591.6, -3.14] }, // St. Patrick Street
  { act: 'premier', x: -486.9, z: -782.3, yaw: -3.14, from: 10.5, till: 17.5, door: [-490.1, -785.5], car: [-482.7, -785.1, -3.14] }, // St. Patrick Street
  { act: 'premier', x: -381.7, z: -968, yaw: 0.01, from: 8.5, till: 16, door: [-378.5, -962.5], car: [-385.9, -965.2, 0.01] }, // Simcoe Street
  { act: 'premier', x: -394.2, z: -1038.1, yaw: 0.01, from: 8, till: 17.5, door: [-398.1, -1018.8], car: [-391.4, -1039.1, 0.01] }, // Simcoe Street
  { act: 'premier', x: -62.2, z: -937.5, yaw: 0, from: 11, till: 17.5, door: [-65.7, -930.9], car: [-59.7, -934.3, 3.14] }, // Elizabeth Street, behind City Hall
  { act: 'premier', x: -181, z: -1064.6, yaw: 1.57, from: 11, till: 17.5, door: [-175.8, -1060.5], car: [-177.9, -1068.6, -1.58] }, // Edward Street
  { act: 'premier', x: 131.7, z: -1166.7, yaw: 1.57, from: 11, till: 17.5, door: [139.9, -1163.6], car: [132.2, -1170.8, -1.57] }, // Elm Street
  { act: 'premier', x: -447.4, z: -1229, yaw: -3.13, from: 9, till: 16.5, door: [-451.8, -1233], car: [-440.8, -1230.1, -3.13] }, // Murray Street
  { act: 'premier', x: 562.1, z: -13.9, yaw: -1.57, from: 11, till: 17.5, door: [542.4, -16.2], car: [560.6, -11.9, 1.57] }, // Wellington Street East
  { act: 'premier', x: 673.7, z: -383.9, yaw: 1.57, from: 9.5, till: 17.5, door: [678.5, -386.7], car: [674.5, -381.2, 1.57] }, // Lombard Street
  { act: 'premier', x: -225.6, z: 750.2, yaw: -1.65, from: 8, till: 17.5, door: [-236.3, 745.8], car: [-226.7, 752.7, 1.49] }, // Queens Quay
  { act: 'premier', x: -963.5, z: -554.4, yaw: 1.56, from: 11, till: 17.5, door: [-961.5, -558.8], car: [-968.6, -547.9, 1.56] }, // Queen Street West
  { act: 'premier', x: -1036.5, z: -554.1, yaw: 1.56, from: 10, till: 17.5, door: [-1032.8, -559.7], car: [-1034.6, -548.6, 1.56] }, // Queen Street West
  // the premier at the seat of the government: out of the main door, down the steps, and the car waits on the drive
  { act: 'premier', sheet: 'queenspark', x: -7.25, z: 781.6, yaw: 3.14, from: 8.5, till: 17.5, odds: 0.35 /* one arrives right before it */, car: [3.4, 793.1, 1.571],
    steps: { out: [[-5.55, 763.6, 1.96], [-7.42, 763.9, 1.96], [-7.41, 766.7, 1.96], [-7.39, 768.5, 0.85], [-7.33, 773.3, 0.85], [-7.32, 773.9, 0.56], [-7.3, 775.6, 0.56]], down: [[-7.27, 777.3, 0.56], [-7.26, 778.9, 0]] },
    drive: [[-12, 794.6], [-28, 798.8], [-37, 800], [-47, 803], [-55, 805], [-63, 808.6], [-69, 811.2], [-74.6, 814.4]] },
  // the chair, on the pavement below the southern tower of Maple Leaf Square, at the corner of York Street and Lake Shore Boulevard (new places go to the end: whose day it is hangs on the number in this list, see `today` in encounters.ts)
  { act: 'chair', x: -147, z: 536.8, yaw: 0, from: 9, till: 23.5, view: [-176, 532] },
];
/** Those of the map that is loaded, in its own metres and in the order of the list above. */
export const ENCOUNTERS_HERE: readonly EncounterPlace[] = ENCOUNTER_PLACES.flatMap((p) => {
  if ((p.sheet ?? 'downtown') === SHEET.id || (DOWNTOWN && !p.sheet)) return [p]; if (!NORTHERN || p.sheet !== 'queenspark') return []; const { sheet: _, ...q } = p, [x, z] = north(p.x, p.z), step = ([a, b, high]: Tread): Tread => [...north(a, b), high];
  return [{ ...q, x, z, ...(p.door && { door: north(...p.door) }), ...(p.car && { car: [...north(p.car[0], p.car[1]), p.car[2]] as const }), ...(p.steps && { steps: { out: p.steps.out.map(step), down: p.steps.down.map(step) } }), ...(p.drive && { drive: p.drive.map(([a, b]) => north(a, b)) }) }];
});
/** Frames of the clip `press` in which the arms are straight again: whoever claps along claps then (tools/encounters/moves.ts checks it). */
export const PRESS_TOPS: readonly number[] = [31, 67, 101, 149];
