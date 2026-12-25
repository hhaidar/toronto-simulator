/**
 * Whoever sits or stands in the cars, buses, streetcars and trains around you: the people of the street, on their seats. Who is where follows from the
 * vehicle (the same rule as `cbWho` in cabin.wgsl, which draws simple shapes in their place farther away), so everybody stays in their seat. Here they
 * decide where to look and what to do with their hands; the pose is worked out on the graphics chip, and they are drawn before everything else into a picture
 * of colour, direction and distance, which the pane shader sets between seats, wheel and dashboard (occupants.wgsl, cabin.wgsl).
 */
import * as pc from 'playcanvas';
import type { PedState, VehicleState } from '../sim/types.ts';
import { ACT, LIGHT } from '../sim/types.ts';
import { looksOf } from '../sim/own.ts';
import type { PeopleStock } from './guests.ts';
import type { Crowd } from './crowd.ts';
import { socketGrip } from './people-assets.ts';
import { type Cabin, type CabinKind, CABINS, cabinIndex, FOLK, WHEEL } from '../models/vehicles/kit/cabins.ts';
import { hash1, hashU3, Passengers, pcg, type Seated, slideOf } from './passengers.ts';
import { later } from '../render/ahead.ts';
import { assemble, bare, storage, tex2D, upload } from '../render/gpu.ts';
import src from '../render/wgsl/occupants.wgsl' with { type: 'text' };

type V3 = readonly [number, number, number];
/** People at once (one full railway coach), and numbers for each, see `Rider` in occupants.wgsl. */ const MAX = 144, WORDS = 48;
/** Metres up to which they are people, in a car and in a hall; the last of them they share with the simple shapes. */ const REACH = [25, 40] as const, SHARE = 8;
/** Metres to the next coarser body, and how many triangles there may be before that comes nearer. */ const LODS = [4.5, 14] as const, MOST = 240000;
/** Instance bits, as in cabin.wgsl. */ const EMPTY = 0x800, FREE = 0x40, DOORS = 0x180, FARE = [0x400, 0x200] as const;
/** Seconds for which somebody waves out of a car. */ const WAVES = 11;
const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x)), smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** `cbCrowd`: how full a bus is at that hour; it changes once an hour, for each at a minute of its own. */
const hourly = (hour: number, seed: number): number => { const s = hash1(seed, 94); return Math.floor(hour + s) - s + 0.5; }, crowded = (h: number, seed: number): number => (0.2 + 0.5 * smooth(5, 7.5, h) * smooth(24.5, 19, h) + 0.4 * Math.exp(-(((h - 8.3) / 1.3) ** 2)) + 0.45 * Math.exp(-(((h - 17.2) / 1.7) ** 2))) * (0.7 + 0.6 * hash1(seed, 92));

interface Seat { cell: number; /** hips */ at: V3; floor: number; door: boolean; /** -1 on the left */ side: number; row: number }
interface Room { c: number; cab: Cabin; hall: boolean; seats: Seat[] }
/** What the hands and the rest do. */ const DO = { Drive: 0, Rest: 1, Talk: 2, Phone: 3, Call: 4, Fold: 5, Sleep: 6 } as const;
const CLIPS = ['sit', '', 'sit_talk', 'phone_text', 'phone_call', 'arms_folded', ''] as const;
/** A movement that follows its aim like something on a soft spring. */ interface Follow { x: number; v: number; to: number }
const follow = (x = 0): Follow => ({ x, v: 0, to: x }), chase = (f: Follow, rate: number, dt: number, damp = 1): number => { const k = Math.min(dt, 0.05); f.v += (rate * rate * (f.to - f.x) - 2 * damp * rate * f.v) * k; return (f.x += f.v * k); };
interface Rider {
  seat: Seat; room: Room; key: number; person: number; look: number; bands?: boolean; stands: boolean; x: number; z: number; face: number; here: boolean; mate: Rider | null; lean0: number;
  yaw: Follow; nod: Follow; tilt: Follow; twist: Follow; wait: number; mood: number; moodLeft: number; now: number; was: number; blend: number; lay: number; left: number; right: number; rnd: number; phase: number;
  /** what a driver does while the car stands: 1 taps on the wheel, 2 drinks; 3: a passenger waves out of the window; for how long already */ deed: number; since: number; tap: number; idle: number;
  /** where the chip keeps the pose and the one before, -1 nowhere; which half is the newer one; when it was last drawn */ pal: number; half: number; seen: number;
}
interface Car { type: number; hour: number; winter: boolean; riders: Rider[]; v: number; yaw: number; ax: number; ay: number; fore: Follow; side: Follow; halt: number; bits: number; frame: number }

export class Occupants {
  readonly pass: pc.FramePass; readonly stats = { drawn: 0, posed: 0, triangles: 0, reach: 0 };
  private readonly rooms: (Room[] | null)[]; private readonly length: number[]; private readonly cars = new Map<number, Car>(); private readonly folk: Passengers;
  private readonly f = new Float32Array(MAX * WORDS); private readonly u = new Uint32Array(this.f.buffer); private readonly shelf = new Float32Array(MAX * WORDS); private readonly keys = new Float64Array(MAX); private readonly buf: pc.StorageBuffer; private readonly pal: pc.StorageBuffer; private readonly build: pc.StorageBuffer;
  private pics!: [pc.Texture, pc.Texture]; private runs: { mesh: pc.Mesh; first: number; n: number }[] = []; private readonly free = Array.from({ length: MAX * 2 }, (_, i) => i); private held: Rider[] = []; private kept: Rider[] = []; private near = 0; private coarse = 1; private readonly border = new Float32Array(2); private n = 0; private holds = false; private clean = false; private failed = false; private frame = 0; private gone = 0;
  private pipes: [GPUComputePipeline, GPURenderPipeline, GPURenderPipeline] | null = null; private groups: (() => [GPUBindGroup, GPUBindGroup]) | null = null; private bound: [GPUBindGroup, GPUBindGroup] | null = null;
  private readonly clip: Map<string, number>; private readonly boarded: { x: number; z: number; person: number; look: number; /** `done` = 2 */ waves: boolean; t: number }[] = []; private time = 0;

