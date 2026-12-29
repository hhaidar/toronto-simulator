/**
 * Large pictures that come after the first view of the city.
 *
 * Until then copies at a quarter of the width stand in, a seventh of the bytes (tools/build.ts makes them). They fill the same textures two levels down, and
 * the sampler stays away from the levels above. The large pictures follow in the order in which they were asked for, cut into squares: one square per frame,
 * so no frame takes longer because of them. Once a group is complete its sampler is let up over a second and a half: the city gets sharper, nothing jumps.
 * Whoever was here before gets the large ones at once, because the browser still has them.
 *
 * Pages with thousands of small pictures, the signs, are files of a square each (`cutOf`), and so are the pictures of rooms for the distance. Those that are needed near the visitor come before everything else, the others last, nearest first, and
 * the order changes as somebody walks. The sampler is let up as soon as the near ones are there: from further away nobody can see the levels that are still missing. The browser has them
 * after the first visit, but they come this way every time, because eight whole pages held up the first picture for longer than anything else.
 * Of the cards that the signs of a finished build are painted on (cards.ts) only as many are on the chip as there are places: a `pool`. The nearest are asked for, and the farthest make room for them.
 * What is further away than REACH is not asked for at all until somebody comes nearer: it is most of a page, and most people never see it. The same goes for pictures of another time of the year (`asleep`).
 */
import * as pc from 'playcanvas';
import { at, cutOf, missing, sizeOf, smallOf } from '../shared/at.ts';
import { withDevice } from '../shared/device.ts';
import { hire } from '../shared/room.ts';
import type { Ask, Hold, Order, Placed, Squares } from '../workers/pictures.ts';
import type { Packer } from './bc.ts';
import { shelved } from './chip.ts';

/** The small copies are this many levels down. */ const OVER = 2;
const SIDE = 512, SHARPEN = 1.5;
/** The small copy of a sign is as sharp as the screen from about here on, metres. */ const NEAR = 45;
/** Squares are fetched as far around the visitor as this, metres: nine seconds ahead of the fastest car. */ const REACH = 300;
/** Somebody has to walk so far before the order is looked at again, and so far when nothing is on its way. */ const STEP = 8, STRIDE = 24; /** Seconds without a new picture until the workbench is cleared away. */ const TIDY = 6;
const KEY = 'to.large';

/** What a texture is made of. */
export interface Want { name: string; paths: readonly string[]; wrap?: boolean; aniso?: number; small?: boolean; blank?: readonly number[]; data?: boolean; /** Those of its paths whose large picture nobody needs before `rouse`. */ asleep?: readonly string[] }
/** A texture that shows small copies for now. */
interface Batch { name: string; paths: readonly string[]; /** Its name on the shelf that all cities of the page share (chip.ts). */ key: string; texture?: pc.Texture; /** Puts a whole piece in its place itself. */ put?: (img: ImageBitmap, k: number) => void; group: Group; /** Large ones still to come, and how many of them nobody needs yet. */ left: number; asleep: number; failed: boolean; /** Only for pages in squares: how many a page has, and whether everything near the visitor has been in place once. */ cut: number; sharp: boolean; pool?: Pool }
/** Places on the chip that are fewer than the pictures. The first `always` of them never leave. */ interface Pool { places: number; always: number; take(k: number): boolean; put(img: ImageBitmap, k: number, x: number, y: number, last: boolean): void; gone(k: number): void }
/** Textures that get sharp together. */
interface Group { batches: Batch[]; lod: number }
/** A large picture, or one square of a page with its corner. */
interface Large { of: Batch; layer: number; url: string; x: number; y: number; /** Number among the squares of its texture, and how far away the next sign is that needs it. */ k: number; far: number; placed: boolean; /** Nobody needs it yet. */ asleep?: boolean }

