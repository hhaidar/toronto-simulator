/**
 * No crack beside a bridge of the Don Valley sheet. The outlines of the bridges are laid before the roads are widened and the pavements closed, and what comes later hangs over the valley without a floor.
 * Here everything paved that lies over ground below the streets gets one; narrow slits between two pieces are paved; and where a low road is the pavement itself, the street above it goes.
 *
 *   SHEET=valley bun tools/valley/cover.ts        after lane-room.ts, before trim.ts
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import type { RiseFile } from '../../src/shared/rise.ts';
import { F } from '../../src/sim/lanes.ts';
import { setValley, valley, VALLEY, valleyAt, type ValleyFile } from '../../src/shared/valley.ts';
import { buffer, closing, diff, disc, dropSmall, inter, offset, opening, polysToSet, polySet, setArea, tidy, toPolys, union, type Line, type Paths } from '../data/streets-geom.ts';
import { layRoads } from '../../src/sim/prebuilt.ts';
import { corePaths } from '../lib/core.ts';
import { baked } from '../lib/where.ts';
import { hollow } from './mesh.ts';

if (!VALLEY) throw new Error('only for SHEET=valley');
/** A slit up to twice this wide is closed; so deep, metres, a low road must lie to be the pavement itself. */
const TURN = 1.35, SLIT = 1.1, OWN = 0.04, /** and at most so deep to count as street beside a slit */ STEP = 0.5, /** around the end of a ramp, metres, and half the width of what is filled there */ MOUTH = 15, WAIST = 2.4;
const s = (await Bun.file(baked('streets.json')).json()) as StreetsFile, rise = (await Bun.file(baked('rise.json')).json()) as RiseFile & { valley: ValleyFile }; delete rise.valley.trim; setValley(rise.valley);
const deep = hollow(valley!, 0.05), spans = union(polySet(rise.valley.spans.map((r) => [r])));
// a road that passes through the height of the street lies level there, and is the pavement itself (src/world/parkway.ts draws nothing that is level)
for (const e of s.edges) if (e.elev) e.elev = e.elev.map((y) => (Math.abs(y) <= OWN ? 0 : y));
/** Outlines of the low roads where their height fits. */
const ribbons = (fits: (y: number) => boolean): Paths => { const out: Paths[] = []; for (const e of s.edges) { if (!e.elev) continue; let run: Line = []; const end = (): void => { if (run.length >= 4) out.push(buffer([run], e.width / 2 - 0.05, 'butt')); run = []; }; e.elev.forEach((y, i, l) => { if (fits(y) || (i > 0 && fits(l[i - 1]!)) || (i + 1 < l.length && fits(l[i + 1]!))) run.push(e.pts[i * 2]!, e.pts[i * 2 + 1]!); else end(); }); end(); } return union(...out); };
const streets = union(...s.edges.filter((e) => !e.elev && e.cls !== 'pedestrian').map((e) => buffer([e.pts], e.width / 2, 'butt')));
const level = union(...s.edges.flatMap((e) => { const out: Paths[] = []; if (e.elev) for (let i = 1, run: Line = []; i <= e.elev.length; i++) { if (i < e.elev.length && !e.elev[i] && !e.elev[i - 1]) { if (!run.length) run.push(e.pts[i * 2 - 2]!, e.pts[i * 2 - 1]!); run.push(e.pts[i * 2]!, e.pts[i * 2 + 1]!); } else if (run.length) { out.push(buffer([run], e.width / 2, 'butt')); run = []; } } return out; }));
const low = ribbons((y) => Math.abs(y) > OWN), foot = ribbons((y) => Math.abs(y) < STEP), near = diff(ribbons((y) => Math.abs(y) > OWN && y > -5 && y < 2.4), streets), before = diff(deep, spans), own = union(inter(low, before), inter(near, deep)); let gone = 0, wider = 0;
const lawns = union(own, near, level); for (const k of ['road', 'sidewalk', 'grass', 'plaza', 'lot'] as const) s[k] = s[k].flatMap((p) => { const own_ = k === 'road' ? own : lawns, q = polysToSet([p]), hit = setArea(inter(q, own_)); if (hit < 0.05) return [p]; gone += hit; return toPolys(tidy(diff(q, own_), 0.01, 0.05), 0.3); });
const laid = dropSmall(tidy(diff(level, polysToSet(s.road)), 0.01), 0.3); s.road.push(...toPolys(laid, 0.3));
// where a ramp comes to the height of the street its pavement opens into that of the street, without a waist and without an island as small as a car
const mouths: Paths[] = []; for (const e of s.edges) if (e.elev) e.elev.forEach((y, i, l) => { if (!y && ((i > 0 && l[i - 1]) || (i + 1 < l.length && l[i + 1]))) mouths.push(disc(e.pts[i * 2]!, e.pts[i * 2 + 1]!, MOUTH)); });
const round = union(...mouths), funnel = dropSmall(tidy(diff(inter(closing(union(inter(polysToSet(s.road), offset(round, 4)), inter(foot, round)), WAIST), round), union(polysToSet(s.road), low)), 0.02), 0.2);
for (const k of ['sidewalk', 'grass', 'plaza', 'lot'] as const) s[k] = s[k].flatMap((p) => { const q = polysToSet([p]); return setArea(inter(q, funnel)) < 0.02 ? [p] : toPolys(tidy(diff(q, funnel), 0.01, 0.05), 0.3); }); s.road.push(...toPolys(funnel, 0.2));
// what no street bridge covers any more has no floor either; an outline with a hole in it is cut in two
const whole = (p: Paths): Line[] => toPolys(p, 0.3).flatMap((q) => { const h = q.holes?.[0]; if (!h) return [q.outer]; let a = Infinity, b = -Infinity; for (let i = 0; i < h.length; i += 2) { a = Math.min(a, h[i]!); b = Math.max(b, h[i]!); } const x = (a + b) / 2, half = polySet([[[x, -1e4, 1e4, -1e4, 1e4, 1e4, x, 1e4]]]), set = polysToSet([q]); return [...whole(inter(set, half)), ...whole(diff(set, half))]; });
rise.valley.spans = whole(tidy(diff(spans, near), 0.02)); const open = diff(deep, union(polySet(rise.valley.spans.map((r) => [r]))));
// where a street changes its width at a corner, the paths over the crossing swing out beyond the pavement: they get some
{ const { net } = layRoads(s), swept: Paths[] = []; for (let e = 0; e < net.n; e++) { if (!net.kind[e] || net.flag[e]! & (F.Rail | F.Bike)) continue; let run: Line = []; const end = (): void => { if (run.length >= 4) swept.push(buffer([run], TURN, 'butt')); run = []; }; for (let k = net.p0[e]!; k < net.p0[e]! + net.pn[e]!; k++) if (Math.abs(net.Y[k]!) < 0.05) run.push(net.X[k]!, net.Z[k]!); else end(); end(); }
  const more = dropSmall(diff(union(...swept), union(polysToSet(s.road), ribbons((y) => Math.abs(y) < 1), low)), 0.3); wider = setArea(more); if (wider > 0) { for (const k of ['sidewalk', 'grass', 'plaza', 'lot'] as const) s[k] = s[k].flatMap((p) => { const q = polysToSet([p]); return setArea(inter(q, more)) < 0.02 ? [p] : toPolys(tidy(diff(q, more), 0.01, 0.05), 0.3); }); s.road.push(...toPolys(more, 0.3)); } }
