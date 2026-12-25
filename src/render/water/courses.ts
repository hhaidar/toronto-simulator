/**
 * Who sails where. Every boat repeats its course after LOOP seconds, so where it is, and where it was a minute ago when it made
 * the wake behind it, follows from the clock alone. And since the whole harbour repeats, tools can check that nobody ever collides.
 * The ferry lines follow the real ones (OpenStreetMap); berths, buoys and shores are those of harbour.json.
 */
import { DOWNTOWN } from '../../shared/sheets.ts';
export const LOOP = 1560;
export type Kind = 'ferry' | 'shuttle' | 'tour' | 'taxi' | 'cruiser' | 'sloop' | 'schooner';
/** Length and width of the hull, metres; speed it is made for, m/s. */
export const SIZE: Record<Kind, readonly [number, number, number]> = { ferry: [39, 10.4, 5], shuttle: [30, 10.4, 2.6], tour: [25, 6.4, 3.9], taxi: [9.2, 2.9, 7], cruiser: [8, 2.6, 7], sloop: [8.5, 2.7, 2.7], schooner: [41, 7.4, 2.9] };

/** Position, heading (0 = +X, towards +Z), speed and distance travelled, known at even steps in time. */
export class Course {
  readonly x: Float32Array; readonly z: Float32Array; readonly yaw: Float32Array; readonly v: Float32Array; readonly arc: Float32Array; readonly n: number; readonly step: number; readonly far: number;
  constructor(readonly kind: Kind, line: Line, readonly laps: number, readonly phase: number) {
    const n = (this.n = Math.round(LOOP / laps)), T = LOOP / laps, S = (this.step = T / n), m = line.t.length, x = (this.x = new Float32Array(n)), z = (this.z = new Float32Array(n)), yaw = (this.yaw = new Float32Array(n)), v = (this.v = new Float32Array(n)), arc = (this.arc = new Float32Array(n)); this.far = line.d[m - 1]!;
    for (let i = 0, k = 0; i < n; i++) { const t = i * S; while (k < m - 2 && line.t[k + 1]! <= t) k++; const span = line.t[k + 1]! - line.t[k]!, f = span > 1e-6 ? Math.min(1, Math.max(0, (t - line.t[k]!) / span)) : 0, mix = (a: number[]) => a[k]! + (a[k + 1]! - a[k]!) * f; x[i] = mix(line.x); z[i] = mix(line.z); yaw[i] = mix(line.yaw); arc[i] = mix(line.d); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, h = (i + n - 1) % n; v[i] = Math.hypot(x[j]! - x[h]!, z[j]! - z[h]!) / (2 * S); }
  }
  /** Writes x, z, heading, speed, distance, rate of turn. Smooth enough to stand on board. */
  at(time: number, o: Float64Array): Float64Array {
    const { n, x, z, yaw, v, arc } = this, q = (((time + this.phase) / this.step) % n + n) % n, i = Math.floor(q), f = q - i, h = (i + n - 1) % n, j = (i + 1) % n, k = (i + 2) % n;
    const cubic = (a: number, b: number, c: number, d: number) => b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))), turn = yaw[j]! - yaw[i]!, d = arc[j]! - arc[i]!;
    o[0] = cubic(x[h]!, x[i]!, x[j]!, x[k]!); o[1] = cubic(z[h]!, z[i]!, z[j]!, z[k]!); o[2] = yaw[i]! + (turn - Math.round(turn / (2 * Math.PI)) * 2 * Math.PI) * f; o[3] = v[i]! + (v[j]! - v[i]!) * f; o[4] = arc[i]! + (d < 0 ? d + this.far : d) * f; if (o.length > 5) o[5] = (turn - Math.round(turn / (2 * Math.PI)) * 2 * Math.PI) / this.step; return o;
  }
}

