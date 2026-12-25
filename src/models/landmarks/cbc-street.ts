/** Canadian Broadcasting Centre at pavement level: the arcade with its white piers, shops and halls behind it, canopies, signs, painted walls, the man on the bench in front of the studio. */
import { Geo, type V3 } from '../../core/geo.ts';
import { C, COLUMN, DRUM, F, H, HP, LEAN, OPEN, PIERS, SLABS, TERRACE, X, Z } from './cbc-plan.ts';
import { bow, gem, lines, mural, sitter, upright } from './cbc-parts.ts';
import { HALLS, hall, type HallName } from './halls.ts';
import { Face, rect, sheet, slab } from './kit.ts';
import { leaves } from './playhouse.ts';
import { INK, fit, name } from './signage.ts';
import { CLEAR_GLASS, downlights, facesOf, shopfront } from './well-parts.ts';

const G = 0.15, S = H.soffit;
/** Pane in front of a modelled hall. */
function pane(g: Geo, id: HallName, top: number): Face { const q = HALLS[id], f = Face.from(q.from[0], q.from[1], q.to[0], q.to[1], q.floor), h = top - q.floor; g.use(hall(id)); g.quad(f.p(0, 0), f.p(f.len, 0), f.p(f.len, h), f.p(0, h), [[0, 0], [f.len, 0], [f.len, h], [0, h]]); return f; }
/** Pane one looks through into the modelled hall, with its bars; from afar the drawn one. */
function through(g: Geo, hi: boolean, id: HallName, top: number, step: number): Face {
  if (!hi) return pane(g, id, top); const q = HALLS[id], f = Face.from(q.from[0], q.from[1], q.to[0], q.to[1], q.floor), h = top - q.floor, n = Math.round(f.len / step); g.use(CLEAR_GLASS); g.quad2(f.p(0, 0), f.p(f.len, 0), f.p(f.len, h), f.p(0, h)); g.use(C.black);
  for (let i = 0; i <= n; i++) { const u = Math.min(f.len - 0.04, Math.max(0.04, (i / n) * f.len)); slab(g, f, u - 0.035, 0, u + 0.035, h, -0.12, 0.05, 'tb'); } for (let v = 2.75; v < h; v += 3.05) slab(g, f, 0, v - 0.03, f.len, v + 0.03, -0.1, 0.044, 'lr'); return f;
}
/** Plain wall between two points of the plan. */
function wall(g: Geo, a: readonly [number, number, number, number], y0: number, y1: number, mat: number): Face { const f = Face.from(...a); g.use(mat); sheet(g, f, rect(0, y0, f.len, y1)); return f; }
/** Flat roof over the pavement: a closed plan, its underside and its rim. */
function canopy(g: Geo, r: number[], y0: number, y1: number, rim: number, under: number = C.soffit, top: number = rim): void { g.use(rim).extrude(r, y0, y1, { top: false }); g.use(top).cap(r, y1); g.use(under).cap(r, y0, false); }

function piers(g: Geo, hi: boolean): void {
  for (const [x, z] of PIERS) { g.use(C.con); g.box(x, (G + S) / 2, z, HP * 2, S - G, HP * 2, 'Yy'); if (!hi) continue; g.use(C.black); g.box(x, G + 0.09, z, HP * 2 + 0.03, 0.18, HP * 2 + 0.03, 'y'); const r = [x - HP, z - HP, x - HP, z + HP, x + HP, z + HP, x + HP, z - HP]; for (const f of Face.ring(r)) lines(g, f, [], [[2.45, 0, f.len], [4.6, 0, f.len]]); }
  // red faces with the emblem towards Front Street, a painted one, the name of the studio on its pier
  for (const k of [4, 3, 1, 0]) { const f = Face.from(X(k) - HP, F.s, X(k) + HP, F.s); g.use(C.red); slab(g, f, 0.01, G, HP * 2 - 0.01, 6.9, 0, 0.03); gem(g, hi, f, HP, 3.7, 0.56, C.gem, 0.038); }
  mural(g, hi, Face.from(X(5) + HP, F.s, X(5) + HP, F.s - HP * 2), 0.03, 0.34, HP * 2 - 0.03, 5.8, 1.35, 5); if (!hi) return;
  for (const f of [Face.from(X(5) - HP, F.s, X(5) + HP, F.s), Face.from(X(5) - HP, F.s - HP * 2, X(5) - HP, F.s)]) {
    // an initial in one stroke of the pen, then the name in three lines
    const at = (u: number, v: number): V3 => f.p(0.09 + u * 0.62, 2.35 + v * 0.95, 0.03); g.use(C.black).tube(bow([[0, 0.12], [0.42, 0.34], [0.8, 0.62], [0.95, 0.9], [0.82, 1], [0.6, 0.84], [0.48, 0.58], [0.62, 0.5], [0.86, 0.72], [0.78, 0.4], [0.6, 0.08], [0.47, 0.02], [0.52, 0.2], [0.7, 0.34]], 3).map(([u, v]) => at(u, v)), 0.017, 4); g.ellipsoid(at(0.95, 0.14), [0.024, 0.024, 0.024], 6, 4);
    ['Glenn', 'Gould', 'Studio'].forEach((t, i) => name(g, hi, f, 'sans', t, 0.78, 2.98 - i * 0.2, 0.135, C.black, { d: 0.008, depth: 0, sx: 0.92, tol: 0.02 }));
  }
}

