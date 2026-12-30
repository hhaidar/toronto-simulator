/**
 * Doors of a cabin that open. They are cut out of the finished skin along their outline, whatever that is made of, and hung on a hinge: the leaf with an
 * edge and a lining, and where it was an opening through which the renderer shows seats and floor (cabin.wgsl, DOORWAY). While a door is shut, its window
 * is the pane it always was; while it is open one looks through it. Which door moves, and how far, says the instance: see `door` in uber.wgsl.
 */
import earcut from 'earcut';
import { Geo, v3, type V2, type V3 } from '../../../core/geo.ts';
import { VM } from './mats.ts';

export interface Door {
  /** 1 on the right, -1 on the left. */ side: 1 | -1;
  /** From the side, as z and height: up the edge with the hinges first, then back along the roof, down and along the sill. */ outline: readonly V2[];
  /** Where it turns, seen from above: distance from the middle, z. */ hinge: readonly [number, number];
  /** Radians when it is wide open. */ swing: number;
  /** Nothing nearer to the middle than this belongs to the skin. */ from: number;
  /** Thickness above and below the window sill at that height. */ deep: readonly [frame: number, body: number, sill: number];
  /** Arm rest: middle, length, height. */ rest: readonly [z: number, long: number, y: number];
  /** What is mounted on the door (mirror, handle) lies in this outline, and turns with it as a whole. Without it whatever lies in the outline of the door. */ takes?: readonly V2[];
  /** The floor inside, if it is higher than the sill: below it there is a step in the opening, so deep. */ step?: readonly [floor: number, deep: number];
  /** Up close: the lining is plastic, a softer panel from here to there, and plastic again up to the window. Without this it is all black. */ panel?: readonly [number, number];
}
interface Pt { p: V3; n: V3; u: number; v: number }
const mix = (a: Pt, b: Pt, t: number): Pt => ({ p: v3.lerp(a.p, b.p, t), n: v3.norm(v3.lerp(a.n, b.n, t)), u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t });
const inside = (l: readonly V2[], x: number, y: number): boolean => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [ax, ay] = l[i]!, [bx, by] = l[j]!; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) c = !c; } return c; };

/** Cuts a convex piece in two along the line through a and b, if that stretch of the line runs through it. */
function split(q: Pt[], a: V2, b: V2): Pt[][] {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), E = 4e-4, side = q.map(({ p }) => ((p[2] - a[0]) * dy - (p[1] - a[1]) * dx) / L), along = q.map(({ p }) => ((p[2] - a[0]) * dx + (p[1] - a[1]) * dy) / L);
  if (!side.some((d) => d > E) || !side.some((d) => d < -E)) return [q];
  const l: Pt[] = [], r: Pt[] = [], on: number[] = [];
  q.forEach((A, i) => {
    const j = (i + 1) % q.length, s = side[i]!, t = side[j]!; if (s >= -E) l.push(A); if (s <= E) r.push(A); if (Math.abs(s) <= E) on.push(along[i]!);
    if ((s > E && t < -E) || (s < -E && t > E)) { const k = s / (s - t), m = mix(A, q[j]!, k); l.push(m); r.push(m); on.push(along[i]! + (along[j]! - along[i]!) * k); }
  });
  return Math.min(...on) < L - E && Math.max(...on) > E ? [l, r] : [q];
}

