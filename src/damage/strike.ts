/** What a blow does to a vehicle: how deep it goes, and what breaks. The same blow on the same vehicle always does the same. */
import { DIMS } from '../sim/types.ts';
import { depth, type Blow, type Part, press, type State, STIFF, type Wreck } from './blow.ts';
import { felt, type Hull, moved, type V } from './crush.ts';
import type { Break } from '../drive/hurt.ts';
import { type Base, halfAt, noseAt, OF, type Plan, tailAt } from './parts.ts';

/** A hit, in the coordinates of the model. */
export interface Hit { x: number; z: number; nx: number; nz: number; /** kJ that this vehicle has to swallow */ e: number; /** m/s at which they met */ v: number; /** Half the width that touches, middle and half height of what has hit it. */ w: number; y: number; h: number; /** how much stiffer than a car this vehicle is */ stiff: number; seed: number }
/** What has been hit, in the world. */
export interface Crash {
  id: number; type: number; /** The middle of its model, and where it looks. */ x: number; z: number; yaw: number;
  /** Middle of the place, the way into the vehicle, and how far to both sides along (-nz, nx) it is touched, metres. */ px: number; pz: number; nx: number; nz: number; lo: number; hi: number;
  /** kJ that it has to swallow; m/s at which they met; middle and half height of what has hit it. */ e: number; v: number; y: number; h: number;
}
/** The same in the coordinates of the model, and only as wide as the vehicle is. */
export function hitOf(q: Crash, seed: number): Hit {
  const s = Math.sin(q.yaw), k = Math.cos(q.yaw), dx = q.px - q.x, dz = q.pz - q.z, D = DIMS[q.type]!, hw = D.width / 2, hl = D.length / 2, nx = k * q.nx - s * q.nz, nz = s * q.nx + k * q.nz, x = k * dx - s * dz, z = s * dx + k * dz, ends = Math.abs(nz) > 0.7, most = ends ? hw : hl, lim = (v: number): number => Math.max(-most, Math.min(most, v));
  let a = ends ? x - nz * q.lo : z + nx * q.lo, b = ends ? x - nz * q.hi : z + nx * q.hi; if (a > b) [a, b] = [b, a]; a = lim(a); b = lim(b);
  // something straight that is met at an angle only gets hold of the corner
  const slope = ends ? Math.abs(nx) / Math.abs(nz) : Math.abs(nz) / Math.max(1e-3, Math.abs(nx)), reach = 2 * (0.17 / Math.max(0.03, slope) + 0.12); if (b - a > reach) { const side = ends ? -Math.sign(nx) || 1 : -Math.sign(nz) || 1; if (side > 0) a = b - reach; else b = a + reach; }
  const mid = (a + b) / 2; return { x: ends ? mid : x, z: ends ? z : mid, nx, nz, e: q.e, v: q.v, w: Math.max(0.14, (b - a) / 2), y: q.y, h: q.h, stiff: STIFF[q.type] ?? 1, seed };
}
/** Something has broken: what one hears, how hard (0..1), where. `gone`: it flies off and is a thing of its own from now on. */
export interface Snap { part: Part | 'pane' | 'panel'; kind: Break; hard: number; x: number; y: number; z: number; gone: boolean }

/** Deepest that a body gives way, metres: the cabin stays whole. */ const FRONT = 0.7, REAR = 0.58, SIDE = 0.3;
/** Sides are softer than what is built to take a crash, and the back a little. */ const SOFT_SIDE = 0.45, SOFT_REAR = 0.8;