/** Two short sums over the names of the files, which carry a mark of their content. */
const markOf = (paths: readonly string[]): string => { let a = 5381, b = 0; for (const c of paths.map((p) => at(p)).join()) { a = (a * 33 + c.charCodeAt(0)) >>> 0; b = (b * 131 + c.charCodeAt(0)) >>> 0; } return a.toString(36) + b.toString(36); };
const known = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, string>; } catch { return {}; /* private window */ } };
/** What a texture is called on the shelf. */ export const shelfName = (name: string, paths: readonly string[]): string => `${name} ${markOf(paths)}`;
/** Where the visitor is or will begin. */ const here = { x: 0, y: 0, z: 0 };
export function standAt(x: number, z: number, y = 0): void { here.x = x; here.y = y; here.z = z; }
export const whereabouts = (): Readonly<typeof here> => here;
/** What of a page is seen from where, by the name of its texture: flat [square, x, z, …]. */ const seen = new Map<string, Float32Array>(); let stale = false;
export function seenFrom(name: string, list: Float32Array): void { seen.set(name, list); stale = true; }

/** The one of this page, for those who are not handed it. */ export let late: Late;

export class Late {
  private queue: Large[] = []; private left = 0; private readonly squares: { of: Large; x: number; y: number; img: ImageBitmap }[] = []; private readonly open = new Map<Large, number>(); private readonly groups: Group[] = [];
  private pack: Packer | undefined; private worker: Worker | undefined; private shown = false; private finish!: () => void; private readonly ordered = { x: Infinity, z: Infinity };
  private held = false; /** Those that are wanted now and not in place yet. */ private due = new Set<number>(); private still = 0; private readonly slept = new Set<string>();
  /** All large pictures that are wanted where the visitor stands are in place, for the first time. */ readonly done = new Promise<void>((ok) => { this.finish = ok; });
  constructor() { late = this; }

  /** Textures that get sharp together, null for one that cannot be had. They start from the small copies if there are any and the large ones have not been here before; those then follow in the order of these calls. */
  async textures(waiting: Promise<Packer>, wants: readonly Want[]): Promise<(pc.Texture | null)[]> {
    const were = known(), group: Group = { batches: [], lod: OVER }, cuts = wants.map((w) => w.paths.map(cutOf)), inSquares = cuts.map((c) => c.every((l) => !!l)), twice = wants.every((w) => w.paths.every(smallOf)) && !wants.every((w, i) => !inSquares[i] && were[w.name] === markOf(w.paths));
    const pack = await waiting, on = wants.map((w) => shelved(shelfName(w.name, w.paths))), ready = on.every((q) => !!q), urls = (i: number): string[] => wants[i]!.paths.flatMap((p, layer) => (inSquares[i] ? cuts[i]![layer]!.filter((u): u is string => !!u) : [at(p)]));
    /** Where it is known how large the pictures are, nobody waits for them: `full` hears of the texture when they are in it. */
    const make = async (w: Want, paths: readonly string[], over: number, made: (t: pc.Texture) => void, full: (t: pc.Texture | null) => void): Promise<pc.Texture | null> => {
      const size = pack.light ? null : sizeOf(w.paths[0]!); if (size) { const { texture: t, done } = pack.begin(w.name, paths, size, { ...w, over }); made(t); void done.then(() => full(t)); return t; }
      const t = await pack.stream(w.name, paths, { ...w, over }); if (t) made(t); full(t); return t;
    };
    if (!ready && (!twice || pack.light)) return Promise.all(wants.map((w, i) => make(w, w.paths, 0, () => {}, (t) => { if (t) pack.share(shelfName(w.name, w.paths), t, urls(i)); })));
    const mine = wants.map(({ name, paths }, i): Batch => ({ name, paths, key: shelfName(name, paths), group, left: 0, asleep: 0, failed: false, cut: inSquares[i] ? cuts[i]![0]!.length : 0, sharp: false }));
    group.batches.push(...mine); this.groups.push(group);
    for (const [i, of] of mine.entries()) {
      const all = of.paths.flatMap((p, layer): Large[] => (of.cut ? cuts[i]![layer]!.flatMap((url, n) => { const across = Math.sqrt(of.cut); return url ? [{ of, layer, url, x: (n % across) * SIDE, y: Math.floor(n / across) * SIDE, k: layer * of.cut + n, far: Infinity, placed: false }] : []; }) : [{ of, layer, url: at(p), x: 0, y: 0, k: 0, far: 0, placed: false, asleep: !!wants[i]!.asleep?.includes(p) && !this.slept.has(p) }])).filter((l) => !on[i]?.placed.has(l.url));
      of.left = all.length; of.asleep = all.filter((l) => l.asleep).length; this.queue.push(...all);
    }
    if (ready) { // the city that this visitor comes from has them already; what it has not got as large pictures yet follows as ever
      if (!mine.some((b) => (b.cut ? b.left > 0 : b.left > b.asleep))) group.lod = 0;
      return wants.map((w, i) => { const t = (mine[i]!.texture = pack.shared(on[i]!, w.name, w.data ? 'data' : 'colour', w)); if (group.lod) this.clamp(pack, t, OVER); return t; });
    }
    return Promise.all(wants.map((w, i) => { const b = mine[i]!; return make(w, w.paths.map((p) => smallOf(p)!), OVER, (t) => this.clamp(pack, t, OVER), (t) => { if (t) { b.texture = t; pack.share(b.key, t); } else { b.left = 0; this.queue = this.queue.filter((q) => q.of !== b); } }); }));
  }
  async texture(waiting: Promise<Packer>, want: Want): Promise<pc.Texture | null> { return (await this.textures(waiting, [want]))[0]!; }

