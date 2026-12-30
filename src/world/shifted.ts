/**
 * What the worker of one part of the map has built (workers/site.ts), moved out of the metres of that part into those of the whole map, just before it goes to the page: every place, and nothing else.
 * The part itself is built as if there were no other, so all that is written down in its metres stays right. What stays in them here as well is what the ground of each part is drawn with, which has maps
 * of its own (shared/halves.ts): the outlines for the distances to kerbs (`edges`), and the middle lines of the roads (`segs`).
 */
import type { BuildingRec } from '../shared/city-types.ts';
import { WORDS } from './grime-marks.ts';
import { EACH } from './grime-rail.ts';
import type { LaidGround, PackedLandmark, PackedRays, PackedSite, PackedTop } from '../workers/site.ts';
import { type CityMesh, WALL_WORDS } from './city.ts';
import type { Tile } from './ground-mesh.ts';
import { panelId, type ScreenPanel } from './screens.ts';

type Shift = readonly [dx: number, dz: number];
type FromSite = { rings: number[][] } | { site: PackedSite } | { top: PackedTop } | { rays: PackedRays } | { share: { marks: [number, PackedLandmark][] } } | { laid: LaidGround } | { chunks: CityMesh[] };

/** Outlines are copies: the lists of the landmarks are asked for again, and one of them often stands in two places. */
const ring = (r: readonly number[], [dx, dz]: Shift, size = 2): number[] => r.map((v, i) => (i % size === 0 ? v + dx : i % size === size - 1 ? v + dz : v));
const spot = <T extends { x: number; z: number }>(q: T, [dx, dz]: Shift): T => ({ ...q, x: q.x + dx, z: q.z + dz });
/** Numbers that a chip will read: `size` of them to a record, x at `xi` and z at `zi`. */
function run(f: Float32Array, size: number, zi: number, [dx, dz]: Shift, xi = 0): void { for (let i = 0; i < f.length; i += size) { f[i + xi] = f[i + xi]! + dx; f[i + zi] = f[i + zi]! + dz; } }
const boxes = <T extends Pick<Tile, 'min' | 'max'>>(l: readonly T[], [dx, dz]: Shift): T[] => l.map((t) => ({ ...t, min: [t.min[0] + dx, t.min[1], t.min[2] + dz], max: [t.max[0] + dx, t.max[1], t.max[2] + dz] }));

const house = (b: BuildingRec, by: Shift): BuildingRec => ({ ...b, outer: ring(b.outer, by), ...(b.holes ? { holes: b.holes.map((h) => ring(h, by)) } : {}), ...(b.crest ? { crest: ring(b.crest, by, 3) } : {}) });
function landmark(m: PackedLandmark, by: Shift): PackedLandmark {
  const [dx, dz] = by, { buildings, loose, wires, shut, pits } = m;
  return {
    ...m, solid: m.solid.map((r) => ring(r, by)), seen: { ...m.seen, rings: m.seen.rings.map((r) => ring(r, by)) }, ...(buildings ? { buildings: buildings.map((b) => house(b, by)) } : {}), ...(loose ? { loose: loose.map(([x, z, r]) => [x + dx, z + dz, r] as const) } : {}),
    ...(wires ? { wires: wires.map(([id, h, a, b]) => [id, h, [a[0] + dx, a[1], a[2] + dz], [b[0] + dx, b[1], b[2] + dz]] as const) } : {}), ...(shut ? { shut: shut.map((s) => s.map((v, i) => (i < 4 ? v + (i & 1 ? dz : dx) : v))) } : {}), ...(pits ? { pits: pits.map((r) => ring(r, by)) } : {}),
  };
}
/** The programme of a board follows from where it hangs, if nobody has chosen it: it keeps the one that rays have been told already. */
const board = (p: ScreenPanel, by: Shift): ScreenPanel => ({ ...spot(p, by), list: p.list ?? (panelId({ ...p, print: false }) & 63) });

function site(s: PackedSite, by: Shift): PackedSite {
  const [dx, dz] = by, { ground: g, city: c } = s; run(g.vertices, 6, 2, by); run(new Float32Array(g.marks), 12, 1, by); run(new Float32Array(c.walls), WALL_WORDS, 1, by); for (const k of c.chunks) run(k.positions, 4, 2, by);
  return {
    ...s, plans: s.plans.map((p) => spot(p, by)), screens: s.screens.map((p) => board(p, by)), marks: s.marks.map((m) => landmark(m, by)), tops: s.tops.map((t) => ({ ...spot(t, by), solid: t.solid.map((r) => ring(r, by)) })),
    ground: { ...g, tiles: boxes(g.tiles, by), vents: g.vents.map(([x, y, z]) => [x + dx, y, z + dz]), solids: g.solids.map((r) => ring(r, by)) }, city: { ...c, chunks: boxes(c.chunks, by) },
    express: { parts: s.express.parts.map((p) => spot(p, by)), columns: s.express.columns.map(([x, z, ...o]) => [x + dx, z + dz, ...o] as typeof s.express.columns[number]), lamps: s.express.lamps.map(([x, y, z, yaw]) => [x + dx, y, z + dz, yaw]) },
    tiles: s.tiles.map((p) => spot(p, by)), panels: s.panels.map((p) => board(p, by)), leds: s.leds.map((p) => spot(p, by)), names: s.names.map((p) => spot(p, by)),
  };
}

function top(t: PackedTop, by: Shift): PackedTop {
  const [dx, dz] = by; for (const k of [t.trim.boxes, t.trim.balconies]) { run(new Float32Array(k.data), 12, 1, by); k.chunks = k.chunks.map((c) => spot(c, by)); }
  if (t.paint) { run(t.paint.sheets, EACH, 4, by, 2); run(t.paint.marks, WORDS, 2, by); }
  return { ...t, roof: { items: t.roof.items.map((q) => spot(q, by)), vents: t.roof.vents.map(([x, y, z]) => [x + dx, y, z + dz]), trees: t.roof.trees.map(([x, y, z, h, crown, kind]) => [x + dx, y, z + dz, h, crown, kind]) }, track: t.track.map((q) => spot(q, by)) };
}

/** One of the messages of that worker. Large arrays are changed as they are: they leave the worker with it. */
export function shifted<M extends FromSite>(m: M, dx: number, dz: number): M {
  const by: Shift = [dx, dz];
  if ('rings' in m) return { ...m, rings: m.rings.map((r) => ring(r, by)) };
  if ('site' in m) return { ...m, site: site(m.site, by) };
  if ('top' in m) return { ...m, top: top(m.top, by) };
  if ('chunks' in m) { for (const k of m.chunks) run(k.positions, 4, 2, by); return { ...m, chunks: boxes(m.chunks, by) }; }
  if ('rays' in m) { run(m.rays.prims, 12, 2, by); return m; }
  if ('laid' in m) { run(m.laid.vertices, 6, 2, by); run(new Float32Array(m.laid.marks), 12, 1, by); return { ...m, laid: { ...m.laid, tiles: boxes(m.laid.tiles, by) } }; }
  return { ...m, share: { ...m.share, marks: m.share.marks.map(([i, k]) => [i, landmark(k, by)] as [number, PackedLandmark]) } };
}
