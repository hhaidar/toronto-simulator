/**
 * The rooms behind windows. Of every room there is one picture for the distance and for reflections; those behind the shop windows
 * around you come with depth, in three layers (see src/shared/rooms.ts), and are fetched while you walk.
 */
import { ask } from '../shared/ask.ts';
import type * as pc from 'playcanvas';
import type { Packer } from '../render/bc.ts';
import { registerChunk, upload } from '../render/gpu.ts';
import { shelved } from '../render/chip.ts';
import { late, seenFrom, shelfName } from '../render/late.ts';
import { waiting } from '../shared/behind.ts';
import { at, cutOf, fetchFile, smallOf } from '../shared/at.ts';
import { HALL_PAST, ROOM_ORDER, ROOM_SHEET, type RoomFacts, type RoomsFile } from '../shared/rooms.ts';
import { frontOf } from '../shared/shops.ts';
import { roomNameOf, slotOffset, type PlacedShop } from './fronts.ts';
import { wallOf, type Lobby } from './lobbies.ts';

const DIR = '/textures/rooms/', FAR = { w: 1024, h: 512, cols: 2, rows: 14, share: [192, 96] } as const, { w: W, share: SHARE } = ROOM_SHEET, HALF = W / 2;
/** Rooms with depth begin to show this far from the glass, and are complete a few metres closer. */
const REACH = 31, BLEND = 5;
/** So many of the nearest rooms are shown in their finer picture, from so close on. */
const FINE = 4, FINE_REACH = 15;
/** So many of the nearest rooms come before everything else that is still on its way. */
export const FIRST_ROOMS = 3;
/** Halls in their true size are seen from across an avenue. */
const HALL_REACH = 66, HALL_BLEND = 9;

/** The screens of all rooms in one list, and for every room which of them are its own. */
function showsOf(file: RoomsFile): string {
  const all: string[] = [], own = file.order.map((q) => { const l = file.rooms[q]?.shows ?? [], from = all.length; for (const v of l) all.push(`vec4f(${v.map((n) => n.toFixed(3)).join(', ')})`); return `vec2u(${from}u, ${l.length}u)`; }); if (!all.length) all.push('vec4f(0.0)');
  return `const ROOM_SHOWS = array<vec2u, ${own.length}>(${own.join(', ')}); const ROOM_SHOW = array<vec4f, ${all.length}>(${all.join(', ')});`;
}
/** Tells the shaders how large every room is. */
function tellSizes(file: RoomsFile): void {
  registerChunk('room_sizes', `const ROOM_SIZES = array<vec3f, ${file.order.length}>(${file.order.map((q) => `vec3f(${(file.rooms[q]?.room ?? [6, 3.3, 7]).map((v) => v.toFixed(3)).join(', ')})`).join(', ')}); const ROOM_OPEN = array<u32, ${file.order.length}>(${file.order.map((q) => (file.rooms[q]?.open ? '1u' : '0u')).join(', ')}); const ROOM_TOP = array<f32, ${file.order.length}>(${file.order.map((q) => (file.rooms[q]?.top ?? 0).toFixed(2)).join(', ')}); const HALL_PAST = ${HALL_PAST.toFixed(1)}; ${showsOf(file)}`);
}
/** The list of rooms. Whatever shows rooms can be compiled once this is here. */
export async function listRooms(): Promise<RoomsFile | null> {
  try { const r = await ask(at(`${DIR}rooms.json`)); if (!r.ok) throw new Error(`rooms.json: HTTP ${r.status}`); const file = (await r.json()) as RoomsFile; tellSizes(file); return file; } catch (err) { console.warn('rooms behind windows were left out:', err); return null; }
}
interface Slot { room: string; /** 0 nothing yet, 1 on its way, 2 there */ state: 0 | 1 | 2; fade: number; /** among the nearest */ keep: boolean }
interface Spot { room: string; x: number; z: number; tx: number; tz: number; half: number; /** depth of a hall that stands there in its true size and is seen from all sides */ deep: number }

