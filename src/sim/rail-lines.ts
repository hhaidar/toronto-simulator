/**
 * Which trains run, on which tracks and how often. The tracks of each line are those of its route in OpenStreetMap; trains keep right on all of them. Union Station is no terminus: most trains run
 * through, to the east or to the yard at the Don. Numbers of trains follow the timetables of 2025: every fifteen minutes on Lakeshore and to the airport all day, the other lines mostly into the city
 * in the morning and out of it in the evening, next to nothing between half past one and five.
 */
import type { Route } from './tracks.ts';

/** Place where a train may stand with its front: at a platform, or before a signal if the way ahead is taken. */
export interface Hold { /** metre of the route */ s: number; kind: 'signal' | 'stop' | 'union' }
export interface RailRoute extends Route {
  /** Entry of LINES. */ way: number;
  /** Height above bedAt(x), one per metre: in the tunnel of the fly-under, and on the ramp far in the east. */ up: Float32Array;
  /** For every fourth metre and every route: the fourth metre of that one which lies so close that two trains would touch, or -1. */ near: Int16Array[];
  holds: Hold[];
}
export interface RailLine {
  name: string; /** Which trains use it: routes of one group take each other's place when one is taken. */ group: Group;
  /** Points on the way, from its beginning to its end: x and the z of the track to take there. */ via: readonly (readonly [x: number, z: number])[];
  /** x of the front of a standing train. */ holds: readonly (readonly [x: number, kind: Hold['kind']])[];
  /** Goes on or comes in along the shore east of the Don. */ far: boolean;
}
export type Group = 'lakeshoreEast' | 'lakeshoreWest' | 'northIn' | 'northOut' | 'miltonIn' | 'miltonOut' | 'airportIn' | 'airportOut';
const E: [number, number] = [1400, 321.2], W: [number, number] = [1400, 317.3];
export const LINES: readonly RailLine[] = [
  { name: 'Lakeshore West to Lakeshore East', group: 'lakeshoreEast', via: [[-3900, 341.8], [-3000, 279.8], [-2200, 231.5], [-27, 312.8], E], holds: [[-2975, 'stop'], [-700, 'signal'], [135, 'union'], [1090, 'signal'], [2400, 'signal']], far: true },
  { name: 'Lakeshore West to Lakeshore East', group: 'lakeshoreEast', via: [[-3900, 341.8], [-3000, 279.8], [-27, 304.1], E], holds: [[-2975, 'stop'], [-700, 'signal'], [135, 'union'], [1090, 'signal'], [2400, 'signal']], far: true },
  { name: 'Lakeshore West to Lakeshore East', group: 'lakeshoreEast', via: [[-3900, 341.8], [-3000, 279.8], [-2200, 231.5], [-27, 295.4], E], holds: [[-2975, 'stop'], [-700, 'signal'], [135, 'union'], [1090, 'signal'], [2400, 'signal']], far: true },
  { name: 'Lakeshore East to Lakeshore West', group: 'lakeshoreWest', via: [W, [-27, 257], [-2200, 212.8], [-3000, 267.4], [-3900, 329.8]], holds: [[2900, 'signal'], [1750, 'signal'], [-190, 'union'], [-2250, 'signal'], [-3300, 'stop']], far: true },
  { name: 'Lakeshore East to Lakeshore West', group: 'lakeshoreWest', via: [W, [-27, 264], [-2200, 212.8], [-3000, 267.4], [-3900, 329.8]], holds: [[2900, 'signal'], [1750, 'signal'], [-190, 'union'], [-2250, 'signal'], [-3300, 'stop']], far: true },
  { name: 'Kitchener and Barrie, inbound', group: 'northIn', via: [[-3900, -716.9], [-3000, -144], [-2200, 136], [-27, 279.6], E], holds: [[-2500, 'signal'], [-760, 'signal'], [135, 'union'], [1090, 'signal'], [2400, 'signal']], far: true },
  { name: 'Kitchener and Barrie, inbound', group: 'northIn', via: [[-3900, -716.9], [-3000, -144], [-2200, 136], [-27, 287.5], E], holds: [[-2500, 'signal'], [-760, 'signal'], [135, 'union'], [1090, 'signal'], [2400, 'signal']], far: true },
  { name: 'Kitchener and Barrie, outbound', group: 'northOut', via: [W, [-27, 272.5], [-2200, 131.6], [-3000, -148.4], [-3900, -724.4]], holds: [[2900, 'signal'], [1750, 'signal'], [-190, 'union'], [-2280, 'signal'], [-3300, 'signal']], far: true },
  { name: 'Milton, inbound', group: 'miltonIn', via: [[-3900, -700.6], [-3000, -133.7], [-2500, 44.4], [-2200, 150.2], [-27, 239.8], E], holds: [[135, 'union'], [1090, 'signal'], [2400, 'signal']], far: true },
  { name: 'Milton, outbound', group: 'miltonOut', via: [W, [-27, 239.8], [-2200, 150.2], [-2500, 44.4], [-3000, -133.7], [-3900, -700.6]], holds: [[2900, 'signal'], [1750, 'signal'], [-190, 'union']], far: true },
  { name: 'Airport train, inbound', group: 'airportIn', via: [[-3900, -710.2], [-3000, -137.9], [-2400, 74.8], [-1600, 238.1], [-240, 238.1]], holds: [[-2500, 'signal'], [-228, 'union']], far: false },
  { name: 'Airport train, outbound', group: 'airportOut', via: [[-240, 238.1], [-1600, 238.1], [-3000, -148.4], [-3900, -724.4]], holds: [[-2900, 'signal']], far: false },
];
/** The two tracks of the Lakeshore line east of the map, out of the city and into it, each from x = 1420 on: x, z, height. They are those of public/data/ways.json (OpenStreetMap), which draws them. */
export const FAR_OUT: readonly number[] = [1420, 321.4, 5.5, 1474.3, 321.6, 5.5, 1521.3, 319.4, 5.5, 1551.1, 317.4, 5.5, 1559.8, 316.3, 5.5, 1575.1, 314.9, 5.5, 1595.1, 312.6, 5.5, 1691.1, 298.8, 5.5, 1816, 281.1, 5.5, 1932.4, 264.3, 5.5, 1977.8, 258.2, 5.5, 1987.1, 256.8, 5.5, 2014.9, 252.5, 4.8, 2033.6, 249.3, 4.3, 2052.2, 245.5, 3.9, 2061.4, 243.6, 3.6, 2136.8, 217.3, 1.7, 2186, 198.7, 0.4, 2200.6, 193.7, 0, 2441.2, 107.3, 0, 2469.7, 96.6, 0, 2554.8, 66.4, 0, 2599.3, 48.6, 0, 2692.9, 15.8, 0, 2749.2, -13, 0, 2826, -55.6, 0, 2868.8, -84, 0, 2891.4, -103.5, 0, 2915.1, -124.7, 0, 2942, -151.6, 0, 2965.8, -179.8, 0, 2995.9, -219.7, 0, 3013.4, -246.3, 0, 3033.6, -280.1, 0, 3057.3, -323.9, 0, 3078.4, -368.5, 0, 3095, -409.1, 0, 3181.8, -644, 0, 3204.8, -698.8, 0, 3226.4, -747.3, 0, 3236.6, -765.8, 0, 3259.2, -809.5, 0, 3282.2, -851.1, 0, 3296.9, -875.3, 0, 3331.6, -928.9, 0, 3355.7, -963.2, 0, 3368.7, -980.7, 0, 3428.6, -1056.4, 0, 3494.7, -1137.6, 0, 3517, -1163.8, 0, 3517.4, -1164.9, 0, 3566.5, -1218.9, 0, 3587.3, -1240.3, 0, 3636, -1284.9, 0, 3674.1, -1318.5, 0, 3722.3, -1357, 0, 3746, -1375.1, 0, 3770.7, -1393.6, 0, 3826, -1432, 0, 3874.2, -1463.6, 0, 3918.7, -1490.7, 0, 3956.7, -1512.7, 0, 4026.2, -1548.8, 0, 4053.9, -1562.1, 0, 4108.9, -1586.9, 0, 4155.9, -1606.2, 0, 4205.2, -1624.5, 0];
export const FAR_IN: readonly number[] = [1420, 317.4, 5.5, 1474.7, 317.4, 5.5, 1521.3, 315.5, 5.5, 1550.6, 313, 5.5, 1574.6, 310.8, 5.5, 1633.7, 303, 5.5, 1823.6, 276.2, 5.5, 1869.1, 269.4, 5.5, 1931.7, 259.5, 5.5, 1957.1, 256.9, 5.5, 1977.9, 254, 5.5, 1987.5, 252.5, 5.5, 2016.2, 247.9, 4.8, 2052.7, 240, 3.9, 2078.9, 232.7, 3.2, 2102.6, 224.8, 2.6, 2196.2, 191.2, 0.1, 2556, 61.4, 0, 2690.4, 10.6, 0, 2724.9, -5.5, 0, 2767.5, -27.8, 0, 2823.2, -59.1, 0, 2856.9, -82, 0, 2892.5, -109.4, 0, 2926.5, -142, 0, 2938.2, -154.3, 0, 2961.8, -182, 0, 2990.7, -221, 0, 3008.2, -246.3, 0, 3030.1, -283, 0, 3054.7, -328.1, 0, 3074.9, -370.9, 0, 3091.5, -411.1, 0, 3178.9, -647.8, 0, 3200.7, -700.3, 0, 3222.2, -748.4, 0, 3232.5, -767.4, 0, 3244.8, -792.2, 0, 3267.3, -833.5, 0, 3278.3, -852.4, 0, 3293.1, -877.3, 0, 3326.9, -929.4, 0, 3374.7, -995.4, 0, 3387.5, -1012.2, 0, 3445.4, -1083.9, 0, 3515, -1167.5, 0, 3536.9, -1192.8, 0, 3563.4, -1221.2, 0, 3633.9, -1289.9, 0, 3696.5, -1341.9, 0, 3743.1, -1378, 0, 3768.3, -1397.1, 0, 3823.9, -1435.7, 0, 3871.9, -1467, 0, 3917.3, -1494.5, 0, 3976.6, -1527.9, 0, 3998.7, -1539.4, 0, 4081.5, -1579.8, 0, 4108.1, -1590.6, 0, 4131, -1600.7, 0, 4154.9, -1609.5, 0, 4178.9, -1619.2, 0, 4206.4, -1629, 0];
/** The four tracks of the northern line beyond the map, out of the city: x, z. They are those of public/data/ways.json (OpenStreetMap). With the new land no cut hides where the data ends, so trains go on to the far end of the land. */
export const FAR_NORTH: readonly (readonly number[])[] = [
  [-4180, -1022.15, -4216, -1064.15, -4252, -1106.1, -4288, -1148.05, -4316.1, -1180.75, -4344.2, -1213.4, -4370.7, -1244.3, -4397.25, -1275.2, -4422.35, -1304.4, -4447.6, -1334.5, -4474.2, -1367.25, -4491.95, -1389.4],
  [-4180, -1028.45, -4215, -1069.25, -4250, -1110, -4285, -1150.8, -4313.05, -1183.4, -4341.05, -1216.05, -4367.7, -1247.15, -4394.35, -1278.2, -4418.9, -1306.9, -4444.2, -1337.35, -4473.15, -1372.6, -4489.45, -1393.55],
  [-4180, -1039.25, -4213.15, -1078.05, -4246.3, -1116.8, -4279.45, -1155.6, -4307.55, -1188.3, -4335.7, -1220.95, -4362.8, -1252.8, -4389.95, -1284.6, -4417.05, -1316.45, -4438.65, -1341.6, -4461.25, -1368.8, -4470.65, -1380.45, -4486.85, -1400.6],
  [-4180, -1046.5, -4207.65, -1078.9, -4235.25, -1111.25, -4262.9, -1143.65, -4275.95, -1158.95, -4303.95, -1191.75, -4331.95, -1224.6, -4359.2, -1256.35, -4386.45, -1288.1, -4413.7, -1319.85, -4434.7, -1344.9, -4457.55, -1372.65, -4468.9, -1386.55, -4484.5, -1406.85],
];
/** Trains an hour, hour by hour from midnight. */
export const TIMES: Record<Exclude<Group, 'airportOut'>, readonly number[]> = {
  //               0  1    2    3    4    5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20 21 22 23
  lakeshoreEast: [2, 0.6, 0.2, 0.2, 0.4, 2, 5, 6, 6, 4.5, 4, 4, 4, 4, 4, 5, 6, 6, 5, 4, 4, 3, 2, 2],
  lakeshoreWest: [2, 1, 0.3, 0.2, 0.4, 2, 4, 5, 5, 4, 4, 4, 4, 4, 4, 5, 6, 6, 5, 4, 4, 3, 3, 2],
  northIn: [0.5, 0, 0, 0, 0, 1, 3, 4.5, 4.5, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1],
  northOut: [1, 0.3, 0, 0, 0, 0.5, 1, 1.5, 2, 2, 2, 2, 2, 2, 3, 4, 5, 5, 4, 2, 2, 1, 1, 1],
  miltonIn: [0, 0, 0, 0, 0, 0, 2, 3, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  miltonOut: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 2, 3, 3, 2, 0, 0, 0, 0, 0],
  airportIn: [2, 1, 0, 0, 0.5, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 3, 2],
};
/** How fast trains may go (m/s): slowly through the points of the station, faster the further out. */
export const limitAt = (x: number): number => (x > 1500 ? 20 : x > 700 ? 12.5 : x > -700 ? 6.7 : x > -1500 ? 11 : x > -2400 ? 16.7 : 21);
