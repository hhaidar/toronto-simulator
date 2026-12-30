/**
 * Tennis and basketball courts of the valley: hard ground with the lines of the game, hoops and nets, where there was bare earth before. The map of the valley has no survey of the ground between the houses, which
 * brings the courts downtown (tools/data/yards.ts); so they are laid into public/data/valley/streets.json here, and the nets into fences.json.
 *   SHEET=valley bun tools/valley/courts.ts     SHEET=valley bun tools/valley/meadow.ts     bun tools/sheets/bake.ts toronto
 * It can be run again: lines, hoops and nets are taken out first, and ground that is hard already stays as it is.
 * All of that lies at the height of the streets. Courts down in the hollow would hang in the air over it: those of Riverdale Park East are drawn by a landmark and get their nets here, and their fences, as the pool
 * beside them does (src/shared/riverdale-park.ts); any other one is left out.
 */
import { join } from 'node:path';
import type { BuildingsFile, StreetsFile } from '../../src/shared/city-types.ts';
import { inCore } from '../../src/shared/core.ts';
import { CURB_H } from '../../src/shared/geo-ref.ts';
import { landAt } from '../../src/shared/land.ts';
import { COURTS, FENCED, GATE, GATES, LEVELS } from '../../src/shared/riverdale-park.ts';
import { valleyAt } from '../../src/shared/valley.ts';
import { fenceKind, type FencesFile } from '../../src/world/fences-types.ts';
import { court } from '../data/court-lines.ts';
import { closing, diff, dropSmall, Field, inter, offset, polySet, polysToSet, setArea, tidy, toPolys, union, type Paths } from '../data/streets-geom.ts';
import { areas, walls } from '../data/streets-ground.ts';
import { loadOsm } from '../data/streets-osm.ts';
import { layLand } from '../lib/land.ts';
import { BAKED } from '../lib/where.ts';

/** Ground beyond the lines, metres; two courts nearer than that to each other share it. */ const RIM = { tennis: 3.2, basketball: 1 } as const;
/** Smaller ones are a hoop over somebody's driveway. */ const LEAST = 120;
const WIDE = 0.1, UP = CURB_H + 0.003, NET = fenceKind('net'), CHAIN = fenceKind('chain'), /** deeper than this below the streets it is the hollow */ LOW = -0.6;

await layLand();

const file = join(BAKED, 'streets.json'), fence = join(BAKED, 'fences.json'), s = (await Bun.file(file).json()) as StreetsFile, f = (await Bun.file(fence).json()) as FencesFile, built = (await Bun.file(join(BAKED, 'buildings.json')).json()) as BuildingsFile, osm = await loadOsm();
s.markings = s.markings.filter((m) => !(m.t === 0 && m.w === WIDE && m.y === UP)); s.furniture = s.furniture.filter((o) => o[0] !== 'ball_hoop'); f.runs = f.runs.filter((r) => r[0] !== NET && !(r[0] === CHAIN && r[3]! < LOW));
const mine = areas(osm, (t) => t.leisure === 'pitch' && /^(tennis|basketball)$/.test(t.sport ?? '') && !/grass|turf/.test(t.surface ?? '')).flatMap((a) => { const p = toPolys(a.set)[0]; if (!p || setArea(a.set) < LEAST) return []; const x = p.outer.reduce((n, v, i) => (i & 1 ? n : n + v), 0) / (p.outer.length / 2), z = p.outer.reduce((n, v, i) => (i & 1 ? n + v : n), 0) / (p.outer.length / 2); if (!inCore(x, z, -4)) return []; if (valleyAt(x, z) < LOW) { if (!COURTS.some((r) => Math.hypot((r[0]! + r[4]!) / 2 - x, (r[1]! + r[5]!) / 2 - z) < 3)) console.warn(`  left out, it lies on the slope: ${a.tags.sport} at ${x.toFixed(0)}, ${z.toFixed(0)}`); return []; } return [{ set: a.set, ring: p.outer, sport: a.tags.sport as keyof typeof RIM }]; });