/** Front Street: from the sports bar to the museum. */
function front(g: Geo, hi: boolean): void {
  // sports bar behind the corner pier: red portal beside it, a canopy with slanting sides over both streets
  shopfront(g, hi, 'cbcPizza', S, [], { frame: C.black }); shopfront(g, hi, 'cbcPizzaWest', S - 0.02, [], { frame: C.black }); const side = Face.from(-659.09, 123.9, -657.86, 129.45); g.use(C.black); sheet(g, side.sub(0, 0.02), rect(0, G, 0.02, S));
  const gate = Face.from(X(11) + HP, F.s + 0.12, -658.75, F.s + 0.12); g.use(C.red); slab(g, gate, 0, G, 0.5, 6.12, -1.6, 0); slab(g, gate, gate.len - 0.75, G, gate.len, 6.12, -1.6, 0); slab(g, gate, 0.5, 5.2, gate.len - 0.75, 6.12, -1.6, 0, 'lrt');
  const bar = [-675.9, 117.4, -678.7, 118.2, -679, 126.4, -666.6, 130.5, -664.6, 126.9, -674.6, 125.3]; canopy(g, bar, 3.95, 4.7, C.red, C.soffit, C.redDark); const over = facesOf(bar.slice(2, 8)); if (over[0] && over[1]) { fit(g, hi, over[0], 'black', 'TAKE-OUT', 1, 7.4, 4.15, 0.36, INK.white, { d: 0.008, depth: 0, tol: 0.02 }); fit(g, hi, over[1], 'black', 'SPORTS BAR', 1.6, 11.4, 4.13, 0.42, INK.white, { d: 0.008, depth: 0, tol: 0.02 }); fit(g, hi, over[0].sub(0, over[0].len, 0, -0.25), 'slab', 'BOSTON PIZZA', 0.8, 7.4, 4.72, 0.72, C.gemRed, { depth: 0.14, tol: 0.015, side: C.redDark }); fit(g, hi, over[1].sub(0, over[1].len, 0, -0.3), 'slab', 'BOSTON PIZZA', 2.4, 10.8, 4.72, 0.95, C.gemRed, { depth: 0.16, tol: 0.015, side: C.redDark }); }
  // the studio: red panels round four steel doors under a roof that runs askew
  const w = Face.from(-619.5, 122.4, -612.4, 122.4), T = 3.72; g.use(C.red); sheet(g, w, rect(0, G, w.len, T), [rect(0.6, G, 6.5, 3.02)]); for (const [a, b] of [[[-619.6, 120.7, -619.5, 122.4], 0], [[-612.4, 122.4, -611.9, 120.4], 1]] as const) { const f = wall(g, a, G, b ? S : T, C.red); if (hi && b) lines(g, f, [[f.len / 2, G, T]], [1.2, 2.05, 2.9, 3.7].map((v): [number, number, number] => [v, 0, f.len])); }
  g.use(C.red).cap([-619.6, 120.7, -619.5, 122.4, -612.4, 122.4, -611.9, 120.4], T); g.use(C.redDark); slab(g, w, 0.55, G, 0.6, 3.02, -0.5, -0.005, 'l'); slab(g, w, 6.5, G, 6.55, 3.02, -0.5, -0.005, 'r'); slab(g, w, 0.6, 3.0, 6.5, 3.03, -0.5, -0.005, 'lrt'); const d = pane(g, 'cbcGouldDoor', 3.0);
  if (hi) { leaves(g, d, 0.95, 4, { w: 1, h: 2.2, mat: C.steel }); g.use(C.black); for (const [a, b, p, q] of [[0, 0, 0.1, 2.85], [5.8, 0, 5.9, 2.85], [0, 2.78, 5.9, 2.85], [2.9, 2.3, 3, 2.85], [0.82, 0, 0.92, 2.3], [4.98, 0, 5.08, 2.3]] as const) slab(g, d, a, b, p, q, 0, 0.09); lines(g, w, [1, 2, 3, 4, 5, 6].map((i): [number, number, number] => [i * 1.015, 3.02, T]), [0.9, 1.6, 2.3, 3.0].flatMap((v): [number, number, number][] => [[v, 0, 0.6], [v, 6.5, 7.1]])); g.use(C.black); slab(g, w, 0, G, 0.6, G + 0.1, 0, 0.012, 'lr'); slab(g, w, 6.5, G, 7.1, G + 0.1, 0, 0.012, 'lr');
    fit(g, hi, w, 'sans', 'Glenn Gould Studio', 2.3, 4.9, 3.14, 0.17, C.black, { d: 0.008, depth: 0.02, track: 0.06, tol: 0.02 }); g.use(C.black).tube(bow([[0, 0.16], [0.2, 0.26], [0.34, 0.44], [0.3, 0.52], [0.2, 0.36], [0.24, 0.2], [0.36, 0.3], [0.32, 0.06], [0.42, 0.24], [0.52, 0.46], [0.5, 0.2], [0.62, 0.3], [0.68, 0.2], [0.8, 0.3], [0.86, 0.2], [0.98, 0.32], [1.04, 0.2], [1.2, 0.3], [1.42, 0.5], [1.34, 0.54], [1.26, 0.34], [1.36, 0.2], [1.46, 0.3], [1.42, 0.06], [1.56, 0.26], [1.68, 0.2], [1.8, 0.3], [1.9, 0.2], [2.04, 0.52], [2.02, 0.2], [2.16, 0.24], [2.3, 0.54], [2.26, 0.2], [2.4, 0.26]], 3).map(([a, b]) => w.p(2.4 + a, 3.28 + b * 0.62, 0.03)), 0.014, 3); g.use(C.steel); slab(g, w, 6.35, G, 6.5, 1.35, 0.06, 0.2, 'b'); }
  canopy(g, [-619.4, 122.3, -618, 128.9, -612.1, 130.1, -611.65, 122.3], 3.95, 4.72, C.red);
  // window with the pictures, a gilt pier, the newsstand
  const box = Face.from(-611.9, 120.4, -604.2, 120.4, 0.165); shopfront(g, hi, 'cbcGould', S, [], { frame: C.black }); if (hi) { g.use(C.black); for (const u of [1.35, 2.9, 4.5, 6.1]) slab(g, box, u, 0.1, u + 0.07, 5.4, 0, 0.09, 'tb'); slab(g, box, 0.2, 1.05, 7.5, 1.12, 0, 0.08, 'lr'); for (const [u, v, a, b] of [[1.75, 1.6, 0.62, 0.55], [3.4, 1.45, 0.5, 0.95], [4.95, 1.65, 0.7, 0.6]] as const) { g.use(C.gem); slab(g, box, u, v, u + a, v + b, 0.01, 0.03); g.use(C.black); slab(g, box, u + 0.11, v + 0.1, u + a - 0.11, v + b - 0.12, 0.03, 0.036, 'lrtb'); } g.use(C.black); slab(g, box, 6.45, 1.35, 7.3, 2.3, 0.01, 0.03); fit(g, hi, box, 'sans', 'BOX OFFICE', 6.55, 7.2, 1.75, 0.12, C.gem, { d: 0.034, depth: 0, tol: 0.02 }); }
  const gold = [-604.2, 120.4, -604.2, 121.6, -603.2, 121.6, -603.2, 120.4]; g.use(C.gold); for (const f of facesOf(gold)) { sheet(g, f, rect(0, G, f.len, S)); if (hi) lines(g, f, [], [1.2, 2.2, 3.2, 4.2, 5.2].map((v): [number, number, number] => [v, 0, f.len])); g.use(C.gold); }
  shopfront(g, hi, 'cbcNews', S, ['New York News'], { frame: C.black, size: 0.5 });
}

