/** Street frontage: which wall edges face a public street, and how much of a shopping street that is. Who has a shop there: shops-real.ts. */
import Flatbush from 'flatbush';
import type { BuildingRec } from '../../src/shared/city-types.ts';
import type { OsmCrop } from './buildings-osm.ts';
import { unfinished } from './buildings-skyline.ts';
import { segHit } from './buildings-geom.ts';

// ----------------------------------------------------------------------------------------------------------- streets

export interface Street { name: string; cls: string; pts: number[] }
interface Seg { ax: number; az: number; bx: number; bz: number; street: number }

const STREET_CLASS = /^(primary|secondary|tertiary|residential|unclassified|living_street|pedestrian|primary_link|construction)$/;

/** Streets the public walks along: no lanes, driveways, tunnels or expressways. */
export function publicStreets(osm: OsmCrop): Street[] {
  const out: Street[] = [];
  for (const w of osm.ways) {
    const t = w.tags, h = t.highway;
    if (!h || !STREET_CLASS.test(h) || t.tunnel === 'yes' || Number(t.layer ?? 0) < 0 || t.service || t.area === 'yes') continue;
    if (!t.name && h !== 'pedestrian' && h !== 'living_street') continue;
    if (/\b(Lane|Place|Tunnel|Concourse|Atrium|PATH|Entrance|Exit)\b/.test(t.name ?? '') && !/Temperance|Dundas/.test(t.name ?? '') && h !== 'residential' && h !== 'pedestrian') continue;
    if (/Atrium|PATH|Tunnel/.test(t.name ?? '')) continue;
    out.push({ name: t.name ?? '', cls: h, pts: w.pts });
  }
  return out;
}

/** Per building, per edge: the street it faces (index into streets) or -1. */
export interface Frontage { edges: { b: number; e: number; street: number; len: number; dist: number }[] }

/** Farthest a wall may stand from the centreline: Queen, Spadina and Yonge are up to 27 m from kerbside shop to middle. */
const REACH = 27, REACH_SMALL = 18;
const wideStreet = (cls: string) => /^(primary|secondary|tertiary)$/.test(cls);

/** Marks edges of ground-level masses that look onto a street within reach of its centreline, unobstructed. */
export function findFrontage(buildings: BuildingRec[], streets: Street[]): Frontage {
  const segs: Seg[] = [];
  streets.forEach((s, street) => { for (let i = 0; i + 3 < s.pts.length; i += 2) segs.push({ ax: s.pts[i]!, az: s.pts[i + 1]!, bx: s.pts[i + 2]!, bz: s.pts[i + 3]!, street }); });
  const st = new Flatbush(segs.length);
  for (const s of segs) st.add(Math.min(s.ax, s.bx), Math.min(s.az, s.bz), Math.max(s.ax, s.bx), Math.max(s.az, s.bz));
  st.finish();
  const walls: { ax: number; az: number; bx: number; bz: number; b: number }[] = [];
  buildings.forEach((r, b) => {
    if (r.y0 > 2.5) return;
    const o = r.outer, n = o.length;
    for (let i = 0; i < n; i += 2) walls.push({ ax: o[i]!, az: o[i + 1]!, bx: o[(i + 2) % n]!, bz: o[(i + 3) % n]!, b });
  });
  const wt = new Flatbush(walls.length);
  for (const s of walls) wt.add(Math.min(s.ax, s.bx), Math.min(s.az, s.bz), Math.max(s.ax, s.bx), Math.max(s.az, s.bz));
  wt.finish();
  const cast = (px: number, pz: number, qx: number, qz: number, list: { ax: number; az: number; bx: number; bz: number }[], tree: Flatbush): [number, number] => {
    let best = 2, id = -1;
    for (const k of tree.search(Math.min(px, qx), Math.min(pz, qz), Math.max(px, qx), Math.max(pz, qz))) {
      const s = list[k]!, t = segHit(px, pz, qx, qz, s.ax, s.az, s.bx, s.bz);
      if (t >= 0 && t < best) { best = t; id = k; }
    }
    return [best, id];
  };
  const edges: Frontage['edges'] = [];
  buildings.forEach((r, b) => {
    r.frontage = [];
    if (r.y0 > 0.5 || unfinished(r)) return;
    const o = r.outer, n = o.length;
    for (let i = 0; i < n; i += 2) {
      const ax = o[i]!, az = o[i + 1]!, bx = o[(i + 2) % n]!, bz = o[(i + 3) % n]!, L = Math.hypot(bx - ax, bz - az);
      if (L < 0.9) continue;
      const nx = -(bz - az) / L, nz = (bx - ax) / L, k = Math.min(9, Math.max(3, Math.round(L / 6)));
      let hits = 0, dist = 0;
      const vote = new Map<number, number>();
      for (let q = 0; q < k; q++) {
        const t = (q + 0.5) / k, px = ax + (bx - ax) * t + nx * 0.25, pz = az + (bz - az) * t + nz * 0.25;
        const qx = px + nx * REACH, qz = pz + nz * REACH;
        const [ts, sid] = cast(px, pz, qx, qz, segs, st);
        if (sid < 0) continue;
        const [tw] = cast(px, pz, qx, qz, walls, wt);
        if (tw < ts || (ts * REACH > REACH_SMALL && !wideStreet(streets[segs[sid]!.street]!.cls))) continue;
        hits++; dist += ts * REACH;
        const s = segs[sid]!.street;
        vote.set(s, (vote.get(s) ?? 0) + 1);
      }
      if (hits / k < 0.5) continue;
      const street = [...vote].sort((p, q) => q[1] - p[1] || p[0] - q[0])[0]![0];
      r.frontage.push(i / 2);
      edges.push({ b, e: i / 2, street, len: L, dist: dist / hits });
    }
  });
  return { edges };
}