  constructor(private readonly device: pc.GraphicsDevice, private readonly frameBuf: pc.StorageBuffer, private readonly stock: PeopleStock, /** ids and lengths of the vehicles, by type */ kinds: { id: string; length: number }[], private readonly obj: { floats: Float32Array; uints: Uint32Array; readonly slots: pc.StorageBuffer; readonly cabs: pc.StorageBuffer; readonly panes: pc.ShaderMaterial[] }, private readonly depth: () => pc.Texture) {
    const A = stock.assets, B = A.bones; this.rooms = kinds.map((k) => roomsOf(k.id)); this.length = kinds.map((k) => k.length); this.clip = new Map(A.clips.map((c, i) => [c.name, i]));
    this.folk = new Passengers(A.people, A.wardrobe!.looks.worn); const known = this.folk.records(); upload(obj.cabs, known, obj.cabs.byteSize - known.byteLength);
    const F = B + 6, data = new Float32Array(A.people.length * F * 4); A.people.forEach((p, i) => { // joints, and the way from bind space to either grip
      for (let b = 0; b < B; b++) data.set(p.bind.slice((b + 1) * 7, (b + 1) * 7 + 3), (i * F + b) * 4);
      ['leftHand', 'rightHand'].forEach((name, k) => { const g = socketGrip(p, name); if (g) for (let r = 0; r < 3; r++) data.set([g[r]!, g[4 + r]!, g[8 + r]!, -(g[r]! * g[3]! + g[4 + r]! * g[7]! + g[8 + r]! * g[11]!)], (i * F + B + k * 3 + r) * 4); });
    });
    this.build = storage(device, data); this.buf = storage(device, MAX * WORDS * 4); this.pal = storage(device, MAX * 4 * B * 48); this.resize(4, 4);
    const self = this; this.pass = new (class extends pc.FramePass { override execute(): void { self.draw(); } })(device); this.pass.name = 'Occupants'; later(() => { void this.make(); }, 2);
  }
  /** Until there is anybody the panes are shown a picture of nobody. */
  static nobody(device: pc.GraphicsDevice, panes: pc.ShaderMaterial[]): void { const a = tex2D(device, 'nobodyA', 1, 1, pc.PIXELFORMAT_RGBA8, { filter: false }), b = tex2D(device, 'nobodyB', 1, 1, pc.PIXELFORMAT_RGBA16U, { filter: false }); for (const m of panes) { m.setParameter('folkA', a); m.setParameter('folkB', b); m.setParameter('folkReach', [0, 0]); } }

  resize(w: number, h: number): void {
    if (this.pics && this.pics[0].width === w && this.pics[0].height === h) return; const old = this.pics as [pc.Texture, pc.Texture] | undefined;
    this.pics = [tex2D(this.device, 'folkA', w, h, pc.PIXELFORMAT_RGBA8, { filter: false }), tex2D(this.device, 'folkB', w, h, pc.PIXELFORMAT_RGBA16U, { filter: false })]; this.clean = false; for (const m of this.obj.panes) { m.setParameter('folkA', this.pics[0]); m.setParameter('folkB', this.pics[1]); } old?.forEach((t) => t.destroy());
  }

  private async make(): Promise<void> {
    const g = (this.device as unknown as { wgpu: GPUDevice }).wgpu, A = this.stock.assets, S = GPUShaderStage, both = S.VERTEX | S.FRAGMENT, read = { type: 'read-only-storage' } as const, pic = { sampleType: 'float', viewDimension: '2d-array' } as const, fist = A.people[0]!.clipOffset[this.clip.get('ride') ?? this.clip.get('sit') ?? 0]!, head = `const BONES: u32 = ${A.bones}u;\nconst FIST: u32 = ${fist | (fist << 16)}u;\n`;
    const code = (names: string[], pose: boolean) => head + bare((pose ? '#define POSE\n' : '') + assemble(src).replace(/^#ifdef POSE$/m, pose ? '#ifndef NEVER' : '#ifdef NEVER')).replace(/^#define.*$/gm, '').replace(/^var(<storage[^>]*>)?\s+(\w+)\s*:.*$/gm, (l, q: string | undefined, n: string) => (names.includes(n) ? l.replace(/^var(<[^>]*>)?/, `@group(0) @binding(${names.indexOf(n)}) var${q ?? ''}`) : ''));
    const pn = ['riders', 'build', 'anim', 'pal'], dn = ['frame', 'insts', 'riders', 'build', 'pal', 'peopleTex', 'peopleTexSampler', 'wearTex', 'wearTexSampler', 'paintTex'];
    const pl = g.createBindGroupLayout({ entries: [0, 1, 2, 3].map((binding) => ({ binding, visibility: S.COMPUTE, buffer: { type: binding < 3 ? 'read-only-storage' : 'storage' } as const })) }), dl = g.createBindGroupLayout({ entries: [...[0, 1, 2, 3].map((binding) => ({ binding, visibility: both, buffer: read })), { binding: 4, visibility: S.VERTEX, buffer: read }, { binding: 5, visibility: S.FRAGMENT, texture: pic }, { binding: 6, visibility: S.FRAGMENT, sampler: {} }, { binding: 7, visibility: S.FRAGMENT, texture: pic }, { binding: 8, visibility: S.FRAGMENT, sampler: {} }, { binding: 9, visibility: S.FRAGMENT, texture: {} }] });
    const raw = (b: pc.StorageBuffer) => ({ buffer: (b as unknown as { impl: { buffer: GPUBuffer } }).impl.buffer }), view = (t: pc.Texture, dimension: GPUTextureViewDimension) => (t as unknown as { impl: { gpuTexture: GPUTexture } }).impl.gpuTexture.createView({ dimension }), smooth = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat' } as const, W = A.wardrobe!;
    this.groups = () => [
      g.createBindGroup({ layout: pl, entries: [this.buf, this.build, this.stock.anim, this.pal].map((b, binding) => ({ binding, resource: raw(b) })) }),
      g.createBindGroup({ layout: dl, entries: [...[this.frameBuf, this.obj.slots, this.buf, this.build, this.pal].map((b, binding) => ({ binding, resource: raw(b) })), { binding: 5, resource: view(this.stock.pictures, '2d-array') }, { binding: 6, resource: g.createSampler({ ...smooth, maxAnisotropy: 4 }) }, { binding: 7, resource: view(W.tex, '2d-array') }, { binding: 8, resource: g.createSampler(smooth) }, { binding: 9, resource: view(W.paint, '2d') }] }),
    ];
    const vertex = [{ arrayStride: 32, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'snorm8x4' }, { shaderLocation: 2, offset: 16, format: 'float32x2' }, { shaderLocation: 3, offset: 24, format: 'uint8x4' }, { shaderLocation: 4, offset: 28, format: 'unorm8x4' }] }] as GPUVertexBufferLayout[];
    const targets = [{ format: 'rgba8unorm' }, { format: 'rgba16uint' }] as GPUColorTargetState[], depthStencil = { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } as const, primitive = { topology: 'triangle-list', cullMode: 'none' } as const;
    try {
      const pm = g.createShaderModule({ label: 'OccupantPose', code: code(pn, true) }), module = g.createShaderModule({ label: 'Occupants', code: code(dn, false) }), layout = g.createPipelineLayout({ bindGroupLayouts: [dl] });
      this.pipes = await Promise.all([
        g.createComputePipelineAsync({ label: 'OccupantPose', layout: g.createPipelineLayout({ bindGroupLayouts: [pl] }), compute: { module: pm, entryPoint: 'pose' } }),
        g.createRenderPipelineAsync({ label: 'Occupants', layout, vertex: { module, entryPoint: 'body', buffers: vertex }, fragment: { module, entryPoint: 'dressed', targets }, primitive, depthStencil }),
        g.createRenderPipelineAsync({ label: 'OccupantThings', layout, vertex: { module, entryPoint: 'held' }, fragment: { module, entryPoint: 'thing', targets }, primitive, depthStencil }),
      ]);
    } catch (err) { this.failed = true; console.warn('the people inside the vehicles stay simple shapes:', err); }
  }

