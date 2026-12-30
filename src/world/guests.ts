/**
 * People inside the shops and lobbies around you: at the tables, in the queue, between the shelves, behind the counter and on the dance floor.
 * Every room says where somebody can be (`spots` in rooms.json); opening hours and the time of day say how many are there. They are drawn
 * before everything else into a picture of light and distance, and the wall shader sets that behind the glass (guests.wgsl, front.wgsl).
 */
import * as pc from 'playcanvas';
import type { PeopleAssets, PersonModel } from './people-assets.ts';
import { later } from '../render/ahead.ts';
import { assemble, bare, storage, tex2D, upload } from '../render/gpu.ts';
import guestSrc from '../render/wgsl/guests.wgsl' with { type: 'text' };
import { RIDE, RIDE_STUFF, rideAt, rideFaces, rideLength, rideRun, rideStand, rideTurn, type Ride } from '../shared/rides.ts';
import type { RoomFacts, RoomSpot } from '../shared/rooms.ts';
import { BARS, busyness, frontOf, LIQUOR, shopRand, shopSeed, shopType, type ShopType } from '../shared/shops.ts';
import { SHOP_BYTES, SHOP_FLOOR, roomNameOf, type PlacedShop } from './fronts.ts';
import { floorOf, lifeOf, lobbyBusy, lobbyPlaces, strays, wallOf, type Lobby } from './lobbies.ts';
import { seats, type Layout } from './furnish.ts';
import { roomRow, rowPlaces, type RoomRow } from '../shared/room-row.ts';
import type { Rooms } from './rooms.ts';
import { abstains } from './wardrobe.ts';

/** Meshes and motion of everybody, shared with the people on the street: `meshes[person][level]`, `base[person]` = where their motion begins. */
export interface PeopleStock { assets: PeopleAssets; anim: pc.StorageBuffer; meshes: pc.Mesh[][]; base: number[]; pictures: pc.Texture }

/** Somebody from the street on their way through a door: place in the crowd, body, level of detail, clothes and size; where they are and were in the last frame (with yaw), and whether their pose of then is unknown; the shop, how much of them is still seen, and what they carry. */
export interface Visitor { slot: number; person: number; lod: number; look: number; scale: number; now: ArrayLike<number>; was: ArrayLike<number>; fresh: boolean; shop: number; fade: number; box: { x: number; y: number; z: number; yaw: number; w: number; h: number; d: number; tint: number } | null }

const MAX = 110, WORDS = 28, MIRROR = 1 << 12, DOUBLE = 1 << 13, PULSE = 1 << 19, /** in `kind` of a record */ VISITOR = 1 << 10, FRESH = 1 << 11, /** the room around them stands there itself (solids.ts) */ SOLID = 1 << 12, /** an escalator carries them; both: they walk */ RISES = 1 << 13, SINKS = 1 << 14;
/** What people do in each kind of place, first choice most often. */
const MOVES: Record<string, string[]> = {
  stand: ['idle_1', 'idle_2', 'arms_folded', 'idle_3', 'phone_text', 'queue_1'], browse: ['idle_2', 'wait', 'idle_3', 'idle_1', 'phone_text'], queue: ['queue_1', 'queue_2', 'phone_text', 'arms_folded', 'wait'], talk: ['talk_1', 'talk_2', 'laugh', 'talk_1'],
  sit: ['sit', 'sit_talk', 'sit'], table: ['sit_table', 'sit_talk', 'sit_table'], stool: ['sit_high'], drink: ['drink', 'talk_2', 'laugh', 'drink', 'talk_1'], dance: ['dance_1', 'dance_2', 'dance_3'], counter: ['work_counter', 'idle_1', 'work_counter', 'queue_2'], work: ['work_counter', 'work_counter', 'idle_2'],
  // with the back against something; at a rail, looking out; on the phone; hands on a machine; on the way (`path` of the place)
  lean: ['lean'], look: ['rail', 'arms_folded', 'rail', 'idle_2', 'drink'], phone: ['phone_text', 'phone_text', 'phone_call'], play: ['work_counter'], walk: ['walk_relaxed'],
  // speaks with whoever is behind the counter; waits for the lift, a table or the coffee; looks at a board, a picture, a sign; watches over the room; on a treadmill
  order: ['talk_1', 'queue_1', 'idle_1', 'talk_2'], wait: ['phone_text', 'queue_2', 'idle_2', 'arms_folded'], read: ['idle_2', 'arms_folded', 'wait'], guard: ['idle_1', 'arms_folded', 'idle_2'], run: ['jog'],
};
/** What somebody on a way does where they stop (last number of a place on the way), or while they are carried. */
const STOPS = ['idle_2', 'talk_1', 'phone_text', 'work_counter', 'arms_folded'];
/** Until a movement is there, the nearest one that is. */
const INSTEAD: Record<string, string> = { rail: 'idle_2', sit_table: 'sit', sit_talk: 'sit', work_counter: 'idle_1', dance_1: 'laugh', dance_2: 'talk_2', dance_3: 'drink' };
/** Little ones stay out of these, and so do the older ones. */
const LATE = new Set<ShopType>(['club', 'cocktail', 'pub']), GROWN = new Set<ShopType>([...LATE, 'cannabis', 'liquor', 'gym', 'bureau', 'theatre', 'jewelry', 'gallery']);

