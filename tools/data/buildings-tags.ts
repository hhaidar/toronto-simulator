/**
 * OpenStreetMap building outlines as an index: "which mapped building / building part is this massing block?"
 * Outlines are painted into a 1 m grid once, then every block takes a majority vote over the cells it covers.
 */
import { WORLD } from '../../src/shared/geo-ref.ts';
import type { OsmCrop, Tags } from './buildings-osm.ts';
import { fromRings, rasterize, shapeArea, type Grid, type Ring, type Shape } from './buildings-geom.ts';

export interface OsmBuilding { id: string; tags: Tags; shapes: Shape[]; area: number; part: boolean }
/** Does the map say that something begins above the street? */
export const isRaised = (t: Tags): boolean => !!(t['building:min_level'] || t.min_height || Number(t.layer ?? 0) > 0 || /^(roof|bridge)$/.test(t.building ?? ''));

const M = 80;
export const TAG_GRID: Grid = { x0: WORLD.minX - M, z0: WORLD.minZ - M, c: 1, w: WORLD.sizeX + 2 * M, h: WORLD.sizeZ + 2 * M };

export class OsmIndex {
  readonly list: OsmBuilding[] = [];
  private readonly body = new Int32Array(TAG_GRID.w * TAG_GRID.h).fill(-1);
  private readonly part = new Int32Array(TAG_GRID.w * TAG_GRID.h).fill(-1);

  constructor(osm: OsmCrop) {
    const ways = new Map(osm.ways.map((w) => [w.id, w]));
    const add = (id: string, tags: Tags, rings: Ring[]) => {
      if (!rings.length) return;
      const shapes = fromRings(rings), area = shapes.reduce((a, s) => a + shapeArea(s), 0);
      if (area > 2) this.list.push({ id, tags, shapes, area, part: !tags.building });
    };
    for (const w of osm.ways) if (w.closed && ((w.tags.building && w.tags.building !== 'no') || (w.tags['building:part'] && w.tags['building:part'] !== 'no'))) add(`w${w.id}`, w.tags, [w.pts.slice(0, -2)]);
    for (const r of osm.relations) {
      if (!(r.tags.building || r.tags['building:part']) || r.tags.type !== 'multipolygon') continue;
      const lines = r.members.filter((m) => m.type === 'w' && ways.has(m.ref)).map((m) => ways.get(m.ref)!.pts.slice());
      add(`r${r.id}`, r.tags, joinRings(lines));
    }
    // big outlines first so a small building drawn inside a large one wins its own cells
    const order = this.list.map((_, i) => i).sort((a, b) => this.list[b]!.area - this.list[a]!.area || a - b);
    for (const i of order) {
      const q = this.list[i]!, to = q.part ? this.part : this.body;
      if (/^(roof|bridge|column|steps)$/.test(q.tags.building ?? q.tags['building:part'] ?? '') && q.area < 4000) continue;
      const h = q.part ? Number.parseFloat(q.tags.height ?? '') || 4 * (Number(q.tags['building:levels']) || 1) : 0;
      for (const s of q.shapes) rasterize(TAG_GRID, [s.outer, ...s.holes], (c) => {
        if (q.part && to[c]! >= 0) { // stacked parts: the tallest is the one that shows
          const o = this.list[to[c]!]!, oh = Number.parseFloat(o.tags.height ?? '') || 4 * (Number(o.tags['building:levels']) || 1);
          if (oh > h) return;
        }
        to[c] = i;
      });
    }
  }

  /** Building index under a point, or -1. */
  at(x: number, z: number): number {
    const i = Math.floor(x - TAG_GRID.x0), j = Math.floor(z - TAG_GRID.z0);
    return i < 0 || j < 0 || i >= TAG_GRID.w || j >= TAG_GRID.h ? -1 : this.body[j * TAG_GRID.w + i]!;
  }

  /** Share of a shape that has a mapped building under it. */
  cover(s: Shape): number {
    let n = 0, on = 0;
    rasterize(TAG_GRID, [s.outer, ...s.holes], (c) => { n++; if (this.body[c]! >= 0) on++; });
    return n ? on / n : 0;
  }

  /** Best-overlapping building and part for a shape, with the share of the shape they cover. */
  match(s: Shape): { building: OsmBuilding | null; cover: number; part: OsmBuilding | null } {
    const b = new Map<number, number>(), p = new Map<number, number>();
    let n = 0;
    rasterize(TAG_GRID, [s.outer, ...s.holes], (c) => {
      n++;
      const i = this.body[c]!, j = this.part[c]!;
      if (i >= 0) b.set(i, (b.get(i) ?? 0) + 1);
      if (j >= 0) p.set(j, (p.get(j) ?? 0) + 1);
    });
    const top = (m: Map<number, number>) => { let k = -1, v = 0; for (const [i, c] of m) if (c > v || (c === v && i < k)) { v = c; k = i; } return [k, n ? v / n : 0] as const; };
    const [bi, bc] = top(b), [pi, pc] = top(p);
    return { building: bi >= 0 && bc > 0.3 ? this.list[bi]! : null, cover: bc, part: pi >= 0 && pc > 0.4 ? this.list[pi]! : null };
  }
}

/** Stitches open member ways into closed rings. */
export function joinRings(lines: number[][]): Ring[] {
  const out: Ring[] = [], open: number[][] = [];
  const same = (a: number[], ai: number, b: number[], bi: number) => Math.abs(a[ai]! - b[bi]!) < 0.01 && Math.abs(a[ai + 1]! - b[bi + 1]!) < 0.01;
  for (const l of lines) (l.length > 6 && same(l, 0, l, l.length - 2) ? out.push(l.slice(0, -2)) : l.length >= 4 && open.push(l));
  while (open.length) {
    let cur = open.shift()!;
    for (let grown = true; grown && !same(cur, 0, cur, cur.length - 2);) {
      grown = false;
      for (let i = 0; i < open.length; i++) {
        const o = open[i]!;
        const rev = () => { const r: number[] = []; for (let k = o.length - 2; k >= 0; k -= 2) r.push(o[k]!, o[k + 1]!); return r; };
        const next = same(cur, cur.length - 2, o, 0) ? o : same(cur, cur.length - 2, o, o.length - 2) ? rev() : null;
        if (next) { cur = [...cur, ...next.slice(2)]; open.splice(i, 1); grown = true; break; }
      }
    }
    if (cur.length > 6 && same(cur, 0, cur, cur.length - 2)) out.push(cur.slice(0, -2));
  }
  return out;
}