const taken = union(offset(polysToSet(s.road), 0.6), polysToSet(s.sidewalk), polysToSet(s.plaza), polysToSet(s.lot), polysToSet(s.pool), offset(walls(built), 0.4));
let pad: Paths = []; for (const k of ['tennis', 'basketball'] as const) { const l = mine.filter((c) => c.sport === k).map((c) => offset(c.set, RIM[k], 'miter')); if (l.length) pad = union(pad, closing(union(...l), 1.5)); }
const fresh = dropSmall(tidy(diff(pad, taken), 0.03), 2); if (setArea(fresh) > 1) { s.lot.push(...toPolys(fresh, 1)); s.grass = s.grass.flatMap((p) => { const own = polysToSet([p]); return setArea(inter(own, fresh)) < 0.05 ? [p] : toPolys(dropSmall(tidy(diff(own, fresh), 0.02), 1), 1); }); }
const on = new Field(union(pad, polySet(LEVELS.map((l) => [[...l.ring]])))), n = s.trees.length; s.trees = s.trees.filter(([x, z]) => !on.inside(x, z)); const hard = new Field(union(polysToSet(s.lot), polysToSet(s.sidewalk), polysToSet(s.plaza)));
let lines = 0, hoops = 0, nets = 0; for (const { ring, sport } of mine) {
  const c = court(ring, sport, true, (x, z) => hard.inside(x, z)); if (!c) { console.warn(`  no room for ${sport} at ${ring[0]!.toFixed(0)}, ${ring[1]!.toFixed(0)}`); continue; }
  for (const p of c.lines) { s.markings.push({ t: 0, p: p.map((v) => Math.round(v * 100) / 100), w: WIDE, y: UP }); lines++; } for (const h of c.hoops) { s.furniture.push(['ball_hoop', Math.round(h.x * 100) / 100, Math.round(h.z * 100) / 100, Math.round(Math.atan2(h.dx, h.dz) * 1000) / 1000]); hoops++; }
  if (c.net) { const [x0, z0, x1, z1] = c.net.map((v) => Math.round(v * 100) / 100) as [number, number, number, number]; f.runs.push([NET, 1, x0, Math.round((landAt(x0, z0) + CURB_H) * 100) / 100, z0, x1, Math.round((landAt(x1, z1) + CURB_H) * 100) / 100, z1]); nets++; }
}
// down in the park: the nets, and chain-link in pieces that follow the ground, with a leaf's width left open at the gates
const r2 = (v: number): number => Math.round(v * 100) / 100, run = (kind: number, h: number, x0: number, z0: number, x1: number, z1: number): void => void f.runs.push([kind, h, r2(x0), r2(landAt(x0, z0) + CURB_H), r2(z0), r2(x1), r2(landAt(x1, z1) + CURB_H), r2(z1)]); let links = 0;
for (const ring of COURTS) { const c = court(ring, 'tennis', true); if (c?.net) { run(NET, 1, ...c.net); nets++; } }
for (const [h, l] of FENCED) for (let i = 2; i < l.length; i += 2) {
  const x = l[i - 2]!, z = l[i - 1]!, dx = l[i]! - x, dz = l[i + 1]! - z, L = Math.hypot(dx, dz); let free: [number, number][] = [[0, L]];
  for (let g = 0; g < GATES.length; g += 2) { const a = GATES[g]! - x, b = GATES[g + 1]! - z, along = (a * dx + b * dz) / L; if (Math.abs(a * dz - b * dx) / L < 0.4) free = free.flatMap(([p, q]) => ([[p, Math.min(q, along - GATE)], [Math.max(p, along + GATE), q]] as [number, number][]).filter(([u, v]) => v - u > 0.3)); }
  for (const [p, q] of free) { const n = Math.max(1, Math.ceil((q - p) / 5)); for (let k = 0; k < n; k++) { const u = (p + ((q - p) * k) / n) / L, v = (p + ((q - p) * (k + 1)) / n) / L; run(CHAIN, h, x + dx * u, z + dz * u, x + dx * v, z + dz * v); links++; } }
}
await Bun.write(file, JSON.stringify(s)); await Bun.write(fence, JSON.stringify(f)); console.log(`${mine.length} courts, ${(setArea(fresh)).toFixed(0)} m² of hard ground laid, ${lines} lines, ${hoops} hoops, ${nets} nets, ${links} pieces of chain-link, ${n - s.trees.length} trees in the way`);