interface Seat {
  spot: RoomSpot; shop: number; type: ShopType; /** how many people are there at an hour, 0..1 */ busy: (hour: number) => number; /** guests are fewer by this where several rooms stand behind one front */ thin: number; key: number; x: number; y: number; z: number; yaw: number; at: [number, number, number]; tx: number; tz: number;
  /** their room stands turned round and the front does not, or the other way about */ flip?: boolean;
  person: number; /** who should be here, -1 = nobody */ next: number; fade: number; clip: number; was: number; mix: number; until: number; phase: number; look: number; scale: number;
  /** for whoever walks through: their way, how far beside it, how far along it they are (metres), and which of their walks this is */ way?: Way; side: number; gone: number; turn: number; /** carried by an escalator: 1 up, -1 down */ lift?: number; home?: { x: number; y: number; z: number; tx: number; tz: number };
}
/** A way through a room: places (metres along the front, height, behind the glass) and when somebody gets there, in seconds. `how`: 0 = walks from there on, 1 = is carried, 2 and more = stands there and does STOPS[how - 2]. */
interface Way { at: number[][]; t: number[]; how: number[]; long: number[]; /** the escalator that carries them there */ on: (Ride | null)[]; /** which of three steps they take */ lane: number; /** seconds from the end of one walk to the beginning of the next */ rest: number; /** how many are on it one after the other */ many: number; /** the first of those who walk together: whether they come goes by it */ key: number; /** a place along the front as a place in the room: times, plus, and the width after which the hall repeats */ room: [number, number, number]; /** ends of the front behind which walls hide everything */ ends: [number, number] | null }
function wayOf(path: readonly number[][], key: number, room: Way['room'] = [1, 0, 0], ends: Way['ends'] = null, rides: readonly Ride[] = [], lane = 0): Way {
  const at: number[][] = [], t: number[] = [], how: number[] = [], long: number[] = [], on: (Ride | null)[] = [], close = (a: readonly number[], b: readonly number[]) => Math.abs(a[0]! - b[0]!) + Math.abs(a[1]! - b[1]!) + Math.abs(a[2]! - b[2]!) < 0.3; let speed = 1.2, now = 0, far = 0, longest = 0;
  path.forEach((p, i) => {
    const ride = i ? rides.find((r) => { const low = r.at, high = topOf(r); return r.up > 0 ? close(path[i - 1]!, low) && close(p, high) : close(path[i - 1]!, high) && close(p, low); }) : undefined;
    if (ride) { how.push(1); on.push(ride); now += rideLength(ride.rise) / RIDE.speed; } else if (i) { on.push(null); const a = path[i - 1]!, flat = Math.hypot(p[0]! - a[0]!, p[2]! - a[2]!), up = p[1]! - a[1]!, l = Math.hypot(flat, up); how.push(speed < 0.8 ? 1 : 0); now += l / (speed < 0.8 ? speed : Math.abs(up) > 0.2 * flat ? 0.62 : speed); far += speed < 0.8 ? 0 : l; }
    at.push([p[0]!, p[1]!, p[2]!]); t.push(now); long.push(far); if (p[3]) speed = p[3]; if (p[4]) { longest = Math.max(longest, p[4]); on.push(null); how.push(2 + (p[5] ?? 0)); now += p[4]; at.push([p[0]!, p[1]!, p[2]!]); t.push(now); long.push(far); }
  });
  return { at, t, how, long, on, lane, rest: 5, many: Math.max(1, longest ? Math.floor(now / (longest + 9)) : Math.round(now / 13)), key, room, ends };
}
/** Upper comb of an escalator, and a place on its way in the room. */
const onRide = (r: Ride, a: number, y: number): [number, number, number] => [r.at[0] + Math.sin(r.yaw) * a, r.at[1] + y, r.at[2] - Math.cos(r.yaw) * a], topOf = (r: Ride): [number, number, number] => onRide(r, rideRun(r.rise), r.rise);
const onWay = (w: Way, s: number): [number, number, number] => { const q = Math.max(0, Math.min(w.t[w.t.length - 1]!, s)); let i = 1; while (i < w.t.length - 1 && w.t[i]! < q) i++; const f = (q - w.t[i - 1]!) / Math.max(1e-3, w.t[i]! - w.t[i - 1]!), a = w.at[i - 1]!, b = w.at[i]!, ride = w.on[i - 1]; if (ride) { const [d, y] = rideAt(ride.rise, rideLength(ride.rise) * (ride.up > 0 ? f : 1 - f)); return onRide(ride, d, y); } return [a[0]! + (b[0]! - a[0]!) * f, a[1]! + (b[1]! - a[1]!) * f, a[2]! + (b[2]! - a[2]!) * f]; };
interface Venue { /** a hall in its true size: seen from all sides */ whole: boolean; seats: Seat[]; /** its escalators: lower comb in the world, where they climb */ rides: { r: Ride; x: number; y: number; z: number; yaw: number; tx: number; tz: number }[]; facts: { size: readonly number[]; lamp: number[]; power: number; layer: number; kind: number }; seen: number; /** how much of its guests is there: changes once and quickly, so that nobody stands behind the glass as a pattern of dots */ here: number }


export class Guests {
  /** Light and distance of the people inside, one pixel for every pixel of the picture. */ texture!: pc.Texture;
  /** Of those at a door where nobody is in front of them: colour and kind; direction and motion (`visitA` and `visitB` in rooms.wgsl). */ private worn!: [pc.Texture, pc.Texture];
  /** Tell the walls about new textures. */ onTexture: ((t: pc.Texture) => void) | null = null; onVisitors: ((a: pc.Texture, b: pc.Texture) => void) | null = null;
  /** Tables, counters and walls of the rooms close by, drawn first (solids.ts). */ solids: { readonly stats: { drawn: number }; has(shop: number): boolean; layout(shop: number): Layout | null | undefined; draw(p: GPURenderPassEncoder): void } | null = null;
  readonly pass: pc.FramePass; stats = { drawn: 0, inside: 0 };
  private readonly buf: pc.StorageBuffer; private readonly f = new Float32Array(MAX * WORDS); private readonly u = new Uint32Array(this.f.buffer);
  private readonly venues = new Map<number, Venue>(); private readonly records: Uint32Array; private readonly floats: Float32Array; private readonly clips = new Map<string, number>(); private runs: { mesh: pc.Mesh; first: number; n: number }[] = []; private visitors: Visitor[] = []; private skins: readonly [pc.StorageBuffer, pc.StorageBuffer] | null = null; /** where in the buffer those at a door begin */ private door = 0; private cartons = 0; private rides: { at: number; rise: number; steps: number }[] = []; private readonly models = new Map<number, { buffer: GPUBuffer; solid: number; glass: number }>();
  private pipes: GPURenderPipeline[] | null = null; private groupWith: ((skin: pc.StorageBuffer, before: pc.StorageBuffer) => GPUBindGroup) | null = null; /** One for each of the two buffers that the crowd's poses alternate between. */ private readonly groups = new Map<pc.StorageBuffer, GPUBindGroup>(); private clean = false; private free = false; private hour = -1; private tick = 0; private rested = 0; private depth: () => pc.Texture;

  constructor(private readonly device: pc.GraphicsDevice, private readonly frame: pc.StorageBuffer, private readonly stock: PeopleStock, private readonly rooms: Rooms, private readonly placed: readonly PlacedShop[], private readonly lobbies: readonly Lobby[], records: ArrayBuffer, depth: () => pc.Texture) {
    this.records = new Uint32Array(records); this.floats = new Float32Array(records); this.depth = depth; this.buf = storage(device, MAX * WORDS * 4); this.resize(4, 4);
    stock.assets.clips.forEach((c, i) => this.clips.set(c.name, i));
    const self = this; this.pass = new (class extends pc.FramePass { override execute(): void { self.draw(); } })(device); this.pass.name = 'Guests'; later(() => { void this.build(); }, 2);
  }

  resize(w: number, h: number): void {
    if (this.texture && this.texture.width === w && this.texture.height === h) return; const old = this.texture ? [this.texture, ...this.worn] : [], make = (name: string, format: number) => tex2D(this.device, name, w, h, format, { filter: false });
    this.texture = make('guests', pc.PIXELFORMAT_RGBA16F); this.worn = [make('visitA', pc.PIXELFORMAT_RGBA8), make('visitB', pc.PIXELFORMAT_RGBA16F)]; this.clean = this.free = false; this.onTexture?.(this.texture); this.onVisitors?.(...this.worn); for (const t of old) t.destroy();
  }

