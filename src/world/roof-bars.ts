/**
 * Bars and restaurants on the roofs of the city (src/shared/roof-bars.ts): their terraces, open by season, hour and weather, and the people up there, as far as one can see them. Nothing is
 * fetched. The guests are no part of the simulation, which knows the street only: like the visitors of the CN Tower they are written behind its people (Riders.others), and only near one of these roofs.
 */
import type * as pc from 'playcanvas';
import { toModel, type PropSpec } from '../models/props/kit.ts';
import { PATIO_PROPS } from '../models/props/patio.ts';
import { ROOF_PROPS, tumbler, underRoof } from '../models/props/roof-bar.ts';
import { ROOF_PANES, STAGES } from '../models/props/roof-stages.ts';
import type { Pane } from '../models/landmarks/panes.ts';
import type { LandmarkDef } from '../models/landmarks/types.ts';
import type { Renderer } from '../render/renderer.ts';
import type { BuildingRec } from '../shared/city-types.ts';
import type { EnvState } from '../shared/env.ts';
import { patioSeason } from '../shared/patios-types.ts';
import { ROOF_BARS, roofBusy, type RoofBar } from '../shared/roof-bars.ts';
import { ACT, PFLAG, WHO, type PedState } from '../sim/types.ts';
import { Beads, WARM } from './beads.ts';
import { roofLevel } from './city.ts';
import type { PaneMesh } from './clearglass.ts';
import { barOn, covers } from './covers.ts';
import { DANCE, type Crowd } from './crowd.ts';
import { TREE_BIT, type Objects } from './objects.ts';
import { DO, planOf, WHEN, type Plan, type Seat } from './roof-plans.ts';

type Glazed = { d: Pick<LandmarkDef, 'x' | 'z' | 'yaw'>; b: { panes?: PaneMesh } };
interface Eye { x: number; y: number; z: number; yaw: number }
/** A model of a terrace in its place, and when it is there. */
interface Set { slot: number; y: number; when: number; cover: boolean; /** which thing of the plan it is */ of?: number }
export interface Terrace { /** place in ROOF_BARS */ at: number; /** how far away */ far: number; bar: RoofBar; plan: Plan; sets: Set[]; /** water, and the boards of winter */ pool: [Set, Set] | null; /** on a roof of glass, while snow lies */ snow: Set | null; bulbs: pc.MeshInstance[]; state: string; busy: number; /** may one sit under the open sky? */ fine: boolean; /** per seat: is somebody there; does the edge of the roof hide them */ here: Uint8Array; hid: Uint8Array; hour: number; /** middle, for distances */ x: number; z: number; /** surface of the roof */ level: number }

/** From so far away guests are drawn, and from the street; first number of their ids; glasses in hands at most. */
const REACH = 150, BELOW = 90, IDS = 0x31000000, GLASSES = 14, /** So many at most, all together. */ MOST = 76;
/** The wall along the edge of a roof is so much higher than its floor. */ const PARAPET = 0.85;
const hash = (a: number, b: number): number => { let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

/** Whoever stands about makes room for a visitor on the terrace (src/app/roof-lift.ts): by how much, east and south. */
export function aside(x: number, y: number, z: number, cam: Eye): [number, number] { const dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz); if (d >= 0.7 || d < 1e-3 || Math.abs(cam.y - y - 1.6) > 0.7) return [0, 0]; const k = (0.7 - d) / d; return [dx * k, dz * k]; }

export class RoofBars {
  readonly list: Terrace[] = []; private glass = { model: -1, first: 0 }; private from = 0; private to = 0; private check = 0;

