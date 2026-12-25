/**
 * What hangs on the houses of King Street West between Spadina Avenue and Bathurst Street: awnings of the shops that photographs show with one, the slate roofs of the
 * hotel at Spadina, the tiled roof of number 613, clock and banners of the house at Portland Street (docs/credits/places-king-west.md).
 *
 * Only adds to extras.json and takes its own things of an earlier run away first: a second run changes nothing.
 *
 *   bun tools/data/king-street.ts [--dry]        after king-west.ts, places.ts, extras.ts, market.ts and tools/signs/build.ts
 */
import { CURB_H } from '../../src/shared/geo-ref.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import { Part, type SignsFile } from '../../src/world/signs.ts';
import { flags } from '../lib/browser.ts';
import { baked } from '../lib/where.ts';
import { loadSite, yawOf, type Wall } from './extras/site.ts';
import { r2 } from './streets-geom.ts';

const BOX = [-1800, -440, -1100, 20] as const, within = (x: number, z: number): boolean => x > BOX[0] && z > BOX[1] && x < BOX[2] && z < BOX[3];
/** Shop, a point near the middle of its front, awning, colour of the cloth, source. */
const AWNINGS: [string, number, number, 'mk_awning' | 'mk_awning_plain', string][] = [
  ['Chamberlains Pony Bar', -1541, -156, 'mk_awning', '#1b1b1e'], ['Chamberlains Pony Bar', -1545, -152, 'mk_awning', '#1b1b1e'], ['Public Gardens', -1525, -157, 'mk_awning_plain', '#1d4a38'], ['Ruby Soho', -1564.8, -153, 'mk_awning_plain', '#8e2230'],
];
/** The same along a wall without a shop: point on it, from and to in metres. */
const WALLS: [string, number, number, number, number, 'mk_awning' | 'mk_awning_plain', string][] = [['587, over the patio on Portland Street', -1564.8, -136, 0.2, 11.6, 'mk_awning_plain', '#8e2230']];
/** Models on a house: model, point on the wall, metres from the middle of the wall (to the right as seen from the street), height, colour. */
const PIECES: [string, number, number, number, number, string?][] = [
  ['kw_hotel', -1158.8, -174.85, 0, 0], ['kw_portal', -1158.8, -174.85, -0.9, CURB_H, '#b3261e'], ['kw_pent', -1625.6, -159.3, 0, 0], ['kw_sheaf', -1794.1, -162, 0, 0], ['kw_stone', -1458, -156, 0, 0], ['kw_cornice', -1590.4, -157.7, 0, 0],
  ['kw_clock', -1568.5, -158, -3.25, 3.95], ['kw_banner', -1568.5, -158, -3.72, 5.35, '#7d1c2c'], ['kw_banner', -1564.75, -153, 2.4, 5.35, '#7d1c2c'], ['kw_banner', -1564.75, -153, -1.6, 5.35, '#7d1c2c'],
  // the gable that two narrow houses share, on the eaves of the row (king-west.ts gives their height)
  // 519 to 529: arches over pairs of windows; timber fronts in the colours of the City's photograph, no names: the map has no shop there
  ['kw_arches', -1402.2, -155.1, -10.705, 0], ['kw_front', -1402.2, -155.1, -10.705, CURB_H, '#d8cfae'], ['kw_arches', -1402.2, -155.1, -6.423, 0], ['kw_front', -1402.2, -155.1, -6.423, CURB_H, '#33714f'], ['kw_arches', -1402.2, -155.1, -2.141, 0], ['kw_front', -1402.2, -155.1, -2.141, CURB_H, '#33714f'], ['kw_arches', -1402.2, -155.1, 2.141, 0], ['kw_front', -1402.2, -155.1, 2.141, CURB_H, '#33714f'], ['kw_arches', -1402.2, -155.1, 6.423, 0], ['kw_front', -1402.2, -155.1, 6.423, CURB_H, '#949ba0'], ['kw_arches', -1402.2, -155.1, 10.705, 0], ['kw_front', -1402.2, -155.1, 10.705, CURB_H, '#949ba0'],
  ['kw_yellow', -1670.2, -184.07, 0, 0],
  ['kw_gable_wide', -1633, -157.2, 0, 6.73], ['kw_gable', -1565.6, -381.1, 0, 6.15], ['kw_gable', -1543.3, -413, -5.2, 6.15], ['kw_gable', -1543.3, -413, 5.2, 6.15],
];
/** One piece beside the other along a whole wall: what, point on the wall, width of a piece, metres before the wall, and a second piece below it where no shop is. */
const ROWS: [string, string, number, number, number, number, string?][] = [
  ['123 Portland Street, bands', 'kw_bands', -1544, -345, 6.2, 0], ['the same on Adelaide Street', 'kw_bands', -1530, -328, 6.2, 0],
  ['500 and 510, piers', 'kw_gurney_a', -1274, -176.3, 4.35, 0, 'kw_gurney_foot'], ['520 and 522, piers', 'kw_gurney_b', -1323, -177.5, 4.35, 0, 'kw_gurney_foot'], ['522 on Brant Street, piers', 'kw_gurney_b', -1338.2, -200, 4.35, 0, 'kw_gurney_foot'],
  ['663, steel before the old front', 'kw_brace', -1751, -162.1, 4.4, 0.05], ['655, steel before the old front', 'kw_brace', -1735, -161.4, 4.4, 0.05],
  ['the station site, boards on King Street', 'kw_board', -1730, -185.6, 2.44, 2.2], ['the same, 666', 'kw_board', -1748, -187.7, 2.44, 4.3], ['the same, 668', 'kw_board', -1754, -187.25, 2.44, 3.85], ['the same on Bathurst Street', 'kw_board', -1758.6, -198, 2.44, 0.9],
];

