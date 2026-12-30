/** Makes the body of a damaged vehicle out of the whole one and a list of what happened to it, and the parts that come off as bodies of their own. Runs in a worker (workers/damage.ts). */
import type { Geo, PartDef, V3 } from '../core/geo.ts';
import { VM } from '../models/vehicles/kit/mats.ts';
import { type Blow, type Part, shown, type State, type Wreck } from './blow.ts';
import { apart, bend, copyOf, felt, geoOf, type Hull, join, type Mesh, moved, noise, refineNear, smooth, type V } from './crush.ts';
import { insides } from './inside.ts';
import { DM } from './mats.ts';
import { out as panesOut } from './strike.ts';
import { type Base, isLamp, lidAt, noseAt, OF, type Plan, tailAt } from './parts.ts';

export interface Piece { part: Part; geo: Geo; /** Where its middle was on the vehicle, and half its size. */ at: V3; half: V3 }
export interface Shape { lods: Geo[]; pieces: Piece[] }

/** Longest edges where something is pressed in, metres: finest, near, middle level. */
const FOLD = [0.05, 0.075, 0.24]; /** And how many times as many triangles as before that may take, at most so many more. */ const TIMES = [2, 2.6, 2.2], MORE = [48000, 16000, 3000];
const INSIDE: Record<number, readonly Part[]> = { [OF.frontIn]: ['bumperF', 'hood'], [OF.hoodIn]: ['hood'], [OF.trunkIn]: ['trunk'], [OF.rearIn]: ['bumperR', 'trunk'] };
const PART_OF: Partial<Record<number, Part>> = { [OF.bumperF]: 'bumperF', [OF.bumperR]: 'bumperR', [OF.hood]: 'hood', [OF.trunk]: 'trunk', [OF.mirrorL]: 'mirrorL', [OF.mirrorR]: 'mirrorR' };
const LAMP_OF: Partial<Record<number, Part>> = { [OF.lampFL]: 'lampFL', [OF.lampFR]: 'lampFR', [OF.lampRL]: 'lampRL', [OF.lampRR]: 'lampRR' };

/** How the loose parts lie, on top of what the blows do to the place where they were. */
type Lay = (x: number, y: number, z: number, out: V) => V;
/** A tyre: its side towards the middle of the vehicle, its hub and radius, and where the hub is now. */ interface Tyre { x: number; right: boolean; y: number; z: number; r: number; Y: number; Z: number }
/**
 * Moves everything as the blows do, but no sheet metal into a tyre, which stands there like a rock with only five centimetres of air around it: whatever was outside of it stays outside,
 * and keeps a fifth of the way that it was from it, so that what was in front of something else still is. `rest`: what hangs down later on lies against it, ahead (-1) or behind it (1).
 */
