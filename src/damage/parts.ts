/** What the triangles of a finished vehicle belong to, and what is behind them: found out from the outlines its body was made with (kit/body.ts) and from where its lamps, panes and wheels are. */
import { Geo, type PartDef, type V2, type V3 } from '../core/geo.ts';
import { materialTable } from '../core/materials.ts';
import { assembled, type ModelId } from '../models/vehicles/index.ts';
import { buildFinest } from '../models/vehicles/finest.ts';
import { built, type Lid } from '../models/vehicles/kit/body.ts';
import { FM, VM } from '../models/vehicles/kit/mats.ts';
import { apart, cut, type Hull, type Mesh, meshOf } from './crush.ts';
import { DM } from './mats.ts';

/** What a triangle belongs to. From PANE on: a pane, by its number. */
export const OF = { body: 0, bumperF: 1, bumperR: 2, hood: 3, trunk: 4, mirrorL: 5, mirrorR: 6, lampFL: 7, lampFR: 8, lampRL: 9, lampRR: 10, /** only there when something else is gone */ frontIn: 11, hoodIn: 12, trunkIn: 13, rearIn: 14, PANE: 20 } as const;
export interface Pane { kind: 'screen' | 'back' | 'side'; at: V3 }
/** Half the width of a lid over z, and its lower edge on the nose or tail over x. */
interface Cover { top: V2[]; face: V2[]; /** where it is hinged, and how far that line bows with x² */ end: number; bow: number }
export interface Plan {
  hull: Hull; /** Upper edges of the bumpers. */ yF: number; yR: number; hood?: Cover; trunk?: Cover; /** Between the lamps the bumper reaches up to the hood: inner edges of the lamps. */ inF: number;
  /** The outline from above: z of nose and tail over x, half width over z. */ nose: number[]; rear: number[]; half: number[]; low: number;
  mirrors: Partial<Record<'L' | 'R', { at: V3; /** outside of this, above this */ from: number; above: number }>>; panes: Pane[]; /** without an engine in front */ quiet: boolean; ends: boolean;
}
export interface Base { id: ModelId; plan: Plan; /** (Finest,) near, middle, far. */ lods: Mesh[]; fine: boolean; /** Height of the lids above the road over z, in the middle and at their sides, see `lidAt`. */ lid: number[]; rim: number[] }

const STEP = 0.05, N = 60, lerp = (l: number[], x: number, from: number): number => { const t = Math.max(0, Math.min(N - 1.001, (x - from) / STEP)), i = Math.floor(t); return l[i]! + (l[i + 1]! - l[i]!) * (t - i); };
const along = (l: V2[], x: number, k: 0 | 1): number => { const o = 1 - k; if (x <= l[0]![k]) return l[0]![o]!; for (let i = 1; i < l.length; i++) if (x <= l[i]![k]) { const a = l[i - 1]!, b = l[i]!; return a[o]! + ((b[o]! - a[o]!) * (x - a[k]!)) / (b[k]! - a[k]! || 1); } return l[l.length - 1]![o]!; };
export const noseAt = (p: Plan, x: number): number => lerp(p.nose, Math.abs(x), 0), tailAt = (p: Plan, x: number): number => lerp(p.rear, Math.abs(x), 0);
const HALF0 = -N * STEP; const HN = 2 * N;
export const halfAt = (p: Plan, z: number): number => { const t = Math.max(0, Math.min(HN - 1.001, (z - HALF0) / STEP)), i = Math.floor(t); return p.half[i]! + (p.half[i + 1]! - p.half[i]!) * (t - i); };

const LAMPS = new Set<number>([VM.housing, VM.lens, VM.head, VM.red2, VM.tail, VM.stop, VM.back, VM.blinkL, VM.blinkR, FM.tail, FM.stop, FM.back, FM.head, FM.blinkL, FM.blinkR, FM.red, FM.clear, FM.amber]);
export const isLamp = (m: number): boolean => LAMPS.has(m);
/** Without a motor under the hood. */ const QUIET = new Set(['electric', 'crossover', 'fastback', 'supercar', 'purrari']);
/** Bumpers and lids come off only of what is built like a car. */ const CARS = new Set(['sedan', 'hatch', 'suv', 'taxi', 'pickup', 'van', 'police', 'electric', 'crossover', 'fastback', 'supercar', 'purrari', 'supergt', 'chauffeur', 'tallhatch', 'tallhatch_clad']);