export class Rooms {
  readonly far: pc.Texture;
  /** Textures of the city's wall material; empty on machines that cannot hold them. */ readonly near: Record<string, pc.Texture> = {};
  /** How many rooms, the nearest ones, are shown in depth; 0 = only the pictures for the distance. May change at any time: the others fade out and stay loaded. */ limit: number;
  /** Shops whose rooms are shown in depth right now, and how far those have faded in, 0..1. */ readonly shown = new Map<number, number>();
  /** Doors that somebody goes through, as the upper half of their shop's slot field. */ private readonly doors = new Map<number, number>(); private readonly solids = new Map<number, number>();
  private readonly slots: Slot[] = []; private readonly fine: { room: string; ready: boolean }[] = []; private spots: Spot[] = []; private buf: pc.StorageBuffer | undefined; private put_ = new Map<number, number>(); private busy = false; private turn = 0; private last = 0;

  private readonly key: string; /** The pictures for the distance were there already. */ private readonly known: boolean;
  private constructor(private readonly pack: Packer, private readonly file: RoomsFile, slots: number) {
    const skip = pack.light ? pack.reduction : pack.compressed ? 0 : 1; const key = (this.key = shelfName('interiors', file.far.map((f) => DIR + f))), there = shelved(key); this.known = !!there; this.far = there ? pack.shared(there, 'interiors', 'colour') : pack.array('interiors', FAR.w >> skip, FAR.h >> skip, Math.max(file.order.length, 1), 8, 'colour'); this.limit = slots;
    /** What shows the nearest rooms has the same size in every city. The next one takes it over empty, and writes into it only once its visitor has come: until then the city before it still shows its own rooms there. */
    const slot = (name: string, w: number, h: number, layers: number, levels: number, kind: 'colour' | 'plain' | 'byte'): pc.Texture => { const k = `${name} ${w} ${h} ${layers}`, s = shelved(k); if (s) return pack.shared(s, name, kind); const t = pack.array(name, w, h, layers, levels, kind); pack.share(k, t); return t; };
    if (slots) {
      const A = [W, HALF] as const;
      this.near = { roomA: slot('roomA', A[0], A[1], slots, 7, 'colour'), roomBC: slot('roomBC', HALF, HALF / 2, slots * 2, 6, 'colour'), depthAB: slot('depthAB', A[0], A[1], slots, 1, 'plain'), depthMax: slot('depthMax', W / 8, A[1] / 8, slots, 5, 'byte') };
      for (let i = 0; i < slots; i++) this.slots.push({ room: '', state: 0, fade: 0, keep: false });
      // too large where pictures cannot be packed: there only the place is held
      this.near.roomFine = pack.compressed ? slot('roomFine', A[0] * 2, A[1] * 2, FINE, 8, 'colour') : pack.array('roomFine', 4, 4, 1, 1, 'colour'); if (pack.compressed) for (let i = 0; i < FINE; i++) this.fine.push({ room: '', ready: false });
    }
  }
  /** With the pictures for the distance, once all of them have arrived. `deep`: the nearest ones will be shown in depth. */
  static async load(waiting: Promise<Packer>, list: Promise<RoomsFile | null>, deep = true): Promise<Rooms> {
    const [pack, known] = await Promise.all([waiting, list]), file: RoomsFile = known ?? { far: [], order: [...ROOM_ORDER], rooms: {} }, r = new Rooms(pack, file, known && deep ? (pack.compressed ? 14 : 5) : 0), n = FAR.cols * FAR.rows, sheets = file.far.map((f) => DIR + f); tellSizes(file);
    const quick = pack.light ? null : r.farLater(sheets, n), done = pack.later((async () => { if (await quick) { if (!r.known) pack.share(r.key, r.far); } else if (!r.known) await r.farNow(sheets, n); })());
    if (pack.light || !sheets.every(smallOf)) await done; return r; // (small copies: nobody waits for them until somebody looks)
  }
  /** The sheets as they are. */
  private async farNow(sheets: readonly string[], n: number): Promise<void> {
    const { pack, file } = this, S = 1 / (1 << pack.reduction);
    await pack.each(sheets, (src, k) => { for (let i = 0; i < n && k * n + i < file.order.length; i++) { const c = i % FAR.cols, q = Math.floor(i / FAR.cols); pack.colour(src, [c * FAR.w * S, q * FAR.h * S, FAR.w * S, FAR.h * S], this.far, k * n + i, [(FAR.cols * FAR.w + c * FAR.share[0]) * S, q * FAR.share[1] * S, FAR.share[0] * S, FAR.share[1] * S], pack.compressed || pack.light ? 0 : 1); } });
    pack.share(this.key, this.far, sheets.flatMap((f) => (cutOf(f) ?? []).filter((u): u is string => !!u)));
  }
  /** Starts from small copies of the sheets; the large pictures follow room by room, those around the visitor first (render/late.ts). False if there are no small copies. */
  private async farLater(sheets: string[], n: number): Promise<boolean> {
    const { pack, far, file } = this, small = sheets.map(smallOf).filter((q) => !!q) as string[], full = pack.compressed ? 0 : 1, over = 2 - full, [sw, sh] = FAR.share; if (!sheets.length || small.length < sheets.length) return false;
    if (!late.pieces('interiors', sheets, far, (img, k) => { const s = pack.sheet(img); if (k < file.order.length) pack.colour(s, [0, 0, FAR.w, FAR.h], far, k, [0, FAR.h, sw, sh], full); pack.flush(s); img.close(); })) return false; if (this.known) return true;
    return pack.each(small, (src, k) => { for (let i = 0; i < n && k * n + i < file.order.length; i++) { const c = i % FAR.cols, q = Math.floor(i / FAR.cols); pack.small(src, [(c * FAR.w) / 4, (q * FAR.h) / 4, FAR.w / 4, FAR.h / 4], far, k * n + i, [(FAR.cols * FAR.w + c * sw) / 4, (q * sh) / 4, sw / 4, sh / 4], over); } });
  }
  /** `buf` = the records of the shops, then of the lobbies, whose slot field tells the shader what stands ready. Numbers in `shown` count both in this order. */
  attach(placed: readonly PlacedShop[], lobbies: readonly Lobby[], buf: pc.StorageBuffer): void {
    this.buf = buf; const deep = (room: string | null): string => (room && this.file.rooms[room]?.spots ? room : ''); // without places for people a room was only traced for the distance
    this.spots = [...placed.map((p) => { const f = frontOf(p.b, p.s); return { room: roomNameOf(p), x: f.x, z: f.z, tx: f.tx, tz: f.tz, half: f.width / 2, deep: 0 }; }), ...lobbies.map((l) => { const w = wallOf(l), m = (l.u0 + l.u1) / 2; return { room: deep(l.room), x: w.x + w.tx * m, z: w.z + w.tz * m, tx: w.tx, tz: w.tz, half: (l.u1 - l.u0) / 2, deep: l.room && this.file.rooms[l.room]?.whole ? this.file.rooms[l.room]!.room[2] : 0 }; })];
    seenFrom('interiors', Float32Array.from(this.spots.flatMap((s) => { const k = this.file.order.indexOf(s.room); return k < 0 ? [] : [k, s.x, s.z]; })));
  }

