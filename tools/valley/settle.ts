/**
 * Puts the buildings of the Don Valley sheet on its ground. The survey gives every building its height above the street, and the valley lies below all streets: what stands down there goes down with the ground,
 * and where the ground falls away below a building on the edge a plain foundation wall reaches down to it. Runs after streets.ts, which carves the ground; the file as it was stays in data/raw/valley.
 *
 *   SHEET=valley bun tools/valley/settle.ts
 */
import { existsSync, mkdirSync } from 'node:fs';
import { FacadeStyle, type BuildingRec, type BuildingsFile, type StreetsFile } from '../../src/shared/city-types.ts';
import { setLand } from '../../src/shared/rise.ts';
import { VALLEY, valleyAt } from '../../src/shared/valley.ts';
import { halls, oldFronts, quietStreets } from './fronts.ts';

if (!VALLEY) throw new Error('only for SHEET=valley');

const HERE = 'public/data/valley/buildings.json', WAS = 'data/raw/valley/buildings-level.json', STEP = 3;
const file = (await Bun.file(HERE).json()) as BuildingsFile & { settled?: true };
if (!file.settled) { mkdirSync('data/raw/valley', { recursive: true }); await Bun.write(WAS, JSON.stringify(file)); } else if (!existsSync(WAS)) throw new Error(`${HERE} is settled already and ${WAS} is gone: run tools/data/buildings.ts again`);
const level = (await Bun.file(WAS).json()) as BuildingsFile; setLand(await Bun.file('public/data/valley/rise.json').json());

const homes = quietStreets(level.buildings, (await Bun.file('public/data/valley/streets.json').json()) as StreetsFile), dressed = oldFronts(level.buildings), list = level.buildings, box = (r: readonly number[]): [number, number, number, number] => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]!); c = Math.max(c, r[i]!); b = Math.min(b, r[i + 1]!); d = Math.max(d, r[i + 1]!); } return [a, b, c, d]; };
const inside = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
const boxes = list.map((b) => box(b.outer)), CELL = 60, cells = new Map<string, number[]>(); boxes.forEach(([a, b, c, d], i) => { for (let x = Math.floor(a / CELL); x <= c / CELL; x++) for (let z = Math.floor(b / CELL); z <= d / CELL; z++) { const k = `${x},${z}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); } });
// what stands on something else goes down with it
const up = list.map((_, i) => i), root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; }, join = (a: number, b: number): void => { up[root(a)] = root(b); };
const byId = new Map<string, number>(); list.forEach((b, i) => { if (!b.osm) return; const j = byId.get(b.osm); if (j === undefined) byId.set(b.osm, i); else join(i, j); });
list.forEach((b, i) => { if (b.y0 < 0.5) return; const [x0, z0, x1, z1] = boxes[i]!, spots = [[(x0 + x1) / 2, (z0 + z1) / 2], ...Array.from({ length: Math.min(8, b.outer.length / 2) }, (_, k) => { const o = Math.floor((k * b.outer.length) / 2 / Math.min(8, b.outer.length / 2)) * 2; return [b.outer[o]! + ((x0 + x1) / 2 - b.outer[o]!) * 0.02, b.outer[o + 1]! + ((z0 + z1) / 2 - b.outer[o + 1]!) * 0.02]; })] as [number, number][]; for (const [x, z] of spots) for (const j of cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) if (j !== i && list[j]!.y0 < b.y0 - 0.1 && inside(list[j]!.outer, x, z)) join(i, j); });
// the ground along every outline; a hall down in the valley that is built against a slope has its floor where most of it stands, not at the top of the slope
const under = list.map((b) => { const all: number[] = []; let lo = 0, hi = -Infinity; const r = b.outer; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const L = Math.hypot(r[i]! - r[j]!, r[i + 1]! - r[j + 1]!), n = Math.max(1, Math.ceil(L / STEP)); for (let k = 0; k < n; k++) { const y = valleyAt(r[j]! + ((r[i]! - r[j]!) * k) / n, r[j + 1]! + ((r[i + 1]! - r[j + 1]!) * k) / n); if (y < lo) lo = y; if (y > hi) hi = y; all.push(y); } } if (hi < -3 && hi - lo > 5) hi = all.sort((p, q) => p - q)[Math.floor(all.length * 0.45)]!; return [lo, hi] as const; });
const floor = new Map<number, number>(); list.forEach((b, i) => { if (b.y0 > 0.5) return; const k = root(i), hi = under[i]![1]; floor.set(k, Math.max(floor.get(k) ?? -Infinity, hi)); });
const r2 = (v: number) => Math.round(v * 100) / 100, feet: BuildingRec[] = []; let down = 0, most = 0;
const out = list.map((b, i): BuildingRec => {
  const f = floor.get(root(i)) ?? 0, base = f < -0.6 ? r2(f) : 0, lo = under[i]![0]; let q = b;
  if (base) { down++; q = { ...b, y0: r2(b.y0 + base), y1: r2(b.y1 + base) }; if (b.crest) q.crest = b.crest.map((v, k) => (k % 3 === 1 ? r2(v + base) : v)); if (b.foot) q.foot = b.foot.map((v) => r2(v + base)); }
  if (b.y0 < 0.5 && lo < base - 0.12) { most = Math.max(most, base - lo); const { osm: _, name: __, skin: ___, row: ____, crest: _____, foot: ______, coat: _______, hall: ________, ...rest } = q; feet.push({ ...rest, y0: r2(lo - 0.6), y1: r2(base + 0.03), style: FacadeStyle.Blank, wall: q.wall.map((v) => Math.round(v * 0.35 + 88)) as BuildingRec['wall'], balcony: 0, roof: 0, tier: 0, bare: true, frontage: [] }); }
  return q;
});
const ridges = halls(out); await Bun.write(HERE, JSON.stringify({ ...level, buildings: [...out, ...feet, ...ridges], settled: true })); console.log(`${list.length} buildings, ${down} lowered with the ground, ${feet.length} foundations up to ${most.toFixed(1)} m high; ${dressed.brick} shop houses of brick, ${dressed.paint} painted, ${homes} houses on quiet streets`);
