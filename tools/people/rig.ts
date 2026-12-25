/**
 * The crowd skeleton: 80 Biped bones folded into 36.
 *
 * Biped's scene hierarchy is not its real articulation (thighs hang off the spine, clavicles off the neck). Measured over the
 * mocap, spine is rigid to the root, clavicles to Spine2 and thighs to the pelvis, so with the parents below every offset
 * is constant and rotations alone reproduce the source exactly. Node 0 (root) only steers; it carries no skin.
 */
import type { RawAvatar } from './fbx.ts';
import { type Q4, type V3, add, cross, dot, len, mul, norm, qinv, qmean, qmul, qrot, sub } from './math.ts';

interface NodeDef { name: string; parent: string; /** source bones whose orientation drives this one */ from: string[] }

const side = (s: 'L' | 'R'): NodeDef[] => [
  { name: `clavicle${s}`, parent: 'spine2', from: [`${s}_Clavicle`] },
  { name: `upperArm${s}`, parent: `clavicle${s}`, from: [`${s}_UpperArm`] },
  { name: `forearm${s}`, parent: `upperArm${s}`, from: [`${s}_Forearm`] },
  { name: `hand${s}`, parent: `forearm${s}`, from: [`${s}_Hand`] },
  { name: `thumb${s}`, parent: `hand${s}`, from: [`${s}_Finger0`] },
  { name: `thumbTip${s}`, parent: `thumb${s}`, from: [`${s}_Finger01`] },
  { name: `index${s}`, parent: `hand${s}`, from: [`${s}_Finger1`] },
  { name: `indexTip${s}`, parent: `index${s}`, from: [`${s}_Finger11`] },
  { name: `fingers${s}`, parent: `hand${s}`, from: [`${s}_Finger2`, `${s}_Finger3`, `${s}_Finger4`] },
  { name: `fingersTip${s}`, parent: `fingers${s}`, from: [`${s}_Finger21`, `${s}_Finger31`, `${s}_Finger41`] },
];
const leg = (s: 'L' | 'R'): NodeDef[] => [
  { name: `thigh${s}`, parent: 'pelvis', from: [`${s}_Thigh`] },
  { name: `calf${s}`, parent: `thigh${s}`, from: [`${s}_Calf`] },
  { name: `foot${s}`, parent: `calf${s}`, from: [`${s}_Foot`] },
  { name: `toe${s}`, parent: `foot${s}`, from: [`${s}_Toe0`] },
];

export const NODES: NodeDef[] = [
  { name: 'root', parent: '', from: ['Root'] },
  { name: 'pelvis', parent: 'root', from: ['Pelvis'] },
  { name: 'spine', parent: 'root', from: ['Spine'] },
  { name: 'spine1', parent: 'spine', from: ['Spine1'] },
  { name: 'spine2', parent: 'spine1', from: ['Spine2'] },
  { name: 'neck', parent: 'spine2', from: ['Neck'] },
  { name: 'head', parent: 'neck', from: ['Head'] },
  { name: 'jaw', parent: 'head', from: ['MJaw'] },
  ...side('L'), ...side('R'), ...leg('L'), ...leg('R'),
  { name: 'phone', parent: 'handR', from: [] },
];
export const N = Object.fromEntries(NODES.map((n, i) => [n.name, i])) as Record<string, number>;
export const PARENT = NODES.map((n) => (n.parent ? N[n.parent]! : -1));
/** Skinning palette index of a node (the root is not in the palette). */
export const palette = (node: number): number => node - 1;