  /** The same for pages that are cut into pieces of another kind and whose texture is filled by its owner: small copies are in it already, and `put` replaces piece `k` of all pages together. False if they are not cut. */
  pieces(name: string, paths: readonly string[], texture: pc.Texture, put: (img: ImageBitmap, k: number) => void): boolean {
    const cuts = paths.map(cutOf); if (!cuts.length || !cuts.every((l) => !!l)) return false; const of: Batch = { name, paths, key: shelfName(name, paths), texture, put, group: { batches: [], lod: 0 }, left: 0, asleep: 0, failed: false, cut: Math.max(...cuts.map((l) => l.length)), sharp: true }; of.group.batches.push(of); this.groups.push(of.group);
    const all = cuts.flatMap((l, layer) => l.flatMap((url, n): Large[] => (url ? [{ of, layer, url, x: 0, y: 0, k: layer * of.cut + n, far: Infinity, placed: false }] : []))).filter((l) => !shelved(of.key)?.placed.has(l.url)); of.left = all.length; this.queue.push(...all); return true;
  }

  /** Pictures of which only the nearest are on the chip. `take` asks for a place, `put` gets the squares of one, and `gone` hears that one has to go. Before `start`. */
  pool(name: string, urls: readonly string[], texture: pc.Texture, pool: Pool): void {
    const of: Batch = { name, paths: urls, key: `pool of ${name}`, texture, group: { batches: [], lod: 0 }, left: urls.length, asleep: 0, failed: false, cut: urls.length, sharp: true, pool }; of.group.batches.push(of); this.groups.push(of.group); this.queue.push(...urls.map((url, k): Large => ({ of, layer: 0, url, x: 0, y: 0, k, far: Infinity, placed: false })));
  }
  /** The nearest are wanted, as many as there are places. The farthest of those that are here go when room is needed; returns their numbers, for they may be wanted again. */
  private choose(b: Batch, { places, gone }: Pool): number[] {
    const all = this.queue.map((l, id) => ({ l, id })).filter(({ l }) => l.of === b).sort((p, q) => p.l.far - q.l.far), again: number[] = []; let lack = 0, free = places; all.forEach(({ l }, i) => { l.asleep = i >= places || l.far > REACH; if (l.placed || this.open.has(l)) free--; else if (!l.asleep) lack++; });
    for (let i = all.length - 1; i >= 0 && free < lack; i--) { const { l, id } = all[i]!; if (!l.placed || !l.asleep) continue; l.placed = false; gone(l.k); again.push(id); free++; } return again;
  }

