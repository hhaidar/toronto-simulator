/**
 * What stands on and before the corner houses of Queen Street West, Spadina Avenue, Dundas Street and John Street (docs/credits/places-queen-west.md): the models of
 * src/models/props/queen-west.ts, crates with umbrellas before the food shop on Dundas Street, tables under an umbrella beside the painted wall at Shaw Street.
 *
 * Only adds to extras.json and takes its own things of an earlier run away first: a second run changes nothing.
 *
 *   bun tools/data/queen-street.ts [--dry]        after queen-west.ts and extras.ts
 */
import { CURB_H } from '../../src/shared/geo-ref.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import { flags } from '../lib/browser.ts';
import { baked } from '../lib/where.ts';
import { loadSite, yawOf, type Wall } from './extras/site.ts';
import { r2 } from './streets-geom.ts';

/** Models on a house: what it is, model, point on the wall. The model stands in the middle of that wall. */
const PIECES: [string, string, number, number][] = [
  ["441 Queen Street West, the Oddfellows' Hall", 'qw_hall', -1107.6, -531.8], ['222, the bank', 'qw_bank', -549.7, -549.6], ['280, slates and spire', 'qw_spire', -812.9, -548.85], ['133 John Street', 'qw_john', -672.94, -388],
  ['283 Spadina Avenue', 'qw_corner', -1100.2, -1016.8], ['393 Dundas Street West', 'qw_moose', -821.3, -1010.9], ['310 Spadina Avenue', 'qw_cream', -1146.6, -1101.4],
  ['corner of Shaw Street, painted wall', 'qw_garden', -2789.54, -589.5], ['the same further north', 'qw_garden_b', -2788.7, -599.2], ['730, painted wall on Claremont Street', 'qw_waves', -2226.29, -578.8],
];
/** Things in a row before a wall: model, height, metres along it (from the left, seen from the street), metres before it, room it needs, colours in turn, how many may stand at most as far before the wall. */
const BEFORE: [string, string[], number, number, number[], number, number, string[]?][] = [
  ['393 Dundas Street West, crates', ['qw_greens', 'qw_tropic'], -821.3, -1010.9, [5.6, 7.8, 10, 12.2, 14.4, 16.6], 1.15, 0.5], ['the same, umbrellas', ['qw_umbrella'], -821.3, -1010.9, [6.2, 8.6, 11, 13.4, 15.8], 2.35, 0.25, ['#f0c61e', '#d0607c', '#2a62b8', '#f0c61e', '#c22a2c']],
  ['corner of Shaw Street, tables', ['qw_table'], -2789.54, -589.5, [1.6, 4.6, 7.6], 1.7, 0.75, ['#6b3fa0', '#58c61e', '#6b3fa0']], ['the same, umbrella', ['qw_umbrella'], -2789.54, -589.5, [4.6], 1.7, 0.1, ['#f2cf1a']],
];

const rgb = (h: string): number => parseInt(h.slice(1, 3), 16) | (parseInt(h.slice(3, 5), 16) << 8) | (parseInt(h.slice(5, 7), 16) << 16);
const { f } = flags(), path = baked('extras.json'), x = (await Bun.file(path).json()) as ExtrasFile, site = await loadSite({ yards: true }), count: Record<string, number> = {}, lost: string[] = [], tight: string[] = [];
for (const id of Object.keys(x.things)) if (id.startsWith('qw_')) delete x.things[id];
const put = (id: string, px: number, y: number, pz: number, yaw: number, tint?: number): void => { (x.things[id] ??= []).push([r2(px), r2(y), r2(pz), r2(yaw), ...(tint !== undefined ? [1, tint] : [])]); count[id] = (count[id] ?? 0) + 1; };
const off = (w: Wall, px: number, pz: number): number => { const u = Math.max(0, Math.min(w.L, (px - w.x0) * w.dx + (pz - w.z0) * w.dz)); return Math.hypot(px - w.x0 - w.dx * u, pz - w.z0 - w.dz * u); };
const wallAt = (px: number, pz: number): Wall | undefined => site.walls.filter((w) => w.b.y0 < 1 && w.L > 2 && off(w, px, pz) < 0.8).sort((a, b) => off(a, px, pz) - off(b, px, pz))[0];

for (const [what, id, px, pz] of PIECES) { const w = wallAt(px, pz); if (!w) { lost.push(what); continue; } put(id, w.x0 + (w.dx * w.L) / 2 + w.nx * 0.005, 0, w.z0 + (w.dz * w.L) / 2 + w.nz * 0.005, yawOf(w.nx, w.nz)); }
for (const [what, ids, px, pz, along, out, room, tints] of BEFORE) {
  const w = wallAt(px, pz); if (!w) { lost.push(what); continue; } const back = w.dx * -w.nz + w.dz * w.nx > 0; let left = 0; // does the wall run from the viewer's right to the left?
  along.forEach((s, i) => { const u = back ? w.L - s : s, a = w.x0 + w.dx * u + w.nx * out, c = w.z0 + w.dz * u + w.nz * out; if (!site.fits(a, c, room, { lane: 0.02, wall: -0.3, kerb: 0.1 })) { left++; return; } put(ids[i % ids.length]!, a, CURB_H, c, yawOf(w.nx, w.nz), tints ? rgb(tints[i % tints.length]!) : undefined); if (ids[0] !== 'qw_umbrella') site.claim(a, c, room); });
  if (left) tight.push(`${what}: ${left} of ${along.length}`);
}
console.log(`Queen Street West: ${Object.entries(count).map(([k, v]) => `${k} ${v}`).join(', ')}; no room for ${tight.join(', ') || 'none'}${lost.length ? `; NOT FOUND: ${lost.join('; ')}` : ''}`); if (f.dry !== 'true') await Bun.write(path, JSON.stringify(x));
