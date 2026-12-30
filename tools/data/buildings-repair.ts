/**
 * Second opinion on the massing. Four sources disagree now and then; this file settles the cases that would look wrong from
 * the street: guessed ground levels, rows with one height for twenty houses, roofs floating over nothing, streets that run
 * through buildings, and buildings the city model has not caught up with.
 */
import { WORLD } from '../../src/shared/geo-ref.ts';
import { beyond } from '../../src/shared/core.ts';
import type { Block } from './buildings-massing.ts';
import { neat, tidy } from './buildings-massing.ts';
import { asOuter, bounds, centroid, inShape, interiorPoint, intersect, openThin, rasterize, shapeArea, subtract, unionShapes, type Ring, type Shape } from './buildings-geom.ts';
import type { Part25 } from './buildings-source.ts';
import { isRaised, TAG_GRID, type OsmBuilding, type OsmIndex } from './buildings-tags.ts';
import type { OsmCrop, Tags } from './buildings-osm.ts';
import { EXTRAS } from './buildings-known.ts';
import { FacadeStyle } from '../../src/shared/city-types.ts';
import type { Look } from './buildings-style.ts';
import { SKYLINE } from './buildings-skyline.ts';
import type { Skin } from '../../src/shared/skin.ts';
import { downtown } from '../../src/shared/sheets.ts';

const T = TAG_GRID;
type Log = (s: string) => void;
const cells = (s: Shape, cb: (k: number) => void) => rasterize(T, [s.outer, ...s.holes], cb);
const mid = (v: number[]) => { v.sort((a, b) => a - b); return v.length ? v[v.length >> 1]! : 0; };
const levelsOf = (o: OsmBuilding | undefined) => Number.parseFloat(o?.tags['building:levels'] ?? '') || 0;
const metres = (v: string | undefined) => Number.parseFloat(v ?? '') || 0;

/** The 2025 survey as a height map: rough, but every ground level in it was measured. */
export class Survey25 {
  private readonly h = new Float32Array(T.w * T.h);
  constructor(parts: Part25[]) { for (const p of parts) rasterize(T, p.rings, (k) => { if (p.h > this.h[k]!) this.h[k] = p.h; }); }
  at(s: Shape): { cover: number; h: number } {
    let n = 0;
    const v: number[] = [];
    cells(s, (k) => { n++; if (this.h[k]! > 1.5) v.push(this.h[k]!); });
    return { cover: n ? v.length / n : 0, h: mid(v) };
  }
}

/** Solids that came without a ground elevation: believe them only as far as another source agrees. */
export function vetGuessed(all: Block[], idx: OsmIndex, s25: Survey25, log: Log): Block[] {
  let dropped = 0, moved = 0;
  const out = all.filter((b) => {
    if (b.model[0] !== 'X') return true;
    const { cover, h } = s25.at(b.shape);
    if (cover < 0.3 && idx.cover(b.shape) < 0.45) { dropped++; return false; }
    if (cover > 0.6 && b.y0 === 0 && b.y1 < 60 && h < 60 && Math.abs(h - b.y1) > 3) { b.y1 = h; moved++; }
    return true;
  });
  log(`guessed ground: ${dropped} solids dropped, ${moved} heights corrected`);
  return out;
}

/** Single houses that the shadows in satellite pictures of 2026, the survey of 2025 and the mapped storeys all put far below the city model: flats of seven storeys and a low house between McCaul and St. Patrick Street, a one-storey building of the university on Mutual Street. */
const LOWER: Record<string, number> = { w961718906: 21, w225518064: 16, w23447557: 5.5 };
export function lowerKnown(all: Block[], idx: OsmIndex, log: Log): void {
  let n = 0;
  for (const b of all) { const y = b.unit >= 0 ? LOWER[idx.list[b.unit]!.id] : undefined; if (y && b.y0 < y - 2 && b.y1 > y) { b.y1 = y; n++; } }
  log(`known heights: ${n} solids lowered`);
}

