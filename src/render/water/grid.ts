/**
 * Nested square rings around the viewer, each twice as coarse as the one inside it. The vertex shader snaps every ring to its
 * own lattice and melts its rim into the next one, so waves are finely modelled wherever you are and there is never a crack.
 */
export const CELL = 0.25, SPAN = 96, LEVELS = 13;

export function buildGrid(): { positions: Float32Array; indices: Uint32Array } {
  const pos: number[] = [], idx: number[] = [], H = SPAN / 2, hole = SPAN / 4 - 1;
  for (let l = 0; l < LEVELS; l++) {
    const base = new Map<number, number>(), key = (x: number, z: number) => (z + H) * (SPAN + 1) + x + H;
    const v = (x: number, z: number) => { let i = base.get(key(x, z)); if (i === undefined) { i = pos.length / 3; pos.push(x, z, l); base.set(key(x, z), i); } return i; };
    for (let z = -H; z < H; z++) for (let x = -H; x < H; x++) {
      if (l > 0 && x >= -hole && x < hole && z >= -hole && z < hole) continue;
      const a = v(x, z), b = v(x + 1, z), c = v(x + 1, z + 1), d = v(x, z + 1);
      // alternate the diagonal so crests do not all lean the same way
      if ((x + z) & 1) idx.push(a, c, b, a, d, c); else idx.push(a, d, b, b, d, c);
    }
  }
  return { positions: new Float32Array(pos), indices: new Uint32Array(idx) };
}
