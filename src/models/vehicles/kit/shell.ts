/**
 * Body shell = four design surfaces (side, top, front, rear) blended with superelliptic, curvature-continuous edges.
 * Everything on a vehicle is a projection onto this one implicit surface, so highlights run through panel joints.
 *
 * Unrolled coordinates: u runs around the plan outline from front centre (0) along the RIGHT side to rear centre (uEnd),
 * y is height. The left side is mirrored by the caller.
 */
import { v3, type V2, type V3 } from '../../../core/geo.ts';
import type { Hit } from './patch.ts';

export interface ShellDef {
  /** Half width at (z, y). */ side(z: number, y: number): number;
  /** Height of hood / glasshouse / deck at (x ≥ 0, z). */ top(x: number, z: number): number;
  /** z of the nose at (x, y). */ front(x: number, y: number): number;
  /** z of the tail at (x, y). */ rear(x: number, y: number): number;
  /** Plan corner extents [inboard, lengthwise] at height y. */ cornerF(y: number): V2; cornerR(y: number): V2;
  /** Side-to-top edge extents [inboard, down]. */ edge(z: number): V2;
  /** The boot lid overhangs what is below it. */ lip?: boolean;
  /** Blend exponents: 2 = circular, > 2 = softer lead-in. */ pPlan?: number; pEdge?: number;
  /** Centres of the projection fans at the corners. */ fan: { x: number; zf: number; zr: number; rf: number; rr: number };
}

export class Shell {
  readonly u1: number; readonly u2: number; readonly u3: number; readonly u4: number; readonly uEnd: number;
  private readonly pp: number;
  private readonly pe: number;
  private readonly zm: number;

  constructor(readonly d: ShellDef) {
    const f = d.fan;
    this.u1 = f.x;
    this.u2 = this.u1 + (f.rf * Math.PI) / 2;
    this.u3 = this.u2 + f.zr - f.zf;
    this.u4 = this.u3 + (f.rr * Math.PI) / 2;
    this.uEnd = this.u4 + f.x;
    this.pp = d.pPlan ?? 2.4;
    this.pe = d.pEdge ?? 2.3;
    this.zm = (f.zf + f.zr) / 2;
  }

  /** Approximate signed distance, negative inside. */
  F(x: number, y: number, z: number): number {
    const d = this.d;
    if (x < 0) x = -x;
    const aS = x - d.side(z, y), fr = z < this.zm;
    const aE = fr ? d.front(x, y) - z : z - d.rear(x, y);
    const c = fr ? d.cornerF(y) : d.cornerR(y);
    const aP = blend(aS, aE, c[0], c[1], this.pp);
    const e = d.edge(z);
    return blend(aP, y - d.top(x, z), e[0], e[1], this.pe);
  }

  normal(p: V3): V3 {
    const h = 5e-4, [x, y, z] = p;
    const n = v3.norm([this.F(x + h, y, z) - this.F(x - h, y, z), this.F(x, y + h, z) - this.F(x, y - h, z), this.F(x, y, z + h) - this.F(x, y, z - h)]);
    if (Math.abs(x) < 1e-6) { n[0] = 0; return v3.norm(n); }
    return n;
  }

  /** First surface crossing going outwards from an inside point. */
  private cast(o: V3, dir: V3, tmax: number): V3 {
    const f = (t: number) => this.F(o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t);
    let a = 0, b = tmax, fa = f(a), fb = f(b);
    // origin outside: the wing may stand higher than the lid beside it, then the body begins further out; else walk inwards
    if (fa > 0 && dir[1] === 0) for (let t = 0.05; t < tmax && fa > 0; t += 0.05) { const ft = f(t); if (ft < 0) { a = t; fa = ft; } }
    if (fa > 0) {
      b = 0; fb = fa; a = -0.05;
      while ((fa = f(a)) > 0 && a > -1.5) a -= 0.05;
    }
    while (fb < 0 && b < tmax + 4) { a = b; fa = fb; b += 0.4; fb = f(b); } // surface further out than expected
    let t = b;
    for (let i = 0, s = 0; i < 40 && b - a > 1e-7; i++) {
      t = i % 3 === 2 ? (a + b) / 2 : (a * fb - b * fa) / (fb - fa);
      if (!(t > a && t < b)) t = (a + b) / 2;
      const ft = f(t);
      if (Math.abs(ft) < 1e-8) break;
      if (ft < 0) { a = t; fa = ft; if (s === -1) fb *= 0.5; s = -1; } else { b = t; fb = ft; if (s === 1) fa *= 0.5; s = 1; }
    }
    return [o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t];
  }
  private done(p: V3): Hit { return { p, n: this.normal(p) }; }

