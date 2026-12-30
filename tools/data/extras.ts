/**
 * Places what lines the streets besides the furniture: overhead wires, wooden poles, paintings, posters, signs, bins and bags, winter things.
 *
 * The steps, porches and front gardens of houses go into homes.json beside it. `--first` leaves the fences of fences.ts out of account: that step wants
 * to know the front gardens, and runs between a first and a last run of this one.
 *
 *   bun tools/data/extras.ts [--out /abs/extras.json]     needs streets.json, buildings.json and public/data/art.json (bun tools/art/build.ts)
 */
import { dirname, join } from 'node:path';
import { lampsKey, type ArtFile, type ExtrasFile } from '../../src/world/extras-types.ts';
import { flags } from '../lib/browser.ts';
import { alongKerbs } from './extras/curb.ts';
import { frontYards } from './extras/homes.ts';
import { places } from './extras/places.ts';
import { woodenPoles } from './extras/poles.ts';
import { loadSite } from './extras/site.ts';
import { suburbYards } from './extras/suburbs.ts';
import { sweep } from './extras/sweep.ts';
import { tramRoutes } from '../../src/sim/tracks.ts';
import { Corridor } from './extras/corridor.ts';
import { ceilings } from './extras/low.ts';
import { loadScene } from './extras/scene.ts';
import { tramLines } from './extras/tram.ts';
import { paintWalls } from './extras/walls.ts';
import { baked } from '../lib/where.ts';
import { middleOf, RISING } from '../../src/models/props/rising-plan.ts';

const { f } = flags(), t0 = performance.now(), site = await loadSite({ fences: f.first !== 'true', yards: true });
const art = (await Bun.file(baked('art.json')).json()) as ArtFile, out: ExtrasFile = { version: 1, lamps: lampsKey(site.streets.lamps), wires: [], wooden: [], poles: [], lines: [], drops: [], things: {}, winter: {}, walls: [], coats: [], prints: [], papers: [], vents: [], litTrees: [], flakes: [], festoons: [], spruce: null, people: { rink: [], benches: [], buskers: [] } };
const routes = tramRoutes(site.streets), way = new Corridor(routes, 0.3, 0.15); for (const r of routes) for (let i = 0; i < r.n; i++) site.claim(r.x[i]!, r.z[i]!, 1.7); // (nothing is put down where the streetcars pass)
tramLines(site, out, way, ceilings(await loadScene(), way));
woodenPoles(site, out);
await paintWalls(site, art, out);
const homes = await frontYards(site, out); suburbYards(homes, out, site.claim);
alongKerbs(site, art, out);
places(site, art, out);
sweep(site, out);
for (const r of RISING) { const [x, z] = middleOf(r); out.things[`rising_${r.id}`] = [[x, r.y, z, 0]]; } // bare floors and cranes of the towers that are going up
const path = f.out ?? baked('extras.json'), text = JSON.stringify(out); await Bun.write(path, text); await Bun.write(join(dirname(path), 'homes.json'), JSON.stringify(homes));
console.log(`${path}: ${(text.length / 1024).toFixed(0)} KB in ${((performance.now() - t0) / 1000).toFixed(1)} s; ${Object.entries(out.things).map(([k, v]) => `${k} ${v.length}`).join(', ')}`);