const rgb = (h: string): number => parseInt(h.slice(1, 3), 16) | (parseInt(h.slice(3, 5), 16) << 8) | (parseInt(h.slice(5, 7), 16) << 16);
const { f } = flags(), path = baked('extras.json'), x = (await Bun.file(path).json()) as ExtrasFile, signs = (await Bun.file(baked('signs.json')).json()) as SignsFile, site = await loadSite({ yards: true }), count: Record<string, number> = {}, lost: string[] = [];
for (const id of Object.keys(x.things)) if (/^(mk|kw)_/.test(id)) x.things[id] = x.things[id]!.filter(([a, , c]) => !within(a!, c!));
const put = (id: string, px: number, y: number, pz: number, yaw: number, tint?: number): void => { (x.things[id] ??= []).push([r2(px), r2(y), r2(pz), r2(yaw), ...(tint !== undefined ? [1, tint] : [])]); count[id] = (count[id] ?? 0) + 1; };
const walls = site.walls.filter((w) => w.b.y0 < 1 && within(w.x0, w.z0)), off = (w: Wall, px: number, pz: number): number => { const u = Math.max(0, Math.min(w.L, (px - w.x0) * w.dx + (pz - w.z0) * w.dz)); return Math.hypot(px - w.x0 - w.dx * u, pz - w.z0 - w.dz * u); }, wallAt = (px: number, pz: number): Wall | undefined => walls.filter((w) => w.L > 2 && off(w, px, pz) < 1.5).sort((a, b) => off(a, px, pz) - off(b, px, pz))[0];
const shops = new Map(site.file.shops.map((s, i) => [`${s.b}|${s.name}|${s.u0}`, i])), number = new Map(site.file.buildings.map((b, i) => [b, i])), { fits } = site, has = new Set((signs.parts ?? []).filter((p) => p[0] === Part.Awning || p[0] === Part.Canopy || p[0] === Part.Marquee).map((p) => p[1]!));

/** Awnings side by side from one place on a wall to another, small ones where the pavement is narrow. */
function hang(w: Wall, u0: number, u1: number, id: string, cloth: string): void {
  const L = u1 - u0, n = Math.max(1, Math.round(L / 2.4)), step = Math.min(2.4, L / n), at = (u: number, d: number): [number, number] => [w.x0 + w.dx * u + w.nx * d, w.z0 + w.dz * u + w.nz * d], room = Math.min(...[0.3, 0.5, 0.7].map((t) => { const [a, c] = at(u0 + L * t, 0.4); return site.road.near(a, c, 3).d; })), y = CURB_H + Math.min(Math.min(w.b.groundH - 0.75, 3.1) - 2.78, 0.3);
  for (let i = 0; i < n; i++) { const [a, c] = at((u0 + u1) / 2 + (i - (n - 1) / 2) * step, 0.005 + (step < 2.39 ? (i % 2) * 0.012 : 0)); put(room < 1.75 ? 'mk_awning_small' : id, a, y, c, yawOf(w.nx, w.nz), rgb(cloth)); }
}
let already = 0;
for (const [name, px, pz, id, cloth] of AWNINGS) { let best: { w: Wall; s: Wall['shops'][number]; d: number } | null = null; for (const w of walls) for (const s of w.shops) { if (!s.name.includes(name)) continue; const u = (s.u0 + s.u1) / 2, d = Math.hypot(w.x0 + w.dx * u - px, w.z0 + w.dz * u - pz); if (d < 8 && (!best || d < best.d)) best = { w, s, d }; }
  if (!best) { lost.push(`${name} at ${px}, ${pz}`); continue; } if (has.has(shops.get(`${number.get(best.w.b)}|${best.s.name}|${best.s.u0}`) ?? -1)) { already++; continue; } hang(best.w, best.s.u0 + 0.12, best.s.u1 - 0.12, id, cloth); }
