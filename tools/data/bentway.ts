/**
 * The footpath through The Bentway, put onto its boards.
 *
 *   bun tools/data/bentway.ts [--dry]
 *
 * OpenStreetMap draws the way below the expressway roughly, as it says itself, and there it runs through what are beds of tall grass in photographs. Here its corners move onto the walk
 * between the first two rows of pillars, across the square and south of the skate trail (src/shared/bentway-ground.ts). What lies on the ground there is not in streets.json: the ground,
 * the gardener and the landmark read the same plan.
 *
 * Runs after streets.ts and all tools that move columns or footpaths, before thicket.ts and footholds.ts. Nodes keep their numbers. Does nothing the second time.
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { LEG, ROW1, ROW2, ROW3, ROW4, STAGE_ROWS } from '../../src/shared/bentway-ground.ts';
import { baked } from '../lib/where.ts';

const PATH = baked('streets.json'), s = (await Bun.file(PATH).json()) as StreetsFile, DRY = process.argv.includes('--dry');
/** Lies at x, z today, belongs at X, Z. */
const MOVE: readonly (readonly [x: number, z: number, X: number, Z: number])[] = [
  [-2422.22, 372.35, -2422.4, 366.7], [-2332.61, 392.93, -2309, 391.9], [-2315.91, 392.65, -2307, 392.6], [-2318.58, 404.56, -2310.2, 407.6], [-2228.53, 407.28, -2220.5, 406.3], [-2214.63, 427.08, -2219, 425],
];
const at = (x: number, z: number): number => s.walkNodes.findIndex((n) => Math.hypot(n.x - x, n.z - z) < 0.03); let moved = 0, there = 0;
for (const [x, z, X, Z] of MOVE) { if (at(X, Z) >= 0) { there++; continue; } const i = at(x, z); if (i < 0) throw new Error(`no footpath has a corner at ${x}, ${z}`); s.walkNodes[i]!.x = X; s.walkNodes[i]!.z = Z; moved++; }

// the plan holds the pillars by hand: they have to be where the expressway has them
const legs = (s.bents ?? []).flatMap((b) => b.slice(7).map((o) => [b[0]! + b[2]! * o, b[1]! + b[3]! * o] as const)); let off = 0;
for (const p of [...ROW1, ...ROW2, ...ROW3, ...ROW4, ...STAGE_ROWS.flat()]) if (!legs.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.15)) { off++; console.log(`no pillar at ${p[0]}, ${p[1]}`); }
let tight = 0; for (const e of s.walkEdges) { const a = s.walkNodes[e.a]!, b = s.walkNodes[e.b]!; if (a.x > -2090 || a.x < -2436 || a.z < 355 || a.z > 450) continue; for (const [x, z] of legs) { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(a.x + dx * t - x, a.z + dz * t - z); if (d < LEG + 0.8) { tight++; console.log(`a footpath passes ${d.toFixed(2)} m from the middle of the pillar at ${x.toFixed(1)}, ${z.toFixed(1)}`); } } }
console.log(`${moved} corners of footpaths moved, ${there} were there already; ${off} pillars elsewhere than in the plan, ${tight} too close to a footpath`);
if (moved && !DRY) await Bun.write(PATH, JSON.stringify(s)); if (off) process.exitCode = 1;