/** Under the drum: high glass, steel doors, one thick column of steel, painted wall; the blue slabs with the name in front of it. */
function entrance(g: Geo, hi: boolean): void {
  const top = DRUM.y0 + 0.2, f = through(g, hi, 'cbcHall', top, 1.49); g.use(C.soffit).cap([X(3) + HP, F.s, X(1) - HP, F.s, X(1) - HP, 117.9, X(3) + HP, 117.9], top - 0.18, false); if (hi) for (const [a, b] of [[[X(3) + HP, 118], [X(3) + HP, 100]], [[X(3) + HP, 100], [X(1) - HP, 100]], [[X(1) - HP, 100], [X(1) - HP, 118]]] as const) wall(g, [...a, ...b], S - 0.02, H.floor + 0.05, C.white); for (const [a, m] of [[[X(3) + HP, 120.4, X(3) + HP, F.s - HP * 2], C.con], [[X(1) - HP, F.s - HP * 2, X(1) - HP, 118], C.con]] as const) wall(g, [a[0], a[1], a[2], a[3]], S, top, m);
  wall(g, [-593.592, 120.4, -593.592, 118], G, S, C.con); wall(g, [-592.3, 118, -590.3, 118], S, top, C.con); wall(g, [-593.6, 118, -590.3, 118], G, S, C.con); mural(g, hi, Face.from(-593.6, 118, -590.3, 118), 0.1, 0.3, 3.2, 5.9, 0.82, 12); wall(g, [-575.408, 118, -575.408, 122.1], G, S, C.con);
  g.use(C.black); slab(g, f, 0, 2.75, f.len, 3.35, 0.02, 0.5); fit(g, hi, f, 'sans', 'BARBARA FRUM ATRIUM', 3, 11.9, 2.93, 0.24, C.gem, { d: 0.506, depth: 0, track: 0.1, tol: 0.02 }); if (hi) for (const u of [2.2, 8.3]) leaves(g, f, u, 4, { w: 1.08, h: 2.6, mat: C.steel });
  const n = hi ? 26 : 9; g.use(C.steel).lathe(COLUMN.x, COLUMN.z, [[COLUMN.r, G], [COLUMN.r, 8.6], [COLUMN.r + 0.1, 9.6], [COLUMN.r + 0.5, 10.8], [COLUMN.r + 1.35, DRUM.y0 - 0.1]], n); if (hi) { g.use(C.black); for (const y of [3.1, 6.1, 9]) g.lathe(COLUMN.x, COLUMN.z, [[COLUMN.r + 0.006, y], [COLUMN.r + 0.006, y + 0.025]], n); }
  g.use(C.soffit); g.disc([DRUM.x, DRUM.y0 - 0.02, DRUM.z], [0, -1, 0], DRUM.r + 0.04, hi ? 52 : 20);
  for (const [ax, az, bx, bz] of SLABS) {
    const a = Face.from(ax, az, bx, bz), T = 0.42, W = a.len, y = 11.5, head: [number, number][] = Array.from({ length: hi ? 9 : 4 }, (_, k, q = hi ? 8 : 3): [number, number] => { const t = k / q; return [W * (1 - t), y + 0.55 * Math.sin(Math.PI * (0.12 + 0.62 * t)) - 0.2]; }), out: [number, number][] = [[0, G], [W, G], ...head], b = a.back(-T); g.use(C.blue); sheet(g, a, out); sheet(g, b, out.map(([u, v]): [number, number] => [W - u, v]).reverse());
    g.use(C.white); for (let k = 0; k < out.length; k++) { const p = out[k]!, q = out[(k + 1) % out.length]!; g.quad(a.p(q[0], q[1]), a.p(p[0], p[1]), a.p(p[0], p[1], -T), a.p(q[0], q[1], -T)); }
    for (const s of [a, b]) { gem(g, hi, s, W / 2, 9.7, 1.12, C.gemRed, 0.012); if (!hi) continue; const v = upright(s, W * 0.36, 2.2), o = { d: 0.012, depth: 0, tol: 0.05 }; name(g, hi, v, 'sans', 'Canadian Broadcasting Corporation', 0, 0, 0.27, INK.white, { ...o, sx: 0.86 }); const r = upright(s, W * 0.62, 2.2), u = name(g, hi, r, 'sans', 'Soci', 1.6, 0, 0.27, INK.white, { ...o, sx: 0.86 }), e = name(g, hi, r, 'sans', 'e', 1.62 + u, 0, 0.27, INK.white, { ...o, sx: 0.86 }), t = name(g, hi, r, 'sans', 't', 1.64 + u + e, 0, 0.27, INK.white, { ...o, sx: 0.86 }), k = name(g, hi, r, 'sans', 'e', 1.66 + u + e + t, 0, 0.27, INK.white, { ...o, sx: 0.86 }); name(g, hi, r, 'sans', 'Radio-Canada', 1.78 + u + e + t + k, 0, 0.27, INK.white, { ...o, sx: 0.86 });
      // the two accents that the letters of the project lack
      g.use(INK.white); for (const c of [1.62 + u + e * 0.42, 1.66 + u + e + t + k * 0.42]) g.quad(r.p(c, 0.235, 0.013), r.p(c + 0.03, 0.235, 0.013), r.p(c + 0.1, 0.3, 0.013), r.p(c + 0.05, 0.3, 0.013)); name(g, hi, s, 'sans', '250', W * 0.14, 1.15, 0.36, INK.white, { d: 0.012, depth: 0, track: 0.12, tol: 0.03 }); }
  }
}

