/**
 * The body of the strong man of the square: the bare-chested sportsman of the people library with broader shoulders, the jeans of another library
 * body cut off above the knee, that one's boots, wool socks and a red hat with white trim, which are drawn here. Everything shares the skeleton of
 * the crowd; the hat's end hangs on two bones of its own. A type, nobody in particular: the face is the library's, untouched.
 */
import { type AtlasPlan, bakeAtlas, planAtlas, toLinear, toSrgb } from '../people/atlas.ts';
import { solesOf } from '../people/body.ts';
import { type RawAvatar, loadAvatar } from '../people/fbx.ts';
import { reshape } from '../people/figure.ts';
import { gradeAtlas } from '../people/grade.ts';
import { type Q4, type V3, add, clamp, cross, dot, lerp3, mad, mul, norm, qrot, qaxis, smooth, sub } from '../people/math.ts';
import type { Body, Sole } from '../people/motion.ts';
import { N, NODES, PARENT, type Rig, foldWeights, makeRig } from '../people/rig.ts';
import type { Mesh } from '../people/skin.ts';
import { type Image, readTga } from '../people/tga.ts';
import { rng } from '../../src/core/geo.ts';

/** Palette bones after those of the crowd: the middle and the end of the hat. */
export const HAT = { mid: NODES.length - 1, end: NODES.length }, BONES = NODES.length + 1;
export interface Figure { mesh: Mesh; /** the crowd's skeleton in this body */ body: Body; /** joints of the two hat bones and the pompom, bind pose */ hat: { mid: V3; end: V3; tip: V3 }; /** what the hat's end must not go through */ skull: { at: V3; r: V3 }; height: number; picture: Uint8Array; plan: AtlasPlan }
const SIZE = 1024, /** height of the hem and of the waistband's rise in the bind pose */ HEM = 0.585;

/** A growing mesh whose corners carry the raw bones of the library. */
interface Soup { P: number[]; Nr: number[]; U: number[]; J: number[]; W: number[]; I: number[]; M: number[] }
const soup = (): Soup => ({ P: [], Nr: [], U: [], J: [], W: [], I: [], M: [] });
type Corner = { p: V3; n: V3; u: [number, number]; w: [number, number][] };
const put = (s: Soup, c: Corner): number => {
  const top = [...c.w].filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, x) => a + x[1], 0) || 1; while (top.length < 4) top.push([0, 0]);
  s.P.push(...c.p); s.Nr.push(...c.n); s.U.push(...c.u); for (const [j, w] of top) { s.J.push(j); s.W.push(w / sum); } return s.P.length / 3 - 1;
};
const cornerOf = (a: RawAvatar, v: number): Corner => ({ p: [a.positions[v * 3]!, a.positions[v * 3 + 1]!, a.positions[v * 3 + 2]!], n: [a.normals[v * 3]!, a.normals[v * 3 + 1]!, a.normals[v * 3 + 2]!], u: [a.uvs[v * 2]!, a.uvs[v * 2 + 1]!], w: [0, 1, 2, 3].map((k) => [a.joints[v * 4 + k]!, a.weights[v * 4 + k]!] as [number, number]) });
const between = (a: Corner, b: Corner, t: number): Corner => { const w = new Map<number, number>(); for (const [c, k] of [[a, 1 - t], [b, t]] as const) for (const [j, x] of c.w) w.set(j, (w.get(j) ?? 0) + x * k); return { p: lerp3(a.p, b.p, t), n: norm(lerp3(a.n, b.n, t)), u: [a.u[0] + (b.u[0] - a.u[0]) * t, a.u[1] + (b.u[1] - a.u[1]) * t], w: [...w] }; };

/** How far the surface made of `tris` reaches from `from` in the direction `dir`: the last crossing. */
function reachOf(a: { positions: ArrayLike<number>; indices: ArrayLike<number> }, tris: number[], from: V3, dir: V3): number {
  let far = 0; const at = (v: number): V3 => [a.positions[v * 3]!, a.positions[v * 3 + 1]!, a.positions[v * 3 + 2]!];
  for (const t of tris) { const A = at(a.indices[t * 3]!), e1 = sub(at(a.indices[t * 3 + 1]!), A), e2 = sub(at(a.indices[t * 3 + 2]!), A), h = cross(dir, e2), d = dot(e1, h); if (Math.abs(d) < 1e-12) continue; const s = sub(from, A), u = dot(s, h) / d; if (u < -0.001 || u > 1.001) continue; const q = cross(s, e1), v = dot(dir, q) / d; if (v < -0.001 || u + v > 1.001) continue; const r = dot(e2, q) / d; if (r > far) far = r; }
  return far;
}

