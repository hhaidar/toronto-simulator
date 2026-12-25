/**
 * Loose furniture of Yonge–Dundas Square, world coordinates: parasols with their garden chairs, low benches, flowerpots. The model
 * (dundas-square.ts) draws benches and pots, the patios draw parasols and chairs (shared/landmark-tables.ts), src/sim/posts.ts lets people sit down on it, src/world/planting.ts puts flowers into the pots. No models in here.
 */
import { rng } from '../../core/geo.ts';

/** Height of a chair's and a bench's seat above the paving: what the people's sitting pose expects. */
export const SEAT_H = 0.44;
/** x, z, turn: loose rows between the canopy and the middle of the square, beside the lines on which people cross the square. */
export const PARASOLS: [number, number, number][] = [
  [333.4, -963.2, 1.7], [339.2, -961.2, 0.3], [344.6, -962.4, 1.1], [349.4, -955.2, 2], [358.9, -956, 0.7], [364, -957.2, 0.2],
  [323, -952.4, 2.2], [332.7, -952.7, 0.9], [336.4, -946.7, 2.6], [344.8, -947, 1.4], [350.6, -945.9, 0.5], [361.2, -946.4, 1.9],
];
export interface Chair { x: number; z: number; yaw: number; colour: number }
/** Garden chairs, two to four under each parasol: some look at each other, more look out at the square and the boards. */
export const CHAIRS: Chair[] = (() => {
  const R = rng(53), out: Chair[] = [];
  for (const [x, z, turn] of PARASOLS) {
    const n = 2 + Math.floor(R() * 2.6), tint = Math.floor(R() * 4);
    for (let i = 0; i < n; i++) { const t = turn + ((i + (R() - 0.5) * 0.3) / Math.max(n, 3)) * Math.PI * 2, r = 1.18 + R() * 0.3, out_ = R() < 0.6; out.push({ x: x + Math.sin(t) * r, z: z + Math.cos(t) * r, yaw: t + (out_ ? Math.PI : 0) + (R() - 0.5) * 0.6, colour: R() < 0.62 ? tint : Math.floor(R() * 4) }); }
  }
  return out;
})();
/** Low benches along Yonge Street, where the City's list has them: middle of each, 0.6 × 2.2 m, long side north–south. */
export const BENCHES: [number, number][] = [[317.4, -962.4], [317.4, -959.0], [317.4, -942.0], [317.4, -938.0], [317.4, -935.2], [317.4, -929.4], [317.4, -926.7]];
/** Red flowerpots with a small round tree each, in the same row. */
export const POTS: [number, number][] = [[317.2, -969.4], [317.2, -956.2], [317.2, -953.0], [317.2, -945.3], [317.2, -932.4]];
export const POT = { soil: 1.02, r: 0.52 };
/** What stands there all year, as circles x, z, radius: the visitor bumps into it. */
export const FIXED: [number, number, number][] = [...POTS.map(([x, z]): [number, number, number] => [x, z, 0.6]), ...BENCHES.flatMap(([x, z]): [number, number, number][] => [[x, z - 0.7, 0.42], [x, z, 0.36], [x, z + 0.7, 0.42]])];
/** The same with parasols and chairs: people walk round it like round other street furniture (src/sim/walk.ts). */
export const CLUTTER: [number, number, number][] = [...FIXED, ...PARASOLS.map(([x, z]): [number, number, number] => [x, z, 0.38]), ...CHAIRS.map((c): [number, number, number] => [c.x, c.z, 0.42])];
/** The square's western part: whoever puts City benches on the map leaves it to the model. */
export const FURNISHED: number[] = [312, -983, 312, -923, 366, -923, 366, -968, 345, -983];
/** Where somebody may sit: x, z, yaw as for furniture, and the group that sits down together. */
export const SEATS: [number, number, number, number][] = [
  ...CHAIRS.map((c, i): [number, number, number, number] => [c.x - Math.sin(c.yaw) * 0.04, c.z - Math.cos(c.yaw) * 0.04, c.yaw, i]),
  ...BENCHES.flatMap(([x, z], i): [number, number, number, number][] => [-0.55, 0.45].map((d, k) => [x, z + d, (i * 7 + k) % 3 ? -Math.PI / 2 : Math.PI / 2, 1000 + i])),
];