/** Which crowd node(s) a source bone's weight goes to. */
function foldTarget(b: string): [string, number][] {
  if (b === 'Root' || b === 'Pelvis') return [['pelvis', 1]];
  if (b === 'Spine') return [['spine', 1]];
  if (b === 'Spine1') return [['spine1', 1]];
  if (b === 'Spine2') return [['spine2', 1]];
  if (b === 'Neck') return [['neck', 1]];
  const m = /^([LR])_(.+)$/.exec(b);
  if (m) {
    const s = m[1]!, k = m[2]!;
    const limb: Record<string, string> = { Clavicle: 'clavicle', UpperArm: 'upperArm', Forearm: 'forearm', Hand: 'hand', Thigh: 'thigh', Calf: 'calf', Foot: 'foot', Toe0: 'toe', Finger0: 'thumb', Finger01: 'thumbTip', Finger02: 'thumbTip', Finger1: 'index', Finger11: 'indexTip', Finger12: 'indexTip' };
    if (limb[k]) return [[limb[k] + s, 1]];
    if (/^Finger[234]$/.test(k)) return [[`fingers${s}`, 1]];
    if (/^Finger[234][12]$/.test(k)) return [[`fingersTip${s}`, 1]];
  }
  if (['MJaw', 'MBottomLip', 'LMouthBottom', 'RMouthBottom', 'MTongue'].includes(b)) return [['jaw', 1]];
  if (['LMouthCorner', 'RMouthCorner'].includes(b)) return [['jaw', 0.5], ['head', 0.5]];
  return [['head', 1]]; // skull, eyes, lids, brows, cheeks, upper lip, …
}

/**
 * Axes of an open hand from its joints: y = wrist → fingers, z = out of the palm, x completes the set. `palm` is the middle of
 * the cupped hand, where a held phone or handle sits.
 */
export function handFrame(at: V3[], s: 'L' | 'R'): { rot: Q4; palm: V3; y: V3; z: V3 } {
  const w = at[N[`hand${s}`]!]!, i = at[N[`index${s}`]!]!, f = at[N[`fingers${s}`]!]!, t = at[N[`thumbTip${s}`]!]!;
  const y = norm(sub(mul(add(i, f), 0.5), w)), across = sub(i, f);
  let z = norm(cross(y, across)); if (dot(z, sub(t, w)) < 0) z = mul(z, -1);
  const x = cross(y, z), size = len(sub(mul(add(i, f), 0.5), w));
  // rotation whose columns are x, y, z
  const m = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]] as const, tr = m[0] + m[4] + m[8];
  let q: Q4;
  if (tr > 0) { const k = Math.sqrt(tr + 1) * 2; q = [(m[7] - m[5]) / k, (m[2] - m[6]) / k, (m[3] - m[1]) / k, k / 4]; }
  else if (m[0] > m[4] && m[0] > m[8]) { const k = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; q = [k / 4, (m[1] + m[3]) / k, (m[2] + m[6]) / k, (m[7] - m[5]) / k]; }
  else if (m[4] > m[8]) { const k = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; q = [(m[1] + m[3]) / k, k / 4, (m[5] + m[7]) / k, (m[2] - m[6]) / k]; }
  else { const k = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; q = [(m[2] + m[6]) / k, (m[5] + m[7]) / k, k / 4, (m[3] - m[1]) / k]; }
  return { rot: q, palm: add(add(w, mul(y, size * 0.95)), mul(z, size * 0.32)), y, z };
}

export interface Rig { /** [node] bind pose, model space */ bindPos: V3[]; bindRot: Q4[]; /** [node] offset from the parent in the parent's bind frame */ offset: V3[] }

/** Bind pose of the crowd skeleton for one avatar at a uniform body scale. */
export function makeRig(a: RawAvatar, scale: number): Rig {
  const at = (b: string) => { const i = a.bones.indexOf(b); if (i < 0) throw new Error(`bone ${b} missing`); return i; };
  const has = (b: string) => a.bones.includes(b);
  // the avatars' skins do not list the root; it coincides with the pelvis, turned back from the pelvis' own axes
  const pelvis = at('Pelvis'), PELVIS_LOCAL: Q4 = [-0.5, -0.5, -0.5, 0.5];
  const bindPos: V3[] = [], bindRot: Q4[] = [];
  for (const n of NODES) {
    if (n.name === 'root' && !has('Root')) { bindPos.push(mul(a.bindPos[pelvis]!, scale)); bindRot.push(qmul(a.bindRot[pelvis]!, qinv(PELVIS_LOCAL))); continue; }
    if (n.name === 'phone') { const h = handFrame(bindPos, 'R'); bindPos.push(h.palm); bindRot.push(h.rot); continue; }
    bindPos.push(mul(a.bindPos[at(n.from[0]!)]!, scale));
    bindRot.push(qmean(n.from.map((b) => a.bindRot[at(b)]!)));
  }
  const offset = NODES.map((_, i): V3 => (PARENT[i]! < 0 ? [0, 0, 0] : qrot(qinv(bindRot[PARENT[i]!]!), sub(bindPos[i]!, bindPos[PARENT[i]!]!))));
  return { bindPos, bindRot, offset };
}

