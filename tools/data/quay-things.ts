/**
 * Small changes to what stands along Queens Quay West, carried into a baked streets.json, and into extras.json, which names the trees with small lights by their places. Each one names what it takes away and what it puts there, so a second run changes nothing,
 * and a thing that is not there any more is left alone.
 *
 *   bun tools/data/quay-things.ts [--dry]
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import { baked } from '../lib/where.ts';

/** [kind, from x, z, to x, z, why] */
const MOVED: readonly (readonly [string, number, number, number, number, string])[] = [
  ['planter', -907.06, 800.37, -907.06, 815.2, 'it stood before the engine doors of the fire station (339 Queens Quay West)'],
];
const FILE = baked('streets.json'), text = await Bun.file(FILE).text(), s = JSON.parse(text) as StreetsFile, near = (a: number, b: number): boolean => Math.abs(a - b) < 0.02;
const within = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1]! > z) !== (r[j + 1]! > z) && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
const wet = (x: number, z: number): boolean => [0, 0.8, -0.8].some((d) => s.lake.some((p) => (within(p.outer, x + d, z) || within(p.outer, x, z + d)) && !p.holes?.some((h) => within(h, x + d, z))));
for (const [id, x, z, nx, nz, why] of MOVED) {
  const k = s.furniture.findIndex((q) => q[0] === id && near(q[1], x) && near(q[2], z)); if (k < 0) { console.log(`${id} at ${x}, ${z}: ${s.furniture.some((q) => q[0] === id && near(q[1], nx) && near(q[2], nz)) ? 'moved already' : 'not there'}`); continue; }
  s.furniture[k]![1] = nx; s.furniture[k]![2] = nz; console.log(`${id} at ${x}, ${z} -> ${nx}, ${nz}: ${why}`);
}
// the engines of the fire station leave by both its fronts: the ground before the doors, and from there along the quay and along the lane in the east to Queens Quay, stays free
const DRIVES: readonly (readonly [x0: number, z0: number, x1: number, z1: number])[] = [[-916, 796.5, -902.7, 806.2], [-914.5, 743.5, -908, 806.2], [-879.8, 796.5, -865, 806.2], [-872.5, 750, -865, 806.2]], EDGE = 0.7, LOOSE = /^(bench|bin|planter|news_box|bollard|bike_ring|bike_parked|utility_box|patio_\w+)$/;
const inWay = (x: number, z: number, room = EDGE - 0.02): boolean => DRIVES.some(([a, b, c, d]) => x > a - room && x < c + room && z > b - room && z < d + room);
const moved = new Map<string, [number, number]>(), first = s.trees.map(([x, z]) => `${x},${z}`);
let away = 0; const aside = (x: number, z: number): [number, number] | undefined => DRIVES.flatMap(([a, b, c, d]): [number, number][] => [[a - EDGE, z], [c + EDGE, z], [x, b - EDGE], [x, d + EDGE]]).filter(([u, v]) => !inWay(u, v) && !wet(u, v) && !s.furniture.some((f) => Math.hypot(f[1] - u, f[2] - v) < 1.3 && Math.hypot(f[1] - x, f[2] - z) > 0.01)).sort((p, q) => Math.hypot(p[0] - x, p[1] - z) - Math.hypot(q[0] - x, q[1] - z))[0];
for (const [name, x, z, put] of [...s.furniture.filter((f) => LOOSE.test(f[0])).map((f) => [f[0], f[1], f[2], (u: number, v: number): void => { f[1] = u; f[2] = v; }] as const), ...s.trees.map((q) => ['tree', q[0], q[1], (u: number, v: number): void => { q[0] = u; q[1] = v; }] as const)]) {
  if (!inWay(x, z)) continue; const to = aside(x, z); if (!to) { console.log(`${name} at ${x}, ${z} stands in the drive of the fire station and has no place beside it`); continue; } put(Math.round(to[0] * 100) / 100, Math.round(to[1] * 100) / 100); away++; console.log(`${name} at ${x}, ${z} -> ${to.map((v) => v.toFixed(2)).join(', ')}: out of the drive of the fire station`);
}
console.log(`${away} things out of the drives of the fire station`);
// benches along the trail between Spadina Avenue and Bay Street are the long ones with red feet (src/models/props/waterfront.ts)
const trail = (s as StreetsFile & { trails?: number[][] }).trails?.[0] ?? [], beside = (x: number, z: number, room: number): boolean => { for (let i = 0; i < trail.length; i += 2) if (Math.hypot(trail[i]! - x, trail[i + 1]! - z) < room) return true; return false; }; // (a point every two metres)
let red = 0, were = 0; for (const f of s.furniture) if (f[0] === 'bench' && f[1] > -1116 && f[1] < 126 && beside(f[1], f[2], 9)) { if (f[4] === 1) were++; else { f[4] = 1; red++; } }
console.log(`${red} benches along the trail get red feet, ${were} have them already`);
// the City's list puts some trees on the asphalt of the trail (3.7 m wide) and others on the kerb of the tracks: they stand in the paved strip between the two, with room for their round beds
const HALF = 1.87, BED = 0.9;
const road = (x: number, z: number): boolean => s.road.some((p) => within(p.outer, x, z) && !p.holes?.some((h) => within(h, x, z)));
/** Nearest place on the trail, how far, the way along it and the way from it to the point. */
const foot = (x: number, z: number): { d: number; x: number; z: number; ux: number; uz: number; side: number } => { let best = { d: 1e9, x: 0, z: 0, ux: 1, uz: 0, side: 1 }; for (let i = 0; i + 3 < trail.length; i += 2) { const ax = trail[i]!, az = trail[i + 1]!, dx = trail[i + 2]! - ax, dz = trail[i + 3]! - az, l = Math.hypot(dx, dz) || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l))), px = ax + dx * u, pz = az + dz * u, d = Math.hypot(x - px, z - pz); if (d < best.d) best = { d, x: px, z: pz, ux: dx / l, uz: dz / l, side: dx * (z - pz) - dz * (x - px) < 0 ? -1 : 1 }; } return best; };
let trees = 0; for (const q of s.trees) if (q[0] > -1116 && q[0] < 126) {
  const f = foot(q[0], q[1]); if (f.d > 6) continue; const nx = -f.uz * f.side, nz = f.ux * f.side; let end = 1.9; while (end < 6 && !road(f.x + nx * end, f.z + nz * end)) end += 0.05; if (f.d > end + 0.3) continue; // (it stands beyond the tracks)
  const bed = Math.min(BED, (end - HALF) / 2), to = Math.max(HALF + bed, Math.min(end - bed, f.d)); if (bed < 0.4 || Math.abs(to - f.d) < 0.08) continue;
  const at = (k: number): [number, number] => [Math.round((f.x + f.ux * k + nx * to) * 100) / 100, Math.round((f.z + f.uz * k + nz * to) * 100) / 100], free = ([x, z]: [number, number]): boolean => !s.furniture.some((g) => Math.hypot(g[1] - x, g[2] - z) < 1.3) && !s.trees.some((g) => g !== q && Math.hypot(g[0] - x, g[1] - z) < 3);
  const spot = [0, 1, -1, 2, -2].map(at).find(free); if (!spot) { console.log(`tree at ${q[0]}, ${q[1]}: no room beside the trail`); continue; } [q[0], q[1]] = spot; trees++;
}
console.log(`${trees} trees moved into the strip beside the trail`);
s.trees.forEach(([x, z], i) => { if (`${x},${z}` !== first[i]) moved.set(first[i]!, [x, z]); });
if (moved.size) {
  const file = baked('extras.json'), e = JSON.parse(await Bun.file(file).text()) as ExtrasFile; let n = 0; e.litTrees = e.litTrees.map((q) => { const to = moved.get(q.join()); if (to) n++; return to ?? q; });
  console.log(`${n} of them carry small lights in winter`); if (n && !process.argv.includes('--dry')) await Bun.write(file, JSON.stringify(e));
}
const out = JSON.stringify(s); if (out === text) console.log('the file stays as it is'); else if (!process.argv.includes('--dry')) { await Bun.write(FILE, out); console.log(`written: ${text.length} -> ${out.length}`); }