interface Line { x: number[]; z: number[]; yaw: number[]; d: number[]; t: number[] }
/** Corners become curves, straight lines stay straight; a point every two metres. */
function rounded(p: readonly number[], round: number, closed: boolean): { x: number[]; z: number[]; yaw: number[]; d: number[]; bend: number[] } {
  const n = p.length / 2, at = (i: number) => [p[((i + n) % n) * 2]!, p[((i + n) % n) * 2 + 1]!] as const, raw: [number, number][] = [], put = (x: number, z: number) => { const q = raw[raw.length - 1]; if (!q || Math.hypot(q[0] - x, q[1] - z) > 1e-3) raw.push([x, z]); };
  const corner = (i: number) => { const a = at(i - 1), q = at(i), b = at(i + 1), la = Math.hypot(a[0] - q[0], a[1] - q[1]), lb = Math.hypot(b[0] - q[0], b[1] - q[1]), r = Math.min(round, la * 0.49, lb * 0.49), ux = q[0] + ((a[0] - q[0]) * r) / la, uz = q[1] + ((a[1] - q[1]) * r) / la, wx = q[0] + ((b[0] - q[0]) * r) / lb, wz = q[1] + ((b[1] - q[1]) * r) / lb; for (let k = 0; k <= 16; k++) { const f = k / 16, g = 1 - f; put(ux * g * g + 2 * q[0] * f * g + wx * f * f, uz * g * g + 2 * q[1] * f * g + wz * f * f); } };
  if (closed) { for (let i = 0; i < n; i++) corner(i); put(...raw[0]!); } else { put(...at(0)); for (let i = 1; i < n - 1; i++) corner(i); put(...at(n - 1)); }
  const x: number[] = [], z: number[] = [], d: number[] = []; let run = 0, next = 0; for (let i = 1; i < raw.length; i++) { const [ax, az] = raw[i - 1]!, [bx, bz] = raw[i]!, l = Math.hypot(bx - ax, bz - az); while (next <= run + l) { const f = (next - run) / l; x.push(ax + (bx - ax) * f); z.push(az + (bz - az) * f); d.push(next); next += 2; } run += l; }
  const e = raw[raw.length - 1]!; x.push(e[0]); z.push(e[1]); d.push(run); const m = x.length, yaw: number[] = [], bend: number[] = [], K = 4;
  for (let i = 0; i < m; i++) { const w = (q: number) => (closed ? (q + m - 1) % (m - 1) : Math.max(0, Math.min(m - 1, q))), a = w(i - K), b = w(i + K); let h = Math.atan2(z[b]! - z[a]!, x[b]! - x[a]!); if (i) h += Math.round((yaw[i - 1]! - h) / (2 * Math.PI)) * 2 * Math.PI; yaw.push(h); }
  for (let i = 0; i < m; i++) { const a = Math.max(0, i - K), b = Math.min(m - 1, i + K); bend.push(Math.abs(yaw[b]! - yaw[a]!) / Math.max(1, d[b]! - d[a]!)); } return { x, z, yaw, d, bend };
}
const timed = (d: number[], v: (i: number) => number): number[] => { const t = [0]; for (let i = 1; i < d.length; i++) t.push(t[i - 1]! + (d[i]! - d[i - 1]!) / Math.max(0.2, (v(i - 1) + v(i)) / 2)); return t; };

