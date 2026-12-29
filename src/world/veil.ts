/**
 * The Luminous Veil along both sidewalks of the Prince Edward Viaduct (Dereck Revington, 2003): masts that lean outwards from the edge of the deck, an arm on each that reaches back over the wall and holds a broad beam,
 * and from the beam down to the wall steel rods a hand's width apart, which one shader draws (fence.wgsl). At night lamps along the wall make it blue. Measures after photographs, the edges of the deck after the map.
 */
import { defineMaterial, Emit } from '../core/materials.ts';
import type { V3 } from '../core/geo.ts';
import { PRINCE_EDWARD, VIADUCT_EDGES } from '../shared/spans.ts';
import { V_DX, V_DZ } from '../shared/valley.ts';
import { FENCES, fenceKind } from './fences-types.ts';
import type { Site } from './spans.ts';

const STEEL = defineMaterial('veil.steel', { color: [0.5, 0.53, 0.55], rough: 0.5, emissive: [0.13, 0.3, 1], emit: 0.12, channel: Emit.Night }), CABLE = defineMaterial('veil.cable', { color: [0.42, 0.44, 0.46], rough: 0.45 });
const CAP = defineMaterial('veil.cap', { color: [0.43, 0.38, 0.34], rough: 0.92, tex: 'granite' }), STONE = defineMaterial('veil.stone', { color: [0.5, 0.45, 0.4], rough: 0.93, tex: 'concrete_wall' }), PALE = defineMaterial('veil.fascia', { color: [0.64, 0.62, 0.56], rough: 0.9, tex: 'concrete_wall' }), GAP = defineMaterial('veil.gap', { color: [0.085, 0.08, 0.075], rough: 1 });
/** Metres along the bridge to the first mast, from mast to mast, and how many bays there are. */
const FIRST = 8, BAY = 6.1, BAYS = 74;
/** The beam: its underside, its height and its width. */
const LOW = 4.36, HIGH = 0.46, WIDE = 0.56;
/** How far outside the edge of the deck the rods hang. */
const OUT = 0.17;
/** Outwards for every metre up: how much a mast leans. */
const LEAN = 0.28, FOOT = -1.15, HEAD = 5.5;

