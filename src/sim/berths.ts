/**
 * Room for a vehicle that comes out of nothing, because the visitor has asked for one (app/backstage.ts): in the lane next to where they look, the way that lane goes, or where there is no
 * street near, side on upon open ground. Of several roads the one somebody is on comes first, and whoever is on an expressway stays on it and on their side of the barrier. Clear of walls and furniture, of people, and of everybody with wheels, those included who could not brake in time. Where every lane is full, whoever
 * of the traffic stands in the best place goes, and the new one is there instead.
 */
import type { Flow } from './flow.ts';
import { inValley } from '../shared/valley.ts';
import { F, LANE } from './lanes.ts';
import { between, formerly, type Own, type Owned } from './own.ts';
import type { Traffic } from './traffic.ts';
import { DIMS, VFLAG, VT, type PedState, type VehicleState } from './types.ts';
import { hypot } from './util.ts';

/** What the page knows about the ground. */
export interface Ground {
  /** Is anything solid within r of a point, for something that stands at that height? */ solid(x: number, z: number, r: number, y: number): boolean;
  /** Height of the ground there. */ level(x: number, z: number, y: number): number;
  /** Is it a place where nothing may be left: rails, a pool? */ barred(x: number, z: number): boolean;
  /** Is it within the walls of something? `solid` only knows the walls themselves. */ inside(x: number, z: number): boolean;
  /** Does one see that spot from the other one, from that height? */ sees(ax: number, az: number, bx: number, bz: number, y: number): boolean;
}
export interface Wanted {
  type: number; /** Near here, at about that height. */ x: number; y: number; z: number; /** The way it points where no lane says so. */ yaw: number;
  /** Who looks, and which way: it comes where they see it, and leaves them so many metres. */ me: { x: number; z: number; yaw: number; gap: number } | null;
  /** Exactly here, if there is room: it takes the place of another one, */ here?: { x: number; y: number; z: number; yaw: number } | null; /** which is this one, and does not count. */ but?: number; /** It goes on rolling as that one did: nobody has to brake for it. */ rolls?: boolean;
  /** Not a new one but this one, from wherever it is; */ it?: Own | null; /** or a new one that looks like the one with this number did (own.ts). */ like?: number;
}
interface Berth { x: number; y: number; z: number; yaw: number; pitch: number; cost: number; /** on no lane */ off?: true; lane?: number }

/** Metres of air to the next vehicle, to people. */ const AIR = 0.4, FOLK = 0.4;
/** Metres from the wish: as near as that a free lane is best, then one where somebody makes room, then open ground, and after that a lane anywhere in sight. */ const NEAR = 15, SWAP = 13, SIGHT = 60;
/** What it is worth to stay clear of a crosswalk and of streetcar tracks, in metres. */ const ZEBRA = 12, TRACKS = 4;
/** Nobody who drives faster than this vanishes in front of somebody, m/s; and never more of them at a time. */ const SLOW = 4, FEW = 4;
/** In a lane as long as this there is room for every vehicle, m. */ const LONG = 24;
/** So far from the middle of a lane one still is on that road, or on the pavement beside it, m. */ const ASIDE = 12;
/** On an expressway hardly any gap is as long as something that stands there needs. Whoever comes from so far away, m, and could not stop makes room, however fast, and so many at the most. */ const AFAR = 120, MANY = 9;
/** What the visitor asked for stays longer than a car that they have merely left somewhere (STAY in own.ts), seconds. */ const LONGER = 600;

export class Berths {
  /** Who would have to go. */ private readonly out: number[] = [];
  constructor(private readonly tr: Traffic, private readonly flow: Flow, private readonly own: Owned, private readonly cars: VehicleState, private readonly folk: PedState) {}

  /** Puts one there and hands it over, or null: there is no room for it anywhere near. */
  put(w: Wanted, g: Ground, tint: number, back: (() => void) | null = null): Own | null {
    const b = this.find(w, g); if (!b) return null; const t = this.tr;
    for (const id of this.out) { const v = this.slot(id); if (v < 0) continue; if (t.moor[v]) t.unmoor(v); this.flow.remove(v); }
    const o = w.it ?? this.own.add(w.type, b.x, b.y, b.z, b.yaw, tint, back, -1, w.like); if (w.it) { o.x = b.x; o.y = b.y; o.z = b.z; o.yaw = b.yaw; o.vx = o.vz = o.speed = o.steer = o.roll = o.rock = o.spin = 0; o.loose = false; } o.pitch = b.pitch; o.driven = o.mine = false; o.flags = VFLAG.Empty; o.left = -LONGER; return o;
  }

