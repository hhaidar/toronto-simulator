/** Grows the small things before the houses tile by tile (world/homes-parts.ts), where a visitor comes near. Built all at once they are half a gigabyte, and one tile takes half a millisecond: so this worker stays, and nothing of it lies anywhere. */
import '../shared/awake.ts';
import { materialTable } from '../core/materials.ts';
import { pageIs } from '../shared/at.ts';
import { attend } from '../shared/desk.ts';
import type { Lod } from '../models/props/kit.ts';
import { fetchHomes } from '../world/homes.ts';
import { boundsOf, grow, plotsOf, type Plot } from '../world/homes-parts.ts';
import { buffersOf, packGeo, renumber } from '../world/pack.ts';

export type Wish = { page: string } | { tile: number; lod: Lod };
let plots: Plot[] = [], ids: Uint16Array | null = null;
attend<Wish & { n: number }, { ids: Uint16Array }>(async (q) => {
  if ('page' in q) { pageIs(q.page); const homes = await fetchHomes(); plots = homes ? plotsOf(homes) : []; const tiles = new Float32Array(plots.flatMap((p) => [p.x, p.z, ...boundsOf(p)])); return [{ tiles, mats: materialTable() }, [tiles.buffer]]; }
  const p = packGeo(grow(plots[q.tile]!, q.lod)); if (ids) renumber(p.buf, ids); return [p, buffersOf(p)];
}, (m) => { ids = m.ids; });
