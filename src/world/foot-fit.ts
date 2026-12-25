/** How long and wide a foot is with its shoe, and where its sole lies: measured once per person on the finest body, which stays in memory (see Crowd.unload). */
import type { PersonModel } from './people-assets.ts';

/** Ankle and toes of the left and the right leg, as tools/people lays the bones out. */ const ANKLE = [29, 33] as const;
/** Length and half the width of the foot that things for feet are made for, and how far behind the ankle its heel ends. */ const LONG = 0.27, HALF = 0.046, HEEL = 0.078;
export interface FootFit { bone: number; /** From something with its origin on the sole, toe to -Z, to the pose of the mesh. */ g: Float32Array; size: number }
const memo = new WeakMap<PersonModel, [FootFit, FootFit]>();
export function footFit(p: PersonModel, side: 0 | 1): FootFit {
  let had = memo.get(p); if (!had) memo.set(p, (had = [measure(p, ANKLE[0]), measure(p, ANKLE[1])])); return had[side];
}
function measure(p: PersonModel, bone: number): FootFit {
  const b = p.bind, a = (bone + 1) * 7, t = (bone + 2) * 7, ax = b[a]!, az = b[a + 2]!, l = p.lods[0]!; let fx = b[t]! - ax, fz = b[t + 2]! - az; const L = Math.hypot(fx, fz) || 1; fx /= L; fz /= L; let toe = 0.1, heel = 0.03, half = 0.03, low = 1e9;
  for (let i = 0; i < l.vertexCount; i++) { let on = 0; for (let k = 0; k < 4; k++) { const j = l.joints[i * 4 + k]!; if (j === bone || j === bone + 1) on += l.weights[i * 4 + k]!; } if (on < 128) continue; const x = l.positions[i * 3]! - ax, y = l.positions[i * 3 + 1]!, z = l.positions[i * 3 + 2]! - az, f = x * fx + z * fz; if (y > b[a + 1]! + 0.01) continue; low = Math.min(low, y); toe = Math.max(toe, f); heel = Math.max(heel, -f); half = Math.max(half, Math.abs(x * -fz + z * fx)); }
  const size = Math.max(0.6, Math.min(1.35, Math.max((toe + heel) / LONG, half / HALF))), back = heel - HEEL * size; return { bone, size, g: new Float32Array([-fz, 0, -fx, ax - fx * back, 0, 1, 0, low < 1 ? low : 0, fx, 0, -fz, az - fz * back]) };
}
