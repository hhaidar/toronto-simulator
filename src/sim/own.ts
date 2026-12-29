/**
 * Vehicles that belong to the visitor: the one they drive, and those they have got out of. They are not on any lane, so traffic, cyclists and people see them as what they are,
 * boxes that move: whoever drives keeps their distance, whoever stands in the way steps aside. What was left somewhere goes back to where it was taken from once nobody looks.
 */
import type { Ctx } from './ctx.ts';
import type { Parked } from './parked.ts';
import { bulk } from './bulk.ts';
import { DIMS, LIGHT, type VehicleState } from './types.ts';
import { clamp, hypot } from './util.ts';

/** Their ids lie between those of traffic and those of parked cars. */
export const OWN_ID = 0x40000000; export const isOwn = (id: number): boolean => id >= OWN_ID && id < 0x80000000;
/** Seconds something left behind stays at least, and metres one has to be away before it goes. */ const STAY = 90, AWAY = 60;
/** At most so many of them; the oldest out of sight goes first. */ export const MOST = 60;
/** The number that a vehicle went by before it became the visitor's: paint, dirt, trim and the people inside depend on it and must not change under their hands. */
const LIKE = new Map<number, number>(); export const looksOf = (id: number): number => (isOwn(id) ? LIKE.get(id) ?? id : id);
/** The number under which the same vehicle was there a moment ago, so that nothing about it starts anew when it changes hands. */
const WAS = new Map<number, number>(); export const formerly = (id: number): number => WAS.get(id) ?? id;
const changes = (now: number, before: number): void => { WAS.delete(now); WAS.set(now, before); if (WAS.size > 120) WAS.delete(WAS.keys().next().value!); };
/** Numbers never come twice, not even in a second city of the same page: the two memories above would mistake one vehicle for another. */ let SERIAL = 0;
/** What the visitor drives right now, or 0. */ let MINE = 0; export const isMine = (id: number): boolean => id !== 0 && id === MINE;

/** What a vehicle of traffic takes back with it when its own driver has the wheel again. */
export interface Origin { id: number; lampAt: number; hired: number; care: number; /** Somebody has pushed it about. */ cross: boolean; /** Seconds until its driver leans on the horn about that, 0: not (any more). */ hoot: number }

export interface Own {
  id: number; type: number; x: number; y: number; z: number; yaw: number; pitch: number; rock: number; roll: number; speed: number; dist: number; steer: number; tint: number; lights: number; flags: number;
  /** Metres a second over the ground. */ vx: number; vz: number; /** Half length and half width. */ hl: number; hw: number;
  /** Somebody is at the wheel: the visitor, or (not `mine`) its own driver on the way back into traffic. */ driven: boolean; mine: boolean; /** It came out of traffic and goes back there. */ from: Origin | null;
  /** Seconds until its driver has the wheel again, while it stands. */ rest: number; /** Pushed, and still sliding: turning, radians a second. */ loose: boolean; spin: number; /** kg, and kg·m² about the vertical. */ mass: number; turns: number; /** So many metres of its nose and its tail are pressed in (app/damage.ts), null = none. */ short?: readonly [number, number] | null; /** Metres in front from which people step aside although it stands: it wants to move off, or sounds its horn. */ wants: number; /** Seconds since they got out. */ left: number;
  /** Where it was parked, or −1. */ slot: number; /** Called when it goes back. */ back: (() => void) | null;
}

const GOING = { s: 0, c: 0, hl: 0, hw: 0 };
/** Which way it goes, as sine and cosine of a heading, and half its length and width seen from there: a car that has been pushed also slides sideways. The same object every time. */
export function going(o: Own, v: number): { s: number; c: number; hl: number; hw: number } {
  const s = Math.sin(o.yaw), c = Math.cos(o.yaw), G = GOING; if (!o.loose || v < 0.4) { G.s = s; G.c = c; G.hl = o.hl; G.hw = o.hw; return G; }
  G.s = -o.vx / v; G.c = -o.vz / v; const along = Math.abs(G.s * s + G.c * c), across = Math.abs(G.s * c - G.c * s); G.hl = o.hl * along + o.hw * across; G.hw = o.hw * along + o.hl * across; return G;
}

