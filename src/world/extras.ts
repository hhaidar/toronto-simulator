/**
 * What lines the streets besides the furniture of streets.json: overhead wires, wooden poles, paint and paper on walls, bins and bags, winter things,
 * and the columns under overhangs.
 * Placed by tools/data/extras.ts, built in two workers. The page does not wait for them: it goes on with what they tell first, and takes the models when it puts them in place.
 * All of it is optional: without public/data/extras.json the city looks as before.
 */
import { ask } from '../shared/ask.ts';
import { rest as turn } from '../shared/breathe.ts';
import type * as pc from 'playcanvas';
import type { PropLight } from '../models/props/types.ts';
import type { Packer } from '../render/bc.ts';
import type { Late } from '../render/late.ts';
import { upload } from '../render/gpu.ts';
import type { Renderer, WorldBuffers } from '../render/renderer.ts';
import { at } from '../shared/at.ts';
import { LEAN } from '../shared/device.ts';
import { LAND_PATH, LAND_PHONE } from '../shared/rise.ts';
import { Season } from '../shared/env.ts';
import { CURB_H, WORLD } from '../shared/geo-ref.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { lineFree } from '../shared/line.ts';
import { STREETS } from './ready.ts';
import { ROOMY, type Bin } from '../sim/den.ts';
import { MAX_LIGHTS } from './lights.ts';
import { OWN_FRONTS } from '../shared/eateries.ts';
import { hire, inTurn } from '../shared/room.ts';
import { ART_PAGE, DOWNTOWN } from '../shared/sheets.ts';
import { inRing } from './rings.ts';
import type { EarlyExtras, PackedThings } from '../workers/extras.ts';
import { Gardens } from './gardens.ts';
import { Beads, crownSpots, GAY, hang, limbSpots, snowflake, WARM, type Stand } from './beads.ts';
import type { ArtFile, ExtrasFile, MuralsFile } from './extras-types.ts';
import { DEN_SLOTS, DenView } from './den.ts';
import { BuskerThings, type Spot } from './busker.ts';
import { Grime } from './grime.ts';
import { Marks } from './grime-marks.ts';
import { openRailway, paintRailway, type RailPaint } from './grime-rail.ts';
import { K } from './ground.ts';
import { Knocked } from './knocked.ts';
import { TREE_BIT, type Objects } from './objects.ts';
import { HF_H, HF_TEXEL, HF_W } from './city.ts';
import { climbable, reliefOf, type Relief } from './relief.ts';
import { adopt, type PackedGeo } from './pack.ts';
import { addPrints } from './prints.ts';
import { Lines } from './strands.ts';
import { SUPPORT_LODS } from './supports.ts';
import { stow } from './shelf.ts';
import { homeSolids, placeHomes, porchLamps } from './homes.ts';
import { HOME_LODS, type HomesFile } from './homes-types.ts';
import { buildMatTable } from './mats.ts';

/** What is still being made while the page goes on. */
/** The paintings of Kensington Market have a page of their own. */
interface Market { file: MuralsFile; art: ArtFile; page: pc.Texture }
interface Rest { things: Promise<PackedThings | null>; gardens: Promise<Gardens | null>; art: Promise<[ArtFile | null, pc.Texture | null] | null>; market: Promise<Market | null>; dirt: Promise<pc.Texture | null> }
async function loadMarket(pack: Promise<Packer>, late: Late): Promise<Market | null> {
  if (!DOWNTOWN) return null;
  const json = async <T>(p: string): Promise<T | null> => { const a = await ask(at(p)); return a.ok ? ((await a.json()) as T) : null; };
  const [file, art, page] = await Promise.all([json<MuralsFile>('/data/murals.json'), json<ArtFile>('/data/market-art.json'), late.texture(pack, { name: 'market', paths: ['/textures/market.webp'], wrap: true, aniso: 16 })]); return file && art && page ? { file, art, page } : null;
}

