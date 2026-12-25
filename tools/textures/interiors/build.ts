/**
 * Makes the finished pictures of the rooms: public/textures/rooms/*.webp and rooms.json.
 *   bun tools/textures/interiors/build.ts trace <room…> [--spp 500]   needs the graphics chip; keeps films in data/raw/rooms
 *   bun tools/textures/interiors/build.ts bake <room…>                films → clean pictures without loss (processor only), removes the films
 *   bun tools/textures/interiors/build.ts pack [room…] [--quality 84] all baked rooms → files for the city; with names only these, everything else stays as it is (for when data/raw is older than the city)
 *   bun tools/textures/interiors/build.ts hd <room…> [--spp 32]       baked rooms → <room>.hd.webp, picture A alone, twice as wide, for whoever stands right in front of the glass
 *                                                                    (needs the graphics chip for about 4 s per room; again whenever a room was baked again)
 *   bun tools/textures/interiors/build.ts solid <room…> [--spp 256]   baked rooms → <room>.solid.bin + <room>.t.webp, the room as a mesh with its light, for whoever stands close by (solid.ts; graphics chip)
 *   bun tools/textures/interiors/build.ts far [--with <rooms.json>]   far sheets anew from the finished files alone, for when two branches each brought rooms; --with takes over entries that are missing here
 *   bun tools/textures/interiors/build.ts spots                      where people are and what they do, from the models into rooms.json; no graphics chip (pack does it, too)
 * `all` stands for every room of ROOM_NAMES, the ones behind upper windows (UPPER), the halls (HALLS) and the entrances (LOBBIES).
 *
 * A room is seen three times from the same eye: A everything, B without what is marked `front`, C only what is marked `fixed`.
 * Sheet of a room: A on top, below it B and C at half size, below them, very small, the share of daylight in all three.
 * Behind things that B and C leave out, light and daylight are filled in from the surroundings (heal.ts).
 * A second sheet without loss: red = nearness 1 / (1 + distance behind the glass / EYE_Z), green = thickness of what is seen there.
 */
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { placesOf } from './facts.ts';
import { flags } from '../../lib/browser.ts';
import { RAW } from '../fetch.ts';
import { TILE_SHEET } from '../../../src/shared/solids.ts';
import { DAYLIGHT_DIV, nearMin, ROOM_ORDER, ROOM_SHEET as S, STAGES, THICK_MAX, UPPER } from '../../../src/shared/rooms.ts';
import { denoise } from './denoise.ts';
import { develop, exposure } from './develop.ts';
import { heal } from './heal.ts';
import { renderRooms, type Take } from './render.ts';
import { EYE_Y, eyeZ } from './scene.ts';

const root = resolve(import.meta.dir, '../../..'), OUT = join(root, 'public/textures/rooms'), DIR = join(RAW, 'rooms'), eye = [null, EYE_Y, null] as unknown as [number, number, number];
const { pos, f } = flags(), [what, ...list] = pos, every = ROOM_ORDER, names = list[0] === 'all' ? [...every] : list;
type Info = Omit<Take, 'film'>;
mkdirSync(DIR, { recursive: true });
const film = (n: string, id: string) => join(DIR, `${n}.${id}.f32`), facts = (n: string) => join(DIR, `${n}.json`), linear = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), code = (v: number) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));

async function trace(): Promise<void> {
  const spp = Number(f.spp ?? 500), upper = (n: string) => n !== 'lobby' && ([...UPPER, ...STAGES] as readonly string[]).includes(n); // `lobby` also lies behind the ground floor of apartment towers, close to the street
  // the eye stands in front of the middle of the room; rooms tell their width only once built, so the page works that out
  await renderRooms(names, { shots: (n) => [{ id: 'a', size: S.w, spp, hide: 0, eye }, ...(upper(n) ? [] : [{ id: 'b', size: S.w / 2, spp, hide: 2, eye }, { id: 'c', size: S.w / 2, spp, hide: 3, eye }])], done: async (n, r) => {
    for (const [id, t] of r.takes) await Bun.write(film(n, id), new Uint8Array(t.film.buffer, t.film.byteOffset, t.film.byteLength));
    await Bun.write(facts(n), JSON.stringify({ spots: r.spots, mirror: r.mirror, pulse: r.pulse, open: r.open, whole: r.whole, ...(r.top ? { top: r.top } : {}), ...(r.way ? { way: r.way } : {}), ...(r.once ? { once: r.once } : {}), ...(r.rides ? { rides: r.rides } : {}), takes: [...r.takes.values()].map(({ film: x, ...i }) => (void x, i)) }));
  } });
}