/** Round and round, a little slower where it turns. */
export function circuit(p: readonly number[], round: number, laps: number): Line { const { x, z, yaw, d, bend } = rounded(p, round, true), t = timed(d, (i) => 1 - 0.45 * Math.min(1, bend[i]! * 16)), f = LOOP / laps / t[t.length - 1]!; return { x, z, yaw, d, t: t.map((q) => q * f) }; }
/** From berth to berth and back, the other end first if `ends`. The rest of the time is spent moored, `share` of it at the first berth. */
function line(p: readonly number[], round: number, laps: number, speed: number, ends: boolean, share = 0.5, gain = 0.045): Line {
  const { x, z, yaw, d, bend } = rounded(p, round, false), L = d[d.length - 1]!, t = timed(d, (i) => Math.min(speed * (1 - 0.35 * Math.min(1, bend[i]! * 60)), 0.25 + Math.sqrt(2 * gain * d[i]!), 0.25 + Math.sqrt(1.7 * gain * (L - d[i]!)))), run = t[t.length - 1]!, rest = LOOP / laps - 2 * run, o: Line = { x: [...x], z: [...z], yaw: [...yaw], d: [...d], t: [...t] }; if (rest < 20) throw new Error('timetable too tight');
  const back = run + rest * (1 - share), turn = ends ? 0 : Math.PI; for (let i = x.length - 1; i >= 0; i--) { o.x.push(x[i]!); o.z.push(z[i]!); o.yaw.push(yaw[i]! + turn); o.d.push(2 * L - d[i]!); o.t.push(back + run - t[i]!); } o.x.push(x[0]!); o.z.push(z[0]!); o.yaw.push(yaw[0]!); o.d.push(2 * L); o.t.push(LOOP / laps); return o;
}