/** One surveyed height for a whole row: the survey of 2025 measured every house of it by itself (where a building has a height of its own the two agree, median 1.00), and mapped storeys tell the three-storey shop from the five-storey one where it has nothing. */
export function varyRows(all: Block[], idx: OsmIndex, s25: Survey25, log: Log): void {
  const models = new Map<string, Block[]>();
  for (const b of all) if (!b.detailed && b.y0 === 0 && !b.ridge) { const l = models.get(b.model); if (l) l.push(b); else models.set(b.model, [b]); }
  let n = 0, m = 0;
  for (const l of models.values()) {
    const owners = new Set(l.map((b) => b.prop)).size; if (owners < 2) continue;
    const top = mid(l.map((b) => b.y1)), same = l.filter((b) => Math.abs(b.y1 - top) < 0.4);
    if (same.length < 2 || same.length < l.length * 0.6 || top > 40) continue;
    for (const b of same) {
      const L = b.unit >= 0 ? levelsOf(idx.list[b.unit]) : 0, guess = L * 3.7 + 1.6, { cover, h } = s25.at(b.shape), seen = cover > 0.7 && h >= 3 && h > guess * 0.55;
      if (!seen && (!L || owners < 3 || same.length < 3)) continue;
      const want = Math.min(top, seen ? Math.max(top * 0.3, 3.4, h) : Math.max(top * 0.45, guess));
      if (top - want > 1.5) { for (const k of all) if (k.prop === b.prop && k !== b && Math.abs(k.y0 - b.y1) < 0.05) { k.y1 -= k.y0 - want; k.y0 = want; } b.y1 = want; if (seen) m++; else n++; }
    }
  }
  log(`rows: ${m} buildings lowered to their own height in the survey of 2025, ${n} to their mapped storeys`);
}

/** Structures that really do hang in the air at height: train shed, convention centre over the tracks, stadium. */
const FLOATS = new Set(['w14744491', 'w32023077', 'w7969701', 'w27616814', 'w1134936800']);

/** Buildings on stilts that the city model fills down to the ground: height of the underside. */
const RAISED: Record<string, number> = { w27616814: 26.4 };

/** Parts of a building that the city model leaves open below, although there are walls: a wing in the court of the Jarvis-George co-op, the south wing of a brick office block at Lower Sherbourne Street. */
const WALLED: [number, number][] = downtown([[884, -1039], [1043, -24]]);

/** Roofs with nothing under them: high ones are towers whose lower walls are missing in the model, low ones porches. */
export function groundFloats(all: Block[], idx: OsmIndex, s25: Survey25, log: Log): Block[] {
  let solid = 0, dropped = 0;
  const under: Block[] = [];
  for (const b of all) {
    const floor = b.unit >= 0 ? RAISED[idx.list[b.unit]!.id] : undefined;
    if (floor === undefined || b.y0 > 0 || b.y1 < floor + 4) continue;
    b.y0 = floor; b.hangs = true; b.tier = 1;
    // what the model took away from the neighbours below comes back
    for (const o of all) {
      if (o === b || o.y0 > 0 || o.unit < 0 || o.unit === b.unit || o.y1 > floor) continue;
      const home = idx.list[o.unit]!.shapes, [x0, z0, x1, z1] = bounds(b.shape.outer), [p0, q0, p1, q1] = bounds(o.shape.outer);
      if (p0 > x1 + 1 || p1 < x0 - 1 || q0 > z1 + 1 || q1 < z0 - 1) continue;
      const add = tidy(openThin(intersect([b.shape], home), 0.6), 0.05, 40);
      if (add.length && !under.some((u) => u.unit === o.unit)) for (const shape of add) under.push({ ...o, shape });
    }
  }
  all = [...all, ...under];
  const stand = (b: Block) => { b.y0 = 0; b.hangs = false; b.tier = 0; solid++; };
  const out = all.filter((b) => {
    if (!b.hangs) return true;
    const own = b.unit >= 0 ? idx.list[b.unit]! : undefined, id = own?.id ?? '', a = shapeArea(b.shape), [cx, cz] = centroid(b.shape.outer);
    // a roof that fills its own outline on the map is the whole building, unless the map calls it a bridge
    if ((own && !own.part && !FLOATS.has(id) && !RAISED[id] && !isRaised(own.tags) && a > own.area * 0.5 && a < own.area * 1.5) || WALLED.some((w) => Math.hypot(w[0] - cx, w[1] - cz) < 9)) { stand(b); return true; }
    if (b.y0 > 16 && !FLOATS.has(id)) {
      if (a < 90) { dropped++; return false; }
      const old = s25.at(b.shape);
      if (old.cover > 0.6 && old.h < b.y0 * 0.7) b.y1 = old.h;
      stand(b);
    } else if (b.y0 < 2.9) {
      if (a < 150) { dropped++; return false; }
      stand(b);
    }
    return true;
  });
  log(`floating roofs: ${solid} set on the ground, ${dropped} porches dropped, ${out.filter((b) => b.hangs).length} real bridges and overhangs`);
  return out;
}

