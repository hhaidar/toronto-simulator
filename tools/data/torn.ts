/**
 * Does the outline of a level building (src/shared/level.ts) run through something that is drawn of a landmark? One half of a sign would stand with the house then and the other with the street.
 *
 *   LAND=fine bun tools/data/torn.ts [landmark]      (also SHEET=queenspark; exit code 1 if a step of more than 1.2 m is left)
 */
import { LANDMARKS } from '../../src/models/landmarks/index.ts';
import { levelAt, levelWords } from '../../src/shared/level.ts';
import { liftAt, riseAt } from '../../src/shared/rise.ts';
import { layLand } from '../lib/land.ts';

await layLand(); const only = process.argv[2]; let most = 0, faults = 0;
/** Known: the hall over the tracks at Union Station does not stand level, its house on Front Street does. */
const KNOWN = new Set(['union-station', 'union-pearson']);
for (const d of LANDMARKS) {
  if (only && d.id !== only) continue; if (d.late) continue; /* those are cut and set to the finished land, corner by corner (on-land.ts) */ const g = d.build().geo, c = Math.cos(d.yaw), s = Math.sin(d.yaw), n = g.pos.length / 3, body = new Float32Array(n), lift = new Float32Array(n), land = new Float32Array(n);
  for (let i = 0; i < n; i++) { const px = g.pos[i * 3]!, pz = g.pos[i * 3 + 2]!, x = d.x + c * px + s * pz, z = d.z - s * px + c * pz, q = levelAt(x, z); body[i] = q ? levelWords[q * 4 + 1]! : -99; lift[i] = liftAt(x, g.pos[i * 3 + 1]!, z); land[i] = riseAt(x, z); }
  let torn = 0, worst = 0, at = 0; for (let t = 0; t < g.idx.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = g.idx[t + e]!, b = g.idx[t + ((e + 1) % 3)]!; if (g.part[a] || body[a] === body[b] || Math.abs(g.pos[a * 3 + 1]! - g.pos[b * 3 + 1]!) > 1.5) continue; const step = Math.abs(lift[a]! - lift[b]!) - Math.abs(land[a]! - land[b]!); if (step < 0.12) continue; torn++; if (step > worst) { worst = step; at = a; }
  }
  if (!torn) continue; faults++; if (!KNOWN.has(d.id)) most = Math.max(most, worst); console.log(`${d.id}: ${torn} edges torn, by up to ${worst.toFixed(2)} m${KNOWN.has(d.id) ? ' (known)' : ''}, there ${[0, 1, 2].map((k) => g.pos[at * 3 + k]!.toFixed(1)).join(' ')} in the model`);
}
console.log(`${faults} landmarks with torn edges`); process.exit(most > 1.2 ? 1 : 0);