  /** Call before Objects.reserve(). The floors follow the roofs of `houses`, should somebody build one of them anew. */
  place(obj: Objects, device: pc.GraphicsDevice, r: Renderer, houses: readonly BuildingRec[]): void {
    const ids = new Map<string, number>(), beads = new Beads(0.024, 46), model = (id: string, s: PropSpec, shadow: number): number => { let k = ids.get(id); if (k === undefined) { const m = toModel(`roofbar.${id}`, s); ids.set(id, (k = obj.addModel(m.id, m.lods, { lodDist: m.lodDist, maxDist: m.maxDist, shadow }))); } return k; };
    for (const [at, bar] of ROOF_BARS.entries()) {
      const plan = planOf(bar.name), stage = plan && STAGES[plan.stage]; if (!plan || !stage) { console.warn(`no plan for the roof of ${bar.name}`); continue; }
      const house = houses.find((b) => barOn(b) && covers(b, bar.x, bar.z)), [X, Z] = plan.at, level = house ? roofLevel(house) : bar.y - (plan.seats[0]?.y ?? 0), sets: Set[] = [], put = (k: number, x: number, y: number, z: number, yaw: number, tint = 0xffffff, bits = 0): number => obj.place(k, { x: X + x, y: level + y, z: Z + z, yaw, tint, bits, seed: Math.abs(x * 7.31 + z * 3.17) % 1 || 0.5 });
      put(model(plan.stage, stage.solid, 60), 0, 0, 0, 0); const pool = stage.pool ? ([0, 1].map((i) => ({ slot: put(model(`${plan.stage}.${i ? 'boards' : 'water'}`, stage.pool![i]!, 0), 0, 0, 0, 0), y: level, when: 0, cover: true })) as [Set, Set]) : null, snow: Set | null = stage.snow ? { slot: put(model(`${plan.stage}.snow`, stage.snow, 60), 0, 0, 0, 0), y: level, when: 0, cover: true } : null;
      for (const [i, t] of plan.things.entries()) { const of = t.kind === 'heater' ? PATIO_PROPS.heater! : ROOF_PROPS[t.kind], shadow = t.kind === 'candle' || t.kind === 'barglow' || t.kind === 'flames' ? 0 : 60, dry = t.cover && t.kind !== 'mast' && shadow > 0, slot = put(dry ? model(`${t.kind}.dry`, underRoof(of), shadow) : model(t.kind, of, shadow), t.x, t.y, t.z, t.yaw, t.tint, t.kind === 'shade' ? TREE_BIT : 0); if (t.when !== WHEN.Always) sets.push({ slot, y: level + t.y, when: t.when, cover: t.cover, of: i }); }
      for (const [x0, y0, z0, x1, y1, z1, sag] of plan.strings) beads.string([X + x0, level + y0, Z + z0], [X + x1, level + y1, Z + z1], sag, 0.45, WARM);
      this.list.push({ at, far: 0, bar, plan, sets, pool, snow, bulbs: [], state: '', busy: 0, fine: false, here: new Uint8Array(plan.seats.length), hid: new Uint8Array(plan.seats.length), hour: -1, x: bar.x, z: bar.z, level });
    }
    // one material for all bulbs; which piece hangs where follows from its middle
    for (const mi of beads.attach(device, r)) { const c = mi.mesh!.aabb.center; let best = this.list[0]!, d = Infinity; for (const t of this.list) { const e = Math.hypot(c.x - t.x, c.z - t.z); if (e < d) { d = e; best = t; } } mi.visible = false; best.bulbs.push(mi); }
    const m = toModel('roofbar.tumbler', tumbler); this.glass.model = obj.addModel(m.id, m.lods, { lodDist: m.lodDist, maxDist: m.maxDist, shadow: 0 });
  }
  /** Call among the other moving things. */
  reserve(obj: Objects): void { this.glass.first = obj.reserve(GLASSES); }
  /** What ClearGlass gets of the landmarks, with the panes of the pavilions behind it. */
  glazed(marks: readonly Glazed[], kinds: readonly Pane[]): [Glazed[], Pane[]] {
    const mine = this.list.flatMap((t): Glazed[] => { const glass = STAGES[t.plan.stage]!.glass; if (!glass) return []; const g = glass(t.level); return [{ d: { x: t.plan.at[0], z: t.plan.at[1], yaw: 0 }, b: { panes: { vertexCount: g.vertexCount, pos: g.pos, nrm: g.nrm, uv: g.uv, idx: g.idx, mat: g.mat.map((m) => m + kinds.length) } } }]; });
    return [[...marks, ...mine], [...kinds, ...ROOF_PANES]];
  }

