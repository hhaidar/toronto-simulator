/**
 * Rooms close by as solid things. Behind the windows around you stand real tables, counters and lamps instead of pictures of them: a light mesh of every room, whose light was
 * traced beforehand (tools/textures/interiors/solid.ts). They are drawn into the picture of light and distance in which the guests stand, too, and the wall shader sets that
 * behind the glass. What is farther away, still on its way or too much for the machine is a picture on the walls of a box, as before (rooms.ts).
 */
import * as pc from 'playcanvas';
import type { Packer } from '../render/bc.ts';
import { later } from '../render/ahead.ts';
import { assemble, bare, storage, upload } from '../render/gpu.ts';
import solidsSrc from '../render/wgsl/solids.wgsl' with { type: 'text' };
import { fetchFile } from '../shared/at.ts';
import { decodeSolid, SOLID_STRIDE, TILE_SHEET, type Floor, type ThingBox } from '../shared/solids.ts';
import { frontOf, shopRand } from '../shared/shops.ts';
import { SHOP_BYTES, SHOP_FLOOR, roomNameOf, type PlacedShop } from './fronts.ts';
import { furnish, furnishHall, sets, through, type Layout, type Sets } from './furnish.ts';
import { floorOf, wallOf, type Lobby } from './lobbies.ts';
import { FIRST_ROOMS, type Rooms } from './rooms.ts';

