/** Passages, halls and stairs below ground, the same way in every station; what they are made of comes from the station. */
import { S } from '../../world/metro-surfaces.ts';
import { trays } from './parts.ts';
import { along, deck, Flight, plate, prof, rails, Site, steps, wallLine, type StairLook, type V2, type V3, type Wall, type WallLook } from './kit.ts';

/** What a station is made of. */
export interface Look { wall: WallLook; hall: WallLook; floor: number; hallFloor: number; ceiling: number; hallCeiling: number; stair: StairLook; rail?: number }
export const STAIR: StairLook = { tread: S.stairTread, riser: S.stairRiser, nosing: S.nosing, strip: 0.05 };
/** The surface that covers most of a wall. */
const mainOf = (l: WallLook): number => l.courses.reduce((a, c, i) => { const s = c[0] - (i ? l.courses[i - 1]![0] : l.base[0]); return s > a[0] ? [s, c[1]] : a; }, [0, 0] as [number, number])[1];

/** One wall from the floor to `h` metres above it. `uo` moves the joints of its tiles. */
export function wall(site: Site, w: Wall, look: WallLook, h: number, level: string, uo = 0): void {
  const l = wallLine(look, h); along(site, level, w.f, (g, a, b, first, last) => prof(g, w.f, a, b, l.pts, l.mats, { smooth: true, uo, m0: first ? w.m0 : 0, m1: last ? w.m1 : 0 })); prof(site.rays, w.f, 0, w.f.len, l.ray, l.rayMat);
}
/** Floors, ceilings and walls of all passages. */
export function passages(site: Site, look: Look, level = 'h', skip: (w: Wall) => boolean = () => false): void {
  const st = site.st; if (st.passage === null) return; let top = 0;
  for (const a of st.areas) { if (a.kind !== 'passage') continue; const p = site.poly(a.poly), z = p.outer.reduce((s, q) => s + q[1], 0) / p.outer.length, g = site.g(z, level + 'x'), all = { outer: p.outer, holes: [] }; top = a.ceil; for (const r of [g, site.rays]) { deck(r.use(look.hallFloor), p, a.y, true); deck(r.use(look.hallCeiling), all, a.ceil, false); } }
  for (const w of site.walls) if (w.kind === 0 && Math.abs(w.y0 - st.passage) < 0.01 && !skip(w)) wall(site, w, look.hall, top - st.passage, level);
}

/** Tiled side of a stair between two lines [metres from the top edge, height]. The skirting follows the steps. `v0` = height where a row of tiles starts. */
export function stairSide(site: Site, q: Flight, right: boolean, look: WallLook, lo: V2[], hi: V2[], v0: number, level: string): void {
  const { f, u } = q.side(right), g = site.g(q.p(q.run / 2, 0, 0)[2], level), main = mainOf(look), loop = [...lo.map(([d, y]) => [u(d), y] as V2), ...hi.map(([d, y]) => [u(d), y] as V2).reverse()]; plate(g.use(main), f, loop, [], 0, 0, -v0); plate(site.rays.use(main), f, loop);
  const h = look.base[0], t = look.base[1] + 0.004, P = q.f.profile, A = P.map(([d, y]) => [u(d), y - 0.19] as V2), B = P.map(([d, y]) => [u(d), y + h] as V2); plate(g.use(look.base[2]), f, [...A, ...[...B].reverse()], [], t); // skirting: as high above the edges of the steps as on the level
  for (let i = 0; i + 1 < B.length; i++) { const [p, r] = right ? [B[i + 1]!, B[i]!] : [B[i]!, B[i + 1]!]; g.quad(f.p(p[0], p[1], t), f.p(r[0], r[1], t), f.p(r[0], r[1], 0), f.p(p[0], p[1], 0)); }
}
/** Ceiling over a stair that runs from height ya at da to yb at db. */
export function slope(site: Site, q: Flight, da: number, ya: number, db: number, yb: number, mat: number, level: string): void { const g = site.g(q.p((da + db) / 2, 0, 0)[2], level); for (const o of [g, site.rays]) o.use(mat).quad(q.p(da, -q.w, ya), q.p(db, -q.w, yb), q.p(db, q.w, yb), q.p(da, q.w, ya)); }

/** From the pavement down into a passage (or, without one, to the platform): steps, tiled sides, the ceiling where it starts, handrails, lamps. All of it is one piece, because it is seen from the street. */
export function streetStair(site: Site, q: Flight, k: number, look: Look, room: { y: number; ceil: number }): void {
  const lv = `e${k}`, o = q.f.open, top = q.f.profile[0]![1], under = top - 0.4, lo = q.f.profile.map(([d, y]) => [d, y - 0.32] as V2); steps(site, q, look.stair, lv);
  for (const right of [true, false]) stairSide(site, q, right, look.hall, lo, [[0, top], [o, top], [o, under], [q.run, room.ceil]], room.y + look.hall.base[0], lv);
  slope(site, q, o, under, q.run, room.ceil, look.hallCeiling, lv); { const f = q.across(o).back(); for (const r of [site.g(q.p(o, 0, 0)[2], lv), site.rays]) plate(r.use(S.edge), f, [[0, under], [f.len, under], [f.len, top], [0, top]]); } // the edge of the pavement over the stair
  rails(site, q, lv, { mat: look.rail }); const y = (d: number) => under + ((room.ceil - under) * (d - o)) / (q.run - o) - 0.005, R = q.w + 0.6; trays(site, q.p(o + 0.35, 0, y(o + 0.35)), q.p(q.run - 0.2, 0, y(q.run - 0.2)), [room.y - 0.1, top + 0.02, -R, R], [9, 3.5], { level: lv, beat: 1.3 });
}
/** From a hall down to a platform, behind the wall of the platform or in a well. `head`: how high the ceiling is over its foot, `top`: height of the ceiling over its head. */
export function platformStair(site: Site, q: Flight, k: number, look: Look, head: number, top: number, lamps = true): void {
  const lv = `d${k}`, P = q.f.profile, foot = P[P.length - 1]![1], lo = P.map(([d, y]) => [d, y - 0.32] as V2); steps(site, q, look.stair, lv);
  for (const right of [true, false]) stairSide(site, q, right, look.hall, lo, [[0, top], [q.run, foot + head]], foot + look.hall.base[0], lv); slope(site, q, 0, top, q.run, foot + head, look.hallCeiling, lv); rails(site, q, lv, { mat: look.rail });
  if (lamps) { const y = (d: number) => top + ((foot + head - top) * d) / q.run - 0.005, R = q.w + 0.05; trays(site, q.p(0.5, 0, y(0.5)), q.p(q.run - 0.5, 0, y(q.run - 0.5)), [foot - 0.1, top + 0.02, -R, R], [2.5, 3], { level: lv, beat: 2.1 }); }
}
/** Rows of lamps under the flat ceiling of a passage: from (x0, s0) to (x1, s1), then how far their light reaches to the left, to the right, before the start and behind the end. */
export function hallLamps(site: Site, rows: [x0: number, s0: number, x1: number, s1: number, left: number, right: number, before: number, after: number][], y: number, floor: number, level = 'h', beat = 2.44, w = 0.2): void { for (const [x0, s0, x1, s1, l, r, a, b] of rows) trays(site, [x0, y, -s0] as V3, [x1, y, -s1] as V3, [floor - 0.1, y + 0.02, -l, r], [a, b], { level, beat, w }); }
