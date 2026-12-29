/** How long a foot is with its shoe and how high the ankle: measured once per person on the finest body, which stays in memory (see Crowd.unload). */
import type { PeopleLod, PersonModel } from './people-assets.ts';

/** Ankle of the left and the right leg, as tools/people lays the bones out; the toes come next. */ const ANKLE = [29, 33] as const;
/** The foot that things for feet are made for, m. */ const LONG = 0.27;
export interface FootFit { bone: number; /** From something with its origin in the ankle, toe to -Z, to the pose of the mesh. */ g: Float32Array; /** as many times as long */ size: number; /** of the ankle above the sole */ high: number }
const memo = new WeakMap<PeopleLod, [FootFit, FootFit]>();
export function footFit(p: PersonModel, side: 0 | 1): FootFit {
  let had = memo.get(p.lods[0]!); if (!had) memo.set(p.lods[0]!, (had = [measure(p, ANKLE[0]), measure(p, ANKLE[1])])); return had[side];
}
function measure(p: PersonModel, bone: number): FootFit {
  const b = p.bind, a = (bone + 1) * 7, t = (bone + 2) * 7, ax = b[a]!, ay = b[a + 1]!, az = b[a + 2]!, l = p.lods[0]!; let fx = b[t]! - ax, fz = b[t + 2]! - az; const L = Math.hypot(fx, fz) || 1; fx /= L; fz /= L; let toe = 0.1, heel = 0.03, low = ay - 0.05;
  // below the hem of the trousers, which goes with the foot
  for (let i = 0; i < l.vertexCount; i++) { let on = 0; for (let k = 0; k < 4; k++) { const j = l.joints[i * 4 + k]!; if (j === bone || j === bone + 1) on += l.weights[i * 4 + k]!; } const y = l.positions[i * 3 + 1]!; if (on < 128 || y > ay * 0.45) continue; const f = (l.positions[i * 3]! - ax) * fx + (l.positions[i * 3 + 2]! - az) * fz; low = Math.min(low, y); toe = Math.max(toe, f); heel = Math.max(heel, -f); }
  return { bone, size: Math.max(0.72, Math.min(1.16, (toe + heel) / LONG)), high: ay - low, g: new Float32Array([-fz, 0, -fx, ax, 0, 1, 0, ay, fx, 0, -fz, az]) };
}
