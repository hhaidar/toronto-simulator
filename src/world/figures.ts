/**
 * Other figures for people who exist: fuller, heavier, slimmer, taller, shorter. A finished body is bent in the pose its mesh was made in; triangles, weights
 * and picture stay those of the original. The page does this itself while it loads (`stands` in people.json says whose body and which figure), so another figure costs
 * no download; tools/people uses the same code for figures with movements of their own.
 *
 * Trunk, legs, neck and face are pushed outwards by an amount that depends only on the height and on the direction from the middle, not on the distance:
 * clothes that lie on each other move together and never cut into each other. Arms grow around their bones.
 *
 * All bodies of one sex share one skeleton up to their scale (measured: 0.0 mm apart), so whoever has the scale of somebody else can move like them, see `moves`.
 */

/** Metres outwards: to the front, the side and the back. */
export type Ring = [front: number, side: number, back: number];
export interface Figure {
  /** everything, head and hands too */ size?: number; /** lengths, 1 = as it is; trunk includes the neck */ legs?: number; trunk?: number; arms?: number;
  hips?: Ring; belly?: Ring; /** the narrowest place, half way between belly and chest */ waist?: Ring; chest?: Ring; shoulders?: Ring; neck?: Ring; jaw?: Ring; /** beside the mouth and below the eyes: full cheeks; from the front it reaches less, or nose and lips would grow with them */ cheek?: Ring;
  /** a fuller bust: metres forwards, on both sides of the middle */ bust?: number;
  /** also metres: front, outside, back, inside */ thigh?: [number, number, number, number]; calf?: [number, number, number, number]; /** baggy trousers: how much of `calf` is left at the hem, 0.25 if nothing is said */ hem?: number; /** a cuff that lies close round the ankle down to the shoe, metres like `calf` */ cuff?: [number, number, number, number];
  /** thickness of upper arm and forearm, 1 = as it is */ arm?: [number, number];
  /** metres by which each leg moves outwards */ apart?: number;
  /** radians: arms hang away from the body, trunk leans back */ spread?: number; back?: number;
  /** a finer body below the shoulders, for somebody one stands next to (finer.ts) */ finer?: boolean;
}
type V3 = [number, number, number];
/** Joints by name, metres, in the pose the mesh was made in. */
export type Joints = Record<string, V3>;
export interface Skin { positions: Float32Array; normals: Float32Array; joints: ArrayLike<number>; weights: ArrayLike<number> }

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s], mad = (a: V3, b: V3, s: number): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: V3): number => Math.hypot(a[0], a[1], a[2]), norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v), smooth = (t: number): number => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

/** Curves by height, a value per millimetre: smooth through rows [height, values…], level beyond both ends. `at` puts the values of a height into `out`. */
const TALL = 2400;
class Rail {
  readonly out: Float64Array; private readonly t: Float32Array; private readonly n: number;
  constructor(rows: number[][]) {
    const r = [...rows].sort((a, b) => a[0]! - b[0]!), m = r.length, n = (this.n = r[0]!.length - 1), slope = r.map((q, i) => q.slice(1).map((_, k) => (i === 0 || i === m - 1 ? 0 : (r[i + 1]![k + 1]! - r[i - 1]![k + 1]!) / (r[i + 1]![0]! - r[i - 1]![0]!))));
    this.out = new Float64Array(n); this.t = new Float32Array((TALL + 1) * n); let i = 0;
    for (let mm = 0; mm <= TALL; mm++) {
      const y = mm / 1000; while (i < m - 2 && r[i + 1]![0]! < y) i++; const a = r[i]!, b = r[i + 1]!, h = b[0]! - a[0]!, t = clamp((y - a[0]!) / h, 0, 1), t2 = t * t, t3 = t2 * t;
      for (let k = 0; k < n; k++) this.t[mm * n + k] = (2 * t3 - 3 * t2 + 1) * a[k + 1]! + (t3 - 2 * t2 + t) * h * slope[i]![k]! + (3 * t2 - 2 * t3) * b[k + 1]! + (t3 - t2) * h * slope[i + 1]![k]!;
    }
  }
  at(y: number): Float64Array { const x = clamp(y * 1000, 0, TALL - 0.001), i = Math.floor(x), f = x - i, n = this.n, o = i * n; for (let k = 0; k < n; k++) this.out[k] = this.t[o + k]! + (this.t[o + n + k]! - this.t[o + k]!) * f; return this.out; }
}

export interface Bent { /** where the joints are now */ joints: Joints; /** a point on skin or clothes, with the joints and weights of corner v */ point: (p: V3, joints?: ArrayLike<number>, weights?: ArrayLike<number>, v?: number) => V3; skin: (s: Skin) => { positions: Float32Array; normals: Float32Array } }