  private async build(): Promise<void> {
    const g = (this.device as unknown as { wgpu: GPUDevice }).wgpu, names = ['frame', 'guests', 'anim', 'peopleTex', 'peopleTexSampler', 'interiors', 'interiorsSampler', 'palette', 'palettePrev', 'wearTex', 'wearTexSampler', 'paintTex'];
    const code = `const BONES: u32 = ${this.stock.assets.bones}u;\n${bare(assemble(guestSrc)).replace(/^var(<[^>]*>)?\s+(\w+)\s*:/gm, (m, q: string | undefined, n: string) => (names.includes(n) ? `@group(0) @binding(${names.indexOf(n)}) var${q ?? ''} ${n}:` : m))}`;
    const module = g.createShaderModule({ label: 'Guests', code }), S = GPUShaderStage, both = S.VERTEX | S.FRAGMENT, read = { type: 'read-only-storage' } as const, pic = { sampleType: 'float', viewDimension: '2d-array' } as const;
    const layout = g.createBindGroupLayout({ entries: [{ binding: 0, visibility: both, buffer: read }, { binding: 1, visibility: both, buffer: read }, { binding: 2, visibility: S.VERTEX, buffer: read }, { binding: 3, visibility: S.FRAGMENT, texture: pic }, { binding: 4, visibility: S.FRAGMENT, sampler: {} }, { binding: 5, visibility: S.FRAGMENT, texture: pic }, { binding: 6, visibility: S.FRAGMENT, sampler: {} }, { binding: 7, visibility: S.VERTEX, buffer: read }, { binding: 8, visibility: S.VERTEX, buffer: read }, { binding: 9, visibility: S.FRAGMENT, texture: pic }, { binding: 10, visibility: S.FRAGMENT, sampler: {} }, { binding: 11, visibility: S.FRAGMENT, texture: {} }] });
    const raw = (b: pc.StorageBuffer) => ({ buffer: (b as unknown as { impl: { buffer: GPUBuffer } }).impl.buffer }), view = (t: pc.Texture) => (t as unknown as { impl: { gpuTexture: GPUTexture } }).impl.gpuTexture.createView({ dimension: '2d-array' }), smooth = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;
    this.groupWith = (skin, before) => g.createBindGroup({ layout, entries: [{ binding: 0, resource: raw(this.frame) }, { binding: 1, resource: raw(this.buf) }, { binding: 2, resource: raw(this.stock.anim) }, { binding: 3, resource: view(this.stock.pictures) }, { binding: 4, resource: g.createSampler({ ...smooth, addressModeU: 'repeat', addressModeV: 'repeat', maxAnisotropy: 4 }) }, { binding: 5, resource: view(this.rooms.far) }, { binding: 6, resource: g.createSampler(smooth) }, { binding: 7, resource: raw(skin) }, { binding: 8, resource: raw(before) }, { binding: 9, resource: view(this.stock.assets.wardrobe!.tex) }, { binding: 10, resource: g.createSampler({ ...smooth, addressModeU: 'repeat', addressModeV: 'repeat' }) }, { binding: 11, resource: (this.stock.assets.wardrobe!.paint as unknown as { impl: { gpuTexture: GPUTexture } }).impl.gpuTexture.createView() }] });
    const targets = [{ format: 'rgba16float' }] as GPUColorTargetState[], worn = [{ format: 'rgba8unorm' }, { format: 'rgba16float' }] as GPUColorTargetState[], same = { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'equal' } as const, pl = g.createPipelineLayout({ bindGroupLayouts: [layout] }), depthStencil = { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } as const;
    const vertex = [{ arrayStride: 32, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'snorm8x4' }, { shaderLocation: 2, offset: 16, format: 'float32x2' }, { shaderLocation: 3, offset: 24, format: 'uint8x4' }, { shaderLocation: 4, offset: 28, format: 'unorm8x4' }] }] as GPUVertexBufferLayout[];
    const rail = [{ arrayStride: 28, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'snorm8x4' }, { shaderLocation: 2, offset: 16, format: 'float32x2' }, { shaderLocation: 3, offset: 24, format: 'uint32' }] }] as GPUVertexBufferLayout[];
    try {
      this.pipes = await Promise.all([
        g.createRenderPipelineAsync({ label: 'Guests', layout: pl, vertex: { module, entryPoint: 'body', buffers: vertex }, fragment: { module, entryPoint: 'light', targets }, primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil }),
        g.createRenderPipelineAsync({ label: 'GuestShade', layout: pl, vertex: { module, entryPoint: 'floorQuad' }, fragment: { module, entryPoint: 'floorDark', targets }, primitive: { topology: 'triangle-list' }, depthStencil }),
        g.createRenderPipelineAsync({ label: 'GuestCartons', layout: pl, vertex: { module, entryPoint: 'carton' }, fragment: { module, entryPoint: 'card', targets }, primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil }),
        g.createRenderPipelineAsync({ label: 'Visitors', layout: pl, vertex: { module, entryPoint: 'body', buffers: vertex }, fragment: { module, entryPoint: 'wear', targets: worn }, primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: same }),
        g.createRenderPipelineAsync({ label: 'VisitorCartons', layout: pl, vertex: { module, entryPoint: 'carton' }, fragment: { module, entryPoint: 'wearCard', targets: worn }, primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: same }),
        g.createRenderPipelineAsync({ label: 'GuestShadeOnThings', layout: pl, vertex: { module, entryPoint: 'floorQuadSolid' }, fragment: { module, entryPoint: 'floorDim', targets: [{ format: 'rgba16float', blend: { color: { srcFactor: 'zero', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } }] }, primitive: { topology: 'triangle-list' }, depthStencil: { ...depthStencil, depthWriteEnabled: false } }),
        g.createRenderPipelineAsync({ label: 'Escalators', layout: pl, vertex: { module, entryPoint: 'ride', buffers: rail }, fragment: { module, entryPoint: 'rideLight', targets }, primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil }),
        g.createRenderPipelineAsync({ label: 'EscalatorSteps', layout: pl, vertex: { module, entryPoint: 'rideStep' }, fragment: { module, entryPoint: 'rideLight', targets }, primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil }),
        g.createRenderPipelineAsync({ label: 'EscalatorGlass', layout: pl, vertex: { module, entryPoint: 'ride', buffers: rail }, fragment: { module, entryPoint: 'rideGlass', targets: [{ format: 'rgba16float', blend: { color: { srcFactor: 'zero', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } }] }, primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: { ...depthStencil, depthWriteEnabled: false } }),
      ]);
    } catch (err) { console.warn('the people inside the shops were left out:', err); }
  }

  /** A shop, or a lobby behind the last shop: which room it has, where its left end is, and where a place in that room comes to lie along the front. The same rules as `shopRoom` in front.wgsl and `lobbyRoom` in lobby.wgsl, the other way round. */
  private venue(i: number): { room: string; type: ShopType; seed: number; x: number; /** height of its floor */ y: number; z: number; tx: number; tz: number; W: number; busy: Seat['busy']; along: (x: number, R: RoomFacts['room']) => number[]; /** the rooms side by side behind this front, in the order of `along`: how much each is pulled, where its left wall is, whether it stands mirrored; null = there is only one */ row: (R: RoomFacts['room']) => { wide: number; start: number; turned: boolean }[] | null } {
    const o = (i * SHOP_BYTES) / 4, kind = this.records[o + 4]!, q = (this.records[o + 14]! >>> 24) / 255, W = this.floats[o + 1]! - this.floats[o]!, mirror = (kind & MIRROR) !== 0, l = this.lobbies[i - this.placed.length];
    const beside = (R: RoomFacts['room'], cut: number): RoomRow | null => roomRow(W, R[0], this.floats[o + 2]!, this.floats[o + 3]!, cut), listed = (r: RoomRow | null) => r && r.mirrored.map((m, k) => ({ wide: r.wide, start: r.first + k * r.pace, turned: m !== mirror }));
    if (l) { const w = wallOf(l), room = l.room!, facts = this.rooms.factsOf(room), open = facts?.open === true, row = (R: RoomFacts['room']): RoomRow | null => (open || facts?.whole ? null : beside(R, 0)); return { room, type: lifeOf(room).like, seed: l.seed, x: w.x + w.tx * l.u0, y: floorOf(l), z: w.z + w.tz * l.u0, tx: w.tx, tz: w.tz, W, busy: (h) => lobbyBusy(room, h), along: (x, R) => lobbyPlaces(l, R, open, q, mirror, x, row(R)), row: (R) => listed(row(R)) }; }
    const p = this.placed[i]!, F = frontOf(p.b, p.s), rowOf = (R: RoomFacts['room']): RoomRow | null => beside(R, kind & DOUBLE ? q * W : 0);
    return { row: (R) => listed(rowOf(R)), room: roomNameOf(p), type: shopType(p.s), seed: shopSeed(p.s), x: F.x - (F.tx * W) / 2, y: SHOP_FLOOR, z: F.z - (F.tz * W) / 2, tx: F.tx, tz: F.tz, W, busy: (h) => busyness(p.s, h), along: (at, R) => {
      const row = rowOf(R); if (row) return rowPlaces(row, R[0], mirror, at); const rx = mirror ? R[0] - at : at; if (!(kind & DOUBLE)) return [W > R[0] ? (rx * W) / R[0] : rx - (R[0] - W) * q]; const cut = q * W, a = rx / Math.min(R[0] / cut, 1), b = W - (R[0] - rx) / Math.min(R[0] / (W - cut), 1); return a < cut - 0.35 ? [a] : b > cut + 0.35 ? [b] : [];
    } };
  }
  private open(i: number): Venue {
    const o = (i * SHOP_BYTES) / 4, kind = this.records[o + 4]!, p = this.venue(i), facts = this.rooms.factsOf(p.room), R = facts?.room ?? [6, 3.3, 7], seats_: Seat[] = [], laid = this.solids?.layout(i), nx = -p.tz, nz = p.tx, mx = kind & MIRROR ? -1 : 1, whole = facts?.whole === true, thin = 1 / Math.sqrt(Math.max(1, laid?.row ? laid.halves.length : laid ? 1 : p.row(R)?.length ?? 1)), seat = (spot: RoomSpot, more: Pick<Seat, 'key' | 'x' | 'y' | 'z' | 'yaw' | 'at' | 'phase' | 'scale'> & Partial<Seat>): void => void seats_.push({ spot, shop: i, type: p.type, busy: p.busy, thin, tx: p.tx, tz: p.tz, person: -1, next: -1, fade: 0, clip: 0, was: 0, mix: 1, until: 0, look: 0, side: 0, gone: 0, turn: -1, ...more });
    // the house goes along the front like this: metres in the room times m[0], plus m[1]; of a long hall the piece behind the doors
    const door = this.floats[o + 2]!, turned = (kind & MIRROR) !== 0, row = laid ? null : p.row(R), mirrors = laid ? laid.halves.map((h) => h.mirror) : row?.map((r) => r.turned), copies = laid ? laid.halves.map((h) => [h.wide, h.shift] as const) : row ? row.map((r) => [r.wide, r.start] as const) : p.along(turned ? R[0] - 0.01 : 0.01, R).map((a) => [facts?.open || whole ? 1 : Math.max(1, p.W / R[0]), a] as const), main = copies.find(([w, a]) => (door > 0 ? door : p.W / 2) < a + w * R[0]) ?? copies[0] ?? [1, 0], round = mirrors?.[copies.indexOf(main)] ?? turned, m = whole ? [1, 0] as const : round ? [-main[0], main[1] + main[0] * R[0]] as const : main;
    const put = ([w, a]: readonly [number, number]): Ride[] => (facts?.rides ?? []).map((r) => ({ ...r, at: [w * r.at[0] + a, r.at[1], r.at[2]], yaw: w < 0 ? -r.yaw : r.yaw })), rides = put(m), all = facts?.open ? copies.flatMap(([w, a]) => put(turned ? [-w, a + w * R[0]] : [w, a])).filter((r) => r.at[0] > -2 && r.at[0] < p.W + 2) : rides; // a hall that goes on and on has them in every copy
    (facts?.spots ?? []).forEach((spot, k) => {
      if (spot.path) { // several at a time on a long way, some of them in pairs; they come and go through the doors of this front
        const path = spot.path.map((q) => [q[0]! < -50 ? (m[0] < 0 ? p.W + 5 : -5) : q[0]! > 50 ? (m[0] < 0 ? -5 : p.W + 5) : !whole && q[2]! < 0.5 && door > 0 ? door : m[0] * q[0]! + m[1], ...q.slice(1)]), back: Way['room'] = [1 / m[0], -m[1] / m[0], facts?.open ? R[0] : 0], ends: Way['ends'] = whole || facts?.open ? null : row || laid?.row ? [Math.max(0, main[1]), Math.min(p.W, main[1] + main[0] * R[0])] : [0, p.W], n = wayOf(path, 0, back, null, rides).many;
        for (let c = 0; c < n; c++) { const key = (p.seed ^ Math.imul(k * 64 + c + 1, 0x9e3779b9)) >>> 0, rnd = (salt: number) => shopRand(key, salt), stops = spot.path.some((q) => q[4]), pair = !spot.staff && rnd(1) < (stops ? 0.25 : 0.4), phase = (c + (stops ? 0.15 : 0.6) * rnd(2)) / n; for (const side of pair ? [-0.31, 0.31] : [0.2 * (rnd(3) - 0.5)]) seat(spot, { key: (key + (side > 0.3 ? 77 : 0)) >>> 0, x: 0, y: 0, z: 0, yaw: 0, at: [0, 0, 0], phase, scale: 0.97 + 0.06 * rnd(side > 0.3 ? 5 : 4), way: wayOf(path, key, back, ends, rides, k % 3), side, flip: !whole && round !== turned }); } return;
      }
      if (spot.kind === 'stool' && !this.clips.has('sit_high')) return; const loose = /stand|browse|talk|drink|dance|phone|wait|read/.test(spot.kind) ? 1 : 0;
      const found = laid && !whole ? seats(laid, spot.x, spot.z, spot.y ?? 0, /^(sit|table|stool)$/.test(spot.kind)) : null;
      (whole ? [spot.x] : found ? found.map((q) => q.u) : p.along(spot.x, R)).forEach((at, copy) => {
        const n = k + 40 * copy, rnd = (salt: number) => shopRand(p.seed, 900 + n * 7 + salt); if (at < 0.3 || at > p.W - 0.3) return;
        const x = at + (rnd(0) - 0.5) * 0.14 * loose, z = spot.z + (rnd(1) - 0.5) * 0.14 * loose, yaw = spot.yaw + (rnd(2) - 0.5) * 0.5 * loose, way = found || row ? ((found ? found[copy]!.mirror : row![copy]!.turned) ? -1 : 1) : mx, dx = p.tx * way * Math.sin(yaw) + nx * Math.cos(yaw), dz = p.tz * way * Math.sin(yaw) + nz * Math.cos(yaw), y = p.y + (spot.y ?? 0);
        seat(spot, { key: (p.seed ^ Math.imul(n + 1, 0x9e3779b9)) >>> 0, x: p.x + p.tx * x - nx * z, y, z: p.z + p.tz * x - nz * z, yaw: Math.atan2(-dx, -dz), at: [spot.x, spot.y ?? 0, z], flip: way < 0 !== turned, phase: rnd(3), scale: (MOVES[spot.kind] ?? MOVES.stand!).some((m) => /^(sit|work_counter|lean)/.test(m)) ? 1 : 0.96 + 0.08 * rnd(4) }); // whoever touches furniture has their true size
      });
    });
    return { whole, seats: seats_, rides: all.map((r) => { const [x, y, z] = r.at, dx = Math.sin(r.yaw), dz = -Math.cos(r.yaw); return { r, x: p.x + p.tx * x + p.tz * z, y: p.y + y, z: p.z + p.tz * x - p.tx * z, yaw: Math.atan2(-(p.tx * dx + p.tz * dz), -(p.tz * dx - p.tx * dz)), tx: p.tx, tz: p.tz }; }), seen: 0, here: 0, facts: { size: R, lamp: facts?.lamp ?? [0.3, 0.25, 0.2], power: 0.6 + (0.8 * ((this.records[o + 6]! >>> 16) & 255)) / 255, layer: kind & 255, kind: (kind & 255) | (kind & MIRROR ? 256 : 0) | (kind & PULSE ? 512 : 0) | ((this.records[o + 5]! & 7) << 16) } };
  }

  /** Who is at a spot at this hour, -1 = nobody. People stay for about half an hour, everybody comes and goes at their own time. */
  private who(s: Seat, hour: number, day: number): number {
    const w_ = s.spot.when; if (w_ && !w_.some((a, i) => !(i & 1) && ((hour >= a && hour < w_[i + 1]!) || hour + 24 < w_[i + 1]!))) return -1;
    const busy = s.busy(hour), turn = s.way ? s.turn : Math.floor((day * 24 + hour) * 1.7 + (s.key & 255) / 255), r = shopRand(s.way ? s.way.key : s.key, turn & 0xffff); if (busy <= 0) return -1;
    const p = s.spot.staff ? 0.75 + 0.4 * busy : (s.type === 'club' ? 1.15 : LATE.has(s.type) ? 1.05 : 0.9) * busy * s.thin; if (r > p) return -1;
    const A = this.stock.assets.people, taken = new Set(this.venues.get(s.shop)?.seats.filter((q) => q !== s && q.next >= 0).map((q) => q.next)), w = A.map((q, k) => (taken.has(k) ? 0.02 : 1) * this.fits(q, s, hour)); let sum = 0; for (const v of w) sum += v; if (sum <= 0) return -1;
    let t = shopRand(s.key, (turn & 0xffff) + 0x10000) * sum; for (let k = 0; k < w.length; k++) { t -= w[k]!; if (t <= 0) return k; } return -1;
  }
  private fits(p: PersonModel, s: Seat, hour: number): number {
    if ((BARS.has(s.type) || LIQUOR.has(s.type)) && abstains(p)) return 0; const has = (t: string) => p.tags.includes(t), role = s.spot.role; if (role && has(role)) return 40; if (has('staff') || has('bare')) return 0; if (has('child')) return s.spot.staff || GROWN.has(s.type) || hour > 21 || hour < 7 || !/table|sit|stand|queue|browse|walk|play|read|order|wait/.test(s.spot.kind) ? 0 : s.type === 'sweets' ? 0.8 : 0.22;
    let w = has('beanie') ? 0.04 : has('winter') ? 0.3 : 1; if (has('worker')) w *= s.spot.staff ? 0 : 0.15; if (has('older')) w *= s.type === 'club' ? 0 : s.type === 'cocktail' ? 0.4 : 1; if (has('sport') || has('hoodie')) w *= s.type === 'gym' ? 12 : s.type === 'cocktail' || s.type === 'club' || s.type === 'theatre' ? 0 : s.type === 'pub' ? 0.3 : 0.8;
    if (has('party')) w *= (hour > 18.5 || hour < 5) && (LATE.has(s.type) || /bistro|italian|hotel|theatre/.test(s.type)) ? 6 : 0; /* evening clothes only in the evening */ if (has('business')) w *= s.type === 'club' || s.type === 'gym' ? 0.15 : /bank|bureau|hotel|cocktail|jewelry|bistro/.test(s.type) ? 1.6 : s.spot.staff ? 0.2 : 0.7; return has('rare') ? w * 0.35 : w; // (an unusual figure stays unusual)
  }
  private move(s: Seat, n: number): number {
    const l = MOVES[s.spot.kind] ?? MOVES.stand!, child = this.stock.assets.people[s.person]?.tags.includes('child'); let name = l[Math.floor(shopRand(s.key, 0x20000 + n) * l.length)]!; if (child && /drink|laugh/.test(name)) name = 'idle_1'; if (!this.clips.has(name)) name = INSTEAD[name] ?? 'idle_1'; return this.clips.get(name) ?? 0;
  }

  private inView(s: Seat, planes: Float32Array): boolean { for (let p = 0; p < 20; p += 4) if (planes[p]! * s.x + planes[p + 1]! * (s.y + 0.9) + planes[p + 2]! * s.z + planes[p + 3]! < -1.2) return false; return true; }
  /** Moves somebody who walks through a hall; false while nobody is on the way. */
  private walk(s: Seat, shop: number, time: number, dt: number, hour: number, day: number): boolean {
    const w = s.way!, total = w.t[w.t.length - 1]!, round = total + w.rest, lap = time / round + s.phase, turn = Math.floor(lap), q = (lap - turn) * round; if (turn !== s.turn) { s.turn = turn; s.person = s.next = -1; s.person = s.next = this.who(s, hour, day); s.look = (s.key ^ Math.imul(s.person + 7 + turn * 31, 0x85ebca6b)) >>> 0; s.clip = s.was = this.gait(s); s.mix = 1; } if (s.person < 0 || q >= total) return false;
    let i = 1; while (i < w.t.length - 1 && w.t[i]! < q) i++; const how = w.how[i - 1]!, n = how ? this.clips.get(how > 1 ? STOPS[how - 2] ?? 'idle_2' : s.key & 3 ? 'idle_2' : 'phone_text') ?? 0 : this.gait(s); if (n !== s.clip) { s.was = s.clip; s.clip = n; s.mix = 0; } s.mix = Math.min(1, s.mix + dt / 0.5); s.gone = w.long[i - 1]! + (w.long[i]! - w.long[i - 1]!) * ((q - w.t[i - 1]!) / Math.max(1e-3, w.t[i]! - w.t[i - 1]!)); s.fade = Math.min(1, q / 0.6, (total - q) / 0.6);
    // corners are cut a little; whoever stops looks where they were going and turns before they leave; on an escalator there is room for one
    const a = onWay(w, q - 0.35), b = onWay(w, q + 0.35), m = onWay(w, q); let dx = b[0] - a[0], dz = b[2] - a[2];
    if (how > 1) { const to = (k: number): number => { const e = w.at[k]!, f = w.at[k - 1]!; return Math.atan2(e[0]! - f[0]!, e[2]! - f[2]!); }, h0 = i > 1 ? to(i - 1) : to(i + 1), h1 = i + 1 < w.at.length ? to(i + 1) : h0, u = Math.max(0, Math.min(1, 1 - (w.t[i]! - q) / 0.9)), h = h0 + Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)) * u * u * (3 - 2 * u); dx = Math.sin(h); dz = Math.cos(h); }
    const ride = w.on[i - 1] ?? null, l = Math.hypot(dx, dz) || 1, side = how !== 1 ? s.side : !ride ? 0.6 * s.side : Math.abs(s.side) > 0.3 ? 0.76 * s.side : 0.6 * s.side - 0.2; /* alone one keeps to the right */ let c0 = (a[0] + b[0] + 2 * m[0]) / 4, y = (a[1] + b[1] + 2 * m[1]) / 4, c2 = (a[2] + b[2] + 2 * m[2]) / 4; s.lift = ride ? ride.up : 0; if (ride) { const [d, h] = rideStand(ride, q - w.t[i - 1]!, time, w.lane, 3); [c0, y, c2] = onRide(ride, d, h); } // in the middle of a step
    const x = c0 - (dz / l) * side, z = c2 + (dx / l) * side, p = (s.home ??= this.venue(shop)), wx = p.tx * dx + p.tz * dz, wz = p.tz * dx - p.tx * dz, [k, c, wide] = w.room, r = k * x + c;
    if (w.ends) s.fade = Math.min(s.fade, (x - w.ends[0] - 0.15) / 0.4, (w.ends[1] - 0.15 - x) / 0.4); if (s.fade <= 0) return false;
    s.at[0] = wide ? r - Math.floor(r / wide) * wide : r; s.at[1] = y; s.at[2] = z; s.x = p.x + p.tx * x + p.tz * z; s.y = p.y + y; s.z = p.z + p.tz * x - p.tx * z; s.yaw = Math.atan2(-wx, -wz); return true;
  }
  private gait(s: Seat): number { const t = this.stock.assets.people[s.person]?.tags ?? [], l = t.includes('child') ? ['walk_relaxed'] : t.includes('female') ? ['walk_feminine', 'walk_relaxed'] : ['walk_masculine', 'walk_relaxed'], n = l.find((c) => this.clips.has(c)); return this.clips.get(n ?? 'idle_1') ?? 0; }

  /** Who comes in or goes out in this frame, and the poses of the crowd, now and in the last frame. */
  visit(l: Visitor[], skins: readonly [pc.StorageBuffer, pc.StorageBuffer]): void { this.visitors = l; this.skins = skins; }
  /** A point in front of or behind the front of shop i, as a point of its room: `shopRoom` in front.wgsl. turned = that room stands mirrored. */
  private inRoom(i: number, size: readonly number[], x: number, y: number, z: number, to: number): { tx: number; tz: number; turned: boolean } {
    const p = this.placed[i]!, F = frontOf(p.b, p.s), o = (i * SHOP_BYTES) / 4, kind = this.records[o + 4]!, q = (this.records[o + 14]! >>> 24) / 255, W = this.floats[o + 1]! - this.floats[o]!, R = size[0]!, u = (x - F.x) * F.tx + (z - F.z) * F.tz + W / 2, cut = q * W, row = roomRow(W, R, this.floats[o + 2]!, this.floats[o + 3]!, kind & DOUBLE ? cut : 0); let r: number, turned = (kind & MIRROR) !== 0;
    if (row) { const k = Math.min(Math.max(Math.floor((u - row.first) / row.pace), 0), row.n - 1); r = (u - row.first - k * row.pace) / row.wide; turned = turned !== row.mirrored[k]; }
    else if (kind & DOUBLE) r = u > cut ? R - (W - u) * Math.min(R / (W - cut), 1) : u * Math.min(R / cut, 1); else r = W > R ? (u * R) / W : u + (R - W) * q; this.f[to] = turned ? R - r : r; this.f[to + 1] = y - SHOP_FLOOR; this.f[to + 2] = -((x - F.x) * F.nx + (z - F.z) * F.nz); return { tx: F.tx, tz: F.tz, turned };
  }

  /** `real`: seconds in which they come in as the visitor gets near, however slowly time goes for themselves. */
  update(cam: { x: number; y: number; z: number }, planes: Float32Array, time: number, dt: number, hour: number, day: number, real = dt): void {
    this.runs = []; this.stats.drawn = 0; this.stats.inside = 0; if (!this.pipes) return; const jump = Math.abs(hour - this.hour) > 0.4 && Math.abs(hour - this.hour) < 23.6; this.hour = hour; this.tick++; this.rested += dt;
    const show: { s: Seat; v: Venue; d: number; alpha: number }[] = [];
    for (const [i, fade] of this.rooms.shown) {
      let v = this.venues.get(i); if (!v) { if (this.solids?.layout(i) === undefined && this.solids) continue; this.venues.set(i, (v = this.open(i))); } const fresh = v.seen < this.tick - 1; v.seen = this.tick; const there = fade > (v.here > 0.5 ? 0.3 : 0.6); v.here = jump || (fresh && fade > 0.9) ? Number(there) : fresh ? 0 : Math.min(1, Math.max(0, v.here + (there ? real : -real) * 2.4));
      const hall = this.lobbies[i - this.placed.length];
      for (const s of v.seats) {
        if (s.way) { if (this.walk(s, i, time, dt, hour, day)) { this.stats.inside++; if (this.inView(s, planes) && !(hall && strays(hall, s.x, s.y, s.z, cam))) show.push({ s, v, d: Math.hypot(s.x - cam.x, s.z - cam.z), alpha: s.fade * fade }); } continue; }
        const dx = s.x - cam.x, dz = s.z - cam.z, d = Math.hypot(dx, dz), seen = (v.whole || dx * -s.tz + dz * s.tx < 0) && this.inView(s, planes) && !(hall && strays(hall, s.x, s.y, s.z, cam));
        if (fresh || jump || (this.tick + s.key) % 40 === 0) s.next = this.who(s, hour, day);
        // out of sight people change at once; in view one at a time, and not often
        if (s.next !== s.person && (fresh || jump || !seen || this.rested > 9)) { if (fresh || jump || !seen || s.person < 0) { if (seen && !fresh && !jump) this.rested = 0; s.person = s.next; s.fade = seen && !fresh && !jump ? 0 : 1; s.look = (s.key ^ Math.imul(s.person + 7, 0x85ebca6b)) >>> 0; s.clip = s.was = this.move(s, 0); s.mix = 1; s.until = time + 8 + 30 * s.phase; } else if ((s.fade -= dt * 1.6) <= 0) { s.person = -1; s.fade = 0; this.rested = 0; } } else if (s.person >= 0 && s.fade < 1) s.fade = Math.min(1, s.fade + dt * 1.6);
        if (s.person < 0) continue; this.stats.inside++; if (!seen || v.here <= 0) continue; if (time > s.until) { const n = this.move(s, Math.floor(time)); if (n !== s.clip) { s.was = s.clip; s.clip = n; s.mix = 0; } s.until = time + 14 + 26 * shopRand(s.key, Math.floor(time)); } s.mix = Math.min(1, s.mix + dt / 0.6); show.push({ s, v, d, alpha: s.fade * v.here });
      }
    }
    if (this.tick % 200 === 0) for (const [i, v] of this.venues) if (v.seen < this.tick - 600) this.venues.delete(i);
    const come = this.visitors, lifts = [...this.rooms.shown].reduce((n, [i]) => n + (this.solids?.has(i) ? (this.venues.get(i)?.rides.length ?? 0) : 0), 0), room = MAX - Math.min(lifts, 40) - come.length - come.filter((v) => v.box).length; if (show.length > room) { show.sort((a, b) => a.d - b.d); show.length = room; }
    // same person and same level together
    const A = this.stock.assets, lod = (d: number, p: number) => Math.min(A.people[p]!.lods.length - 1, d < 6.5 ? 0 : d < 24 ? 1 : 2), key = (q: (typeof show)[number]) => q.s.person * 4 + lod(q.d, q.s.person); show.sort((a, b) => key(a) - key(b)); let last = -1;
    show.forEach((q, n) => {
      const { s, v } = q, o = n * WORDS, f = this.f, u = this.u, P = A.people[s.person]!, set = (clip: number, which: 0 | 1) => { const c = A.clips[clip]!, off = P.clipOffset[clip]!, beat = c.name.startsWith('dance'), t = (s.way && c.stride > 0 ? s.gone / (c.stride * s.scale) : (time * c.fps) / c.frames) + (beat ? Math.floor(s.phase * 4) / 4 : s.phase * 13.7), x = (t - Math.floor(t)) * c.frames, a = Math.min(c.frames - 1, Math.floor(x)), b = c.loop ? (a + 1) % c.frames : Math.min(a + 1, c.frames - 1); u[o + 16 + which] = ((off + a) | ((off + b) << 16)) >>> 0; f[o + 14 + which] = x - a; };
      f[o] = s.x; f[o + 1] = s.y; f[o + 2] = s.z; f[o + 3] = s.yaw; f[o + 4] = s.at[0]; f[o + 5] = s.at[1]; f[o + 6] = s.at[2]; f[o + 7] = q.alpha; f[o + 8] = v.facts.size[0]!; f[o + 9] = v.facts.size[1]!; f[o + 10] = v.facts.size[2]!; f[o + 11] = s.scale; f[o + 12] = s.tx; f[o + 13] = s.tz;
      set(s.clip, 0); set(s.was, 1); u[o + 18] = this.stock.base[s.person]!; u[o + 19] = ((P.layer << 8) | this.stock.assets.wardrobe!.looks.guest(s.person, s.look)) >>> 0; f[o + 20] = v.facts.lamp[0]!; f[o + 21] = v.facts.lamp[1]!; f[o + 22] = v.facts.lamp[2]!; f[o + 23] = 1 - s.mix; u[o + 24] = (v.facts.kind ^ (s.flip ? 256 : 0)) | (this.solids?.has(s.shop) ? SOLID : 0) | (s.lift ? (s.lift > 0 ? RISES : SINKS) : s.way && A.clips[s.clip]!.stride > 0 ? RISES | SINKS : 0); f[o + 25] = v.facts.power; f[o + 26] = 0; f[o + 27] = 0;
      const k = key(q); if (k !== last) { this.runs.push({ mesh: this.stock.meshes[s.person]![k & 3]!, first: n, n: 0 }); last = k; } this.runs[this.runs.length - 1]!.n++;
    });
    // those at a door come after them, then what they carry
    let n = (this.door = show.length); const f = this.f, u = this.u, put = (q: Visitor, x: number, y: number, z: number, yaw: number) => {
      let v = this.venues.get(q.shop); if (!v) this.venues.set(q.shop, (v = this.open(q.shop))); const o = n * WORDS, k = v.facts; f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = yaw; const F = this.inRoom(q.shop, k.size, x, y, z, o + 4); f[o + 7] = q.fade; for (let i = 0; i < 3; i++) { f[o + 8 + i] = k.size[i]!; f[o + 20 + i] = k.lamp[i]!; } f[o + 12] = F.tx; f[o + 13] = F.tz; f[o + 14] = q.was[3]!; for (let i = 0; i < 3; i++) f[o + 15 + i] = [x, y, z][i]! + q.was[i]! - q.now[i]!; u[o + 24] = (k.kind & ~256) | (F.turned ? 256 : 0) | VISITOR | (q.fresh ? FRESH : 0) | (this.solids?.has(q.shop) ? SOLID : 0); f[o + 25] = k.power; n++; return o;
    };
    for (const q of come) { this.runs.push({ mesh: this.stock.meshes[q.person]![q.lod]!, first: n, n: 1 }); const o = put(q, q.now[0]!, q.now[1]!, q.now[2]!, q.now[3]!); f[o + 11] = q.scale; f[o + 23] = f[o + 26] = f[o + 27] = 0; u[o + 18] = q.slot * this.stock.assets.bones * 3; u[o + 19] = q.look; }
    this.stats.drawn = n; for (const q of come) { const b = q.box; if (!b) continue; const o = put(q, b.x, b.y, b.z, b.yaw); f[o + 11] = 1; f[o + 23] = b.d / 2; f[o + 26] = b.w / 2; f[o + 27] = b.h / 2; u[o + 18] = 0; u[o + 19] = b.tint; } this.cartons = n - this.stats.drawn;
    // the escalators of the rooms that stand there as solid things
    this.rides = []; for (const [i, v] of this.venues) { if (v.seen !== this.tick || !v.rides.length || !this.solids?.has(i)) continue; for (const q of v.rides) { if (n >= MAX) break; const o = n * WORDS, k = v.facts, r = q.r, gone = time * RIDE.speed; f[o] = q.x; f[o + 1] = q.y; f[o + 2] = q.z; f[o + 3] = q.yaw; for (let j = 0; j < 3; j++) { f[o + 4 + j] = r.at[j]!; f[o + 8 + j] = k.size[j]!; f[o + 20 + j] = k.lamp[j]!; } f[o + 7] = 1; f[o + 11] = r.rise; f[o + 12] = q.tx; f[o + 13] = q.tz; f[o + 14] = rideTurn(r, time); f[o + 15] = r.up * (gone - 1.3 * Math.floor(gone / 1.3)); f[o + 23] = 0; u[o + 24] = k.kind | (r.up > 0 ? RISES : SINKS); f[o + 25] = k.power; this.rides.push({ at: n++, rise: r.rise, steps: Math.ceil(rideLength(r.rise) / RIDE.pitch) + 2 }); } }
    if (n) upload(this.buf, this.f, 0, n * WORDS);
  }

  /** Mesh of an escalator that climbs so high: what one cannot see through, then its panes. */
  private model(rise: number): { buffer: GPUBuffer; solid: number; glass: number } {
    let m = this.models.get(rise); if (m) return m; const g = (this.device as unknown as { wgpu: GPUDevice }).wgpu, all = rideFaces(rise), clear = all.filter((q) => q.of === 'glass'), list = [...all.filter((q) => q.of !== 'glass'), ...clear], f = new Float32Array(list.length * 6 * 7), b = new Int8Array(f.buffer), u = new Uint32Array(f.buffer); let o = 0;
    for (const q of list) for (const k of [0, 1, 2, 0, 2, 3]) { f.set(q.p[k]!, o); q.n[k]!.forEach((v, j) => { b[(o + 3) * 4 + j] = Math.round(v * 127); }); f.set(q.uv[k]!, o + 4); u[o + 6] = RIDE_STUFF.indexOf(q.of); o += 7; }
    const buffer = g.createBuffer({ label: `Escalator ${rise}`, size: f.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST }); g.queue.writeBuffer(buffer, 0, f); this.models.set(rise, (m = { buffer, solid: (list.length - clear.length) * 6, glass: clear.length * 6 })); return m;
  }
  private draw(): void {
    const things = this.solids?.stats.drawn ?? 0; if (!things && (!this.pipes || !this.runs.length) && this.clean && this.free) return; const rides = things && this.pipes ? this.rides : []; const enc = (this.device as unknown as { getCommandEncoder(): GPUCommandEncoder }).getCommandEncoder(), view = (t: pc.Texture) => (t as unknown as { impl: { gpuTexture: GPUTexture } }).impl.gpuTexture.createView(), depth = this.depth(), fits = depth.width === this.texture.width && depth.height === this.texture.height, zero = { r: 0, g: 0, b: 0, a: 0 }, some = fits && !!this.pipes && this.runs.length > 0, come = some && this.door < this.stats.drawn;
    const skin = this.skins?.[0] ?? this.stock.anim; let group = some || rides.length ? this.groups.get(skin) : undefined; if ((some || rides.length) && !group) this.groups.set(skin, (group = this.groupWith!(skin, this.skins?.[1] ?? skin)));
    const buffer = (b: unknown) => (b as { impl: { buffer: GPUBuffer } }).impl.buffer, bodies = (p: GPURenderPassEncoder, from: number) => { for (const r of this.runs) { if (r.first < from) continue; const ib = r.mesh.indexBuffer[0]!; p.setVertexBuffer(0, buffer(r.mesh.vertexBuffer)); p.setIndexBuffer(buffer(ib), ib.getFormat() === pc.INDEXFORMAT_UINT32 ? 'uint32' : 'uint16'); const m = r.mesh.primitive[0]!; p.drawIndexed(m.count!, r.n, m.base, m.baseVertex ?? 0, r.first); } };
    const p = enc.beginRenderPass({ label: 'Guests', colorAttachments: [{ view: view(this.texture), clearValue: zero, loadOp: 'clear', storeOp: 'store' }], ...(fits ? { depthStencilAttachment: { view: view(depth), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: come ? 'store' : 'discard' } } : {}) }); this.clean = !some && !things; if (fits && things) this.solids!.draw(p);
    if (fits && rides.length) { p.setBindGroup(0, group!); p.setPipeline(this.pipes![6]!); for (const r of rides) { const m = this.model(r.rise); p.setVertexBuffer(0, m.buffer); p.draw(m.solid, 1, 0, r.at); } p.setPipeline(this.pipes![7]!); for (const r of rides) p.draw(r.steps * 18, 1, 0, r.at); }
    if (some) {
      p.setBindGroup(0, group!); p.setPipeline(this.pipes![0]!); bodies(p, 0); if (this.cartons) { p.setPipeline(this.pipes![2]!); p.draw(36, this.cartons, 0, this.stats.drawn); }
      p.setPipeline(this.pipes![1]!); p.draw(6, this.stats.drawn); if (things) { p.setPipeline(this.pipes![5]!); p.draw(6, this.stats.drawn); }
    }
    if (fits && rides.length) { p.setPipeline(this.pipes![8]!); for (const r of rides) { const m = this.model(r.rise); p.setVertexBuffer(0, m.buffer); p.draw(m.glass, 1, m.solid, r.at); } }
    p.end(); if (!come && this.free) return;
    // those at a door once more, where nobody stands in front of them: the street lights them, too
    const w = enc.beginRenderPass({ label: 'Visitors', colorAttachments: this.worn.map((t) => ({ view: view(t), clearValue: zero, loadOp: 'clear', storeOp: 'store' }) as const), ...(come ? { depthStencilAttachment: { view: view(depth), depthReadOnly: true } } : {}) }); this.free = !come;
    if (come) { w.setBindGroup(0, group!); w.setPipeline(this.pipes![3]!); bodies(w, this.door); if (this.cartons) { w.setPipeline(this.pipes![4]!); w.draw(36, this.cartons, 0, this.stats.drawn); } }
    w.end();
  }
}
