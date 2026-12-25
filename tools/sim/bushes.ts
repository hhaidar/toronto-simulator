/**
 * Who walks through what grows? Puts the plants of the city into the ground as the page does, follows everybody on foot in parks and streets and lists where they stand in a shrub or a flower bed, and how often somebody walks through a fence.
 *   bun tools/sim/bushes.ts [seconds = 60] [--only bellwoods,harbour] [--max 0.5]   (exit code 1 if more than that many of a hundred minutes on foot are spent among plants)
 */
import { CitySim } from '../../src/sim/index.ts';
import { ACT } from '../../src/sim/types.ts';
import { PLANTS } from '../../src/models/plants/species.ts';
import { linesOf, plantsOf } from './greenery.ts';
import { AREAS, env, load } from './town.ts';

const arg = (k: string): string | undefined => { const i = process.argv.indexOf(k); return i < 0 ? undefined : process.argv[i + 1]; }, T = Number(process.argv.slice(2).find((q) => /^\d+$/.test(q)) ?? 60), only = arg('--only')?.split(','), S = await load(), t0 = performance.now(), P = await plantsOf(S);
const PARKS: Record<string, [number, number]> = { bellwoods: [-2620, -560], canoe: [-1010, 420], cityhall: [-60, -640], roundhouse: [-520, 430], harbourfront: [-560, 690], fortyork: [-1750, 260], university: [-330, -640], osgoode: [-190, -560], grange: [-690, -880], liberty: [-3000, -90], hto: [-760, 640], stjames: [560, -330] };
const F = await linesOf(S), grid = new Map<number, number[]>(), key = (a: number, b: number): number => a * 65536 + b; F.forEach(([a, b, c, d], i) => { for (let x = Math.floor(Math.min(a, c) / 8); x <= Math.floor(Math.max(a, c) / 8); x++) for (let z = Math.floor(Math.min(b, d) / 8); z <= Math.floor(Math.max(b, d) / 8); z++) { const l = grid.get(key(x, z)); if (l) l.push(i); else grid.set(key(x, z), [i]); } });
const through = (x: number, z: number, X: number, Z: number): boolean => (grid.get(key(Math.floor(X / 8), Math.floor(Z / 8))) ?? []).some((i) => { const [a, b, c, d] = F[i]!, side = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number): number => (qx - px) * (rz - pz) - (qz - pz) * (rx - px); return side(a, b, c, d, x, z) * side(a, b, c, d, X, Z) < 0 && side(x, z, X, Z, a, b) * side(x, z, X, Z, c, d) < 0; }); let climbed = 0;
console.log(`plants worked out in ${((performance.now() - t0) / 1000).toFixed(1)} s, ${P.n} in all, ${P.big} of them higher than ${P.high} m`);
let all = 0, bad = 0; const kinds = new Map<string, number>(), spots = new Map<string, [number, number, number, string]>();
for (const [place, [x, z]] of Object.entries({ ...PARKS, dundas: AREAS.dundas!, spadina: AREAS.spadina! })) {
  if (only && !only.includes(place)) continue;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sim = new CitySim(S.streets, { seed: 5, maxVehicles: 60, maxPeds: 520, solid: S.solid, made: S.made }) as any, K = sim.folk, w = K.w, e = env(17.5); let on = 0, hit = 0; const who = new Set<number>(), last = new Map<number, [number, number]>(), over: string[] = [];
  for (let f = 0; f < T * 30; f++) { sim.update(1 / 30, { x, y: 1.7, z, yaw: 0 }, e); if (f < 90 || f % 10) continue; for (let i = 0; i < K.n; i++) { if (K.speed[i] < 0.2 || K.y[i] < -1 || K.y[i] > 2.5 || !(K.e[i] >= 0) || w.lo[K.e[i]] === undefined) continue; on++; const id = K.id[i], l = last.get(id); if (l && Math.hypot(l[0] - K.x[i], l[1] - K.z[i]) < 3 && through(l[0], l[1], K.x[i], K.z[i])) { climbed++; over.push(`${K.x[i].toFixed(1)},${K.z[i].toFixed(1)}`); } last.set(id, [K.x[i], K.z[i]]); const k = P.at(K.x[i], K.z[i]); if (k < 0) continue; hit++; who.add(K.id[i]); const E = K.e[i], name = PLANTS[k]!.id; kinds.set(name, (kinds.get(name) ?? 0) + 1); const q = `${Math.round(K.x[i] / 4) * 4},${Math.round(K.z[i] / 4) * 4}`, o = spots.get(q) ?? [0, K.x[i], K.z[i], `${name} ${Object.keys(ACT).find((a) => ACT[a as keyof typeof ACT] === K.act?.[i]) ?? ''} st ${K.st[i]} path ${E} kind ${w.kind[E]} ${w.lo[E].toFixed(1)}..${w.hi[E].toFixed(1)} width ${S.streets.walkEdges[E]?.width}`]; o[0]++; spots.set(q, o); } }
  all += on; bad += hit; console.log(`${place.padEnd(13)} ${((100 * hit) / Math.max(1, on)).toFixed(2)} % of the time on foot among plants, ${who.size} of ${K.n} people; ${over.length} times through a fence ${over.slice(0, 3).join(' ')}`);
}
console.log('what they stand in:', [...kinds].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ') || 'nothing'); for (const [n, x, z, why] of [...spots.values()].sort((a, b) => b[0] - a[0]).slice(0, 14)) console.log(`  ${n} x ${x.toFixed(1)}, ${z.toFixed(1)}: ${why}`);
const share = (100 * bad) / Math.max(1, all); console.log(`${share.toFixed(2)} % of all time on foot, ${climbed} times through a fence`); process.exit(share > Number(arg('--max') ?? 100) ? 1 : 0);
