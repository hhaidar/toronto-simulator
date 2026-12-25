/** The two narrow gates of Osgoode Hall on Queen Street: where their iron stands, for the model (landmarks/osgoode.ts), for the walkers (sim/walk.ts) and for the footpaths (tools/data/tidy.ts). World metres. */
/** Middle of each gate and the line of the fence there; half the way between the posts of a gate. */
export const GATE_X = [-222.04, -168.07] as const, GATE_Z = -547.55, HALF = 1.6;
/** Iron in the middle of a gate, metres inwards from the fence and to either side: the spears people have to go round, and cows cannot. */
export const STEM = 1.95, ARM = 0.55;
/** An open leaf on the right of a gate's middle, hinge and tip; the left one is its mirror image. */
export const LEAF = { hinge: [1.33, -0.03], tip: [1.1, -1.25] } as const;
/** The footpath parts in front of each gate and meets again on the lawn. */
export const GATE_WAYS: readonly { street: readonly [number, number]; ways: readonly (readonly (readonly [number, number])[])[]; inner: readonly [number, number] }[] = [
  { street: [-222.06, -546.37], inner: [-223.4, -550.95], ways: [[[-222.64, -547.3], [-222.66, -548.9], [-223.09, -549.72]], [[-221.44, -547.3], [-221.42, -548.9], [-221.09, -549.72], [-221.74, -550.5]]] },
  { street: [-168.16, -546.33], inner: [-168.9, -551.05], ways: [[[-168.67, -547.3], [-168.69, -548.9], [-169.12, -549.72]], [[-167.47, -547.3], [-167.45, -548.9], [-167.12, -549.72], [-167.8, -550.45]]] },
];
/** Everything one can bump into there, as posts: x, z, radius. */
export const GATE_IRON: readonly (readonly [number, number, number])[] = GATE_X.flatMap((x) => {
  const o: [number, number, number][] = [], line = (ax: number, az: number, bx: number, bz: number): void => { for (let k = 0; k <= 6; k++) o.push([x + ax + ((bx - ax) * k) / 6, GATE_Z + az + ((bz - az) * k) / 6, 0.05]); };
  line(0, 0, 0, -STEM); line(-ARM, -STEM, ARM, -STEM); for (const s of [-1, 1]) { line(s * LEAF.hinge[0], LEAF.hinge[1], s * LEAF.tip[0], LEAF.tip[1]); o.push([x + s * HALF, GATE_Z, 0.34]); } return o;
});