/** Streets and streetcar loops (McCaul Street, below Village by the Grange) that pass under a building get a passage: the part above the road starts one tall storey up. */
export function openPassages(all: Block[], osm: OsmCrop, log: Log): Block[] {
  // named streets and lanes only: unnamed ones under buildings are garage ramps
  const clear = 5.4, rails = (t: Tags): boolean => t.railway === 'tram' && t.tunnel !== 'yes', roads = osm.ways.filter((w) => rails(w.tags) || w.tags.name && /^(primary|secondary|tertiary|residential|unclassified|living_street|pedestrian|service)$/.test(w.tags.highway ?? '') && w.tags.tunnel !== 'yes' && !(Number(w.tags.layer ?? 0) < 0) && w.tags.area !== 'yes');
  const out: Block[] = [];
  let n = 0;
  for (const b of all) {
    const [x0, z0, x1, z1] = bounds(b.shape.outer);
    let made = false;
    if (b.y0 === 0 && !b.ridge && b.y1 > clear + 3) for (const w of roads) {
      if (made) break;
      const p = rails(w.tags) ? w.pts.map((v, i) => (i & 1 ? v + 0.88 : v)) : w.pts, /* (the map lies a little north of the survey) */ lane = w.tags.highway === 'service' || w.tags.highway === 'pedestrian', hw = rails(w.tags) ? 2.8 : Math.min(6.5, Math.max(2.6, metres(w.tags.width) / 2 || (lane ? 3 : 6)));
      let len = 0;
      const strip: Ring[] = [];
      for (let i = 0; i + 3 < p.length; i += 2) {
        const ax = p[i]!, az = p[i + 1]!, bx = p[i + 2]!, bz = p[i + 3]!, L = Math.hypot(bx - ax, bz - az);
        if (L < 0.1 || Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(az, bz) < z0 || Math.min(az, bz) > z1) continue;
        const k = Math.max(1, Math.round(L)), ux = (bx - ax) / L, uz = (bz - az) / L, e = 3;
        let inside = 0;
        for (let q = 0; q < k; q++) if (inShape(ax + ((bx - ax) * (q + 0.5)) / k, az + ((bz - az) * (q + 0.5)) / k, b.shape)) inside += L / k;
        if (!inside) continue;
        len += inside;
        const X0 = ax - ux * e, Z0 = az - uz * e, X1 = bx + ux * e, Z1 = bz + uz * e;
        strip.push(asOuter([X0 - uz * hw, Z0 + ux * hw, X1 - uz * hw, Z1 + ux * hw, X1 + uz * hw, Z1 - ux * hw, X0 + uz * hw, Z0 - ux * hw]));
      }
      if (len < (rails(w.tags) ? 2 : 7.5)) continue;
      const way = unionShapes(strip.map((outer) => ({ outer, holes: [] }))), over = tidy(openThin(intersect([b.shape], way), 0.8), 0.05, 20), rest = tidy(openThin(subtract([b.shape], over), 0.8), 0.05, 20);
      if (!over.length || !rest.length || over.length > 2) continue;
      for (const shape of rest) out.push({ ...b, shape });
      for (const shape of over) out.push({ ...b, shape, y0: clear, tier: 1, hangs: true });
      made = true; n++;
      log(`passage: ${w.tags.name ?? w.tags.note ?? w.tags.highway ?? w.tags.railway} runs ${len.toFixed(0)} m under ${b.model} near ${centroid(b.shape.outer).map((v) => v.toFixed(0)).join()}`);
    }
    if (!made) out.push(b);
  }
  log(`passages opened: ${n}`);
  return out;
}

/** Low sheds and garages that only the city model still has, on ground that the map calls a building site: they were pulled down for it, and otherwise the site could not be fenced in (`sites` in streets-ground.ts). */
export function clearSites(all: Block[], osm: OsmCrop, log: Log): Block[] {
  const sites = osm.ways.filter((w) => w.closed && w.tags.landuse === 'construction').map((w): Shape => ({ outer: asOuter(w.pts.slice(0, -2)), holes: [] })), gone: string[] = [];
  const out = all.filter((b) => { if (b.unit >= 0 || b.y0 > 0 || b.y1 > 4 || shapeArea(b.shape) > 120) return true; const [x, z] = interiorPoint(b.shape); if (!sites.some((s) => inShape(x, z, s))) return true; gone.push(`${x.toFixed(0)},${z.toFixed(0)}`); return false; });
  if (gone.length) log(`building sites cleared of ${gone.length} sheds: ${gone.join(' ')}`);
  return out;
}

