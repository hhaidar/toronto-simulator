/**
 * Along the kerb and on everything that stands there: banners of the neighbourhoods, posters and stickers, bags and bins for the
 * collection, what grocers put out, gratings of the subway.
 */
import { CURB_H, WORLD } from '../../../src/shared/geo-ref.ts';
import type { ArtFile, ExtrasFile } from '../../../src/world/extras-types.ts';
import { lineLen, PointGrid, pointAt, r2, r3 } from '../streets-geom.ts';
import { yawOf, type Site } from './site.ts';
import { downtown, NORTHERN, onSheet } from '../../../src/shared/sheets.ts';

/** As in src/world/prints.ts. */
const PAPER = 0, STICKER = 1, BANNER = 3, SPRAY = 5;
type Box = [number, number, number, number];
/** Which quarter hangs its banner where; the first that fits counts. */
type Hung = { id: string; streets: string[]; box?: Box; wood?: boolean };
const BANNERS: Hung[] = [...downtown<Hung>([
  { id: 'banner_chinatown', streets: ['Spadina Avenue'], box: [-1300, -1110, -1000, -800] }, { id: 'banner_chinatown', streets: ['Dundas Street West'], box: [-1380, -1200, -700, -900] },
  { id: 'banner_kensington', streets: ['Kensington Avenue', 'Augusta Avenue', 'Baldwin Street', 'Nassau Street', 'St. Andrew Street', 'Saint Andrew Street'], box: [-1420, -1400, -1130, -960], wood: true }, { id: 'banner_queen', streets: ['Queen Street West'], box: [-1400, -620, -400, -480] },
  { id: 'banner_entertainment', streets: ['King Street West', 'John Street', 'Peter Street', 'Blue Jays Way', 'Duncan Street', 'Adelaide Street West', 'Richmond Street West', 'Wellington Street West'], box: [-1400, -500, -330, 60] },
  { id: 'banner_waterfront', streets: ['Queens Quay West', 'Queens Quay East', 'Lower Simcoe Street', 'York Street', 'Bay Street'], box: [-1400, 420, 1180, 1160] }, { id: 'banner_yonge', streets: ['Yonge Street'], box: [250, -1400, 370, -440] },
  { id: 'banner_stlawrence', streets: ['Front Street East', 'The Esplanade', 'Wellington Street East', 'Market Street', 'Lower Jarvis Street', 'Church Street', 'Scott Street'], box: [330, -140, 1180, 260] }, { id: 'banner_kingeast', streets: ['King Street East', 'Adelaide Street East'], box: [330, -300, 1180, -60] },
  { id: 'banner_financial', streets: ['Bay Street', 'King Street West', 'Adelaide Street West', 'Richmond Street West', 'Wellington Street West', 'York Street', 'Yonge Street', 'Front Street West'], box: [-330, -470, 330, 200] },
]), ...onSheet<Hung>('valley', [
  { id: 'banner_greektown', streets: ['Danforth Avenue'], box: [-1185, 1690, -40, 1810], wood: true }, { id: 'banner_danforth', streets: ['Danforth Avenue'], wood: true }, { id: 'banner_riverside', streets: ['Queen Street East'], box: [-1845, 3730, -900, 3830], wood: true },
  { id: 'banner_donmills', streets: ['The Donway West', 'The Donway East', 'Don Mills Road', 'Lawrence Avenue East'], box: [1050, -4760, 1660, -3820] },
])];
/** Hills of a value over the map: centre x, z, reach in x, z, height. */
type Hill = [number, number, number, number, number];
const hills = (l: Hill[], base: number) => (x: number, z: number): number => Math.min(1, l.reduce((s, [cx, cz, rx, rz, h]) => s + h * Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2), base));
/** Where people stick things on poles. */
export const lively = hills([...downtown<Hill>([[-1150, -540, 420, 110, 1], [-1290, -1130, 230, 260, 1.1], [-1000, -1010, 300, 110, 0.8], [306, -900, 90, 420, 0.75], [600, -1000, 120, 400, 0.6], [-700, -540, 300, 80, 0.6], [-760, -160, 420, 70, 0.4], [700, -540, 300, 80, 0.55], [-1126, -700, 60, 420, 0.7]]), ...onSheet<Hill>('valley', [[-700, 1750, 900, 50, 0.7], [-1400, 3780, 420, 60, 0.8], [-1680, 2400, 60, 500, 0.4]])], 0.07);
/** Where bags stand on the pavement in the evening: main streets without lanes behind them. */
const bagged = hills([...downtown<Hill>([[-1130, -540, 420, 70, 1], [-1290, -1130, 200, 240, 1.2], [-1060, -1005, 300, 80, 1], [306, -900, 60, 420, 0.8], [600, -1000, 90, 400, 0.55], [-760, -160, 420, 60, 0.6], [640, -150, 420, 60, 0.45], [700, -540, 300, 70, 0.6], [560, 0, 300, 80, 0.5]]), ...onSheet<Hill>('valley', [[-700, 1750, 900, 50, 0.6], [-1400, 3780, 420, 60, 0.7]])], 0.05);