/** What this needs from the world. */
export interface ExtrasHost { objects: Objects; collider: { circle(x: number, z: number, r: number): void; block(shape: Relief, x: number, y: number, z: number, yaw: number, size?: number): void; mark(): [number, number]; stow(from: [number, number], to: [number, number], away: boolean): void }; /** What gives way to a car. */ knocked?: Knocked | null; streets: StreetsFile; ground: { kindAt(x: number, z: number): number }; city: { walls: ArrayBuffer }; feet(x: number, z: number): number; /** How high the houses stand there. */ heightAt(x: number, z: number): number; /** Paint along the railway, where it was made with the city. */ readonly paint?: RailPaint | null; /** Its open stairwells. */ readonly metro?: { readonly pits: number[][] } | null }

/** Fixed lights that fit into the renderer's list beside the 96 of moving cars. */
const LIGHT_SLOTS = MAX_LIGHTS - 96;

const run = (early: (e: EarlyExtras) => void): Promise<PackedThings> => inTurn(() => new Promise((ok, fail) => {
  const w = hire(at('/workers/extras.js'), { type: 'module' }), streets = STREETS && new URL(`${STREETS}base.bin`, document.baseURI).href, end = () => w.terminate();
  w.onmessage = ({ data }: MessageEvent<{ early?: EarlyExtras; value?: PackedThings; error?: string }>) => { if (data.early) { early(data.early); return; } end(); if (data.value) ok(data.value); else fail(new Error(data.error)); };
  w.onerror = (e) => { end(); fail(new Error(`things worker: ${e.message}`)); }; void lineFree('stands').then(() => w.postMessage({ page: document.baseURI, land: LEAN ? LAND_PHONE : LAND_PATH, streets }));
}));
const without = (what: string) => (err: unknown): null => { console.warn(`${what} left out:`, err); return null; };
/** Takes over what a worker built, with its materials. */
const take = (p: PackedThings | null): PackedThings | null => { if (p) { adopt([...p.models, ...p.tiles].flatMap((m) => m.lods as PackedGeo[]), p.mats); p.failed.forEach((f) => console.warn('left out:', f)); } return p; };
/** Phones do that at once and put the tiles away. */ const away = (p: PackedThings): PackedThings => { if (LEAN) stow(take(p)!.tiles); return p; }, known = (p: PackedThings | null): PackedThings | null => (LEAN ? p : take(p));
const tone = (s: number, k: number): number => { const v = Math.sin(s * 91.7 + k * 47.3) * 43758.5453; return v - Math.floor(v); };

/** Colours that a thing comes in; one of them is chosen by its seed. Everything else gets a colour of its own. */
const COLOURS: Record<string, readonly string[]> = {
  back_door: ['#4a4f52', '#6b2f2a', '#2f4a3e', '#8a8478', '#35414f', '#9a9488', '#5a4636', '#23262a'], roller_door: ['#b9bcbc', '#8f9494', '#d4d0c4', '#6d5a4a', '#4d5c56', '#a4a7a6'], downpipe: ['#4b3a30', '#d8d5cc', '#8e9292', '#2b2d2f', '#6b6f70'],
  cart: ['#1d4f8f', '#1d4f8f', '#2f6a37', '#3b3f42', '#3b3f42', '#26292c'], dumpster: ['#22543a', '#1f3f6b', '#5b4632', '#3f4548', '#7a2c22'], milk_crates: ['#1f4fa0', '#a22a26', '#2a2c30', '#2f7a4c', '#c9781f', '#7d8184'],
  bags_a: ['#0b0b0d', '#0b0b0d', '#0d0f0e', '#d9b71c', '#101214', '#12201a'], bags_b: ['#0b0b0d', '#0b0b0d', '#15171a', '#d9b71c', '#12201a', '#0e0f11'], bags_c: ['#0b0b0d', '#0b0b0d', '#0c0d10', '#d9b71c'],
};
/** Too small, too flat or too high up for a shadow that anybody would miss. */
const NO_SHADOW = /^(wire_|flake_frame|banner_arms|conduit|downpipe|wall_lamp|gas_meter|back_door|roller_door|rink_mat|subway_grate|mk_labyrinth|mk_post)/;
const packed = (hex: string): number => parseInt(hex.slice(1, 3), 16) | (parseInt(hex.slice(3, 5), 16) << 8) | (parseInt(hex.slice(5, 7), 16) << 16);

