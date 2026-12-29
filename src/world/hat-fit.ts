/** How a cap has to be stretched so that nobody's hair shows through it: measured once per person on the finest body, which stays in memory (see Crowd.unload). */
import { HEAD, capRim } from '../shared/stands.ts';
import { socketGrip, type PeopleLod, type PersonModel } from './people-assets.ts';

const ears = new WeakMap<PeopleLod, readonly [number, number] | null>();
/** How wide the head is at the ears (half of it) and how high above its middle the crown is, both with hair; null for hair that no band would hold. `bone`: the head. */
export function earFit(p: PersonModel, bone: number): readonly [number, number] | null {
  const l = p.lods[0]!, had = ears.get(l); if (had !== undefined) return had; const g = socketGrip(p, 'helmet'); if (!g) { ears.set(l, null); return null; }
  let wide = 0.074, top = 0.06; for (let i = 0; i < l.vertexCount; i++) {
    let on = 0; for (let k = 0; k < 4; k++) if (l.joints[i * 4 + k] === bone) on += l.weights[i * 4 + k]!; if (on < 128) continue; const a = l.positions[i * 3]! - g[3]!, b = l.positions[i * 3 + 1]! - g[7]!, c = l.positions[i * 3 + 2]! - g[11]!, x = Math.abs(a * g[0]! + b * g[4]! + c * g[8]!), y = a * g[1]! + b * g[5]! + c * g[9]!, z = a * g[2]! + b * g[6]! + c * g[10]!;
    if (Math.abs(y + 0.038) < 0.03 && Math.abs(z - 0.016) < 0.026) wide = Math.max(wide, x); if (Math.abs(z - 0.016) < 0.02 && x < 0.05) top = Math.max(top, y);
  }
  const fit = wide > 0.115 ? null : ([wide, top] as const); ears.set(l, fit); return fit;
}
const memo = new WeakMap<PeopleLod, readonly [number, number] | null>();
/** Stretch across and upwards, or null for hair that no cap would hold. `bone`: the head. */
export function hatFit(p: PersonModel, bone: number): readonly [number, number] | null {
  const l = p.lods[0]!, had = memo.get(l); if (had !== undefined) return had; const g = socketGrip(p, 'helmet'); if (!g) { memo.set(l, null); return null; }
  const P: number[] = []; let top = 0; for (let i = 0; i < l.vertexCount; i++) {
    let on = 0; for (let k = 0; k < 4; k++) if (l.joints[i * 4 + k] === bone) on += l.weights[i * 4 + k]!; if (on < 128) continue; const a = l.positions[i * 3]! - g[3]!, b = l.positions[i * 3 + 1]! - g[7]!, c = l.positions[i * 3 + 2]! - g[11]!, x = a * g[0]! + b * g[4]! + c * g[8]!, y = a * g[1]! + b * g[5]! + c * g[9]!, z = a * g[2]! + b * g[6]! + c * g[10]!; if (y > capRim(z / HEAD[2])) { P.push(x / HEAD[0], y, z / HEAD[2]); if (y > top) top = y; }
  }
  // the dome: at height y it is sin(acos(u))^0.86 wide, u from the rim to the crown; a little air between it and the hair
  const up = Math.max(1, (top + 0.012) / HEAD[1]); let wide = 1; for (let i = 0; i < P.length; i += 3) { const u = Math.min(0.995, Math.max(0, (P[i + 1]! / up - capRim(P[i + 2]!)) / (HEAD[1] - capRim(P[i + 2]!)))), out = (1 - u * u) ** 0.43; wide = Math.max(wide, (Math.hypot(P[i]!, P[i + 2]!) + 0.03) / out); }
  const fit = wide > 1.16 || up > 1.2 ? null : ([wide, up] as const); memo.set(l, fit); return fit;
}