for (const [what, px, pz, u0, u1, id, cloth] of WALLS) { const w = wallAt(px, pz); if (w) hang(w, u0, Math.min(u1, w.L - 0.1), id, cloth); else lost.push(what); }
for (const [id, px, pz, right, y, tint] of PIECES) { const w = wallAt(px, pz); if (!w) { lost.push(`${id} at ${px}, ${pz}`); continue; } const m = w.L / 2 - right * (w.dx * -w.nz + w.dz * w.nx > 0 ? 1 : -1); put(id, w.x0 + w.dx * m + w.nx * 0.005, y, w.z0 + w.dz * m + w.nz * 0.005, yawOf(w.nx, w.nz), tint === undefined ? undefined : rgb(tint)); }
const tight: string[] = []; for (const [what, id, px, pz, step, out, foot] of ROWS) { const w = wallAt(px, pz); if (!w) { lost.push(what); continue; } const n = Math.max(1, Math.round(w.L / step)), g = w.L / n; let left = 0;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) * g, at = (d: number): [number, number] => [w.x0 + w.dx * u + w.nx * d, w.z0 + w.dz * u + w.nz * d], [a, c] = at(out); if (id === 'kw_brace' || id === 'kw_board') { const [qa, qc] = at(out + (id === 'kw_brace' ? 0.7 : 0)); if (!fits(qa, qc, 0.5, { wall: -0.2, lane: 0.1 })) { left++; continue; } }
    put(id, a, id === 'kw_brace' || id === 'kw_board' ? CURB_H : 0, c, yawOf(w.nx, w.nz)); if (foot && !w.shops.some((s) => s.u0 < u + g / 2 - 0.4 && s.u1 > u - g / 2 + 0.4)) put(foot, a, 0, c, yawOf(w.nx, w.nz)); }
  if (left) tight.push(`${what}: ${left} of ${n}`); }

// ---- the kerb before Gurney's foundry: old lamps with a globe among the tall ones, chains round the trees
{ let last = 1e9; for (let px = -1246; px > -1336; px -= 0.5) { if (last - px < 15.5) continue; const pz = Array.from({ length: 24 }, (_, i) => -170.6 - i * 0.2).find((q) => !site.road.inside(px, q) && site.road.near(px, q, 0.45).d === Infinity && site.road.near(px, q, 1.1).d < Infinity); if (pz === undefined || !fits(px, pz, 0.3, { lane: 0.02, kerb: 0.15 })) continue; put('kw_lamp', px, CURB_H, pz, 0); site.claim(px, pz, 0.35); last = px; } }
// ---- rust-brown boxes with shrubs before WVRST, where the pavement has room beside the way of the walkers
{ let n = 0; for (let px = -1597; px > -1609 && n < 3; px -= 0.4) { const pz = [-161, -161.4, -161.8, -162.2, -162.6].find((q) => [-0.75, 0, 0.75].every((d) => fits(px + d, q, 0.33, { lane: 0.02, kerb: 0.1 }))); if (pz === undefined) continue; put('kw_trough', px, CURB_H, pz, 0.02); for (const d of [-0.75, 0, 0.75]) site.claim(px + d, pz, 0.4); n++; px -= 1.7; } }
for (const t of site.streets.trees) { const [a, c] = t as unknown as number[]; if (a! > -1240 || a! < -1340 || c! > -172 || c! < -177) continue; if ([[-0.95, -0.65], [0.95, -0.65], [0.95, 0.65], [-0.95, 0.65]].every(([u, v]) => { const qx = a! + u!, qz = c! + v!; return !site.road.inside(qx, qz) && site.road.near(qx, qz, 0.2).d === Infinity && !site.solid.inside(qx, qz); })) put('kw_guard', a!, CURB_H, c!, 0.02); }

for (const id of Object.keys(x.things)) if (!x.things[id]!.length) delete x.things[id];
console.log(`King Street West: ${Object.entries(count).map(([k, v]) => `${k} ${v}`).join(', ')}; no room for ${tight.join(', ') || 'none'}; ${already} shops have an awning from the sign maker${lost.length ? `; NOT FOUND: ${lost.join('; ')}` : ''}`); if (f.dry !== 'true') await Bun.write(path, JSON.stringify(x));