  /**
   * Every file for the first view is here and the line is free; the page may still be building for seconds, enough for the large ones on a fair line. Until the city is shown squares are put in
   * place as soon as the graphics chip is done with the last ones, never more, or the first picture would have to wait behind them.
   */
  async start(pack: Packer): Promise<void> {
    this.pack = pack; this.left = this.queue.length; if (!this.left) { this.finish(); return; }
    this.worker = hire(withDevice(at('/workers/pictures.js')), { type: 'module' }); this.worker.onmessage = (e: MessageEvent<Squares>) => this.got(e.data);
    this.worker.onerror = (e) => { console.warn('pictures stay blurred:', e.message); this.worker?.terminate(); this.worker = undefined; this.left = 0; this.finish(); };
    if (this.held) this.worker.postMessage({ hold: true } satisfies Hold); this.worker.postMessage({ pictures: this.queue.map(({ url, of }, id) => ({ id, url, whole: !!of.put, comesBack: !!of.pool })), ...this.order(), side: SIDE } satisfies Ask);
    while (!this.shown && this.worker) { this.look(); let n = 0; while (n < 4 && this.place()) n++; await (n ? pack.gpu.queue.onSubmittedWorkDone() : new Promise((r) => setTimeout(r, 8))); }
  }
  /** Now somebody needs the large picture of this path. */
  rouse(path: string): void { if (this.slept.has(path)) return; this.slept.add(path); const url = at(path); for (const l of this.queue) if (l.asleep && l.url === url) { l.asleep = false; l.of.asleep--; stale = true; } }
  /** While something is still missing right before the visitor, no more large pictures are asked for: they would share the line with it. */
  hold(on: boolean): void { if (this.held === on) return; this.held = on; this.worker?.postMessage({ hold: on } satisfies Hold); }
  /** From now on somebody is looking. */
  reveal(): void { this.shown = true; if (this.pack) this.settled(); }
  /** The city stands and everything that is wanted here is in place: the line is free for what only makes it better. */
  get idle(): boolean { return this.shown && !!this.pack && !this.due.size; }
  /** Once per frame. */
  update(dt: number): void {
    if (!this.shown) return; if (this.worker) { this.look(); if (this.place()) this.still = 0; else if (!this.due.size && this.still < TIDY && (this.still += dt) >= TIDY) this.pack!.rest(); }
    for (const g of this.groups) if (g.lod > 0 && !g.batches.some((b) => this.waits(b))) { const was = Math.ceil(g.lod * 16); g.lod = Math.max(0, g.lod - (dt * OVER) / SHARPEN); const now = Math.ceil(g.lod * 16); if (now !== was) for (const b of g.batches) this.clamp(this.pack!, b.texture!, now / 16); }
  }

