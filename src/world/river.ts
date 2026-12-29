/** The water of the Don and its branches (tools/valley/river.ts) as one ribbon per piece. It reaches a little way under the banks, so the shore is where the land comes out of it. */
import earcut from 'earcut';
import { V_DX, V_DZ, valleyNow } from '../shared/valley.ts';

/** Middle of the bridges of Lake Shore Boulevard over the mouth of the Don: how far beyond that line a place lies. From there on the river is the harbour's water (src/render/water); in its shadow nobody sees where one ends and the other begins. */
const LAST_BRIDGE = { x: -1640 + V_DX, z: 4684 + V_DZ, slope: -0.29 }, past = (x: number, z: number): number => (Math.abs(x - LAST_BRIDGE.x) < 150 ? z - LAST_BRIDGE.z - (x - LAST_BRIDGE.x) * LAST_BRIDGE.slope : -1);

/** `corner` takes a place, metres down the river and metres to the right of its middle there, `quad` four corners in a row around it. */
export function riverWater(corner: (x: number, y: number, z: number, u: number, v: number) => number, quad: (a: number, b: number, c: number, d: number) => void): void {
  for (const r of valleyNow()?.river ?? []) {
    const n = r.length / 5; let was: [number, number] | null = null, down = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 5, a = Math.max(0, i - 1) * 5, b = Math.min(n - 1, i + 1) * 5, dx = r[b]! - r[a]!, dz = r[b + 1]! - r[a + 1]!, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, x = r[o]!, z = r[o + 1]!, y = r[o + 2]!, left = r[o + 3]!, right = r[o + 4]!;
      if (i) down += Math.hypot(x - r[o - 5]!, z - r[o - 4]!); const end = past(x, z) > 0, onLine = (X: number, Z: number): number => (end ? LAST_BRIDGE.z + (X - LAST_BRIDGE.x) * LAST_BRIDGE.slope : Z);
      const now: [number, number] = [corner(x + uz * left, y, onLine(x + uz * left, z - ux * left), down, -left), corner(x - uz * right, y, onLine(x - uz * right, z + ux * right), down, right)]; if (was) quad(was[0], was[1], now[1], now[0]); was = now; if (end) break;
    }
  }
}
/** The ponds: corners of one after the other, three to a triangle. */
export function pondWater(corner: (x: number, y: number, z: number, u: number, v: number) => number, tri: (a: number, b: number, c: number) => void): void {
  for (const [y, ...ring] of valleyNow()?.ponds ?? []) { const at: number[] = []; for (let i = 0; i < ring.length; i += 2) at.push(corner(ring[i]!, y!, ring[i + 1]!, ring[i]!, ring[i + 1]!)); const t = earcut(ring, [], 2); for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i]!, t[i + 1]!, t[i + 2]!], up = (ring[b * 2 + 1]! - ring[a * 2 + 1]!) * (ring[c * 2]! - ring[a * 2]!) - (ring[b * 2]! - ring[a * 2]!) * (ring[c * 2 + 1]! - ring[a * 2 + 1]!) > 0; tri(at[a]!, at[up ? b : c]!, at[up ? c : b]!); } }
}