/** The pictures of art.webp that murals.json hangs too. A wall that is in both files keeps its number: listed twice, one of the two would lose it. */
export function withOld(f: ExtrasFile, m: MuralsFile): ExtrasFile {
  const walls = [...f.walls], at = m.walls.map((w) => { const i = f.walls.findIndex((q) => Math.abs(q[0]! - w[0]!) + Math.abs(q[1]! - w[1]!) < 0.12 && Math.cos(q[2]! - w[2]!) > 0.99); return i >= 0 ? i : walls.push(w) - 1; });
  return { ...f, walls, prints: [...f.prints, ...m.old.map((q) => [q[0]!, at[q[1]!]!, ...q.slice(2)])] };
}

export class Extras {
  readonly file: ExtrasFile;
  private mine: number[] = []; private winter: number[] = []; private summer: number[] = []; private sheets: pc.MeshInstance[] = []; private on = true; private cold = false;
  private objects: Objects | null = null; private lamps = new Set<number>();
  private constructor(private readonly early: EarlyExtras, private rest: Rest | null) { this.file = early.file; }
  /** Everything that `place` waits for is here. */
  arrived(): Promise<unknown> { return this.rest ? Promise.all([this.rest.things, this.rest.gardens, this.rest.art, this.rest.market, this.rest.dirt]) : Promise.resolve(); }

  /** Starts right away and is done as soon as it is known what stands where; `place` waits for the rest. Null when there is nothing to show. */
  static async load(pack: Promise<Packer>, late: Late): Promise<Extras | null> {
    const gardens = inTurn(() => lineFree('stands').then(() => Gardens.open())).catch(without('gardens were')), art = Promise.all([ask(at('/data/art.json')).then((r) => (r.ok ? (r.json() as Promise<ArtFile>) : null)), late.texture(pack, { name: 'art', paths: [`/textures/${ART_PAGE}.webp`], wrap: true, aniso: 16 })]).catch(without('posters were')), market = loadMarket(pack, late).catch(without('paintings of the market were')), dirt = late.texture(pack, { name: 'grime', paths: ['/textures/grime.webp'], aniso: 8 }).catch(without('street dirt was'));
    return new Promise((ok) => { const things: Promise<PackedThings | null> = run((early) => ok(new Extras(early, { things, gardens, art, market, dirt }))).then(away).catch((err: unknown) => { ok(null); return without('wires, bins and the like were')(err); }); });
  }

  /** x, z, … of everything that stands on the ground, for whoever looks for room there. */
  spots(): number[] { const o: number[] = []; for (const [, x, y, z] of this.places()) if (y < 2.5) o.push(x, z); for (const [x, z] of this.file.poles) o.push(x, z); return o; }
  private *places(): Generator<[string, number, number, number, number, number, number, number?]> { for (const set of [this.file.things, this.file.winter]) for (const id in set) for (const [x, y, z, yaw, size = 1, tint] of set[id]! as [number, number, number, number, number?, number?][]) if (!OWN_FRONTS.some((r) => inRing(r, x, z))) yield [id, x, y, z, yaw, size, tone(x * 0.013 + z * 0.037, 3), tint]; }

  /** Lamps over back doors and the like, as many as the renderer still has room for; the others stay dark. Call after all other lights. */
  addLights(l: { count: number; add(p: PropLight[] | undefined, x: number, y: number, z: number, yaw: number, scale?: number): void }, homes: HomesFile | null): void {
    const lit = new Map(this.early.lamps.filter(([id]) => !id.startsWith('wooden_') && !this.file.winter[id]));
    const all = function* (this: Extras): Generator<[string, number, number, number, number, number?, number?, number?]> { yield* this.places(); if (homes) yield* porchLamps(homes); };
    for (const [id, x, y, z, yaw, size] of all.call(this)) if (lit.has(id)) { if (l.count + lit.get(id)!.length > LIGHT_SLOTS) this.dark.add(`${x},${z}`); else l.add(lit.get(id), x, y, z, yaw, size); }
  }
  private dark = new Set<string>();