const SKIP = /^(roof|bridge|construction|shed|garage|garages|carport|hut|kiosk|toilets|service|no|ruins|column|steps)$/;
/** Bridges between buildings that the model lacks, by mapped level, and other hand-checked floors [y0, y1]. The last is the walkway from the arena to Harbour Street: over the traffic, under the expressway, whose deck begins at 7.3 m. */
const FLOORS: Record<string, [number, number]> = { w1134936800: [15, 19], w43812931: [0, 10.5], w945630473: [4.45, 7.05] };

/** Mapped buildings with (almost) nothing standing on them in the city model. */
export function addMissing(all: Block[], idx: OsmIndex, s25: Survey25, log: Log): Block[] {
  const taken = new Uint8Array(T.w * T.h), out = all.slice(), M = 40;
  let prop = all.reduce((a, b) => Math.max(a, b.prop), 0) + 1, n = 0;
  const names: string[] = [];
  for (const b of all) if (b.y1 > 1.5) cells(b.shape, (k) => { taken[k] = 1; });
  const put = (o: OsmBuilding, unit: number, plan: Shape[], y0: number, y1: number, tier: 0 | 1, free: boolean) => {
    const near = free ? out.filter((b) => { if (b.hangs || (y0 > 0 && b.y1 < y0)) return false; const p = bounds(b.shape.outer), q = bounds(plan[0]!.outer); return p[0] < q[2] + 60 && p[2] > q[0] - 60 && p[1] < q[3] + 60 && p[3] > q[1] - 60; }).map((b) => b.shape) : [];
    for (const shape of tidy(openThin(near.length ? subtract(plan, near) : plan, 0.7), 0.06, 30)) { out.push({ shape, y0, y1, tier, ridge: 0, unit, prop, model: `O${o.id}`, detailed: false, hangs: y0 > 0 && tier === 1 && free }); cells(shape, (k) => { taken[k] = 1; }); }
  };
  for (const e of EXTRAS) {
    const unit = idx.list.findIndex((o) => o.id === e.osm), o = idx.list[unit];
    if (!o) { log(`EXTRA ${e.osm} not on the map`); continue; }
    const [x0, z0, x1, z1] = bounds(o.shapes[0]!.outer);
    // whatever the model shows there (a site hut, the old warehouse) makes way
    for (let i = out.length - 1; i >= 0; i--) { const p = interiorPoint(out[i]!.shape); if (o.shapes.some((s) => inShape(p[0], p[1], s))) out.splice(i, 1); }
    for (const b of e.blocks) {
      const box: Shape[] = b.box ? [{ outer: asOuter([x0 + (x1 - x0) * b.box[0], z0 + (z1 - z0) * b.box[1], x0 + (x1 - x0) * b.box[2], z0 + (z1 - z0) * b.box[1], x0 + (x1 - x0) * b.box[2], z0 + (z1 - z0) * b.box[3], x0 + (x1 - x0) * b.box[0], z0 + (z1 - z0) * b.box[3]]), holes: [] }] : neat(o.shapes, 3, 12, 14, 40);
      put(o, unit, box, b.y0, b.y1, b.y0 > 0 ? 1 : 0, false);
    }
    prop++; n++; names.push(e.name);
  }
  idx.list.forEach((o, unit) => {
    if (o.part || o.area < 45) return;
    const t = o.tags, fixed = FLOORS[o.id], min = Number(t['building:min_level'] ?? 0);
    if (!fixed && (SKIP.test(t.building ?? '') && !(min > 0)) || Number(t.layer ?? 0) < 0 || t.location === 'underground' || /concourse/i.test(t.name ?? '')) return;
    const [cx, cz] = centroid(o.shapes[0]!.outer);
    if (beyond(cx, cz) > M) return;
    let c = 0, on = 0;
    for (const s of o.shapes) cells(s, (k) => { c++; if (taken[k]) on++; });
    if (!c || (on / c >= 0.35 && !fixed)) return;
    const h25 = o.shapes.map((s) => s25.at(s)).reduce((a, b) => (b.cover > a.cover ? b : a)), tagged = metres(t.height) || (levelsOf(o) ? levelsOf(o) * 3.5 + 0.8 : 0);
    let y0 = 0, y1 = 0;
    if (fixed) [y0, y1] = fixed;
    else if (min > 0) { y0 = min * 3.6 + 1.2; y1 = Math.max(y0 + 3, levelsOf(o) * 3.6 + 1.2); } else if (h25.cover > 0.6 && h25.h > 2.6) y1 = h25.h;
    else if (tagged > 2.6 && o.area >= 100) y1 = tagged;
    else return;
    put(o, unit, neat(o.shapes, 2, 8, 10, 30), y0, y1, y0 > 0 ? 1 : 0, true);
    prop++; n++;
    if (o.area > 900 || t.name) names.push(`${t.name ?? o.id} (${cx.toFixed(0)}, ${cz.toFixed(0)}) ${y0 ? `${y0.toFixed(0)}–` : ''}${y1.toFixed(0)} m`);
  });
  log(`added ${n} buildings from the map: ${names.join('; ')}`);
  return out;
}