  /** What stands about up there now. */
  update(env: EnvState, obj: Objects): void {
    const warm = patioSeason(env.season, env.day), dry = env.rain < 0.04 && env.wet < 0.4 && env.temperature >= 9;
    for (const t of this.list) {
      const busy = (t.busy = roofBusy(t.bar, env)), open = busy > 0, fine = (t.fine = open && warm && dry), cool = env.temperature < 16, lit = open && env.night > 0.05, white = env.snowCover > 0.3, key = `${warm}${open}${fine}${cool}${lit}${white}`; if (key === t.state) continue; t.state = key;
      const all = t.bar.season === 'all', there = (q: Set): boolean => { const mine = fine || (open && q.cover); return q.when === WHEN.Season ? warm || (all && q.cover) : q.when === WHEN.Open ? fine : q.when === WHEN.Shut ? warm && !fine : q.when === WHEN.Cool ? mine && cool : mine && lit; };
      for (const q of t.sets) show(obj, q, there(q)); if (t.pool) { show(obj, t.pool[0], warm); show(obj, t.pool[1], !warm); } if (t.snow) show(obj, t.snow, white); for (const b of t.bulbs) b.visible = lit && (fine || all);
    }
  }

  /** Writes whoever can be seen up there behind the others, from `n` up to `end`; returns how many there are then. */
  people(o: PedState, n: number, end: number, env: EnvState, cam: Eye, lodScale: number): number {
    this.from = n; end = Math.min(end, n + MOST); const second = Math.floor(env.time * 2), tick = second !== this.check; this.check = second;
    // the nearest first, so that they do not lose their guests to one behind the houses
    if (tick) { for (const t of this.list) t.far = Math.hypot(t.x - cam.x, t.z - cam.z); this.list.sort((a, b) => a.far - b.far); }
    for (const t of this.list) {
      const at = t.at, all = Math.abs(env.hour - t.hour) > 0.2; if (t.far > (cam.y < t.level ? BELOW : REACH) / lodScale + 20 || !(t.busy > 0) || cam.y < 0) { t.hour = -1; continue; }
      if (tick || t.hour < 0) { this.gather(t, at, cam, t.hour < 0 || all); t.hour = env.hour; }
      const P = t.plan, night = env.hour > 18.5 || env.hour < 5, quiet = t.bar.loud < 0.8, who = quiet || !night ? WHO.Dinner : WHO.Night;
      for (let k = 0; k < P.seats.length && n < end; k++) {
        if (!t.here[k] || t.hid[k]) continue; const s = P.seats[k]!, h = hash(at, k), staff = s.does >= DO.Staff, dances = s.does === DO.Dance;
        const act = s.does === DO.Table ? ACT.Table : s.does === DO.Stool ? ACT.Stool : s.does === DO.Sofa ? ACT.Sit : s.does === DO.Staff ? (h < 0.6 ? ACT.Serve : ACT.Idle) : s.does === DO.Dj ? ACT.Serve : dances ? DANCE : [ACT.Drink, ACT.Talk, ACT.Laugh, ACT.Drink, ACT.Talk, ACT.Idle][Math.floor(h * 6)]!;
        // (all who dance are on the beat: `look` also says how far somebody is in their movement, see Crowd.phase; a quarter of it is two beats)
        const [ax, az] = act === ACT.Table || act === ACT.Stool || act === ACT.Sit ? [0, 0] : aside(P.at[0] + s.x, t.level + s.y, P.at[1] + s.z, cam);
        put(o, n++, IDS + at * 512 + k, P.at[0] + s.x + ax, t.level + s.y, P.at[1] + s.z + az, s.yaw, act, s.does === DO.Staff ? WHO.Dinner : s.does === DO.Dj ? WHO.Night : who, dances ? (Math.floor(h * 13) + Math.floor(hash(k, at) * 4) / 4) / 13.7 : h);
      }
      for (const [k, w] of P.walks.entries()) if (n < end && (t.fine || w[4])) { const [x, z, yaw, v, far] = stroll(w, env.time + k * 17), [ax, az] = aside(P.at[0] + x, t.level + P.seats[0]!.y, P.at[1] + z, cam); put(o, n++, IDS + at * 512 + 500 + k, P.at[0] + x + ax, t.level + P.seats[0]!.y, P.at[1] + z + az, yaw, v ? ACT.Walk : ACT.Idle, WHO.Dinner, hash(at, 700 + k), v, far); }
    }
    this.to = n; return n;
  }
  /** Who is there: a share of the seats that follows from the hour, table by table. Nobody comes or goes before the eyes of the visitor, unless the clock has jumped. */
  private gather(t: Terrace, at: number, cam: Eye, afresh: boolean): void {
    const S = t.plan.seats, fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), below = cam.y < t.level + PARAPET;
    for (let k = 0; k < S.length; k++) {
      const s = S[k]!, x = t.plan.at[0] + s.x, z = t.plan.at[1] + s.z, y = t.level + s.y, dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz) || 1, high = s.does === DO.Table || s.does === DO.Sofa ? 1.35 : 1.8;
      const want = (t.fine || s.cover) && (s.does >= DO.Staff || hash(at * 31 + 5, s.band) < t.busy * (s.does === DO.Dance ? 1.05 : 0.98) - (s.does === DO.Dance ? 0.35 : 0)) ? 1 : 0;
      // from below only a head above the wall along the edge counts: how far in may somebody stand?
      t.hid[k] = 0; if (below) { const inside = this.edge(t, x, z, -dx / d, -dz / d); if (y + high - (t.level + PARAPET) + 0.3 < (inside * (y + high - cam.y)) / d) t.hid[k] = 1; }
      if (want === t.here[k]) continue; const seen = !afresh && !t.hid[k] && d < 45 && (dx * fx + dz * fz) / d > 0.5; if (!seen) t.here[k] = want;
    }
  }
  /** Metres from a place to the edge of the terrace in a direction, from the seats around it: good enough for whoever looks up. */
  private edge(t: Terrace, x: number, z: number, dx: number, dz: number): number { const b = boxOf(t.plan); const a = dx > 0 ? (t.plan.at[0] + b[2] - x) / dx : dx < 0 ? (t.plan.at[0] + b[0] - x) / dx : Infinity, c = dz > 0 ? (t.plan.at[1] + b[3] - z) / dz : dz < 0 ? (t.plan.at[1] + b[1] - z) / dz : Infinity; return Math.max(0, Math.min(a, c)); }

  /** Glasses in the hands of those who stand about with a drink. Call after Crowd.update. */
  drinks(obj: Objects, o: PedState, crowd: Crowd): void {
    const f = obj.floats, u = obj.uints, at: [number, number, number] = [0, 0, 0]; let n = 0;
    if (crowd.drinks) for (let i = this.from; i < this.to && n < GLASSES; i++) { if (o.action[i] !== ACT.Drink || !crowd.grip(i, 'glass', at)) continue; const q = (this.glass.first + n++) * 16; f[q] = f[q + 4] = at[0]; f[q + 1] = f[q + 5] = at[1]; f[q + 2] = f[q + 6] = at[2]; f[q + 3] = f[q + 7] = o.yaw[i]!; f[q + 8] = f[q + 9] = 1; f[q + 10] = f[q + 11] = 0; u[q + 12] = 0xffffff; u[q + 13] = 0; f[q + 14] = 0.5; f[q + 15] = 0; }
    obj.setDynamic(this.glass.model, this.glass.first, n);
  }

  /** Lamps of the nearest terrace, for whoever is up there or close by; returns how many lights there are then. */
  burn(into: Float32Array, count: number, cam: Eye, env: EnvState): number {
    if (env.night <= 0.05) return count; let best: Terrace | null = null, near = 95; for (const t of this.list) { const d = Math.hypot(t.x - cam.x, t.z - cam.z, (t.level - cam.y) * 0.7); if (t.busy > 0 && (t.fine || t.bar.season === 'all') && d < near) { near = d; best = t; } } if (!best) return count;
    const { plan: P, level } = best, soft = Math.min(1, (95 - near) / 25) * env.night, all = P.lamps.length > 8 ? [...P.lamps].sort((a, b) => Math.hypot(P.at[0] + a[0] - cam.x, P.at[1] + a[2] - cam.z) - Math.hypot(P.at[0] + b[0] - cam.x, P.at[1] + b[2] - cam.z)).slice(0, 8) : P.lamps;
    for (const [x, y, z, kind] of all) {
      if ((count + 1) * 12 > into.length) break; let c = [6, 4.3, 2.5]; if (kind) { if (!best.fine) continue; const a = env.time * 0.35, p = 0.75 + 0.25 * Math.cos(env.time * Math.PI * 2); c = [5.5 + 2.5 * Math.sin(a), 2 + 1.2 * Math.sin(a + 2.1), 6 + 2.5 * Math.sin(a + 4.2)].map((v) => v * p); } // on the dance floor the colour wanders, and breathes once in two beats
      into.set([P.at[0] + x, level + y, P.at[1] + z, 8.5, c[0]! * soft, c[1]! * soft, c[2]! * soft, -1, 0, -1, 0, 0], count * 12); count++;
    }
    return count;
  }
}

