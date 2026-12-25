/**
 * Geo – the one mesh-building API used by every procedural model in the project.
 *
 * Conventions: metres, Y up, right-handed, front faces are counter-clockwise, normals are unit length.
 * UVs are in METRES along the surface (so tiling textures have a real-world size) unless a material says otherwise.
 * Every vertex carries a material id (see materials.ts) and an optional animated-part index.
 */
import earcut from 'earcut';

export type V3 = [number, number, number];
export type V2 = [number, number];
/** Column-major 4x4. */
export type M4 = number[];

export interface PartDef {
  /**
   * 'wheel' spins about the local X axis through `pivot`; 'steer' additionally yaws about Y; 'spin' rotates about Y;
   * 'jet' is water leaping up from `pivot` (`radius` shifts its rhythm), gone when it freezes.
   * Cargo doors follow the upper byte of the instance tint, 0 = shut: 'swing' turns about Y on its hinge at `pivot`, by `radius` radians when open;
   * 'roll' is a curtain that goes up by `radius` metres and lies flat, running to -Z, from the height of `pivot`.
   * In the wind: 'hang' is a board under a bar through `pivot`; it swings to both sides, `radius` = the way its face looks (atan2(z, x)), `rate` = its pace in radians a second, 4.3 if left out. 'skirt' is cloth that hangs
   * free below the height of `pivot` and flaps along its normals; `when` 1: round an umbrella, so that waves run along it.
   * By the clock of the city: 'hand' points up from the middle of a dial at `pivot` that looks along `radius`, and goes round `rate` times in twelve hours: 1 or 12.
   * 'lift' goes up and down `radius` metres from where it is drawn and waits at both ends; `rate` 0 to 1 = where in its round trip it is ahead of the others.
   * 'wipe' is a windscreen wiper of a vehicle under way, drawn where it rests: when it rains or snows it goes up over the glass and back round `pivot`; `radius` and `rate` are x and z of the glass's
   * normal there, `rise` follows its curve, `turn` says how far it goes. 'blade' is the blade between two such arms: it stays upright and goes with their ends from one side to the other, `pivot` is halfway between theirs.
   * A crane at work: 'slew' is all that turns with the jib, around the axis through `pivot`, `radius` radians to either side (0 = as the instance says); 'fall' is the trolley with its ropes and the hook, which hang
   * from the height of `pivot`: `level` = where the hook is drawn below it, and at the same time how far (z) the trolley may go to either side. `rate` 0 to 1 sets cranes on the same roof apart.
   * 'door' is a cabin door: it turns like 'swing', to the right for a positive `radius`, when the instance says that the doors on that side move.
   */
  kind: 'wheel' | 'steer' | 'spin' | 'rigid' | 'jet' | 'swing' | 'roll' | 'door' | 'hang' | 'skirt' | 'hand' | 'lift' | 'wipe' | 'blade' | 'slew' | 'fall';
  pivot: V3;
  /** Wheel radius (m) so spin can be derived from distance travelled; how far doors open. */
  radius?: number;
  /** For wheels: the centre of something that hangs on the wheel, like a pedal. The part then goes round with it but keeps its attitude. */
  level?: V3;
  /** For doors: 0 the leaf itself, 1 something on it that is only there while it is shut, 2 what stays in place and is only there while it is not. */
  when?: 0 | 1 | 2;
  /** Of what swings, turns by the clock or rides: see above. */
  rate?: number;
  /** Of a 'wipe': how far it has to rise from its plane, for the square of the sine and for sine times cosine of its angle, both times the square of the distance to the pivot. Of a 'blade': the length of its arms, and how far it rises halfway across. */
  rise?: V2;
  /** Of a 'wipe' and a 'blade': how far it goes, 1 (if left out) = 1.42 radians to the left as one sees it from inside, less than 0 to the right, between -2 and 2. */
  turn?: number;
}

/** Math.hypot of three numbers, the same to the last bit as V8 has it. That one first puts what it gets into a list of its own, and the models ask for it millions of times. */
export function hyp(x: number, y: number, z: number): number {
  x = Math.abs(x); y = Math.abs(y); z = Math.abs(z); const m = Math.max(x, y, z); if (!(m > 0) || m === Infinity) return m;
  x /= m; y /= m; z /= m; const a = x * x, b = y * y, s = a + b; return Math.sqrt(s + (z * z - (s - a - b))) * m;
}