/** White steel and clear glass, one storey: how the SkyWalk is built. `h` = from its underside to its roof. */
const skywalk = (h: number): Partial<Look> => ({ style: FacadeStyle.GlassCurtain, wall: [212, 216, 216], glass: [128, 150, 154], trim: [226, 229, 229], floorH: h, groundH: h, bayW: 2.4, balcony: 0, use: 5 });
export interface Part { /** default: the outline as it is */ ring?: Ring; y0: number; y1: number; look?: Partial<Look>; skin?: Skin; name?: string; /** 2 = nothing stands on its roof */ tier?: 0 | 1 | 2 }
/** `osm` is empty for blocks that the map does not know. */
export interface Fix { osm: string; at: [number, number]; top?: number; parts?: Part[]; hide?: [number, number] }
/**
 * What the City's air photo of 2025 shows differently, block by block, looked at by hand. `at` = a point inside the block that is meant, `top` = its height, where
 * several lie on top of each other. The first part takes its place and keeps its number in buildings.json, the others go to the end of the list.
 * Nothing there in reality: `hide` = the middle of a solid building where a box of three metres is never seen.
 */
export const FIXES: Fix[] = downtown([
  // the SkyWalk's covered bridge over York Street; only its east end stands on the ground
  { osm: 'w231284914', at: [-165, 352], parts: [{ ring: [-145.38, 356.59, -134.89, 356.66, -134.9, 359.31, -141.66, 359.27, -141.67, 360.12, -130.41, 360.17, -130.33, 346.99, -145.33, 347.19], y0: 0, y1: 9.11, look: skywalk(9.11) }, { ring: [-182.52, 349.6, -182.64, 355.2, -145.38, 355.2, -145.38, 349.6], y0: 5.2, y1: 9.1, look: skywalk(3.9) }] },
  // the SkyWalk over the tracks: a closed glass corridor, not only its roof. Trains (4.9 m) run on the deck (5.5 m) below. West of x -445 the hall under the roof belongs to the model of the aquarium
  { osm: 'w366983679', at: [-353, 262], top: 16.2, parts: [{ y0: 11.1, y1: 16.2, look: skywalk(5.1) }] },
  { osm: 'w951773294', at: [-420, 310], parts: [{ ring: [-445.19, 305.6, -445.2, 315.3, -398, 315.48, -396.66, 314.64, -402.33, 305.67], y0: 11.1, y1: 15.02, look: skywalk(3.92) }] },
  { osm: 'w951773294', at: [-437, 270], parts: [{ ring: [-440.75, 248.6, -440.85, 305.7, -433.41, 305.7, -433.7, 248.63], y0: 12, y1: 15.6, look: skywalk(3.6) }] },
  { osm: 'w951773294', at: [-442, 270], hide: [-340, 226] }, // the same bridge once more, 6 m beside the real one
  // Jenoves Place runs through this building: a passage 4.6 m high between the wall in the north and the neighbour in the south
  { osm: 'w59259487', at: [930, 64], parts: [{ y0: 4.6, y1: 14.5 }, { ring: [933.88, 55.14, 931.99, 55.15, 931.99, 55.51, 926.11, 55.61, 926.16, 58.4, 933.92, 58.4], y0: 0, y1: 4.6 }] },
  // the covered bridge from Maple Leaf Square to the arena: the model has its western half as a solid part of the podium, across Bremner Boulevard. As high as the eastern half
  { osm: 'w173480043', at: [-80, 470], top: 10.91, parts: [{ ring: [-71, 448.24, -93.5, 468.31, -93.5, 469.29, -117.26, 469.29, -117.26, 468.31, -120.84, 468.31, -120.84, 491.31, -105.94, 491.31, -92.35, 489.14, -56.7, 477.89, -55.04, 476.4, -59.44, 454.82], y0: 0, y1: 10.91 },
    { ring: [-56.7, 477.89, -55.8, 480.71, -28.9, 472.22, -33.5, 469.6, -55.04, 476.4], y0: 4.21, y1: 8.51, look: { style: FacadeStyle.ModernPodium, wall: [195, 204, 208], glass: [83, 114, 111], trim: [85, 80, 78], floorH: 4.3, groundH: 3, bayW: 2, balcony: 0, use: 5 } }] },
  // the hospital's block on Murray Street stands out 4 m over the roadway from the first floor up; cars stop in front of the entrance below
  { osm: 'w43804629', at: [-400, -1395], top: 61.56, parts: [{ ring: [-390.01, -1447.38, -428.48, -1447.1, -428.45, -1443.59, -432.97, -1443.55, -432.94, -1440.53, -432.46, -1385.23, -432.44, -1382.23, -427.92, -1382.26, -427.89, -1378.73, -366.28, -1379.18, -366.33, -1384.79, -357.33, -1384.86, -355.76, -1393.07, -358.63, -1402.23, -363.48, -1402.2, -363.52, -1407.53, -389.67, -1407.31], y0: 0, y1: 61.56 },
    { ring: [-432.94, -1440.53, -436.87, -1440.51, -436.39, -1385.2, -432.46, -1385.23], y0: 5.6, y1: 61.56 }] },
  // Piper Street runs on under the terrace of Royal Bank Plaza, as a lane for deliveries: a gateway 5.4 m high as deep as the roadway goes
  { osm: 'w27767624', at: [15, 40], top: 8.7, parts: [{ ring: [18.64, 4.83, 9.95, 4.85, 9.78, 65.3, 13.2, 65.3, 13.2, 73.4, 9.75, 73.4, 9.74, 77.71, -0.18, 77.69, -0.33, 101.55, 0.1, 101.73, 27.91, 73.71, 26.48, 68.32, 21.17, 68.33, 21.33, 19.71, 21.99, 19.7, 21.9, 15.12, 18.61, 15.18], y0: 0, y1: 8.7 },
    { ring: [9.78, 65.3, 13.2, 65.3, 13.2, 73.4, 9.75, 73.4], y0: 5.4, y1: 8.7 }] },
  // the yard of the building site at One Yonge and its fence; the first one stood in the middle of Lake Shore Boulevard
  { osm: 'w990612883', at: [378, 445], hide: [414, 530] }, { osm: 'w990612883', at: [399, 441.5], hide: [420, 530] },
  // Its third tower (308 m, podium 37 m) has not been begun: an open yard with a fence, stacks of formwork and parked cars in the air photo of 2025, and in the satellite pictures of 5 August and
  // 24 October 2026 SkyTower and Prestige throw their shadows, but nothing does from here. What the City's model has of it south of the yard is the rim of the two podiums that do stand
  { osm: 'w990612883', at: [425, 455], top: 198.53, parts: [{ ring: [415.6, 472.4, 441.78, 471.89, 438.1, 474.56, 438.22, 477.47, 427.19, 477.99, 416.74, 478.37, 416.66, 476.42, 415.6, 476.28], y0: 0, y1: 26 }, { ring: [407.17, 474.01, 415.6, 473.3, 415.6, 476.28, 407.32, 475.08], y0: 0, y1: 16 }] },
  { osm: 'w990612883', at: [390, 472.5], top: 13.19, parts: [{ ring: [345.01, 479.54, 351.91, 471.08, 369.6, 471.6, 370.6, 473, 371.9, 481.35, 357.52, 479.45], y0: 0, y1: 13.19 }] },
  { osm: 'w990612883', at: [425, 460], top: 307.95, hide: [410, 520] }, { osm: 'w990612883', at: [390, 460], top: 36.8, hide: [416, 520] }, { osm: 'w990612883', at: [445, 462], top: 12.94, hide: [422, 520] },
]);

