/**
 * The ground between the houses of the Don Valley sheet, without the pictures from the air that tools/data/yards.ts reads elsewhere: what the City has not surveyed as sidewalk, street or
 * parking lot is a garden or a lawn there, except in front of shops and wherever people work, load or build. A strip beside the kerb stays paved only where the survey has a sidewalk.
 */
import type { BuildingsFile } from '../../src/shared/city-types.ts';
import { areas, type Ground } from '../data/streets-ground.ts';
import type { Survey } from '../data/streets-graph.ts';
import type { Osm } from '../data/streets-osm.ts';
import { diff, dropSmall, offset, opening, polySet, setArea, tidy, union, type Paths } from '../data/streets-geom.ts';

export function lawns(land: Ground, sv: Survey, osm: Osm, built: BuildingsFile | undefined, log: (s: string) => void): void {
  const works = union(...areas(osm, (t) => /^(retail|commercial|industrial|railway|construction|garages)$/.test(t.landuse ?? '') || t.amenity === 'parking' || t.amenity === 'fuel' || t.leisure === 'pitch').map((a) => a.set));
  const shops: Paths = polySet((built?.buildings ?? []).filter((b) => b.y0 < 2 && (b.use === 3 || !!b.frontage?.length)).map((b) => [b.outer]));
  const green = dropSmall(tidy(opening(diff(land.sidewalk, offset(sv.walk, 0.06), offset(land.road, 0.35), works, offset(shops, 3.6)), 0.55), 0.06), 8, 2);
  land.grass = union(land.grass, green); land.lot = diff(land.lot, green); land.sidewalk = dropSmall(diff(land.sidewalk, green), 0.02); log(`gardens: ${(setArea(green) / 1e6).toFixed(2)} km²`);
}