/** Boat centres; at a berth the bow stands a metre off the quay. */
const LINES: readonly { kind: Kind; at: readonly number[]; laps: number; phase: number; round: number; ends: boolean; share: number; gain: number }[] = [
  // the three island ferries, out of their slips side by side
  { kind: 'ferry', at: [257, 881.7, 267, 941, 268, 1000, 240, 1070, 111, 1152, 23, 1204, -167, 1312, -298, 1393, -479, 1496, -740, 1649, -1112, 1770, -1170, 1801, -1211.1, 1832.5], laps: 1, phase: 850, round: 70, ends: true, share: 0.5, gain: 0.045 },
  { kind: 'ferry', at: [241.5, 884.4, 251, 942, 252, 1010, 240, 1127, 224, 1209, 209, 1291, 171, 1392, 80, 1566, -8, 1743, -90, 1908, -119, 2019, -180, 2128, -246, 2238, -327, 2343, -414, 2456, -495, 2581, -532, 2618.4, -566.7, 2653.1], laps: 1, phase: 70, round: 70, ends: true, share: 0.5, gain: 0.045 },
  { kind: 'ferry', at: [226.4, 886.9, 236, 945, 258, 1000, 291, 1050, 336, 1206, 416, 1299, 641, 1472, 951, 1674, 1005, 1731, 1095, 1977, 1183, 2114, 1240, 2155.8, 1277.6, 2182.8], laps: 1, phase: 1028, round: 70, ends: true, share: 0.5, gain: 0.045 },
  // over to the airport: two minutes, every quarter of an hour
  { kind: 'shuttle', at: [-1705.8, 1025.2, -1652.7, 1172.7], laps: 2, phase: 20, round: 1, ends: true, share: 0.5, gain: 0.05 },
  { kind: 'taxi', at: [-154, 850, -150, 1010, -200, 1200, -330, 1600, -440, 2150, -470, 2520, -535, 2612, -592, 2625], laps: 2, phase: 133, round: 60, ends: false, share: 0.6, gain: 0.3 },
  { kind: 'taxi', at: [322, 770, 333, 840, 345, 905, 372, 990, 640, 1330, 1010, 1660, 1130, 1930, 1225, 2110, 1256, 2176], laps: 2, phase: 418, round: 60, ends: false, share: 0.6, gain: 0.3 },
];
const CIRCUITS: readonly (readonly [Kind, /** laps */ number, /** seconds ahead */ number, /** radius of its turns */ number, readonly number[]])[] = [
  ['tour', 1, 90, 110, [-60, 1080, -440, 1100, -880, 1090, -990, 1150, -900, 1225, -650, 1290, -560, 1620, -560, 1900, -330, 2150, 100, 2330, 500, 2350, 860, 2130, 1150, 1800, 1480, 1560, 1590, 1250, 1480, 1080, 1000, 1050, 520, 1060]],
  ['schooner', 1, 168, 90, [-650, 1130, -380, 1190, 200, 1700, 820, 2110, 870, 2230, 600, 2260, 0, 1900, -480, 1450, -690, 1230]],
  ['cruiser', 4, 40, 90, [700, 1150, 1450, 1200, 1480, 1700, 1050, 1650]], ['cruiser', 3, 1555, 90, [-600, 1210, 50, 1160, 420, 1500, 250, 1950, -350, 2050, -620, 1700]],
  // sails: up and down across the wind, which blows from the south-west; first those one sees from the boardwalk
  ['sloop', 10, 52, 60, [-503, 1047, -419, 1204, -383, 1176, -471, 1028]], ['sloop', 8, 100, 60, [-662, 1053, -488, 1192, -466, 1171, -629, 1024]],
  ['sloop', 8, 11, 60, [-579, 1102, -498, 1273, -438, 1254, -557, 1080]], ['sloop', 4, 47, 60, [-74, 1468, 134, 1863, 195, 1821, -27, 1447]],
  ['sloop', 5, 229, 60, [-794, 1168, -491, 1435, -462, 1398, -766, 1134]], ['sloop', 8, 186, 60, [-548, 1488, -460, 1724, -496, 1735, -600, 1501]],
  ['sloop', 6, 78, 60, [-60, 1212, 95, 1472, 154, 1456, -7, 1181]], ['sloop', 5, 25, 60, [-288, 1462, -169, 1867, -127, 1859, -244, 1463]],
  ['sloop', 5, 246, 60, [21, 2221, 307, 2427, 342, 2370, 61, 2182]], ['sloop', 6, 7, 60, [59, 1891, 141, 2143, 94, 2171, 4, 1906]],
  ['sloop', 4, 342, 60, [1427, 1211, 1582, 1635, 1628, 1634, 1485, 1199]], ['sloop', 8, 40, 60, [1416, 1820, 1614, 1943, 1595, 1981, 1391, 1874]],
  ['sloop', 8, 176, 60, [922, 1292, 1061, 1451, 1020, 1492, 876, 1317]], ['sloop', 6, 38, 60, [1004, 1412, 1210, 1556, 1170, 1630, 946, 1496]],
  ['sloop', 4, 302, 60, [829, 995, 906, 1356, 1009, 1300, 908, 945]], ['sloop', 5, 280, 60, [1373, 960, 1636, 1247, 1581, 1294, 1319, 1009]],
  // out on the open lake
  ['sloop', 2, 483, 60, [676, 3710, 1302, 4054, 1379, 3963, 778, 3583]], ['sloop', 2, 253, 60, [977, 3736, 1395, 4624, 1516, 4539, 1123, 3621]],
  ['sloop', 2, 405, 60, [-43, 4077, 294, 4890, 141, 4987, -237, 4131]], ['sloop', 2, 285, 60, [1324, 4253, 1682, 5019, 1502, 5107, 1088, 4392]],
  ['sloop', 2, 376, 60, [-391, 4362, 206, 4825, 394, 4659, -237, 4210]], ['sloop', 2, 130, 60, [-3144, 1599, -2561, 2026, -2655, 2103, -3260, 1690]],
  ['sloop', 2, 666, 60, [-3559, 1675, -2999, 2029, -2887, 1927, -3521, 1551]], ['sloop', 3, 146, 60, [-3281, 2890, -3166, 3393, -3471, 3409, -3581, 2934]],
];
let all: Course[] | null = null;
/** Everybody, big ones first. */
export const courses = (): Course[] => (all ??= !DOWNTOWN ? [] : [...LINES.map((q) => new Course(q.kind, line(q.at, q.round, q.laps, SIZE[q.kind][2], q.ends, q.share, q.gain), q.laps, q.phase)), ...CIRCUITS.map(([kind, laps, phase, round, at]) => new Course(kind, circuit(at, round, laps), laps, phase))]);
