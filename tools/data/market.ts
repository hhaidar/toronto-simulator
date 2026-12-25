/**
 * Puts the goods of Kensington Market on the pavement: what every shop sells stands before its own window, awnings hang over it, clothes hang under the awnings, painted
 * posts stand at the kerb of Baldwin Street, blue blocks with plants close off the curb-lane cafés of Augusta Avenue, a labyrinth is painted on the road.
 *
 * Only adds to extras.json, under names that begin with mk_, and takes its own things of an earlier run away first: a second run changes nothing.
 *
 *   bun tools/data/market.ts [--dry]        after kensington.ts, extras.ts, patios.ts and tools/signs/build.ts
 */
import { CURB_H } from '../../src/shared/geo-ref.ts';
import type { PatiosFile } from '../../src/shared/patios-types.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import { Part, type SignsFile } from '../../src/world/signs.ts';
import { flags } from '../lib/browser.ts';
import { baked } from '../lib/where.ts';
import { loadSite, yawOf } from './extras/site.ts';
import { r2 } from './streets-geom.ts';

const BOX = [-1440, -1400, -1128, -1034] as const, within = (x: number, z: number): boolean => x > BOX[0] && z > BOX[1] && x < BOX[2] && z < BOX[3];
type Row = 'mk_greens' | 'mk_tropic' | 'mk_cartons' | 'mk_sacks' | 'mk_fish' | 'mk_flowers' | 'mk_rail' | 'mk_table' | 'fruit_stand' | 'clothes_rack';
type Hung = 'mk_dresses' | 'mk_jackets' | 'mk_tees' | 'mk_hivis';
/** What stands before a shop, one after the other from the door, and what hangs over it. */
interface Show { rows: Row[]; hung?: Hung[]; cloth?: string; plain?: true }
const FRUIT: Show = { rows: ['mk_greens', 'mk_tropic', 'fruit_stand', 'mk_greens'], cloth: '#b8322a' }, BULK: Show = { rows: ['mk_sacks', 'mk_cartons', 'mk_sacks'], cloth: '#2f6b46' }, OLD: Show = { rows: ['mk_rail', 'mk_table', 'clothes_rack', 'mk_rail'], hung: ['mk_dresses', 'mk_jackets', 'mk_tees'], cloth: '#7d3a78', plain: true };
/** Shops of which photographs or their own trade say what they put out. The first word that is part of the name counts. */
const SHOPS: [string, Show][] = [
  ['Nomnom Fruit', { ...FRUIT, rows: ['mk_tropic', 'mk_greens', 'fruit_stand', 'mk_tropic'] }], ['Augusta Fruit', { ...FRUIT, cloth: '#2f7a3f' }], ['Latin Taste', { rows: ['mk_tropic', 'mk_sacks'], cloth: '#c8881c' }], ['Caribbean Corner', { rows: ['mk_tropic', 'mk_cartons', 'mk_tropic'], cloth: '#2c7f4d' }], ['Zhi Fong', { rows: ['mk_greens', 'mk_cartons', 'mk_greens', 'mk_tropic'], cloth: '#b8322a' }],
  ['Vida', { rows: ['fruit_stand', 'mk_greens'], cloth: '#33363c' }], ['Moonbean', { rows: [], cloth: '#b03328' }], ['Carlos House of Spice', { ...BULK, cloth: '#a8281f' }], ['International Herbs', BULK], ['Fong on Foods', { rows: ['mk_greens', 'mk_sacks'], cloth: '#2f6b46' }], ['Tutti Frutti', { ...BULK, cloth: '#c47a1c' }], ['Organic Press', { rows: ['mk_greens', 'mk_flowers'], cloth: '#3f7d43' }],
  ['Coral Sea', { rows: ['mk_fish', 'mk_cartons'], cloth: '#2467a8' }], ['Sea Kings', { rows: ['mk_fish', 'mk_fish'], cloth: '#2467a8' }], ['Global Cheese', { rows: ['mk_cartons'], cloth: '#c79a22' }], ['Cheese Magic', { rows: ['mk_cartons'], cloth: '#d1a51e' }], ['6x8', { rows: ['mk_cartons', 'mk_greens'], cloth: '#2f7a5a' }], ['Eol Naturals', { rows: ['mk_flowers'] }], ['B&J', { rows: ['mk_cartons'] }],
  ['House of Moses', { rows: ['mk_flowers', 'mk_flowers', 'mk_flowers'], cloth: '#d6a91a' }], ['Wilbe Bloomin', { rows: ['mk_flowers', 'mk_flowers', 'mk_flowers', 'mk_flowers'], cloth: '#4a8a56' }],
  ['Shoneys', { rows: ['mk_rail', 'mk_table', 'mk_rail'], hung: ['mk_hivis', 'mk_tees', 'mk_hivis'], cloth: '#d9b11c', plain: true }], ['work wear', { rows: ['mk_table', 'mk_rail'], hung: ['mk_hivis', 'mk_hivis'], cloth: '#7d6d44', plain: true }], ["Tom's Place", { rows: [], hung: [], cloth: '#25533c', plain: true }], ['Kensington Jerk', { rows: ['mk_cartons', 'mk_greens', 'mk_cartons', 'mk_tropic'], cloth: '#a32a24' }], ['Longboard', { rows: ['mk_table'] }], ['Bike House', { rows: [] }], ['Cyclery', { rows: [], cloth: '#b03328' }], ['Futbol', { rows: ['mk_rail'], hung: ['mk_tees'] }],
  ['Tribal Eye', { rows: ['mk_table'], hung: ['mk_dresses'], cloth: '#2467a8', plain: true }], ['Aion Amor', { rows: ['mk_table'], cloth: '#8c2c3c', plain: true }], ['Blackbird', { rows: [], cloth: '#22242a', plain: true }], ["Sanagan", { rows: [], cloth: '#5a4030', plain: true }], ["Jimmy's", { rows: [], cloth: '#7a4a2c', plain: true }],
];
/** Where the wall of that house begins. */ const CORNER = [-1271.15, -1210.02] as const;
const CLOTHS = ['#7d3a78', '#1f7f7b', '#b8322a', '#d1a51e', '#33519a', '#c4587e', '#3f7d43', '#33363c'], rgb = (h: string): number => parseInt(h.slice(1, 3), 16) | (parseInt(h.slice(3, 5), 16) << 8) | (parseInt(h.slice(5, 7), 16) << 16);
const hash = (x: number, z: number): number => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };

const { f } = flags(), path = baked('extras.json'), x = (await Bun.file(path).json()) as ExtrasFile, signs = (await Bun.file(baked('signs.json')).json()) as SignsFile, patios = (await Bun.file(baked('patios.json')).json()) as PatiosFile, site = await loadSite({ yards: true });
const { claim, fits, file } = site, count: Record<string, number> = {};
// goods of extras.ts in this quarter go: this file knows better what each shop sells
for (const id of Object.keys(x.things)) if (id.startsWith('mk_')) x.things[id] = x.things[id]!.filter(([, , c]) => c! > -900); // king-street.ts hangs some of these awnings elsewhere
for (const id of ['clothes_rack', 'fruit_stand', 'produce_boxes']) x.things[id] = (x.things[id] ?? []).filter(([a, , c]) => !within(a!, c!));
const put = (id: string, px: number, y: number, pz: number, yaw: number, size = 1, tint?: number): void => { (x.things[id] ??= []).push([r2(px), r2(y), r2(pz), r2(yaw), ...(tint !== undefined ? [size, tint] : size !== 1 ? [size] : [])]); count[id] = (count[id] ?? 0) + 1; };
const SMALL: Record<string, number> = { milk_crates: 0.35, cart: 0.4, bags_a: 0.5, bags_b: 0.45, bags_c: 0.65, cardboard: 0.55, pallets: 0.7, patio_rail: 0.7, patio_heater: 0.4, busker_spot: 1.2 };
for (const id in x.things) for (const [a, y, c] of x.things[id]!) if (y! < 1 && within(a!, c!) && SMALL[id]) claim(a!, c!, SMALL[id]!); for (const [a, c] of x.poles) if (within(a, c)) claim(a, c, 0.35);