  /** `slotOf`: where the instance of a vehicle is. `dt` = 0 freezes everybody. */
  update(s: VehicleState, slotOf: (i: number) => number, peds: PedState, crowd: Crowd, cam: { x: number; y: number; z: number }, planes: Float32Array, lodScale: number, dt: number, hour: number, season: number): void {
    const winter = season === 3, far = 1 / Math.max(0.7, lodScale); this.frame++; this.time += dt; this.n = 0; this.holds = false; this.runs.length = 0; this.stats.posed = this.stats.triangles = 0; const last = this.held; this.held = this.kept; this.held.length = 0; this.kept = last;
    this.board(peds, crowd); const list: [number, number, number][] = [], O = this.obj; let most = 1; // `near` and `most`: parts of the full distance
    for (let i = 0; i < s.count; i++) {
      const rooms = this.rooms[s.type[i]!]; if (!rooms) continue; const x = s.x[i]!, y = s.y[i]!, z = s.z[i]!, d = Math.hypot(x - cam.x, y - cam.y, z - cam.z); const reach = REACH[rooms[0]!.hall ? 1 : 0]! * far; if (d > reach) continue; const o = slotOf(i) * 16; if (O.uints[o + 13]! & EMPTY) continue;
      const R = this.length[s.type[i]!]! / 2 + 0.6; let out = false; for (let p = 0; p < 20; p += 4) if (planes[p]! * x + planes[p + 1]! * (y + 1.6) + planes[p + 2]! * z + planes[p + 3]! < -R) { out = true; break; } if (!out) list.push([d / reach, i, d]);
    }
    list.sort((a, b) => a[0] - b[0]);
    for (const [part, i, d] of list) {
      const slot = slotOf(i), id = looksOf(s.id[i]!), rooms = this.rooms[s.type[i]!]!, bits = O.uints[slot * 16 + 13]!, seed = Math.floor(O.floats[slot * 16 + 14]! * 16777216) >>> 0; let car = this.cars.get(id);
      if (!car || car.type !== s.type[i] || car.winter !== winter || (rooms[0]!.hall && car.hour !== hourly(hour, seed))) this.cars.set(id, (car = this.fill(s.type[i]!, seed, bits, hour, winter, s.speed[i]!, s.yaw[i]!, car)));
      if (car.frame !== this.frame - 1) { car.v = s.speed[i]!; car.yaw = s.yaw[i]!; car.ax = car.ay = 0; } car.frame = this.frame; this.ride(car, s, i, bits, dt);
      const share = clamp((d / part * this.near - d) / SHARE, 0, 1); if (this.n + car.riders.length > MAX) { most = part; break; } if (share <= 0) continue;
      const yaw = s.yaw[i]!, cy = Math.cos(yaw), sy = Math.sin(yaw), steer = s.steer[i]!;
      for (const r of car.riders) {
        if (!r.here) continue; const wx = s.x[i]! + cy * r.x + sy * r.z, wy = s.y[i]! + r.seat.at[1] + 0.35, wz = s.z[i]! - sy * r.x + cy * r.z; let out = false; for (let p = 0; p < 20; p += 4) if (planes[p]! * wx + planes[p + 1]! * wy + planes[p + 2]! * wz + planes[p + 3]! < -1.1) { out = true; break; }
        this.think(r, car, s.lights[i]!, steer, dt); if (!out) this.write(r, car, slot, steer, share, Math.hypot(wx - cam.x, wy - cam.y, wz - cam.z) * lodScale * this.coarse);
      }
    }
    // when there are more people than fit, the simple shapes begin nearer, and that border moves slowly; when there are too many triangles, so do the coarser bodies
    const step = Math.max(dt, 0.004); this.near = this.failed || !this.pipes ? 0 : clamp(this.near + clamp(most - this.near, -1.2 * step, 0.4 * step), 0, 1); this.coarse = clamp(this.coarse * (this.stats.triangles > MOST ? 1.03 : this.stats.triangles < MOST * 0.8 ? 0.99 : 1), 1, 6); this.stats.reach = this.near;
    this.border[0] = REACH[0] * far * this.near; this.border[1] = REACH[1] * far * this.near; for (const m of O.panes) m.setParameter('folkReach', this.border);
    for (const r of last) if (r.seen !== this.frame && r.pal >= 0) { this.free.push(r.pal); r.pal = -1; }
    if (++this.gone > 240) { this.gone = 0; for (const [id, c] of this.cars) if (this.frame - c.frame > 900) this.cars.delete(id); }
    this.sort();
  }

