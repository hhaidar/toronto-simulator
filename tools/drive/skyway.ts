/**
 * Do the raised roads carry a car? Without pictures: bun tools/drive/skyway.ts
 * Goes along every raised lane metre by metre: is there a road under all four wheels at the height the traffic has, do parapets or barriers stand in the lane, and does anything that leaves it sideways get stopped?
 */
import { Skyway } from '../../src/app/skyway.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { CitySim } from '../../src/sim/index.ts';
import { load } from '../sim/town.ts';

const S = await load(), sky = new Skyway(S.streets), out: [number, number] = [0, 0]; // eslint-disable-next-line @typescript-eslint/no-explicit-any
const sim = new CitySim(S.streets, { seed: 1, maxVehicles: 10, maxPeds: 10, solid: S.solid, made: S.made }) as any, n = sim.net, t = sim.traffic; let metres = 0, holes = 0, off = 0, worst = 0, held = 0, open = 0; const say = new Map<string, number>(), note = (what: string, x: number, z: number, y: number): void => { const k = `${what} near ${Math.round(x / 20) * 20}, ${Math.round(z / 20) * 20} at ${y.toFixed(1)} m`; say.set(k, (say.get(k) ?? 0) + 1); };
/** The plain kerb of the grass between the two directions of the Don Valley Parkway holds nobody back. */
const kerbs = (S.streets.guards ?? []).flatMap((g) => { const l: [number, number, number, number][] = []; for (let i = 1; i + 7 < g.length; i += 4) if (g[i + 3] === 2) l.push([g[i]!, g[i + 2]!, g[i + 4]!, g[i + 6]!]); return l; }), kerb = (x: number, z: number): boolean => kerbs.some(([x0, z0, x1, z1]) => { const dx = x1 - x0, dz = z1 - z0, u = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x0 + dx * u - x, z0 + dz * u - z) < 1.6; });
for (let e = 0; e < n.n; e++) {
  for (let s = 0.5; s < n.len[e]; s += 1) {
    t.sample(e, s); const [x, y, z, hx, hz] = t.P as Float64Array; if (Math.abs(y!) < 0.4 || x! < WORLD.minX + 12 || x! > WORLD.maxX - 12) continue; metres++;
    for (const [f, r] of [[1.4, -0.8], [1.4, 0.8], [-1.4, -0.8], [-1.4, 0.8]] as const) { const h = sky.at(x! + hx! * f - hz! * r, z! + hz! * f + hx! * r, y!); if (h !== h) { holes++; note('no road under a wheel', x!, z!, y!); } else { const d = Math.abs(h - y!); if (d > 0.25) { off++; note(`road ${(h - y!).toFixed(1)} m off`, x!, z!, y!); } worst = Math.max(worst, d); } }
    for (const r of [-0.42, 0.42]) if (sky.push(x! - hz! * r, z! + hx! * r, 0.5, y!, out) && Math.hypot(...out) > 0.05) { held++; note('something in the lane', x!, z!, y!); }
    if (s % 5 < 1) for (const wide of [0.5, 1]) for (const w of [-1, 1]) { let px = x!, pz = z!, py = y!, stopped = false; for (let k = 0; k < 400; k++) { px += -hz! * w * 0.12; pz += hx! * w * 0.12; if (sky.push(px, pz, wide, py, out)) { px += out[0]; pz += out[1]; stopped = true; } const h = sky.at(px, pz, py); if (h === h) py = h; else { if (Math.abs(py) > 0.5 && !kerb(px, pz)) { open++; note(`${wide > 0.6 ? 'a car goes' : 'somebody goes'} out over the edge`, px, pz, py); } break; } if (stopped && k > 60) break; } }
  }
}
for (const [k, v] of [...say].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(String(v).padStart(5), k);
console.log(`${metres} m of raised lanes: ${holes} wheels without a road, ${off} more than 25 cm off (most ${worst.toFixed(2)} m), ${held} places with something in the lane, ${open} ways out over the edge`); process.exit(holes + held + open > 0 ? 1 : 0);