export function alongKerbs(site: Site, art: ArtFile, out: ExtrasFile): void {
  const { streets, R, claim, fits, wallBeyond, road } = site, pic = new Map(art.pictures.map((p, i) => [p.id, i])), aspect = (i: number) => art.pictures[i]!.w / art.pictures[i]!.h, ids = (k: string) => art.pictures.flatMap((p, i) => (p.id.startsWith(k) ? [i] : []));
  const posters = ids('poster_'), stickers = ids('sticker_'), tags = ids('tag_'), throws = ids('throw_'), any = <T>(a: readonly T[]): T => a[Math.floor(R() * a.length)]!, within = (b: Box | undefined, x: number, z: number) => !b || (x > b[0] && z > b[1] && x < b[2] && z < b[3]);
  const sheet = (p: number, kind: number, x: number, y: number, z: number, yaw: number, w: number, h: number, radius = 0, roll = 0, hue = 0, when = 0): void => { const q = [p, kind, r3(x), r3(y), r3(z), r2(yaw), r3(w), r3(h), r3(radius), r2(roll), Math.round(hue * 10) / 10, when]; while (!q.at(-1)) q.pop(); out.papers.push(q); };
  const thing = (id: string, x: number, y: number, z: number, yaw: number, size = 1, set = out.things): void => { (set[id] ??= []).push([r2(x), r2(y), r2(z), r2(yaw), ...(Math.abs(size - 1) < 0.005 ? [] : [r2(size)])]); }, count: Record<string, number> = {}, tally = (k: string, n = 1) => { count[k] = (count[k] ?? 0) + n; };
  const segs = new PointGrid<number>(12); streets.edges.forEach((e, i) => { if (e.elev || !e.name) return; const L = lineLen(e.pts); for (let s = 0; s <= L; s += 4) { const p = pointAt(e.pts, s); segs.add(p.x, p.z, i); } });
  const streetAt = (x: number, z: number, d = 17): string => { let n = '', b = d; for (const q of segs.within(x, z, d)) if (q.d < b) { b = q.d; n = streets.edges[q.v]!.name; } return n; };
  const wood = new Set(out.wooden.map((q) => q[0])), RAD = (y: number, w: boolean) => (w ? 0.172 - 0.0066 * y : 0.158 - 0.0078 * y);

  // ---- banners: on most lamps of a stretch, hung over the pavement
  streets.lamps.forEach(([x, z, yaw, kind], i) => {
    if (kind !== 0) return; const name = streetAt(x, z), b = BANNERS.find((q) => q.streets.includes(name) && within(q.box, x, z)); if (!b || (wood.has(i) && !b.wood) || R() > 0.72) return;
    const w = 0.62, h = w / aspect(pic.get(b.id)!), y = CURB_H + (b.wood ? 4.75 : 5.05), nx = Math.sin(yaw), nz = Math.cos(yaw), r = RAD(y, wood.has(i)), o = r + 0.05 + w / 2; if (site.solid.ray(x, z, nx, nz, r + w + 0.4) < Infinity) return; // the wall is too near
    const winter = R() < 0.42; sheet(pic.get(b.id)!, BANNER, x + nx * o, y, z + nz * o, yaw + Math.PI / 2, w, h, 0, 0, 0, winter ? 2 : 0); if (winter) sheet(pic.get('banner_holiday')!, BANNER, x + nx * o, y, z + nz * o, yaw + Math.PI / 2, w, h, 0, 0, 0, 1);
    thing('banner_arms', x, y, z, yaw, 1); tally(b.id);
  });

  // ---- the kerb, metre by metre
  interface Kerb { x: number; z: number; nx: number; nz: number }
  const rings = streets.road.flatMap((p) => [p.outer, ...(p.holes ?? [])]), group = (r: number[], f: (k: Kerb, s: number) => number): void => { let s = 0, next = R() * 10; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, dx = r[j]! - r[i]!, dz = r[j + 1]! - r[i + 1]!, L = Math.hypot(dx, dz); if (L < 1e-3) continue; while (next < s + L) { const t = next - s, x = r[i]! + (dx / L) * t, z = r[i + 1]! + (dz / L) * t; if (x < WORLD.minX || x > WORLD.maxX || z < WORLD.minZ || z > WORLD.maxZ) { next += 3; continue; } let nx = -dz / L, nz = dx / L; if (road.inside(x + nx * 0.25, z + nz * 0.25)) { nx = -nx; nz = -nz; } next += Math.max(0.5, f({ x, z, nx, nz }, next)); } s += L; } };
  // bags and boxes for the night collection, leant against whatever stands at the kerb
  for (const r of rings) group(r, (k) => {
    const g = bagged(k.x, k.z); if (R() > 0.25 + g) return 14; const front = wallBeyond(k.x + k.nx * 0.5, k.z + k.nz * 0.5, k.nx, k.nz, 9); if (!front || !front.w.shops.length) return 5;
    const yaw = yawOf(k.nx, k.nz), ax = Math.cos(yaw), az = -Math.sin(yaw), at = (o: number, d: number): [number, number] => [k.x + k.nx * d + ax * o, k.z + k.nz * d + az * o], room = (o: number, d: number, q: number) => { const [x, z] = at(o, d); return fits(x, z, q, { lane: 0.22, kerb: 0.02 }); };
    const lot: [string, number, number][] = any<[string, number, number][]>([[['bags_c', 0, 0.8]], [['bags_a', -0.55, 0.62], ['cardboard', 0.95, 0.5]], [['cart', -0.7, 0.36], ['cart', 0, 0.36], ['bags_b', 0.95, 0.5]], [['bags_b', 0, 0.55]], [['bags_a', 0, 0.68]], [['bags_b', -0.6, 0.5], ['milk_crates', 0.5, 0.42]], [['cardboard', 0, 0.6]], [['bags_a', -0.7, 0.62], ['bags_b', 0.75, 0.52]]]);
    if (!lot.every(([, o, q]) => room(o, q + 0.1, q))) return 1.5; for (const [id, o, q] of lot) { const [x, z] = at(o, q + 0.1); thing(id, x, CURB_H, z, yaw + (id === 'cart' ? (R() - 0.5) * 0.2 : R() < 0.5 ? 0 : Math.PI) + (R() - 0.5) * 0.24, 0.94 + R() * 0.12); claim(x, z, q); tally(id); } return (16 + R() * 26) / (0.35 + g);
  });

  // grocers, not every shop that sells food or drink: fruit and vegetables on racks beside the door, empty boxes at the end
  const market = (x: number, z: number) => within([-1420, -1400, -960, -860], x, z) || within([330, -140, 900, 200], x, z), fruit = /\bfruits?\b|fresh (picked )?market|central market/i; // (north of College Street those that are named after it: Korea Town, the Annex, Baldwin Village)
  for (const w of site.walls) for (const s of w.shops) {
    const mx = w.x0 + w.dx * (s.u0 + s.u1) / 2, mz = w.z0 + w.dz * (s.u0 + s.u1) / 2; if (!(s.type === 'grocery' || s.type === 'market' || (s.type === 'convenience' && R() < 0.5)) || !(NORTHERN ? fruit.test(s.name) : market(mx, mz))) continue; let boxes = 0;
    for (let u = s.u0 + 0.95; u < s.u1 - 0.9; u += 0.3) { const x = w.x0 + w.dx * u + w.nx * 0.52, z = w.z0 + w.dz * u + w.nz * 0.52; if (u > s.door[0] - 1.15 && u < s.door[1] + 1.15) continue; if (!fits(x, z, 0.5, { wall: -0.06, lane: 0.1 })) continue; const last = boxes === 0 && R() < 0.25; thing(last ? 'produce_boxes' : 'fruit_stand', x, CURB_H, z, yawOf(w.nx, w.nz)); if (last) boxes++; tally(last ? 'produce_boxes' : 'fruit_stand'); for (const o of [-0.5, 0, 0.5]) claim(x + w.dx * o, z + w.dz * o, 0.42); u += 1.45; }
  }

  // second-hand clothes on rails: every other shop in Kensington Market, now and then on Queen Street
  for (const w of site.walls) for (const s of w.shops) {
    const mx = w.x0 + w.dx * (s.u0 + s.u1) / 2, mz = w.z0 + w.dz * (s.u0 + s.u1) / 2, kens = within([-1430, -1340, -1190, -1030], mx, mz), queen = within([-1400, -580, -500, -500], mx, mz); if (!(s.kind === 'fashion' ? kens || (queen && R() < 0.3) : kens && s.type === 'gifts' && R() < 0.6)) continue;
    for (let u = s.u0 + 0.85; u < s.u1 - 0.8; u += 0.3) { const x = w.x0 + w.dx * u + w.nx * 0.55, z = w.z0 + w.dz * u + w.nz * 0.55; if (u > s.door[0] - 1.1 && u < s.door[1] + 1.1) continue; if (!fits(x, z, 0.5, { wall: -0.1, lane: 0.1 })) continue; thing('clothes_rack', x, CURB_H, z, yawOf(w.nx, w.nz) + (R() - 0.5) * 0.12); tally('clothes racks'); for (const o of [-0.5, 0, 0.5]) claim(x + w.dx * o, z + w.dz * o, 0.4); u += kens ? 1.45 : 9; }
  }

  // ---- posters, stickers and names on poles and boxes
  const pole = (x: number, z: number, radius: (y: number) => number, g: number, y0: number, y1: number): void => {
    let n = Math.floor(g * (1 + R() * 6)); const towards = R() * 6.28; for (let i = 0; i < n; i++) { const p = any(posters), h = p === pic.get('poster_lostcat') || R() < 0.55 ? 0.28 : 0.4, y = CURB_H + y0 + h / 2 + R() * (y1 - y0 - h); sheet(p, PAPER, x, y, z, towards + (R() - 0.5) * 4.2, h * aspect(p), h, radius(y - CURB_H), (R() - 0.5) * 0.09); tally('posters'); }
    n = Math.floor(g * R() * 7); for (let i = 0; i < n; i++) { const p = any(stickers), h = 0.05 + R() * 0.035, y = CURB_H + 1.1 + R() * 1.15; sheet(p, STICKER, x, y, z, R() * 6.28, h * aspect(p), h, radius(y - CURB_H), (R() - 0.5) * 0.7, R() < 0.5 ? (R() - 0.5) * 5 : 0); tally('stickers'); }
  };
  streets.lamps.forEach(([x, z, , kind], i) => { if (kind !== 0) return; const g = lively(x, z); if (R() < 0.12 + g) pole(x, z, (y) => RAD(y, wood.has(i)), g, 0.95, 2.05); }); for (const [x, z] of out.poles) pole(x, z, (y) => RAD(y, true), Math.max(0.6, lively(x, z)), 0.95, 2.05);
  for (const [x, z] of streets.signals) { const g = lively(x, z); if (R() < 0.15 + g) pole(x, z, (y) => 0.108 - 0.0047 * y, g * 0.8, 1.05, 1.95); }
  /** Puts a sheet onto a side of a thing: `lx`, `lz` in the thing's own frame, `turn` where that side looks to. */
  const onto = (x: number, z: number, yaw: number, lx: number, y: number, lz: number, turn: number, p: number, kind: number, w: number, roll = 0, hue = 0): void => { const s = Math.sin(yaw), c = Math.cos(yaw); sheet(p, kind, x + c * lx + s * lz, CURB_H + y, z - s * lx + c * lz, yaw + turn, w, w / aspect(p), 0, roll, hue); };
  for (const [id, x, z, yaw] of streets.furniture) {
    const g = lively(x, z); if (R() > 0.25 + g) continue; const spin = () => (R() < 0.6 ? (R() - 0.5) * 5 : 0);
    if (id === 'utility_box') { for (const s of [-1, 1]) if (R() < 0.75) onto(x, z, yaw, s * 0.381, 0.55 + R() * 0.3, 0, (-s * Math.PI) / 2, any(R() < 0.6 ? tags : posters.slice(0, 8)), R() < 0.6 ? SPRAY : PAPER, 0.24 + R() * 0.1); const t = any(throws); onto(x, z, yaw, 0, 0.62 + R() * 0.2, 0.231, Math.PI, t, SPRAY, 0.66, 0, spin()); for (let i = 0; i < 3 * g; i++) onto(x, z, yaw, (R() - 0.5) * 0.6, 0.3 + R() * 0.85, 0.2335, Math.PI, any(stickers), STICKER, 0.08, (R() - 0.5) * 0.6, spin()); tally('boxes'); }
    else if (id === 'mailbox') { for (const s of [-1, 1]) if (R() < 0.7) onto(x, z, yaw, s * 0.262, 0.82 + R() * 0.12, 0, (-s * Math.PI) / 2, any(tags), SPRAY, 0.4); if (R() < 0.7) onto(x, z, yaw, 0, 0.7 + R() * 0.2, 0.271, Math.PI, any(throws), SPRAY, 0.46, 0, spin()); tally('boxes'); }
    else if (id === 'news_box') { for (const s of [-1, 1]) if (R() < 0.6) onto(x, z, yaw, s * 0.231, 0.5 + R() * 0.25, 0, (-s * Math.PI) / 2, any(R() < 0.5 ? tags : stickers), R() < 0.5 ? SPRAY : STICKER, R() < 0.5 ? 0.3 : 0.1, 0, spin()); tally('boxes'); }
    else if (id === 'bin') { for (const s of [-1, 1]) for (let i = 0; i < 3 * g * R() * 1.6; i++) onto(x, z, yaw, s * 0.5315, 0.35 + R() * 0.55, (R() - 0.5) * 0.3, (-s * Math.PI) / 2, any(stickers), STICKER, 0.07 + R() * 0.03, (R() - 0.5) * 0.7, spin()); if (R() < 0.5 * g) onto(x, z, yaw, 0, 0.55, 0.246, Math.PI, any(tags), SPRAY, 0.5); tally('boxes'); }
    else if (id === 'hoarding') { if (R() < 0.35 + g * 0.4) onto(x, z, yaw, (R() - 0.5) * 0.9, 0.62 + R() * 0.25, -0.0135, 0, any(R() < 0.6 ? tags : throws), SPRAY, 0.6 + R() * 0.8, 0, spin()); tally('hoardings'); }
  }

  // ---- gratings over the subway, under Yonge Street and University Avenue: warm air rises from them all winter
  const lines: [string, number][] = [['Yonge Street', 74], ['University Avenue', 96], ['Front Street West', 80]], last = new PointGrid<number>(20); for (const r of rings) group(r, (k) => { const l = lines.find(([n]) => n === streetAt(k.x, k.z, 16)); if (!l || (l[0] === 'Front Street West' && (k.x < -300 || k.x > 300))) return 6; if (last.any(k.x, k.z, l[1])) return 5; const x = k.x + k.nx * 1.25, z = k.z + k.nz * 1.25, yaw = yawOf(k.nx, k.nz), ax = Math.cos(yaw), az = -Math.sin(yaw); for (const o of [-1.4, -0.7, 0, 0.7, 1.4]) if (!fits(x + ax * o, z + az * o, 0.66, { lane: -1, kerb: 0.1, wall: 0.2 })) return 1.5; last.add(k.x, k.z, 1); thing('subway_grate', x, CURB_H, z, yaw); for (const o of [-1.4, 0, 1.4]) claim(x + ax * o, z + az * o, 0.6); for (const o of [-0.8, 0.8]) out.vents.push([r2(x + ax * o), CURB_H, r2(z + az * o)]); tally('subway grates'); return 20; });
  console.log(`along the kerb: ${Object.entries(count).map(([k, v]) => `${k} ${v}`).join(', ')}; ${out.papers.length} sheets`);
}