function around(l: readonly Blow[], p: Plan, w: Wreck, moves: readonly PartDef[]): { all: Lay; rest(o: V, way: number): void } {
  const H = p.hull, tyres: Tyre[] = []; if (l.length) for (const d of moves) { if ((d.kind !== 'wheel' && d.kind !== 'steer') || !d.radius) continue; const [x, y, z] = d.pivot, right = x > 0; if (Math.abs(x) < 0.3 || tyres.some((t) => t.right === right && Math.abs(t.z - z) < 0.1)) continue; const { by } = wheels(p, w, d); tyres.push({ x: Math.abs(x) - 0.14, right, y, z, r: d.radius, Y: y + by[1], Z: z + by[2] }); }
  return { rest(o, way) { for (const t of tyres) { const k = o[0] > 0 === t.right && (way > 0) === t.z > 0 ? smooth(t.x - 0.12, t.x, Math.abs(o[0])) : 0, dy = o[1] - t.Y, r = t.r + 0.012, c = r * r - dy * dy; if (!k || c <= 0) continue; const z = t.Z + way * Math.sqrt(c); if ((z - o[2]) * way > 0 && Math.abs(o[2] - t.Z) < r) o[2] += (z - o[2]) * k; } }, all: (x, y, z, o) => {
    moved(l, H, x, y, z, o); for (const t of tyres) {
      const k = x > 0 === t.right ? smooth(t.x - 0.12, t.x, Math.abs(x)) : 0; if (!k) continue; const uy = y - t.y, uz = z - t.z, was = Math.hypot(uy, uz), air = was - t.r; if (air <= 0) continue; const py = o[1] - t.Y, pz = o[2] - t.Z, least = t.r + 0.2 * air, c = py * py + pz * pz - least * least; if (c >= 0) continue;
      const a = (py * uy + pz * uz) / was, far = (Math.sqrt(a * a - c) - a) * k; o[1] = Math.max(0.03, o[1] + (uy / was) * far); o[2] += (uz / was) * far;
    } return o;
  } };
}
function lays(b: Base, w: Wreck, as: Partial<Record<Part, State>>): Partial<Record<number, Lay>> {
  const p = b.plan, H = p.hull, l = w.blows, out: Partial<Record<number, Lay>> = {}, { all, rest } = around(l, p, w, b.lods[0]!.moves);
  // a hood that is pushed from the front folds across its middle and comes up there; its hinges hold. The boot lid does the same from behind
  const lid = (hinge: number, tip: number, press: number, open: number): Lay => {
    const L = Math.abs(tip - hinge), s = Math.sign(tip - hinge), high = Math.min(0.26 * L, 0.62 * Math.sqrt(press * L) * 0.72), y0 = lidAt(b, hinge + s * 0.06) || H.mid + 0.1, sn = Math.sin(open), cs = Math.cos(open), kink = 0.46;
    return (x, y, z, o) => { const t = Math.max(0, Math.min(1.1, (s * (z - hinge)) / L)), tent = t < kink ? t / kink : Math.max(0, 1 - (t - kink) / (1.02 - kink)), soft = tent - 0.16 * tent ** 6; all(x, y, z, o); o[1] += high * soft * (0.9 + 0.14 * (1 - (x / H.hw) ** 2)) + 0.012 * high * Math.sin(x * 9 + t * 7); const f = (o[2] - hinge) * s, u = o[1] - y0; if (f > 0) { o[2] = hinge + s * (f * cs - u * sn); o[1] = y0 + u * cs + f * sn; } return o; };
  };
  const front = Math.max(felt(l, 0, noseAt(p, 0), false), felt(l, 0.5, noseAt(p, 0.5), false), felt(l, -0.5, noseAt(p, 0.5), false)), rear = Math.max(felt(l, 0, tailAt(p, 0), false), felt(l, 0.5, tailAt(p, 0.5), false), felt(l, -0.5, tailAt(p, 0.5), false));
  if (p.hood && w.parts.hood) out[OF.hood] = lid(p.hood.end, noseAt(p, 0), Math.min(0.55, front), 0.02 + 0.06 * front); if (p.trunk && w.parts.trunk) out[OF.trunk] = lid(p.trunk.end, tailAt(p, 0), Math.min(0.5, rear), 0.05 + 0.12 * rear);
  // a bumper holds on at one end, and the other one drags along the road. It hardly comes forward: whatever it was torn off by may still be there
  const hang = (rearEnd: boolean, side: 1 | -1): Lay => {
    const way = rearEnd ? 1 : -1, axle = rearEnd ? H.zR : H.zF, px = -side * (H.hw - 0.06), pz = axle + way * (H.arch + 0.05), py = (rearEnd ? p.yR : p.yF) - 0.03, a = Math.min(0.24, (p.low - 0.02) / (1.75 * H.hw)), c = Math.cos(a), s = Math.sin(a) * side, q = 0.02, qc = Math.cos(q), qs = Math.sin(q) * side * way;
    return (x, y, z, o) => { all(x, y, z, o); const sag = 0.03 * smooth(0, 1.6, Math.abs(o[0] - px)), dx = o[0] - px, dy = o[1] - py, X = dx * c + dy * s, Y = -dx * s + dy * c, dz = o[2] - pz; o[0] = px + X * qc - dz * qs; o[1] = Math.max(0.015, py + Y - sag); o[2] = pz + dz * qc + X * qs + way * 0.018 * smooth(0, 1.6, Math.abs(X)); rest(o, way); return o; };
  };
  for (const [part, of, back] of [['bumperF', OF.bumperF, false], ['bumperR', OF.bumperR, true]] as const) { const s = as[part] ?? shown(w, part); if (s === 1 || s === 2) out[of] = hang(back, s === 1 ? -1 : 1); }
  return out;
}