/** Simcoe Park: white tiles with the name of the news channel, painted wall, red roof over the way in, white roof along the offices. */
function park(g: Geo, hi: boolean): void {
  shopfront(g, hi, 'cbcMuseum', S, [], { frame: C.black }); const f = wall(g, [-569.494, 122.1, -569.494, 102.2], G, S, C.tile), z = (v: number) => 122.1 - v; g.use(C.red); slab(g, f, 0, G, 0.65, S, 0, 0.03, 'tb'); g.use(C.red); slab(g, f, 14.9, G, 16.9, S, 0, 0.03, 'tb'); g.use(C.black); slab(g, f, 16.9, G, f.len, S, 0, 0.02, 'tb');
  mural(g, hi, f, z(116.5), G, z(107.2), S - 0.1, 1.17, 3); if (hi) { lines(g, f, [1.4, 2.15, 2.9, 3.65, 4.4, 5.15].map((u): [number, number, number] => [u, G, S]), [0.95, 1.7, 2.45, 3.2, 3.95, 4.7, 5.45].map((v): [number, number, number] => [v, 0.65, 5.6]), 0.006, 0.012); g.use(C.black); slab(g, f, 1.4, 4.6, 2.9, 5.95, 0.006, 0.012); }
  const a = name(g, hi, f, 'black', 'CBC', 0.95, 2.52, 0.62, C.black, { d: 0.012, depth: 0, sx: 0.92 }); name(g, hi, f, 'light', 'NEWS', 1.02 + a, 2.52, 0.62, C.black, { d: 0.012, depth: 0 }); fit(g, hi, f, 'sans', 'NETWORK', 0.95, 5.4, 1.72, 0.66, C.gemRed, { d: 0.012, depth: 0, sx: 1.2 });
  const p = through(g, hi, 'cbcPark', S, 1.5); g.use(C.black); slab(g, p, 0, 2.7, p.len, 3, 0, 0.12, 'lr'); if (hi) leaves(g, p, 3.8, 4, { w: 1.08, h: 2.6, mat: C.steel }); for (const q of [[-569.5, 102.2, -570.4, 102], [-570.4, 90, -569.5, 89.8]] as const) wall(g, [...q], G, S, C.con);
  canopy(g, [-569.4, 90.2, -569.4, 101.8, -563.2, 101.8, -563.2, 90.2], 4.42, 5.7, C.red); canopy(g, [-569.3, 61.9, -569.3, 88.2, -563.4, 88.2, -563.4, 61.9], 3.5, 3.95, C.white); shopfront(g, hi, 'cbcArcade', S, [], { frame: C.black }); wall(g, [-569.5, 61.3, -565.3, 61.3], G, S, C.con);
  shopfront(g, hi, 'cbcGrillEast', S, [null, 'SUNSET GRILL'], { frame: C.black, size: 0.5, ink: INK.yellow });
}
/** Wellington Street and John Street: glass between flat piers under the frame. The one picture of the north side shows its ground floor behind a scaffold, so that follows the list of tenants. */
function north(g: Geo, hi: boolean): void {
  shopfront(g, hi, 'cbcGrill', S, ['SUNSET GRILL'], { frame: C.black, size: 0.5, ink: INK.yellow, spot: [[0.6, 8.3]] }); shopfront(g, hi, 'cbcNorth', S, [null, null, '205 WELLINGTON STREET WEST'], { frame: C.black, size: 0.36, spot: [null, null, [43.5, 51.4]] }); shopfront(g, hi, 'cbcBevy', S, ['Bevy'], { frame: C.black, size: 0.6 }); shopfront(g, hi, 'cbcWest', S, [], { frame: C.black });
  { const f = wall(g, [-664.9, 7, -675.18, 7], G, S, C.night); g.use(C.black); for (let i = 0; i <= 7; i++) slab(g, f, (i / 7) * (f.len - 0.08), G, (i / 7) * (f.len - 0.08) + 0.08, S, 0, 0.05, 'tb'); slab(g, f, 0, 4.45, f.len, 4.6, 0, 0.06, 'lr'); slab(g, f, 0, G, f.len, 0.4, 0, 0.06, 'lrb'); }
  for (const [a, b] of [[-629.6, -655.3]] as const) { const f = wall(g, [a, 7, b, 7], G, S, C.tile); if (hi) { const n = Math.round(f.len / 1.5); lines(g, f, Array.from({ length: n - 1 }, (_, i): [number, number, number] => [((i + 1) / n) * f.len, G, S]), [1.65, 3.15, 4.65].map((v): [number, number, number] => [v, 0, f.len])); } }
  const N = Face.from(F.e, F.n, F.w, F.n), W = Face.from(F.w, F.n, F.w, 44.9), W2 = Face.from(F.w, 60.6, F.w, LEAN.z0), pier = (f: Face, u: number, deep: number) => { const a = Math.max(0, u - HP), b = Math.min(f.len, u + HP); g.use(C.con); slab(g, f, a, G, b, S, -deep, 0, 'tb'); if (hi) { g.use(C.black); slab(g, f, a, G, b, G + 0.18, 0, 0.015, 'b'); lines(g, f, [], [[2.45, a, b], [4.6, a, b]]); } };
  for (let k = 0; k <= 12; k++) pier(N, F.e - X(k), 0.85); for (let k = 9; k <= 13; k++) pier(W, Z(k) - F.n, 0.65); for (const k of [5, 6, 7]) pier(W2, Z(k) - 60.6, 0.4);
  canopy(g, [-629.2, 3.4, -629.2, 6.4, -620.9, 6.4, -620.9, 3.4], 3.7, 4.4, C.red);
  // John Street: the red roof of number 25 under the silver tower, the bank and the barber under the leaning glass
  shopfront(g, hi, 'cbcJohn25', S + 0.1, ['25 JOHN STREET'], { frame: C.black, size: 0.4 }); for (const q of [[-675.3, 45.2, -674.2, 45.4], [-674.2, 60.1, -675.3, 60.3]] as const) wall(g, [...q], G, S, C.silver); { const f = wall(g, [-675.3, 60.3, -675.5, 82.5], G, S, C.black); if (hi) lines(g, f, [3.7, 7.4, 11.1, 14.8, 18.5].map((u): [number, number, number] => [u, G, S]), [[3, 0, f.len]]); }
  canopy(g, [-678.4, 40, -678.4, 77, -675.8, 77, -675.8, 40], 5.3, 6.12, C.red); shopfront(g, hi, 'cbcJohn', 3.77, ['DUCA Credit Union', 'Yuyu Barbershop'], { frame: C.black, size: 0.36 });
  canopy(g, [-677.95, 78, -677.95, 117.4, -675.5, 117.4, -675.5, 78], 3.78, 3.95, C.white); g.use(C.soffit).cap([LEAN.foot, LEAN.z0, LEAN.foot, LEAN.z1, -673.1, LEAN.z1, -673.1, LEAN.z0], LEAN.y0 - 0.02, false); wall(g, [-675.5, 101.8, -673.2, 101.8], G, 4.4, C.black);
  // terrace of the sports bar in the niche beside it: dark fence all round, screens of brown boards in it (its tables: shared/landmark-tables.ts)
  for (const [p, q] of [[[-676, 116], [TERRACE.x, 116]], [[TERRACE.x, 104], [-673.25, 104]], [[TERRACE.x, 104], [TERRACE.x, 116]]] as const) { const f = Face.from(p[0], p[1], q[0], q[1], G); g.use(C.black); slab(g, f, 0, 0.06, f.len, 1, -0.06, 0, ''); const k = f.back(-0.06); g.quad(k.p(0, 0.06), k.p(f.len, 0.06), k.p(f.len, 1), k.p(0, 1)); }
  const row = Face.from(TERRACE.x - 0.03, 104, TERRACE.x - 0.03, 116, G); for (const u of [0.4, 3.75, 7.1, 10.5]) { g.use(C.board); slab(g, row, u, 0.03, u + 1.1, 2, -0.12, 0, ''); const k = row.back(-0.12), v = row.len - u; g.quad(k.p(v - 1.1, 0.03), k.p(v, 0.03), k.p(v, 2), k.p(v - 1.1, 2)); if (hi) { g.use(C.black); for (let i = 1; i < 10; i++) slab(g, row, u, i * 0.2, u + 1.1, i * 0.2 + 0.012, 0, 0.004, 'tblr'); } }
}