/** Metres between two boxes; below 0 how far they are inside each other. Corner to corner a little less than the true distance. */
export function between(ax: number, az: number, ay: number, al: number, aw: number, bx: number, bz: number, by: number, bl: number, bw: number): number {
  const dx = bx - ax, dz = bz - az, s = Math.sin(ay), c = Math.cos(ay), S = Math.sin(by), C = Math.cos(by), k = Math.abs(s * S + c * C), q = Math.abs(c * S - s * C);
  return Math.max(Math.abs(s * dx + c * dz) - al - bl * k - bw * q, Math.abs(c * dx - s * dz) - aw - bl * q - bw * k, Math.abs(S * dx + C * dz) - bl - al * k - aw * q, Math.abs(C * dx - S * dz) - bw - al * q - aw * k);
}

export class Owned {
  readonly list: Own[] = []; /** Those that are one of traffic again since a moment, and until when people still keep clear of them: whoever was held back beside one would otherwise walk right through it as it sets off. Takeover moves them along. */ readonly leaving: { o: Own; until: number }[] = []; /** All of whom people keep clear. */ around: readonly Own[] = this.list;
  /** How close a point is to the nearest of them: distance to the box, which one, and its closest point. */ X = 0; Z = 0;
  /** Not looked at by `near`: it is just changing hands. */ but: Own | null = null;
  constructor(private readonly ctx: Ctx, private readonly parked: Parked) { parked.taken = (s) => this.list.some((o) => { const d = DIMS[parked.type[s]!]!, x = parked.x[s]!, z = parked.z[s]!; return hypot(o.x - x, o.z - z) < 14 && between(o.x, o.z, o.yaw, o.hl, o.hw, x, z, parked.yaw[s]!, d.length / 2, d.width / 2) < 0.25; }); }
  /** Metres from a place to the nearest of them, below 0 inside, or anything above r: nobody is put into the city where one of these stands. */
  near(x: number, z: number, y: number, r: number): number { let m = 1e9; for (const o of this.list) if (o !== this.but && Math.abs(o.y - y) < 2.5 && Math.abs(o.x - x) < 7 + r && Math.abs(o.z - z) < 7 + r) { const X = this.X, Z = this.Z; m = Math.min(m, this.apart(o, x, z)); this.X = X; this.Z = Z; } return m; }

  /** A vehicle for the visitor that stands at a place. */
  add(type: number, x: number, y: number, z: number, yaw: number, tint: number, back: (() => void) | null = null, slot = -1, like = 0): Own {
    const d = DIMS[type]!, o: Own = { id: OWN_ID + ++SERIAL, type, x, y, z, yaw, pitch: 0, rock: 0, roll: 0, speed: 0, dist: 0, steer: 0, tint, lights: 0, flags: 0, vx: 0, vz: 0, hl: d.length / 2, hw: d.width / 2, driven: true, mine: true, from: null, rest: 0, loose: false, spin: 0, mass: bulk(type), turns: (bulk(type) * (d.length * d.length + d.width * d.width)) / 12.5, wants: 0, left: 0, slot, back }; if (like) { LIKE.set(o.id, like); changes(o.id, like); }
    while (this.list.length >= MOST) { let i = this.list.findIndex((q) => !q.driven && this.ctx.hidden(q.x, q.z, AWAY, 300)); if (i < 0) i = this.list.findIndex((q) => !q.driven); if (i < 0) break; this.drop(i); } this.list.push(o); return o;
  }
  /** Takes a parked car; its place stays empty until the car is back. */
  take(slot: number): Own { const p = this.parked, y = p.level(slot), o = this.add(p.type[slot]!, p.x[slot]!, y, p.z[slot]!, p.yaw[slot]!, p.tint[slot]!, null, slot, (0x80000000 | slot) >>> 0); o.steer = p.steer[slot]!; p.lend(slot, true); return o; }
  /** `home`: it is one of traffic again. */ drop(i: number, home = false): void { const o = this.list[i]!; this.list.splice(i, 1); if (home && o.from) changes(o.from.id, o.id); LIKE.delete(o.id); if (o.slot >= 0) this.parked.lend(o.slot, false); o.back?.(); }