/** `s` counts to the right from the middle that the piers are set out from; `mid` is that middle, seen from the line of the map. */
export function veil(s: Site, mid: number): void {
  const piers = PRINCE_EDWARD.piers, nearPier = (t: number, more: number): boolean => piers.some(([p, w]) => Math.abs(t - p) < w / 2 + more);
  for (const [side, edge] of [[-1, VIADUCT_EDGES[0] - mid], [1, VIADUCT_EDGES[1] - mid]] as const) {
    const o = (q: number): number => edge + side * q, mast = (y: number): number => 0.5 + (y - FOOT) * LEAN;
    for (let k = 0; k <= BAYS; k++) {
      const t = FIRST + k * BAY, foot = nearPier(t, 0.35) ? 1.4 : FOOT; s.bar(STEEL, [t, foot, o(mast(foot))], [t, HEAD, o(mast(HEAD))], 0.28, 0.13); if (foot === FOOT) s.bar(STEEL, [t, FOOT + 0.12, o(-0.5)], [t, FOOT + 0.12, o(mast(FOOT) + 0.24)], 0.16, 0.3);
      // the arm lies square to the mast, so it falls a little on its way out, and ends beyond it
      const y0 = LOW + HIGH * 0.55, arm = (q: number): V3 => [t + 0.11, y0 - q * LEAN, o(OUT + q)]; s.bar(STEEL, arm(-0.1), arm(2.75), 0.09, 0.17);
      for (const [a, b] of [[[t, HEAD - 0.06, o(mast(HEAD - 0.06))], [t, LOW + HIGH, o(OUT)]], [[t, HEAD - 0.06, o(mast(HEAD - 0.06))], arm(2.7)], [arm(2.7), [t, 1.3, o(mast(1.3))]]] as [V3, V3][]) s.bar(CABLE, a, b, 0.026, 0.026);
    }
    const far = FIRST + BAYS * BAY, a = FIRST - 0.5, z = far + 0.5, m = o(OUT + 0.06 - WIDE / 2); for (const y of [LOW, LOW + HIGH]) s.bar(STEEL, [a, y, m], [z, y, m], WIDE, 0.04); for (const q of [OUT + 0.04, OUT + 0.08 - WIDE]) s.bar(STEEL, [a, LOW + HIGH / 2, o(q)], [z, LOW + HIGH / 2, o(q)], 0.04, HIGH);
    for (const t of [a, z]) s.bar(STEEL, [t, LOW + HIGH / 2, o(OUT + 0.06)], [t, LOW + HIGH / 2, o(OUT + 0.06 - WIDE)], 0.03, HIGH);
    // the wall below: the pale edge of the deck, a foot, balusters before dark gaps, and a broad cap of pebbled stone. At the piers stand blocks instead (spans.ts)
    const stops = [-0.5, ...piers.flatMap(([p, w]) => [p - w / 2, p + w / 2]), s.L - 0.3]; for (let i = 0; i < stops.length; i += 2) {
      const p = stops[i]!, q = stops[i + 1]!; if (q - p < 2) continue; s.bar(CAP, [p, 1.24, o(-0.15)], [q, 1.24, o(-0.15)], 0.52, 0.17); s.bar(STONE, [p, 0.25, o(-0.36)], [q, 0.25, o(-0.36)], 0.12, 0.24); s.bar(STONE, [p, 1.1, o(-0.34)], [q, 1.1, o(-0.34)], 0.08, 0.13); s.bar(PALE, [p, -0.7, o(-0.08)], [q, -0.7, o(-0.08)], 0.4, 1.64); s.bar(GAP, [p, 0.65, o(-0.11)], [q, 0.65, o(-0.11)], 0.4, 1.1); s.bar(STONE, [p, 1.08, o(0.09)], [q, 1.08, o(0.09)], 0.06, 0.18);
      const n = Math.max(1, Math.round((q - p) / 0.33)); for (let k = 0; k <= n; k++) { const t = p + ((q - p) * k) / n; s.bar(STONE, [t, 0.36, o(-0.335)], [t, 1.05, o(-0.335)], 0.07, k % 16 ? 0.17 : 0.4); s.bar(STONE, [t, 0.1, o(0.1)], [t, 1.0, o(0.1)], 0.03, k % 16 ? 0.17 : 0.4); }
    }
  }
}

/** The rods, as runs of fences.json: close together outside the wall, and a thicker one here and there before it. */
export function veilRuns(): [number, number, number, number, number, number, number, number][] {
  const { from, to } = PRINCE_EDWARD, L = Math.hypot(to[0] - from[0], to[1] - from[1]), ux = (to[0] - from[0]) / L, uz = (to[1] - from[1]) / L, close = fenceKind('veil'), wide = fenceKind('veil-wide'), out: [number, number, number, number, number, number, number, number][] = [], P = 5;
  for (const [side, edge] of [[-1, VIADUCT_EDGES[0]], [1, VIADUCT_EDGES[1]]] as const) for (let k = 0; k < BAYS; k += P) {
    const n = Math.min(P, BAYS - k), t0 = FIRST + k * BAY, t1 = t0 + n * BAY; for (const [kind, q, y] of [[close, OUT, 0.5], [wide, OUT + 0.1 - WIDE, 0.16]] as const) { const o = edge + side * q; out.push([kind, LOW + 0.05 - y, from[0] + ux * t0 - uz * o + V_DX, y, from[1] + uz * t0 + ux * o + V_DZ, from[0] + ux * t1 - uz * o + V_DX, y, from[1] + uz * t1 + ux * o + V_DZ]); }
  }
  if (FENCES[close]!.post !== BAY) throw new Error('the rods and the masts of the veil do not match'); return out;
}