const mid = (m: Mesh, t: number, out: V3): V3 => { const a = m.idx[t * 3]! * 3, b = m.idx[t * 3 + 1]! * 3, c = m.idx[t * 3 + 2]! * 3; for (let k = 0; k < 3; k++) out[k] = (m.pos[a + k]! + m.pos[b + k]! + m.pos[c + k]!) / 3; return out; };
const way = (m: Mesh, t: number, k: number): number => (m.nrm[m.idx[t * 3]! * 3 + k]! + m.nrm[m.idx[t * 3 + 1]! * 3 + k]! + m.nrm[m.idx[t * 3 + 2]! * 3 + k]!) / 3;

function planOf(id: ModelId, g: Mesh, parts: PartDef[]): Plan {
  const T = materialTable(), n = g.of.length, q: V3 = [0, 0, 0], wheels = parts.filter((p) => p.kind === 'wheel' || p.kind === 'steer'), zs = wheels.map((p) => p.pivot[2]), zF = zs.length ? Math.min(...zs) : -1.4, zR = zs.length ? Math.max(...zs) : 1.4, r = wheels[0]?.radius ?? 0.33;
  const nose = new Array<number>(N).fill(9), rear = new Array<number>(N).fill(-9), half = new Array<number>(HN).fill(0); let low = 9, hw = 0, hl = 0;
  const solid = (v: number): boolean => { const d = T[g.mat[v]!]!; return !!d.body || g.mat[v] === VM.trim || g.mat[v] === VM.gloss; };
  // the outline at the height of the bumpers; every edge leaves its mark on all steps that it crosses
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    const a = g.idx[t * 3 + k]!, b = g.idx[t * 3 + ((k + 1) % 3)]!; if (g.part[a] || !solid(a)) continue; const m = Math.max(1, Math.ceil(Math.hypot(g.pos[a * 3]! - g.pos[b * 3]!, g.pos[a * 3 + 2]! - g.pos[b * 3 + 2]!) / (STEP * 0.5)));
    for (let s = 0; s <= m; s++) { const [x, y, z] = [0, 1, 2].map((c) => g.pos[a * 3 + c]! + ((g.pos[b * 3 + c]! - g.pos[a * 3 + c]!) * s) / m) as V3; if (y > 0.98 || y < 0.12) continue; const X = Math.abs(x), i = Math.min(N - 1, Math.round(X / STEP)), j = Math.round((z - HALF0) / STEP); if (z < nose[i]!) nose[i] = z; if (z > rear[i]!) rear[i] = z; if (j >= 0 && j < HN && X > half[j]!) half[j] = X; if (y < low) low = y; }
  }
  for (let i = 0; i < HN; i++) if (HALF0 + i * STEP > zF + 0.6 && HALF0 + i * STEP < zR - 0.6) hw = Math.max(hw, half[i]!); hw ||= Math.max(...half);
  for (let i = 1; i < N; i++) { if (nose[i]! > 8) nose[i] = nose[i - 1]!; if (rear[i]! < -8) rear[i] = rear[i - 1]!; } hl = Math.max(-nose[0]!, rear[0]!);
  // lamps in front: what lies around the middle of the head lamps
  const box = (mats: number[], end: 1 | -1): { lo: number; hi: number; in: number } | null => {
    let x = 0, y = 0, k = 0; for (let t = 0; t < n; t++) if (mats.includes(g.mat[g.idx[t * 3]!]!)) { mid(g, t, q); if (q[2] * end > hl * 0.5 && Math.abs(q[0]) > 0.3 && q[1] < 1.6) { x += Math.abs(q[0]); y += q[1]; k++; } } if (!k) return null; x /= k; y /= k; let lo = y, hi = y, in_ = x;
    for (let t = 0; t < n; t++) if (LAMPS.has(g.mat[g.idx[t * 3]!]!)) { mid(g, t, q); if (q[2] * end < hl * 0.45 || Math.abs(q[1] - y) > 0.2 || Math.abs(Math.abs(q[0]) - x) > 0.42 || Math.abs(q[0]) < 0.2) continue; for (let c = 0; c < 3; c++) { const v = g.idx[t * 3 + c]! * 3, Y = g.pos[v + 1]!; if (Math.abs(Y - y) > 0.24) continue; lo = Math.min(lo, Y); hi = Math.max(hi, Y); in_ = Math.min(in_, Math.abs(g.pos[v]!)); } } return { lo, hi, in: in_ };
  };
  const F = box([VM.head, FM.head], -1), R = box([VM.tail, FM.tail], 1), seen = built[0], look = CARS.has(id) ? seen?.look : undefined, bent = seen?.bent ?? ((p: V3): V3 => p);
  const cover = (l: Lid, end: number, bow: number): Cover => ({ top: l.top.map(([x, z]) => { const p = bent([x, 1, z]); return [p[0], p[2]] as V2; }), face: l.face.map(([x, y]) => { const p = bent([x, y, 0]); return [p[0], p[1]] as V2; }), end: bent([0, 1, end])[2], bow });
  const sc = look?.screen, hood = look?.hood && cover(look.hood, sc ? sc.z0 - sc.cowl : look.hood.top[look.hood.top.length - 1]![1], sc ? look.def.screen.bow : 0), trunk = look?.trunk && cover(look.trunk, look.trunk.top[look.trunk.top.length - 1]![1], 0);
  const yF = Math.min((F?.lo ?? 0.62) - 0.012, (hood ? along(hood.face, 0.6, 0) : 9) - 0.02), yR = Math.min((R?.lo ?? 0.62) - 0.012, (trunk?.face[0]![1] ?? 9) - 0.015, trunk ? 9 : low + 0.55);
  const p: Plan = { hull: { hw, hl, mid: 0.8, zF, zR, arch: r + 0.05 }, yF, yR, hood, trunk, inF: (F?.in ?? 0.45) - 0.015, nose, rear, half, low, mirrors: {}, panes: [], quiet: QUIET.has(id), ends: CARS.has(id) };
  p.hull.mid = hood ? along(hood.face, 0, 0) + 0.12 : 0.95;
  // mirrors: around their glass, from just outside the side windows
  for (const s of ['L', 'R'] as const) {
    const o = s === 'L' ? -1 : 1, c: V3 = [0, 0, 0]; let k = 0, from = 0, above = 9; for (let t = 0; t < n; t++) if (g.mat[g.idx[t * 3]!]! === VM.mirror && mid(g, t, q)[0] * o > 0) { for (let i = 0; i < 3; i++) c[i]! += q[i]!; k++; } if (!k) continue; for (let i = 0; i < 3; i++) c[i]! /= k;
    for (let v = 0; v < g.mat.length; v++) { const m = g.mat[v]!; if ((m === VM.glass || m === VM.cabin) && g.pos[v * 3]! * o > 0 && Math.abs(g.pos[v * 3 + 2]! - c[2]) < 0.35 && Math.abs(g.pos[v * 3 + 1]! - c[1]) < 0.16) { from = Math.max(from, Math.abs(g.pos[v * 3]!)); above = Math.min(above, g.pos[v * 3 + 1]!); } } p.mirrors[s] = { at: c, from: Math.max(from + 0.035, Math.abs(c[0]) - 0.17), above: Math.min(above, c[1]) + 0.02 };
  }
  return p;
}