/** Out of sight and back again; the place stays known, so that the groups of Objects stay right. */
function show(obj: Objects, q: { slot: number; y: number }, on: boolean): void { const f = obj.floats, o = q.slot * 16, y = on ? q.y : -500, s = on ? 1 : 0; if (f[o + 8] === s) return; f[o + 1] = f[o + 5] = y; f[o + 8] = f[o + 9] = s; obj.poke(q.slot); }
const boxes = new WeakMap<Plan, [number, number, number, number]>();
const boxOf = (p: Plan): [number, number, number, number] => { let b = boxes.get(p); if (!b) { b = [1e9, 1e9, -1e9, -1e9]; for (const s of p.seats as Seat[]) b = [Math.min(b[0], s.x - 0.9), Math.min(b[1], s.z - 0.9), Math.max(b[2], s.x + 0.9), Math.max(b[3], s.z + 0.9)]; boxes.set(p, b); } return b; };
/** To and fro between two places, with a stay at each: where, which way, how fast, metres walked. */
function stroll([x0, z0, x1, z1]: Plan['walks'][number], time: number): [number, number, number, number, number] {
  const L = Math.hypot(x1 - x0, z1 - z0), V = 1.05, go = L / V, stay = 7, t = time % (2 * (go + stay)), back = t >= go + stay, u = Math.min(go, back ? t - go - stay : t), k = back ? 1 - u / go : u / go, dir = back ? -1 : 1, rounds = Math.floor(time / (2 * (go + stay)));
  return [x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, Math.atan2(-(x1 - x0) * dir, -(z1 - z0) * dir), u < go ? V : 0, (rounds * 2 + (back ? 1 : 0)) * L + u * V];
}
export function put(o: PedState, n: number, id: number, x: number, y: number, z: number, yaw: number, act: number, who: number, look: number, speed = 0, dist = 0): void {
  o.id[n] = id; o.x[n] = x; o.y[n] = y; o.z[n] = z; o.yaw[n] = yaw; o.speed[n] = speed; o.action[n] = act; o.dist[n] = dist; o.look[n] = look; o.flags[n] = PFLAG.Drinks; /* so nobody here is somebody who abstains, see wardrobe.ts */ o.who[n] = who; o.mate[n] = 0; o.load[n] = 0; o.done[n] = 0;
}