/** The other side of a panel that has come loose, one sees it now. */
function backed(m: Mesh, of: number, mat: (m: number) => number): void {
  const n = m.of.length, to = new Map<number, number>(); for (let t = 0; t < n; t++) { if (m.of[t] !== of) continue; const k = [0, 1, 2].map((i) => { const v = m.idx[t * 3 + i]!; let w = to.get(v); if (w === undefined) { w = m.mat.length; for (let c = 0; c < 3; c++) { m.pos.push(m.pos[v * 3 + c]! - m.nrm[v * 3 + c]! * 0.007); m.nrm.push(-m.nrm[v * 3 + c]!); } m.uv.push(0, 0); m.mat.push(mat(m.mat[v]!)); m.part.push(0); to.set(v, w); } return w; }); m.idx.push(k[0]!, k[2]!, k[1]!); m.of.push(of); }
}

/** Lines in the windscreen: from where it was hit outwards, and rings between them that are not quite round. They lie on the glass as it is now. */
function cracks(m: Mesh, panes: ReadonlySet<number>, w: Wreck, fine: boolean): void {
  const tri: number[] = []; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let t = 0; t < m.of.length; t++) if (panes.has(m.of[t]!)) { tri.push(t); for (let k = 0; k < 3; k++) { const v = m.idx[t * 3 + k]! * 3, x = m.pos[v]!, y = m.pos[v + 1]!; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } } if (!tri.length) return;
  /** On the glass, seen from the front. */
  const at = (x: number, y: number): [V3, V3] | null => { for (const t of tri) { const [a, b, c] = [0, 1, 2].map((k) => m.idx[t * 3 + k]! * 3) as V3, ax = m.pos[a]!, ay = m.pos[a + 1]!, ux = m.pos[b]! - ax, uy = m.pos[b + 1]! - ay, vx = m.pos[c]! - ax, vy = m.pos[c + 1]! - ay, d = ux * vy - uy * vx; if (Math.abs(d) < 1e-9) continue; const s = ((x - ax) * vy - (y - ay) * vx) / d, r = (ux * (y - ay) - uy * (x - ax)) / d; if (s < -0.01 || r < -0.01 || s + r > 1.01) continue; const mix = (l: number[], k: number): number => l[a + k]! * (1 - s - r) + l[b + k]! * s + l[c + k]! * r; const n: V3 = [mix(m.nrm, 0), mix(m.nrm, 1), mix(m.nrm, 2)]; return [[mix(m.pos, 0) + n[0] * 0.0016, mix(m.pos, 1) + n[1] * 0.0016, mix(m.pos, 2) + n[2] * 0.0016], n]; } return null; };
  const line = (l: [number, number][], wide: (t: number) => number): void => { let last: [number, number] | null = null; for (let i = 0; i < l.length; i++) { const q = at(...l[i]!); if (!q) { last = null; continue; } const a = l[Math.max(0, i - 1)]!, c = l[Math.min(l.length - 1, i + 1)]!, dx = c[0] - a[0], dy = c[1] - a[1], d = Math.hypot(dx, dy) || 1, h = wide(i / (l.length - 1)) / 2, now = [1, -1].map((s) => { const v = m.mat.length, e = at(l[i]![0] - (dy / d) * h * s, l[i]![1] + (dx / d) * h * s) ?? q; m.pos.push(...e[0]); m.nrm.push(...q[1]); m.uv.push(0, 0); m.mat.push(DM.crack); m.part.push(0); return v; }) as [number, number]; if (last) { m.idx.push(last[0], now[0], last[1], now[0], now[1], last[1]); m.of.push(OF.body, OF.body); if (fine) { const k = [last[0], last[1], now[0], now[1]].map((v) => { const b = m.mat.length; for (let c = 0; c < 3; c++) { m.pos.push(m.pos[v * 3 + c]!); m.nrm.push(-m.nrm[v * 3 + c]!); } m.uv.push(0, 0); m.mat.push(DM.crack); m.part.push(0); return b; }) as [number, number, number, number]; /* (and as whoever sits inside sees it) */ m.idx.push(k[0], k[1], k[2], k[2], k[1], k[3]); m.of.push(OF.body, OF.body); } } last = now; } };
  const hits = w.parts.screen === 2 ? 2 : 1, W = x1 - x0, Y = y1 - y0; for (let h = 0; h < hits; h++) {
    const cx = (x0 + x1) / 2 + (h ? -0.5 : 1) * w.star * W * 0.36, cy = y0 + Y * (h ? 0.62 : 0.4), r = (k: number, j = 0): number => noise(k * 1.73 + h * 9.1, j * 2.31 + w.star * 7, 3.7), rays = (fine ? 21 : 15) - h * 4, long = hits === 2 ? 0.95 : 0.62, angle = (k: number): number => ((k + 0.8 * (r(k) - 0.5)) / rays) * Math.PI * 2, bent = (k: number, s: number): [number, number] => { const a = angle(((k % rays) + rays) % rays) + 0.34 * (r(k, s * 4) - 0.5) * s, d = s * W * long; return [cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.62]; };
    for (let k = 0; k < rays; k++) { const far = 0.12 + 1.05 * r(k, 5) ** 1.6, n = fine ? 16 : 9; line(Array.from({ length: n + 1 }, (_, i) => bent(k, (i / n) * far)), (t) => 0.0036 * (1 - 0.65 * t)); }
    for (const [i, s] of [0.018, 0.035, 0.06, 0.1, 0.17].entries()) for (let k = 0; k < rays; k++) { if (r(k, 11 + i) > 0.78 - i * 0.11) continue; const a = bent(k, s * (0.9 + 0.2 * r(k, i))), c = bent(k + 1, s * (0.9 + 0.2 * r((k + 1) % rays, i))); if (Math.hypot(a[0] - c[0], a[1] - c[1]) < 0.5) line([a, [(a[0] + c[0]) / 2 + 0.006 * (r(k, 3) - 0.5), (a[1] + c[1]) / 2 + 0.006], c], () => 0.0026); }
  }
}