/** One view → its pictures, half as high as traced: the rooms are about twice as wide as high. `front`: nearness of what stands in front of this view. */
function finish(t: Take, k: number, front?: Uint8Array): { rgb: Buffer; near: Uint8Array; thick: Uint8Array; share: Float32Array; w: number; h: number } {
  const n = t.size, h = n / 2, E = n * n * 12, E_Z = eyeZ(t.room[0]!), low = nearMin(t.room[2]!, t.room[0]!), clean = denoise(t.film, n, { room: t.room, eye: t.eye }), rgb = Buffer.alloc(n * h * 3), near = new Uint8Array(n * h), thick = new Uint8Array(n * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < n; x++) {
    const a = 2 * y * n + x, b = a + n, o = y * n + x, da = t.film[E + a * 3 + 1]!, db = t.film[E + b * 3 + 1]!, q = da <= db ? a : b; // of two pixels the nearer one stands for both
    near[o] = Math.max(0, Math.min(255, Math.round(((1 / (1 + Math.min(da, db) / E_Z) - low) / (1 - low)) * 255))); thick[o] = Math.min(255, Math.ceil(Math.sqrt(Math.min(1, t.film[E + q * 3 + 2]! / THICK_MAX)) * 255));
  }
  // where something in front was taken away, no light reached the floor and the wall behind it: filled in from around
  if (front) { const m = Math.sqrt(front.length / (n * h)), F = n * m, whole = heal(clean, t.film, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let gone = false; for (let b = -3; b <= 3 && !gone; b += 3) for (let a = -3; a <= 3 && !gone; a += 3) { const X = Math.min(n - 1, Math.max(0, x + a)), Y = Math.min(h - 1, Math.max(0, (y >> 1) + b)); gone = front[Y * m * F + X * m]! > near[Y * n + X]! + 2; } if (gone) for (let c = 0; c < 3; c++) clean[(y * n + x) * 4 + c] = whole[(y * n + x) * 4 + c]!; } }
  const full = develop(clean, n, k); for (let y = 0; y < h; y++) for (let x = 0; x < n; x++) for (let a = (2 * y * n + x) * 3, c = 0; c < 3; c++) rgb[(y * n + x) * 3 + c] = code((linear[full[a + c]!]! + linear[full[a + n * 3 + c]!]!) / 2);
  // share of daylight, D / (D + lamps) under a sky of brightness 1, from sums over squares: single pixels are far too noisy. Blurred twice, light has no hard edges
  const d = DAYLIGHT_DIV, sw = n / d, sh = h / d; let share: Float32Array = new Float32Array(sw * sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { let day = 0, all = 0; for (let b = 0; b < d * 2; b++) for (let a = 0; a < d; a++) { const i = (y * d * 2 + b) * n + x * d + a, l = 0.2126 * t.film[i * 4]! + 0.7152 * t.film[i * 4 + 1]! + 0.0722 * t.film[i * 4 + 2]!, m = Math.min(1, 4 / Math.max(l * k, 1e-6)); day += t.film[E + i * 3]! * m; all += (t.film[E + i * 3]! + l * k) * m; } share[y * sw + x] = all < 0.004 * d * d * 2 ? -1 : day / all; }
  // squares without any light at all take it from their neighbours
  for (let left = true, turn = 0; left && turn < 60; turn++) { left = false; const o = share.slice(); for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { if (share[y * sw + x]! >= 0) continue; let s = 0, m = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < sw && Y < sh && share[Y * sw + X]! >= 0) { s += share[Y * sw + X]!; m++; } } if (m) o[y * sw + x] = s / m; else left = true; } share = o; }

  for (let pass = 0; pass < 2; pass++) { const o = new Float32Array(sw * sh); for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { let s = 0, m = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= sw || Y >= sh) continue; const g = (a ? 1 : 2) * (b ? 1 : 2); s += share[Y * sw + X]! * g; m += g; } o[y * sw + x] = s / m; } share = o; }
  return { rgb, near, thick, share: share.map((v) => Math.max(0, v)), w: n, h };
}