  /** Who gets into a taxi sits in it afterwards. */
  private board(p: PedState, crowd: Crowd): void {
    const l = this.boarded; while (l.length && this.time - l[0]!.t > 2.5) l.shift();
    for (let i = 0; i < p.count; i++) if (p.action[i] === ACT.Cab && p.done[i]! > 0.8) { const t = crowd.twin(p.id[i]!); if (!t) continue; const old = l.findIndex((q) => q.look === t.look && q.person === t.person); if (old >= 0) l.splice(old, 1); l.push({ x: p.x[i]!, z: p.z[i]!, person: t.person, look: t.look, waves: p.done[i]! > 1.5, t: this.time }); }
  }

  private fill(type: number, seed: number, bits: number, hour: number, winter: boolean, v: number, yaw: number, /** as it was an hour ago: whoever stays on goes on with what they do */ old?: Car): Car {
    const riders: Rider[] = [], at = hourly(hour, seed), full = crowded(at, seed), car: Car = { type, hour: at, winter, riders, v, yaw, ax: 0, ay: 0, fore: follow(), side: follow(), halt: 0, bits, frame: this.frame - 1 };
    for (const room of this.rooms[type]!) for (const seat of room.seats) {
      const c = room.c, key = hashU3(seed, seat.cell + 64 * c, 71), k = hash1(key, 1), work = room.cab.more[2] === 5 ? 0 : room.cab.more[2]; let stands = false, here = true;
      if (room.hall && seat.cell) { const sit = seat.door ? 0 : room.cab.odds[3] * full, stand = seat.door ? 0.8 * full : room.cab.odds[2] * full * full; stands = k >= sit; here = k < sit + (1 - sit) * stand; if (!here) continue; }
      const taxi = !room.hall && room.cab.more[3] > 0, group = taxi && !seat.cell && !work ? 7 : seat.cell < 2 || work === 6 ? work : taxi ? 0 : 5, // (nobody sends a child alone in a taxi)
        pick = Math.floor(hash1(seed, 93) * FOLK.places) + seat.cell * 2, who = (n: number): Seated => this.folk.at(group, winter, Math.floor(hash1(seed, 95) * FOLK.ways), n);
      const r = this.rider(seat, room, key, who(pick), stands); riders.push(r); if (!room.hall || !seat.cell || stands) continue;
      const side = (k * 7) % 1 < 0.5 ? -0.17 : 0.17; r.x += side; // a bench has room for two
      if (hash1(key, 24) < 0.5 * full) { const m = this.rider(seat, room, hashU3(key, 7, 5), who(pick + 1), false); m.x -= side; r.mate = m; m.mate = r; riders.push(m); }
    }
    if (!this.rooms[type]![0]!.hall) for (const [a, b] of [[0, 1], [2, 3]] as const) { const p = riders.find((r) => r.seat.cell === a), q = riders.find((r) => r.seat.cell === b); if (p && q) { p.mate = q; q.mate = p; } }
    if (old?.type === type) {
      const mates = riders.map((r) => r.mate), stay = new Map<Rider, Rider>(); for (const r of riders) { const o = old.riders.find((q) => q.key === r.key && q.person === r.person && q.stands === r.stands); if (o) stay.set(r, o); }
      const now = (r: Rider): Rider => stay.get(r) ?? r; car.riders = riders.map(now); riders.forEach((r, i) => { const m = mates[i]; now(r).mate = m ? now(m) : null; }); Object.assign(car, { ax: old.ax, ay: old.ay, fore: old.fore, side: old.side, halt: old.halt, frame: old.frame });
    }
    this.seats(car, bits, true); return car;
  }
  private rider(seat: Seat, room: Room, key: number, who: Seated, stands: boolean): Rider {
    const h = (k: number): number => hash1(key, k), r: Rider = {
      seat, room, key, ...who, stands, x: seat.at[0], z: seat.at[2], face: 0, here: true, mate: null, lean0: (h(42) - 0.5) * 0.06,
      yaw: follow(), nod: follow(), tilt: follow(), twist: follow(), wait: h(43) * 3, mood: DO.Rest, moodLeft: h(44) * 20, now: 0, was: 0, blend: 1, lay: 0, left: 0, right: 0, rnd: key, phase: h(45), deed: 0, since: 0, tap: 0, idle: h(46) * 6, pal: -1, half: 0, seen: 0,
    };
    if (seat.cell === 0) { r.mood = DO.Drive; r.left = r.right = 1; r.z -= slideOf(this.stock.assets.people[r.person]!); }
    if (stands) { // by a pole or a strap: at every second row there is a pole, along the ceiling a rail
      const k = h(19), side = seat.side; r.x = side * (seat.door ? 0.22 + 0.12 * h(22) : 0.19 + 0.06 * h(22)); r.z += 0.12 * (k - 0.5) - (seat.row & 1 ? 0 : 0.06); r.mood = h(47) < 0.45 ? DO.Phone : DO.Rest; r.moodLeft = 1e9; r.right = r.mood === DO.Phone ? 0 : 1; r.left = 1 - r.right;
      const [px, pz] = this.pole(r); r.face = Math.atan2(px, pz) - Math.PI - (r.left ? 1 : -1) * (0.15 + 0.95 * h(20)); // the pole in front of the shoulder whose hand holds it
    } else if (seat.cell) this.mood(r);
    r.now = r.was = this.clip.get(CLIPS[r.mood]!) ?? 0; r.lay = CLIPS[r.mood] && r.mood !== DO.Drive ? 1 : 0; return r;
  }
  /** From somebody standing to their pole, or to the strap above. */
  private pole(r: Rider): [number, number] { const s = r.seat; return [s.side * 0.45 - r.x, (s.row & 1 ? s.at[2] - 0.02 : s.at[2] - 0.5 + 0.94 * r.room.cab.hall![0]) - r.z]; }
  /** Seats of a car that change hands: a taxi is hailed, a door stands open. `cbWho` in cabin.wgsl has the same rules. */
  private seats(car: Car, bits: number, first = false, x = 0, z = 0): void {
    const room = this.rooms[car.type]![0]!; if (room.hall) return; const both = (bits & DOORS) === DOORS, door = [!both && (bits & 0x100) !== 0, !both && (bits & 0x80) !== 0], fare = [(bits & FARE[0]) !== 0, (bits & FARE[1]) !== 0];
    for (const r of car.riders) {
      const c = r.seat.cell; let here = c === 0 || (!(bits & FREE) && hash1(r.key, 1) < (c === 1 ? room.cab.odds[2] : room.cab.odds[3])); if ((fare[0] || fare[1]) && c) here = c > 1 && fare[c & 1]!; if ((door[0] || door[1]) && (!room.cab.hip[3] || (c > 1 && door[c & 1]))) here = false;
      if (here && !r.here && !first && c > 1) { let best = 3.4, who = null as (typeof this.boarded)[number] | null; for (const b of this.boarded) { const d = Math.hypot(b.x - x, b.z - z); if (d < best) { best = d; who = b; } } if (who) { r.person = who.person; r.look = who.look; r.deed = who.waves ? 3 : 0; r.since = 0; } else { r.key = pcg(r.key); Object.assign(r, this.folk.at(0, car.winter, r.key % FOLK.ways, r.key >>> 8)); } }
      r.here = here;
    }
  }
  private roll(r: Rider): number { r.rnd = pcg(r.rnd); return (r.rnd >>> 8) / 16777216; }
  private mood(r: Rider): void {
    const k = this.roll(r), talks = r.mate?.here ?? false; if (r.mate?.mood === DO.Talk && r.mood !== DO.Talk && this.roll(r) < 0.8) { r.mood = DO.Talk; r.moodLeft = r.mate.moodLeft; return; }
    r.mood = talks && this.roll(r) < 0.45 ? DO.Talk : k < 0.33 ? DO.Phone : k < 0.37 ? DO.Call : k < 0.48 ? DO.Fold : r.room.hall && k > 0.94 ? DO.Sleep : DO.Rest; r.moodLeft = 14 + 40 * this.roll(r);
  }