/** Hand corrections, after everything automatic is done and before anybody looks for doors and shops. */
export function correct(all: Block[], idx: OsmIndex, log: Log): Block[] {
  const out = all.slice(), list = [...FIXES, ...SKYLINE], mine = new Set<Block>(); let n = 0;
  // who is meant is settled before anything changes: a new outline may well cover the place that names the next block
  const found = list.map((f) => { const b = all.find((q) => !mine.has(q) && (q.unit < 0 ? f.osm === '' : idx.list[q.unit]!.id === f.osm) && inShape(f.at[0], f.at[1], q.shape) && (f.top === undefined || Math.abs(q.y1 - f.top) < 0.3)); if (b) mine.add(b); return b; });
  for (const [k, f] of list.entries()) {
    const b = found[k]; if (!b) { log(`!! nothing to correct at ${f.at.join()} (${f.osm})`); continue; }
    const was = { y0: b.y0, y1: b.y1 }, shape = b.shape; n++;
    if (f.hide) { const [x, z] = f.hide; b.shape = { outer: asOuter([x - 1.3, z - 1.3, x + 1.3, z - 1.3, x + 1.3, z + 1.3, x - 1.3, z + 1.3]), holes: [] }; b.y0 = 0; b.y1 = 3; b.tier = 0; b.hangs = false; b.ridge = 0; b.was = was; b.look = { style: FacadeStyle.Blank, use: 5 }; continue; }
    f.parts!.forEach((p, i) => { const q: Block = i ? { ...b, late: true, was: undefined } : b; if (!i) q.was = was; q.shape = p.ring ? { outer: asOuter(p.ring), holes: [] } : shape; q.y0 = p.y0; q.y1 = p.y1; q.ridge = 0; q.hangs = p.y0 > 2.4; q.tier = p.y0 > 0.5 ? 1 : 0; q.look = p.look; q.own = { ...(p.name !== undefined ? { name: p.name } : {}), ...(p.skin ? { skin: p.skin } : {}), ...(p.tier !== undefined ? { tier: p.tier } : {}) }; if (i) out.push(q); });
  }
  log(`corrected by hand: ${n} of ${list.length} blocks`); return out;
}

