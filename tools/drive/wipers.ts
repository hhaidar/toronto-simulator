/**
 * Swings the wipers of every car over its windscreen, as the shader does, and looks whether they lie on the glass and stay inside its frame.
 *   bun tools/drive/wipers.ts [kind …]
 * Ends with an error if a blade sinks into the glass, stands off it, or leaves it. Those of buses, trucks and trams are looked at more closely, see wipers-big.ts.
 */
import { v3, type Geo, type V3 } from '../../src/core/geo.ts';
import { WIPE } from '../../src/models/vehicles/kit/features.ts';
import { VM } from '../../src/models/vehicles/kit/mats.ts';
import { buildFinest } from '../../src/models/vehicles/finest.ts';
import { buildVehicle, VEHICLE_IDS, type ModelId } from '../../src/models/vehicles/index.ts';
import { WIPERS } from '../../src/models/vehicles/kit/wiper-list.ts';
import { big } from './wipers-big.ts';

const at = (g: Geo, i: number): V3 => [g.pos[i * 3]!, g.pos[i * 3 + 1]!, g.pos[i * 3 + 2]!];
/** As `wiped` in uber.wgsl. */
const wiped = (q: V3, up: V3, rise: readonly number[], a: number): V3 => { const s = Math.sin(a), c = Math.cos(a), x = v3.cross(q, up), k = v3.dot(up, q) * (1 - c) + v3.dot(q, q) * s * (rise[0]! * s + rise[1]! * c); return [0, 1, 2].map((i) => q[i]! * c + x[i]! * s + up[i]! * k) as V3; };
/** How far from `o` along `d` the triangle is, or nothing. */
function hit(o: V3, d: V3, a: V3, b: V3, c: V3): number | null {
  const e = v3.sub(b, a), f = v3.sub(c, a), p = v3.cross(d, f), k = v3.dot(e, p); if (Math.abs(k) < 1e-12) return null;
  const t = v3.sub(o, a), u = v3.dot(t, p) / k; if (u < -1e-6 || u > 1 + 1e-6) return null; const q = v3.cross(t, e), w = v3.dot(d, q) / k; return w < -1e-6 || u + w > 1 + 1e-6 ? null : v3.dot(f, q) / k;
}
const kinds = process.argv.slice(2).filter((a) => !a.startsWith('--')); let wrong = 0;
for (const id of [...VEHICLE_IDS, 'purrari'] as readonly ModelId[]) {
  if (kinds.length && !kinds.includes(id)) continue;
  for (const [what, g] of [['near', buildVehicle(id).lods[0]!], ['finest', buildFinest(id)]] as const) {
    const parts = g.parts ?? [], own = parts.map((p, i) => [p, i + 1] as const).filter(([p]) => p.kind === 'wipe'); if (id in WIPERS) { wrong += big(id as keyof typeof WIPERS, what, g, { hit, wiped }); continue; } if (!own.length) continue;
    const skin: [V3, V3, V3, number][] = []; for (let i = 0; i < g.idx.length; i += 3) { const [a, b, c] = [g.idx[i]!, g.idx[i + 1]!, g.idx[i + 2]!]; if (g.part[a]) continue; const t = [at(g, a), at(g, b), at(g, c)] as const; if (Math.max(t[0][1], t[1][1], t[2][1]) > 0.6 && Math.min(t[0][2], t[1][2], t[2][2]) < 0.6) skin.push([...t, g.mat[a]!]); }
    const out: string[] = []; for (const [p, n] of own) {
      const up: V3 = [p.radius!, Math.sqrt(Math.max(0, 1 - p.radius! ** 2 - p.rate! ** 2)), p.rate!], ids = [...new Set([...g.part.keys()].filter((i) => g.part[i] === n))], reach = Math.max(...ids.map((i) => v3.len(v3.sub(at(g, i), p.pivot))));
      const blade = ids.filter((i) => v3.len(v3.sub(at(g, i), p.pivot)) > reach * 0.32); let low = 1, high = -1, off = 0, all = 0, side = 0;
      for (let a = 0; a <= WIPE + 1e-6; a += WIPE / 12) for (const i of blade) {
        const q = v3.add(p.pivot, wiped(v3.sub(at(g, i), p.pivot), up, p.rise ?? [0, 0], a)), o = v3.add(q, v3.scale(up, 0.25)); let best = 9, mat = -1; for (const t of skin) { const h = hit(o, v3.scale(up, -1), t[0], t[1], t[2]); if (h !== null && h > 0 && h < best) { best = h; mat = t[3]; } }
        all++; if (mat !== VM.cabin && mat !== VM.glass && mat !== VM.gloss) { /* (gloss: the black band round the glass) */ off++; if (a > 0.05) side++; continue; } const h = best - 0.25; low = Math.min(low, h); high = Math.max(high, h);
      }
      const bad = low < -0.004 || high > 0.06 || side / all > 0.03; if (bad) wrong++; out.push(`reach ${reach.toFixed(2)} m, over the glass ${(low * 100).toFixed(1)} to ${(high * 100).toFixed(1)} cm, off it ${((off / all) * 100).toFixed(0)} % (${((side / all) * 100).toFixed(0)} % under way)${bad ? ' WRONG' : ''}`);
    }
    console.log(`${id.padEnd(16)} ${what.padEnd(7)} ${out.join(' | ')}`);
  }
}
console.log(wrong ? `${wrong} WIPERS ARE WRONG` : 'nothing wrong'); process.exit(wrong ? 1 : 0);