/** `names`: the bones that `joints` of a skin count, in their order. */
export function bend(J: Joints, names: readonly string[], f: Figure): Bent {
  const at = (n: string): V3 => J[n]!, O: Ring = [0, 0, 0], hipY = at('thighR')[1], neckY = at('neck')[1], headY = at('head')[1], kneeY = at('calfR')[1], ankleY = at('footR')[1], shoulders = f.shoulders ?? O;
  // heights: legs, trunk and what lies above and below them, with soft transitions
  const E = 0.05, box = (y: number, a: number, b: number) => smooth((y - a) / E + 0.5) * (1 - smooth((y - b) / E + 0.5)), up = new Float64Array(TALL); for (let i = 1; i < TALL; i++) { const y = i / 1000; up[i] = up[i - 1]! + 0.001 * (((f.legs ?? 1) - 1) * box(y, ankleY + 0.04, hipY) + ((f.trunk ?? 1) - 1) * box(y, hipY, headY - 0.02)); }
  const lift = (y: number): number => { const t = clamp(y * 1000, 0, TALL - 1.001), i = Math.floor(t); return up[i]! + (up[i + 1]! - up[i]!) * (t - i); };
  const hips = f.hips ?? O, belly = f.belly ?? O, chest = f.chest ?? O, neck = f.neck ?? O, jaw = f.jaw ?? O, mix = (a: Ring, b: Ring, t: number): number[] => a.map((v, i) => v + (b[i]! - v) * t);
  const trunk = new Rail([[hipY - 0.03, ...hips], [at('spine')[1] + 0.05, ...belly], [at('spine1')[1] + (f.waist ? 0.015 : 0.06), ...(f.waist ?? mix(belly, chest, 0.6))], [at('spine2')[1], ...chest], [at('upperArmR')[1], ...shoulders], [(neckY + headY) / 2, ...neck], [headY + 0.02, ...jaw], ...(f.cheek ? [[headY + 0.055, ...f.cheek], [headY + 0.085, ...mix(f.cheek, O, 0.55)], [headY + 0.125, ...O]] : [[headY + 0.06, ...mix(jaw, O, 0.45)], [headY + 0.11, ...O]])]);
  const thigh = f.thigh ?? [0, 0, 0, 0], calf = f.calf ?? [0, 0, 0, 0], leg = new Rail([[hipY - 0.06, ...thigh], [kneeY + 0.2, ...thigh.map((v) => v * 0.85)], [kneeY, ...calf.map((v) => v * 0.75)], [kneeY - 0.1, ...calf], [ankleY + 0.05, ...calf.map((v) => v * (f.hem ?? 0.25))], ...(f.hem ? [[ankleY + 0.012, ...calf.map((v) => v * f.hem! * 0.85)]] : []), ...(f.cuff ? [[ankleY - 0.014, ...f.cuff], [ankleY - 0.032, 0, 0, 0, 0]] : [[ankleY - 0.02, 0, 0, 0, 0]])]);
  const middle = new Rail([[hipY, 0.005], [at('spine1')[1], at('spine1')[2]], [at('spine2')[1], at('spine2')[2] - 0.005], [neckY, at('neck')[2]], [headY, at('head')[2]]]), line = new Rail([[ankleY, Math.abs(at('footR')[0]), at('footR')[2]], [kneeY, Math.abs(at('calfR')[0]), at('calfR')[2]], [hipY, Math.abs(at('thighR')[0]), at('thighR')[2]]]);
  const apart = f.apart ?? 0, bust = f.bust ?? 0, bustY = at('spine2')[1] + 0.004 * (at('spine2')[1] / 1.2), bustX = 0.071 * (at('spine2')[1] / 1.2);

  /** Outwards from (cx, cz) by the amounts front, side, back and other side. */
  let px = 0, pz = 0; const push = (x: number, z: number, F: number, S: number, B: number, I: number): void => { const r = Math.hypot(x, z) || 1e-9, u = x / r, w = z / r, a = ((x > 0 ? S : I) * u * u + (z < 0 ? F : B) * w * w) * smooth(r / 0.05); px = u * a; pz = w * a; };
  const body = (p: V3): V3 => {
    const x = p[0], y = p[1], z = p[2], o = x < 0 ? -1 : 1, low = 1 - smooth((y - hipY + 0.11) / 0.12); let dx = 0, dz = 0;
    if (low < 1) {
      const m = middle.at(y)[0]!, t = trunk.at(y); push(x, z - m, t[0]!, t[1]!, t[2]!, t[1]!); dx += px * (1 - low); dz += pz * (1 - low);
      if (bust && z < m) { const u = (Math.abs(x) - bustX) / 0.058, v = (y - bustY) / (y > bustY ? 0.085 : 0.062), e = Math.exp(-(u * u + v * v)), face = smooth((m - z) / 0.05); dz -= bust * e * face; dx += o * bust * 0.3 * e * face * clamp((Math.abs(x) - bustX) / 0.05, 0, 1); } // fuller above than a ball, softer below; jacket and blouse move together
    }
    // each leg around its own line; between the legs nothing may tear, so sideways moves fade out there
    if (low > 0) { const l = line.at(y), cx = l[0]!, cz = l[1]!, t = leg.at(y); push(x * o - cx, z - cz, t[0]!, t[1]!, t[2]!, t[3]!); const s = smooth(Math.abs(x) / 0.03); dx += o * (px + apart) * s * low; dz += pz * low; }
    return [x + dx, y + lift(y), z + dz];
  };

  const now: Joints = {};
  for (const n in J) {
    const p = J[n]!, o = p[0] < 0 ? -1 : 1;
    now[n] = /^(thigh|calf|foot|toe)/.test(n) ? [p[0] + o * apart, p[1] + lift(p[1]), p[2]] : /^(clavicle|upperArm)/.test(n) ? [p[0] + (o * shoulders[1] * Math.abs(p[0])) / Math.abs(at('upperArmR')[0]), p[1] + lift(p[1]), p[2]] : [p[0], p[1] + lift(p[1]), p[2]];
  }
  for (const s of ['L', 'R']) { // along the arm, then fingers and phone as they were
    const U = `upperArm${s}`, F = `forearm${s}`, H = `hand${s}`, k = f.arms ?? 1; now[F] = mad(now[U]!, sub(at(F), at(U)), k); now[H] = mad(now[F]!, sub(at(H), at(F)), k);
    for (const n in J) if (new RegExp(`^(thumb|thumbTip|index|indexTip|fingers|fingersTip)${s}$`).test(n) || (s === 'R' && n === 'phone')) now[n] = add(now[H]!, sub(at(n), at(H)));
  }

  // arms: thicker around the bone, longer along it
  const [upper, fore] = f.arm ?? [1, 1], limb = names.map((name): ((p: V3) => V3) | null => {
    const m = /^(upperArm|forearm|hand|thumb|thumbTip|index|indexTip|fingers|fingersTip|phone)([LR]?)$/.exec(name); if (!m) return null; const s = m[2] || 'R', H = `hand${s}`, hand = sub(now[H]!, at(H));
    if (m[1] !== 'upperArm' && m[1] !== 'forearm') return (p) => add(p, hand);
    const first = m[1] === 'upperArm', from = at(name), to = now[name]!, d = sub(at(first ? `forearm${s}` : H), from), L = len(d), a = norm(d), elbow = (upper + fore) / 2;
    return (p) => { const q = sub(p, from), t = dot(q, a), k = clamp(t / L, 0, 1), r = first ? upper + (elbow - upper) * smooth(k * 2 - 1) : k < 0.4 ? elbow + (fore - elbow) * smooth(k / 0.4) : fore + (1 + (fore - 1) * 0.3 - fore) * smooth((k - 0.4) / 0.6); return add(add(to, mul(a, t * (f.arms ?? 1))), mul(sub(q, mul(a, t)), r)); };
  });
  const size = f.size ?? 1, point = (p: V3, joints?: ArrayLike<number>, weights?: ArrayLike<number>, v = 0): V3 => {
    let out: V3 = [0, 0, 0], rest = 1; if (joints && weights) for (let k = 0; k < 4; k++) { const w = weights[v * 4 + k]! / 255, g = w ? limb[joints[v * 4 + k]!] : null; if (g) { out = mad(out, g(p), w); rest -= w; } }
    return mul(rest > 1e-4 ? mad(out, body(p), rest) : out, size);
  };
  const skin = (m: Skin) => {
    const n = m.positions.length / 3, positions = new Float32Array(n * 3), normals = new Float32Array(n * 3), e = 5e-4, c: V3[] = [];
    for (let v = 0; v < n; v++) {
      const p: V3 = [m.positions[v * 3]!, m.positions[v * 3 + 1]!, m.positions[v * 3 + 2]!], q = point(p, m.joints, m.weights, v);
      for (let k = 0; k < 3; k++) { const s: V3 = [p[0], p[1], p[2]]; s[k]! += e; const r = point(s, m.joints, m.weights, v); c[k] = [(r[0] - q[0]) / e, (r[1] - q[1]) / e, (r[2] - q[2]) / e]; }
      // normals turn with the inverse transpose, up to scale the cross products of the columns
      const x = m.normals[v * 3]!, y = m.normals[v * 3 + 1]!, z = m.normals[v * 3 + 2]!, [a, b, d] = c as [V3, V3, V3];
      const gx = (b[1] * d[2] - b[2] * d[1]) * x + (d[1] * a[2] - d[2] * a[1]) * y + (a[1] * b[2] - a[2] * b[1]) * z, gy = (b[2] * d[0] - b[0] * d[2]) * x + (d[2] * a[0] - d[0] * a[2]) * y + (a[2] * b[0] - a[0] * b[2]) * z, gz = (b[0] * d[1] - b[1] * d[0]) * x + (d[0] * a[1] - d[1] * a[0]) * y + (a[0] * b[1] - a[1] * b[0]) * z, l = Math.hypot(gx, gy, gz) || 1;
      positions[v * 3] = q[0]; positions[v * 3 + 1] = q[1]; positions[v * 3 + 2] = q[2]; normals[v * 3] = gx / l; normals[v * 3 + 1] = gy / l; normals[v * 3 + 2] = gz / l;
    }
    return { positions, normals };
  };
  for (const n in now) now[n] = mul(now[n]!, size); return { joints: now, point, skin };
}