/** Which panes are out: tempered glass goes all at once when the door around it bends. */
export function out(p: Plan, w: Wreck): number[] { const l: number[] = []; p.panes.forEach((q, k) => { if (q.kind === 'side' ? felt(w.blows, Math.sign(q.at[0]) * halfAt(p, q.at[2]), q.at[2], true) > 0.13 : q.kind === 'back' && !!w.parts.back) l.push(k); }); return l; }
const lampAt = (b: Base, of: number): V | null => { const m = b.lods[0]!; let x = 0, y = 0, z = 0, n = 0; for (let t = 0; t < m.of.length; t++) if (m.of[t] === of) { const v = m.idx[t * 3]! * 3; x += m.pos[v]!; y += m.pos[v + 1]!; z += m.pos[v + 2]!; n++; } return n ? [x / n, y / n, z / n] : null; };
/** Where the lamps are, right side first; for whoever wants to know which of them still shine. */
export function lampsOf(b: Base): Partial<Record<Part, V>> { const r: Partial<Record<Part, V>> = {}; for (const [k, of] of [['lampFL', OF.lampFL], ['lampFR', OF.lampFR], ['lampRL', OF.lampRL], ['lampRR', OF.lampRR]] as const) { const q = lampAt(b, of); if (q) r[k] = q; } return r; }
const shift = (l: readonly Blow[], H: Hull, q: V): number => { const o: V = [0, 0, 0]; moved(l, H, q[0], q[1], q[2], o); return Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]); };