  /** The nearest street that somebody can drive on, however far away: a place in one of its lanes. No expressway, and not where the world ends. */
  street(x: number, y: number, z: number): { x: number; y: number; z: number } | null {
    const t = this.tr, n = t.net, P = t.P, h = y === y ? y : 0; let best: { x: number; y: number; z: number } | null = null, near = Infinity;
    for (let e = 0; e < n.n; e++) {
      const L = n.len[e]!; if (n.kind[e] !== LANE || n.flag[e]! & (F.Rail | F.Trap | F.Bike | F.Exit | F.Entry) || (n.flag[e]! & F.Elevated && (this.swift(e) || !inValley(n.cx[e]!, n.cz[e]!))) || L < LONG || t.shutAt[e]! > 0 || hypot(n.cx[e]! - x, n.cz[e]! - z) - n.cr[e]! > near) continue;
      for (let s = LONG / 2; s <= L - LONG / 2; s += 8) { t.sample(e, s); const d = hypot(P[0]! - x, P[2]! - z) + 2 * Math.abs(P[1]! - h); if (d < near) { near = d; best = { x: P[0]!, y: P[1]!, z: P[2]! }; } }
    }
    return best;
  }

  private find(w: Wanted, g: Ground): Berth | null {
    const from = w.me ?? w, seen = (b: Berth): boolean => b.off ? !this.within(w, b, g) && g.sees(from.x, from.z, b.x, b.z, w.y) : !w.me || g.sees(from.x, from.z, b.x, b.z, w.y), free = (b: Berth): boolean => this.clear(w, b, g, false) && seen(b), swap = (b: Berth): boolean => this.clear(w, b, g, true) && seen(b), first = (l: readonly Berth[], far: number, ok: (b: Berth) => boolean): Berth | null => { for (const b of l) { if (b.cost > far) break; if (ok(b)) return b; } return null; };
    if (w.here) { const b: Berth = { ...w.here, pitch: 0, cost: 0 }; if (w.rolls ? this.clear(w, b, g, false, true) || this.clear(w, b, g, true, true) : free(b)) return b; }
    const lanes = this.lanes(w), bike = w.type === VT.Cyclist, open = (): Berth | null => first(this.open(w, g), Infinity, free), mine = this.lane(from.x, w.y, from.z), [fx, fz] = this.way, on = lanes.filter((b) => mine >= 0 && this.same(mine, b.lane!));
    if (mine >= 0 && this.swift(mine)) { // the same side of the same road, or else, where it ends, one that goes on the same way; whoever does not have it before them looks another way first
      const along = (b: Berth): boolean => -Math.sin(b.yaw) * fx - Math.cos(b.yaw) * fz > 0.3, here = on.filter(along), l = here.length || (w.me && !this.ramp(mine)) ? here : lanes.filter((b) => this.swift(b.lane!) && along(b)), room = (b: Berth): boolean => this.clear(w, b, g, true, false, true) && seen(b);
      return (bike ? first(this.open(w, g), Infinity, (b) => free(b) && this.upon(b, mine, fx, fz)) : null) ?? first(l, NEAR, free) ?? first(l, SIGHT, free) ?? first(l, SIGHT, room);
    }
    return (bike ? open() : null) ?? first(on, NEAR, free) ?? (w.me ? null : first(on, SWAP, swap) ?? first(on, SIGHT, free)) ?? first(lanes, NEAR, free) ?? first(lanes, SWAP, swap) ?? (bike ? null : open()) ?? first(lanes, SIGHT, free) ?? first(lanes, SIGHT, swap);
  }

  /** Which way the lane goes that `lane` found. */ private readonly way: [number, number] = [0, 0];
  /** The lane next to somebody at that height, or -1: they are on no road. Where a ramp runs beside the expressway it only counts for those who are right on it. */
  private lane(x: number, y: number, z: number): number {
    const t = this.tr, n = t.net, P = t.P; let best = -1, near = ASIDE;
    for (let q = 0; q < n.n; q++) {
      if (hypot(n.cx[q]! - x, n.cz[q]! - z) - n.cr[q]! > near) continue; const e = n.kind[q] === LANE ? q : n.from[q]!; /* (between two lanes the one it comes from) */ if (e < 0 || n.flag[e]! & (F.Rail | F.Bike)) continue;
      const aside = this.ramp(e) ? 6 : 0; for (let s = 0; s <= n.len[q]!; s += 2) { t.sample(q, s); const d = hypot(P[0]! - x, P[2]! - z) + aside; if (d < near && !(Math.abs(P[1]! - y) > 2.5)) { near = d; best = e; this.way[0] = P[3]!; this.way[1] = P[4]!; } }
    }
    return best;
  }
  /** Do two lanes belong to the same road? */
  private same(a: number, b: number): boolean { const n = this.tr.net, E = n.streets.edges, p = E[n.edge[a]!]!, q = E[n.edge[b]!]!; return p === q || (p.name === q.name && (!!p.name || p.cls === q.cls)); }
  /** Does it stand on that side of that road, or on its shoulder? */
  private upon(b: Berth, mine: number, fx: number, fz: number): boolean { const t = this.tr, n = t.net, P = t.P; for (let q = 0; q < n.n; q++) if (n.kind[q] === LANE && hypot(n.cx[q]! - b.x, n.cz[q]! - b.z) - n.cr[q]! < 4 && this.same(mine, q)) for (let s = 0; s <= n.len[q]!; s += 1.5) { t.sample(q, s); if (hypot(P[0]! - b.x, P[2]! - b.z) < 3 && Math.abs(P[1]! - b.y) < 0.4 && P[3]! * fx + P[4]! * fz > 0.3) return true; } return false; }
  private ramp(e: number): boolean { const n = this.tr.net, E = n.streets.edges[n.edge[e]!]!; return E.cls === 'motorway' && (!E.name || E.fwd + E.back === 1 || /ramp/i.test(E.name)); }
  /** An expressway or one of its ramps. */
  private swift(e: number): boolean { const n = this.tr.net; return n.streets.edges[n.edge[e]!]!.cls === 'motorway'; }

