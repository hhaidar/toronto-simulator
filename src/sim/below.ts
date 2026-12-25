/**
 * People on grounds of their own beside the lines of the streets: the sunken street of The Well, and the yards, shops and tables of STACKT market (the second half of this file says who is there when). They belong to the same crowd (class Peds: same clothes, same budget), but nobody steers down there: whoever strolls
 * follows one of the ways of models/landmarks/well-folk.ts or stackt-folk.ts, everybody else has a place. Those on the stairs walk up into the street and are ordinary walkers from there. Nobody is there unless the
 * player is close by.
 */
import { LOW, OPEN, SPOTS, WAYS, type Way } from '../models/landmarks/well-folk.ts';
import { HALL as CLUB, OPEN as TIMES, SITE, SPOTS as STANDS, WAYS as WALKS, WEEK, type When } from '../models/landmarks/stackt-folk.ts';
import { wintertime } from '../models/landmarks/stackt-plan.ts';
import type { Ctx } from './ctx.ts';
import { CROWD, at24, crowdOn } from './demand.ts';
import type { Peds } from './peds.ts';
import { ACT, WHO } from './types.ts';
import { clamp, clamp01, hypot, lerp, wrap, yawOf } from './util.ts';

/** With a dog, see TR in peds.ts. */ const TR_DOG = 8;
/** Metres around the lane within which there are people in it. */ const NEAR = 45, /** eyes and hats */ TALL = 1.9;
/** How much goes on by the hour, as pairs: shops from ten to nine, the food hall opens earlier and closes later. */
const BUSY = [0, 0, 6.5, 0, 7.5, 0.18, 9, 0.4, 11, 0.8, 12.5, 1, 15, 0.9, 18, 1, 20, 0.9, 21.5, 0.5, 23, 0.12, 23.6, 0, 24, 0];
/** One place on such a ground: when somebody is there and what for (market only: undefined in the lane); height of the feet; for strollers the way, where on it they begin, how far beside its line, and where the place of the one they walk with is (the one behind, -1, follows; 0 = alone). */
export interface Low { y: number; way: number; from: number; side: number; mate: number; when?: When; who?: 'shop' | 'cook' }
/** Ways of both grounds in one list: the lane's first. Heights in the lane count from its floor. */
const ALL: readonly (Way & { when?: When; dog?: true })[] = [...WAYS.map((w) => ({ ...w, line: w.line.map(([x, z, y]) => [x!, z!, (y ?? 0) + LOW]) })), ...WALKS];

/** A way with its corners rounded off. */
class Rail {
  /** Metres so far, x, z, y and direction at every point. */ private readonly q: number[] = []; readonly len: number; x = 0; z = 0; y = 0; dx = 0; dz = 1; /** On stairs. */ steep = false;
  constructor(w: Way) {
    const l = w.line, n = l.length, at = (i: number, j: number, m: number): number[] => { const a = l[i]!, b = l[j]!, d = hypot(b[0]! - a[0]!, b[1]! - a[1]!), t = Math.min(0.5, m / d); return [lerp(a[0]!, b[0]!, t), lerp(a[1]!, b[1]!, t), lerp(a[2] ?? 0, b[2] ?? 0, t)]; }, out: number[][] = [];
    for (let i = 0; i < n; i++) {
      if (!w.loop && (i === 0 || i === n - 1)) { out.push([l[i]![0]!, l[i]![1]!, l[i]![2] ?? 0]); continue; }
      const a = at(i, (i + n - 1) % n, 0.9), b = at(i, (i + 1) % n, 0.9), c = l[i]!; for (let k = 0; k <= 4; k++) { const t = k / 4, u = 1 - t; out.push([0, 1, 2].map((j) => u * u * a[j]! + 2 * u * t * (c[j] ?? 0) + t * t * b[j]!)); }
    }
    if (w.loop) out.push(out[0]!); let s = 0; const m = out.length; out.forEach((p, i) => { const a = i ? out[i - 1]! : w.loop ? out[m - 2]! : p, b = i < m - 1 ? out[i + 1]! : w.loop ? out[1]! : p, d = hypot(b[0]! - a[0]!, b[1]! - a[1]!) || 1; if (i) s += hypot(p[0]! - a[0]!, p[1]! - a[1]!); this.q.push(s, p[0]!, p[1]!, p[2]!, (b[0]! - a[0]!) / d, (b[1]! - a[1]!) / d); }); this.len = s;
  }
  /** Where one is after s metres: x, z, y and the direction. */
  at(s: number): this {
    const q = this.q; let a = 0, b = q.length / 6 - 1; while (b - a > 1) { const m = (a + b) >> 1; if (q[m * 6]! <= s) a = m; else b = m; }
    const i = a * 6, j = b * 6, l = q[j]! - q[i]! || 1e-6, t = clamp01((s - q[i]!) / l); this.x = lerp(q[i + 1]!, q[j + 1]!, t); this.z = lerp(q[i + 2]!, q[j + 2]!, t); this.y = lerp(q[i + 3]!, q[j + 3]!, t);
    const dx = lerp(q[i + 4]!, q[j + 4]!, t), dz = lerp(q[i + 5]!, q[j + 5]!, t), d = hypot(dx, dz) || 1; this.dx = dx / d; this.dz = dz / d; this.steep = Math.abs(q[j + 3]! - q[i + 3]!) > 0.1 * l; return this;
  }
}