  /** Which rooms are needed around here and how near they are, and all fronts from which one sees them: number, distance as it counts for fading, room. */
  private around(x: number, z: number): { close: Map<string, number>; here: [number, number, string][] } {
    const close = new Map<string, number>(), here: [number, number, string][] = [];
    this.spots.forEach((s, i) => { const a = x - s.x, b = z - s.z, reach = s.deep ? HALL_REACH : REACH, far = reach + s.half + 4 + s.deep; if (Math.abs(a) > far || Math.abs(b) > far || !s.room) return; const front = b * s.tx - a * s.tz; if (front < -0.6 && !s.deep) return; const u = a * s.tx + b * s.tz, d = Math.hypot(Math.max(0, Math.abs(u) - s.half), s.deep ? Math.max(0, front, -front - s.deep) : front); if (d > reach) return; here.push([i, s.deep ? REACH - ((reach - d) * BLEND) / HALL_BLEND : d, s.room]); const e = s.deep ? d * 0.4 : d; if (e < (close.get(s.room) ?? 1e9)) close.set(s.room, e); });
    return { close, here };
  }
  private first = false; private early = false;
  /** The nearest rooms are not all there yet, but on their way. */
  get hungry(): boolean { return this.first; }
  /**
   * Behind the loading screen: the nearest rooms around a place, with depth. Until those pictures are here tables and shelves lie flat on the floor and the walls, which is the first thing one would
   * see on arriving before a shop. All their files are asked for at once, also those of the furniture (solids.ts), which finds them in the browser afterwards.
   */
  async ahead(x: number, z: number): Promise<void> {
    if (!this.buf || !this.slots.length || waiting()) return; const names = [...this.around(x, z).close].sort((a, b) => a[1] - b[1]).map((q) => q[0]).filter((r) => r in this.file.rooms).slice(0, Math.min(FIRST_ROOMS, this.limit)); if (!names.length) return; this.first = true;
    const ask = (u: string) => fetchFile(DIR + u).then((r) => r.blob()).catch(() => null), files = names.map((r) => { const f = this.file.rooms[r]!; return Promise.all([ask(`${r}.webp`), f.whole ? null : ask(`${r}.d.webp`), f.solid ? ask(`${r}.solid.bin`) : null, f.solid! > 1 ? ask(`${r}.t.webp`) : null]); });
    this.early = true; for (const [i, r] of names.entries()) { await files[i]; while (this.busy) await frame(); const free = this.slots.find((s) => !s.room); if (!free || this.slots.some((s) => s.room === r)) continue; await this.fetch(free, r); if (!this.last && free.state === 2) free.fade = 1; }
    this.early = false;
  }