  /** Every place on a lane that is in sight, the best first. */
  private lanes(w: Wanted): Berth[] {
    const t = this.tr, n = t.net, P = t.P, d = DIMS[w.type]!, hl = d.length / 2, bike = w.type === VT.Cyclist, out: Berth[] = [], M = w.me;
    for (let e = 0; e < n.n; e++) {
      const f = n.flag[e]!, L = n.len[e]!; if (n.kind[e] !== LANE || f & (F.Rail | F.Trap) || (!bike && f & F.Bike) || L < d.length + 1 || t.shutAt[e]! > 0 || hypot(n.cx[e]! - w.x, n.cz[e]! - w.z) > n.cr[e]! + SIGHT) continue;
      for (let s = hl + 0.5; s <= L - hl - 0.5; s += 1.2) {
        t.sample(e, s); const x = P[0]!, y = P[1]!, z = P[2]!, yaw = Math.atan2(-P[3]!, -P[4]!), far = hypot(x - w.x, z - w.z); if (far > SIGHT || Math.abs(y - w.y) > 2.5) continue;
        if (M && !inView(M, x, z)) continue;
        let cost = far + (f & F.Tram ? TRACKS : 0) + (bike && !(f & F.Bike) ? 3 : 0) + (M ? 0 : 2 * (1 - Math.cos(yaw - w.yaw))); for (let k = n.xhS[e]!; k < n.xhS[e + 1]!; k++) if (n.xh0[k]! < s + hl && n.xh1[k]! > s - hl) { cost += ZEBRA; break; }
        t.sample(e, s + d.wheelbase / 2); const front = P[1]!; t.sample(e, s - d.wheelbase / 2); out.push({ x, y, z, yaw, pitch: Math.atan2(front - P[1]!, d.wheelbase), cost, lane: e });
      }
    }
    return out.sort((a, b) => a.cost - b.cost);
  }

  /** Places on level ground: in front of whoever looks, side on, so that they see all of it, or round the spot and pointing the way they look. */
  private open(w: Wanted, g: Ground): Berth[] {
    const out: Berth[] = [], M = w.me, d = DIMS[w.type]!; let yaw = w.yaw;
    const add = (x: number, z: number, cost: number): void => {
      if (g.barred(x, z)) return; const y = g.level(x, z, w.y), s = Math.sin(yaw), c = Math.cos(yaw); if (Math.abs(y - w.y) > 2.5) return;
      for (const f of [-0.5, 0, 0.5]) for (const r of [-0.5, 0.5]) { const px = x - s * f * d.length + c * r * d.width, pz = z - c * f * d.length - s * r * d.width; if (Math.abs(g.level(px, pz, w.y) - y) > 0.07 || g.barred(px, pz)) return; } // (not with one wheel on the kerb)
      out.push({ x, y, z, yaw, pitch: 0, cost, off: true });
    };
    if (M) { yaw = M.yaw + Math.PI / 2; for (let r = M.gap + d.width / 2; r < 20; r += 0.8) for (const a of [0, -0.16, 0.16, -0.32, 0.32, -0.48, 0.48]) add(M.x - Math.sin(M.yaw + a) * r, M.z - Math.cos(M.yaw + a) * r, r + 6 * Math.abs(a)); }
    else for (const q of [0, Math.PI / 2]) { yaw = w.yaw + q; for (let i = 0; i < 90; i++) { const r = 0.9 * Math.sqrt(i), a = i * 2.39996; add(w.x + Math.cos(a) * r, w.z + Math.sin(a) * r, r + q); } }
    return out.sort((a, b) => a.cost - b.cost);
  }