const DIR = '/textures/rooms/', WORDS = 24, MAX = 64, ROOMS = 12, /** room for the moves of so many halves, and things in each */ HALVES = 96, THINGS = 256, MIRROR = 1 << 12, DOUBLE = 1 << 13, PULSE = 1 << 19, NIGHTLIGHT = 1 << 25, /** in `kind` of a place: seen from all sides, nothing cuts it off */ WHOLE = 1 << 10;
/** Up to here in all detail, metres from the front; the same for a hall in its true size. */
const CLOSE = 7, CLOSE_HALL = 14, /** as in rooms.ts */ REACH = 31;
interface Model { room: string; state: 1 | 2; corners: GPUBuffer | null; indices: GPUBuffer | null; levels: { first: number; count: number; base: number }[]; lo: readonly number[]; size: readonly number[]; things: readonly ThingBox[]; floors: readonly Floor[]; sets?: Sets; used: number }
/** The glass begins so far below the floor of the room. */
const FOOT = -0.17;
/** A front with a room of its own, from the street. */
/** Before the pier of a landmark a closed room ends so many metres earlier, with the end of a wall: the same number is in lobby.wgsl. */
const PANE_END = 0.15;
interface Front { room: string; x: number; /** height of the floor */ y: number; z: number; /** depth of a hall in its true size, else 0 */ deep: number; tx: number; tz: number; /** width, height of what is glass */ W: number; H: number; /** where along its wall the front begins: open halls go by it, -1 = the room has side walls */ begin: number; seed: number; layout?: Layout; /** of its halves in the buffer */ first?: number[]; /** what it is seen through: from and to along the front, lower edge above the floor. More than one where panes in the same wall belong to another hall (`others` in halls.ts) */ glass: readonly (readonly [number, number, number])[] }
const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Solids {
  /** How many are drawn right now, and their triangles. */ readonly stats = { drawn: 0, triangles: 0, loaded: 0 };
  /** Switches the whole thing off: then the pictures show again. */ on = true; /** Before this says so only the furniture of the nearest rooms is fetched. */ free = (): boolean => true;
  private readonly gpu: GPUDevice; private readonly buf: pc.StorageBuffer; private readonly f = new Float32Array(MAX * WORDS); private readonly u = new Uint32Array(this.f.buffer); private readonly tiles: pc.Texture; private readonly moves: pc.StorageBuffer; private readonly held: (Front | null)[] = new Array(HALVES).fill(null); private turn = 0;
  private readonly fronts = new Map<number, Front | null>(); private readonly models: Model[] = []; private readonly fades = new Map<number, number>(); private readonly records: Uint32Array; private readonly floats: Float32Array; private pipe: GPURenderPipeline | null = null; private group: GPUBindGroup | null = null; private runs: { model: Model; level: number }[] = []; private busy = false; private tick = 0;

  constructor(private readonly device: pc.GraphicsDevice, private readonly frame: pc.StorageBuffer, private readonly rooms: Rooms, private readonly placed: readonly PlacedShop[], private readonly lobbies: readonly Lobby[], records: ArrayBuffer, private readonly pack: Packer) {
    this.gpu = (device as unknown as { wgpu: GPUDevice }).wgpu; this.records = new Uint32Array(records); this.floats = new Float32Array(records); this.buf = storage(device, MAX * WORDS * 4); this.moves = storage(device, HALVES * THINGS * 8); this.tiles = pack.array('roomTiles', TILE_SHEET, TILE_SHEET, ROOMS, 3, 'colour'); later(() => { void this.build(); }, 2);
  }
  private async build(): Promise<void> {
    const g = this.gpu, cuts = g.features.has('clip-distances' as GPUFeatureName), names = ['frame', 'places', 'picturesA', 'picturesFine', 'picturesTiles', 'wideSampler', 'tileSampler', 'moves', 'interiors', 'interiorsSampler'];
    let code = bare(assemble(solidsSrc)).replace(/^var(<[^>]*>)?\s+(\w+)\s*:/gm, (m, q: string | undefined, n: string) => (names.includes(n) ? `@group(0) @binding(${names.indexOf(n)}) var${q ?? ''} ${n}:` : m));
    code = cuts ? `enable clip_distances;\n${code.replace('if (any(v.gate < vec4f(0.0)) || any(v.seam < vec2f(0.0))) { discard; }', '')}` : code.replace(/@builtin\(clip_distances\) clip: array<f32, 6>,/, '').replace(/o\.clip = array<f32, 6>\([^;]*\);/, '');
    const module = g.createShaderModule({ label: 'Solids', code }), S = GPUShaderStage, both = S.VERTEX | S.FRAGMENT, read = { type: 'read-only-storage' } as const, pic = { sampleType: 'float', viewDimension: '2d-array' } as const;
    const layout = g.createBindGroupLayout({ entries: [{ binding: 0, visibility: both, buffer: read }, { binding: 1, visibility: both, buffer: read }, ...[2, 3, 4].map((binding) => ({ binding, visibility: S.FRAGMENT, texture: pic })), { binding: 5, visibility: S.FRAGMENT, sampler: {} }, { binding: 6, visibility: S.FRAGMENT, sampler: {} }, { binding: 7, visibility: S.VERTEX, buffer: read }] });
    const raw = (b: pc.StorageBuffer) => ({ buffer: (b as unknown as { impl: { buffer: GPUBuffer } }).impl.buffer }), view = (t: pc.Texture) => (t as unknown as { impl: { gpuTexture: GPUTexture } }).impl.gpuTexture.createView({ dimension: '2d-array' }), linear = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;
    this.group = g.createBindGroup({ layout, entries: [{ binding: 0, resource: raw(this.frame) }, { binding: 1, resource: raw(this.buf) }, { binding: 2, resource: view(this.rooms.near.roomA!) }, { binding: 3, resource: view(this.rooms.near.roomFine!) }, { binding: 4, resource: view(this.tiles) }, { binding: 5, resource: g.createSampler({ ...linear, maxAnisotropy: 4 }) }, { binding: 6, resource: g.createSampler({ ...linear, lodMaxClamp: 1.5 }) }, { binding: 7, resource: raw(this.moves) }] });
    try {
      this.pipe = await g.createRenderPipelineAsync({ label: 'Solids', layout: g.createPipelineLayout({ bindGroupLayouts: [layout] }), vertex: { module, entryPoint: 'thing', buffers: [{ arrayStride: SOLID_STRIDE, attributes: [{ shaderLocation: 0, offset: 0, format: 'uint16x4' }, { shaderLocation: 1, offset: 8, format: 'uint16x2' }, { shaderLocation: 2, offset: 12, format: 'unorm8x4' }] }] }, fragment: { module, entryPoint: 'shine', targets: [{ format: 'rgba16float' }] }, primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } });
    } catch (err) { console.warn('rooms stay pictures:', err); }
  }

  private front(i: number): Front | null {
    let r = this.fronts.get(i); if (r !== undefined) return r; const o = (i * SHOP_BYTES) / 4, W = this.floats[o + 1]! - this.floats[o]!, l = this.lobbies[i - this.placed.length];
    if (l) { const w = wallOf(l); r = { room: l.room!, x: w.x + w.tx * l.u0, y: floorOf(l), z: w.z + w.tz * l.u0, deep: this.rooms.factsOf(l.room!)?.whole ? this.rooms.factsOf(l.room!)!.room[2] : 0, tx: w.tx, tz: w.tz, W, H: l.pane ? l.b.y1 - l.b.y0 : l.b.groundH - 0.5 - SHOP_FLOOR, begin: this.rooms.factsOf(l.room!)?.open ? l.u0 : -1, seed: l.seed, glass: l.others ? [[0, l.others[0] - l.u0, FOOT], [l.others[0] - l.u0, l.others[1] - l.u0, l.others[2] - floorOf(l)], [l.others[1] - l.u0, W, FOOT]] : [[0, W, FOOT]] }; }
    else { const p = this.placed[i]!, F = frontOf(p.b, p.s); r = { room: roomNameOf(p), x: F.x - (F.tx * W) / 2, y: SHOP_FLOOR, z: F.z - (F.tz * W) / 2, deep: 0, tx: F.tx, tz: F.tz, W, H: 4.2, begin: -1, seed: 0, glass: [[0, W, FOOT]] }; }
    if (!this.rooms.factsOf(r.room)?.solid) r = null; this.fronts.set(i, r); return r;
  }
  /** Where the things of a shop stand; undefined until its model is there, null = the shop has none. */
  layout(i: number): Layout | null | undefined {
    const q = this.front(i); if (!q) return null; if (q.layout) return q.layout; const m = this.models.find((m) => m.room === q.room && m.state === 2); if (!m) return undefined; if (q.deep) return (q.layout = { halves: [{ shift: 0, wide: 1, mirror: (this.records[(i * SHOP_BYTES) / 4 + 4]! & MIRROR) !== 0, from: -1e6, to: 1e6, moves: new Float32Array(2) }], things: [], site: { W: q.W, R: this.rooms.factsOf(q.room)!.room, mirror: false, double: false, part: 0, door: null } }); const o = (i * SHOP_BYTES) / 4, kind = this.records[o + 4]!, R = this.rooms.factsOf(q.room)!.room, door = this.floats[o + 2]!, shop = i < this.placed.length;
    const part = (this.records[o + 14]! >>> 24) / 255, spots = this.rooms.factsOf(q.room)!.spots ?? [], of = (m.sets ??= sets(m.things, spots.filter((s) => s.staff))), site = { W: q.W, R, mirror: (kind & MIRROR) !== 0, double: shop && (kind & DOUBLE) !== 0, part, door: door > 0 ? { u: door, w: this.floats[o + 3]!, deep: shop ? ((this.records[o + 13]! >>> 20) & 15) * 0.1 : 0.3 } : null };
    if (q.begin >= 0) { const w = R[0], from = q.begin / w + part; return (q.layout = furnishHall(site, (from - Math.floor(from)) * w, m.things, of, this.rooms.factsOf(q.room)!.once ?? [], (n) => shopRand(q.seed, n))); }
    const laid = furnish(site, m.things, of, m.floors), last = laid.halves[laid.halves.length - 1]!; if (this.lobbies[i - this.placed.length]?.pane && R[0]! < 13.3 && last.to >= q.W) last.to = q.W - PANE_END; return (q.layout = laid);
  }
  /** Puts the moves of a shop into the buffer, unless they lie there already. */
  private hold(q: Front): number[] {
    if (q.first?.every((n) => this.held[n] === q)) return q.first; const halves = q.layout!.halves, own = halves.map((h) => { if (h.like !== undefined) return -1; const n = this.turn++ % HALVES; this.held[n] = q; upload(this.moves, h.moves, n * THINGS * 8, Math.min(h.moves.length, THINGS * 2)); return n; }); return (q.first = halves.map((h, i) => own[h.like ?? i]!));
  }
  /** Strength of a shop's lamps at this hour: `shopOpen` and `shopLamps` in front.wgsl. */
  private lamps(o: number, hour: number): number {
    const t = this.records[o + 6]!, a = (t & 255) / 8, b = ((t >>> 8) & 255) / 8, late = (over: number) => (hour + 24 < b + over ? hour + 24 : hour), h = late(0.05), open = b - a > 23.8 ? 1 : smooth(a, a + 0.03, h) * (1 - smooth(b, b + 0.03, h)), q = late(1), rest = this.records[o + 4]! & NIGHTLIGHT && (hour > 17 || hour < 1.5) ? 0.3 : 0.07, low = Math.max(rest, q >= a - 0.7 && q <= b + 0.8 ? 0.45 : 0); return (low + (1 - low) * open) * (0.6 + (0.8 * ((t >>> 16) & 255)) / 255);
  }

  /** After `Rooms.update`: which rooms are in view and how near they are. */
  update(cam: { x: number; y: number; z: number }, planes: Float32Array, dt: number, hour: number): void {
    this.runs = []; this.stats.drawn = this.stats.triangles = 0; this.tick++; if (!this.pipe) return; const show: { i: number; q: Front; k: number; d: number; model: Model; hole: Front['glass'][number] }[] = [], want = new Map<string, number>();
    for (const i of this.rooms.shown.keys()) {
      const q = this.on ? this.front(i) : null; if (!q) continue; const dx = cam.x - q.x, dz = cam.z - q.z, along = dx * q.tx + dz * q.tz, out = -dx * q.tz + dz * q.tx; if (out < 0.02 && !q.deep) continue;
      const d = Math.hypot(Math.max(0, -along, along - q.W), q.deep ? Math.max(0, out, -out - q.deep) : out); if (d < (want.get(q.room) ?? 1e9)) want.set(q.room, d); const model = this.models.find((m) => m.room === q.room); if (!model || model.state < 2) continue; model.used = this.tick; const f = Math.min(1, (this.fades.get(i) ?? 0) + dt * 2.6); if (this.fades.get(i) !== f) { this.fades.set(i, f); this.rooms.solid(i, f); }
      const { halves, row } = this.layout(i)!, facts = this.rooms.factsOf(q.room)!, wide = facts.room[0], long = q.begin >= 0, deep = long ? facts.room[2] : q.deep, high = q.y + (long ? Math.max(q.H, facts.room[1], facts.top ?? 0) : q.H);
      /** Is a part of the front in the picture, up to `v` metres behind the glass and `y` high? */ const inView = (a: number, b: number, v: number, y: number): boolean => { for (let p = 0; p < planes.length; p += 4) { const A = planes[p]!, B = planes[p + 2]!, at = A * q.x + B * q.z + planes[p + 3]!, u = A * q.tx + B * q.tz; if (at + Math.max(u * a, u * b) + Math.max(0, (A * q.tz - B * q.tx) * v) + Math.max(0, planes[p + 1]! * y) < 0) return false; } return true; };
      for (const [k, h] of halves.entries()) { // of a long hall only what is near and in view, through whichever part of the glass; of a row the rooms behind their own glass
        const a = long ? h.shift : row ? h.from : 0, b = long ? h.shift + wide : row ? h.to : q.W, away = long || row ? Math.hypot(Math.max(0, a - along, along - b), out) : d; if (away > REACH && (long || row)) continue;
        const [l, r] = long ? through(a, b, along, out, deep) : [0, q.W]; if (!inView(a, b, deep, high)) continue;
        for (const hole of q.glass) { const g0 = Math.max(hole[0], l), g1 = Math.min(hole[1], r); if (!long || (g1 > g0 && inView(g0, g1, 0, q.y + q.H))) show.push({ i, q, k, d: away, model, hole }); } // the glass that one would see it through
      }
    }
    for (const i of this.fades.keys()) if (!this.rooms.shown.has(i) || !this.on) { this.fades.delete(i); this.rooms.solid(i, 0); }
    show.sort((a, b) => a.d - b.d); let n = 0;
    for (const { i, q, k, d, model, hole } of show) {
      if (n >= MAX) break;
      const o = (i * SHOP_BYTES) / 4, kind = this.records[o + 4]!, R = this.rooms.factsOf(q.room)!.room, look = this.rooms.placeOf(i), laid = this.layout(i)!, h = laid.halves[k]!, s = laid.row ? h.from : 0, first = this.hold(q); // s: a room in a row has a front of its own
      const high = i < this.placed.length || q.deep ? 1 : Math.max(1, q.H / Math.max(R[1], this.rooms.factsOf(q.room)!.top ?? 0)), level = model.levels[d < (q.deep ? CLOSE_HALL : CLOSE) ? 0 : model.levels.length - 1]!, power = this.lamps(o, hour), slot = this.models.indexOf(model);
      const g = n++ * WORDS, f = this.f, u = this.u; f[g] = q.x + q.tx * s; f[g + 1] = q.y; f[g + 2] = q.z + q.tz * s; u[g + 3] = (q.deep ? WHOLE : 0) | (kind & 255) | (h.mirror ? 256 : 0) | (kind & PULSE ? 512 : 0) | ((this.records[o + 5]! & 7) << 16); f[g + 4] = q.tx; f[g + 5] = q.tz; f[g + 6] = h.shift - s; f[g + 7] = h.wide;
        f[g + 8] = laid.row ? -1e3 : h.from; f[g + 9] = laid.row ? 1e3 : h.to; f[g + 10] = laid.row ? h.to - h.from : hole[1]; f[g + 11] = q.H; f[g + 22] = hole[0]; f[g + 23] = hole[2]; f[g + 20] = power; u[g + 21] = first[k]! * THINGS; f.set(model.lo, g + 12); f[g + 15] = high; f.set(model.size, g + 16); u[g + 19] = look | (slot << 8); this.runs.push({ model, level: model.levels.indexOf(level) }); this.stats.triangles += level.count / 3;
    }
    this.stats.drawn = n; if (n) upload(this.buf, this.f, 0, n * WORDS);
    if (!this.busy) { const next = [...want].sort((a, b) => a[1] - b[1]).slice(0, this.free() ? ROOMS : FIRST_ROOMS).find(([r]) => !this.models.some((m) => m.room === r)); if (next) void this.fetch(next[0]); }
  }

  private async fetch(room: string): Promise<void> {
    let slot = this.models.length; if (slot >= ROOMS) { slot = -1; this.models.forEach((m, i) => { if (m.state === 2 && m.used < this.tick - 30 && (slot < 0 || m.used < this.models[slot]!.used)) slot = i; }); if (slot < 0) return; }
    this.busy = true; const old = this.models[slot], m: Model = { room, state: 1, corners: null, indices: null, levels: [], lo: [0, 0, 0], size: [1, 1, 1], things: [], floors: [], used: this.tick }; this.models[slot] = m; old?.corners?.destroy(); old?.indices?.destroy();
    try {
      const facts = this.rooms.factsOf(room)!, get = async (u: string) => { const r = await fetchFile(DIR + u); if (!r.ok || !r.body) throw new Error(`${u}: HTTP ${r.status}`); return r; }, [mesh, pic] = await Promise.all([get(`${room}.solid.bin`).then((r) => new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), facts.solid! > 1 ? get(`${room}.t.webp`).then(async (r) => createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })) : null]);
      const s = decodeSolid(mesh), g = this.gpu, V = GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST, I = GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST, corners = s.levels.reduce((n, l) => n + l.corners, 0), count = s.levels.reduce((n, l) => n + l.indices.length + (l.indices.length & 1), 0); await breath();
      m.corners = g.createBuffer({ label: `${room} corners`, size: corners * SOLID_STRIDE, usage: V }); m.indices = g.createBuffer({ label: `${room} indices`, size: count * 2, usage: I }); let base = 0, first = 0;
      for (const l of s.levels) { g.queue.writeBuffer(m.corners, base * SOLID_STRIDE, l.vertices); const even = l.indices.length & 1 ? new Uint16Array([...l.indices, 0]) : l.indices; g.queue.writeBuffer(m.indices, first * 2, even as Uint16Array<ArrayBuffer>); m.levels.push({ first, count: l.indices.length, base }); base += l.corners; first += even.length; }
      m.lo = s.lo; m.size = s.size; m.things = s.things; m.floors = s.floors; if (s.things.length + s.floors.length > THINGS) throw new Error(`${s.things.length} things, ${s.floors.length} pieces of floor`); if (pic) { await breath(); const p = this.pack, q = p.sheet(pic); p.colour(q, [0, 0, TILE_SHEET, TILE_SHEET], this.tiles, slot); p.flush(q); p.rest(); pic.close(); } m.state = 2; this.stats.loaded = this.models.filter((q) => q.state === 2).length;
    } catch (err) { console.warn(`the room "${room}" stays a picture:`, err); delete this.rooms.factsOf(room)!.solid; m.room = ''; m.state = 2; m.used = 0; this.fronts.clear(); }
    this.busy = false;
  }

  /** Does this shop show its room as it is? */
  has(shop: number): boolean { return (this.fades.get(shop) ?? 0) > 0; }
  /** Inside the pass of the guests, before them. */
  draw(p: GPURenderPassEncoder): void {
    if (!this.pipe || !this.runs.length) return; p.setPipeline(this.pipe); p.setBindGroup(0, this.group!); let last: Model | null = null;
    this.runs.forEach(({ model, level }, n) => { const l = model.levels[level]!; if (model !== last) { p.setVertexBuffer(0, model.corners!); p.setIndexBuffer(model.indices!, 'uint16'); last = model; } p.drawIndexed(l.count, 1, l.first, l.base, n); });
  }
}
const breath = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()));