  /** What braking, pulling away and bends do to everybody in it. */
  private ride(car: Car, s: VehicleState, i: number, bits: number, dt: number): void {
    if (bits !== car.bits) { car.bits = bits; this.seats(car, bits, false, s.x[i]!, s.z[i]!); } if (dt <= 0) return; const v = s.speed[i]!; let turn = s.yaw[i]! - car.yaw; if (turn > Math.PI) turn -= Math.PI * 2; else if (turn < -Math.PI) turn += Math.PI * 2;
    const k = Math.min(1, dt * 5); car.ax += (clamp((v - car.v) / dt, -4, 4) - car.ax) * k; car.ay += (clamp((v * turn) / dt, -4, 4) - car.ay) * k; car.v = v; car.yaw = s.yaw[i]!; car.halt = Math.abs(v) < 0.2 ? car.halt + dt : 0;
    car.fore.to = car.ax * 0.034; car.side.to = car.ay * 0.03; chase(car.fore, 5.5, dt, 0.5); chase(car.side, 5, dt, 0.55); // backwards when it pulls away, to the right in a bend to the left
  }

  private think(r: Rider, car: Car, lights: number, steer: number, dt: number): void {
    const f = (a: number, b: number): number => a + (b - a) * this.roll(r), look = (yaw: number, nod: number, twist: number, a: number, b: number) => { r.yaw.to = yaw; r.nod.to = nod; r.twist.to = twist; r.wait = f(a, b); };
    if (r.mood === DO.Drive) {
      if ((r.wait -= dt) <= 0) {
        const k = this.roll(r), blink = lights & LIGHT.Left && !(lights & LIGHT.Right) ? 1 : lights & LIGHT.Right && !(lights & LIGHT.Left) ? -1 : 0;
        if (blink && k < 0.45) look(blink * f(1, 1.25), -0.04, blink * 0.24, 0.8, 1.2); // over the shoulder
        else if (r.yaw.to !== 0 || k < 0.52) look(0, 0, 0, 2.2, car.halt > 1 ? 5 : 6.5); // the road
        else if (k < 0.66) look(-0.5, 0.1, 0, 0.6, 1); // the mirror inside
        else if (k < 0.76) look(0.72, -0.08, 0, 0.6, 1); else if (k < 0.85) look(-0.88, -0.08, -0.06, 0.6, 1); // the ones outside
        else if (car.halt > 1) { const side = this.roll(r) < 0.5 ? 1 : -1; look(side * f(0.7, 1.15), f(-0.1, 0.05), side * 0.08, 1.2, 3.2); } else look(f(-0.1, 0.1), -0.3, 0, 0.5, 0.9); // whoever walks past; the dials
      }
      const still = car.halt > 2.2; r.since += dt; if (r.deed === 1 && (r.since > 2.6 || !still)) r.deed = 0; if (r.deed === 2 && r.since > 6) r.deed = 0;
      if (!r.deed && still && (r.idle -= dt) <= 0) { const k = this.roll(r); r.idle = f(5, 14); r.since = 0; if (k < 0.45) r.deed = 1; else if (k < 0.62 && hash1(r.key, 50) < 0.35 && !r.room.hall) r.deed = 2; }
      const beat = r.since * 2.3, to = r.deed === 1 ? 0.5 * Math.max(0, Math.sin(beat * 6.2832)) * (beat % 4 < 2.6 ? 1 : 0) : 0; r.tap += (to - r.tap) * Math.min(1, dt * 22);
      const lap = still && !r.deed && hash1(r.key, 51) < 0.15 ? 0 : 1; r.right += clamp(lap - r.right, -dt * 1.6, dt * 1.8); r.yaw.to = clamp(r.yaw.to, -1.3, 1.3); chase(r.yaw, 7.5, dt); chase(r.nod, 6, dt); chase(r.twist, 5, dt); return;
    }
    if (r.deed === 3) { r.since += dt; r.mood = DO.Rest; r.moodLeft = 9; look(-r.seat.side * 1.05, 0.02, -r.seat.side * 0.16, 0.5, 0.6); if (r.since > WAVES) r.deed = 0; }
    if ((r.moodLeft -= dt) <= 0) this.mood(r); if (!r.stands) { const name = CLIPS[r.mood]!, c = name ? this.clip.get(name) : undefined; if (c !== undefined && c !== r.now && r.blend >= 1) { if (r.lay > 0.01) { r.was = r.now; r.blend = 0; } r.now = c; } r.lay = clamp(r.lay + (name && c === r.now ? dt : -dt) * 1.5, 0, 1); } r.blend = Math.min(1, r.blend + dt * 1.5);
    if ((r.wait -= dt) <= 0) {
      const k = this.roll(r), out = r.seat.side, across = r.mate ? Math.sign(r.x - r.mate.x) || 1 : 0; // (to the left counts as positive)
      if (r.mood === DO.Sleep) { look(-out * 0.15, -0.5, 0, 9, 20); r.tilt.to = -out * 0.16; }
      else if (r.mood === DO.Phone) k < 0.72 ? look(0, f(-0.12, 0), 0, 5, 12) : look(-out * f(0.3, 1), 0.25, 0, 1, 2.5);
      else if (r.mood === DO.Talk && across) k < 0.6 ? look(across * f(0.7, 1.05), f(-0.05, 0.05), across * 0.12, 2, 5) : look(f(-0.2, 0.2), f(-0.15, 0.05), 0, 1, 3);
      else k < 0.5 ? look(-out * f(0.55, 1.15), f(-0.12, 0.02), 0, 3, 9) : k < 0.85 ? look(f(-0.15, 0.15), f(-0.1, 0.03), 0, 2, 6) : look(out * f(0.4, 0.9), f(-0.12, 0), 0, 1, 3);
      if (r.mood !== DO.Sleep) r.tilt.to = f(-0.06, 0.06);
    }
    chase(r.yaw, 4.6, dt); chase(r.nod, 4, dt); chase(r.tilt, 3, dt); chase(r.twist, 3.5, dt);
  }

