/** Everything that is in the way of the visitor, put together as src/app/world.ts does it but without a page: for tests that walk with the real Player. Vehicles, people and what is only there at times (works, stands) are not in it. */
import { layLand } from '../lib/land.ts';
import { basename, join } from 'node:path';
import { spanned, VALLEY } from '../../src/shared/valley.ts';
import { baked, BAKED } from '../lib/where.ts';
import '../lib/flat-canvas.ts';
import { Collider } from '../../src/app/collide.ts';
import { Metro } from '../../src/app/metro.ts';
import { buildTowerTops } from '../../src/models/landmarks/tower-tops.ts';
import { LANDMARKS } from '../../src/models/landmarks/index.ts';
import { EXTRA_SPECS } from '../../src/models/props/extras.ts';
import { buildProp } from '../../src/models/props/index.ts';
import { toModel } from '../../src/models/props/kit.ts';
import { PATIO_PROPS } from '../../src/models/props/patio.ts';
import { PrimList } from '../../src/render/bvh.ts';
import { BIN_LOOKS, BIN_SPAN, isBin } from '../../src/shared/bin-looks.ts';
import type { BuildingsFile, StreetsFile } from '../../src/shared/city-types.ts';
import { CURB_H, WORLD } from '../../src/shared/geo-ref.ts';
import { pageIs } from '../../src/shared/at.ts';
import { landAt } from '../../src/shared/land.ts';
import type { MetroFile } from '../../src/shared/metro.ts';
import type { PropId } from '../../src/shared/prop-ids.ts';
import { buildCity, HF_H, HF_TEXEL, HF_W } from '../../src/world/city.ts';
import { buildExpressway } from '../../src/world/expressway.ts';
import { Fences } from '../../src/world/fences.ts';
import { Footholds, seen } from '../../src/world/footholds.ts';
import { buildGround, K } from '../../src/world/ground.ts';
import { homeSolids } from '../../src/world/homes.ts';
import { packGeo } from '../../src/world/pack.ts';
import { Elevated } from '../../src/world/ramps.ts';
import { climbable, reliefOf, type Relief } from '../../src/world/relief.ts';
import { insideAny } from '../../src/world/rings.ts';
import { Underpasses } from '../../src/world/underpass.ts';

/** What a place in the collider belongs to, for whoever wants to say what is in the way. */
export interface Named { what: string; x: number; z: number; /** reach on the ground */ r: number }
export interface Street { col: Collider; metro: Metro; file: MetroFile; streets: StreetsFile; things: Named[]; /** As fetched by World.openStairs, some time after the city has opened. */ holds: Footholds; feet(x: number, z: number): number; ground: ReturnType<typeof buildGround>; heightAt(x: number, z: number): number; /** Outlines that people keep out of. */ solid: number[][]; buildings: BuildingsFile }

