/**
 * The city as src/app/world.ts puts it together, without a graphics card: every standing model with its place, walls, decks, signs, trees.
 * For checks that have to know what is really in the way. Vehicles and people are not in it.
 */
import { layLand } from '../../lib/land.ts';
import '../../lib/flat-canvas.ts';
import type { Geo } from '../../../src/core/geo.ts';
import { LANDMARKS } from '../../../src/models/landmarks/index.ts';
import { EXTRA_SPECS } from '../../../src/models/props/extras.ts';
import { buildProp } from '../../../src/models/props/index.ts';
import { toModel } from '../../../src/models/props/kit.ts';
import { chooseTree } from '../../../src/models/trees/choose.ts';
import { buildTrees } from '../../../src/models/trees/index.ts';
import { PrimList } from '../../../src/render/bvh.ts';
import type { BuildingsFile, StreetsFile } from '../../../src/shared/city-types.ts';
import { CURB_H, WORLD } from '../../../src/shared/geo-ref.ts';
import type { PropId } from '../../../src/shared/prop-ids.ts';
import { buildCity, HF_H, HF_TEXEL, HF_W } from '../../../src/world/city.ts';
import { cycleTrack, trackModels } from '../../../src/world/cycletrack.ts';
import { buildExpressway } from '../../../src/world/expressway.ts';
import type { ExtrasFile } from '../../../src/world/extras-types.ts';
import { buildGround, K } from '../../../src/world/ground.ts';
import { quayLamps } from '../../../src/world/quay.ts';
import { moreTrees } from '../../../src/world/lawntrees.ts';
import { insideAny } from '../../../src/world/rings.ts';
import { belowDecks } from '../../../src/world/overhead.ts';
import { roofItems } from '../../../src/world/rooftops.ts';
import { buildScreens } from '../../../src/world/screens.ts';
import { addRoadSigns } from '../../../src/world/roadsigns.ts';
import type { RoadSignsFile } from '../../../src/world/roadsigns-types.ts';
import { buildSignTiles, type SignsFile, type SignTile } from '../../../src/world/signs.ts';
import { buildSupports } from '../../../src/world/supports.ts';
import { buildTrim } from '../../../src/world/trim.ts';
import { buildWires, type Strands } from '../../../src/world/wires.ts';
import { Underpasses } from '../../../src/world/underpass.ts';
import { landAt } from '../../../src/shared/land.ts';
import { baked } from '../../lib/where.ts';
import { DOWNTOWN } from '../../../src/shared/sheets.ts';

/** Corners [x, y, z, …] and triangles. `stride` = numbers per corner. */
export interface Mesh { pos: ArrayLike<number>; idx: ArrayLike<number>; stride: number; min: number[]; max: number[]; /** What each corner is made of, where the model says so. */ mat?: ArrayLike<number> }
/** One thing that stands or hangs somewhere. `what` names the kind, `of` tells whose it is: file and list. */
export interface Thing { what: string; of: string; mesh: Mesh; x: number; y: number; z: number; yaw: number; pitch: number; sx: number; sy: number }
export interface Scene {
  things: Thing[]; strands: Strands; /** From tie to tie, as in extras.json. */ wires: number[][]; heightAt(x: number, z: number): number;
  /** What a piece of furniture or a signal, and what a tree would look like somewhere: for trying out places. */
  furnished(id: string, of: string, x: number, z: number, yaw: number): Thing[]; planted(tree: StreetsFile['trees'][number], of: string): Thing[];
}
/** Model of a signal by its last number in streets.json. */
export const ARMS = ['signal_pole', 'signal_short', 'signal_mast'] as const;

const read = async <T>(name: string): Promise<T> => (await Bun.file(baked(name)).json()) as T;

function mesh(pos: ArrayLike<number>, idx: ArrayLike<number>, stride = 3): Mesh {
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i += stride) for (let k = 0; k < 3; k++) { const v = pos[i + k]!; if (v < min[k]!) min[k] = v; if (v > max[k]!) max[k] = v; }
  return { pos, idx, stride, min, max };
}
const meshOf = (g: Geo): Mesh => ({ ...mesh(g.pos, g.idx), mat: g.mat });