  private write(r: Rider, car: Car, slot: number, steer: number, share: number, far: number): void {
    const i = this.n++, o = i * WORDS, f = this.shelf, u = this.shelfU, P = this.stock.assets.people[r.person]!, cab = r.room.cab, hall = r.room.hall, drives = r.seat.cell === 0; f.fill(0, o, o + WORDS);
    const lod = Math.min(P.lods.length - 1, far < LODS[0] ? 0 : far < LODS[1] ? 1 : 2); this.keys[i] = (r.person * 4 + lod) * 1024 + i;
    // a pose lasts: farther away, or while nobody stirs, a new one every second or fourth frame will do
    const fresh = r.pal < 0; let due = fresh || r.deed > 1; if (fresh) r.pal = this.free.pop()!; r.seen = this.frame; this.held.push(r); if (!due) { const stir = Math.abs(r.yaw.v) + Math.abs(r.nod.v) + Math.abs(r.twist.v) + Math.abs(car.fore.v) + Math.abs(car.side.v) + (r.blend < 1 ? 1 : 0) + r.tap, every = (far < LODS[0] ? 1 : far < LODS[1] ? 2 : 4) * (stir < 0.02 && far > 2.5 ? 2 : 1); due = (this.frame + (r.key & 7)) % every === 0; } if (due) { this.stats.posed++; r.half = 1 - r.half; }
    const high = (b: number): number => P.bind[(b + 1) * 7 + 1]!, neck = high(4) - high(0), over = P.height - high(4); let recline = r.stands ? 0 : drives ? (hall ? 0.2 : 0.24) : hall ? 0.17 : 0.3, sink = r.stands ? 0 : 0.012, scale = 1;
    if (!r.stands) { // whoever is tall slides down a little under a low roof
      const room = ((r.seat.cell > 1 && cab.back) || cab.shell[3]) - 0.035 - r.seat.at[1]; let need = neck * Math.cos(recline) + over - sink - room; if (need > 0) { const s = Math.min(0.045, need); sink += s; need -= s; if (need > 0) { recline = Math.min(0.37, recline + need * 1.6); scale = clamp((room + sink) / (neck * Math.cos(recline) + over), 0.93, 1); } }
    }
    f[o] = r.x; f[o + 1] = r.stands ? r.seat.floor : r.seat.at[1] - sink; f[o + 2] = r.z; f[o + 3] = r.face; u[o + 4] = slot;  u[o + 6] = r.look;
    const base = this.stock.base[r.person]!, legs = r.stands ? this.clip.get(`idle_${1 + (r.key % 3)}`) ?? 0 : this.clip.get('sit') ?? 0, belt = !hall && r.seat.cell < 4 && (r.seat.cell < 2 || hash1(r.key, 48) < 0.8) ? (r.seat.cell & 1 ? 32 : 16) : 0; u[o + 8] = base;
    this.clipTo(o + 9, o + 12, P.clipOffset, legs, r); this.clipTo(o + 10, o + 13, P.clipOffset, r.now, r); this.clipTo(o + 11, o + 14, P.clipOffset, r.was, r); f[o + 15] = smooth(0, 1, r.blend); f[o + 16] = smooth(0, 1, r.lay);
    // the car moves them, less when they sit; in the directions of the person
    const c = Math.cos(r.face), s = Math.sin(r.face), give = r.stands ? 1 : hall ? 0.4 : 0.22, back = car.fore.x * give, right = car.side.x * give; f[o + 17] = recline + back * c + right * s; f[o + 23] = r.lean0 * (r.stands ? 0.4 : 1) + right * c - back * s;
    f[o + 18] = r.twist.x; f[o + 19] = scale; f[o + 20] = r.yaw.x + (drives && !hall ? clamp(steer * 0.8, -0.4, 0.4) : 0); f[o + 21] = r.nod.x - (r.stands ? 0 : 0.02); f[o + 22] = r.tilt.x; u[o + 5] = r.person | ((r.pal * 2 + r.half) << 8) | (due && !fresh ? 0x100000 : 0); let kind = (r.mood === DO.Sleep ? 1 : 0) | (r.bands ? 2 : 0) | (r.stands ? 8 : 0) | belt | (due ? 0 : 4096) | (P.tags.includes('police') ? 8192 : 0); if (!r.stands) f[o + 43] = (r.seat.floor - r.seat.at[1] + sink) / scale;
    if (drives) {
      const w = cab.hall ? cab.hall[3] : 1, style = hash1(r.key, 49), dz = r.seat.at[2] - r.z;
      if (w > 0) {
        const turn = 1.05 * Math.tanh((steer * 3) / 1.05), [a, b] = style < 0.4 ? [2.85, 0.29] : style < 0.72 ? [2.5, 0.64] : style < 0.9 ? [3.4, -0.26] : [2.3, 0.1]; this.rim(o + 24, a + turn, -1, w, sink, dz, scale); f[o + 27] = r.left; f[o + 31] = r.tap; this.rim(o + 36, b + turn, 1, w, sink, dz, scale); f[o + 39] = r.right;
        if (r.deed === 2) kind |= this.sip(o, r.since, scale) << 8;
      } else { const p = 0.02 * Math.sin(this.time * 0.35 + r.phase * 9); this.hand(o + 24, -0.24, 0.16 + sink, -0.36 + p + dz, 0.12, 1, -0.1, 0, 0, -1, scale); f[o + 27] = 0.95; this.hand(o + 36, 0.25, 0.15 + sink, -0.35 + dz, -0.12, 1, -0.1, 0, 0, -1, scale); f[o + 39] = 0.95; }
    } else if (r.stands) {
      const pole = !(r.seat.row & 1), [px, pz] = this.pole(r), high = pole ? 0.76 * P.height : Math.min(1.02 * P.height, cab.shell[3] - 0.27 - r.seat.floor), lx = c * px - s * pz, lz = s * px + c * pz, left = r.left > r.right, q = left ? o + 24 : o + 36, d = Math.hypot(lx, lz) || 1, hold = pole ? 0 : 0.1;
      this.hand(q, lx - (lx / d) * hold, high, lz - (lz / d) * hold, 0, 1, 0, lx / d, 0.15, lz / d, scale); f[q + 3] = 1; f[o + 43] = (cab.shell[3] - 0.27 - r.seat.floor) / scale; if (!pole) kind |= left ? 0xa00 : 0x200;
    }
    if (r.deed === 3) { const out = r.seat.side, q = out > 0 ? o + 36 : o + 24, b = 0.36 * Math.sin(r.since * 8.5); this.hand(q, out * 0.24, 0.6 + sink, -0.24 + 0.16 * b, 0, b, -1, out * 0.12, 1, b, scale); f[q + 3] = smooth(0.2, 1, r.since) * (1 - smooth(WAVES - 1, WAVES, r.since)); kind |= 16384; } // the open hand behind the pane
    f[o + 35] = share; u[o + 7] = kind; if (kind & 0x700) this.holds = true; this.stats.triangles += P.lods[lod]!.indexCount / 3;
  }
  private readonly shelfU = new Uint32Array(this.shelf.buffer);
  /** Two frames of a clip and how far between them; everybody at a moment of their own. */
  private clipTo(at: number, t: number, offs: number[], clip: number, r: Rider): void { const C = this.stock.assets.clips[clip]!, x = (((this.time * C.fps) / C.frames + r.phase) % 1) * C.frames, a = Math.min(C.frames - 1, Math.floor(x)), b = (a + 1) % C.frames; this.shelfU[at] = ((offs[clip]! + a) | ((offs[clip]! + b) << 16)) >>> 0; this.shelf[t] = x - a; }
  private hand(q: number, x: number, y: number, z: number, ax: number, ay: number, az: number, dx: number, dy: number, dz: number, scale: number): void { const f = this.shelf; f[q] = x / scale; f[q + 1] = y / scale; f[q + 2] = z / scale; f[q + 4] = ax; f[q + 5] = ay; f[q + 6] = az; f[q + 8] = dx; f[q + 9] = dy; f[q + 10] = dz; }
  /** A hand on the rim of the wheel, at the angle a from the right, against the clock for the driver. */
  private rim(q: number, a: number, side: number, size: number, sink: number, dz: number, scale: number): void {
    const [sn, cs] = WHEEL.tilt, c = Math.cos(a), s = Math.sin(a), R = WHEEL.radius * size; this.hand(q, c * R, WHEEL.hub[0] + s * R * cs + sink, WHEEL.hub[1] - s * R * sn + dz, -s * side, c * cs * side, -c * sn * side, -side * 0.35, -sn, -cs, scale);
  }
  /** The right hand takes the cup from the holder, up to the mouth, and puts it back. Is it in the hand? */
  private sip(o: number, t: number, scale: number): number {
    const f = this.shelf, there = smooth(0, 0.7, t) * (1 - smooth(5.2, 6, t)), up = smooth(1, 2.1, t) * (1 - smooth(3.7, 4.8, t)), tip = smooth(1.9, 2.5, t) * (1 - smooth(3.4, 3.9, t)), q = o + 36, m = (k: number, a: number) => { f[q + k] = f[q + k]! * (1 - there) + a * there; };
    m(0, (0.27 * (1 - up) + 0.012 * up) / scale); m(1, (0.1 * (1 - up) - 0.045 * up) / scale); m(2, (-0.3 * (1 - up) - 0.075 * up) / scale); m(4, 0); m(5, 1); m(6, 0.1 + 0.75 * tip); m(8, -0.55 * up); m(9, 0); m(10, -1); f[q + 11] = up * there; f[q + 3] = Math.max(f[q + 3]!, there); return t > 0.75 && t < 5.15 ? 1 : 0;
  }

