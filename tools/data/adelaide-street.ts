/**
 * Bay windows, front doors and steps before the narrow old houses of Adelaide Street West and Richmond Street West (src/models/props/adelaide.ts), one in the middle of
 * every house under its gable. Houses with a shop below stay free.
 *
 * Only adds to extras.json and takes its own things of an earlier run away first: a second run changes nothing.
 *
 *   bun tools/data/adelaide-street.ts [--dry]        after adelaide.ts and extras.ts
 */
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import { flags } from '../lib/browser.ts';
import { baked } from '../lib/where.ts';
import { loadSite, yawOf } from './extras/site.ts';
import { r2 } from './streets-geom.ts';

/** A point on the front of each row. */
const ROWS: [string, number, number][] = [
  ['302 Adelaide Street West', -766.7, -316.64], ['304', -772.2, -317.25], ['306', -777.1, -317.22], ['308 and 310', -785.4, -317.1], ['445', -1430, -303.7], ['512 and 514', -1592.8, -328.7],
  ['269 to 277 Richmond Street West', -814.6, -440.67], ['304', -761.1, -463.08], ['474 and 476', -1289.2, -470.5], ['478', -1296.6, -470.7], ['530 and 532', -1456.3, -473.1], ['534 to 538', -1467.9, -473.3],
];
const { f } = flags(), path = baked('extras.json'), x = (await Bun.file(path).json()) as ExtrasFile, site = await loadSite({ yards: true }), lost: string[] = [], left: string[] = []; let n = 0;
for (const id of Object.keys(x.things)) if (id.startsWith('ar_')) delete x.things[id];
for (const [what, px, pz] of ROWS) {
  const w = site.walls.find((q) => { const u = (px - q.x0) * q.dx + (pz - q.z0) * q.dz; return q.b.y0 < 1 && q.b.row && u > 0 && u < q.L && Math.abs((px - q.x0) * q.nx + (pz - q.z0) * q.nz) < 0.5; }); if (!w) { lost.push(what); continue; }
  const b = w.b, m = b.row!.n, step = w.L / m, turn = w.dx * -w.nz + w.dz * w.nx > 0 ? 1 : -1, [r, g, l] = b.wall.map((v) => Math.round(v * (b.coat ? 1 : 0.88))); // brick in the texture of the model comes out a little brighter than on the wall
  for (let i = 0; i < m; i++) { const u = (i + 0.5) * step, at = (s: number, d: number): [number, number] => [w.x0 + w.dx * (u - s * turn) + w.nx * d, w.z0 + w.dz * (u - s * turn) + w.nz * d]; // s to the right as seen from the street
    if (w.shops.some((s) => s.u0 < u + 2.3 && s.u1 > u - 2.3)) { left.push(`${what}: shop`); continue; } if (step < 4.5 || !site.fits(...at(0, 0.7), 0.35, { wall: -0.5, lane: 0.02, kerb: 0.3 }) || !site.fits(...at(1.8, 0.9), 0.4, { wall: -0.5, lane: 0.02, kerb: 0.3 })) { left.push(`${what}: no room`); continue; }
    const [a, c] = at(0, 0.004), id = b.y1 > 7.6 ? 'ar_bay_tall' : 'ar_bay'; // loadSite gives the eaves of a row, not its ridge
    (x.things[id] ??= []).push([r2(a), 0, r2(c), r2(yawOf(w.nx, w.nz)), 1, r! | (g! << 8) | (l! << 16)]); site.claim(...at(0, 0.5), 0.8); site.claim(...at(1.8, 0.6), 0.6); n++; }
}
const hood = site.walls.find((q) => q.b.y0 < 1 && Math.abs(q.nz) > 0.9 && Math.hypot(q.x0 + (q.dx * q.L) / 2 + 1574.4, q.z0 + (q.dz * q.L) / 2 + 328.4) < 1.2); if (hood) x.things.ar_hoods = [[r2(hood.x0 + (hood.dx * hood.L) / 2 + hood.nx * 0.004), 0, r2(hood.z0 + (hood.dz * hood.L) / 2 + hood.nz * 0.004), r2(yawOf(hood.nx, hood.nz)), 1]]; else lost.push('506 Adelaide Street West');
console.log(`Adelaide and Richmond Street West: ${n} bays with doors${left.length ? `; left out: ${left.join(', ')}` : ''}${lost.length ? `; NOT FOUND: ${lost.join(', ')}` : ''}`); if (f.dry !== 'true') await Bun.write(path, JSON.stringify(x));
