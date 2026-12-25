/**
 * Finds the walls of Kensington Market that people see from the street and that have no shop, and gives each of the longer ones a painting; roller doors in the lanes get
 * a square one. Between the new paintings hang those of public/textures/art.webp, so that hardly any comes twice. Everything goes into a file of its own, public/data/murals.json, so nothing here touches what extras.ts paints.
 *
 *   bun tools/data/murals.ts [--dry]        after kensington.ts and extras.ts; needs market-art.json (bun tools/art/market.ts)
 */
import { CURB_H } from '../../src/shared/geo-ref.ts';
import { FacadeStyle as S } from '../../src/shared/city-types.ts';
import type { ArtFile, ExtrasFile, MuralsFile } from '../../src/world/extras-types.ts';
import { RISE } from '../../src/world/rowroofs.ts';
import { flags } from '../lib/browser.ts';
import { baked } from '../lib/where.ts';
import { loadSite, type Wall } from './extras/site.ts';
import { lineLen, pointAt, r2, r3 } from './streets-geom.ts';

const within = (x: number, z: number): boolean => x > -1440 && z > -1400 && x < -1128 && z < -1040, HOLY = /synagogue|church|school|temple|anshei|kiever|fire|hospital|community|library/i;
const STREETS = /^(Augusta Avenue|Baldwin Street|Kensington Avenue|Kensington Place|Nassau Street|Saint Andrew Street|St\.? Andrew Street|Denison Square|Fitzroy Terrace|Littlehayes Lane|Wales Avenue|Bellevue Avenue)$/;
/** Houses with small windows: on the others blinds and glass would cut the paintings to pieces. */ const PLAIN = new Set<number>([S.BrickVictorian, S.BrickWarehouse, S.BrickHouse]);
const rgb = (h: string): number => (parseInt(h.slice(1, 3), 16) | (parseInt(h.slice(3, 5), 16) << 8) | (parseInt(h.slice(5, 7), 16) << 16) | (255 << 24)) >>> 0;
/** Colour of the wall around each painting. */
const AROUND: Record<string, string> = { jungle: '#1b1030', houses: '#3b2f86', fruit: '#f07a9d', heron: '#135a7c', name: '#1f9fa8', tiles: '#23222f', dreamer: '#4a2578', wheels: '#e5ae35', door_fish: '#1b4f8f', door_eyes: '#c9332d', door_waves: '#7b3a90', door_bloom: '#1c2440', door_market: '#dd8e1c', door_sun: '#2385a3' };
/** `mural_` are those on the page of tools/art/murals.ts. */ const LARGE = ['name', 'jungle', 'houses', 'mural_tiger', 'fruit', 'mural_octopus', 'heron', 'mural_jay', 'tiles', 'mural_portrait', 'dreamer', 'mural_koi', 'wheels', 'mural_raccoon', 'mural_hello', 'mural_whale', 'mural_astronaut', 'mural_monsters', 'mural_curious', 'mural_robot'], LOW = ['door_waves', 'door_eyes', 'door_fish', 'door_bloom', 'door_market', 'door_sun'], DOORS = ['door_toucan', 'door_tiles', 'door_fruit', 'door_houses', 'door_heron', 'door_tiles_b'];

const { f } = flags(), site = await loadSite({ yards: true }), art = (await Bun.file(baked('market-art.json')).json()) as ArtFile, old = (await Bun.file(baked('art.json')).json()) as ArtFile, x = (await Bun.file(baked('extras.json')).json()) as ExtrasFile, pic = (id: string): number => { const i = id.startsWith('mural_') ? old.pictures.findIndex((p) => p.id === id) : art.pictures.findIndex((p) => p.id === `market_${id}`); if (i < 0) throw new Error(`no picture ${id}`); return i; };
const eyes: [number, number][] = []; for (const e of site.streets.edges) { if (e.elev || !e.name || !STREETS.test(e.name)) continue; const L = lineLen(e.pts); for (let s = 1; s < L; s += 3) { const p = pointAt(e.pts, s); if (within(p.x, p.z)) eyes.push([p.x, p.z]); } }
const taken = new Set(x.prints.filter((p) => p[0]! >= 0 && p[4]! > 4.5).map((p) => p[1]!)), painted = (w: Wall): boolean => [...taken].some((i) => { const q = x.walls[i]!; return Math.hypot(q[0] - w.x0, q[1] - w.z0) < 0.1 && Math.abs(Math.cos(q[2]) * w.dx + Math.sin(q[2]) * w.dz) > 0.99; });
/** From how many places on the streets a point 0.4 m before the wall can be seen. */
const seen = (w: Wall, u: number): number => { const px = w.x0 + w.dx * u + w.nx * 0.4, pz = w.z0 + w.dz * u + w.nz * 0.4; if (site.solid.inside(px, pz)) return 0; let n = 0; for (const [ex, ez] of eyes) { const dx = px - ex, dz = pz - ez, d = Math.hypot(dx, dz); if (d < 3 || d > 42 || -(dx * w.nx + dz * w.nz) / d < 0.18) continue; if (site.solid.ray(ex, ez, dx / d, dz / d, d) >= d - 0.05) n += 1 / (1 + d / 20); } return n; };

