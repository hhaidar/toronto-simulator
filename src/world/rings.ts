/** Point tests on flat [x, z, x, z, …] rings. */
export function inRing(r: ArrayLike<number>, x: number, z: number): boolean {
  let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c;
}
/** Does the middle of a footprint lie in one of the rings? */
export function insideAny(rings: number[][], outer: number[]): boolean {
  let x = 0, z = 0; const n = outer.length / 2; for (let i = 0; i < n; i++) { x += outer[i * 2]! / n; z += outer[i * 2 + 1]! / n; } return rings.some((r) => inRing(r, x, z));
}