const paved = union(...(['road', 'sidewalk', 'plaza', 'lot'] as const).map((k) => polysToSet(s[k]))), slits = dropSmall(diff(inter(closing(union(paved, foot), SLIT, 'miter'), hollow(valley!, 0.25)), union(paved, spans, low)), 0.3), floor = dropSmall(union(inter(paved, open), slits), 0.05);
const asphalt = union(polysToSet(s.road), foot), walks = polysToSet(s.sidewalk); for (const p of toPolys(slits, 0.3)) { const by = offset(polysToSet([p]), 0.3); (setArea(inter(by, asphalt)) > setArea(inter(by, walks)) ? s.road : s.sidewalk).push(p); } // (what lies between two pieces of road is road)
 const more = toPolys(tidy(offset(floor, 0.12), 0.02), 0.05); rise.valley.spans.push(...more.map((p) => p.outer.map((v) => Math.round(v * 100) / 100)));
// nothing grows or stands up through a road that passes over it
const high = s.edges.filter((e) => e.elev?.some((y) => y > 0.8)), pokes = (x: number, z: number, h: number, r: number): boolean => { const base = valleyAt(x, z); return high.some((e) => { for (let i = 2; i < e.pts.length; i += 2) { const ax = e.pts[i - 2]!, az = e.pts[i - 1]!; if (Math.abs(ax - x) > 60 || Math.abs(az - z) > 60) continue; const dx = e.pts[i]! - ax, dz = e.pts[i + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), y = e.elev![i / 2 - 1]! + (e.elev![i / 2]! - e.elev![i / 2 - 1]!) * t; if (y > 0.4 && y > base - 0.3 && base + h > y - 1.8 && Math.hypot(ax + dx * t - x, az + dz * t - z) < e.width / 2 + r) return true; } return false; }); };
const had = [s.trees.length, s.lamps.length]; s.trees = s.trees.filter(([x, z, h, crown]) => !pokes(x, z, h, crown * 0.35)); s.lamps = s.lamps.filter(([x, z]) => !pokes(x, z, 9.6, 1.2));
// and where the pavement grew, no post and no trunk stands in it or at its very edge
const within = (set: Paths): ((x: number, z: number) => boolean) => { const l = toPolys(set, 0).flatMap((p) => [p.outer, ...(p.holes ?? [])]).map((r) => { let a = Infinity, b = -Infinity; for (let i = 1; i < r.length; i += 2) { a = Math.min(a, r[i]!); b = Math.max(b, r[i]!); } return { r, a, b }; }); return (x, z) => { let c = false; for (const { r, a, b } of l) { if (z < a || z > b) continue; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if (r[i + 1]! > z !== r[k + 1]! > z && x < ((r[k]! - r[i]!) * (z - r[i + 1]!)) / (r[k + 1]! - r[i + 1]!) + r[i]!) c = !c; } return c; }; };
const still = [s.trees.length, s.lamps.length], paving = polysToSet(s.road), root = within(offset(paving, 0.7)), foot_ = within(offset(paving, 0.2)); s.trees = s.trees.filter(([x, z]) => !root(x, z)); s.lamps = s.lamps.filter(([x, z]) => !foot_(x, z));
// pieces of pavement that touch are one: each has a kerb all round
const apart = s.road.length; s.road = toPolys(tidy(closing(union(polysToSet(s.road)), 0.04), 0.005), 0.3);
// below a ramp that has risen a little there is ground again: without it one looks through to the lake, whose water runs on below the city
const bare = dropSmall(opening(diff(corePaths(0), union(...(['road', 'sidewalk', 'plaza', 'grass', 'lot', 'boardwalk', 'pool', 'lake'] as const).map((k) => polysToSet(s[k]))), deep, ribbons((y) => Math.abs(y) < 0.5)), 0.05, 'miter'), 0.3); s.grass.push(...toPolys(bare, 0.3));
await Bun.write(baked('streets.json'), JSON.stringify(s)); await Bun.write(baked('rise.json'), JSON.stringify(rise));
console.log(`${setArea(bare).toFixed(0)} m² of ground below ramps, ${setArea(floor).toFixed(0)} m² of pavement got a floor in ${more.length} pieces, ${setArea(slits).toFixed(1)} m² of slits closed, ${setArea(funnel).toFixed(0)} m² at the mouths of ramps, ${apart} pieces of road joined to ${s.road.length}, ${wider.toFixed(0)} m² for turns, ${setArea(laid).toFixed(0)} m² where a road passes the height of the street, ${gone.toFixed(0)} m² of street taken off low roads; ${had[0]! - still[0]!} trees and ${had[1]! - still[1]!} lamps below high roads left out, ${still[0]! - s.trees.length} and ${still[1]! - s.lamps.length} that stood in the pavement`); process.exit(0);