const out: MuralsFile = { walls: [], coats: [], prints: [], papers: [], old: [] }, found: { w: Wall; top: number; at: number; score: number }[] = [];
for (const w of site.walls) {
  const mx = w.x0 + (w.dx * w.L) / 2, mz = w.z0 + (w.dz * w.L) / 2; if (!within(mx, mz) || w.shops.length || w.L < 4.2 || HOLY.test(w.b.name ?? '') || (w.front && w.b.use === 1) || !PLAIN.has(w.b.style) || painted(w)) continue;
  const top = Math.min(9.4, (w.b.roof ? w.b.y1 - RISE * 0.55 : w.b.y1) - 0.4); if (top < 2.7) continue; let best = 0, at = 0, sum = 0; for (let u = 0.8; u < w.L - 0.4; u += 1.2) { const s = seen(w, u); sum += s; if (s > best) { best = s; at = u; } } if (best > 0.55) found.push({ w, top, at, score: sum + best * 3 });
}
found.sort((a, b) => b.score - a.score || a.w.x0 - b.w.x0);
const no = (w: Wall): number => out.walls.push([r2(w.x0), r2(w.z0), Math.round(Math.atan2(w.dz, w.dx) * 1e3) / 1e3]) - 1, coat = (c: string): number => { const v = rgb(c), i = out.coats.indexOf(v); return i < 0 ? out.coats.push(v) : i + 1; }, spots: { x: number; z: number; id: string }[] = []; let turn = [0, 0];
for (const { w, top, at } of found) {
  if (spots.length >= 34) break; const y0 = CURB_H + 0.12, h = top - y0, big = h > 3 && w.L > 6.2, W = Math.min(w.L - 0.3, 2 * h), H = W / 2; if (H < 1.9) continue; const a = Math.max(0.15, Math.min(w.L - 0.15 - W, at - W / 2)), mx = w.x0 + w.dx * (a + W / 2), mz = w.z0 + w.dz * (a + W / 2); if (spots.some((s) => Math.hypot(s.x - mx, s.z - mz) < 7)) continue;
  // the next one of the deck that hangs nowhere near
  const deck = big ? LARGE : LOW, k = big ? 0 : 1; let id = deck[turn[k]! % deck.length]!; for (let i = 0; i < deck.length; i++) { const q = deck[(turn[k]! + i) % deck.length]!; if (!spots.some((s) => s.id === q && Math.hypot(s.x - mx, s.z - mz) < 130)) { id = q; break; } } turn[k]!++; const n = no(w); spots.push({ x: mx, z: mz, id });
  if (w.L - W > 0.6 || h - H > 0.5) out.prints.push([-1, n, 0.08, r2(y0 - 0.1), r2(w.L - 0.16), r2(h + 0.1), 3, coat(AROUND[id] ?? '#23222f')]); (id.startsWith('mural_') ? out.old : out.prints).push([pic(id), n, r2(a), r2(y0 + (h - H) * 0.35), r2(W), r2(H), 4]);
}
let doors = 0; for (const [px, y, pz, yaw, size = 1] of x.things['roller_door'] ?? []) { if (!within(px!, pz!)) continue; const v = Math.abs(Math.sin(px! * 3.7 + pz! * 9.1)); if (v < 0.35) continue; const id = DOORS[Math.floor(v * 977) % DOORS.length]!; out.papers.push([pic(id), 5, r3(px! - Math.sin(yaw!) * 0.052), r3(y! + 1.27 * size), r3(pz! - Math.cos(yaw!) * 0.052), yaw!, 2.3, 2.3]); doors++; }
console.log(`murals: ${spots.length} walls of ${found.length} that can be seen, ${doors} roller doors; ${spots.map((s) => `${s.id} ${s.x.toFixed(0)},${s.z.toFixed(0)}`).join('; ')}`); if (f.dry !== 'true') await Bun.write(baked('murals.json'), JSON.stringify(out));