export function street(g: Geo, hi: boolean): void {
  const ground = 0.165; g.use(C.pave).cap([F.w, F.s, F.e, F.s, F.e, F.n, F.w, F.n], ground); g.use(C.soffit).cap([F.w, F.s, X(3) + HP, F.s, ...[118, 100].flatMap((z) => [X(3) + HP, z]), ...[100, 118].flatMap((z) => [X(1) - HP, z]), X(1) - HP, F.s, F.e, F.s, F.e, F.n, F.w, F.n], S, false, [OPEN]);
  // floors of the open bays over the arcade
  g.use(C.gravel).cap([X(8) - 5, F.s - 1.3, X(5) - HP, F.s - 1.3, X(5) - HP, 108, X(8) - 5, 108], 7.3); g.cap([-571, 94.6, -571, 102.5, F.e - 1.3, 102.5, F.e - 1.3, 94.6], 7.3);
  piers(g, hi); front(g, hi); entrance(g, hi); park(g, hi); north(g, hi); sitter(g, hi, Face.from(-609, 123.15, -606.6, 123.15, ground)); if (!hi) return;
  downlights(g, [-645, 124.6, -621, 124.6], S - 0.01, 3, 0.13); downlights(g, [-611, 124, -593.5, 124], S - 0.01, 3, 0.13); downlights(g, [-574.5, 124.6, -567.5, 124.6], S - 0.01, 3, 0.13); downlights(g, [-567.4, 121, -567.4, 104], S - 0.01, 3.2, 0.13); downlights(g, [-566.5, 87, -566.5, 63], 3.49, 3.2, 0.11); downlights(g, [-566.3, 100.5, -566.3, 91.5], 4.41, 2.6, 0.13); downlights(g, [-617.4, 125, -613, 127.8], 3.94, 1.7, 0.1);
  downlights(g, [-590, 122.6, -578, 122.6], DRUM.y0 - 0.03, 3, 0.18); downlights(g, [-677.2, 42, -677.2, 76], 5.29, 3.4, 0.12); downlights(g, [-676.8, 80, -676.8, 116], 3.77, 3.6, 0.1); downlights(g, [-677.6, 119.5, -677.6, 125.5], 3.94, 2, 0.1); downlights(g, [-676.6, 127, -667.4, 129.2], 3.94, 2, 0.1); downlights(g, [-628.6, 4.6, -621.5, 4.6], 3.69, 2.2, 0.11);
}