  /** Is there nobody and nothing? With `swap` those of the traffic may stand there who can go: they are in `out` then; with `fast` also whoever drives. `rolls`: it comes with the speed of the one before it. */
  private clear(w: Wanted, b: Berth, g: Ground, swap: boolean, rolls = false, fast = false): boolean {
    const d = DIMS[w.type]!, hl = d.length / 2, hw = d.width / 2, s = Math.sin(b.yaw), c = Math.cos(b.yaw), v = this.cars, p = this.folk, M = w.me, was = w.but ? formerly(w.but) : 0; /* (in the picture it may still have the number it had in traffic or where it was parked) */ this.out.length = 0;
    if (M && between(b.x, b.z, b.yaw, hl, hw, M.x, M.z, b.yaw, 0, 0) < M.gap) return false;
    const apart = (o: { x: number; z: number; yaw: number; type: number; speed: number }): number => { const e = DIMS[o.type]!, V = Math.abs(o.speed), on = V > 0.4 && !rolls ? V * 0.6 + (V * V) / 7 : 0, way = o.speed < 0 ? -1 : 1; return between(b.x, b.z, b.yaw, hl, hw, o.x - Math.sin(o.yaw) * (on / 2) * way, o.z - Math.cos(o.yaw) * (on / 2) * way, o.yaw, (e.length + on) / 2, e.width / 2); };
    for (const o of this.own.list) if (o.id !== w.but && Math.abs(o.y - b.y) < 2.5 && Math.abs(o.x - b.x) < AFAR && apart(o) < AIR) return false;
    for (let i = 0; i < v.count; i++) {
      if (v.id[i] === w.but || v.id[i] === was || Math.abs(v.x[i]! - b.x) > AFAR || Math.abs(v.z[i]! - b.z) > AFAR || Math.abs(v.y[i]! - b.y) > 2.5 || apart({ x: v.x[i]!, z: v.z[i]!, yaw: v.yaw[i]!, type: v.type[i]!, speed: v.speed[i]! }) >= AIR) continue;
      if (!swap || (Math.abs(v.speed[i]!) > SLOW && !fast && !rolls) || !this.goes(v.id[i]!) || this.out.length >= (fast ? MANY : FEW)) return false; this.out.push(v.id[i]!);
    }
    for (let i = 0; i < p.count; i++) { const dx = p.x[i]! - b.x, dz = p.z[i]! - b.z; if (Math.abs(-s * dx - c * dz) < hl + FOLK && Math.abs(c * dx - s * dz) < hw + FOLK && Math.abs(p.y[i]! - b.y) < 2) return false; }
    for (let n = Math.max(1, Math.ceil((2 * (hl - hw)) / 0.8)), i = 0; i <= n; i++) { const f = -(hl - hw) + (2 * (hl - hw) * i) / n; if (g.solid(b.x - s * f, b.z - c * f, hw, b.y)) return false; }
    for (const f of [-1, 1]) for (const r of [-1, 1]) { const F_ = f * (hl - 0.12), R = r * (hw - 0.12); if (g.solid(b.x - s * F_ + c * R, b.z - c * F_ - s * R, 0.12, b.y)) return false; }
    return true;
  }
  /** Is any part of it inside the walls of something? */
  private within(w: Wanted, b: Berth, g: Ground): boolean { const d = DIMS[w.type]!, s = Math.sin(b.yaw), c = Math.cos(b.yaw); for (const f of [0, -0.5, 0.5, -0.25, 0.25]) for (const r of [0, -0.5, 0.5]) if (g.inside(b.x - s * f * d.length + c * r * d.width, b.z - c * f * d.length - s * r * d.width)) return true; return false; }
  private slot(id: number): number { const t = this.tr; for (let v = 0; v < t.hi; v++) if (t.alive[v] && t.id[v] === id) return v; return -1; }
  /** An ordinary car or truck in a lane, that nothing else depends on. */
  private goes(id: number): boolean { const t = this.tr, v = this.slot(id); return v >= 0 && t.tram[v]! < 0 && t.type[v] !== VT.Cyclist && v !== t.urgent && v !== t.held && !t.warn[v] && !t.duo[v] && t.host[v]! < 0 && t.guest[v]! < 0; }
}
/** In front of them, no further to the side than the picture is wide. */
const inView = (m: { x: number; z: number; yaw: number }, x: number, z: number): boolean => { const dx = x - m.x, dz = z - m.z, s = Math.sin(m.yaw), c = Math.cos(m.yaw), ahead = -s * dx - c * dz; return ahead > 1.5 && Math.abs(c * dx - s * dz) < ahead * 0.85 + 1; };