/** What is there of extras.json before its first run on a new sheet of the map: nothing. */
const NONE: ExtrasFile = { version: 1, lamps: '', wires: [], wooden: [], poles: [], lines: [], drops: [], things: {}, winter: {}, walls: [], coats: [], prints: [], papers: [], vents: [], litTrees: [], flakes: [], festoons: [], spruce: null, people: { rink: [], benches: [], buskers: [] } };
/** `streets`: another map than the published one. */
export async function loadScene(streets?: StreetsFile): Promise<Scene> {
  await layLand();
  const [buildings, signs, extras] = await Promise.all([read<BuildingsFile>('buildings.json'), (await Bun.file(baked('signs.json')).exists()) ? read<SignsFile>('signs.json') : { pages: [], pageSize: 1, signs: [] }, (await Bun.file(baked('extras.json')).exists()) ? read<ExtrasFile>('extras.json') : NONE]); streets = streets ? structuredClone(streets) : await read<StreetsFile>('streets.json'); const surveyed = streets.trees.length; moreTrees(streets, buildings);
  let things: Thing[] = []; const add = (what: string, of: string, m: Mesh, x = 0, y = 0, z = 0, yaw = 0, sx = 1, sy = sx, pitch = 0): void => { if (m.idx.length) things.push({ what, of, mesh: m, x, y, z, yaw, pitch, sx, sy }); };

  const marks = LANDMARKS.map((d) => ({ d, b: d.build() })), taken = marks.flatMap((m) => m.d.clear), prims = new PrimList(), height = new Float32Array(HF_W * HF_H), cleared = (b: { outer: number[] }) => insideAny(taken, b.outer);
  for (const { d, b } of marks) add(`landmark ${d.id}`, `src/models/landmarks (${d.id})`, meshOf(b.geo), d.x, 0, d.z, d.yaw);
  const ground = buildGround(streets, prims, height); add('ground, decks and ramps', 'streets.json, src/world/ground.ts', mesh(ground.vertices, ground.indices, 6));
  const city = buildCity(buildings, prims, { height, skip: cleared, extra: marks.flatMap((m) => m.b.buildings ?? []) }), heightAt = (x: number, z: number): number => { const i = Math.floor((x - WORLD.minX) / HF_TEXEL), j = Math.floor((z - WORLD.minZ) / HF_TEXEL); return i < 0 || j < 0 || i >= HF_W || j >= HF_H ? 0 : height[j * HF_W + i]!; };
  for (const c of city.chunks) add('building', 'buildings.json', mesh(c.positions, c.indices, 4));
  for (const t of new Underpasses(streets).tiles) add('column, arch or lamp below the railway', 'src/world/underpass.ts', meshOf(t.lods[0]!), t.x, 0, t.z);
  const express = buildExpressway(streets); for (const q of express.parts) add('expressway column or beam', 'src/world/expressway.ts', meshOf(q.geo), q.x, 0, q.z); for (const t of buildSupports(streets)) add('column or rod under an overhang', 'streets.json pillars, rods', meshOf(t.lods[0]!), t.x, 0, t.z);

  // relief on the walls: a box each
  const trim = buildTrim(city.buildings, heightAt, () => true), CORNERS = [0, 1, 2, 3, 4, 5, 6, 7], FACES = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
  for (const [set, what] of [[trim.boxes, 'cornice or pier'], [trim.balconies, 'balcony']] as const) {
    const f = new Float32Array(set.data);
    for (const c of set.chunks) { const pos: number[] = [], idx: number[] = []; for (let i = c.first; i < c.first + c.count; i++) { const [x, z, dx, dz, len, y, h, depth, off] = f.subarray(i * 12, i * 12 + 9) as unknown as [number, number, number, number, number, number, number, number, number], o = pos.length / 3, top = what === 'balcony' ? h + 1.07 : h; for (const k of CORNERS) { const a = k & 1 ? len : 0, b = (k & 2 ? depth : 0) + off; pos.push(x + dx * a - dz * b, y + (k & 4 ? top : 0), z + dz * a + dx * b); } for (const q of FACES) idx.push(o + q); } add(what, 'buildings.json, src/world/trim.ts', mesh(pos, idx)); }
  }

  const hung = { skip: cleared }; for (const t of buildSignTiles(buildings, signs, hung)) add('shop sign or awning', 'signs.json', meshOf(t.lods[0]), t.x, 0, t.z);
  const road = Bun.file(baked('roadsigns.json')); if (await road.exists()) { const own: SignTile[] = []; addRoadSigns(own, (await road.json()) as RoadSignsFile, signs); for (const t of own) add('sign of a street', 'roadsigns.json', meshOf(t.lods[0]), t.x, 0, t.z); } add('screen', 'src/world/screens.ts', meshOf(buildScreens(buildings, hung)));

  // furniture, as World.build places it
  const feet = (x: number, z: number): number => (ground.kindAt(x, z) === K.Road ? 0 : CURB_H + landAt(x, z)), models = new Map<string, Mesh | null>(), prop = (id: string): Mesh | null => { let m = models.get(id); if (m === undefined) { try { m = meshOf(buildProp(id as PropId).lods[0]!); } catch { m = null; } models.set(id, m); } return m; };
  const put = (id: string, of: string, x: number, y: number, z: number, yaw: number, s = 1): void => { const m = prop(id); if (m) add(id, of, m, x, y, z, yaw, s); }, wooden = new Set(extras.wooden.map((w) => w[0]));
  streets.lamps.forEach(([x, z, yaw, kind], i) => { if (!wooden.has(i)) put(kind === 1 ? 'lamp_globe' : 'lamp_cobra', `streets.json lamps[${i}]`, x, feet(x, z), z, yaw); });
  for (const [x, y, z, yaw] of express.lamps) put('lamp_cobra', 'src/world/expressway.ts', x, y, z, yaw); for (const [x, z, yaw] of quayLamps(streets, ground.kindAt)) put('park_lamp', 'src/world/quay.ts', x, CURB_H, z, yaw);
  streets.signals.forEach(([x, z, yaw, , , arm = 2], i) => put(ARMS[arm]!, `streets.json signals[${i}]`, x, feet(x, z), z, yaw));
  streets.furniture.forEach(([id, x, z, yaw], i) => { if (id !== 'manhole') put(id, `streets.json furniture[${i}]`, x, feet(x, z), z, yaw); });
  const above = belowDecks(streets); for (const q of roofItems(city.buildings, (x, z) => (above(x, z, 1.5) ? 1e3 : heightAt(x, z))).items) put(q.id, 'src/world/rooftops.ts', q.x, q.y, q.z, q.yaw, q.s);
  const track = trackModels(), rows = { kerb: meshOf(track.kerb.lods[0]!), post: meshOf(track.post.lods[0]!) }; for (const q of cycleTrack(streets)) add(`cycle track ${q.kind}`, 'src/world/cycletrack.ts', rows[q.kind], q.x, 0, q.z, q.yaw, 1, 1, q.pitch);

  // trees: the same choice of model and stretch as in World.build
  const kinds = new Map<number, { wood: Mesh; leaf: Mesh; h: number }[]>();
  for (const t of buildTrees()) { const e = { wood: meshOf(t.wood[0]!), leaf: meshOf(t.leaves[0]!), h: t.height }, l = kinds.get(t.species); if (l) l.push(e); else kinds.set(t.species, [e]); }
  const plant = ([x, z, h, crown, sp]: StreetsFile['trees'][number], of: string): void => {
    const { best, sx, sy, yaw } = chooseTree(kinds.get(sp) ?? kinds.values().next().value!, x, z, h, crown), y = feet(x, z) - 0.02; add('tree, wood', of, best.wood, x, y, z, yaw, sx, sy); add('tree, leaves', of, best.leaf, x, y, z, yaw, sx, sy);
  };
  streets.trees.forEach((t, i) => plant(t, i < surveyed ? `streets.json trees[${i}]` : 'src/world/lawntrees.ts'));

  // my own things: wires, wooden poles, bins, banners …
  const own = new Map<string, Mesh | null>(), extra = (id: string): Mesh | null => { let m = own.get(id); if (m === undefined) own.set(id, (m = EXTRA_SPECS[id] ? meshOf(toModel(id, EXTRA_SPECS[id]!).lods[0]!) : null)); return m; };
  const lay = (id: string, of: string, x: number, y: number, z: number, yaw: number, s = 1, pitch = 0): void => { const m = extra(id); if (m) add(id, of, m, x, y, z, yaw, s, s, pitch); };
  extras.wooden.forEach(([i, v]) => { const l = streets.lamps[i]!; lay(`wooden_${v}`, `streets.json lamps[${i}]`, l[0]!, feet(l[0]!, l[1]!), l[1]!, l[2]!); }); extras.poles.forEach(([x, z, yaw, v], i) => lay(`wooden_${v}`, `extras.json poles[${i}]`, x, CURB_H, z, yaw));
  for (const set of ['things', 'winter'] as const) for (const id in extras[set]) extras[set][id]!.forEach(([x, y, z, yaw, s], i) => lay(id, `extras.json ${set}.${id}[${i}]`, x!, y!, z!, yaw!, s ?? 1));
  const { holds, strands } = buildWires(extras, streets.lamps); for (const [id, x, y, z, yaw, pitch, s] of holds) lay(id, 'extras.json wires', x, y, z, yaw, s, pitch);
  const all = things, tried = (f: () => void): Thing[] => { things = []; f(); return things; };
  return { things: all, strands, wires: extras.wires, heightAt, furnished: (id, of, x, z, yaw) => tried(() => put(id, of, x, feet(x, z), z, yaw)), planted: (t, of) => tried(() => plant(t, of)) };
}

/** Corner of a thing in the world. */
export function place(t: Thing, i: number, out: number[]): number[] {
  const p = t.mesh.pos, o = i * t.mesh.stride, x = p[o]! * t.sx, v = p[o + 1]! * t.sy, w = p[o + 2]! * t.sx, cp = Math.cos(t.pitch), sp = Math.sin(t.pitch), y = cp * v - sp * w, z = sp * v + cp * w, c = Math.cos(t.yaw), s = Math.sin(t.yaw);
  out[0] = t.x + c * x + s * z; out[1] = t.y + y; out[2] = t.z - s * x + c * z; return out;
}