export const v3 = {
  add: (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  scale: (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a: V3) => hyp(a[0], a[1], a[2]),
  norm: (a: V3): V3 => {
    const l = hyp(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  lerp: (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};

export const m4 = {
  identity: (): M4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul(a: M4, b: M4): M4 {
    const o = new Array<number>(16);
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++)
        o[c * 4 + r] = a[r]! * b[c * 4]! + a[4 + r]! * b[c * 4 + 1]! + a[8 + r]! * b[c * 4 + 2]! + a[12 + r]! * b[c * 4 + 3]!;
    return o;
  },
  translate: (x: number, y: number, z: number): M4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
  scale: (x: number, y = x, z = x): M4 => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
  rotX(a: number): M4 {
    const c = Math.cos(a), s = Math.sin(a);
    return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
  },
  rotY(a: number): M4 {
    const c = Math.cos(a), s = Math.sin(a);
    return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
  },
  rotZ(a: number): M4 {
    const c = Math.cos(a), s = Math.sin(a);
    return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  },
  /** Compose translation * rotY(yaw) * scale. */
  trs: (t: V3, yaw = 0, s = 1): M4 => m4.mul(m4.translate(...t), m4.mul(m4.rotY(yaw), m4.scale(s))),
  point: (m: M4, p: V3): V3 => [
    m[0]! * p[0] + m[4]! * p[1] + m[8]! * p[2] + m[12]!,
    m[1]! * p[0] + m[5]! * p[1] + m[9]! * p[2] + m[13]!,
    m[2]! * p[0] + m[6]! * p[1] + m[10]! * p[2] + m[14]!,
  ],
  /** Transform a normal (assumes no shear; handles non-uniform scale and mirroring). */
  normal(m: M4, n: V3): V3 {
    // inverse-transpose of the upper 3x3 via cofactors
    const a = m[0]!, b = m[4]!, c = m[8]!, d = m[1]!, e = m[5]!, f = m[9]!, g = m[2]!, h = m[6]!, i = m[10]!;
    const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
    const s = det < 0 ? -1 : 1;
    return v3.norm([
      s * ((e * i - f * h) * n[0] + (f * g - d * i) * n[1] + (d * h - e * g) * n[2]),
      s * ((c * h - b * i) * n[0] + (a * i - c * g) * n[1] + (b * g - a * h) * n[2]),
      s * ((b * f - c * e) * n[0] + (c * d - a * f) * n[1] + (a * e - b * d) * n[2]),
    ]);
  },
  det3: (m: M4) =>
    m[0]! * (m[5]! * m[10]! - m[9]! * m[6]!) - m[4]! * (m[1]! * m[10]! - m[9]! * m[2]!) + m[8]! * (m[1]! * m[6]! - m[5]! * m[2]!),
};

/** The way `a` (atan2(z, x)) after a transformation. */
const turnedWay = (m: M4, a: number): number => { const n = m4.normal(m, [Math.cos(a), 0, Math.sin(a)]); return Math.atan2(n[2], n[0]); };
const F0 = new Float64Array(0), I0 = new Int32Array(0);
/** Up to here all numbers of the vertices lie in one piece of memory: thousands of small parts are made and thrown away, and asking for memory is what takes time there. */ const SMALL = 6144;
/** The same numbers in a larger place. The old place is given back at once, not at the next tidying up. */
function widen<T extends Float64Array | Int32Array>(a: T, to: number): T {
  const K = a.constructor as new (x: ArrayBufferLike | number) => T, old = a.buffer as ArrayBuffer; if (a.length && a.byteLength === old.byteLength && old.transfer) return new K(old.transfer(to * a.BYTES_PER_ELEMENT)); const b = new K(to); b.set(a); return b;
}

/**
 * The numbers of a mesh lie in typed arrays. Number arrays would lie in the region of four gigabytes that all JavaScript of a tab shares (shared/room.ts), and one that grows leaves its old
 * self behind there: while the city was built, that was half of everything in it.
 */
export class Geo {
  // room for more than there is: position, normal, uv, material, part, indices
  private P = F0; private N = F0; private T = F0; private M = I0; private R = I0; private I = I0;
  /** So many vertices and indices are there. */ private n = 0; private k = 0;
  // the same arrays without the room, for everybody else
  private vP = F0; private vN = F0; private vT = F0; private vM = I0; private vR = I0; private vI = I0;
  /** Somebody has asked for a triangle between things that are not vertices. */ private odd = false;

  /**
   * The numbers as they are at this moment. They may be changed in place, but whoever adds something has to ask for them again. New vertices come from `v` or `more`, new triangles from `tri`.
   */
  get pos(): Float64Array { return this.vP.length === this.n * 3 ? this.vP : (this.vP = this.P.subarray(0, this.n * 3)); }
  get nrm(): Float64Array { return this.vN.length === this.n * 3 ? this.vN : (this.vN = this.N.subarray(0, this.n * 3)); }
  get uv(): Float64Array { return this.vT.length === this.n * 2 ? this.vT : (this.vT = this.T.subarray(0, this.n * 2)); }
  get mat(): Int32Array { return this.vM.length === this.n ? this.vM : (this.vM = this.M.subarray(0, this.n)); }
  get part(): Int32Array { return this.vR.length === this.n ? this.vR : (this.vR = this.R.subarray(0, this.n)); }
  get idx(): Int32Array { return this.vI.length === this.k ? this.vI : (this.vI = this.I.subarray(0, this.k)); }
  /** Another list of triangles altogether. */ set idx(l: ArrayLike<number>) { const own = new Int32Array(l); this.odd = own.some((i, k) => i !== l[k]); this.I = own; this.k = own.length; this.vI = I0; }

  private grow(to: number): void {
    const { P, N, T, M, R } = this, c = M.length, n = Math.max(to, c < SMALL ? c * 4 : c * 2, 96); this.vP = this.vN = this.vT = F0; this.vM = this.vR = I0;
    if (n >= SMALL) { this.P = widen(P, n * 3); this.N = widen(N, n * 3); this.T = widen(T, n * 2); this.M = widen(M, n); this.R = widen(R, n); return; }
    const b = new ArrayBuffer(n * 72); this.P = new Float64Array(b, 0, n * 3); this.N = new Float64Array(b, n * 24, n * 3); this.T = new Float64Array(b, n * 48, n * 2); this.M = new Int32Array(b, n * 64, n); this.R = new Int32Array(b, n * 68, n);
    if (c) { this.P.set(P); this.N.set(N); this.T.set(T); this.M.set(M); this.R.set(R); }
  }
  private growIdx(to: number): void { const c = this.I.length; this.I = widen(this.I, Math.max(to, c < SMALL ? c * 4 : c * 2, 144)); this.vI = I0; }

  /** Animated parts. Vertex part index p refers to parts[p-1]; 0 means rigid. */
  parts: PartDef[] = [];

  /** Current material / part applied to new vertices. */
  private m = 0;
  private p = 0;

  get vertexCount() { return this.n; }
  get triangleCount() { return this.k / 3; }

  /** Set the material used by subsequent calls. */
  use(material: number): this { this.m = material; return this; }

  /** Begin an animated part; every vertex added until endPart() belongs to it. */
  beginPart(def: PartDef): this { this.parts.push(def); this.p = this.parts.length; return this; }
  endPart(): this { this.p = 0; return this; }

  v(p: V3, n: V3, u = 0, v = 0): number {
    const i = this.n; if (i === this.M.length) this.grow(i + 1); const { P, N, T } = this, j = i * 3;
    P[j] = p[0]; P[j + 1] = p[1]; P[j + 2] = p[2]; N[j] = n[0]; N[j + 1] = n[1]; N[j + 2] = n[2]; T[i * 2] = u; T[i * 2 + 1] = v; this.M[i] = this.m; this.R[i] = this.p;
    this.n = i + 1; return i;
  }

  tri(a: number, b: number, c: number): this {
    const i = this.k; if (i + 3 > this.I.length) this.growIdx(i + 3); const I = this.I, all = a + b + c; if ((all | 0) !== all) this.odd = true;
    I[i] = a; I[i + 1] = b; I[i + 2] = c; this.k = i + 3; return this;
  }

  /** Adds so many vertices, all zero and without a material, and says which is the first: for makers of thousands of small things, who write into the arrays themselves. */
  more(vertices: number): number { const i = this.n; if (i + vertices > this.M.length) this.grow(i + vertices); this.n = i + vertices; return i; }

  /** Flat triangle, CCW. */
  face3(a: V3, b: V3, c: V3): this {
    const n = v3.norm(v3.cross(v3.sub(b, a), v3.sub(c, a)));
    const [ua, ub, uc] = planarUV(n, [a, b, c]);
    return this.tri(this.v(a, n, ...ua!), this.v(b, n, ...ub!), this.v(c, n, ...uc!));
  }

  /** Flat quad a,b,c,d CCW. UV origin at a, u along a→b, v along a→d, in metres (or pass explicit uv corners). */
  quad(a: V3, b: V3, c: V3, d: V3, uv?: [V2, V2, V2, V2]): this {
    let n = v3.cross(v3.sub(c, a), v3.sub(d, b));
    n = v3.norm(n);
    const w0 = v3.len(v3.sub(b, a)), w1 = v3.len(v3.sub(c, d));
    const h0 = v3.len(v3.sub(d, a)), h1 = v3.len(v3.sub(c, b));
    const t = uv ?? [[0, 0], [w0, 0], [w1, h1], [0, h0]];
    const i = this.v(a, n, ...t[0]!);
    this.v(b, n, ...t[1]!);
    this.v(c, n, ...t[2]!);
    this.v(d, n, ...t[3]!);
    return this.tri(i, i + 1, i + 2).tri(i, i + 2, i + 3);
  }

  /** Both-sided thin quad (signs, railings, flags). */
  quad2(a: V3, b: V3, c: V3, d: V3): this { return this.quad(a, b, c, d).quad(b, a, d, c); }

  /** Axis-aligned box from centre and full size. `skip` omits faces by letter: x X y Y z Z (lower = negative side). */
  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, skip = ''): this {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    if (!skip.includes('Z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    if (!skip.includes('z')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    if (!skip.includes('X')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    if (!skip.includes('x')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (!skip.includes('Y')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    if (!skip.includes('y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    return this;
  }

  /** Box with chamfered edges – catches highlights, use for anything seen up close. */
  bevelBox(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, b = 0.02): this {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    b = Math.min(b, hx * 0.98, hy * 0.98, hz * 0.98);
    const P = (x: number, y: number, z: number): V3 => [cx + x, cy + y, cz + z];
    const ix = hx - b, iy = hy - b, iz = hz - b;
    // faces
    this.quad(P(-ix, -iy, hz), P(ix, -iy, hz), P(ix, iy, hz), P(-ix, iy, hz));
    this.quad(P(ix, -iy, -hz), P(-ix, -iy, -hz), P(-ix, iy, -hz), P(ix, iy, -hz));
    this.quad(P(hx, -iy, iz), P(hx, -iy, -iz), P(hx, iy, -iz), P(hx, iy, iz));
    this.quad(P(-hx, -iy, -iz), P(-hx, -iy, iz), P(-hx, iy, iz), P(-hx, iy, -iz));
    this.quad(P(-ix, hy, iz), P(ix, hy, iz), P(ix, hy, -iz), P(-ix, hy, -iz));
    this.quad(P(-ix, -hy, -iz), P(ix, -hy, -iz), P(ix, -hy, iz), P(-ix, -hy, iz));
    // edges
    for (const s of [1, -1]) for (const t of [1, -1]) {
      const f = s * t > 0;
      const q = (a: V3, bb: V3, c: V3, d: V3) => (f ? this.quad(a, bb, c, d) : this.quad(bb, a, d, c));
      q(P(-ix, s * hy, t * iz), P(-ix, s * iy, t * hz), P(ix, s * iy, t * hz), P(ix, s * hy, t * iz));
      q(P(s * hx, t * iy, -iz), P(s * ix, t * hy, -iz), P(s * ix, t * hy, iz), P(s * hx, t * iy, iz));
      q(P(t * ix, -iy, s * hz), P(t * hx, -iy, s * iz), P(t * hx, iy, s * iz), P(t * ix, iy, s * hz));
    }
    // corners
    for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) {
      const a = P(x * hx, y * iy, z * iz), bb = P(x * ix, y * hy, z * iz), c = P(x * ix, y * iy, z * hz);
      if (x * y * z > 0) this.face3(a, bb, c); else this.face3(a, c, bb);
    }
    return this;
  }

  /** Cylinder / cone frustum between two points. */
  cylinder(a: V3, b: V3, r0: number, r1 = r0, segs = 16, caps: boolean | 'top' | 'bottom' = true): this {
    const ax = v3.sub(b, a), L = v3.len(ax) || 1e-6, w = v3.scale(ax, 1 / L);
    const [t, s] = basis(w);
    const base = this.vertexCount;
    const slope = (r0 - r1) / L;
    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI * 2, c = Math.cos(ang), d = Math.sin(ang);
      const dir: V3 = [t[0] * c + s[0] * d, t[1] * c + s[1] * d, t[2] * c + s[2] * d];
      const n = v3.norm([dir[0] + w[0] * slope, dir[1] + w[1] * slope, dir[2] + w[2] * slope]);
      this.v(v3.add(a, v3.scale(dir, r0)), n, (ang * Math.max(r0, r1)), 0);
      this.v(v3.add(b, v3.scale(dir, r1)), n, (ang * Math.max(r0, r1)), L);
    }
    for (let i = 0; i < segs; i++) {
      const k = base + i * 2;
      this.tri(k, k + 2, k + 3).tri(k, k + 3, k + 1);
    }
    if ((caps === true || caps === 'top') && r1 > 1e-5) this.disc(b, w, r1, segs);
    if ((caps === true || caps === 'bottom') && r0 > 1e-5) this.disc(a, v3.scale(w, -1), r0, segs);
    return this;
  }

  /** Flat disc facing n. */
  disc(c: V3, n: V3, r: number, segs = 16): this {
    const [t, s] = basis(n);
    const k = this.v(c, n, 0, 0);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r;
      this.v([c[0] + t[0] * x + s[0] * y, c[1] + t[1] * x + s[1] * y, c[2] + t[2] * x + s[2] * y], n, x, y);
    }
    for (let i = 0; i < segs; i++) this.tri(k, k + 1 + i, k + 2 + i);
    return this;
  }

  /**
   * Surface of revolution about the vertical axis through (cx, cz). Profile is [radius, y] listed bottom→top for an
   * outward-facing skin. Points repeated twice create a hard crease.
   */
  lathe(cx: number, cz: number, profile: V2[], segs = 32, arc: [number, number] = [0, Math.PI * 2]): this {
    const n = profile.length;
    const nr: V2[] = profile.map((_, i) => {
      let a = i, b = i;
      const same = (p: number, q: number) => Math.hypot(profile[p]![0] - profile[q]![0], profile[p]![1] - profile[q]![1]) < 1e-6;
      if (i > 0 && !same(i - 1, i)) a = i - 1;
      if (i < n - 1 && !same(i + 1, i)) b = i + 1;
      const dr = profile[b]![0] - profile[a]![0], dy = profile[b]![1] - profile[a]![1];
      const l = Math.hypot(dr, dy) || 1;
      return [dy / l, -dr / l];
    });
    const base = this.vertexCount;
    let vlen = 0;
    const vs = profile.map((p, i) => (i ? (vlen += Math.hypot(p[0] - profile[i - 1]![0], p[1] - profile[i - 1]![1])) : 0));
    const rm = Math.max(...profile.map((p) => p[0]));
    for (let j = 0; j <= segs; j++) {
      const a = arc[0] + ((arc[1] - arc[0]) * j) / segs, c = Math.cos(a), s = Math.sin(a);
      for (let i = 0; i < n; i++) {
        const [r, y] = profile[i]!, [nn, ny] = nr[i]!;
        this.v([cx + c * r, y, cz - s * r], [c * nn, ny, -s * nn], a * rm, vs[i]!);
      }
    }
    for (let j = 0; j < segs; j++)
      for (let i = 0; i < n - 1; i++) {
        if (Math.hypot(profile[i]![0] - profile[i + 1]![0], profile[i]![1] - profile[i + 1]![1]) < 1e-6) continue;
        const a = base + j * n + i, b = a + n;
        this.tri(a, b, b + 1).tri(a, b + 1, a + 1);
      }
    return this;
  }

  ellipsoid(c: V3, r: V3, segs = 16, rings = 10): this {
    const base = this.vertexCount;
    for (let i = 0; i <= rings; i++) {
      const ph = (i / rings) * Math.PI, y = -Math.cos(ph), q = Math.sin(ph);
      for (let j = 0; j <= segs; j++) {
        const a = (j / segs) * Math.PI * 2, x = Math.cos(a) * q, z = -Math.sin(a) * q;
        this.v([c[0] + x * r[0], c[1] + y * r[1], c[2] + z * r[2]], v3.norm([x / r[0], y / r[1], z / r[2]]), a * r[0], ph * r[1]);
      }
    }
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < segs; j++) {
        const a = base + i * (segs + 1) + j, b = a + 1, d = a + segs + 1, e = d + 1;
        this.tri(a, b, e).tri(a, e, d);
      }
    return this;
  }

  /** Round tube along a polyline, with mitred joints. */
  tube(path: V3[], r: number | ((t: number) => number), segs = 8, caps = true): this {
    const rad = typeof r === 'number' ? () => r : r;
    const base = this.vertexCount, n = path.length;
    let [t, s] = basis(v3.norm(v3.sub(path[1]!, path[0]!)));
    let len = 0;
    for (let i = 0; i < n; i++) {
      const d = v3.norm(v3.sub(path[Math.min(n - 1, i + 1)]!, path[Math.max(0, i - 1)]!));
      // parallel transport
      t = v3.norm(v3.sub(t, v3.scale(d, v3.dot(t, d))));
      s = v3.cross(d, t);
      if (i) len += v3.len(v3.sub(path[i]!, path[i - 1]!));
      const R = rad(i / (n - 1));
      for (let j = 0; j <= segs; j++) {
        const a = (j / segs) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a);
        const dir: V3 = [t[0] * c + s[0] * q, t[1] * c + s[1] * q, t[2] * c + s[2] * q];
        this.v(v3.add(path[i]!, v3.scale(dir, R)), dir, a * R, len);
      }
    }
    for (let i = 0; i < n - 1; i++)
      for (let j = 0; j < segs; j++) {
        const a = base + i * (segs + 1) + j, b = a + segs + 1;
        this.tri(a, a + 1, b + 1).tri(a, b + 1, b);
      }
    if (caps) {
      const r0 = rad(0), r1 = rad(1);
      if (r0 > 1e-4) this.disc(path[0]!, v3.norm(v3.sub(path[0]!, path[1]!)), r0, segs);
      if (r1 > 1e-4) this.disc(path[n - 1]!, v3.norm(v3.sub(path[n - 1]!, path[n - 2]!)), r1, segs);
    }
    return this;
  }

  /**
   * Extrude a horizontal ring [x0,z0,x1,z1,…] (counter-clockwise seen from above) from y0 to y1.
   * Side UVs run in metres along the perimeter / height.
   */
  extrude(ring: number[], y0: number, y1: number, opts: { top?: boolean; bottom?: boolean; sides?: boolean; topMat?: number; holes?: number[][] } = {}): this {
    const { top = true, bottom = false, sides = true, topMat, holes = [] } = opts;
    if (sides)
      for (const r of [ring, ...holes]) {
        const n = r.length / 2;
        let u = 0;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const ax = r[i * 2]!, az = r[i * 2 + 1]!, bx = r[j * 2]!, bz = r[j * 2 + 1]!;
          const L = Math.hypot(bx - ax, bz - az);
          if (L < 1e-4) continue;
          this.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [[u, 0], [u + L, 0], [u + L, y1 - y0], [u, y1 - y0]]);
          u += L;
        }
      }
    const keep = this.m;
    if (top) { if (topMat !== undefined) this.m = topMat; this.cap(ring, y1, true, holes); this.m = keep; }
    if (bottom) this.cap(ring, y0, false, holes);
    return this;
  }

  /** Triangulated horizontal polygon. */
  cap(ring: number[], y: number | ((x: number, z: number) => number), up = true, holes: number[][] = []): this {
    const flat = ring.slice(), hi: number[] = [];
    for (const h of holes) { hi.push(flat.length / 2); flat.push(...h); }
    const t = earcut(flat, hi, 2);
    const base = this.vertexCount, n: V3 = [0, up ? 1 : -1, 0];
    for (let i = 0; i < flat.length; i += 2) {
      const x = flat[i]!, z = flat[i + 1]!;
      this.v([x, typeof y === 'number' ? y : y(x, z), z], n, x, z);
    }
    for (let i = 0; i < t.length; i += 3) {
      const a = t[i]!, b = t[i + 1]!, c = t[i + 2]!;
      // choose winding from the actual geometry so callers need not care
      const cr = (flat[b * 2]! - flat[a * 2]!) * (flat[c * 2 + 1]! - flat[a * 2 + 1]!) - (flat[c * 2]! - flat[a * 2]!) * (flat[b * 2 + 1]! - flat[a * 2 + 1]!);
      if (cr < 0 === up) this.tri(base + a, base + b, base + c);
      else this.tri(base + a, base + c, base + b);
    }
    return this;
  }

  /**
   * Smooth parametric surface. f(u,v) for u,v in 0..1; normal = dP/du x dP/dv, so orient u/v accordingly
   * (e.g. u to the viewer's right, v up, gives a surface facing the viewer).
   */
  surface(nu: number, nv: number, f: (u: number, v: number) => V3, opts: { uv?: (u: number, v: number) => V2; mat?: (u: number, v: number) => number; flip?: boolean } = {}): this {
    const base = this.vertexCount, e = 1e-3, keep = this.m;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv, p = f(u, v);
        const du = v3.sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v));
        const dv = v3.sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e)));
        let n = v3.cross(du, dv);
        if (v3.len(n) < 1e-14) {
          // degenerate pole: nudge inward
          const uu = u < 0.5 ? u + 4 * e : u - 4 * e, vv = v < 0.5 ? v + 4 * e : v - 4 * e;
          n = v3.cross(v3.sub(f(uu + e, vv), f(uu - e, vv)), v3.sub(f(uu, vv + e), f(uu, vv - e)));
        }
        n = v3.norm(n);
        if (opts.flip) n = v3.scale(n, -1);
        const t = opts.uv ? opts.uv(u, v) : ([u, v] as V2);
        this.v(p, n, t[0], t[1]);
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1;
        if (opts.mat) {
          const id = opts.mat((i + 0.5) / nu, (j + 0.5) / nv);
          // materials are per-vertex & flat: duplicate the quad's vertices
          const q = [a, b, c, d].map((k) => {
            this.m = id; const { P, N, T } = this;
            return this.v([P[k * 3]!, P[k * 3 + 1]!, P[k * 3 + 2]!], [N[k * 3]!, N[k * 3 + 1]!, N[k * 3 + 2]!], T[k * 2]!, T[k * 2 + 1]!);
          });
          if (opts.flip) this.tri(q[0]!, q[2]!, q[1]!).tri(q[0]!, q[3]!, q[2]!);
          else this.tri(q[0]!, q[1]!, q[2]!).tri(q[0]!, q[2]!, q[3]!);
        } else if (opts.flip) this.tri(a, c, b).tri(a, d, c);
        else this.tri(a, b, c).tri(a, c, d);
      }
    this.m = keep;
    return this;
  }

  /** Loft through equal-length point rows (each row runs in the u direction). Normals are smoothed across the grid. */
  loft(rows: V3[][], opts: { closed?: boolean; mat?: (i: number, j: number) => number; flip?: boolean } = {}): this {
    const nv = rows.length, nu = rows[0]!.length, closed = !!opts.closed, keep = this.m;
    const at = (i: number, j: number) => rows[Math.min(nv - 1, Math.max(0, j))]![closed ? (i + nu) % nu : Math.min(nu - 1, Math.max(0, i))]!;
    const cols = closed ? nu : nu - 1;
    const N: V3[][] = [], UV: V2[][] = [];
    for (let j = 0; j < nv; j++) {
      N[j] = []; UV[j] = [];
      let u = 0;
      for (let i = 0; i <= cols; i++) {
        const du = v3.sub(at(i + 1, j), at(i - 1, j)), dv = v3.sub(at(i, j + 1), at(i, j - 1));
        let n = v3.cross(du, dv);
        // a row that collapses to a point has no tangent of its own: borrow the neighbouring row's
        for (const k of [1, -1, 2, -2]) {
          if (v3.len(n) > 1e-12) break;
          n = v3.cross(v3.sub(at(i + 1, j + k), at(i - 1, j + k)), v3.sub(at(i, j + Math.max(k, 0) + 1), at(i, j + Math.min(k, 0) - 1)));
        }
        n = v3.len(n) > 1e-12 ? v3.norm(n) : [0, 1, 0];
        if (opts.flip) n = v3.scale(n, -1);
        if (i) u += v3.len(v3.sub(at(i, j), at(i - 1, j)));
        N[j]!.push(n);
        UV[j]!.push([u, j ? UV[j - 1]![i]![1] + v3.len(v3.sub(at(i, j), at(i, j - 1))) : 0]);
      }
    }
    if (!opts.mat) {
      const base = this.vertexCount;
      for (let j = 0; j < nv; j++) for (let i = 0; i <= cols; i++) this.v(at(i, j), N[j]![i]!, ...UV[j]![i]!);
      for (let j = 0; j < nv - 1; j++)
        for (let i = 0; i < cols; i++) {
          const a = base + j * (cols + 1) + i, b = a + 1, c = a + cols + 2, d = a + cols + 1;
          if (opts.flip) this.tri(a, c, b).tri(a, d, c); else this.tri(a, b, c).tri(a, c, d);
        }
    } else
      for (let j = 0; j < nv - 1; j++)
        for (let i = 0; i < cols; i++) {
          this.m = opts.mat(i, j);
          const q = ([[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const).map(([x, y]) => this.v(at(x, y), N[y]![x]!, ...UV[y]![x]!));
          if (opts.flip) this.tri(q[0]!, q[2]!, q[1]!).tri(q[0]!, q[3]!, q[2]!);
          else this.tri(q[0]!, q[1]!, q[2]!).tri(q[0]!, q[2]!, q[3]!);
        }
    this.m = keep;
    return this;
  }

  /** Append another mesh, optionally transformed. Animated parts are re-based (pivots transformed). */
  append(o: Geo, m?: M4): this {
    const base = this.n, pb = this.parts.length, n = o.n, k = o.k, start = this.k, flip = m ? m4.det3(m) < 0 : false; this.more(n); if (start + k > this.I.length) this.growIdx(start + k);
    const { P, N, T, M, R, I } = this, { P: p, N: q, T: t, M: mat, R: part, I: idx } = o;
    if (!m) { P.set(p.subarray(0, n * 3), base * 3); N.set(q.subarray(0, n * 3), base * 3); }
    else { // m4.point and m4.normal written out, step by step the same, without new arrays for every point
      const [a, d, g, , b, e, h, , c, f, i, , x, y, z] = m as [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number];
      const s = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g) < 0 ? -1 : 1, xx = e * i - f * h, xy = f * g - d * i, xz = d * h - e * g, yx = c * h - b * i, yy = a * i - c * g, yz = b * g - a * h, zx = b * f - c * e, zy = c * d - a * f, zz = a * e - b * d;
      for (let j = 0, w = base * 3; j < n * 3; j += 3, w += 3) {
        const u = p[j]!, v = p[j + 1]!, r = p[j + 2]!; P[w] = a * u + b * v + c * r + x; P[w + 1] = d * u + e * v + f * r + y; P[w + 2] = g * u + h * v + i * r + z;
        const nx = q[j]!, ny = q[j + 1]!, nz = q[j + 2]!, X = s * (xx * nx + xy * ny + xz * nz), Y = s * (yx * nx + yy * ny + yz * nz), Z = s * (zx * nx + zy * ny + zz * nz), l = hyp(X, Y, Z) || 1; N[w] = X / l; N[w + 1] = Y / l; N[w + 2] = Z / l;
      }
    }
    T.set(t.subarray(0, n * 2), base * 2); M.set(mat.subarray(0, n), base); for (let i = 0; i < n; i++) R[base + i] = part[i]! ? part[i]! + pb : this.p;
    for (let i = 0; i < k; i += 3) { const w = start + i; I[w] = idx[i]! + base; I[w + 1] = idx[flip ? i + 2 : i + 1]! + base; I[w + 2] = idx[flip ? i + 1 : i + 2]! + base; }
    this.k = start + k; if (o.odd) this.odd = true;
    for (const q of o.parts) this.parts.push({ ...q, pivot: m ? m4.point(m, q.pivot) : q.pivot, ...(m && (q.kind === 'hang' || q.kind === 'hand') && { radius: turnedWay(m, q.radius ?? 0) }), ...(q.level && { level: m ? m4.point(m, q.level) : q.level }) });
    return this;
  }

  clone(): Geo { return new Geo().append(this); }
  transformed(m: M4): Geo { return new Geo().append(this, m); }

  /** Recompute smooth normals, splitting where faces meet at more than `creaseDeg`. Also splits by material. */
  smooth(creaseDeg = 40): this {
    const cos = Math.cos((creaseDeg * Math.PI) / 180), nt = this.triangleCount;
    const { pos, uv, mat, part, idx } = this, key = (i: number) => `${Math.round(pos[i * 3]! * 2e3)},${Math.round(pos[i * 3 + 1]! * 2e3)},${Math.round(pos[i * 3 + 2]! * 2e3)}`;
    const fn: V3[] = [], at = new Map<string, number[]>();
    for (let t = 0; t < nt; t++) {
      const [a, b, c] = [0, 1, 2].map((k) => { const i = idx[t * 3 + k]! * 3; return [pos[i]!, pos[i + 1]!, pos[i + 2]!] as V3; });
      fn.push(v3.cross(v3.sub(b!, a!), v3.sub(c!, a!))); // area weighted
      for (let k = 0; k < 3; k++) { const s = key(idx[t * 3 + k]!); let l = at.get(s); if (!l) at.set(s, (l = [])); l.push(t); }
    }
    const o = new Geo(), cache = new Map<string, number>();
    o.parts = this.parts;
    for (let t = 0; t < nt; t++) {
      const f = v3.norm(fn[t]!), out: number[] = [];
      for (let k = 0; k < 3; k++) {
        const i = idx[t * 3 + k]!, s = key(i);
        let n: V3 = [0, 0, 0];
        for (const q of at.get(s)!) if (v3.dot(v3.norm(fn[q]!), f) >= cos) n = v3.add(n, fn[q]!);
        n = v3.norm(n);
        const id = `${s}|${n.map((x) => Math.round(x * 200)).join()}|${mat[i]}|${part[i]}|${Math.round(uv[i * 2]! * 1e3)},${Math.round(uv[i * 2 + 1]! * 1e3)}`;
        let j = cache.get(id);
        if (j === undefined) {
          o.m = mat[i]!; o.p = part[i]!;
          j = o.v([pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!], n, uv[i * 2]!, uv[i * 2 + 1]!);
          cache.set(id, j);
        }
        out.push(j);
      }
      o.tri(out[0]!, out[1]!, out[2]!);
    }
    this.P = o.P; this.N = o.N; this.T = o.T; this.M = o.M; this.R = o.R; this.I = o.I; this.n = o.n; this.k = o.k; this.vP = this.vN = this.vT = F0; this.vM = this.vR = this.vI = I0;
    return this;
  }

  bounds(): { min: V3; max: V3 } {
    const min: V3 = [Infinity, Infinity, Infinity], max: V3 = [-Infinity, -Infinity, -Infinity];
    const { pos } = this; for (let i = 0; i < pos.length; i++) {
      const k = i % 3, v = pos[i]!;
      if (v < min[k]!) min[k] = v;
      if (v > max[k]!) max[k] = v;
    }
    return { min, max };
  }

  /** Throws if the mesh is malformed. Call from tests; cheap enough for model code. */
  validate(name = 'geo'): this {
    const n = this.vertexCount;
    const bad = (m: string) => { throw new Error(`${name}: ${m}`); };
    if (this.odd) bad('a triangle asks for something that is not a vertex');
    for (const a of [this.pos, this.nrm, this.uv]) for (const x of a) if (!Number.isFinite(x)) bad('non-finite attribute');
    for (let i = 0; i < n; i++) { const l = hyp(this.nrm[i * 3]!, this.nrm[i * 3 + 1]!, this.nrm[i * 3 + 2]!); if (l < 0.9 || l > 1.1) bad(`normal ${i} has length ${l.toFixed(3)}`); }
    for (const i of this.idx) if (i < 0 || i >= n || (i | 0) !== i) bad(`bad index ${i}`);
    return this;
  }
}

/** Two unit vectors perpendicular to w, right-handed: t x s = w. */
export function basis(w: V3): [V3, V3] {
  const up: V3 = Math.abs(w[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0];
  const t = v3.norm(v3.cross(up, w));
  return [t, v3.cross(w, t)];
}

function planarUV(n: V3, pts: V3[]): V2[] {
  const [t, s] = basis(n);
  return pts.map((p) => [v3.dot(p, t), v3.dot(p, s)]);
}

/** Small deterministic PRNG so every build of the city is identical. */
export function rng(seed: number): () => number {
  let a = (seed | 0) + 0x6d2b79f5;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