/** Cloth, fur and wool of what is modelled here: four fields side by side, 1024 x 512. */
const FIELD = { hat: [0, 0, 512, 384], fur: [512, 0, 512, 128], belt: [768, 128, 256, 64], buckle: [768, 192, 64, 64], pom: [512, 128, 256, 256], sock: [0, 384, 512, 128] } as const;
function cloth(): Image {
  const W = 1024, H = 512, data = new Uint8Array(W * H * 4).fill(255), R = rng(5021), G = Float32Array.from({ length: 64 * 64 }, () => R());
  const grain = (x: number, y: number) => { const X = Math.floor(x), Y = Math.floor(y), u = smooth(x - X), v = smooth(y - Y), g = (i: number, k: number) => G[((k % 64 + 64) % 64) * 64 + ((i % 64 + 64) % 64)]!; return (g(X, Y) * (1 - u) + g(X + 1, Y) * u) * (1 - v) + (g(X, Y + 1) * (1 - u) + g(X + 1, Y + 1) * u) * v; };
  const field = (f: readonly number[], c: (x: number, y: number) => [number, number, number]) => { for (let y = 0; y < f[3]!; y++) for (let x = 0; x < f[2]!; x++) { const o = ((y + f[1]!) * W + x + f[0]!) * 4, q = c(x, y); for (let k = 0; k < 3; k++) data[o + k] = toSrgb(q[k]!); } };
  // red plush: folds that run from the band to the tip, short pile
  field(FIELD.hat, (x, y) => { const a = (x / 512) * 64, fold = grain(a * 0.25 + 3, y / 90) * 0.6 + grain(a * 0.5 + 20, y / 46) * 0.4, pile = grain(x * 0.55, y * 0.5) * 0.5 + grain(x * 0.23 + 9, y * 0.31) * 0.5, v = 0.62 + 0.5 * fold + 0.34 * (pile - 0.5); return [0.36 * v, 0.0085 * v, 0.0145 * v]; });
  const fur = (x: number, y: number): [number, number, number] => { const v = 0.5 + 0.3 * grain(x * 0.16, y * 0.15) + 0.24 * grain(x * 0.45 + 11, y * 0.38) + 0.12 * grain(x * 0.95, y * 0.9 + 7); return [0.62 * v, 0.61 * v, 0.585 * v]; };
  field(FIELD.fur, fur); field(FIELD.pom, fur);
  // ribbed grey wool with one dark stripe below the turned edge
  field(FIELD.sock, (x, y) => { const rib = 0.5 + 0.5 * Math.cos((x / 512) * Math.PI * 2 * 44), v = 0.45 + 0.42 * rib + 0.3 * (grain(x * 0.5, y * 0.45) - 0.5), s = y > 38 && y < 56 ? 0.24 : 1; return [0.235 * v * s, 0.232 * v * s, 0.222 * v * s]; });
  // a belt of dark leather with a seam along both edges, and its plain buckle
  field(FIELD.belt, (x, y) => { const v = 0.75 + 0.3 * grain(x * 0.35, y * 0.4) + 0.2 * (grain(x * 0.9, y) - 0.5), e = Math.min(y, 63 - y), seam = Math.abs(e - 7) < 1.3 && x % 7 < 4.5 ? 2.6 : 1; return [0.021 * v * seam, 0.0165 * v * seam, 0.0135 * v * seam]; });
  field(FIELD.buckle, (x, y) => { const v = 0.8 + 0.25 * grain(x * 0.2, y * 0.6); return [0.17 * v, 0.168 * v, 0.16 * v]; });
  return { width: W, height: H, data };
}
/** The swimming trunks, which the shorts cover, become skin: nothing of their colours or letters shall be left anywhere. */
function bare(im: Image): Image { const d = im.data; for (let o = 0; o < d.length; o += 4) if (d[o]! < 78 || d[o + 2]! > d[o]! * 0.93) { d[o] = 190; d[o + 1] = 141; d[o + 2] = 113; } return im; }