async function bake(n: string): Promise<void> {
  const info = (await Bun.file(facts(n)).json()) as { takes: Info[]; done?: object }, takes = new Map<string, Take>(); if (!existsSync(film(n, 'a'))) return void console.log(`${n}: no films`);
  for (const t of info.takes) takes.set(t.id, { ...t, film: new Float32Array(await Bun.file(film(n, t.id)).arrayBuffer()) });
  const t0 = performance.now(), a = takes.get('a')!, k = exposure(a.film, a.size, a.ev), colour = Buffer.alloc(S.w * S.h * 3), depth = Buffer.alloc(S.w * S.hd * 3), sum = [0, 0, 0], day = [0, 0, 0]; let front: Uint8Array | undefined;
  for (const [id, x0, y0, sx] of [['a', 0, 0, 0], ['b', 0, S.w / 2, S.share[2]], ['c', S.w / 2, S.w / 2, S.share[2] * 1.5]] as const) {
    const t = takes.get(id); if (!t) continue; const p = finish(t, k, front); front ??= p.near;
    for (let y = 0; y < p.h; y++) { p.rgb.copy(colour, ((y0 + y) * S.w + x0) * 3, y * p.w * 3, (y + 1) * p.w * 3); for (let x = 0; x < p.w; x++) { const o = ((y0 + y) * S.w + x0 + x) * 3, i = y * p.w + x; depth[o] = p.near[i]!; depth[o + 1] = p.thick[i]!; } }
    const sw = p.w / DAYLIGHT_DIV, sh = p.h / DAYLIGHT_DIV; for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) colour.fill(Math.round(p.share[y * sw + x]! * 255), ((S.share[1] + y) * S.w + sx + x) * 3, ((S.share[1] + y) * S.w + sx + x) * 3 + 3);
    if (id === 'a') for (let y = 0; y < p.h; y += 4) for (let x = 0; x < p.w; x += 4) { const s = p.share[Math.floor(y / DAYLIGHT_DIV) * sw + Math.floor(x / DAYLIGHT_DIV)]!, i = (y * p.w + x) * 3; for (let c = 0; c < 3; c++) { const v = (linear[p.rgb[i + c]!]! * 16) / (p.w * p.h); sum[c]! += v; day[c]! += (v * s) / Math.max(0.05, 1 - s); } }
  }
  await sharp(colour, { raw: { width: S.w, height: S.h, channels: 3 } }).png({ compressionLevel: 6 }).toFile(join(DIR, `${n}.c.png`)); await sharp(depth, { raw: { width: S.w, height: S.hd, channels: 3 } }).png({ compressionLevel: 6 }).toFile(join(DIR, `${n}.d.png`));
  await Bun.write(facts(n), JSON.stringify({ ...info, done: { room: a.room, /** mean light of the lamps and of the day */ lamp: sum.map((v) => +v.toFixed(4)), day: day.map((v) => +v.toFixed(4)), layers: takes.size } }));
  for (const t of info.takes) rmSync(film(n, t.id), { force: true }); console.log(`${n.padEnd(12)} baked in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}

/** Rooms with lettering that can be read from the street: half of the shops show their room mirrored, these never. */
const READABLE = new Set(['cafe', 'diner', 'counter', 'cannabis', 'liquor', 'optician', 'gallery', 'pub', 'books']);

/** What rooms.json says of a baked room. */
async function factsOf(n: string) {
  const j = (await Bun.file(facts(n)).json()) as { spots: object[]; mirror: boolean; pulse: boolean; open?: boolean; whole?: boolean; top?: number; way?: number; once?: object[]; rides?: object[]; done: { room: number[]; lamp: number[]; day: number[]; layers: number } }; return { j, entry: { room: j.done.room, lamp: j.done.lamp, day: j.done.day, ...(j.mirror === false || READABLE.has(n) ? { mirror: false } : {}), ...(j.pulse ? { pulse: true } : {}), ...(j.open ? { open: true } : {}), ...(j.whole ? { whole: true } : {}), ...(j.top ? { top: j.top } : {}), ...(j.way ? { way: j.way } : {}), ...(j.once ? { once: j.once } : {}), ...(j.rides ? { rides: j.rides } : {}), ...extra(n), ...(j.spots.length ? { spots: j.spots } : {}) } };
}
async function own(n: string, quality: number, whole = false): Promise<[number, number]> { const c = await sharp(join(DIR, `${n}.c.png`)).webp({ quality, effort: 5, smartSubsample: true }).toBuffer(); if (whole) { await Bun.write(join(OUT, `${n}.webp`), c); return [c.length, 0]; } const d = await sharp(join(DIR, `${n}.d.png`)).webp({ lossless: true, effort: 5 }).toBuffer(); await Bun.write(join(OUT, `${n}.webp`), c); await Bun.write(join(OUT, `${n}.d.webp`), d); return [c.length, d.length]; }

const COLS = 2, ROWS = 14, CW = S.w / 1.5, CH = CW / 2, SHARE = S.share[2];
/** Small picture and share of daylight of one room. */
type Tile = { a: Buffer; b: Buffer };
/** Out of the large picture of a room. */
const tileOf = async (src: string): Promise<Tile> => ({ a: await sharp(await sharp(src).extract({ left: 0, top: 0, width: S.w, height: S.w / 2 }).toBuffer()).resize(CW, CH, { kernel: 'lanczos3' }).png().toBuffer(), b: await sharp(src).extract({ left: 0, top: S.share[1], width: SHARE, height: SHARE / 2 }).png().toBuffer() });
/** The sheets with the small pictures of all rooms in the order of ROOM_ORDER; `same` tells which of them stay as they are. */
async function sheets(have: readonly string[], tile: (n: string) => Promise<Tile>, same: (s: number) => boolean = () => false): Promise<[string[], number]> {
  const far: string[] = [], n = COLS * ROWS; let bytes = 0;
  for (let s = 0; s * n < every.length; s++) {
    far.push(`far${s}.webp`); if (same(s)) continue; const part = every.slice(s * n, (s + 1) * n).map((q, i) => (have.includes(q) ? q : have[(s * n + i) % have.length]!)), tiles: { input: Buffer; left: number; top: number }[] = [];
    for (const [i, q] of part.entries()) { const t = await tile(q), x = i % COLS, y = Math.floor(i / COLS); tiles.push({ input: t.a, left: x * CW, top: y * CH }, { input: t.b, left: COLS * CW + x * SHARE, top: y * (SHARE / 2) }); }
    const q = await sharp({ create: { width: COLS * CW + COLS * SHARE, height: Math.ceil(part.length / COLS) * CH, channels: 3, background: '#000' } }).composite(tiles).webp({ quality: 80, effort: 5, smartSubsample: true }).toBuffer(); await Bun.write(join(OUT, `far${s}.webp`), q); bytes += q.length;
  }
  return [far, bytes];
}

/**
 * Far sheets from the finished files alone, and the rooms of another rooms.json that this one lacks. A sheet in which nothing is new stays as it is; rooms upstairs have no file of their own,
 * so they are taken out of the sheet they are in.
 */
async function far(fresh: readonly string[] = []): Promise<void> {
  const at = join(OUT, 'rooms.json'), all = (await Bun.file(at).json()) as { far: string[]; order: string[]; rooms: Record<string, object> }, more = f.with ? ((await Bun.file(resolve(f.with)).json()) as typeof all).rooms : {}, was = all.order, n = COLS * ROWS, news = new Set(fresh); for (const q in more) if (!all.rooms[q]) { all.rooms[q] = more[q]!; news.add(q); }
  const old = await Promise.all(all.far.map(async (q) => Buffer.from(await Bun.file(join(OUT, q)).arrayBuffer()))), own = (q: string) => join(OUT, `${q}.webp`), have = every.filter((q) => all.rooms[q] && (existsSync(own(q)) || was.includes(q)));
  const [sheet, bytes] = await sheets(have, async (q) => {
    if (existsSync(own(q))) return tileOf(own(q)); const i = was.indexOf(q), src = old[Math.floor(i / n)]!, x = i % COLS, y = Math.floor((i % n) / COLS);
    return { a: await sharp(src).extract({ left: x * CW, top: y * CH, width: CW, height: CH }).png().toBuffer(), b: await sharp(src).extract({ left: COLS * CW + x * SHARE, top: y * (SHARE / 2), width: SHARE, height: SHARE / 2 }).png().toBuffer() };
  }, (s) => { const a = every.slice(s * n, (s + 1) * n); return a.join() === was.slice(s * n, (s + 1) * n).join() && !a.some((q) => news.has(q)); });
  const lost = Object.keys(all.rooms).filter((q) => !have.includes(q as (typeof every)[number])); if (lost.length) throw new Error(`rooms without a place in the order: ${lost.join(', ')}`);
  await Bun.write(at, JSON.stringify({ far: sheet, order: every, rooms: Object.fromEntries(have.map((q) => [q, all.rooms[q]])) })); console.log(`${sheet.length} far sheets of ${have.length} rooms, ${(bytes / 1e6).toFixed(1)} MB written; missing: ${every.filter((q) => !have.includes(q)).join(', ') || 'none'}`); await listed();
}
/** Baked rooms join those that are there: their own files, their entry, the sheet they are in. */
async function add(): Promise<void> { const at = join(OUT, 'rooms.json'); for (const n of names) { const all = (await Bun.file(at).json()) as { rooms: Record<string, object> }; const { j, entry } = await factsOf(n); all.rooms[n] = entry; await own(n, Number(f.quality ?? 84), j.whole); await Bun.write(at, JSON.stringify(all)); } await far(names); }

async function pack(): Promise<void> {
  const quality = Number(f.quality ?? 84), rooms: Record<string, unknown> = {}, have = every.filter((n) => existsSync(join(DIR, `${n}.c.png`))); mkdirSync(OUT, { recursive: true }); let bytes = 0, near = 0;
  for (const n of have) { const { j, entry } = await factsOf(n); rooms[n] = entry; if (j.done.layers < 3 && !j.whole) continue; const [p, q] = await own(n, quality, j.whole); bytes += p; near += q; }
  // far away and in reflections every room is a single small picture; they come in sheets of 2 × 14, each with its daylight share to the right.
  // The shaders count on the order, so a room that is still missing shows another one
  const [sheet, farBytes] = await sheets(have, (n) => tileOf(join(DIR, `${n}.c.png`)));
  await Bun.write(join(OUT, 'rooms.json'), JSON.stringify({ far: sheet, order: every, rooms })); const known = new Set([...have.flatMap((n) => [`${n}.webp`, `${n}.d.webp`, `${n}.hd.webp`, `${n}.solid.bin`, `${n}.t.webp`]), ...sheet, 'rooms.json']); for (const q of readdirSync(OUT)) if (!known.has(q)) console.log(`not used any more: ${q}`);
  console.log(`${have.length} of ${every.length} rooms; pictures ${(bytes / 1e6).toFixed(1)} MB, depth ${(near / 1e6).toFixed(1)} MB, far set ${(farBytes / 1e6).toFixed(1)} MB; missing: ${every.filter((n) => !have.includes(n)).join(', ') || 'none'}`);
}

/** What there is of a room beside its picture: the city asks only for that. */
const extra = (n: string) => ({ ...(existsSync(join(OUT, `${n}.hd.webp`)) ? { hd: true } : {}), ...(existsSync(join(OUT, `${n}.solid.bin`)) ? { solid: existsSync(join(OUT, `${n}.t.webp`)) ? 2 : 1 } : {}) });
async function listed(): Promise<void> {
  const at = join(OUT, 'rooms.json'), all = (await Bun.file(at).json()) as { rooms: Record<string, { hd?: boolean; solid?: number; spots?: object[] }> }; for (const [n, r] of Object.entries(all.rooms)) { const { spots, hd: _, solid: __, ...rest } = r; all.rooms[n] = { ...rest, ...extra(n), ...(spots ? { spots } : {}) }; } await Bun.write(at, JSON.stringify(all));
}

/** Sharp pictures: light of the finished ones, surfaces looked at again. As good as fits into 700 KB. */
async function hd(): Promise<void> {
  const most = Number(f.most ?? 700) * 1000, size = S.w * 2, jobs: Promise<void>[] = [], todo = names.filter((n) => existsSync(join(DIR, `${n}.c.png`))), left = names.filter((n) => !todo.includes(n)); if (left.length) console.log(`not baked yet: ${left.join(', ')}`); mkdirSync(OUT, { recursive: true }); let bytes = 0;
  const write = async (n: string, rgb: Uint8Array): Promise<void> => {
    const im = () => sharp(rgb, { raw: { width: size, height: size / 2, channels: 3 } }); if (f.png) await im().png({ compressionLevel: 3 }).toFile(join(resolve(f.png), `${n}.hd.png`));
    let q = Number(f.quality ?? 84), b = await im().webp({ quality: q, effort: 5, smartSubsample: true }).toBuffer(); while (b.length > most && q > 40) { q -= 6; b = await im().webp({ quality: q, effort: 5, smartSubsample: true }).toBuffer(); }
    await Bun.write(join(OUT, `${n}.hd.webp`), b); bytes += b.length; console.log(`${n}.hd.webp ${(b.length / 1000).toFixed(0)} KB, quality ${q}`);
  };
  await renderRooms(todo, { shots: [], refine: { size, spp: Number(f.spp ?? 32), done: (n, rgb) => void jobs.push(write(n, rgb)) } }); await Promise.all(jobs);
  await listed();
  console.log(`${jobs.length} sharp pictures, ${(bytes / 1e6).toFixed(1)} MB`);
}

/** The rooms as meshes, for whoever stands close by: <room>.solid.bin and the tiles for what picture A does not show, <room>.t.webp. */
async function solid(): Promise<void> {
  const todo = names.filter((n) => existsSync(join(DIR, `${n}.c.png`))), jobs: Promise<void>[] = []; mkdirSync(OUT, { recursive: true }); let bytes = 0;
  await renderRooms(todo, { shots: [], solid: { spp: Number(f.spp ?? 256), tiles: (n, rgba) => void jobs.push(sharp(rgba, { raw: { width: TILE_SHEET, height: TILE_SHEET, channels: 4 } }).webp({ quality: Number(f.quality ?? 86), alphaQuality: 80, effort: 5, smartSubsample: true, exact: true } as object).toBuffer().then(async (b) => { await Bun.write(join(OUT, `${n}.t.webp`), b); bytes += b.length; console.log(`${n}.t.webp ${(b.length / 1000).toFixed(0)} KB`); })), done: (n, file) => { const b = Bun.gzipSync(file as Uint8Array<ArrayBuffer>, { level: 9 }); jobs.push(Bun.write(join(OUT, `${n}.solid.bin`), b).then(() => void (bytes += b.length))); console.log(`${n}.solid.bin ${(b.length / 1000).toFixed(0)} KB (${(file.length / 1000).toFixed(0)} KB)`); } } });
  await Promise.all(jobs); await listed(); console.log(`${todo.length} rooms, ${(bytes / 1e6).toFixed(1)} MB`);
}

/** Where people are and what they do comes from the models, not from the pictures: after a change there this alone has to run. */
async function spots(): Promise<void> {
  const at = join(OUT, 'rooms.json'), all = (await Bun.file(at).json()) as { rooms: Record<string, Record<string, unknown>> }; let n = 0;
  for (const [name, r] of Object.entries(all.rooms)) { const p = placesOf(name); if (!p) continue; const { spots: _, way: __, once: ___, rides: ____, shows: _____, ...rest } = r; all.rooms[name] = { ...rest, ...(p.way ? { way: p.way } : {}), ...(p.once ? { once: p.once } : {}), ...(p.rides ? { rides: p.rides } : {}), ...(p.shows ? { shows: p.shows } : {}), ...(p.spots.length ? { spots: p.spots.map(({ yaw, ...s }) => ({ ...s, yaw: Math.round(yaw * 1000) / 1000 })) } : {}) }; n += p.spots.length; }
  await Bun.write(at, JSON.stringify(all)); console.log(`${n} places for people`);
}

// a connection of the closed browser can keep the process alive for minutes
if (what === 'trace' || what === 'hd' || what === 'solid') { await (what === 'hd' ? hd() : what === 'solid' ? solid() : trace()); process.exit(process.exitCode ?? 0); } else if (what === 'bake') for (const n of names) await bake(n); else if (what === 'pack') { await (list.length && list[0] !== 'all' ? add() : pack()); await spots(); } else if (what === 'far') await far(); else if (what === 'spots') await spots(); else { console.error('usage: build.ts trace|bake|pack|far|hd|solid|spots'); process.exit(2); }