type Put = (x: number, z: number, yaw: number, act: number, p: number, band: number, low: Low) => void;
/** Those who begin somewhere along a way, alone or side by side. */
function stroll(put: Put, w: (typeof ALL)[number], way: number, band: number): number {
  const r = new Rail(w); for (const [share, two] of w.folk) { band++; for (let j = 0; j < two; j++) { const from = share * r.len, { x, z, y, dx, dz } = r.at(from); put(x, z, yawOf(dx, dz), ACT.Walk, 0.6, band, { y, way, from, side: two > 1 ? (j ? 0.28 : -0.28) : 0, mate: two > 1 ? (j ? -1 : 1) : 0, ...(w.when ? { when: w.when } : {}) }); } } return band;
}
/** Outline of the market as a box, with the shed at its west end. */
const YARD = SITE.reduce((b, v, i) => { const k = i % 2; b[k] = Math.min(b[k]!, v); b[2 + k] = Math.max(b[2 + k]!, v); return b; }, [CLUB[0] - CLUB[2], 1e9, -1e9, -1e9]);
const from = (b: readonly number[], c: Ctx): number => hypot(Math.max(b[0]! - c.x, 0, c.x - b[2]!), Math.max(b[1]! - c.z, 0, c.z - b[3]!));

export class Below {
  private readonly rails = ALL.map((w) => new Rail(w)); /** Who is down there at the moment, see `Peds.grid`. */ readonly folk: number[] = [];
  private readonly box = OPEN.flat().reduce((b, v, i) => { b[i % 2] = Math.min(b[i % 2]!, v); b[2 + (i % 2)] = Math.max(b[2 + (i % 2)]!, v); return b; }, [1e9, 1e9, -1e9, -1e9]);
  constructor(private readonly k: Peds, private readonly ctx: Ctx) {}

