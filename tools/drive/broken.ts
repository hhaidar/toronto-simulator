/**
 * Does every kind of vehicle break as it should? Without pictures: bun tools/drive/broken.ts [kinds,…]
 * Drives each of them into a wall, a post, a corner, others behind and at its sides, at several speeds, and looks at what comes out: numbers that are none, moving parts that a farther level has
 * and the nearest does not, more of them than there is room for, far too many triangles, and whether little happens at a walking pace and a lot at 50 km/h. A bumper that has broken loose has to
 * stay on the body, crushed like the rest of it, until something lets go of it; then it comes off as a piece of its own, or hangs down without coming forward into whatever is there.
 * And no sheet metal may be pressed into a tyre.
 */
import type { PartDef } from '../../src/core/geo.ts';
import { type Part, STIFF, type Wreck, whole } from '../../src/damage/blow.ts';
import { type Base, baseOf } from '../../src/damage/parts.ts';
import { shape } from '../../src/damage/shape.ts';
import { free, type Hit, strike } from '../../src/damage/strike.ts';
import { CARS } from '../../src/drive/specs.ts';
import { type ModelId, VEHICLE_IDS } from '../../src/models/vehicles/index.ts';
import { bulk } from '../../src/sim/bulk.ts';
import { sameParts } from '../../src/world/pack.ts';
import { packed } from '../../src/world/pack.ts';