// ---- awnings that shops have already
const awned = new Set((signs.parts ?? []).filter((p) => p[0] === Part.Awning || p[0] === Part.Canopy || p[0] === Part.Marquee).map((p) => p[1]!)), index = new Map(file.shops.map((s, i) => [`${s.b}|${s.e}|${s.u0}`, i])), number = new Map(file.buildings.map((b, i) => [b, i]));
let bare = 0; const corner = site.walls.find((w) => w.b.y0 < 1 && within(w.x0, w.z0) && Math.hypot(w.x0 - CORNER[0], w.z0 - CORNER[1]) < 0.6)?.b; if (!corner) console.log('not found: the red house at the corner of St. Andrew Street');
for (const w of site.walls) for (const s of w.shops) {
  const um = (s.u0 + s.u1) / 2, mx = w.x0 + w.dx * um, mz = w.z0 + w.dz * um; if (!within(mx, mz)) continue; const clothes = s.kind === 'fashion' || s.type === 'streetwear', named = SHOPS.find(([n]) => s.name.includes(n))?.[1];
  const h = hash(mx, mz), show: Show | null = named ?? (clothes ? { ...OLD, cloth: CLOTHS[Math.floor(h * CLOTHS.length)]! } : s.type === 'gifts' ? { rows: ['mk_table', 'mk_rail'], hung: ['mk_tees'], cloth: CLOTHS[Math.floor(h * CLOTHS.length)]! } : s.type === 'florist' ? { rows: ['mk_flowers', 'mk_flowers'] } : s.kind === 'grocery' || s.type === 'market' ? { ...FRUIT, cloth: CLOTHS[Math.floor(h * CLOTHS.length)]! } : ['cafe', 'bakery', 'counter', 'bistro', 'sweets', 'noodles'].includes(s.type) && h < 0.55 ? { rows: [], cloth: CLOTHS[Math.floor(h * 7.7 * CLOTHS.length) % CLOTHS.length]!, plain: h < 0.3 ? true : undefined } as Show : null);
  if (!show) continue; const yaw = yawOf(w.nx, w.nz), at = (u: number, d: number): [number, number] => [w.x0 + w.dx * u + w.nx * d, w.z0 + w.dz * u + w.nz * d], head = Math.min(w.b.groundH - 0.75, 3.1), from = s.u0 + 0.12, to = s.u1 - 0.12;
  // goods beside the door; where the pavement is narrow only what is not deep
  let k = 0; for (let u = from + 0.85; u < to - 0.8 && show.rows.length; u += 0.15) {
    if (u > s.door[0] - 0.95 && u < s.door[1] + 0.95) continue; let id: Row = show.rows[k % show.rows.length]!; const deep = id === 'mk_greens' || id === 'mk_tropic', d = deep ? 0.47 : id === 'mk_rail' || id === 'clothes_rack' ? 0.58 : 0.52, [px, pz] = at(u, d); if (!fits(px, pz, 0.46, { wall: -0.12, lane: 0.05 })) continue;
    if (deep) { const [qx, qz] = at(u, 0.95); if (!fits(qx, qz, 0.35, { wall: -0.1, lane: 0.1 })) id = 'fruit_stand'; } put(id, px, CURB_H, pz, yaw + (hash(px, pz) - 0.5) * (id === 'mk_rail' ? 0.12 : 0.04)); for (const o of [-0.5, 0, 0.5]) claim(px + w.dx * o, pz + w.dz * o, 0.42); k++; u += 1.72;
  }
  if (!k && show.rows.length) bare++;
  // clothes on bars before the wall, over the rails, never over the door
  if (show.hung?.length && head > 2.3) { let i = 0; for (let u = from + 0.95; u < to - 0.9; u += 0.15) { if (u > s.door[0] - 0.92 && u < s.door[1] + 0.92) continue; const [px, pz] = at(u, 0.03); put(show.hung[i++ % show.hung.length]!, px, CURB_H + Math.min(0, head - 2.62), pz, yaw); u += 1.78; } }
  // an awning over the whole front, if the sign maker has not hung one there
  const no = index.get(`${number.get(w.b)}|${w.b.outer.findIndex((_, i) => i % 2 === 0 && Math.abs(w.b.outer[i]! - w.x0) < 0.02 && Math.abs(w.b.outer[i + 1]! - w.z0) < 0.02) / 2}|${s.u0}`);
  if (show.cloth && head > 2.55 && no !== undefined && !awned.has(no)) { const L = to - from, n = Math.max(1, Math.round(L / 2.4)), id = show.plain ? 'mk_awning_plain' : 'mk_awning', y = CURB_H + Math.min(head - 2.78, 0.3); if (Math.abs(L - n * 2.4) < 0.9 || n > 1) { const step = Math.min(2.4, L / n), room = Math.min(...[0.3, 0.5, 0.7].map((t) => { const [a, c] = at(from + L * t, 0.4); return site.road.near(a, c, 3).d; })); const kind = room < 1.75 ? 'mk_awning_small' : id; for (let i = 0; i < n; i++) { const [px, pz] = at((from + to) / 2 + (i - (n - 1) / 2) * step, 0.005 + (step < 2.39 ? (i % 2) * 0.012 : 0)); put(kind, px, y, pz, yaw, 1, rgb(show.cloth)); } } }
}