export async function strongMan(raw: string): Promise<Figure> {
  const A = await loadAvatar(`${raw}fbx/Sports_Male_01.fbx`), B = await loadAvatar(`${raw}fbx/Delivery_Male_01.fbx`), images: (Image | null)[] = [bare(await readTga(`${raw}tex/m021_body_color.tga`)), await readTga(`${raw}tex/m021_head_color.tga`), await readTga(`${raw}tex/m112_body_color.tga`), cloth()];
  const isHead = (a: RawAvatar, t: number) => a.materials[a.material[t]!]!.toLowerCase().includes('head'), isBody = (a: RawAvatar, t: number) => a.materials[a.material[t]!]!.toLowerCase().includes('body'), y = (a: RawAvatar, t: number) => [0, 1, 2].map((k) => a.positions[a.indices[t * 3 + k]! * 3 + 1]!), all = (a: RawAvatar) => Array.from({ length: a.indices.length / 3 }, (_, t) => t);
  const limb = (a: RawAvatar, t: number, re: RegExp) => { let w = 0; for (let k = 0; k < 3; k++) { const v = a.indices[t * 3 + k]!; for (let q = 0; q < 4; q++) if (re.test(a.bones[a.joints[v * 4 + q]!]!)) w += a.weights[v * 4 + q]!; } return w / 3; };
  const LEG = /_(Thigh|Calf|Foot|Toe0)$/, ARM = /_(UpperArm|Forearm|Hand|Finger\d+)$/;
  const legs = all(A).filter((t) => isBody(A, t) && limb(A, t, ARM) < 0.3 && Math.min(...y(A, t)) < 1.12), S = soup(), sided = (o: number) => legs.filter((t) => [0, 1, 2].every((k) => A.positions[A.indices[t * 3 + k]! * 3]! * o > -0.004)), ofSide = new Map([[-1, sided(-1)], [1, sided(1)]]), bones = [...A.bones], bone = (n: string) => { let i = bones.indexOf(n); if (i < 0) i = bones.push(n) - 1; return i; };
  const theirs = B.bones.map(bone), HB = bone('Head'), CALF = { L: bone('L_Calf'), R: bone('R_Calf') }, FOOT = { L: bone('L_Foot'), R: bone('R_Foot') };

  // --- the hat's place: a plane through forehead and nape
  const skullTris = all(A).filter((t) => isHead(A, t) && y(A, t).every((v) => v > 1.6)), top = Math.max(...skullTris.flatMap((t) => y(A, t))), C: V3 = [0, top - 0.083, A.bindPos[A.bones.indexOf('Head')]![2] - 0.012], tilt = qaxis([1, 0, 0], 0.2), up = qrot(tilt, [0, 1, 0]), ahead = qrot(tilt, [0, 0, -1]), left: V3 = [-1, 0, 0];
  const over = (p: V3) => dot(sub(p, C), up), place = (x: number, h: number, z: number): V3 => add(C, add(add(mul(left, x), mul(up, h)), mul(ahead, z)));

  // --- the sportsman without what is covered
  const map = new Map<number, number>();
  for (const t of all(A)) {
    const h = y(A, t), head = isHead(A, t); if (!head && !isBody(A, t)) continue;
    if (!head && limb(A, t, ARM) < 0.3) { if (Math.max(...h) < 0.985 && Math.min(...h) > HEM + 0.055) continue; if (Math.max(...h) < 0.2) continue; }
    if (head && [0, 1, 2].every((k) => { const v = A.indices[t * 3 + k]!; return over([A.positions[v * 3]!, A.positions[v * 3 + 1]!, A.positions[v * 3 + 2]!]) > 0.024; })) continue;
    for (let k = 0; k < 3; k++) { const v = A.indices[t * 3 + k]!; let i = map.get(v); if (i === undefined) { const c = cornerOf(A, v), press = head || limb(A, t, ARM) > 0.3 ? 0 : 0.014 * smooth((1.046 - c.p[1]) / 0.022) * smooth((c.p[1] - 0.8) / 0.1), l = Math.hypot(c.p[0], c.p[2]) || 1; map.set(v, (i = put(S, { ...c, p: [c.p[0] * (1 - press / l), c.p[1], c.p[2] * (1 - press / l)] }))); } S.I.push(i); } S.M.push(head ? 1 : 0);
  }

  // --- shorts: jeans cut off at the hem, raised a little at the waist, wider below, never inside the skin
  const jeans = all(B).filter((t) => isBody(B, t) && Math.min(...y(B, t)) > 0.17 && limb(B, t, /_(Foot|Toe0)$/) < 0.6 && [0, 1, 2].every((k) => { const v = B.indices[t * 3 + k]!, u = B.uvs[v * 2]!, w = B.uvs[v * 2 + 1]!; return Math.abs(B.positions[v * 3]!) < 0.2 && B.positions[v * 3 + 1]! < 1.03 && (u < 0.275 || u > 0.725) && w > 0.6; }));
  const line = (h: number, o: number): V3 => { const T = A.bindPos[A.bones.indexOf('L_Thigh')]!, K = A.bindPos[A.bones.indexOf('L_Calf')]!, F = A.bindPos[A.bones.indexOf('L_Foot')]!, q = h > K[1] ? lerp3(K, T, clamp((h - K[1]) / (T[1] - K[1]), 0, 1)) : lerp3(F, K, clamp((h - F[1]) / (K[1] - F[1]), 0, 1)); return [Math.abs(q[0]) * o, h, q[2]]; };
  const rise = (c: Corner): Corner => {
    const p: V3 = [...c.p]; p[1] = Math.min(1.043, p[1] + 0.03 * smooth((p[1] - 0.9) / 0.11));
    const o = p[0] < 0 ? -1 : 1, trunk = smooth((p[1] - 0.86) / 0.06), axis: V3 = lerp3(line(p[1], o), [0, p[1], 0.012], trunk), d = sub(p, axis), r = Math.hypot(d[0], d[2]), dir: V3 = [d[0] / r, 0, d[2] / r], inner = 1 - trunk > 0.5 && dir[0] * o < -0.35;
    const loose = inner ? 0.004 : 0.008 + 0.019 * smooth((0.86 - p[1]) / 0.24), skin = reachOf(A, trunk > 0.5 ? legs : ofSide.get(o)!, axis, dir), free = Math.max(r + (inner ? 0 : loose * 0.55), skin + 0.006 + (inner ? 0 : loose * 0.45)), want = free + (skin + 0.006 - free) * smooth((p[1] - 0.94) / 0.06);
    let q: V3 = mad(axis, dir, want); if (Math.abs(p[0]) < 0.004) q = [p[0], p[1], q[2]]; else if (q[0] * o < 0.002 && trunk < 1) q[0] = 0.002 * o; return { ...c, p: q, w: c.w.map(([j, w]) => [theirs[j]!, w]) };
  };
  const cut = new Map<string, number>(), kept = new Map<number, number>(), hem: [number, number][] = [];
  for (const t of jeans) {
    const vs = [0, 1, 2].map((k) => B.indices[t * 3 + k]!), low = vs.map((v) => B.positions[v * 3 + 1]! < HEM); if (low.every(Boolean)) continue;
    const poly: number[] = [], edge: number[] = [];
    vs.forEach((v, k) => {
      const w = vs[(k + 1) % 3]!; if (!low[k]) { let i = kept.get(v); if (i === undefined) kept.set(v, (i = put(S, rise(cornerOf(B, v))))); poly.push(i); }
      if (low[k] !== low[(k + 1) % 3]) { const key = v < w ? `${v}/${w}` : `${w}/${v}`; let i = cut.get(key); if (i === undefined) { const a = cornerOf(B, Math.min(v, w)), b = cornerOf(B, Math.max(v, w)); cut.set(key, (i = put(S, rise(between(a, b, (HEM - a.p[1]) / (b.p[1] - a.p[1])))))); } poly.push(i); edge.push(i); }
    });
    for (let k = 1; k + 1 < poly.length; k++) { S.I.push(poly[0]!, poly[k]!, poly[k + 1]!); S.M.push(2); }
    if (edge.length === 2) { const a = poly.indexOf(edge[0]!), b = poly.indexOf(edge[1]!); hem.push((a + 1) % poly.length === b ? [edge[0]!, edge[1]!] : [edge[1]!, edge[0]!]); }
  }
  // the hem has a thickness, and one sees into the leg from below
  const ring = new Map<number, number[]>(), corner = (i: number): Corner => ({ p: [S.P[i * 3]!, S.P[i * 3 + 1]!, S.P[i * 3 + 2]!], n: [S.Nr[i * 3]!, S.Nr[i * 3 + 1]!, S.Nr[i * 3 + 2]!], u: [S.U[i * 2]!, S.U[i * 2 + 1]!], w: [0, 1, 2, 3].map((k) => [S.J[i * 4 + k]!, S.W[i * 4 + k]!] as [number, number]) });
  const inside = (i: number): number[] => { let l = ring.get(i); if (!l) { const c = corner(i), o = c.p[0] < 0 ? -1 : 1, ax = line(HEM, o), d = norm([c.p[0] - ax[0], 0, c.p[2] - ax[2]]), step = (by: number, h: number, n: V3, v: number) => put(S, { ...c, p: [c.p[0] - d[0] * by, c.p[1] + h, c.p[2] - d[2] * by], n, u: [c.u[0], c.u[1] + v] }); ring.set(i, (l = [step(0, 0, norm([d[0], -0.8, d[2]]), 0), step(0.005, -0.001, norm([-d[0], -0.8, -d[2]]), 0.004), step(0.007, 0.06, mul(d, -1), 0.03)])); } return l; };
  for (const [a, b] of hem) { const p = inside(a), q = inside(b); for (let k = 0; k < 2; k++) { S.I.push(p[k]!, p[k + 1]!, q[k]!, q[k]!, p[k + 1]!, q[k + 1]!); S.M.push(2, 2); } }

  // --- boots
  const boots = all(B).filter((t) => isBody(B, t) && Math.max(...y(B, t)) < 0.262 && limb(B, t, /_(Foot|Toe0|Calf)$/) > 0.9 && !jeans.includes(t) && [0, 1, 2].every((k) => { const u = B.uvs[B.indices[t * 3 + k]! * 2]!, w = B.uvs[B.indices[t * 3 + k]! * 2 + 1]!; return w < 0.29 && u > 0.18 && u < 0.82; }));
  const shoe = new Map<number, number>(); for (const t of boots) { for (let k = 0; k < 3; k++) { const v = B.indices[t * 3 + k]!; let i = shoe.get(v); if (i === undefined) { const c = cornerOf(B, v); shoe.set(v, (i = put(S, { ...c, w: c.w.map(([j, w]) => [theirs[j]!, w]) }))); } S.I.push(i); } S.M.push(2); }

  // --- what is modelled: grids of corners, closed around
  const uvOf = (f: readonly number[], u: number, v: number): [number, number] => [(f[0]! + 4 + u * (f[2]! - 8)) / 1024, 1 - (f[1]! + 4 + v * (f[3]! - 8)) / 512];
  const sheet = (rows: { p: V3; w: [number, number][] }[][], f: readonly number[], flip = false): void => {
    const n = rows[0]!.length, id = rows.map((r) => r.map(() => 0)), at = (r: number, k: number) => rows[clamp(r, 0, rows.length - 1)]![((k % (n - 1)) + n - 1) % (n - 1)]!.p;
    rows.forEach((r, i) => r.forEach((c, k) => { let g = cross(sub(at(i, k + 1), at(i, k - 1)), sub(at(i + 1, k), at(i - 1, k))); if (flip) g = mul(g, -1); id[i]![k] = put(S, { p: c.p, n: norm(g), u: uvOf(f, k / (n - 1), i / (rows.length - 1)), w: c.w }); }));
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k + 1 < n; k++) { const a = id[i]![k]!, b = id[i]![k + 1]!, c = id[i + 1]![k]!, d = id[i + 1]![k + 1]!; if (flip) S.I.push(a, c, b, b, c, d); else S.I.push(a, b, c, b, d, c); S.M.push(3, 3); }
  };
  const R = rng(88), rough = Float32Array.from({ length: 4096 }, () => R() - 0.5), bump = (i: number, k: number) => rough[(i * 131 + k * 17) & 4095]!;
  // socks, turned down over the edge of the boots
  for (const s of ['L', 'R'] as const) {
    const o = s === 'L' ? -1 : 1, n = 22, shaft = boots.filter((t) => Math.sign(B.positions[B.indices[t * 3]! * 3]!) === o), rowsAt: [number, number, 'boot' | 'calf'][] = [[0.172, 0.001, 'boot'], [0.178, 0.0085, 'boot'], [0.2, 0.0105, 'boot'], [0.225, 0.0095, 'boot'], [0.255, 0.0085, 'calf'], [0.29, 0.009, 'calf'], [0.322, 0.0095, 'calf'], [0.332, 0.007, 'calf'], [0.329, -0.002, 'calf']];
    sheet(rowsAt.map(([h, by, on], i) => Array.from({ length: n + 1 }, (_, k) => { const a = ((k % n) / n) * Math.PI * 2, d: V3 = [Math.sin(a), 0, Math.cos(a)], ax = line(h, o), calf = reachOf(A, ofSide.get(o)!, ax, d), boot = Math.max(...[0.2, 0.21, h].map((q) => { const e = line(q, o); return reachOf(B, shaft, [e[0], q, e[2]], d); })), r = (on === 'boot' ? Math.max(calf, Math.min(boot, 0.085)) : h < 0.27 ? Math.max(calf, Math.min(boot, calf + 0.012)) : calf) + by + bump(i, (k % n) + (o + 1) * 40) * 0.003; const w = clamp((h - 0.102) / 0.1, 0, 1); return { p: mad(ax, d, r), w: [[CALF[s], w], [FOOT[s], 1 - w]] as [number, number][] }; })).reverse(), FIELD.sock, true);
  }
  // the belt, over the uneven upper edge of the jeans
  { const so = { positions: S.P, indices: S.I }, near = S.M.flatMap((m, t) => ((m === 2 || m === 0) && [0, 1, 2].some((k) => S.P[S.I[t * 3 + k]! * 3 + 1]! > 0.93) && [0, 1, 2].every((k) => Math.abs(S.P[S.I[t * 3 + k]! * 3]!) < 0.24 && S.P[S.I[t * 3 + k]! * 3 + 1]! < 1.12) ? [t] : [])), n = 44, PB: [number, number][] = [[bone('Pelvis'), 0.75], [bone('Spine'), 0.25]];
    const wide = Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2, d: V3 = [Math.sin(a), 0, -Math.cos(a)]; return Math.max(...[1.006, 1.018, 1.03, 1.04].map((h) => reachOf(so, near, [0, h, 0.012], d))); }), even = wide.map((_, k) => { let a = 0, w = 0; for (let i = -3; i <= 3; i++) { const g = Math.exp((-i * i) / 3); a += g * Math.max(wide[k]!, wide[(k + i + n) % n]! - 0.002); w += g; } return a / w; }), at = (k: number, h: number, by: number): V3 => { const a = (k / n) * Math.PI * 2, r = even[k % n]! + by; return [Math.sin(a) * r, h, 0.012 - Math.cos(a) * r]; };
    sheet(([[1.003, 0], [1.003, 0.004], [1.047, 0.0045], [1.047, -0.004]] as const).map(([h, by]) => Array.from({ length: n + 1 }, (_, k) => ({ p: at(k, h, by), w: PB }))).reverse(), FIELD.belt, true);
    const front = at(0, 1.025, 0.0075), bar = (x0: number, x1: number, y0: number, y1: number) => { const q = ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as const).map(([x, h], i): number => put(S, { p: [front[0] - x, front[1] + h, front[2] - 0.001 + Math.abs(x) * 0.12], n: norm([-x * 3, h * 9, -1]), u: uvOf(FIELD.buckle, i === 1 || i === 2 ? 0.9 : 0.1, i > 1 ? 0.9 : 0.1), w: PB })) as [number, number, number, number]; S.I.push(q[0], q[1], q[2], q[0], q[2], q[3]); S.M.push(3, 3); };
    for (const [a, b, c, d] of [[-0.03, 0.03, 0.0185, 0.0255], [-0.03, 0.03, -0.0255, -0.0185], [-0.03, -0.023, -0.0185, 0.0185], [0.023, 0.03, -0.0185, 0.0185], [-0.028, 0.004, -0.002, 0.002]] as const) bar(a, b, c, d); }
  // hat: a band of fur, a cone that falls over to his left, a pompom
  const head: [number, number][] = [[HB, 1]], M = 'HatMid', E = 'HatEnd', mb = bone(M), eb = bone(E), skullR = (a: number, h: number) => { const from = place(0, h, 0), d = add(mul(left, Math.sin(a)), mul(ahead, Math.cos(a))); return reachOf(A, skullTris, from, d); };
  const NB = 30, rim = Array.from({ length: NB }, (_, k) => Math.max(...[-0.012, 0.004, 0.02].map((h) => skullR((k / NB) * Math.PI * 2, h)))), soft = rim.map((_, k) => { let a = 0, w = 0; for (let i = -3; i <= 3; i++) { const g = Math.exp(-i * i / 4); a += g * Math.max(rim[k]!, rim[(k + i + NB) % NB]!); w += g; } return a / w; });
  const around = (k: number) => ((k % NB) / NB) * Math.PI * 2, ringAt = (k: number, r: number, h: number): V3 => { const a = around(k); return place(Math.sin(a) * r, h, Math.cos(a) * r); };
  sheet(Array.from({ length: 11 }, (_, i) => Array.from({ length: NB + 1 }, (_, k) => { const t = (i / 10) * Math.PI * 2, q = k % NB, b = 1 + bump(i % 10, q) * 0.3; return { p: ringAt(q, soft[q]! + 0.011 + Math.cos(t) * 0.0125 * b, 0.004 + Math.sin(t) * 0.0245 * b), w: head }; })), FIELD.fur, true);
  const spine: { c: V3; r: number; tiltTo: V3 }[] = [], way: [number, number, number, number][] = [[0, 0.012, 0, 0], [0, 0.045, 0, 0], [0.004, 0.082, -0.003, 0.079], [0.02, 0.117, -0.01, 0.064], [0.052, 0.139, -0.019, 0.052], [0.089, 0.141, -0.027, 0.043], [0.12, 0.122, -0.033, 0.036], [0.141, 0.092, -0.037, 0.029], [0.152, 0.057, -0.039, 0.022], [0.157, 0.022, -0.04, 0.013]];
  way.forEach((w, i) => { const a = way[Math.max(1, i - 1)]!, b = way[Math.min(way.length - 1, i + 1)]!; spine.push({ c: [w[0], w[1], w[2]], r: w[3], tiltTo: i < 2 ? [0, 1, 0] : norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]) }); });
  const bend = (i: number): [number, number][] => { const m = smooth((i - 3.2) / 2.2), e = smooth((i - 6) / 1.8); return [[HB, 1 - m], [mb, m * (1 - e)], [eb, m * e]]; };
  sheet(spine.map((s, i) => Array.from({ length: NB + 1 }, (_, k) => {
    const q = k % NB, a = around(q), y0 = s.tiltTo, side = norm(cross(y0, [0, 0, 1])), fwd = cross(side, y0), fold = 1 + (i > 1 ? 0.05 * Math.sin(a * 5 + i * 0.9) + 0.07 * bump(i, q) : 0);
    if (i < 2) return { p: ringAt(q, soft[q]! + (i ? 0.004 : 0.006), s.c[1]), w: head };
    const l = add(s.c, add(mul(side, -Math.sin(a) * -s.r * fold), mul(fwd, Math.cos(a) * s.r * fold * (i === 2 ? 1.12 : 1)))); return { p: place(l[0], l[1], l[2]), w: bend(i) };
  })), FIELD.hat, true);
  const last = way[way.length - 1]!, pom = place(last[0] + 0.002, last[1] - 0.016, last[2]);
  sheet(Array.from({ length: 9 }, (_, i) => Array.from({ length: 15 }, (_, k) => { const t = (i / 8) * Math.PI, a = ((k % 14) / 14) * Math.PI * 2, r = 0.0305 * (1 + (i && i < 8 ? bump(i, (k % 14) + 200) * 0.24 : 0)); return { p: add(pom, [Math.sin(t) * Math.sin(a) * r, Math.cos(t) * r, Math.sin(t) * Math.cos(a) * r]), w: [[eb, 1]] as [number, number][] }; })), FIELD.pom);

  // --- one avatar of all of it, its picture, its weights on the crowd's bones
  const n = S.P.length / 3, joined: RawAvatar = { bones, parent: new Int16Array(bones.length), bindPos: bones.map((b) => A.bindPos[A.bones.indexOf(b)] ?? B.bindPos[B.bones.indexOf(b)] ?? C), bindRot: bones.map((b): Q4 => A.bindRot[A.bones.indexOf(b)] ?? B.bindRot[B.bones.indexOf(b)] ?? [0, 0, 0, 1]), vertexCount: n, positions: Float32Array.from(S.P), normals: Float32Array.from(S.Nr), uvs: Float32Array.from(S.U), joints: Uint16Array.from(S.J), weights: Float32Array.from(S.W), indices: Uint32Array.from(S.I), material: Uint8Array.from(S.M), materials: ['strong_body', 'strong_head', 'strong_jeans', 'strong_wear'] };
  const plan = planAtlas(joined, images, Array.from({ length: S.M.length }, (_, t) => t), SIZE, []), picture = bakeAtlas(joined, plan, images); gradeAtlas(picture, plan, {});
  // denim, a good deal darker than the original
  for (let o = 0; o < SIZE * SIZE; o++) { const i = plan.owner[o]!, is = i >= 0 ? plan.islands[i]! : null; if (!is || is.material !== 2 || is.kind === 'shoe' || is.kind === 'sole') continue; const l = [0, 1, 2].map((k) => toLinear(picture[o * 4 + k]!)) as V3, g = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; for (let k = 0; k < 3; k++) picture[o * 4 + k] = toSrgb((l[k]! * 0.55 + g * 0.45 * [0.88, 0.98, 1.2][k]!) * 0.62); }
  const fold = foldWeights(joined); for (let v = 0; v < n; v++) for (let k = 0; k < 4; k++) { const b = bones[S.J[v * 4 + k]!]; if (S.W[v * 4 + k]! > 0 && (b === M || b === E)) { // the fold above knows only the crowd's bones and puts the hat on the head
    const l: [number, number][] = [0, 1, 2, 3].map((q) => [bones[S.J[v * 4 + q]!] === M ? HAT.mid : bones[S.J[v * 4 + q]!] === E ? HAT.end : N.head! - 1, S.W[v * 4 + q]!]); let rest = 255; l.forEach(([j, w], q) => { const b8 = Math.min(rest, Math.round(w * 255)); fold.joints[v * 4 + q] = b8 ? j : 0; fold.weights[v * 4 + q] = b8; rest -= b8; }); fold.weights[v * 4]! += rest; if (!fold.joints[v * 4]) fold.joints[v * 4] = l[0]![0]; break; } }
  const plain = makeRig(joined, 1), as = reshape(plain, { size: 1.03, shoulders: [0.018, 0.03, 0.02], chest: [0.022, 0.021, 0.018], belly: [0.008, 0.012, 0.006], hips: [0.004, 0.008, 0.006], neck: [0.008, 0.015, 0.012], jaw: [0.001, 0.003, 0], arm: [1.26, 1.2], thigh: [0.012, 0.012, 0.01, 0.004], calf: [0.004, 0.008, 0.012, 0.005], apart: 0.006 });
  const mesh = as.mesh<Mesh>({ positions: joined.positions, normals: joined.normals, uvs: plan.uvs, joints: fold.joints, weights: fold.weights, indices: joined.indices });
  const soles = solesOf(B, 1); for (const s of [soles.L, soles.R] as Sole[]) { s.heel = as.point(s.heel); s.ball = as.point(s.ball); s.tip = as.point(s.tip); for (const q of s.pts) q.p = as.point(q.p); }
  const knot = (i: number) => { const w = way[i]!; return as.point(place(w[0], w[1], w[2])); }; let height = 0; for (let v = 0; v < n; v++) height = Math.max(height, mesh.positions[v * 3 + 1]!);
  return { mesh, body: { rig: as.rig as Rig, soles }, hat: { mid: knot(4), end: knot(6), tip: as.point(pom) }, skull: { at: as.point(place(0, -0.02, 0)), r: [0.092, 0.125, 0.112] }, height, picture, plan };
}
export const PARENTS = [...PARENT, N.head!, NODES.length], BONE_NAMES = [...NODES.slice(1).map((n) => n.name), 'hatMid', 'hatEnd'];