  /** Which shops are close, which rooms they need, and how far those have faded in. */
  update(x: number, z: number): void {
    const t = performance.now(), dt = Math.min(0.1, (t - this.last) / 1000); this.last = t; if (!this.buf || !this.slots.length) return; for (const s of this.slots) if (s.state === 2) s.fade = Math.min(1, Math.max(0, s.fade + (s.keep ? dt : -dt) * 2.4));
    if (this.turn++ % 3 || waiting()) return; // where you stand changes slowly
    const { close, here } = this.around(x, z);
    const want = [...close].sort((a, b) => a[1] - b[1]).slice(0, Math.min(this.limit, this.slots.length)).map((q) => q[0]), kept = new Set(want); for (const s of this.slots) s.keep = kept.has(s.room);
    const lacks = (r: string): boolean => r in this.file.rooms && !this.slots.some((s) => s.room === r && s.state === 2); this.first = want.slice(0, FIRST_ROOMS).some(lacks);
    if (!this.busy && !this.early) { const missing = want.find((r) => r in this.file.rooms && !this.slots.some((s) => s.room === r)), next = missing && (this.first || !this.finer(want, close)) ? missing : undefined, free = next && (this.slots.find((s) => !s.room) ?? this.slots.filter((s) => !kept.has(s.room) && s.state === 2).sort((a, b) => (close.get(b.room) ?? 1e9) - (close.get(a.room) ?? 1e9))[0]); if (next && free) void this.fetch(free, next);
      else if (!next) { // the nearest are there: now those once more, finer, then the others
        const f = this.finer(want, close); if (f) void this.fetchFine(f.place, f.room);
      } }
    const now = new Map<number, number>(); for (const [i, d, r] of here) { const k = this.slots.findIndex((s) => s.room === r && s.state === 2); if (k < 0) continue; const f = Math.round(255 * this.slots[k]!.fade * Math.min(1, (REACH - d) / BLEND)); if (f > 0) now.set(i, (k + 1) | ((this.fine.findIndex((q) => q.ready && q.room === r) + 1) << 4) | (f << 8)); }
    for (const i of this.put_.keys()) if (!now.has(i)) { this.put(i, 0); this.shown.delete(i); } for (const [i, v] of now) if (this.put_.get(i) !== v) { this.put(i, v); this.shown.set(i, (v >> 8) / 255); } this.put_ = now;
  }
  /** The next room that should be there in its finer picture, and the place for it. */
  private finer(want: readonly string[], close: ReadonlyMap<string, number>): { room: string; place: Rooms['fine'][number] } | null {
    const best = want.filter((r) => close.get(r)! < FINE_REACH && this.file.rooms[r]?.hd && this.slots.some((s) => s.room === r && s.state === 2)).slice(0, this.fine.length), room = best.find((r) => !this.fine.some((q) => q.room === r)), place = room && (this.fine.find((q) => !q.room) ?? this.fine.find((q) => !best.includes(q.room)));
    return room && place ? { room, place } : null;
  }
  /** Somebody goes through the door of a shop: 1 + its place in the list of world/doorways.ts, 0 when nobody is there any more. */
  door(shop: number, place: number): void { if ((this.doors.get(shop) ?? 0) === place) return; if (place) this.doors.set(shop, place); else this.doors.delete(shop); if (this.buf) this.put(shop, this.put_.get(shop) ?? 0); }
  /** This much of a shop's room is shown as the solid thing that it is (solids.ts), 0..1. */
  solid(shop: number, v: number): void { const q = Math.round(v * 255); if ((this.solids.get(shop) ?? 0) === q) return; if (q) this.solids.set(shop, q); else this.solids.delete(shop); if (this.buf) this.put(shop, this.put_.get(shop) ?? 0); }
  /** Place of its pictures as solids.wgsl wants it: 0-3 the usual one, 4-7 the finer one + 1. */
  placeOf(shop: number): number { const v = this.put_.get(shop) ?? 1; return ((v & 15) - 1) | (v & 0xf0); }
  /** Size, light and places of a room. */
  factsOf(room: string): RoomFacts | undefined { return this.file.rooms[room]; }
  private put(shop: number, v: number): void { upload(this.buf!, new Uint32Array([(v | ((this.doors.get(shop) ?? 0) << 16) | ((this.solids.get(shop) ?? 0) << 24)) >>> 0]), slotOffset(shop)); }
  private async fetch(slot: Slot, room: string): Promise<void> {
    this.busy = true; slot.room = room; slot.state = 1; slot.fade = 0;
    try {
      const get = async (u: string) => { const r = await fetchFile(DIR + u); if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); };
      const whole = this.file.rooms[room]!.whole === true, [col, dep] = await Promise.all([get(`${room}.webp`), whole ? null : get(`${room}.d.webp`)]), k = this.slots.indexOf(slot), { roomA, roomBC, depthAB, depthMax } = this.near as Record<string, pc.Texture>, p = this.pack, h = W / 2, sy = SHARE[1], sw = SHARE[2];
      const pic = p.sheet(col); p.colour(pic, [0, 0, W, h], roomA!, k, [0, sy, sw, sw / 2]); if (!dep) { p.flush(pic); col.close(); slot.state = 2; this.busy = false; return; } p.flush(); await frame();
      p.colour(pic, [0, h, HALF, h / 2], roomBC!, k * 2, [sw, sy, sw / 2, sw / 4]); p.colour(pic, [HALF, h, HALF, h / 2], roomBC!, k * 2 + 1, [sw * 1.5, sy, sw / 2, sw / 4]); p.flush(pic); col.close(); await frame();
      const near = p.sheet(dep); p.depths(near, [0, 0, W, h], [0, h], depthAB!, k); p.nearest(near, [0, 0, W, h], [0, h], depthMax!, k); p.flush(near); dep.close(); slot.state = 2;
    } catch (err) { console.warn(`the room "${room}" stays a flat picture:`, err); slot.room = ''; slot.state = 0; delete this.file.rooms[room]; }
    this.busy = false;
  }
  private async fetchFine(place: Rooms['fine'][number], room: string): Promise<void> {
    this.busy = true; place.room = room; place.ready = false;
    try {
      const r = await fetchFile(`${DIR}${room}.hd.webp`); if (!r.ok) throw new Error(`HTTP ${r.status}`); const img = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); await frame();
      const p = this.pack, pic = p.sheet(img); await frame(); p.colour(pic, [0, 0, W * 2, W], this.near.roomFine!, this.fine.indexOf(place)); p.flush(pic); p.rest(); img.close(); place.ready = true;
    } catch (err) { console.warn(`the room "${room}" is shown in its plain picture:`, err); place.room = ''; delete this.file.rooms[room]!.hd; }
    this.busy = false;
  }
}
const frame = () => new Promise<void>((ok) => requestAnimationFrame(() => ok()));