  /** Plan-view ray for u: inside base point and outward direction. */
  ray(u: number): { o: V2; d: V2 } {
    const f = this.d.fan, h = Math.PI / 2;
    if (u <= this.u1) return { o: [Math.max(0, u), f.zf], d: [0, -1] };
    if (u < this.u2) { const a = ((u - this.u1) / (this.u2 - this.u1)) * h; return { o: [f.x, f.zf], d: [Math.sin(a), -Math.cos(a)] }; }
    if (u <= this.u3) return { o: [f.x, f.zf + u - this.u2], d: [1, 0] };
    if (u < this.u4) { const a = ((u - this.u3) / (this.u4 - this.u3)) * h; return { o: [f.x, f.zr], d: [Math.cos(a), Math.sin(a)] }; }
    return { o: [Math.max(0, this.uEnd - u), f.zr], d: [0, 1] };
  }

  /** Point of the body side / nose / tail at unrolled position (u, y). */
  belt(u: number, y: number): Hit {
    const { o, d } = this.ray(u);
    return this.done(this.cast([o[0], y, o[1]], [d[0], 0, d[1]], 1.4));
  }
  /** Point of the upper surfaces at plan position (x, z). */
  over(x: number, z: number): Hit {
    const y = this.d.top(Math.abs(x), z);
    // under the lip of a boot lid or a roof the usual start would be behind the car or below the overhang, and what is down there be taken for the lid
    if (this.d.lip && z > this.zm && this.F(x, y - 0.06, z) < 0) return this.done(this.cast([x, y - 0.06, z], [0, 1, 0], 0.16));
    return this.done(this.cast([x, y - 0.35, z], [0, 1, 0], 0.45));
  }
  /** Mesh seam where side turns into top: the 45° point of the section at u. */
  crest(u: number): Hit & { y: number } {
    const { o, d } = this.ray(u), e = this.d.edge(o[1] + d[1] * 0.4);
    let y = this.d.top(o[0], o[1] + d[1] * 0.2), t = 0.4;
    for (let i = 0; i < 7; i++) {
      const p = this.cast([o[0], y - e[1] * 1.1, o[1]], [d[0], 0, d[1]], 1.4);
      t = Math.hypot(p[0] - o[0], p[2] - o[1]);
      const q = Math.max(0.02, t - e[0] * 0.5);
      y += (this.d.top(o[0] + d[0] * q, o[1] + d[1] * q) - y) * 0.8;
    }
    const s = Math.SQRT1_2, r = 0.16;
    const h = this.done(this.cast([o[0] + d[0] * (t - r), y - r, o[1] + d[1] * (t - r)], [d[0] * s, s, d[1] * s], 0.6));
    if (o[0] === 0 && d[0] === 0) { h.p[0] = 0; h.n[0] = 0; h.n = v3.norm(h.n); }
    return { ...h, y: h.p[1] };
  }

  /** Right-flank point at side-view position (z, y). */
  flank(z: number, y: number): Hit { return this.done(this.cast([this.d.fan.x, y, z], [1, 0, 0], 1.4)); }
  /** Nose (or tail) point at front-view position (x, y). */
  face(x: number, y: number, rear = false): Hit {
    const f = this.d.fan;
    return this.done(this.cast([x, y, rear ? f.zr : f.zf], [0, 0, rear ? 1 : -1], 1.4));
  }

  /** u of a side-view position z at height y. */
  uz(z: number, y = 0.6): number {
    const f = this.d.fan;
    if (z >= f.zf && z <= f.zr) return this.u2 + z - f.zf;
    const p = this.cast([f.x, y, z], [1, 0, 0], 1.4);
    return z < f.zf ? this.u1 + Math.atan2(p[0] - f.x, f.zf - z) * f.rf : this.u3 + Math.atan2(z - f.zr, p[0] - f.x) * f.rr;
  }
  /** u of a front-view position x on the nose (or tail) at height y. */
  ux(x: number, y = 0.6, rear = false): number {
    const f = this.d.fan;
    if (x <= f.x) return rear ? this.uEnd - x : x;
    const p = this.cast([x, y, rear ? f.zr : f.zf], [0, 0, rear ? 1 : -1], 1.4);
    return rear ? this.u3 + Math.atan2(p[2] - f.zr, x - f.x) * f.rr : this.u1 + Math.atan2(x - f.x, f.zf - p[2]) * f.rf;
  }
}

/** Superelliptic intersection of two half-spaces with extents ra, rb. */
function blend(a: number, b: number, ra: number, rb: number, p: number): number {
  const s = 1 + a / ra, t = 1 + b / rb;
  if (s <= 0 && t <= 0) return Math.max(a, b);
  if (t <= 0) return a;
  if (s <= 0) return b;
  const sp = Math.pow(s, p), tp = Math.pow(t, p), m = sp + tp;
  return (Math.pow(m, 1 / p) - 1) * ((ra * sp + rb * tp) / m);
}