  /** Bodies of the same kind one after the other, so that each is one call. */
  private sort(): void {
    const n = this.n, keys = this.keys.subarray(0, n).sort(), M = this.stock.meshes; this.stats.drawn = n; let last = -1;
    for (let k = 0; k < n; k++) { const what = Math.floor(keys[k]! / 1024), from = (keys[k]! % 1024) * WORDS; this.f.set(this.shelf.subarray(from, from + WORDS), k * WORDS); if (what !== last) { this.runs.push({ mesh: M[what >> 2]![what & 3]!, first: k, n: 0 }); last = what; } this.runs[this.runs.length - 1]!.n++; }
    if (n) upload(this.buf, this.f, 0, n * WORDS);
  }

  private draw(): void {
    const some = this.n > 0 && !!this.pipes, depth = this.depth(), [A, B] = this.pics; if ((!some && this.clean) || depth.width !== A.width || depth.height !== A.height) return; const enc = (this.device as unknown as { getCommandEncoder(): GPUCommandEncoder }).getCommandEncoder(), view = (t: pc.Texture) => (t as unknown as { impl: { gpuTexture: GPUTexture } }).impl.gpuTexture.createView(), zero = { r: 0, g: 0, b: 0, a: 0 }, buffer = (b: unknown) => (b as { impl: { buffer: GPUBuffer } }).impl.buffer;
    if (some) { this.bound ??= this.groups!(); const c = enc.beginComputePass({ label: 'OccupantPose' }); c.setPipeline(this.pipes![0]); c.setBindGroup(0, this.bound[0]); c.dispatchWorkgroups(this.n); c.end(); }
    const p = enc.beginRenderPass({ label: 'Occupants', colorAttachments: [A, B].map((t) => ({ view: view(t), clearValue: zero, loadOp: 'clear', storeOp: 'store' }) as const), depthStencilAttachment: { view: view(depth), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' } }); this.clean = !some;
    if (some) {
      p.setBindGroup(0, this.bound![1]); p.setPipeline(this.pipes![1]); for (const r of this.runs) { const ib = r.mesh.indexBuffer[0]!; p.setVertexBuffer(0, buffer(r.mesh.vertexBuffer)); p.setIndexBuffer(buffer(ib), ib.getFormat() === pc.INDEXFORMAT_UINT32 ? 'uint32' : 'uint16'); const q = r.mesh.primitive[0]!; p.drawIndexed(q.count!, r.n, q.base!, (q as { baseVertex?: number }).baseVertex ?? 0, r.first); }
      if (this.holds) { p.setPipeline(this.pipes![2]); p.draw(216, this.n); }
    }
    p.end();
  }
}

/** Where somebody can be in a vehicle, in the numbers of `cabinView`: 0 the driver, 1 beside, 2 behind the driver, 3 behind on the kerb side; in a hall two for each row. */
function roomsOf(id: string): Room[] | null {
  const kinds = (id === 'train_coach' ? ['coach_up', 'coach_low', 'coach_front', 'coach_rear', 'coach_door_f', 'coach_door_r'] : id in CABINS ? [id] : []) as CabinKind[]; if (!kinds.length) return null;
  return kinds.map((k) => {
    const cab: Cabin = CABINS[k], hall = !!cab.hall && cab.hall[0] > 0, seats: Seat[] = [], [hx, hy, hz, row] = cab.hip, floor0 = cab.hall ? cab.hall[2] : hy - 0.32;
    if (hz > -20) { seats.push({ cell: 0, at: [-hx, hy, hz], floor: Math.max(floor0, hy - 0.5), door: false, side: hx ? -1 : 1, row: 0 }); if (!hall && hx) seats.push({ cell: 1, at: [Math.abs(hx), hy, hz], floor: floor0, door: false, side: 1, row: 0 }); }
    if (!hall && row > 0) for (const side of [-1, 1]) seats.push({ cell: side < 0 ? 2 : 3, at: [side * hx, hy + cab.more[1], hz + row], floor: floor0, door: false, side, row: 1 });
    if (hall && cab.hall![1] > 0 && cab.odds[3] > 0) for (let run = 0, first = hz + row; first + run * cab.hall![0] < cab.tail[0] - 0.28; run++) for (const side of [-1, 1]) {
      const z = first + run * cab.hall![0], gate = cab.gate, door = side > 0 && !!gate && z > gate[0] && z < gate[1], y = floor0 + (gate && z > gate[1] ? gate[3] : 0); seats.push({ cell: 2 + 2 * run + (side > 0 ? 1 : 0), at: [side * cab.hall![1], y + 0.47 + cab.more[1], z], floor: y, door, side, row: run });
    }
    return { c: cabinIndex(k) - 1, cab, hall, seats };
  });
}