  update(dt: number): void { MINE = this.list.find((o) => o.mine && o.driven)?.id ?? 0; for (let i = this.list.length - 1; i >= 0; i--) { const o = this.list[i]!; if (o.driven) { o.left = 0; continue; } o.left += dt; const d = hypot(o.x - this.ctx.x, o.z - this.ctx.z); if (d > 420 || (o.left > (o.from ? o.rest + 20 : STAY) && d > AWAY && this.ctx.hidden(o.x, o.z, AWAY, 300))) this.drop(i); } }
  write(o: VehicleState, n: number, max: number): number {
    for (const q of this.list) { if (n >= max) break; o.id[n] = q.id; o.type[n] = q.type; o.x[n] = q.x; o.y[n] = q.y; o.z[n] = q.z; o.yaw[n] = q.yaw; o.pitch[n] = q.pitch; o.rock[n] = q.rock; o.roll[n] = q.roll; o.speed[n] = q.speed; o.dist[n] = q.dist; o.steer[n] = q.steer; o.tint[n] = q.tint; o.lights[n] = q.lights | LIGHT.Known; o.flags[n] = q.flags; n++; } return n;
  }

  /** Distance from a point to a box `ahead` seconds from now; negative inside. Leaves the closest point of its outline in X, Z. */
  apart(o: Own, x: number, z: number, ahead = 0): number {
    const s = Math.sin(o.yaw), c = Math.cos(o.yaw), dx = x - o.x - o.vx * ahead, dz = z - o.z - o.vz * ahead, f = -s * dx - c * dz, r = c * dx - s * dz; let a = clamp(f, -o.hl, o.hl), b = clamp(r, -o.hw, o.hw), d: number;
    if (a === f && b === r) { const u = o.hl - Math.abs(f), v = o.hw - Math.abs(r); d = -Math.min(u, v); if (v < u) b = r < 0 ? -o.hw : o.hw; else a = f < 0 ? -o.hl : o.hl; } else d = hypot(f - a, r - b);
    this.X = o.x + o.vx * ahead - s * a + c * b; this.Z = o.z + o.vz * ahead - c * a - s * b; return d;
  }
  /** How far somebody at x, z has to go to be out of the way of what comes: metres a second in X, Z, and whether anybody comes at all. */
  dodge(x: number, z: number): boolean {
    for (const o of this.around) {
      const v = hypot(o.vx, o.vz); if ((!o.driven && !o.loose) || (v < 0.4 && !o.wants) || Math.abs(o.y) > 2.5) continue; /* (those on foot are on the ground) */ const dx = x - o.x, dz = z - o.z; if (dx * dx + dz * dz > 1600) continue;
      const G = going(o, v), s = G.s, c = G.c, way = !o.loose && (o.speed < -0.2 || (o.wants < 0 && o.speed < 0.2)) ? -1 : 1, f = (-s * dx - c * dz) * way, r = c * dx - s * dz, lean = o.wants && !o.mine && !o.loose && (way < 0 || r < 0 === o.steer > 0) ? Math.min(0.5, Math.abs(o.steer) * 2) : 0 /* (its nose, or going backwards both, swing out to where the wheels point) */, room = G.hw + 0.55 + lean, far = G.hl + Math.max(Math.abs(o.wants), 0.8 + v * (v < 2.4 ? 1.5 : 0.4)); /* (a quick one is the business of alarm.ts) */ if (f < -G.hl - 0.3 || f > far || Math.abs(r) > room) continue;
      const side = r < 0 ? -1 : 1, near = 1 - clamp((f - G.hl) / Math.max(1, far - G.hl), 0, 1), q = (0.9 + 1.7 * near) * side; this.X = c * q; this.Z = -s * q; return true;
    }
    return false;
  }
}