/** z up to which the hood reaches ahead of the screen, or from which on the boot lid lies behind it. */ const edge = (c: Cover, x: number): number => c.end + c.bow * x * x;
export function inHood(p: Plan, x: number, y: number, z: number): boolean { const h = p.hood; if (!h) return false; const X = Math.abs(x), z0 = h.top[0]![1]; if (z > edge(h, x) || y < along(h.face, X, 0) - 0.004) return false; const l = h.face[h.face.length - 1]![0], wide = z > z0 ? along(h.top, z, 1) : l + (h.top[0]![0] - l) * Math.max(0, 1 - (z0 - z) / 0.25); return X < wide; }
export function inTrunk(p: Plan, x: number, y: number, z: number): boolean { const h = p.trunk; if (!h) return false; const X = Math.abs(x), z0 = h.top[0]![1], s = [...h.top].reverse(); if (z < h.end || y < along(h.face, X, 0) - 0.004) return false; const l = h.face[h.face.length - 1]![0], wide = z < z0 ? along(s, z, 1) : Math.min(l + 0.03, y > h.face[h.face.length - 1]![1] ? 9 : sideOf(h.face, y)); return X < wide; }
/** How wide a lid is at a height on the tail. */
function sideOf(face: V2[], y: number): number { let w = 0; for (let i = 1; i < face.length; i++) { const a = face[i - 1]!, b = face[i]!; if (y >= a[1]! - 0.004 && a[1]! <= b[1]!) w = Math.max(w, y >= b[1]! ? b[0]! : a[0]! + ((b[0]! - a[0]!) * Math.max(0, y - a[1]!)) / (b[1]! - a[1]! || 1)); } return w; }

