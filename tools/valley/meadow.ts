/**
 * How the grass stands on the ground of the Don Valley: public/data/valley/meadow.bin, two bits for every square metre (src/shared/meadow.ts).
 *   SHEET=valley bun tools/valley/meadow.ts        after streets.ts and tracks.ts; then tools/sheets/bake.ts toronto
 * Mown are the parks that somebody looks after, the strips between the lanes of the parkway and what lies beside a road, a trail or a path, as far as a mower reaches out from there. Everything else that is no wood is left to itself.
 */
import { gzipSync } from 'node:zlib';
import { PLACES } from '../../src/app/places.ts';
import { M_H, M_W, packSward, SWARD } from '../../src/shared/meadow.ts';
import { V_BOX } from '../../src/shared/valley.ts';
import { Mask } from '../../src/sim/util.ts';
import { buffer, diff, offset, polysToSet, toPolys, union, type Paths } from '../data/streets-geom.ts';
import { baked } from '../lib/where.ts';
import { asphalt, dry, feet, fields, hard, hollow, infields, kerb, mown, paths, scrub, shore, streets, strip, woods } from './growth.ts';

/** How far a mower reaches beside a road, a trail and a path; how close to the water nobody drives one. */
const BESIDE = { road: 1.7, trail: 1.1, path: 0.35 }, BANK = 2.6, /** half the width of a path that people have trodden */ TROD = 0.55;

const mask = (set: Paths): Mask => { const m = new Mask(1, V_BOX.minX, V_BOX.minZ, M_W, M_H); for (const p of toPolys(set)) m.fill(p); return m; }, tracks = streets.tracks ?? [], along = (trail: boolean, more: number): Paths => union(...tracks.filter((t) => (t.kind === 'trail') === trail).map((t) => buffer([t.pts], t.half + more, 'butt')));
const ground = mask(hollow), bare = mask(union(offset(asphalt, 0.2), along(true, 0.35), along(false, 0.95), feet, offset(diff(hard, fields), 0.3), offset(polysToSet(streets.lot), 0.1))), field = mask(diff(fields, infields)), diamond = mask(infields), trodden = mask(buffer(paths, TROD)), wood = mask(woods), short = mask(union(offset(asphalt, BESIDE.road), along(true, 0.35 + BESIDE.trail), buffer(paths, TROD + BESIDE.path)));
const seats = PLACES.map((p) => [p.x, p.z] as const), out = new Uint8Array(M_W * M_H), count = [0, 0, 0, 0];
for (let j = 0, i = 0; j < M_H; j++) for (let k = 0; k < M_W; k++, i++) {
  const x = V_BOX.minX + k + 0.5, z = V_BOX.minZ + j + 0.5; if (!ground.at(x, z) || bare.at(x, z) || !dry(x, z, 0.03)) continue;
  const v = diamond.at(x, z) ? SWARD.none : field.at(x, z) ? SWARD.mown : wood.at(x, z) ? (trodden.at(x, z) ? SWARD.none : SWARD.floor) : trodden.at(x, z) || short.at(x, z) || seats.some(([a, b]) => Math.hypot(a - x, b - z) < 2.2) ? SWARD.mown : shore.near(x, z, BANK).d < BANK ? SWARD.high : (mown.inside(x, z) && !scrub.inside(x, z)) || (kerb.near(x, z, 12).d < 12 && strip(x, z)) ? SWARD.mown : SWARD.high;
  out[i] = v; count[v]!++;
}
const file = gzipSync(packSward(out), { level: 9 }); await Bun.write(baked('meadow.bin'), file);
console.log(`${['bare', 'mown', 'high', 'below trees'].map((n, i) => `${(count[i]! / 1e6).toFixed(2)} km² ${n}`).slice(1).join(', ')}; ${(file.length / 1024).toFixed(0)} kB`); process.exit(0);