const segments = (s: Shape) => [s.outer, ...s.holes].flatMap((r) => { const o: [number, number, number, number][] = []; for (let i = 0; i < r.length; i += 2) o.push([r[i]!, r[i + 1]!, r[(i + 2) % r.length]!, r[(i + 3) % r.length]!]); return o; });

/** Square metres of wall that two blocks draw in the same plane, facing the same way: they would flicker. */
export function flicker(a: Block, b: Block): number {
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  if (h < 0.2) return 0;
  const p = bounds(a.shape.outer), q = bounds(b.shape.outer);
  if (p[0] > q[2] + 0.1 || q[0] > p[2] + 0.1 || p[1] > q[3] + 0.1 || q[1] > p[3] + 0.1) return 0;
  let sum = 0;
  const B = segments(b.shape);
  for (const [ax, az, bx, bz] of segments(a.shape)) {
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 0.4) continue;
    const dx = (bx - ax) / L, dz = (bz - az) / L;
    for (const [cx, cz, ex, ez] of B) {
      const M = Math.hypot(ex - cx, ez - cz);
      if (M < 0.4 || (dx * (ex - cx) + dz * (ez - cz)) / M < 0.9995 || Math.abs((cx - ax) * dz - (cz - az) * dx) > 0.07 || Math.abs((ex - ax) * dz - (ez - az) * dx) > 0.12) continue;
      const t = (cx - ax) * dx + (cz - az) * dz, w = Math.min(L, t + M) - Math.max(0, t);
      if (w > 0.3) sum += w * h;
    }
  }
  return sum;
}

/** Last pass: roof boxes buried in a taller part go, slivers go, and any two walls still in one plane are pulled apart. */
/** Metres of party wall between two shapes: walls in one plane that face each other. */
export function contact(a: Shape, b: Shape): number {
  let sum = 0;
  const B = segments(b);
  for (const [ax, az, bx, bz] of segments(a)) {
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 0.5) continue;
    const dx = (bx - ax) / L, dz = (bz - az) / L, off = (x: number, z: number) => Math.abs((x - ax) * dz - (z - az) * dx);
    for (const [cx, cz, ex, ez] of B) {
      const M = Math.hypot(ex - cx, ez - cz);
      if (M < 0.5 || (dx * (ex - cx) + dz * (ez - cz)) / M > -0.995 || off(cx, cz) > 0.5 || off(ex, ez) > 0.5) continue;
      const t = (ex - ax) * dx + (ez - az) * dz;
      sum += Math.max(0, Math.min(L, t + M) - Math.max(0, t));
    }
  }
  return sum;
}