/** Groups of vertices that sit on the same spot. */
export function coincident(p: Float32Array): number[][] {
  const m = new Map<string, number[]>();
  for (let v = 0; v < p.length / 3; v++) { const k = `${Math.round(p[v * 3]! * 2e4)},${Math.round(p[v * 3 + 1]! * 2e4)},${Math.round(p[v * 3 + 2]! * 2e4)}`, g = m.get(k); if (g) g.push(v); else m.set(k, [v]); }
  return [...m.values()];
}

/** Re-assigns skin weights to the crowd skeleton: 4 influences, bytes that sum to 255. Joints are palette indices. */
export function foldWeights(a: RawAvatar): { joints: Uint8Array; weights: Uint8Array } {
  const to = a.bones.map((b) => foldTarget(b).map(([n, w]) => [palette(N[n]!), w] as const));
  const joints = new Uint8Array(a.vertexCount * 4), weights = new Uint8Array(a.vertexCount * 4);
  // vertices split by a seam share one set of weights, or the seam would open when the body bends
  for (const same of coincident(a.positions)) {
    const acc = new Map<number, number>();
    for (const v of same) for (let k = 0; k < 4; k++) { const w = a.weights[v * 4 + k]!; if (w > 0) for (const [j, f] of to[a.joints[v * 4 + k]!]!) acc.set(j, (acc.get(j) ?? 0) + (w * f) / same.length); }
    for (const v of same) packWeights([...acc], joints, weights, v);
  }
  return { joints, weights };
}
/** Keeps the four largest influences and rounds them so they sum to exactly 255. */
export function packWeights(inf: [number, number][], joints: Uint8Array, weights: Uint8Array, v: number): void {
  const top = inf.filter((x) => x[1] > 0.004).sort((x, y) => y[1] - x[1]).slice(0, 4);
  const sum = top.reduce((s, x) => s + x[1], 0) || 1;
  let left = 255;
  top.forEach(([j, w], k) => { const b = Math.min(left, Math.round((w / sum) * 255)); joints[v * 4 + k] = j; weights[v * 4 + k] = b; left -= b; });
  weights[v * 4]! += left;
}

/** World-space pose of the crowd skeleton: root position plus a world orientation per node. */
export interface Pose { root: V3; rot: Q4[] }
export const clonePose = (p: Pose): Pose => ({ root: [...p.root], rot: p.rot.map((q) => [...q] as Q4) });

/** Forward kinematics → world position per node. */
export function joints(rig: Rig, p: Pose): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < NODES.length; i++) { const a = PARENT[i]!; out.push(a < 0 ? p.root : add(out[a]!, qrot(p.rot[a]!, rig.offset[i]!))); }
  return out;
}
/** World orientations → orientations relative to the parent, as stored in the files. */
export const toLocal = (p: Pose): Q4[] => p.rot.map((q, i) => (PARENT[i]! < 0 ? q : qmul(qinv(p.rot[PARENT[i]!]!), q)));
export function fromLocal(root: V3, local: Q4[]): Pose {
  const rot: Q4[] = [];
  local.forEach((q, i) => rot.push(PARENT[i]! < 0 ? q : qmul(rot[PARENT[i]!]!, q)));
  return { root, rot };
}