/** `skin`: so many indices of g are the body itself, what follows are handles, lamps and the like. They move with the door, but have no other side. */
export function hang(g: Geo, doors: readonly Door[], skin = g.idx.length): void {
  for (const d of doors) {
    const { side, outline, hinge: [hx, hz], swing, from, deep, panel, takes = outline } = d, around = (l: readonly V2[]) => [Math.min(...l.map((q) => q[0])), Math.max(...l.map((q) => q[0])), Math.min(...l.map((q) => q[1])), Math.max(...l.map((q) => q[1]))] as const, box = around(outline), more = around(takes);
    const keep: number[] = [], leaf: { t: [Pt, Pt, Pt]; m: number; skin: boolean }[] = [], pt = (i: number): Pt => ({ p: [g.pos[i * 3]!, g.pos[i * 3 + 1]!, g.pos[i * 3 + 2]!], n: [g.nrm[i * 3]!, g.nrm[i * 3 + 1]!, g.nrm[i * 3 + 2]!], u: g.uv[i * 2]!, v: g.uv[i * 2 + 1]! });
    const rest: { t: [Pt, Pt, Pt]; m: number; skin: boolean }[] = []; let cut = 0;
    for (let i = 0; i < g.idx.length; i += 3) {
      const I = [g.idx[i]!, g.idx[i + 1]!, g.idx[i + 2]!] as const, m = g.mat[I[0]]!, body = i < skin, T = I.map(pt) as [Pt, Pt, Pt], stay = () => { keep.push(...I); if (body) cut++; };
      const lo = [2, 1].map((k) => Math.min(...T.map((q) => q.p[k]!))), hi = [2, 1].map((k) => Math.max(...T.map((q) => q.p[k]!)));
      const shape = body ? outline : takes, near = body ? box : more;
      if (g.part[I[0]] || T.some((q) => q.p[0] * side < from) || hi[0]! <= near[0] || lo[0]! >= near[1] || hi[1]! <= near[2] || lo[1]! >= near[3]) { stay(); continue; }
      let bits: Pt[][] = [T]; if (shape === outline) outline.forEach((a, k) => { bits = bits.flatMap((q) => split(q, a, outline[(k + 1) % outline.length]!)); });
      const is = bits.map((q) => inside(shape, q.reduce((s, c) => s + c.p[2], 0) / q.length, q.reduce((s, c) => s + c.p[1], 0) / q.length));
      if (!is.some(Boolean)) { stay(); continue; }
      bits.forEach((q, k) => { for (let c = 1; c + 1 < q.length; c++) { const t = [q[0]!, q[c]!, q[c + 1]!] as [Pt, Pt, Pt]; if (v3.len(v3.cross(v3.sub(t[1].p, t[0].p), v3.sub(t[2].p, t[0].p))) > 1e-9) (is[k] ? leaf : rest).push({ t, m, skin: body }); } });
    }
    // what stays: the triangles as they were, and what is left of those along the outline
    const put = (l: typeof rest, at: (p: Pt) => Pt = (q) => q, flip = false, mat?: (m: number) => number): void => {
      const ids = new Map<string, number>(); for (const { t, m } of l) { const M = mat ? mat(m) : m; g.use(M); const v = t.map((q) => { const o = at(q), k = `${M}|${o.p.map((c) => Math.round(c * 1e5))}|${o.n.map((c) => Math.round(c * 200))}|${o.u}|${o.v}`; let i = ids.get(k); if (i === undefined) ids.set(k, (i = g.v(o.p, o.n, o.u, o.v))); return i; }); g.tri(v[0]!, flip ? v[2]! : v[1]!, flip ? v[1]! : v[2]!); }
    };
    const inner = keep.splice(0, cut * 3), outer = keep; g.idx = inner; put(rest.filter((q) => q.skin)); skin = g.idx.length; for (let i = 0; i < outer.length; i += 3) g.tri(outer[i]!, outer[i + 1]!, outer[i + 2]!); put(rest.filter((q) => !q.skin));
    const part = (when: 0 | 1 | 2) => g.beginPart({ kind: 'door', pivot: [hx * side, 0, hz], radius: swing * side, when }), glass = (m: number) => m === VM.glass;
    // the leaf: skin, edge, lining, arm rest
    const solid = leaf.filter((q) => q.skin && !glass(q.m)), thick = (y: number) => deep[0] + (deep[1] - deep[0]) * Math.max(0, Math.min(1, (deep[2] + 0.02 - y) / 0.05)), back = (q: Pt): Pt => ({ p: [q.p[0] - side * thick(q.p[1]), q.p[1], q.p[2]], n: v3.scale(q.n, -1), u: q.p[2], v: q.p[1] });
    part(0); put(leaf.filter((q) => !glass(q.m)));
    const key = (q: Pt) => q.p.map((c) => Math.round(c * 2e3)).join(), edges = new Map<string, { a: Pt; b: Pt; m: number }>();
    for (const { t, m } of solid) for (let k = 0; k < 3; k++) { const a = t[k]!, b = t[(k + 1) % 3]!, A = key(a), B = key(b); if (A === B) continue; if (!edges.delete(`${B}|${A}`)) edges.set(`${A}|${B}`, { a, b, m }); }
    const rim = new Map<string, { a: Pt; b: Pt; m: number }>(); for (const { t, m, skin: s } of leaf) if (s) for (let k = 0; k < 3; k++) { const a = t[k]!, b = t[(k + 1) % 3]!, A = key(a), B = key(b); if (A === B) continue; if (!rim.delete(`${B}|${A}`)) rim.set(`${A}|${B}`, { a, b, m }); }
    const corners = outline.map(([z, y]): Pt => { let hit: Pt | null = null, best = 9; for (const { a } of rim.values()) { const e = Math.hypot(a.p[2] - z, a.p[1] - y); if (e < best) { best = e; hit = a; } } return hit!; });
    /** Its edge: every corner of the skin along it up close, else just the outline. */ const edge = panel ? [...rim.values()] : corners.map((a, i) => ({ a, b: corners[(i + 1) % corners.length]!, m: VM.trim })).filter((q) => key(q.a) !== key(q.b)); // (two corners of the outline may have met the same one of the skin)
    for (const { a, b, m } of panel ? edges.values() : edge) g.use(m === VM.gap || m === VM.seam ? VM.rubber : m).quad(b.p, a.p, back(a).p, back(b).p);
    /** The outline filled with a few large triangles as far as it is above y (or below), so deep behind the skin; `face` 1 looks outwards. */
    const sheet = (y: number, up: 1 | -1, by: number, face: 1 | -1, mat: number): void => {
      const q = corners.flatMap((a, i) => { const b = corners[(i + 1) % corners.length]!, s = (a.p[1] - y) * up, t = (b.p[1] - y) * up; return [...(s >= 0 ? [a] : []), ...(s * t < 0 ? [mix(a, b, s / (s - t))] : [])]; }); if (q.length < 3) return;
      g.use(mat); const v = q.map((c) => g.v([c.p[0] - side * by, c.p[1], c.p[2]], v3.scale(c.n, face), c.p[2], c.p[1])), t = earcut(q.flatMap((c) => [c.p[2], c.p[1]]));
      for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i]!, t[i + 1]!, t[i + 2]!] as const, A = q[a]!.p, B = q[b]!.p, C = q[c]!.p, right = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]) > 0; if (right === (side * face > 0)) g.tri(v[a]!, v[b]!, v[c]!); else g.tri(v[a]!, v[c]!, v[b]!); }
    };
    const [rz, long, ry] = d.rest, lined: typeof solid = panel ? [] : solid.filter((q) => (q.t[0].p[1] + q.t[1].p[1] + q.t[2].p[1]) / 3 > deep[2]); if (!panel) sheet(deep[2], -1, deep[1], -1, VM.trim);
    if (panel) for (const { t, skin: s } of solid) for (const q of split(t, [box[0] - 9, panel[0]], [box[1] + 9, panel[0]]).flatMap((p) => split(p, [box[0] - 9, panel[1]], [box[1] + 9, panel[1]]))) {
      const y = q.reduce((n, c) => n + c.p[1], 0) / q.length, m = y > deep[2] - 0.03 ? VM.trim : y > panel[0] && y < panel[1] ? VM.cloth : VM.plastic; for (let c = 1; c + 1 < q.length; c++) lined.push({ t: [q[0]!, q[c]!, q[c + 1]!], m, skin: s });
    }
    put(lined, back, true, panel ? undefined : () => VM.trim);
    const wall = (z: number, y: number): number => solid.reduce((s, q) => (q.t.some((c) => Math.hypot(c.p[2] - z, c.p[1] - y) < 0.3) ? Math.min(s, ...q.t.map((c) => c.p[0] * side)) : s), 9) - thick(y), at = wall(rz, ry);
    if (at < 9) g.use(panel ? VM.plastic : VM.trim).bevelBox(side * (at - 0.03), ry, rz, 0.075, 0.055, long, 0.02);
    if (at < 9 && panel) { // the pull in the arm rest, the lever in its shell, the pocket
      const a = panel[1] - 0.045, b = rz - long * 0.42, low = panel[0] - 0.17; g.use(VM.trim).box(side * (at - 0.052), ry + 0.0275, rz - long * 0.16, 0.026, 0.002, long * 0.34); g.use(VM.trim).bevelBox(side * (wall(b, a) - 0.004), a, b, 0.014, 0.05, 0.13, 0.006); g.use(VM.chrome).bevelBox(side * (wall(b, a) - 0.016), a + 0.004, b + 0.012, 0.012, 0.018, 0.085, 0.005); g.use(VM.plastic).bevelBox(side * (wall(rz, low) - 0.02), low, rz - 0.06, 0.05, 0.13, long * 1.02, 0.018);
    }
    g.endPart();
    // its window, only there while it is shut
    part(1); put(leaf.filter((q) => glass(q.m))); g.endPart();
    // the opening, and the edge of the body around it
    const [floor, tread] = d.step ?? [-9, 0]; part(2); sheet(floor, 1, 0, 1, VM.doorway); sheet(floor, -1, tread, 1, VM.trim);
    const body = solid.reduce((s, q) => s.set(q.m, (s.get(q.m) ?? 0) + 1), new Map<number, number>()), paint = [...body].sort((a, b) => b[1] - a[1])[0]?.[0] ?? VM.trim;
    for (const { a, b } of edge) {
      const w = (q: Pt, by: number): V3 => [q.p[0] - side * by, q.p[1], q.p[2]]; g.use(paint).quad(a.p, b.p, w(b, 0.075), w(a, 0.075));
      if (tread > 0.075 && Math.max(a.p[1], b.p[1]) < floor + 1e-3) g.use(VM.trim).quad(w(a, 0.075), w(b, 0.075), w(b, tread), w(a, tread));
    }
    g.endPart();
  }
}
