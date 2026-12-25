/** The wipers of buses, trucks and trams: how long they are and where they turn. The models (wipers.ts) are built from this, and the shader keeps the glass clear where they have been (cabins.ts, wear.wgsl). */
import type { V2 } from '../../../core/geo.ts';

/** On the front of the vehicle: metres to the right of its middle, as its driver sees it, and height. */
export interface Wiper {
  /** Where the arm turns. */ at: V2; /** The front there, tools/drive/wipers.ts compares it with the model. */ z: number;
  /** Both ends of the blade at rest, the one nearer to the pivot first. */ blade: [V2, V2];
  /** How far it goes up, in parts of WIPE: to the left if positive, else to the right. */ turn?: number;
  /** Two arms side by side, so far apart: the blade stays upright and crosses the glass from one side to the other. `turn` follows from where it rests. */ twin?: number;
  /** Lies so much higher over the glass, to pass over what is stuck to it. */ up?: number;
  /** How much wider than on a truck. */ wide?: number;
}
/**
 * As long as fits the glass, which is more than what is listed for these types: 32 inches for the Nova LFS, 20 for the Isuzu NPR, 22 for Spartan fire engines.
 * bus: like the Nova LFS, two that turn at the outer corners and go against each other, both tips towards the middle. The one before the driver rests above the other, reaches past the middle and goes
 * further, so that they never meet. A metre each; blades for city buses are sold up to 40 inches.
 * box truck: a low cab like the Isuzu NPR, two side by side, 24 inches. Fire engine: a custom cab with a screen in two halves, 25 inches each, turning at the outer corners.
 * streetcar: Flexity Outlook, a single blade on two rods that turn in the middle; it waits upright on the left, as in the street. 1.1 metres: about one metre by photographs, nobody publishes it.
 */
export const WIPERS = {
  bus: [{ at: [-0.88, 1.03], z: -5.93, blade: [[-0.68, 1.215], [0.32, 1.215]], turn: 1.05, wide: 1.2 }, { at: [0.88, 1.03], z: -5.93, blade: [[0.79, 1.13], [-0.21, 1.13]], turn: -0.88, wide: 1.2 }],
  boxtruck: [{ at: [-0.79, 1.385], z: -3.62, blade: [[-0.615, 1.45], [-0.005, 1.45]] }, { at: [0.03, 1.385], z: -3.7, blade: [[0.205, 1.45], [0.815, 1.45]] }],
  fireengine: [{ at: [-0.82, 1.565], z: -4.12, blade: [[-0.67, 1.655], [-0.045, 1.655]], turn: 1.12, wide: 1.1 }, { at: [0.82, 1.565], z: -4.12, blade: [[0.67, 1.655], [0.045, 1.655]], turn: -1.12, wide: 1.1 }],
  streetcar_front: [{ at: [0, 1.228], z: -2.78, blade: [[-0.57, 1.3], [-0.57, 2.4]], twin: 0.08, up: 0.007, wide: 1.2 }],
} satisfies Record<string, Wiper[]>;
/**
 * What two wipers keep clear, for `swept` in wear.wgsl, eight numbers each: the place where it turns and how far above it the blade rests; how far to the side both ends of the blade are, `turn`, nothing.
 * With two rods: their length instead of the height, the heights of both ends above the pivot, and 9 more than the angle to either side.
 */
export function cleared(id: string): number[] {
  return ((id in WIPERS ? WIPERS[id as keyof typeof WIPERS] : []) as readonly Wiper[]).flatMap(({ at: [x, y], z, blade: [a, b], turn = 1, twin }) => {
    if (!twin) return [x, y, z, a[1] - y, Math.abs(a[0] - x), Math.abs(b[0] - x), turn, 0];
    const u = (a[0] + b[0]) / 2 - x, v = (a[1] + b[1]) / 2 - y; return [x, y, z, Math.hypot(u, v), a[1] - y, b[1] - y, 9 + Math.atan2(Math.abs(u), v), 0];
  });
}
