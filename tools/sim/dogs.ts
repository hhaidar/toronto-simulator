/**
 * Are there enough people out with a dog? Fills the streets several times at places where dogs live and counts, within 130 m: people on foot, those who walk alone, how many of these have a
 * dog and how many should (`dogs` in peds.ts, DOGS in demand.ts). Then somebody stands there for some minutes and counts whom they meet within 40 m. No page and no graphics needed.
 *   bun tools/sim/dogs.ts [--place bellwoods,harbour] [--hour 8.2,12.5] [--turns 6] [--stand minutes = 0] [--date 20646 (days since 1970, a Sunday)] [--rain 0.6] [--temp 20]
 */
import { CitySim } from '../../src/sim/index.ts';
import { PFLAG } from '../../src/sim/types.ts';
import { env, load } from './town.ts';

const arg = (k: string): string | undefined => { const i = process.argv.indexOf(k); return i < 0 ? undefined : process.argv[i + 1]; }, numbers = (k: string, d: number[]): number[] => arg(k)?.split(',').map(Number) ?? d;
const SPOTS: Record<string, [number, number]> = { harbour: [-318, 948], bellwoods: [-2480, -760], cityplace: [-1499, 512], queenwest: [-1116, -532], grange: [-600, -930], union: [-93, 149], kensington: [-1269, -1122], homes: [0, 0] };
const S = await load(), minutes = Number(arg('--stand') ?? 0), turns = Number(arg('--turns') ?? 6), more = { rain: Number(arg('--rain') ?? 0), temperature: Number(arg('--temp') ?? 20), ...(arg('--date') ? { date: Number(arg('--date')) } : {}) };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sim = new CitySim(S.streets, { seed: 11, maxVehicles: 520, maxPeds: 640, solid: S.solid, made: S.made }) as any, F = sim.folk, W = F.w, C = sim.ctx;
{ let best = 0; for (let a = -1500; a <= 1000; a += 60) for (let b = -1200; b <= 900; b += 60) { let v = 0; for (let e = 0; e < W.pull.length; e++) if (W.pull[e] === 3 && W.dens[e] > 0) { const x = (W.X[W.A[e]] + W.X[W.B[e]]) / 2, z = (W.Z[W.A[e]] + W.Z[W.B[e]]) / 2; if (Math.hypot(x - a, z - b) < 110) v += W.dens[e] * W.len[e]; } if (v > best) { best = v; SPOTS.homes = [a, b]; } } }
console.log('place        hour  on foot  alone  with a dog  should be   (per filling of the streets, within 130 m)');
for (const place of arg('--place')?.split(',') ?? Object.keys(SPOTS)) for (const hour of numbers('--hour', [8.2, 12.5, 18.2, 22.5])) {
  const [x, z] = SPOTS[place]!; let folk = 0, alone = 0, dogs = 0, want = 0;
  for (let t = 0; t < turns; t++) {
    C.begin(0, { x, y: 1.7, z, yaw: 0 }, env(hour, more)); C.clock = 5000 + t * 1900; F.fill();
    for (let i = 0; i < F.n; i++) { if (F.st[i] !== 0 || F.trait[i] & 16 || Math.hypot(F.x[i] - x, F.z[i] - z) > 130) continue; folk++; if (F.grp[i] >= 0) continue; alone++; if (F.trait[i] & 8) dogs++; want += F.dogs(F.e[i]); }
  }
  let met = ''; if (minutes) {
    const cam = { x, y: 1.7, z, yaw: 0 }, e = env(hour, more), seen = new Set<number>(); let most = 0; sim.started = false; for (let f = 0; f < minutes * 1800; f++) { sim.update(1 / 30, cam, e); if (f % 15) continue; let now = 0; for (let i = 0; i < sim.peds.count; i++) if (sim.peds.flags[i] & PFLAG.Dog && Math.hypot(sim.peds.x[i] - x, sim.peds.z[i] - z) < 40) { now++; seen.add(sim.peds.id[i]); } most = Math.max(most, now); }
    met = `   in ${minutes} min within 40 m: ${seen.size}, at most ${most} at once`;
  }
  console.log(`${place.padEnd(12)} ${hour.toFixed(1).padStart(4)}  ${(folk / turns).toFixed(1).padStart(7)}  ${(alone / turns).toFixed(1).padStart(5)}  ${(dogs / turns).toFixed(1).padStart(10)}  ${(want / turns).toFixed(1).padStart(9)}${met}`);
}
process.exit(0);