/** Says for every triangle what it belongs to, and cuts where bumpers end and no joint is modelled. */
function sort(m: Mesh, p: Plan, first: boolean): void {
  const { zF, zR, hl } = p.hull, front = (x: number, _: number, z: number): boolean => z < zF && (halfAt(p, z) - Math.abs(x) < 0.12 || z - noseAt(p, x) < 0.2), back = (x: number, _: number, z: number): boolean => z > zR && (halfAt(p, z) - Math.abs(x) < 0.12 || tailAt(p, x) - z < 0.16), tall = p.hood && along(p.hood.face, 0, 0) - p.yF < 0.26;
  if (p.ends) { cut(m, (_, y) => y - p.yF, front); cut(m, (_, y) => y - p.yR, back); /* underneath it ends in a clean line too */ cut(m, (x, _, z) => tailAt(p, x) - z - 0.16, (x, y, z) => z > zR && y < p.yR && halfAt(p, z) - Math.abs(x) > 0.1); cut(m, (x, _, z) => z - noseAt(p, x) - 0.2, (x, y, z) => z < zF && y < p.yF && halfAt(p, z) - Math.abs(x) > 0.1); if (tall) for (const s of [-1, 1]) cut(m, (x) => x - s * p.inF, (x, y, z) => front(x, y, z) && y > p.yF - 0.01 && y < p.yF + 0.3); }
  // where the joint of a lid ends short of the screen, it goes on straight
  for (const [c, dir] of [[p.hood, -1], [p.trunk, 1]] as const) if (c) { const [x0, z0] = c.top[c.top.length - 1]!, by = (x: number, y: number, z: number): boolean => y > p.yF && Math.abs(z - c.end) < Math.abs(c.end - z0) + 0.3 && y < p.hull.mid + 0.45; cut(m, (x, _, z) => z - edge(c, x), (x, y, z) => by(x, y, z) && Math.abs(x) < x0 + 0.02); for (const s of [-1, 1]) cut(m, (x) => x - s * x0, (x, y, z) => by(x, y, z) && (z - z0) * -dir > -0.01 && (z - edge(c, x)) * dir > -0.01); }
  const q: V3 = [0, 0, 0], glass: number[] = [];
  for (let t = 0; t < m.of.length; t++) {
    const v = m.idx[t * 3]!, mat = m.mat[v]!; mid(m, t, q); const [x, y, z] = q, X = Math.abs(x); if (m.part[v]) continue; let of: number = OF.body;
    if (mat === VM.cabin || mat === VM.glass) { glass.push(t); continue; }
    const L = p.mirrors[x < 0 ? 'L' : 'R']; if (L && X > L.from && (y > L.above || X > halfAt(p, z) + 0.012) && Math.abs(z - L.at[2]) < 0.34 && Math.abs(y - L.at[1]) < 0.26) of = x < 0 ? OF.mirrorL : OF.mirrorR;
    else if (p.ends && z < zF && z - noseAt(p, x) < 1.2 && y < (tall && X < p.inF ? 9 : p.yF) && !inHood(p, x, y, z) && y < p.hull.mid + 0.02 && way(m, t, 1) > -0.8 && way(m, t, 1) < 0.92 && front(x, y, z) && !(z > noseAt(p, x) + 0.05 && way(m, t, 2) > 0.5)) of = OF.bumperF;
    else if (p.ends && z > zR && y < p.yR && way(m, t, 1) > -0.8 && back(x, y, z) && !(z < tailAt(p, x) - 0.05 && way(m, t, 2) < -0.5)) of = OF.bumperR;
    else if (LAMPS.has(mat) && Math.abs(z) > hl * 0.5 && y < 1.7) of = z < 0 ? (x < 0 ? OF.lampFL : OF.lampFR) : x < 0 ? OF.lampRL : OF.lampRR;
    if (of === OF.body && mat !== VM.seam && inHood(p, x, y, z)) of = OF.hood; else if ((of === OF.body || (of >= OF.lampRL && of <= OF.lampRR)) && mat !== VM.seam && inTrunk(p, x, y, z)) of = OF.trunk;
    m.of[t] = of;
  }
  // panes: glass that hangs together
  if (first) {
    const key = (v: number): string => `${Math.round(m.pos[v * 3]! * 500)},${Math.round(m.pos[v * 3 + 1]! * 500)},${Math.round(m.pos[v * 3 + 2]! * 500)}`, up = new Map<string, string>(), find = (a: string): string => { while (up.get(a) !== a) { up.set(a, up.get(up.get(a)!)!); a = up.get(a)!; } return a; };
    for (const t of glass) for (let k = 0; k < 3; k++) { const a = key(m.idx[t * 3 + k]!), b = key(m.idx[t * 3 + ((k + 1) % 3)]!); if (!up.has(a)) up.set(a, a); if (!up.has(b)) up.set(b, b); up.set(find(a), find(b)); }
    const S = new Map<string, { n: number; c: V3; w: V3 }>(); for (const t of glass) { const r = find(key(m.idx[t * 3]!)), s = S.get(r) ?? { n: 0, c: [0, 0, 0] as V3, w: [0, 0, 0] as V3 }; S.set(r, s); mid(m, t, q); s.n++; for (let k = 0; k < 3; k++) { s.c[k]! += q[k]!; s.w[k]! += way(m, t, k); } }
    for (const s of S.values()) { for (let k = 0; k < 3; k++) { s.c[k]! /= s.n; s.w[k]! /= s.n; } p.panes.push({ kind: Math.abs(s.w[0]!) > 0.6 ? 'side' : s.w[2]! < 0 ? 'screen' : 'back', at: s.c }); }
  }
  for (const t of glass) { mid(m, t, q); const side = Math.abs(way(m, t, 0)) > 0.6, ahead = way(m, t, 2) < 0; let best = -1, bd = 9e9; p.panes.forEach((a, k) => { if ((a.kind === 'side') !== side || (!side && (a.kind === 'screen') !== ahead)) return; const d = (a.at[0] - q[0]) ** 2 + (a.at[1] - q[1]) ** 2 + (a.at[2] - q[2]) ** 2; if (d < bd) { bd = d; best = k; } }); m.of[t] = best < 0 ? OF.body : OF.PANE + best; }
  apart(m);
}

