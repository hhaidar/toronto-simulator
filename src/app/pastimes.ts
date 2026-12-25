/** What people have in their hands while they do nothing in particular. First of all cigarettes and vapes: the thing itself, the smoke that climbs from it, the breath after a drag, ash. */
import { Geo } from '../core/geo.ts';
import { defineMaterial } from '../core/materials.ts';
import { ACT, PFLAG, type PedState } from '../sim/types.ts';
import { SMOKE } from '../render/fx/index.ts';
import type { Crowd } from '../world/crowd.ts';
import type { Objects } from '../world/objects.ts';

/** How many cigarettes and vapes can be seen at once. */
export const SMOKERS = 16;
const paper = defineMaterial('smoke.paper', { color: [0.93, 0.92, 0.89], rough: 0.95, noSnow: true }), cork = defineMaterial('smoke.cork', { color: [0.72, 0.46, 0.24], rough: 0.9, noSnow: true }), ash = defineMaterial('smoke.ash', { color: [0.34, 0.33, 0.32], rough: 1, noSnow: true });
const shell = defineMaterial('vape.shell', { color: [1, 1, 1], rough: 0.35, tint: true, noSnow: true }), mouth = defineMaterial('vape.mouth', { color: [0.03, 0.03, 0.035], rough: 0.3, noSnow: true });
/** How far the burning end and the mouthpiece are from where the fingers hold it. */ const TIP = 0.052, BUTT = 0.03;
/** Origin between the fingers, the burning end towards -Z. */
export function cigaretteModel(): Geo[] { return [8, 5].map((n) => { const g = new Geo(), r = 0.0039; g.use(cork).cylinder([0, 0, BUTT], [0, 0, 0.004], r, r, n); g.use(paper).cylinder([0, 0, 0.004], [0, 0, -TIP + 0.006], r, r, n); g.use(ash).cylinder([0, 0, -TIP + 0.006], [0, 0, -TIP], r, r * 0.8, n); return g; }); }
/** A slim one with a flat mouthpiece. */
export function vapeModel(): Geo[] { return [10, 6].map((n) => { const g = new Geo(); g.use(shell).cylinder([0, 0, 0.018], [0, 0, -0.072], 0.0068, 0.0068, n); g.use(mouth).cylinder([0, 0, 0.034], [0, 0, 0.018], 0.0036, 0.0064, n); return g; }); }
/** Body colours of vapes (sRGB, 0xBBGGRR). */ const SHELLS = [0x2a2624, 0x8a5a2e, 0x4a3ac0, 0xd8b46a, 0x3c3a38, 0x7a9a48];
/** About a third of those who smoke use a vape. */ const vapes = (id: number): boolean => (id * 0.754877) % 1 < 0.34;

/** `ring`: where the tip was at the last few beats of SMOKE.step; `breath`, `flick`: seconds since the last one began, -1 for none. */
interface Smoker { ring: Float32Array; from: Float32Array; at: [number, number, number]; yaw: number; breath: number; flick: number; next: number; was: number; tick: number }
const KNOTS = SMOKE.row - SMOKE.head;

export class Pastimes {
  private readonly at: [number, number, number] = [0, 0, 0]; private readonly to: [number, number, number] = [0, 0, 0]; private readonly lit = new Map<number, Smoker>(); private readonly data = new Float32Array(SMOKE.max * SMOKE.row * 4);
  private readonly near: { d: number; i: number }[] = []; private beat = 0; private tick = 0; /** Others whose smoke is drawn with this one: writes its rows from n on, answers how many there are then. */ more: ((data: Float32Array, n: number) => number) | null = null;
  constructor(private readonly obj: Objects, private readonly cigarette: number, private readonly vape: number, private readonly first: number, private readonly show: (data: Float32Array, n: number) => void) {}

