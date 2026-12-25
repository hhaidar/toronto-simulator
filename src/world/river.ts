/** The water of the Don and its branches (tools/valley/river.ts) as one ribbon per piece. It reaches a little way under the banks, so the shore is where the land comes out of it. */
import { valleyNow } from '../shared/valley.ts';

/** `corner` takes a place, metres down the river and metres to the right of its middle there, `quad` four corners in a row around it. */
export function riverWater(corner: (x: number, y: number, z: number, u: number, v: number) => number, quad: (a: number, b: number, c: number, d: number) => void): void {
  for (const r of valleyNow()?.river ?? []) {
    const n = r.length / 5; let was: [number, number] | null = null, down = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 5, a = Math.max(0, i - 1) * 5, b = Math.min(n - 1, i + 1) * 5, dx = r[b]! - r[a]!, dz = r[b + 1]! - r[a + 1]!, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, x = r[o]!, z = r[o + 1]!, y = r[o + 2]!, left = r[o + 3]!, right = r[o + 4]!;
      if (i) down += Math.hypot(x - r[o - 5]!, z - r[o - 4]!); const now: [number, number] = [corner(x + uz * left, y, z - ux * left, down, -left), corner(x - uz * right, y, z + ux * right, down, right)]; if (was) quad(was[0], was[1], now[1], now[0]); was = now;
    }
  }
}