  /** All places down there: x, z, direction, what, chance, group, the rest. */
  static places(put: Put): void {
    for (const [x, z, y, yaw, act, p, band] of SPOTS) put(x, z, yaw, ACT[act], p, band, { y: LOW + y, way: -1, from: 0, side: 0, mate: 0 });
    let band = 1000; ALL.forEach((w, way) => { if (!w.when) band = stroll(put, w, way, band); });
  }
  /** And all of the market. */
  static market(put: Put): void {
    for (const [x, y, z, yaw, act, p, band, when, who] of STANDS) put(x, z, yaw, ACT[act], p, 2000 + band, { y, way: -1, from: 0, side: 0, mate: 0, when, ...(who ? { who } : {}) });
    let band = 4000; ALL.forEach((w, way) => { if (w.when) band = stroll(put, w, way, band); });
  }
  /** How likely a place is taken now, 0 when the player is far away. */
  busy(p: number): number {
    const c = this.ctx, { when, who } = this.k.posts.low.get(p)!; if (when) return this.market(when, !!who); const act = this.k.posts.act[p]!; if (c.y > 90 || from(this.box, c) > NEAR) return 0;
    let i = 0; while (BUSY[i + 2]! < c.hour) i += 2; const open = lerp(BUSY[i + 1]!, BUSY[i + 3]!, (c.hour - BUSY[i]!) / (BUSY[i + 2]! - BUSY[i]!)); // (a roof of glass keeps off the rain, not the cold)
    const day = crowdOn('retail', c) / Math.max(0.01, at24(CROWD.retail, c.hour)); // (more on Saturdays, as above)
    return open * day * clamp01((c.temp + 18) / 26) * (1 - 0.4 * c.storm) * (act === ACT.Sit || act === ACT.Table ? clamp01((c.temp + 2) / 14) : 1);
  }
  /** The same for the market: its gates, shops and bars have their hours, on Mondays all is shut; whoever works there comes whatever the weather. */
  private market(when: When, staff: boolean): number {
    const c = this.ctx, k = WEEK[c.weekday]!, t: { h: readonly number[]; staff?: true; early?: true; sky?: true; seat?: true; year?: 'mild' | 'winter' } = TIMES[when]; if (!k || (t.year && (t.year === 'winter') !== wintertime(c.day)) || c.y > 90 || from(YARD, c) > NEAR) return 0;
    let h = c.hour; if (t.early && (c.weekday === 0 || c.weekday === 6) && h > 11.6 && h < 18) h = lerp(15.55, 18, (h - 11.6) / 6.4); // drinks from noon on
    const q = t.h, n = q.length; if (h <= q[0]! || h >= q[n - 2]!) return 0; let i = 0; while (q[i + 2]! < h) i += 2; const open = lerp(q[i + 1]!, q[i + 3]!, (h - q[i]!) / (q[i + 2]! - q[i]!)); if (staff) return open > 0 ? 1 : 0;
    return open * (0.35 + 0.65 * k) * (t.sky ? clamp01(1 - 1.4 * c.rain) * (1 - 0.8 * c.storm) * clamp01((c.temp + 16) / 24) * (t.seat ? clamp01((c.temp - 3) / 12) * clamp01(1 - 2 * c.wet) * clamp01(1 - 3 * c.snowCover) : 1) : 1);
  }
  /** Does the pavement hide somebody whose feet are at y from the camera? */
  private under(x: number, y: number, z: number): boolean {
    const c = this.ctx, top = y + TALL; if (c.y < 0.6 || top > 0) return false; const t = (c.y - 0.15) / (c.y - top), px = c.x + (x - c.x) * t, pz = c.z + (z - c.z) * t;
    for (const r of OPEN) { let o = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > pz !== r[j + 1]! > pz && px < ((r[j]! - r[i]!) * (pz - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) o = !o; if (o) return false; } return true;
  }
  /** May somebody appear at this place, or vanish from where they are now (`i`)? */
  unseen(p: number, i: number): boolean {
    const k = this.k, o = k.posts, l = o.low.get(p)!, q = i < 0 ? this.other(p) : i, x = q < 0 ? o.x[p]! : k.x[q]!, z = q < 0 ? o.z[p]! : k.z[q]!; if (!this.ctx.hidden(x, z, l.when ? 18 : 30, 205) && !this.under(x, q < 0 ? l.y : k.y[q]!, z)) return false;
    return q >= 0 || l.way < 0 || !this.folk.some((j) => hypot(k.x[j]! - x, k.z[j]! - z) < 1.6);
  }
  /** Who already walks for the other half of a pair, or -1. */
  private other(p: number): number { const m = this.k.posts.low.get(p)!.mate; return m ? this.k.postBy[p + m]! - 1 : -1; }
  /** Somebody new at post p. `any`: they may be anywhere on a way that leads through. */
  enter(i: number, p: number, any: boolean): void {
    const k = this.k, l = k.posts.low.get(p)!, r = this.rails[l.way]; k.y[i] = l.y; if (!l.when || !('sky' in TIMES[l.when])) k.furl(i); this.folk.push(i); if (l.when) this.dress(i, l); if (!r) return;
    const m = this.other(p); k.ax[i] = m >= 0 ? k.ax[m]! : l.from + (any && !ALL[l.way]!.loop ? ((k.look[i]! * 13.3) % 1) * (r.len - 4) : 0); k.pace[i] = m >= 0 ? k.pace[m]! : 0.98 + 0.3 * ((k.look[i]! * 7.7) % 1); k.speed[i] = k.pace[i]!; this.put(i, l, 0);
  }
  /** Who that is in the market: behind a counter, in a kitchen, with the dog, or a guest. */
  private dress(i: number, l: Low): void {
    const k = this.k, h = this.ctx.hour, q = (k.look[i]! * 5.3) % 1; k.trait[i] = 0; if (l.who) { k.who[i] = l.who === 'cook' ? WHO.Cook : WHO.Clerk; return; } if (l.way >= 0 && ALL[l.way]!.dog && l.mate >= 0) { k.who[i] = WHO.Dog; k.trait[i] = TR_DOG; return; }
    k.who[i] = l.when === 'bar' || l.when === 'garden' ? (h > 18.5 ? WHO.Late : WHO.Bar) : l.when === 'shop' || l.when === 'frost' ? (q < 0.65 ? WHO.Shopper : WHO.Young) : q < 0.4 ? WHO.Leisure : q < 0.65 ? WHO.Young : WHO.Shopper;
  }
  private put(i: number, l: Low, dt: number): void {
    const k = this.k, r = this.rails[l.way]!.at(k.ax[i]!), side = l.side + k.dev[i]!, x = r.x - r.dz * side, z = r.z + r.dx * side; k.dist[i] = k.dist[i]! + (dt > 0 ? Math.min(hypot(x - k.x[i]!, z - k.z[i]!), 2 * dt) : 0);
    k.x[i] = x; k.z[i] = z; k.y[i] = r.y; const yaw = yawOf(r.dx, r.dz), d = wrap(yaw - k.yaw[i]!); k.yaw[i] = dt > 0 ? wrap(k.yaw[i]! + clamp(d, -3.2 * dt, 3.2 * dt)) : yaw;
  }
  update(dt: number): void {
    const k = this.k, c = this.ctx, o = k.posts, folk = this.folk; if (!folk.length || dt <= 0) return; const down = c.playerOn && c.y < -1;
    for (const i of folk) {
      const p = k.post[i]!, l = o.low.get(p); if (!l || l.way < 0) continue; const { loop, when } = ALL[l.way]!, me = when ? c.playerOn : down, r = this.rails[l.way]!, m = l.mate < 0 ? this.other(p) : -1;
      if (m >= 0) { k.ax[i] = k.ax[m]!; k.speed[i] = k.speed[m]!; k.dev[i] = k.dev[m]!; } // side by side
      else {
        r.at(k.ax[i]!); const { dx, dz } = r, x = k.x[i]!, z = k.z[i]!, two = l.side !== 0; let v = k.pace[i]! * (r.steep ? 0.55 : 1), away = 0;
        // whoever is in front: slower people; those who will cross, where the one further down the list slows down in good time; the player, whom one walks round
        if (k.stuck[i]! < 5) for (const j of folk) {
          if (j === i) continue; const ex = k.x[j]! - x, ez = k.z[j]! - z, f = ex * dx + ez * dz; if (f <= -0.4 || f > 4 || ex * ex + ez * ez > 16) continue; const q = k.post[j]!, way = o.low.get(q)?.way ?? -1; if (o.band[q] === o.band[p]) continue;
          const a = k.yaw[j]!, jx = -Math.sin(a), jz = -Math.cos(a), across = way >= 0 && way !== l.way && jx * dx + jz * dz < 0.75, side = Math.abs(ex * dz - ez * dx), wide = (two ? 0.26 : 0) + (o.low.get(q)?.side ? 0.26 : 0);
          if (!across) { if (f > 0 && f < 1.7 && side < 0.42 + (two ? 0.26 : 0)) v = Math.min(v, Math.max(0, (f - 0.62) * 1.2)); continue; }
          if (j > i) continue; const u = k.pace[i]!, w = k.speed[j]!, rx = jx * w - dx * u, rz = jz * w - dz * u, t = -(ex * rx + ez * rz) / (rx * rx + rz * rz || 1); if (t > 0 && t < 3 && hypot(ex + rx * t, ez + rz * t) < 0.5 + wide) v = Math.min(v, f < 1.1 + wide && side < 0.5 + wide ? 0 : u * 0.35);
        }
        if (me) { const ex = c.px - x, ez = c.pz - z, f = ex * dx + ez * dz, s = -ex * dz + ez * dx, dev = k.dev[i]!; if (f > -0.7 && f < 3.4 && Math.abs(s + dev) < 1.1) away = (Math.abs(dev) > 0.05 ? dev : i & 1 ? 1 : -1) < 0 ? -0.6 : 0.6; if (f > 0 && f < 2 && Math.abs(s) < (two ? 0.8 : 0.5)) v = Math.min(v, Math.max(0, (f - 0.75) * 1.2)); }
        k.stuck[i] = v < 0.15 ? k.stuck[i]! + dt : Math.max(0, k.stuck[i]! - 3 * dt); k.dev[i] = k.dev[i]! + clamp(away - k.dev[i]!, -0.7 * dt, 0.7 * dt); k.speed[i] = Math.max(0, k.speed[i]! + clamp(v - k.speed[i]!, -3.4 * dt, 1.4 * dt)); if (k.speed[i]! < 0.03 && v < 0.05) k.speed[i] = 0; k.ax[i] = k.ax[i]! + k.speed[i]! * dt; if (loop && k.ax[i]! > r.len) k.ax[i] = k.ax[i]! - r.len;
      }
      this.put(i, l, dt); k.act[i] = k.speed[i]! > 0.12 ? ACT.Walk : ACT.Idle; if (!loop && k.ax[i]! >= r.len - 0.05) k.walkOff(i);
    }
  }
}