/** Where the wheels are now: a deep blow moves them, and a flat tyre lets its rim down. */
function wheels(p: Plan, w: Wreck, d: PartDef): { by: V3; flat: boolean } {
  const [x, , z] = d.pivot, front = z < (p.hull.zF + p.hull.zR) / 2, name = `tyre${front ? 'F' : 'R'}${x < 0 ? 'L' : 'R'}` as Part, flat = !!w.parts[name], l: Blow[] = w.blows, o: V = [0, 0, 0]; moved(l, p.hull, x, 0.4, z, o); const lim = (v: number): number => Math.max(-0.09, Math.min(0.09, v)); return { by: [lim(o[0] - x) * 0.7, flat ? -0.052 : 0, lim(o[2] - z)], flat };
}

export function shape(b: Base, w: Wreck, /** what comes off just now */ gone: readonly Part[], /** and how it hung there until now */ as: Partial<Record<Part, State>> = {}): Shape {
  const p = b.plan, H = p.hull, l = w.blows, layers = lays(b, w, as), pieces: Piece[] = [], first = b.fine ? 0 : 1, lost = new Set<number>(), whole = (of: number): boolean => !lost.has(of);
  for (const k in PART_OF) if (shown(w, PART_OF[k]!) === 3) lost.add(Number(k));
  const lods = b.lods.map((base, i) => {
    const level = i + first, m = copyOf(base), here = l.filter((q) => q.d > 0.01); for (const q of level < 3 ? insides(b, level > 1) : []) { const for_ = INSIDE[q.of[0]!]!; if (for_.some((k) => shown(w, k) > 0)) join(m, q); }
    if (level < 3) { refineNear(m, here, H, FOLD[level]!, Math.min(base.of.length * TIMES[level]!, base.of.length + MORE[level]!)); apart(m); }
    // which corner belongs to what: since they were taken apart there is one answer
    const of = new Int32Array(m.mat.length); for (let t = 0; t < m.of.length; t++) for (let k = 0; k < 3; k++) of[m.idx[t * 3 + k]!] = m.of[t]!;
    const moves = m.moves.map((d) => ({ ...d })), wheel = new Map<number, ReturnType<typeof wheels>>(); m.moves.forEach((d, k) => { if (d.kind !== 'wheel' && d.kind !== 'steer') return; const q = wheels(p, w, d); wheel.set(k + 1, q); moves[k]!.pivot = [d.pivot[0] + q.by[0], d.pivot[1] + q.by[1], d.pivot[2] + q.by[2]]; });
    for (let v = 0; v < m.mat.length; v++) { const q = wheel.get(m.part[v]!); if (!q) continue; const d = m.moves[m.part[v]! - 1]!, R = d.radius ?? 0.33, y = m.pos[v * 3 + 1]! - d.pivot[1], z = m.pos[v * 3 + 2]! - d.pivot[2], r = Math.hypot(y, z); let k = 1; if (q.flat && r > R * 0.72) { k = (r - 0.052 * smooth(R * 0.72, R, r)) / r; m.pos[v * 3]! += Math.sign(m.pos[v * 3]!) * 0.022 * Math.sin(Math.PI * smooth(R * 0.7, R, r)); } m.pos[v * 3]! += q.by[0]; m.pos[v * 3 + 1] = d.pivot[1] + y * k + q.by[1]; m.pos[v * 3 + 2] = d.pivot[2] + z * k + q.by[2]; }
    m.moves = moves; const still = (v: number): boolean => wheel.has(m.part[v]!);
    const { all } = around(here, p, w, b.lods[0]!.moves); bend(m, all, (v) => !still(v) && !layers[of[v]!]); for (const k in layers) bend(m, layers[k]!, (v) => of[v] === Number(k) && !still(v));
    // lamps: the lens is gone, what is left of the reflector hangs in the dark
    for (const k in LAMP_OF) { if (!w.parts[LAMP_OF[k]!]) continue; for (let t = 0; t < m.of.length; t++) { if (m.of[t] !== Number(k)) continue; const a = m.idx[t * 3]!; if (!isLamp(m.mat[a]!) && m.mat[a] !== VM.gap) continue; const n = noise(m.pos[a * 3]! * 23, m.pos[a * 3 + 1]! * 27, m.pos[a * 3 + 2]! * 23), to = n > 0.62 ? VM.lens : n > 0.5 && Number(k) >= OF.lampRL ? VM.red2 : DM.dark; for (let c = 0; c < 3; c++) { const v = m.idx[t * 3 + c]!, z = m.mat.length; m.pos.push(m.pos[v * 3]!, m.pos[v * 3 + 1]!, m.pos[v * 3 + 2]!); m.nrm.push(m.nrm[v * 3]!, m.nrm[v * 3 + 1]!, m.nrm[v * 3 + 2]!); m.uv.push(0, 0); m.mat.push(to); m.part.push(0); m.idx[t * 3 + c] = z; } } }
    // panes: side windows and the one behind fall out as crumbs, the windscreen holds together
    const out = new Set<number>(), split = new Set<number>(); for (const k of panesOut(p, w)) out.add(OF.PANE + k); p.panes.forEach((q, k) => { if (q.kind === 'screen' && w.parts.screen) split.add(OF.PANE + k); });
    if (out.size) for (let t = 0; t < m.of.length; t++) if (out.has(m.of[t]!)) for (let c = 0; c < 3; c++) { const v = m.idx[t * 3 + c]!; m.mat[v] = m.mat[v] === VM.cabin ? VM.doorway : DM.dark; }
    if (split.size && level < 2) cracks(m, split, w, level === 0);
    for (const k in layers) if (level < 2) backed(m, Number(k), () => (Number(k) === OF.hood || Number(k) === OF.trunk ? DM.inner : DM.dark)); if (level === 1) for (const part of gone) { const q = piece(m, part, H); if (q) pieces.push(q); }
    return geoOf(m, whole);
  });
  return { lods, pieces };
}

/** Something that has come off, around its own middle, with a back side. */
function piece(m: Mesh, part: Part, _: Hull): Piece | null {
  const of = Number(Object.keys(PART_OF).find((k) => PART_OF[Number(k)] === part)); if (!of) return null; const c: Mesh = copyOf(m); if (!c.of.includes(of)) return null; backed(c, of, () => (part === 'hood' || part === 'trunk' ? DM.inner : DM.dark)); c.moves = []; c.part.fill(0);
  const g = geoOf(c, (o) => o === of), { min, max } = g.bounds(), at = [0, 1, 2].map((k) => (min[k]! + max[k]!) / 2) as V3; const P = g.pos; for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) P[i + k]! -= at[k]!; return { part, geo: g, at, half: [0, 1, 2].map((k) => (max[k]! - min[k]!) / 2) as V3 };
}
