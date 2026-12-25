/** Records for the city's facade shader, used where a landmark has hundreds of plain windows. */
import { FacadeStyle, RoofKind, type BuildingRec, type FacadeStyleId, type RGB } from '../../shared/city-types.ts';
import type { Skin } from '../../shared/skin.ts';
import { ccw } from './kit.ts';

export { FacadeStyle, type BuildingRec };
/** Curtain walls of landmarks are described here, not drawn by lot from their seed as those of the city: no fins, no odd bands. */
const PLAIN: Skin = { mull: 'thin', gloss: 3, spandrel: 0.35 };
/** Panes that stand behind the openings of a modelled wall: glass from sill to head. */
export const PANES: Skin = { mull: 'thin', gloss: 3, spandrel: 0 };
export const rec = (outer: number[], y0: number, y1: number, style: FacadeStyleId, o: Partial<BuildingRec> = {}): BuildingRec => ({
  outer: ccw(outer), y0, y1, style, wall: [200, 194, 180] as RGB, glass: [70, 84, 92] as RGB, trim: [150, 146, 138] as RGB, floorH: 3.2, groundH: 5, bayW: 3.6, balcony: 0, roof: RoofKind.Flat, tier: y0 > 1 ? 1 : 0, seed: 7, use: 0, frontage: [], ...(style === FacadeStyle.GlassCurtain && { skin: PLAIN }), ...o,
});