  /** Tells of a tree model, before trees are planted. */
  grown(t: { species: number; height: number; wood: PackedGeo[]; leaves: PackedGeo[]; lodDist: number[] }, wood: number): void { this.woods.set(wood, t.wood[0]!); if (t.species === 6 && t.height > (this.spruce?.height ?? 0)) this.spruce = t; }
  /** Tells of a tree that was planted; some of them get lights. */
  planted(wood: number, p: Stand): void { if (!this.lit) this.lit = new Set(this.file.litTrees.map((t) => t.join())); if (this.lit.has(`${p.x},${p.z}`)) this.stands.push([wood, p]); }
  private woods = new Map<number, PackedGeo>(); private stands: [number, Stand][] = []; private lit: Set<string> | null = null;
  private spruce: { height: number; wood: PackedGeo[]; leaves: PackedGeo[]; lodDist: number[] } | null = null;

  /** Puts everything in place, as soon as the workers are done. Call before Objects.reserve(). False if the things could not be built, wooden poles among them. */
  async place(w: ExtrasHost, r: Renderer, wb: WorldBuffers, homes: HomesFile | null): Promise<boolean> {
    const rest = this.rest!, art = await rest.art, market = await rest.market, dirt = await rest.dirt; let things = known(await rest.things), gardens = await rest.gardens; this.rest = null; await turn();
    const table = new Uint8Array(buildMatTable()); if (table.length <= wb.mats.byteSize) upload(wb.mats, table); // the same buffer with more rows filled, so nobody has to be told, and nothing waits
    else { console.error(`${table.length / 48} materials do not fit into the table, see MAT_ROWS: wires, bins, gardens and the like were left out`); things = gardens = null; }
    const { file } = this, { device } = r, obj = w.objects, ids = new Map<string, { model: number; solid: number; shape: Relief | null }>();
    for (const m of things?.models ?? []) { await turn(); const model = obj.addModel(`extra.${m.id}`, m.lods, { lodDist: m.lodDist, maxDist: m.maxDist, shadow: NO_SHADOW.test(m.id) ? 0 : m.id.startsWith('fence_') ? 45 : 110 }); if (Knocked.knows(m.id)) w.knocked?.learn(m.id, m.lods[Math.min(1, m.lods.length - 1)]!); ids.set(m.id, { model, solid: m.solid, shape: m.solid && climbable(m.id) ? reliefOf(m.lods[Math.min(1, m.lods.length - 1)]!) : null }); this.mine.push(model); if (/^(patio_|qw_umbrella$|qw_table$)/.test(m.id)) this.summer.push(model); if (file.winter[m.id] && !file.things[m.id]) this.winter.push(model); }
    const put = (id: string, x: number, y: number, z: number, yaw: number, size = 1, seed = 0.5, dyed?: number): number => {
      const m = ids.get(id); if (!m) return -1; const own = COLOURS[id], c = [0, 1, 2].map((k) => Math.round(255 * (0.3 + 0.6 * tone(seed, k)))), tint = dyed ?? (own ? packed(own[Math.floor(tone(seed, 7) * own.length)]!) : c[0]! | (c[1]! << 8) | (c[2]! << 16));
      const from = w.collider.mark(), slot = obj.place(m.model, { x, y, z, yaw, sx: size, seed, tint: tint >>> 0 }); if (m.solid && y < 2 && !(file.winter[id] && !file.things[id])) { if (m.shape) w.collider.block(m.shape, x, y, z, yaw, size); else w.collider.circle(x, z, m.solid * size); if (Knocked.knows(id)) w.knocked?.add(id, m.model, slot, m.shape ? 0 : m.solid * size, from, w.collider.mark()); } return slot;
    };
    for (const [i, v] of file.wooden) { const l = w.streets.lamps[i]!; put(`wooden_${v}`, l[0]!, w.feet(l[0]!, l[1]!), l[1]!, l[2]!, 1, tone(l[0]!, 5)); }
    for (const [x, z, yaw, v] of file.poles) put(`wooden_${v}`, x, CURB_H, z, yaw, 1, tone(x, 5));
    for (const [id, x, y, z, yaw, size, seed, tint] of this.places()) { const pause = turn(); if (pause) await pause; if (id === 'busker_spot') { this.music(ids.get(id), w.collider, x, y, z, yaw); continue; } const slot = put(id, x, y, z, yaw, size, this.dark.has(`${x},${z}`) ? 0.005 : seed, tint); if (slot >= 0 && size === 1 && ROOMY.includes(id)) { this.bins.push({ x, y, z, yaw, kind: id as Bin['kind'] }); this.binSlots.push(slot); } } // (a lamp with a seed under 0.012 is broken)
    for (const t of things?.tiles ?? []) await turn(), obj.place(obj.addModel('support', t.lods, SUPPORT_LODS), { x: t.x, y: 0, z: t.z, yaw: 0 }); // (always there: they hold the houses up)
    await turn(); if (homes && things) { placeHomes(homes, (id) => ids.get(id)?.model, obj, this.dark); homeSolids(homes, w.collider); for (const t of gardens ?? []) { await turn(); const m = obj.addModel('yard', t.lods, HOME_LODS); this.mine.push(m); obj.place(m, { x: t.x, y: 0, z: t.z, yaw: 0 }); } }
    for (const [id, x, y, z, yaw, pitch, sx] of things?.holds ?? []) { const m = ids.get(id); if (m) obj.place(m.model, { x, y, z, yaw, pitch, sx }); }
    if (things) this.lines = new Lines(device, r.frame.buffer, wb.lampMap, things.strands); await turn(); await this.lights(w, device, r); await turn();
    await turn(); const marks = dirt && things ? this.soil(things.grime, w, wb, art?.[0] ?? null) : null; if (art?.[0] && art[1]) this.sheets = await addPrints(device, r, wb, w.city.walls, market ? withOld(file, market.file) : file, art[0], art[1], marks);
    if (market) { const { file: m, art: plan, page } = market, none = { ...file, prints: [], papers: [] }; this.sheets.push(...await addPrints(device, r, wb, w.city.walls, { ...none, walls: m.walls, coats: m.coats, prints: m.prints, papers: m.papers }, plan, page)); } // the wall paintings of Kensington Market
    await turn(); if (marks) this.grime = new Grime(device, r, dirt!, marks);
    const [tub, lid, paper] = ['cart_tub', 'cart_lid', 'wrapper'].map((id) => ids.get(id)?.model); if (tub !== undefined && lid !== undefined && paper !== undefined) this.opens = [tub, lid, paper];
    this.objects = obj; this.apply(); this.woods.clear(); this.stands.length = 0; this.spruce = null; return !!things;
  }
  /** Dirt on what is really there, and paint along the railway. */
  private soil(made: Float32Array<ArrayBuffer>, w: ExtrasHost, wb: WorldBuffers, art: ArtFile | null): Marks {
    const m = Marks.from(made.buffer), hard = new Set<number>([K.Road, K.Walk, K.Plaza, K.Lot, K.Kerb]);
    const wells = w.metro?.pits ?? [], open = (x: number, z: number, half: number): boolean => wells.some((q) => { for (let i = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; ; i += 2) { if (i >= q.length) return x > x0 - half && x < x1 + half && z > z0 - half && z < z1 + half; x0 = Math.min(x0, q[i]!); x1 = Math.max(x1, q[i]!); z0 = Math.min(z0, q[i + 1]!); z1 = Math.max(z1, q[i + 1]!); } }); // nothing lies in the air over the stairs of the subway
    m.sift((x, z, ground, half) => !ground || (hard.has(w.ground.kindAt(x, z)) && !open(x, z, half))); if (art) this.file.papers.push(...(w.paint ? openRailway(m, w.paint) : paintRailway(m, w.streets, art, w.heightAt)) as ExtrasFile['papers']); return m;
  }
  private grime: Grime | null = null;
  /** Call every frame. */
  near(cam: { x: number; z: number }): void { this.grime?.update(cam); }
  /** Bins that a raccoon may choose, and what it takes to open one; call when the moving things get their places. */
  den(): DenView | null { return this.opens && this.objects && this.bins.length ? new DenView(this.objects, this.objects.reserve(DEN_SLOTS), this.bins, this.binSlots, ...this.opens) : null; }
  /** The same for the things of street musicians. */
  buskers(): BuskerThings | null { return this.sets && this.objects ? new BuskerThings(this.objects, this.sets.model, this.sets.spots, this.objects.reserve(this.sets.spots.length)) : null; }
  private sets: { model: number; spots: Spot[] } | null = null;
  private music(m: { model: number; solid: number; shape: Relief | null } | undefined, c: ExtrasHost['collider'], x: number, y: number, z: number, yaw: number): void {
    if (!m) return; const from = c.mark(); if (m.shape) c.block(m.shape, x, y, z, yaw); else c.circle(x, z, m.solid); const to = c.mark(); (this.sets ??= { model: m.model, spots: [] }).spots.push({ x, y, z, yaw, stow: (away) => c.stow(from, to, away) });
  }
  private readonly bins: Bin[] = []; private readonly binSlots: number[] = []; private opens: [number, number, number] | null = null;