// --------------------------------------------------------------------------------------------------- shopping streets

const PRIME: [RegExp, number][] = [
  [/^Yonge Street/, 1], [/^Queen Street West/, 1], [/^Spadina Avenue/, 0.95], [/^Dundas Street West/, 0.9], [/^King Street West/, 0.85], [/^Queen Street East/, 0.8], [/^King Street East/, 0.8], [/^Church Street/, 0.8], [/^Front Street/, 0.75], [/^Parliament Street/, 0.8],
  [/^Dundas Street East/, 0.65], [/^John Street/, 0.7], [/^Wellington Street/, 0.55], [/^Adelaide Street/, 0.55], [/^Richmond Street/, 0.55], [/^The Esplanade/, 0.7], [/^(Kensington|Augusta) Avenue/, 1], [/^Baldwin Street/, 0.8], [/^St\. Andrew Street/, 0.8],
  [/^Market Street/, 0.9], [/^Jarvis Street/, 0.45], [/^Elm Street/, 0.6], [/^Gerrard Street/, 0.55], [/^Bay Street/, 0.45], [/^Dundas Square/, 1], [/^Edward Street/, 0.4], [/^Peter Street/, 0.55], [/^Blue Jays Way/, 0.6], [/^Mercer Street/, 0.4], [/^Colborne Street/, 0.5],
  [/^Queens Quay/, 0.6], [/^Bremner/, 0.45], [/^Fort York/, 0.45], [/^York Street/, 0.4], [/^Simcoe Street/, 0.25], [/^Victoria Street/, 0.35], [/^McCaul Street/, 0.4], [/^Sherbourne Street/, 0.35], [/^Shuter Street/, 0.3], [/^Bathurst/, 0.6], [/^Huron Street/, 0.15], [/^Duncan Street/, 0.35], [/^Temperance Street/, 0.5], [/^Portland/, 0.6],
];
/** How much of a shopping street this is, 0..1. */
export const retail = (street: string) => { for (const [re, v] of PRIME) if (re.test(street)) return v; return 0; };

/** What a house was before the table of towers spoke. Its ground floor is let by that and keeps its height, so better clothes never move a shop. */
export const LET = new WeakMap<BuildingRec, { use: number; style: number }>();
