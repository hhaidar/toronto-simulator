/**
 * Inside the food trucks: whoever serves takes the orders at the window, fetches what is ready and hands it out; the cook behind works along the back wall and puts one
 * order after the other on the counter. Only what they do and where they stand; their hands move in app/galley.ts, the customers belong to stalls.ts.
 */
import { AT, FETCH, FOOD, INSIDE, KITCHENS, OUTSIDE, PANE, PASS_T, SPOT, TASK, VAN_EAT, VAN_LINES, VAN_WAIT, WORKTOP, stations, type Gear } from '../shared/stands.ts';
import { GAP, HALF, TRUCKS_NOW, truckAt, type TruckId } from '../shared/food-trucks.ts';
import type { Peds } from './peds.ts';
import { PASS } from './peds.ts';
import { ACT } from './types.ts';
import type { Rand } from './util.ts';

type At = readonly [number, number];
export interface Van {
  /** Its place among the trucks, which one stands there today, the middle of its window, half its width. */ readonly t: number; kind: TruckId; m: number; half: number; food: number; gear: { x: number; gear: Gear; w: number }[];
  /** Whoever serves: where they are now along the truck and across it. */ sx: number; sz: number;
  /** The cook, the place in the list; where they are now, at which appliance, seconds there, and how long they stay; TASK. */ readonly cook: number; at: number; cx: number; cz: number; station: number; ct: number; stay: number; task: number;
  /** Ordered and not ready yet: guests, and the seconds it still takes. */ readonly orders: { k: number; due: number }[]; /** The guest whose food stands on the counter inside, or -1, and the one it is being handed to. */ ready: number; pick: number;
}
/** Feet of the people inside above the pavement (the truck stands on the road, 15 centimetres lower). */ const HIGH = INSIDE.y - 0.15;

export const newVan = (t: number, id: number): Van => ({ t, kind: 'truck_poutine', m: 0, half: HALF, food: FOOD.Tray, gear: [], sx: 0, sz: 0, cook: id, at: -1, cx: 0, cz: 0, station: 0, ct: 0, stay: 6, task: TASK.Work, orders: [], ready: -1, pick: -1 });
/** Every morning another truck may stand there. Answers whether it is another one. */
export function refit(v: Van, day: number): boolean {
  const kind = truckAt(v.t, day); if (kind === v.kind && v.gear.length) return false; const q = KITCHENS[kind]; v.kind = kind; v.m = (q.win[0] + q.win[1] - (q.pane ? PANE : 0)) / 2; v.half = q.half; v.food = q.food; v.gear = stations(kind); v.station = 0; v.sx = v.m; v.sz = -q.half + INSIDE.front; v.cx = v.gear[0]!.x; v.cz = q.half - INSIDE.back; v.ready = v.pick = -1; v.orders.length = 0; v.task = TASK.Work; return true;
}
export const vanOpen = (v: Van): boolean => TRUCKS_NOW.here[v.t]! > 0 && TRUCKS_NOW.open[v.t]! > 0;
/** Nobody has to cook ice cream, and the smallest kitchens still have room for two. */ export const hasCook = (v: Van): boolean => v.food !== FOOD.Cone;
export interface Spots { vendor: At; front: At; side: At; bin: At }
export const vanSpots = (v: Van): Spots => ({ vendor: [v.m, -v.half + INSIDE.front], front: [v.m + AT.order, -OUTSIDE], side: [v.m + AT.pick, -OUTSIDE], bin: [KITCHENS[v.kind].box[0] - 0.25, -HALF - GAP - 0.36] });
export const CART_SPOTS: Spots = SPOT;
/** Ways to line up, places to wait and to eat, in the measures of the truck: clear of the bin at its one end and of the board on the pavement at the other. */
export function vanWays(v: Van): { lines: At[][]; wait: At[]; eat: At[] } {
  const bin = vanSpots(v).bin, board: At = [KITCHENS[v.kind].box[1] + 0.3, -HALF - GAP - 0.55], far = (p: At, q: At): number => Math.hypot(p[0] - q[0], p[1] - q[1]), by = (l: readonly At[]): At[] => l.map(([x, z]) => [x + v.m, z]), clear = (p: At): boolean => far(p, board) > 0.85 && far(p, bin) > 0.75;
  return { lines: VAN_LINES.map((l) => by(l).map((p): At => (far(p, bin) < 0.75 ? [p[0], p[1] - 0.3] : p))), wait: by(VAN_WAIT).filter(clear), eat: by(VAN_EAT).filter(clear) };
}

const near = (a: number, b: number, k: number): number => a + (b - a) * k;
/** Puts somebody inside the truck at x, z, turned by `turn` from the window. Their feet are out of sight, so they simply glide. */
export function inside(F: Peds, i: number, q: { x: number; z: number; yaw: number; c: number; s: number }, x: number, z: number, turn: number, act: number): void { F.x[i] = q.x + x * q.c + z * q.s; F.z[i] = q.z - x * q.s + z * q.c; F.stand(i, q.yaw + turn); F.pass[i] = PASS.Stay | PASS.Stairs | PASS.High | PASS.Road | PASS.Door; F.floor(i, HIGH); F.act[i] = act; }

/** The cook goes on with the work. True at the moment when something is put on the counter. */
export function cooks(v: Van, F: Peds, i: number, q: { x: number; z: number; yaw: number; c: number; s: number }, dt: number, R: Rand): boolean {
  const was = v.ct; v.ct += dt; let done = false; for (const o of v.orders) { if (o.due > 0) { o.due -= dt; break; } }
  if (v.task === TASK.Work) {
    if (v.orders.length && v.orders[0]!.due <= 0 && v.ready < 0 && v.ct > 1.5) { v.task = TASK.Pass; v.ct = 0; }
    else if (v.ct > v.stay) { const n = v.gear.length; let k = (v.station + 1 + Math.floor(R.next() * Math.max(1, n - 1))) % n; if (v.gear[k]!.gear === 'freezer') k = (k + 1) % n; v.station = k; v.ct = 0; v.stay = 6 + 8 * R.next(); }
  } else { if (was < PASS_T.down && v.ct >= PASS_T.down && v.orders.length) { v.ready = v.orders.shift()!.k; done = true; } if (v.ct > PASS_T.back) { v.task = TASK.Work; v.ct = 0; } }
  const out = v.task === TASK.Pass && v.ct < PASS_T.down + 0.35, k = Math.min(1, 3.4 * dt); v.cx = near(v.cx, out ? v.m + AT.pass + 0.4 : v.gear[v.station]!.x, k); v.cz = near(v.cz, out ? -v.half + INSIDE.pass : v.half - INSIDE.back, k); inside(F, i, q, v.cx, v.cz, out ? 0.12 : Math.PI, ACT.Serve); return done;
}
/** Whoever serves goes to the place on this side of the window, or with ice cream to the machine; `turn` from the window. */
export function serves(v: Van, F: Peds, i: number, q: { x: number; z: number; yaw: number; c: number; s: number }, dt: number, x: number, turn: number, act: number, machine: boolean): void { const k = Math.min(1, 3.6 * dt); v.sx = near(v.sx, x, k); v.sz = near(v.sz, machine ? v.half - INSIDE.back : -v.half + INSIDE.front, k); inside(F, i, q, v.sx, v.sz, turn, act); }
/** Seconds until the food is in the hand and at the window. */ export const fetching = (v: Van): number => (v.food === FOOD.Cone ? FETCH.cone : FETCH.ready);
export { WORKTOP };