  update(s: PedState, crowd: Crowd, cam: { x: number; y: number; z: number }): void {
    const { near, at, to, lit, data } = this, dt = crowd.dt, S = SMOKE; near.length = 0; this.tick++;
    for (let i = 0; i < s.count; i++) if (s.action[i] === ACT.Smoke || (s.flags[i]! & PFLAG.Smoke && s.action[i] !== ACT.Sit && !(s.flags[i]! & PFLAG.Umbrella))) { const d = Math.hypot(s.x[i]! - cam.x, s.y[i]! + 1.3 - cam.y, s.z[i]! - cam.z); if (d < 42) near.push({ d, i }); }
    near.sort((a, b) => a.d - b.d); let n = 0, cigs = 0, vapers = 0; this.beat += dt; const beats = Math.min(KNOTS, Math.floor(this.beat / S.step)); this.beat = beats === KNOTS ? 0 : this.beat - beats * S.step;
    for (const { d, i } of near) {
      if (cigs + vapers >= SMOKERS) break; const id = s.id[i]!, vape = vapes(id); crowd.between(i, at, to); const tip = vape ? 0.03 : TIP, x = at[0] + to[0] * tip, y = at[1] + to[1] * tip, z = at[2] + to[2] * tip, yaw = Math.atan2(-to[0], -to[2]);
      let q = lit.get(id); if (!q || crowd.isNew(i) || Math.abs(q.at[0] - at[0]) + Math.abs(q.at[2] - at[2]) > 1) { lit.set(id, (q = { ring: new Float32Array(KNOTS * 3), from: new Float32Array(3), at: [at[0], at[1], at[2]], yaw, breath: -1, flick: -1, next: 3 + ((id * 0.381966) % 1) * 14, was: -1, tick: 0 })); for (let k = 0; k < KNOTS; k++) q.ring.set([x, y, z], k * 3); }
      // the thing itself: cigarettes fill the slots from the front, vapes from the back
      const f = this.obj.floats, u = this.obj.uints, o = (this.first + (vape ? SMOKERS - 1 - vapers++ : cigs++)) * 16, shake = q.flick >= 0 && q.flick < 0.16 ? 0.3 * Math.sin((q.flick / 0.16) * Math.PI) : 0; f[o] = at[0]; f[o + 1] = at[1]; f[o + 2] = at[2]; f[o + 3] = yaw; f[o + 4] = q.at[0]; f[o + 5] = q.at[1]; f[o + 6] = q.at[2]; f[o + 7] = Math.abs(q.yaw - yaw) < 1 ? q.yaw : yaw; f[o + 8] = f[o + 9] = 1; f[o + 10] = Math.asin(Math.max(-1, Math.min(1, to[1]))) - shake; f[o + 11] = 0; u[o + 12] = SHELLS[id % SHELLS.length]!; u[o + 13] = 0; f[o + 14] = (id * 0.61803) % 1; f[o + 15] = 0;
      q.at[0] = at[0]; q.at[1] = at[1]; q.at[2] = at[2]; q.yaw = yaw; q.tick = this.tick;
      for (let b = 0; b < beats; b++) { q.ring.copyWithin(3, 0, (KNOTS - 1) * 3); q.ring[0] = x; q.ring[1] = y; q.ring[2] = z; }
      // a drag, the breath after it, and now and then the ash comes off
      const p = crowd.progress(i, 'smoke'), pull = p >= 0.3 && p < 0.5; if (p >= 0.55 && p < 0.75 && q.was > 0.3 && q.was < 0.55) q.breath = 0; else if (q.breath >= 0 && (q.breath += dt) > 5) q.breath = -1; q.was = p;
      if (!vape && !pull && (q.next -= dt) < 0) { q.next = 7 + ((id * 0.1307 + this.tick * 0.017) % 1) * 9; q.flick = 0; q.from[0] = x; q.from[1] = y; q.from[2] = z; } else if (q.flick >= 0 && (q.flick += dt) > 1) q.flick = -1;
      if (n >= S.max || d > 32) continue; const r = n++ * S.row * 4, m = (this.beat / S.step), yb = s.yaw[i]!, k0 = r + S.head * 4; let fx = -Math.sin(yb), fz = -Math.cos(yb);
      // the lips are a hand below the top of the head, on the side that it turns to
      const tall = crowd.grip(i, 'head', this.top, this.face) ? this.top : null, face = this.face, l = Math.hypot(face[0], face[2]) || 1; if (tall) { fx = face[0] / l; fz = face[2] / l; } data[r] = tall ? tall[0] + fx * 0.115 : at[0]; data[r + 1] = tall ? tall[1] - 0.205 : at[1]; data[r + 2] = tall ? tall[2] + fz * 0.115 : at[2]; data[r + 3] = q.breath;
      data[r + 4] = fx; data[r + 5] = fz; data[r + 6] = vape ? 1 : 0; data[r + 7] = vape ? 0 : pull ? 2.6 : 1; data[r + 8] = q.from[0]!; data[r + 9] = q.from[1]!; data[r + 10] = q.from[2]!; data[r + 11] = q.flick; data[r + 12] = (id * 0.61803) % 1; data[r + 13] = vape ? 0 : pull ? 0.55 : 1; data[r + 14] = Math.min(1, (32 - d) / 8); data[r + 15] = 0;
      data[k0] = x; data[k0 + 1] = y; data[k0 + 2] = z; for (let k = 1; k < KNOTS; k++) for (let c = 0; c < 3; c++) data[k0 + k * 4 + c] = q.ring[k * 3 - 3 + c]! * m + q.ring[k * 3 + c]! * (1 - m);
    }
    this.obj.setDynamic(this.cigarette, this.first, cigs); this.obj.setDynamic(this.vape, this.first + SMOKERS - vapers, vapers); n = this.more?.(data, n) ?? n; for (let k = n; k < S.max; k++) data[k * S.row * 4 + 14] = 0; this.show(data, n);
    if (this.tick % 128 === 0) for (const [id, q] of lit) if (q.tick < this.tick - 60) lit.delete(id);
  }
  private readonly top: [number, number, number] = [0, 0, 0]; private readonly face: [number, number, number] = [0, 0, -1];
}