const json = async <T>(name: string): Promise<T | null> => { const f = Bun.file(baked(name)); return (await f.exists()) ? ((await f.json()) as T) : null; };
export async function street(): Promise<Street> {
  await layLand();
  // the classes of the page fetch their files themselves
  pageIs('http://localhost/');
  const real = globalThis.fetch; globalThis.fetch = ((u: string, o?: RequestInit) => { const m = /\/data\/(.+)$/.exec(String(u)); return m ? Promise.resolve(new Response(Bun.file(join(BAKED, basename(m[1]!))))) : real(u, o); }) as typeof fetch;
  const streets = (await json<StreetsFile>('streets.json'))!, buildings = (await json<BuildingsFile>('buildings.json'))!, file = (await json<MetroFile>('metro.json'))!, metro = new Metro(file, 1834), marks = LANDMARKS.map((d) => ({ d, b: d.build() })), taken = marks.flatMap((m) => m.d.clear), prims = new PrimList(), height = new Float32Array(HF_W * HF_H), things: Named[] = [];
  const heightAt = (x: number, z: number): number => { const i = Math.floor((x - WORLD.minX) / HF_TEXEL), j = Math.floor((z - WORLD.minZ) / HF_TEXEL); return i < 0 || j < 0 || i >= HF_W || j >= HF_H ? 0 : height[j * HF_W + i]!; };
  const ground = buildGround(streets, prims, height, [...marks.flatMap((m) => m.b.pits ?? []), ...metro.pits]), city = buildCity(buildings, prims, { height, skip: (b) => insideAny(taken, b.outer), extra: marks.flatMap((m) => m.b.buildings ?? []) }), feet = (x: number, z: number): number => (ground.kindAt(x, z) === K.Road ? 0 : CURB_H + landAt(x, z));
  const col = new Collider(ground.kindAt, heightAt), circle = (what: string, x: number, z: number, r: number, mark = false): void => { if (r > 0) things.push({ what, x, z, r }); col.circle(x, z, r, mark); }, block = (what: string, s: Relief, x: number, y: number, z: number, yaw: number, size = 1): void => { things.push({ what, x, z, r: s.reach * size }); col.block(s, x, y, z, yaw, size); };
  col.storeys.push(metro.walk, metro.trains); metro.furnish({ addModel: () => 0, place: () => 0 } as never); col.buildings(city.buildings); for (const r of ground.solids) col.ring(r);
  for (const { d, b } of marks) { for (const s of b.solid) col.ring(s, true); for (const [x, z, r] of b.loose ?? []) circle(`landmark ${d.id}`, x, z, r, true); } const tops = buildTowerTops(); for (const t of tops) for (const s of t.solid) col.ring(s);
  for (const q of new Elevated(streets).low()) col.ring(q); for (const [x, z, r, top] of buildExpressway(streets).columns) if (VALLEY && !top && spanned(x, z)) { things.push({ what: 'pier', x, z, r }); col.pier(x, z, r); } else circle('expressway', x, z, r); for (const [x, z, r, foot] of streets.pillars ?? []) if (foot < 2) circle('pillar', x, z, r); const below = new Underpasses(streets); for (const r of below.rings) col.ring(r); for (const [x, z, r] of below.columns) circle('column', x, z, r);
  const props = new Map<string, ReturnType<typeof buildProp> | null>(), prop = (id: string) => { let p = props.get(id); if (p === undefined) { try { p = buildProp(id as PropId); } catch { p = null; } props.set(id, p); } return p; }, shapes = new Map<string, Relief>(), shape = (id: string, lods: Parameters<typeof packGeo>[0][]): Relief => { let h = shapes.get(id); if (!h) shapes.set(id, (h = reliefOf(packGeo(lods[Math.min(1, lods.length - 1)]!)))); return h; };
  const put = (id: string, x: number, y: number, z: number, yaw: number): void => { const p = prop(id); if (!p || y >= 2) return; if (climbable(id)) block(id, shape(id, p.lods), x, y, z, yaw); else if (isBin(id)) { const [u, r] = BIN_SPAN[id]; for (const k of [-u, 0, u]) circle(id, x + Math.cos(yaw) * k, z - Math.sin(yaw) * k, r); } else circle(id, x, z, p.solid ?? 0); };
  const extras = (await json<{ wooden: number[][]; poles: number[][]; things: Record<string, number[][]>; winter: Record<string, number[][]> }>('extras.json'))!, wooden = new Set(extras.wooden.map((w) => w[0]));
  streets.lamps.forEach(([x, z, yaw, kind], i) => { if (!wooden.has(i)) put(kind === 1 ? 'lamp_globe' : 'lamp_cobra', x, feet(x, z), z, yaw); }); for (const [x, z, yaw, , , arm = 2] of streets.signals) put(['signal_pole', 'signal_short', 'signal_mast'][arm] ?? 'signal_mast', x, feet(x, z), z, yaw);
  for (const [kind, x, z, yaw, look] of streets.furniture) { const id = kind === 'bin' ? BIN_LOOKS[look ?? 0] ?? kind : kind; if (!['manhole', 'pigeon', 'gull', 'food_truck', 'hotdog_cart'].includes(id)) put(id, x, feet(x, z), z, yaw); }
  for (const [x, z, h] of streets.trees) circle('tree', x, z, 0.16 * Math.min(1.3, h / 9) + 0.05); // (about: the page stretches the nearest model)
  const own = new Map<string, ReturnType<typeof toModel>>(), lay = (id: string, x: number, y: number, z: number, yaw: number, size = 1): void => { let m = own.get(id); if (!m) { const s = EXTRA_SPECS[id]; if (!s) return; own.set(id, (m = toModel(id, s))); } if (!m.solid || y >= 2) return; if (climbable(id)) block(id, shape(id, m.lods), x, y, z, yaw, size); else circle(id, x, z, m.solid * size); };
  for (const [i, v] of extras.wooden) { const l = streets.lamps[i!]!; lay(`wooden_${v}`, l[0]!, feet(l[0]!, l[1]!), l[1]!, l[2]!); } for (const [x, z, yaw, v] of extras.poles) lay(`wooden_${v}`, x!, CURB_H, z!, yaw!); for (const id in extras.things) for (const [x, y, z, yaw, size] of extras.things[id]!) lay(id, x!, y!, z!, yaw!, size);
  const homes = await json<Parameters<typeof homeSolids>[0] & { yards?: number[][]; props?: Record<string, number[][]> }>('homes.json'), own2 = { circle: (x: number, z: number, r: number) => circle('garden', x, z, r), block: (s: Relief, x: number, y: number, z: number, yaw: number, size?: number) => block('garden', s, x, y, z, yaw, size), ring: (r: number[]) => col.ring(r) }; if (homes) homeSolids(homes, own2); for (const id in homes?.props) for (const [x, y, z, yaw] of homes.props[id]!) put(id, x!, y!, z!, yaw!);
  const fences = await Fences.load(); fences?.collide(own2, feet);
  const patios = (await json<{ things: Record<string, number[][]>; open: Record<string, number[][]> }>('patios.json')); if (patios) for (const set of [patios.things, patios.open]) for (const id in set) { const s = PATIO_PROPS[id]; if (!s || id === 'deck') continue; const m = toModel(`patio.${id}`, s); for (const [x, y, z, yaw] of set[id]!) { if (id === 'rail') for (const o of [-0.5, 0, 0.5]) circle('patio rail', x! + Math.cos(yaw!) * o, z! - Math.sin(yaw!) * o, 0.1); else if (['two', 'four', 'high', 'planter', 'box', 'bar'].includes(id)) block(`patio ${id}`, shape(`patio.${id}`, m.lods), x!, y!, z!, yaw!); else if (m.solid) circle(`patio ${id}`, x!, z!, m.solid); } }
  const park = await json<{ garages: { ring: number[] }[] }>('parking.json'); for (const g of park?.garages ?? []) col.ring(g.ring);
  const holds = new Footholds({ file: await new Response(Bun.file(baked('footholds.bin')).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), now: marks.map(({ d, b }) => seen(d, b)) });
  const solid = [...city.buildings.filter((b) => b.y0 < 2.1 && b.y1 > 0.6).map((b) => b.outer), ...marks.flatMap(({ b }) => b.solid), ...tops.flatMap((t) => t.solid), ...ground.solids, ...(park?.garages ?? []).map((g) => g.ring), ...below.rings, ...(fences?.outlines() ?? []), ...(homes?.yards ?? []), ...(metro.outlines ?? [])]; // as `barred` in world.ts
  globalThis.fetch = real; return { col, metro, file, streets, things, holds, feet, ground, heightAt, solid, buildings };
}
