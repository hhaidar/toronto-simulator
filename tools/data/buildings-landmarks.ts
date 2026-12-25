/**
 * Hands the ground floors listed in src/models/landmarks/grounds.ts to the city: the generic record on that spot keeps its place in the list (shops, signs
 * and rooms count on the numbers) but gets the landmark's outline, one storey and one shop per bay. Part of tools/data/buildings.ts; alone it patches
 * public/data/buildings.json (and takes out what is gone, see gone.ts): `bun tools/data/buildings-landmarks.ts`. Running it twice changes nothing.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dropGone } from './gone.ts';
import { GROUNDS, type Ground } from '../../src/models/landmarks/grounds.ts';
import { ringArea } from '../../src/models/landmarks/kit.ts';
import { inRing } from '../../src/world/rings.ts';
import { typeOf } from '../../src/shared/shops.ts';
import type { BuildingsFile, ShopRec } from '../../src/shared/city-types.ts';
import { baked } from '../lib/where.ts';

/** The record a ground floor takes over: the one that already has its outline, else the smallest of that building over the point. Never by counting: other steps cut the same buildings into more pieces. */
function find(f: BuildingsFile, g: Ground): number | undefined {
  const of = f.buildings.flatMap((b, i) => (b.osm === g.osm && b.y0 < 1 ? [i] : [])), ring = (i: number) => f.buildings[i]!.outer, done = of.find((i) => ring(i).length === g.ring.length && ring(i).every((v, k) => Math.abs(v - g.ring[k]!) < 0.011));
  return done ?? of.filter((i) => inRing(ring(i), ...g.at)).sort((a, b) => Math.abs(ringArea(ring(a))) - Math.abs(ringArea(ring(b))))[0];
}

export function giveGrounds(f: BuildingsFile, log: (s: string) => void = () => {}): void {
  let n = 0;
  for (const g of GROUNDS) {
    const at = find(f, g); if (at === undefined) { log(`ground floors: ${g.id} not found (${g.osm} at ${g.at})`); continue; }
    const b = f.buildings[at]!; Object.assign(b, { outer: g.ring.map((v) => Math.round(v * 100) / 100), y0: 0, y1: g.y1, groundH: g.groundH, floorH: g.floorH ?? g.y1, bayW: g.bayW, style: g.style, wall: g.wall, trim: g.trim, hall: g.hall, frontage: g.frontage, roof: 0, tier: 0 }); delete b.holes;
    const r = (v: number) => Math.round(v * 100) / 100, want = g.bays.flatMap((q): ShopRec[] => { const kind = q.kind ?? 'other'; return q.name ? [{ name: q.name, kind, b: at, e: q.e, u0: r(q.u0), u1: r(q.u1), real: true, type: q.type ?? typeOf(q.name, kind, {}) }] : []; }), have = f.shops.filter((s) => s.b === at); n += want.length;
    // shops that are as they should be keep their numbers: signs count on them
    if (have.length === want.length && want.every((s) => have.some((o) => o.name === s.name && o.kind === s.kind && o.e === s.e && o.u0 === s.u0 && o.u1 === s.u1 && o.type === s.type))) continue;
    // new ones take the places of the old ones as far as there are any, the rest goes to the end: nobody else's number moves unless there are fewer than before
    const left = [...want]; f.shops = [...f.shops.flatMap((s) => (s.b === at ? left.splice(0, 1) : [s])), ...left];
  }
  log(`ground floors: ${GROUNDS.length} under landmarks, ${n} shops`);
}

if (import.meta.main) {
  const at = baked('buildings.json'), f = JSON.parse(readFileSync(at, 'utf8')) as BuildingsFile; dropGone(f, console.log); giveGrounds(f, console.log); writeFileSync(at, JSON.stringify(f));
}