const ROOM = 48, type = (id: ModelId): number => (id === 'tallhatch_clad' ? VEHICLE_IDS.indexOf('tallhatch') : id === 'purrari' ? VEHICLE_IDS.indexOf('supergt') : VEHICLE_IDS.indexOf(id as (typeof VEHICLE_IDS)[number]));
const ids = (process.argv[2]?.split(',') ?? [...VEHICLE_IDS.filter((_, t) => CARS[t]), 'tallhatch_clad', 'purrari']) as ModelId[], wrong: string[] = [], fail = (s: string): void => { wrong.push(s); console.log(`WRONG ${s}`); }; const told = console.error; console.error = (...a: unknown[]) => fail(a.join(' ')); void told;
/** At `kmh` into something that does not give way. */
function hit(id: ModelId, b: Base, what: string, kmh: number): Hit {
  const H = b.plan.hull, v = kmh / 3.6, e = (0.5 * bulk(type(id)) * v * v) / 1000, q = { e, v, y: 0.9, h: 0.9, stiff: STIFF[type(id)] ?? 1, seed: 0.37 }; if (what === 'wall') return { ...q, x: 0, z: -H.hl, nx: 0, nz: 1, w: H.hw }; if (what === 'post') return { ...q, x: 0.25, z: -H.hl, nx: 0, nz: 1, w: 0.16 }; if (what === 'corner') return { ...q, x: H.hw - 0.3, z: -H.hl, nx: -0.4, nz: 0.917, w: 0.35 }; if (what === 'behind') return { ...q, x: 0, z: H.hl, nx: 0, nz: -1, w: H.hw, y: 0.55, h: 0.28 };
  return { ...q, x: H.hw, z: 0.1, nx: -1, nz: 0, w: 0.9, y: 0.6, h: 0.3 };
}
/** How far sheet metal reaches over the side of a tyre that one sees, metres, where that tyre is now. What is hidden in the rubber does not matter. */
function overTyres(g: { pos: ArrayLike<number>; part: ArrayLike<number>; parts: readonly PartDef[] }): number {
  let m = 0; g.parts.forEach((d, k) => {
    if (d.kind !== 'wheel' && d.kind !== 'steer') return; const [px, py, pz] = d.pivot, R = d.radius ?? 0, o = Math.sign(px); if (!R || Math.abs(px) < 0.3) return; let side = 0; const at = (i: number): number => Math.hypot(g.pos[i + 1]! - py, g.pos[i + 2]! - pz);
    for (let i = 0; i < g.pos.length; i += 3) if (g.part[i / 3] === k + 1 && at(i) > 0.75 * R) /* (flat ones are smaller) */ side = Math.max(side, g.pos[i]! * o); if (side) for (let i = 0; i < g.pos.length; i += 3) { const x = g.pos[i]! * o; if (g.part[i / 3] || x < side - 0.02 || x > side + 0.3) continue; const r = at(i); if (r > 0.6 * R) m = Math.max(m, R - r); }
  }); return m;
}
let rubs = 0;
function look(id: ModelId, b: Base, w: Wreck, gone: Parameters<typeof shape>[2], name: string, as: Parameters<typeof shape>[3] = {}): number {
  const t0 = performance.now(), s = shape(b, w, gone, as), ms = performance.now() - t0; const ps = s.lods.map(packed), H = b.plan.hull; s.lods.forEach((g, k) => {
    for (const [what, l] of [['pos', g.pos], ['nrm', g.nrm], ['uv', g.uv]] as const) for (let i = 0; i < l.length; i++) if (!Number.isFinite(l[i]!)) { fail(`${id} ${name} level ${k}: ${what} ${i} is no number`); break; }
    const base = b.lods[k]!.idx.length, n = g.idx.length; if (n > base * 4 + 24000) fail(`${id} ${name} level ${k}: ${n / 3} triangles instead of ${base / 3}`); const { min, max } = g.bounds(); if (min[1]! < -0.12 || min[0]! < -H.hw - 0.6 || max[0]! > H.hw + 0.6 || min[2]! < -H.hl - 0.45 || max[2]! > H.hl + 0.45) fail(`${id} ${name} level ${k}: reaches ${min.map((v) => v.toFixed(2))} … ${max.map((v) => v.toFixed(2))}`);
    if (k) sameParts(`${id} ${name}`, ps[k]!, ps[0]!); if (k < 2) { const m = b.lods[k]!, over = overTyres(g) - overTyres({ pos: m.pos, part: m.part, parts: m.moves }); rubs = Math.max(rubs, over); if (over > 0.012) fail(`${id} ${name} level ${k}: sheet metal is ${(over * 100).toFixed(1)} cm over a tyre`); } }); if (ps[0]!.parts.length > ROOM) fail(`${id}: ${ps[0]!.parts.length} moving parts`); for (const q of s.pieces) if (!q.geo.idx.length || q.half.some((v) => !(v > 0) || v > 1.6)) fail(`${id} ${name}: ${q.part} came off as ${q.half.map((v) => v.toFixed(2))}`); return ms;
}
/** How far a body reaches ahead (-1) or back (1) up to the height of its bumpers, and `more` metres above, on both halves of it. */
const reach = (b: Base, w: Wreck, end: 1 | -1, k: number, more = 0): [number, number] => { const g = shape(b, w, []).lods[k]!, l: [number, number] = [-9, -9]; for (let i = 0; i < g.pos.length; i += 3) if (g.pos[i + 1]! < Math.max(b.plan.yF, 0.5) + more && !g.part[i / 3]) l[+(g.pos[i]! > 0)] = Math.max(l[+(g.pos[i]! > 0)]!, g.pos[i + 2]! * end); return l; };
/** Whatever broke loose stays where it is until it may go. Returns how far a hanging one comes forward at most. */
function letGo(id: ModelId, b: Base, w: Wreck, name: string): number {
  let far = 0; for (const [part, end] of [['bumperF', -1], ['bumperR', 1]] as [Part, 1 | -1][]) {
    const s = w.parts[part]; if (!s) { if (w.held?.[part] !== undefined) fail(`${id} ${name}: ${part} is held but not broken`); continue; } if (w.held?.[part] === undefined) { fail(`${id} ${name}: ${part} is ${s} at once`); continue; }
    const other = part === 'bumperF' ? 'bumperR' : 'bumperF', on: Wreck = { ...w, parts: { ...w.parts, [part]: 0 }, held: w.held[other] === undefined ? undefined : { [other]: w.held[other] } }, n = (q: Wreck): string => shape(b, q, []).lods.map((g) => g.idx.length / 3).join('/'); if (n(w) !== n(on)) fail(`${id} ${name}: with ${part} held ${n(w)} triangles, with it whole ${n(on)}`);
    const /** (one that hangs down brings what was above it down with it) */ before = [0, 1].map((k) => reach(b, w, end, k, 0.2)), as = free(w, [part]); if (w.held?.[part] !== undefined || (s === 3) !== (as[part] !== undefined)) fail(`${id} ${name}: ${part} is not free`);
    if (s === 3) { const q = shape(b, w, [part], as).pieces.find((q) => q.part === part); if (!q || !(q.half[0] > 0.5)) fail(`${id} ${name}: ${part} comes off as ${q?.half.map((v) => v.toFixed(2)) ?? 'nothing'}`); } else for (const k of [0, 1]) reach(b, w, end, k).forEach((v, i) => { const more = v - before[k]![i]!; far = Math.max(far, more); if (more > 0.07) fail(`${id} ${name} level ${k}: hanging, ${part} comes ${(more * 100).toFixed(0)} cm forward`); });
  }
  return far;
}
for (const id of ids) for (const fine of [false, true]) {
  const t0 = performance.now(), b = baseOf(id, fine), made = performance.now() - t0, times: number[] = [], said: string[] = []; let far = 0;
  for (const what of ['wall', 'post', 'corner', 'behind', 'side']) for (const kmh of [6, 18, 25, 50, 110]) {
    const w = whole(), snaps = strike(b, w, [hit(id, b, what, kmh)]), d = Math.max(0, ...w.blows.map((q) => q.d)); if (kmh === 6 && (d > 0.05 + bulk(type(id)) / 120000 || snaps.length > 2) && what !== 'side') fail(`${id}: ${what} at 6 km/h already does ${d.toFixed(2)} m`); if (kmh === 50 && what === 'wall' && d < 0.18) fail(`${id}: ${what} at 50 km/h only does ${d.toFixed(2)} m`);
    if (w.blows.length) times.push(look(id, b, w, snaps.filter((q) => q.gone).map((q) => q.part as never), `${what} ${kmh}`)); if (kmh === 50) said.push(`${what} ${d.toFixed(2)}: ${Object.entries(w.parts).map(([k, v]) => k + v).join(' ')}`);
    if (kmh !== 6 && what !== 'side' && !fine) { far = Math.max(far, letGo(id, b, w, `${what} ${kmh}`)); times.push(look(id, b, w, [], `${what} ${kmh}, let go`)); }
    if (kmh === 110) { const more = strike(b, w, [hit(id, b, 'side', 60), hit(id, b, 'behind', 80), hit(id, b, 'wall', 80)]); times.push(look(id, b, w, more.filter((q) => q.gone).map((q) => q.part as never), `${what} and more`)); }
  }
  console.log(`${id}${fine ? '+' : ' '} ${b.lods.map((l) => Math.round(l.idx.length / 3)).join('/')} triangles, taken apart in ${made.toFixed(0)} ms, a new shape in ${(times.reduce((a, c) => a + c, 0) / times.length).toFixed(0)} ms (at most ${Math.max(...times).toFixed(0)})${fine ? '' : `, sheet metal at most ${(rubs * 100).toFixed(1)} cm over a tyre, a hanging bumper comes ${(far * 100).toFixed(0)} cm forward\n    ${said.join('\n    ')}`}`);
}
console.log(wrong.length ? `\n${wrong.length} wrong` : '\nnothing wrong'); process.exit(wrong.length ? 1 : 0);