export function baseOf(id: ModelId, fine: boolean): Base {
  built.length = 0; const near = fine ? buildFinest(id) : assembled(id, 0), a = meshOf(near), plan = planOf(id, a, near.parts); sort(a, plan, true); const lods = [a]; if (fine) { const o = meshOf(assembled(id, 0)); sort(o, plan, false); lods.push(o); }
  for (const l of [1, 2]) { const o = meshOf(assembled(id, l)); sort(o, plan, false); lods.push(o); } 
  // the height of hood and boot lid near the middle
  const lid = new Array<number>(HN).fill(0), rim = new Array<number>(HN).fill(9); for (let t = 0; t < a.of.length; t++) if (a.of[t] === OF.hood || a.of[t] === OF.trunk) for (let k = 0; k < 3; k++) { const u = a.idx[t * 3 + k]! * 3, v = a.idx[t * 3 + ((k + 1) % 3)]! * 3; for (let s = 0; s <= 8; s++) { const x = a.pos[u]! + ((a.pos[v]! - a.pos[u]!) * s) / 8; const Z = a.pos[u + 2]! + ((a.pos[v + 2]! - a.pos[u + 2]!) * s) / 8, j = Math.round((Z - HALF0) / STEP), y = a.pos[u + 1]! + ((a.pos[v + 1]! - a.pos[u + 1]!) * s) / 8; if (j < 0 || j >= HN) continue; if (Math.abs(x) < 0.35 && y > lid[j]!) lid[j] = y; const c = a.of[t] === OF.hood ? plan.hood! : plan.trunk!; if (Math.abs(x) > along(c.top[0]![1] < c.top[c.top.length - 1]![1] ? c.top : [...c.top].reverse(), Z, 1) - 0.09 && y < rim[j]!) rim[j] = y; } }
  return { id, plan, lods, fine, lid, rim };
}
/** Height of the hood or the boot lid at z, 0 where there is neither. */
export const lidAt = (b: Base, z: number): number => { const j = Math.max(0, Math.min(HN - 1, Math.round((z - HALF0) / STEP))); return b.lid[j] || b.lid[j - 1] || b.lid[j + 1] || b.lid[j - 2] || b.lid[j + 2] || 0; };
/** The same at its sides. */
export const rimAt = (b: Base, z: number): number => { const j = Math.max(0, Math.min(HN - 1, Math.round((z - HALF0) / STEP))), y = Math.min(...[-1, 0, 1].map((d) => b.rim[j + d] ?? 9)), c = lidAt(b, z); return y > 8 ? c - 0.06 : Math.max(y, c - 0.16); };
