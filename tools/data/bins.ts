/**
 * Which bin stands where.
 *
 *   bun tools/data/bins.ts [--dry]        after extras.ts; does nothing the second time
 *
 * 1. Every 'bin' of streets.json gets its look (BIN_LOOKS): in the green the pair of carts with its sign, along the streets one of the three makes that the
 *    City's list of July 2026 has, the new steel one mostly downtown, and mostly the same one for a whole block, as they are exchanged. They are wider than
 *    the bin that all of them were before: whichever would touch a post or a tree moves along the kerb.
 * 2. Carts in lanes and beside houses become a green, a blue and a black one, never two of a kind in a row while one is missing. Those that curb.ts puts
 *    outside shops keep the colours of whoever empties them; they are told apart by their size.
 * 3. What curb.ts has stuck on a bin moves to a plain part of its new side.
 */
import { baked } from '../lib/where.ts';
import { BIN_LOOKS, type BinLook } from '../../src/shared/bin-looks.ts';
import type { BuildingsFile, StreetsFile } from '../../src/shared/city-types.ts';
import type { PatiosFile } from '../../src/shared/patios-types.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import { Field, PointGrid, polysToSet, polySet } from './streets-geom.ts';

const DRY = process.argv.includes('--dry'), read = async <T>(f: string): Promise<T> => (await Bun.file(baked(f)).json()) as T;
const s = await read<StreetsFile>('streets.json'), e = await read<ExtrasFile>('extras.json'), built = (await read<BuildingsFile>('buildings.json')).buildings.filter((b) => b.y0 < 2.1 && b.y1 > 0.6);
const r2 = (v: number): number => Math.round(v * 100) / 100, r3 = (v: number): number => Math.round(v * 1000) / 1000, tally: Record<string, number> = {}, count = (k: string): void => { tally[k] = (tally[k] ?? 0) + 1; };
/** 0..1 by place, always the same. */
const chance = (x: number, z: number, k: number): number => { let h = Math.imul(Math.round(x * 100) + k * 7919, 0x9e3779b1) ^ Math.imul(Math.round(z * 100) - k * 104729, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32; };

// ---- 1. looks ----
const road = new Field(polysToSet(s.road)), grass = new Field(polysToSet(s.grass)), house = new Field(polySet(built.map((b) => [b.outer]))), paths = Field.lines(s.walkEdges.map((w) => { const a = s.walkNodes[w.a]!, b = s.walkNodes[w.b]!; return [a.x, a.z, b.x, b.z]; }));
const crossing = new PointGrid<number>(6); for (const w of s.walkEdges) if (w.kind === 1) for (const i of [w.a, w.b]) { const q = s.walkNodes[i]!; crossing.add(q.x, q.z, 1); }
/** What a bin must not touch, with its radius: posts are thin, the rest is as wide as it is. */
const THICK: Record<string, number> = { bin: 0.7, bench: 0.75, bike_ring: 0.3, bike_parked: 0.4, bike_share: 0.5, bike_ebike: 0.5, bike_dock: 0.3, bike_kiosk: 0.4, bike_map: 0.4, bike_smart: 0.4, hydrant: 0.22, utility_box: 0.42, mailbox: 0.36, news_box: 0.3, planter: 0.7, info_kiosk: 0.5, picnic_table: 0.95, muskoka_chair: 0.5, transit_shelter: 1.6, hotdog_cart: 1.2, food_truck: 3.2, subway_entrance: 2.6, patio_set: 0.8, patio_umbrella: 0.8, hoarding: 1.2, scaffold: 1.2, tower_crane: 2.5, dumpster: 0.95, manhole: 0, pigeon: 0, gull: 0, subway_grate: 0 };
const things = new PointGrid<{ id: string; r: number }>(4), stand = (id: string, x: number, z: number, r = THICK[id] ?? 0.14): void => { if (r > 0) things.add(x, z, { id, r }); };
for (const [id, x, z] of s.furniture) if (id !== 'bin') stand(id, x, z); for (const l of s.lamps) stand('lamp', l[0], l[1], 0.13); for (const t of s.trees) stand('tree', t[0], t[1], 0.22); for (const g of s.signals) stand('signal', g[0]!, g[1]!, 0.17);
for (const p of e.poles) stand('pole', p[0]!, p[1]!, 0.17); for (const [id, l] of Object.entries(e.things)) for (const q of l) if (q[1]! < 1) stand(id, q[0]!, q[2]!, /^(bags|cardboard|cart|pallets|milk|produce)/.test(id) ? 0.38 : THICK[id] ?? 0.14);
const terraces = Bun.file(baked('patios.json')); if (await terraces.exists()) { const p = (await terraces.json()) as PatiosFile; for (const q of p.seats) stand('seat', q.x, q.z, 0.5); for (const l of Object.values(p.things)) for (const q of l) stand('patio', q[0]!, q[2]!, 0.3); }
/** Half the width, how far each reaches to the front and to the back. */
const SIZE: Record<BinLook, readonly [number, number, number]> = { bin: [0.71, 0.29, 0.3], bin_steel: [0.71, 0.29, 0.3], bin_pedal: [0.71, 0.44, 0.34], bin_park: [0.8, 0.45, 0.5] };
const local = (yaw: number, dx: number, dz: number): [number, number] => { const c = Math.cos(yaw), q = Math.sin(yaw); return [dx * c - dz * q, dx * q + dz * c]; }, world = (x: number, z: number, yaw: number, u: number, v: number): [number, number] => { const c = Math.cos(yaw), q = Math.sin(yaw); return [x + c * u + q * v, z - q * u + c * v]; };
const touches = (look: BinLook, x: number, z: number, yaw: number): string | null => { const [w, f, b] = SIZE[look]; for (const q of things.within(x, z, 4)) { const [u, v] = local(yaw, q.x - x, q.z - z); if (Math.hypot(Math.max(0, Math.abs(u) - w), Math.max(0, -f - v, v - b)) < q.v.r) return q.v.id; } return null; };
const corners = (look: BinLook, x: number, z: number, yaw: number): [number, number][] => { const [w, f, b] = SIZE[look]; return [[-w, -f], [0, -f], [w, -f], [w, b], [0, b], [-w, b]].map(([u, v]) => world(x, z, yaw, u!, v!)); };
/** What ground a corner may stand on: not worse than where the bin stood before. */
const off = (look: BinLook, x: number, z: number, yaw: number): number => corners(look, x, z, yaw).filter(([a, b]) => road.inside(a, b) || house.inside(a, b)).length;
const inGreen = (x: number, z: number): boolean => { if (road.near(x, z, 6).d < 6) return false; let n = 0; for (let i = 0; i < 24; i++) { const a = i * 2.4, r = 1.5 + i * 0.36; if (grass.inside(x + Math.cos(a) * r, z + Math.sin(a) * r)) n++; } return n >= 8; };
const kerbLook = (x: number, z: number): number => { const core = Math.hypot((x - 100) / 1050, (z + 500) / 900) < 1, bx = Math.round(x / 130), bz = Math.round(z / 130), h = chance(x, z, 1) < 0.72 ? chance(bx, bz, 2) : chance(x, z, 3), a = core ? 0.54 : 0.32, b = core ? 0.2 : 0.22; return h < a ? 0 : h < a + b ? 1 : 2; };
const moved: { x: number; z: number; yaw: number; nx: number; nz: number; look: BinLook }[] = [], stuck: string[] = [];
const fresh = s.furniture.filter((q) => q[0] === 'bin' && q[4] === undefined); for (const q of s.furniture) if (q[0] === 'bin' && q[4] !== undefined) stand('bin', q[1], q[2]);
for (const q of fresh) {
  const [, x, z, yaw] = q, free = (look: BinLook, a: number, b: number): boolean => !touches(look, a, b, yaw) && !things.nearest(a, b, 0.01) && off(look, a, b, yaw) <= off('bin', x, z, yaw); let look = kerbLook(x, z), at: [number, number] | null = null;
  if (inGreen(x, z)) { search: for (const v of [0, 0.25, 0.5, 0.75, 1]) for (let i = 0; i < 11; i++) { const u = (i & 1 ? -1 : 1) * Math.ceil(i / 2) * 0.2, [a, b] = world(x, z, yaw, u, v); if (free('bin_park', a, b) && paths.near(a, b, 0.75).d >= 0.75) { at = [a, b]; look = 3; break search; } } }
  // along the kerb, no nearer to a crossing or to the line of the walkers than it was
  const line = Math.min(0.6, paths.near(x, z, 0.6).d) - 0.02, cross = Math.min(2.2, crossing.nearest(x, z, 2.2)?.d ?? 9);
  if (!at) for (let i = 0; i < 121 && !at; i++) { const [a, b] = world(x, z, yaw, (i & 1 ? -1 : 1) * Math.ceil(i / 2) * 0.05, 0); if (free(BIN_LOOKS[look]!, a, b) && (i === 0 || (paths.near(a, b, 0.6).d >= line && (crossing.nearest(a, b, 2.2)?.d ?? 9) >= cross))) at = [a, b]; }
  if (!at) stuck.push(`${touches(BIN_LOOKS[look]!, x, z, yaw)} at ${x}, ${z}`); else if (Math.hypot(at[0] - x, at[1] - z) > 0.02) count('moved aside');
  const nx = r2(at?.[0] ?? x), nz = r2(at?.[1] ?? z); moved.push({ x, z, yaw, nx, nz, look: BIN_LOOKS[look]! }); q[1] = nx; q[2] = nz; q[4] = look; stand('bin', nx, nz); count(BIN_LOOKS[look]!);
}

// ---- 3. stickers and tags: they lie on the sides of the old bin, 1.5 mm before a face 0.53 m from its middle, or on its back ----
const near = new PointGrid<(typeof moved)[number]>(4); for (const m of moved) near.add(m.x, m.z, m); const FOOT = 0.15;
// (a new run of extras.ts sticks them on bins that have their look already)
const done = new Set(moved.map((m) => `${m.nx},${m.nz}`)); for (const q of s.furniture) if (q[0] === 'bin' && !done.has(`${q[1]},${q[2]}`)) near.add(q[1], q[2], { x: q[1], z: q[2], yaw: q[3], nx: q[1], nz: q[2], look: BIN_LOOKS[q[4] ?? 0]! });
e.papers = e.papers.filter((p) => {
  for (const { v: m } of near.within(p[2]!, p[4]!, 0.62)) {
    const [u, v] = local(m.yaw, p[2]! - m.x, p[4]! - m.z), side = Math.abs(Math.abs(u) - 0.5315) < 0.004 && Math.abs(v) < 0.156, tag = Math.abs(v - 0.246) < 0.004 && Math.abs(u) < 0.006; if (!side && !tag) continue; if (m.look === 'bin_park') { count('stickers gone'); return false; }
    const pedal = m.look === 'bin_pedal', [nu, nv, y] = side ? [Math.sign(u) * (pedal ? 0.6685 : 0.6715), v, pedal ? 0.785 + ((p[3]! - FOOT - 0.35) / 0.55) * 0.03 : 0.82 + ((p[3]! - FOOT - 0.35) / 0.55) * 0.16] : [0.12, pedal ? 0.3155 : 0.2635, pedal ? 0.785 : 0.9], k = side ? 1 : Math.min(1, (pedal ? 0.14 : 0.22) / p[7]!);
    const [x, z] = world(m.nx, m.nz, m.yaw, nu, nv); p[2] = r3(x); p[3] = r3(FOOT + y); p[4] = r3(z); p[6] = r3(p[6]! * k); p[7] = r3(p[7]! * k); count('stickers moved'); return true;
  }
  return true;
});

// ---- 2. one of each ----
const KINDS = ['cart_green', 'cart_blue', 'cart_black'] as const, carts = e.things.cart ?? [], first = carts.findIndex((c) => c.length > 4), shops = carts.filter((c) => c.length > 4), rows: number[][][] = [], keep: number[][] = [];
carts.forEach((c, i) => {
  if (c.length > 4) { keep.push(c); return; } if ((first >= 0 && i > first) || shops.some((q) => Math.hypot(q[0]! - c[0]!, q[2]! - c[2]!) < 0.85)) { keep.push([...c, 1]); return; }
  const l = rows.at(-1)?.at(-1), turn = l ? l[3]! - c[3]! : 9; if (l && Math.hypot(l[0]! - c[0]!, l[2]! - c[2]!) < 1 && Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < 0.35) rows.at(-1)!.push(c); else rows.push([c]);
});
const given = new PointGrid<number>(12);
for (const row of rows) { let left = [0, 1, 2]; for (const c of row) {
  // of those still missing in the row the one that is rarest close by, so that single ones down a street take turns as well
  const [x, , z] = c as [number, number, number], round = [0, 0, 0]; for (const q of given.within(x, z, 14)) round[q.v]! += 1; const last = given.nearest(x, z, 1)?.v ?? -1;
  if (!left.length) left = [0, 1, 2].filter((k) => k !== last); const k = left.reduce((a, b) => (round[b]! + chance(x, z, 10 + b) * 0.9 < round[a]! + chance(x, z, 10 + a) * 0.9 ? b : a)); left = left.filter((q) => q !== k); given.add(x, z, k); (e.things[KINDS[k]!] ??= []).push(c); count(KINDS[k]!);
} }
if (keep.length) e.things.cart = keep; else delete e.things.cart;

const row = rows.reduce<Record<number, number>>((m, r) => ({ ...m, [r.length]: (m[r.length] ?? 0) + 1 }), {});
console.log(Object.entries(tally).map(([k, v]) => `${v} ${k}`).join(', ') || 'nothing to do'); console.log(`rows of carts by length ${JSON.stringify(row)}; ${keep.length} carts of shops stay`); if (stuck.length) console.log(`${stuck.length} bins touch something and find no room: ${stuck.slice(0, 12).join('; ')}`);
if (!DRY && Object.keys(tally).length) { await Bun.write(baked('streets.json'), JSON.stringify(s)); await Bun.write(baked('extras.json'), JSON.stringify(e)); }