// ---- the red house at the corner of St. Andrew Street: its striped awnings go round the corner, also over the shop that is to let
for (const w of site.walls) if (w.b === corner && w.nz > 0.9 && w.L > 6) { const n = Math.floor((w.L - 0.2) / 2.4); for (let i = 0; i < n; i++) { const u = w.L / 2 + (i - (n - 1) / 2) * 2.4; put('mk_awning', w.x0 + w.dx * u + w.nx * 0.005, CURB_H, w.z0 + w.dz * u + w.nz * 0.005, yawOf(w.nx, w.nz), 1, rgb('#a32a24')); } }

// ---- Baldwin Street: painted posts along the north kerb, from Augusta to Kensington Avenue
const COLOURS = ['#d23b2c', '#e9b51d', '#2c8f86', '#3458a8', '#d56f9b', '#5f9a3b', '#e07a26', '#7b4a9c'];
{ let last = -1e9, i = 0; for (let px = -1376; px < -1284; px += 0.25) { if (px - last < 2.6) continue; const pz = [-1287.2, -1288, -1288.8, -1289.6, -1290.4].find((q) => !site.road.inside(px, q) && site.road.near(px, q, 0.42).d === Infinity && site.road.near(px, q, 1.15).d < Infinity); if (pz === undefined || !fits(px, pz, 0.1, { lane: 0.02, kerb: 0.2 })) continue; put(['mk_post_a', 'mk_post_b', 'mk_post_c'][i % 3]!, px, CURB_H, pz, (i * 2.1) % 6, 1, rgb(COLOURS[(i * 5) % COLOURS.length]!)); claim(px, pz, 0.12); last = px; i++; } }
// ---- blue blocks at both ends of the curb-lane cafés on Augusta Avenue (their decks are in patios.json)
{ const decks = (patios.things['deck'] ?? []).filter(([a, , c]) => a! < -1370 && a! > -1400 && within(a!, c!)).map(([a, , c]) => [a!, c!] as const).sort((p, q) => p[1] - q[1]), runs: (readonly [number, number])[][] = []; for (const d of decks) { const r = runs.at(-1); if (r && d[1] - r.at(-1)![1] < 2.6 && Math.abs(d[0] - r.at(-1)![0]) < 1.5) r.push(d); else runs.push([d]); }
  for (const r of runs) { const a = r[0]!, b = r.at(-1)!; for (const [px, pz] of [[a[0], a[1] - 2.1], [b[0], b[1] + 2.1]] as const) if (site.road.inside(px, pz) && site.clear(px, pz, 0.4) && !site.crossing.any(px, pz, 2.5)) { put('mk_block', px, 0, pz, 0); claim(px, pz, 0.9); } } }
// ---- the labyrinth on the road, where Augusta Avenue is closed on the last Sundays of the months
put('mk_labyrinth', -1384.2, 0, -1396, 0);

// ---- the fronts of the two synagogues stand before the walls of their houses: from the outer corner of one tower to that of the other
for (const [id, name] of [['mk_minsk', /minsk/i], ['mk_kiever', /kiever/i]] as const) { const b = file.buildings.find((q) => q.y0 < 1 && name.test(q.name ?? '')); if (!b) { console.log('not found:', id); continue; }
  const o = b.outer, n = o.length / 2, low = [...Array(n).keys()].sort((p, q) => o[q * 2 + 1]! - o[p * 2 + 1]!), south = low.filter((i) => o[i * 2 + 1]! > o[low[0]! * 2 + 1]! - 1).sort((p, q) => o[p * 2]! - o[q * 2]!), a = south[0]!, e = south.at(-1)!, ax = o[a * 2]!, az = o[a * 2 + 1]!, bx = o[e * 2]!, bz = o[e * 2 + 1]!, L = Math.hypot(bx - ax, bz - az); put(id, (ax + bx) / 2, CURB_H, (az + bz) / 2, yawOf(-(bz - az) / L, (bx - ax) / L)); }

for (const id of Object.keys(x.things)) if (!x.things[id]!.length) delete x.things[id];
console.log(`market: ${Object.entries(count).map(([k, v]) => `${k} ${v}`).join(', ')}; ${bare} shops without room for their goods`); if (f.dry !== 'true') await Bun.write(path, JSON.stringify(x));