  /** Small lights: in trees and on poles in winter, bulbs over streets and terraces all year. */
  private async lights(w: ExtrasHost, device: pc.GraphicsDevice, r: Renderer): Promise<void> {
    const { file, spruce } = this, obj = w.objects, cold = new Beads(), bulbs = new Beads(0.021, 46), spots = new Map<number, Float32Array>();
    for (const [wood, p] of this.stands) { await turn(); let s = spots.get(wood); if (!s) { const g = this.woods.get(wood)!; spots.set(wood, (s = limbSpots(g, Math.round(Math.min(820, 60 + 20 * g.max[1] ** 1.45))))); } hang(cold, s, p, () => WARM); }
    for (const f of file.flakes) snowflake(cold, ...f); for (const [x0, y0, z0, x1, y1, z1, sag] of file.festoons as [number, number, number, number, number, number, number][]) bulbs.string([x0, y0, z0], [x1, y1, z1], sag, 0.42, WARM);
    if (file.spruce && spruce) {
      const [x, z, h] = file.spruce, k = h / spruce.height, p = { x, y: CURB_H, z, yaw: 1, sx: k, sy: k, seed: 0.4, bits: TREE_BIT };
      for (const [name, lods, max] of [['festive.wood', spruce.wood, 700], ['festive.leaf', spruce.leaves, 1100]] as const) { const id = obj.addModel(name, lods, { lodDist: spruce.lodDist, maxDist: max, shadow: 150 }); obj.place(id, p); this.mine.push(id); this.winter.push(id); }
      hang(cold, crownSpots(spruce.leaves[0]!, 1700, 5), p, (i) => GAY[i % GAY.length]!); for (let i = 0; i < 60; i++) { const a = i * 2.4, q = 0.04 + 0.3 * Math.abs(Math.sin(a * 2.5)); cold.add(x + Math.cos(a) * q, CURB_H + h + 0.25 + Math.sin(i * 1.7) * 0.28 * (1 - q), z + Math.sin(a) * q, WARM); }
    }
    this.glow = cold.attach(device, r); this.bulbs = bulbs.attach(device, r);
  }
  private glow: pc.MeshInstance[] = []; private bulbs: pc.MeshInstance[] = [];

  private lines: Lines | null = null;
  /** For the effects layer: the wires. */
  get air(): pc.MeshInstance[] { return this.lines?.meshInstances ?? []; }
  setDepth(t: pc.Texture): void { this.lines?.setDepth(t); }

  /** Does this street lamp hang on one of the wooden poles? Then the concrete one stays away. */
  hasLamp(i: number): boolean { if (!this.lamps.size) this.lamps = new Set(this.file.wooden.map((q) => q[0])); return this.lamps.has(i); }
  get vents(): [number, number, number][] { return this.file.vents; }

  season(s: number): void { this.cold = s === Season.Winter; this.apply(); }
  /** For measuring what all of this costs. */
  show(on: boolean): void { this.on = on; this.dirty(on); this.apply(); }
  /** The same for the dirt alone. */ dirty(on: boolean): void { if (this.grime) this.grime.on = on; }
  private apply(): void { if (!this.objects) return; for (const m of this.mine) this.objects.setHidden(m, !this.on || (!this.cold && this.winter.includes(m)) || (this.cold && this.summer.includes(m))); for (const s of [...this.sheets, ...this.bulbs, ...this.air]) s.visible = this.on; for (const s of this.glow) s.visible = this.on && this.cold; }
}