export function strike(b: Base, w: Wreck, hits: readonly Hit[]): Snap[] {
  const p = b.plan, H = p.hull, snaps: Snap[] = [], had = new Set(out(p, w)), S = w.parts, say = (part: Snap['part'], kind: Break, hard: number, at: readonly number[], gone = false): void => { snaps.push({ part, kind, hard: Math.min(1, Math.max(0.15, hard)), x: at[0]!, y: at[1]!, z: at[2]!, gone }); };
  const set = (k: Part, s: State): boolean => { if ((S[k] ?? 0) >= s) return false; S[k] = s; return true; };
  /** A bumper neither falls off nor hangs down while it is squeezed. */ const keep = (k: Part, was: State): void => { (w.held ??= {})[k] ??= was; };
  for (const hit of hits) {
    const ends = Math.abs(hit.nz) > 0.7, front = ends && hit.nz > 0, rear = ends && !front, most = front ? Math.min(FRONT, 0.78 * (H.zF - p.nose[0]!)) : rear ? Math.min(REAR, 0.7 * (p.rear[0]! - H.zR)) : SIDE * Math.min(1.2, H.hw / 0.92), loud = hit.v / 16;
    const d = Math.min(most, depth(hit.e, 2 * hit.w, hit.stiff * (ends ? (rear ? SOFT_REAR : 1) : SOFT_SIDE))); let { x, z } = hit; const w0 = Math.min(hit.w, ends ? H.hw : H.hl);
    // the outline bulges: whatever flat thing comes along meets its foremost point first
    if (ends) { x = Math.max(-H.hw, Math.min(H.hw, x)); let far = front ? 9 : -9; for (let i = -4; i <= 4; i++) { const X = x + (w0 * i) / 4; if (Math.abs(X) > H.hw - 0.04) continue; far = front ? Math.min(far, noseAt(p, X)) : Math.max(far, tailAt(p, X)); } if (Math.abs(far) < 8) z = far; } else { let far = 0; for (let i = -4; i <= 4; i++) far = Math.max(far, halfAt(p, z + (w0 * i) / 4)); x = Math.sign(x || -hit.nx) * (far || H.hw); }
    // mirrors go at a touch
    for (const s of ['L', 'R'] as const) { const q = p.mirrors[s], o = s === 'L' ? -1 : 1; if (q && !ends && o * hit.nx < 0 && Math.abs(z - q.at[2]) < hit.w + 0.22 && (hit.y + hit.h > q.at[1] - 0.12 || d > 0.14) && hit.v > 0.9 && set(`mirror${s}`, 3)) say(`mirror${s}`, 'plastic', 0.3 + loud * 0.5, q.at, true); }
    if (d < 0.012) continue; const before = Math.max(0, ...w.blows.filter((q) => q.nx * hit.nx + q.nz * hit.nz > 0.7).map((q) => q.d)), o = press(w.blows, { x, z, nx: hit.nx, nz: hit.nz, d, w: w0, y: hit.y, h: hit.h, seed: hit.seed }, most), l = w.blows, at = [x, hit.y, z], side: State = x + (hit.seed - 0.5) * 0.3 < 0 ? 1 : 2;
    say('panel', 'crunch', d * 2.2, at);
    if (p.ends && ends) {
      const [bumper, lid, has] = front ? (['bumperF', 'hood', !!p.hood] as const) : (['bumperR', 'trunk', !!p.trunk] as const), was = S[bumper] ?? 0, bent = S[lid] ?? 0;
      if (o.d > (front ? 0.36 : 0.34) || (was && was < 3 && d > 0.1)) { if (set(bumper, 3)) { keep(bumper, was); say(bumper, 'crack', 0.4 + loud * 0.6, at); } } else if (o.d > 0.15 && !was) { S[bumper] = side; keep(bumper, 0); say(bumper, 'crack', 0.3 + loud * 0.5, at); }
      if (has) { if (bent && ((d > 0.26 && before > 0.22) || o.d >= most - 0.005) && set(lid, 3)) say(lid, 'metalpart', 0.5 + loud * 0.5, [0, H.mid, z * 0.7], true); else if (!bent && o.d > (front ? 0.2 : 0.16)) { S[lid] = 1; say(lid, 'crunch', o.d * 2, [0, H.mid, z * 0.8]); } }
    }
    if (front && o.d > 0.24) { if (!S.screen) w.star = Math.max(-0.9, Math.min(0.9, x * 0.7 + (hit.seed - 0.5) * 0.9)); if (set('screen', o.d > 0.46 ? 2 : 1)) say('screen', 'crack', 0.4 + o.d, [w.star * 0.5, H.mid + 0.4, H.zF + 0.6]); }
    if (!ends && o.d > 0.2 && z < (H.zF + H.zR) / 2 - 0.2) { if (!S.screen) w.star = Math.sign(x) * 0.8; if (set('screen', 1)) say('screen', 'crack', 0.5, [x * 0.6, H.mid + 0.4, H.zF + 0.6]); }
    if (rear && o.d > 0.28 && p.panes.some((q) => q.kind === 'back') && set('back', 1)) say('back', 'glass', 0.5 + o.d, p.panes.find((q) => q.kind === 'back')!.at);
    for (const [k, q] of Object.entries(lampsOf(b)) as [Part, V][]) if (!S[k] && shift(l, H, q) > 0.05) { S[k] = 1; say(k, 'lamp', 0.35 + loud * 0.5, q); }
    for (const [k, X, Z] of [['tyreFL', -H.hw, H.zF], ['tyreFR', H.hw, H.zF], ['tyreRL', -H.hw, H.zR], ['tyreRR', H.hw, H.zR]] as const) if (p.ends && !S[k] && (shift(l, H, [X * 0.9, 0.35, Z]) > 0.13 || (!ends && X * hit.nx < 0 && Math.abs(z - Z) < w0 + 0.1 && o.d > 0.17))) { S[k] = 1; say(k, 'burst', 0.8, [X, 0.3, Z]); }
    for (const k of out(p, w)) if (!had.has(k) && p.panes[k]!.kind === 'side') { had.add(k); say('pane', 'glass', 0.45 + loud * 0.4, p.panes[k]!.at); }
  }
  return snaps;
}
/** There is room again: lets go of what was only held by what pressed on it. Returns what comes off now, and what one has seen of it until then. */
export function free(w: Wreck, parts: readonly Part[]): Partial<Record<Part, State>> {
  const off: Partial<Record<Part, State>> = {}, H = w.held; if (!H) return off; for (const k of parts) { const as = H[k]; if (as === undefined) continue; delete H[k]; if (w.parts[k] === 3) off[k] = as; } if (!Object.keys(H).length) delete w.held; return off;
}