  /** Puts what is still to come into a new order when the visitor stands elsewhere, or when more is known about what is seen from where. */
  private look(): void { if (stale || Math.hypot(here.x - this.ordered.x, here.z - this.ordered.z) > (this.due.size ? STEP : STRIDE)) this.worker!.postMessage(this.order() satisfies Order); }
  /** Numbers of all that is wanted now and not here yet: squares near the visitor, then whole pictures, then the other squares within reach. Of a page of which nobody has said yet what is seen from where, all. */
  private order(): Order {
    this.ordered.x = here.x; this.ordered.z = here.z; stale = false; const far = new Map<string, Float32Array>(), rank = (l: Large): number => (!l.of.cut ? 1e6 : l.far <= NEAR ? l.far : 2e6 + Math.min(l.far, 1e5));
    for (const g of this.groups) for (const b of g.batches) if (b.cut) { const d = new Float32Array(b.pool ? b.cut : b.paths.length * b.cut).fill(Infinity).fill(0, 0, b.pool?.always ?? 0), s = seen.get(b.name) ?? []; for (let i = 0; i < s.length; i += 3) { const k = s[i]!, q = (s[i + 1]! - here.x) ** 2 + (s[i + 2]! - here.z) ** 2; if (q < d[k]!) d[k] = q; } far.set(b.name, d); }
    for (const l of this.queue) if (l.of.cut) l.far = Math.sqrt(far.get(l.of.name)![l.k]!);
    const again = this.groups.flatMap((g) => g.batches.flatMap((b) => (b.pool ? this.choose(b, b.pool) : [])));
    const ids = this.queue.map((l, id) => ({ l, id })).filter(({ l }) => !l.placed && !l.asleep && (!l.of.cut || l.far <= REACH || (this.shown && !seen.has(l.of.name)))).sort((a, b) => rank(a.l) - rank(b.l) || a.id - b.id).map(({ id }) => id);
    this.due = new Set(ids); this.settled(); return again.length ? { order: ids, again } : { order: ids };
  }
  /** Tells whoever waits for it that nothing more is wanted for now. */
  private settled(): void { if (!this.due.size && this.shown) this.finish();
  }
  /** Whether a texture still has to be shown from its small copies. */
  private waits(b: Batch): boolean { if (!b.cut || !b.left) return b.left > b.asleep; if (!b.sharp && this.worker) b.sharp = !this.queue.some((l) => l.of === b && !l.placed && l.far <= NEAR); return !b.sharp; }
  private got({ id, parts, status }: Squares): void {
    const of = this.queue[id]!; if (parts && of.of.pool && !of.of.pool.take(of.k)) { for (const p of parts) { p.img.close(); this.worker?.postMessage({ placed: true } satisfies Placed); } this.due.delete(id); stale = true; this.worker?.postMessage({ order: [...this.due], again: [id] } satisfies Order); return; } // (the visitor was faster)
    if (parts) { this.open.set(of, parts.length); for (const p of parts) this.squares.push({ of, img: p.img, x: of.x + p.x, y: of.y + p.y }); return; }
    console.warn(`stays blurred: ${of.url}`); if (status === 404) missing(); of.of.failed = true; this.complete(of, id);
  }
  /** Puts the next square into its texture, as soon as there is one. */
  private place(): boolean {
    const k = this.squares.findIndex((s) => s.of.of.texture); if (k < 0) return false;
    const { of, x, y, img } = this.squares.splice(k, 1)[0]!, left = this.open.get(of)! - 1; if (of.of.pool) of.of.pool.put(img, of.k, x, y, !left); else if (of.of.put) of.of.put(img, of.k); else this.pack!.piece(img, of.of.texture!, of.layer, x, y); this.worker?.postMessage({ placed: true } satisfies Placed);
    if (left) this.open.set(of, left); else { this.open.delete(of); shelved(of.of.key)?.placed.add(of.url); this.complete(of, this.queue.indexOf(of)); } return true;
  }
  private complete(l: Large, id: number): void {
    const b = l.of; l.placed = true; this.due.delete(id); this.settled(); if (b.pool) return; b.left--; if (!--this.left) { this.worker?.terminate(); this.worker = undefined; this.pack!.rest(); this.finish(); }
    if (!b.left && !b.failed && !b.cut) { try { localStorage.setItem(KEY, JSON.stringify({ ...known(), [b.name]: markOf(b.paths) })); } catch { /* private window */ } }
    const g = b.group; if (!this.shown && g.lod && !g.batches.some((q) => this.waits(q))) { g.lod = 0; for (const q of g.batches) this.clamp(this.pack!, q.texture!, 0); } // nobody has seen it blurred
  }
  /** Keeps the sampler of a texture from looking at the levels above `lod`. PlayCanvas has no setting for that, so it gets a sampler of ours. */
  private clamp(pack: Packer, t: pc.Texture, lod: number): void {
    const edge = t.addressU === pc.ADDRESS_REPEAT ? 'repeat' : 'clamp-to-edge', own = t as unknown as { impl: { samplers: GPUSampler[] }; renderVersionDirty: number };
    own.impl.samplers[0] = pack.gpu.createSampler({ addressModeU: edge, addressModeV: edge, magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: t.anisotropy, lodMinClamp: lod }); own.renderVersionDirty = pack.device.renderVersion + 1;
  }
}
