/** The rest of Toronto beyond the modelled square: real footprints and heights, dressed with the same facade shader. */
import { FacadeStyle as F, type BuildingRec, type FacadeStyleId, type RGB } from '../shared/city-types.ts';

export interface HorizonFile { version: number; attribution: string; blocks: { outer: number[]; y1: number; wall: number[]; /** Its number on the map that it comes from, if that is another one than here: how it looks is drawn by lot from it. */ n?: number; /** What the map of another part of the city knows of it (tools/valley/skyline.ts). */ as?: Pick<BuildingRec, 'y0' | 'style' | 'glass' | 'trim' | 'floorH' | 'bayW' | 'balcony' | 'seed' | 'use'> }[] }

export function horizonBuildings(h: HorizonFile): BuildingRec[] {
  return h.blocks.map((b, i): BuildingRec => {
    if (b.as) return { outer: b.outer, y1: b.y1, wall: b.wall as RGB, groundH: 4.5, roof: 0, tier: 0, frontage: [], ...b.as };
    const seed = (Math.imul((b.n ?? i) + 1, 40503) >>> 3) & 0xffff, r = (seed % 997) / 997, [cr, cg, cb] = b.wall as RGB, blue = cb - cr, warm = cr - cb;
    let style: FacadeStyleId = F.ConcreteSlab, floorH = 2.95, bayW = 3.4, use = 1;
    if (b.y1 > 45 && blue > 4) { if (r < 0.66) { style = F.GlassCondo; bayW = 3.2; } else { style = F.GlassCurtain; floorH = 3.9; bayW = 1.6; use = 0; } }
    else if (warm > 26 && b.y1 < 40) { style = F.BrickWarehouse; floorH = 3.8; bayW = 4.6; use = r < 0.5 ? 0 : 1; }
    else if (r > 0.72) { style = F.StoneGrid; floorH = 3.7; bayW = 2.4; use = 0; }
    const glass: RGB = blue > 4 ? [74, 104, 122] : [70, 84, 92], wall: RGB = [cr, cg, cb];
    return { outer: b.outer, y0: 0, y1: b.y1, style, wall, glass, trim: wall.map((c) => Math.round(c * 0.8)) as RGB, floorH, groundH: 4.5, bayW, balcony: style === F.GlassCondo ? 0.5 : 0, roof: 0, tier: 0, seed, use, frontage: [] };
  });
}