/** A tall slice that landed on the low-rise lot next door goes back to the tower it is part of, or it would be clad differently. */
export function joinTowers(all: Block[], idx: OsmIndex, log: Log): void {
  const levels = (u: number) => Number.parseFloat(idx.list[u]!.tags['building:levels'] ?? '') || 0, out: string[] = [];
  for (const b of all) {
    if (b.y0 > 0.5 || b.unit < 0) continue;
    const L = levels(b.unit), [x0, z0, x1, z1] = bounds(b.shape.outer);
    if (!L || L > 12 || b.y1 < Math.max(45, L * 4.5 + 25)) continue;
    let to = -1, most = 0.35 * Math.min(x1 - x0, z1 - z0) + 5;
    for (const o of all) {
      if (o.y0 > 0.5 || o.unit < 0 || o.unit === b.unit || Math.abs(o.y1 - b.y1) > Math.max(16, b.y1 * 0.15)) continue;
      const l = levels(o.unit);
      if (l && l < o.y1 / 6.5) continue;
      const q = bounds(o.shape.outer);
      if (q[0] > x1 + 1 || q[2] < x0 - 1 || q[1] > z1 + 1 || q[3] < z0 - 1) continue;
      const c = contact(b.shape, o.shape);
      if (c > most) { most = c; to = o.unit; }
    }
    if (to < 0) continue;
    const was = b.unit;
    out.push(`${b.y1.toFixed(0)} m of ${idx.list[was]!.id} to ${idx.list[to]!.tags.name ?? idx.list[to]!.id}`);
    for (const k of all) if (k === b || (k.unit === was && k.prop === b.prop && k.y0 > 0.5 && intersect([k.shape], [b.shape]).reduce((a, s) => a + shapeArea(s), 0) > shapeArea(k.shape) * 0.6)) k.unit = to;
  }
  log(`tower slices returned to their tower: ${out.join('; ') || 'none'}`);
}

export function flush(all: Block[], log: Log): Block[] {
  let l = all.filter((b) => openThin([b.shape], 0.65).length > 0 && b.y1 > b.y0 + 0.6), buried = 0, cut = 0;
  const thin = all.length - l.length, props = new Map<number, Block[]>();
  for (const b of l) { const q = props.get(b.prop); if (q) q.push(b); else props.set(b.prop, [b]); }
  l = l.filter((b) => {
    if (b.y0 === 0 || b.hangs) return true;
    const a = shapeArea(b.shape);
    for (const o of props.get(b.prop)!) {
      if (o === b || o.y0 > b.y0 || o.y1 <= b.y0 + 0.05) continue;
      if (intersect([b.shape], [o.shape]).reduce((q, s) => q + shapeArea(s), 0) < a * 0.85) continue;
      if (o.y1 > b.y1 - 0.7) { buried++; return false; }
      b.y0 = o.y1;
    }
    return true;
  });
  const order = l.map((b, i) => ({ b, i, box: bounds(b.shape.outer) })).sort((p, q) => q.b.y1 - p.b.y1 || p.i - q.i), gone = new Set<Block>(), extra: Block[] = [];
  for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) {
    const a = order[i]!, b = order[j]!;
    if (a.box[0] > b.box[2] || b.box[0] > a.box[2] || a.box[1] > b.box[3] || b.box[1] > a.box[3] || gone.has(a.b) || gone.has(b.b)) continue;
    if (flicker(a.b, b.b) < 0.5) continue;
    // the taller block keeps its walls, the lower one ends where it begins
    const rest = tidy(openThin(subtract([b.b.shape], [a.b.shape]), 0.5), 0.045, 12);
    cut++;
    if (!rest.length) { gone.add(b.b); continue; }
    b.b.shape = rest[0]!;
    b.box = bounds(rest[0]!.outer);
    for (const shape of rest.slice(1)) extra.push({ ...b.b, shape });
  }
  log(`flush: ${thin} slivers, ${buried} buried boxes, ${cut} overlapping pairs separated`);
  return [...l.filter((b) => !gone.has(b)), ...extra].sort((a, b) => a.prop - b.prop || a.y0 - b.y0 || b.y1 - a.y1);
}

/** Keeps the square and a margin of 40 m around it. */
export function crop(all: Block[], margin: number): Block[] {
  return all.filter((b) => { const [x, z] = centroid(b.shape.outer); return beyond(x, z) < margin; });
}
