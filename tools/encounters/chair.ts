/**
 * bun tools/encounters/chair.ts [times = 12] [from = 0]     (several can run side by side, each from another number on) the scene of encounter-chair.ts in the simulated town, without a page: does the chair fall from the balcony to the pavement, is nobody under it, not even a visitor who runs there,
 * does it come to rest on the ground and out of the road, do people come to look, is it gone once nobody sees it, and does everything come to an end?
 */
import '../lib/flat-canvas.ts';
import { Collider } from '../../src/app/collide.ts';
import { lawnChairs } from '../../src/models/props/lawn-chair.ts';
import { ENCOUNTER_PLACES } from '../../src/shared/encounter-places.ts';
import { CitySim } from '../../src/sim/index.ts';
import { BALCONY, flight } from '../../src/world/encounter-chair.ts';
import { Encounters } from '../../src/world/encounters.ts';
import { Knocked, type Stage } from '../../src/world/knocked.ts';
import { packGeo } from '../../src/world/pack.ts';
import { balconiesOf, storeys } from '../../src/world/trim-boxes.ts';
import { env, load } from '../sim/town.ts';
import { Rand } from '../../src/sim/util.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
const S = await load(), DT = 1 / 60, times = Number(process.argv[2] ?? 12), from = Number(process.argv[3] ?? 0); let bad = 0; const wrong = (s: string): void => { bad++; console.log(`  WRONG ${s}`); }, rest = (): Promise<void> => new Promise((r) => setTimeout(r, 0)), p = ENCOUNTER_PLACES.find((q) => q.act === 'chair')!;
{ // is the balcony there?
  const b = S.buildings.buildings.find((q) => q.name === 'Maple Leaf Square' && q.tier === 0 && q.y1 > 150)!, o = b.outer, st = storeys(b), y = st.base + 43 * st.F; let south = false; for (let e = 0; e < o.length / 2; e++) { const j = (e * 2 + 2) % o.length, L = Math.hypot(o[j]! - o[e * 2]!, o[j + 1]! - o[e * 2 + 1]!), c = balconiesOf(b, e, L); if (c && L > 20 && Math.abs(Math.max(o[e * 2 + 1]!, o[j + 1]!) + c.depth - BALCONY.z) < 0.1 && Math.min(o[e * 2]!, o[j]!) < p.x + 4) south = true; }
  console.log(`45th floor at ${y.toFixed(2)} m of ${b.y1} m, ${flight(y, 1.5, 1.5)[0].toFixed(1)} s to the ground`); if (!south || Math.abs(y - BALCONY.y) > 0.15) wrong('there is no balcony where it falls from');
}
class Shelf implements Stage { floats = new Float32Array(64); uints = new Uint32Array(this.floats.buffer); shown = new Map<number, number>(); poke(): void {} stray(): void {} hides(): boolean { return false; } setDynamic(m: number, _: number, n: number): void { this.shown.set(m, n); } }
const C = new Collider(S.base.kindAt, S.heightAt); for (const r of S.solid) C.ring(r);
for (let k = from; k < from + times; k++) {
  const shelf = new Shelf(), things = new Knocked(shelf, C), m = lawnChairs(); things.pool('piece.lawn', 'chair', 0, 0, 1, packGeo(m.whole.lods[1]!)); things.pool('piece.bent', 'chair', 1, 1, 1, packGeo(m.broken.lods[1]!)); shelf.floats[1] = shelf.floats[17] = -100;
  const sim = new CitySim(S.streets, { seed: 3 + k, maxVehicles: 420, maxPeds: 520, solid: S.solid, made: S.made }) as any, runs = k % 3 === 2 /* a visitor who runs underneath as soon as it falls */, cam = { x: p.x + 4, y: 1.7, z: p.z + (k % 2 ? 22 : -4), yaw: 0 }; if (!(k % 2)) cam.x = p.x - 5 - 14; cam.yaw = Math.atan2(cam.x - p.x, cam.z - p.z); const e = env(10 + (k % 4) * 3), start = { ...cam };
  let looks = 0; const crowd = { twin: () => null, dress: () => {}, gestures: { ask: () => { looks++; } }, assets: { people: [] } } as any, E = new Encounters(crowd, async () => null as any, 7 + k, things) as any, F = sim.folk; E.today = () => false; for (let f = 0; f < 400; f++) sim.update(DT, cam, e);
  let ok: boolean | null = null; void E.begin('chair', 0).then((v: boolean) => (ok = v)); for (let f = 0; f < 60 * 60 && ok === null; f++) { sim.update(DT, cam, e); E.step(sim, e, DT, cam); if (f % 5 === 0) await rest(); } const a = E.act; if (!ok || !a) { wrong(`${k}: did not begin`); continue; }
  let t = 0, thrown = -1, down = -1, still = -1, nearest = 99, me = 99, top = 0, bounce = 0, most = 0, watch = 0, b: any = null, broken = 0; const heard: Record<string, number> = {};
  for (let f = 0; f < 60 * 400 && E.act; f++) {
    t += DT; sim.update(DT, cam, e); E.step(sim, e, DT, cam); for (const q of sim.events) if (q.kind === 'crash' || q.kind === 'clatter') heard[q.kind] = (heard[q.kind] ?? 0) + 1; things.update(DT, sim.vehicles, -1, cam, () => false); if (f % 5 === 0) await rest();
    if (a.told === 'falls' && thrown < 0) { thrown = t; b = a.drop.body; top = b.y; looks = 0; } if (!b) continue; if (down < 0 && b.struck) { down = t; broken = shelf.shown.get(1) ?? 0; for (let i = 0; i < F.n; i++) nearest = Math.min(nearest, Math.hypot(F.x[i] - b.x, F.z[i] - b.z)); me = Math.hypot(cam.x - b.x, cam.z - b.z); }
    if (down > 0 && still < 0) { bounce = Math.max(bounce, b.low); if (!b.awake) still = t; } if (runs && down < 0) { const d = Math.hypot(a.x - cam.x, a.z - cam.z); if (d > 0.1) { cam.x += ((a.x - cam.x) / d) * Math.min(d, 5 * DT); cam.z += ((a.z - cam.z) / d) * Math.min(d, 5 * DT); } }
    if (still > 0) { most = Math.max(most, a.crowd.all.filter((o: any) => o.here).length); watch = t - still; }
  }
  if (thrown < 0) { wrong(`${k}: nothing fell in ${t.toFixed(0)} s`); continue; } const low = b.low, road = F.w.net.road.at(b.x, b.z), long = b.half * 2;
  console.log(`${k}: thrown after ${thrown.toFixed(1)} s from ${top.toFixed(1)} m, down in ${(down - thrown).toFixed(1)} s at ${a.hit.toFixed(1)} m/s, ${Math.hypot(b.x - a.x, b.z - a.z).toFixed(1)} m from where it was to land, bounced ${bounce.toFixed(2)} m, still after ${(still - down).toFixed(1)} s at ${b.x.toFixed(1)}, ${b.z.toFixed(1)} (${low.toFixed(2)} m, ${road ? 'road' : 'pavement'}); nearest person ${nearest.toFixed(1)} m, visitor ${me.toFixed(1)} m${runs ? ' (ran there)' : ''}; heard ${JSON.stringify(heard)}; up to ${most} watched, ${watch.toFixed(0)} s`); void long; void start;
  if (nearest < 2.2) wrong('somebody is under it'); if (me < 1.2) wrong('the visitor is under it'); if (down - thrown < 5 || down - thrown > 9) wrong('falls too fast or too slowly'); if (still < 0) wrong('does not lie still'); if (Math.abs(low - 0.15) > 0.06) wrong('does not lie on the pavement'); if (road) wrong('lies on the road'); if (!broken) wrong('is still whole'); if (heard.crash !== 1) wrong('no crash, or several'); if (E.act) wrong('does not end');
  if (!things.groups.length) wrong('vanished while somebody looked'); const far = { x: p.x + 400, y: 1.7, z: p.z, yaw: 0 }; for (let f = 0; f < 120; f++) things.update(DT, sim.vehicles, -1, far, () => true); if (things.groups.length || shelf.shown.get(0) || shelf.shown.get(1)) wrong('still there when nobody looks'); if (!things.drop('piece.lawn.chair', 'piece.bent.chair', 0, 100, 0, 0, [0, 0, 0], [0, 0, 0], 0.017)) wrong('cannot fall a second time');
}
{ // one that never fell has not been met, however long somebody stood there; one that fell has
  for (const counts of [false, true]) { const E = new Encounters({} as any, async () => null as any, 3) as any, a = { name: 'chair', over: true, near: 5, counts, rooms: [], crowd: { all: [], step: () => {} }, show: {} }; E.coin = 0.2; E.seen = 100; E.act = a; E.play(a, { folk: {} }, 0, { x: p.x, y: 1.7, z: p.z }, false); if (E.act || (E.coin === 1) !== counts || E.pause > 0 !== counts) wrong(counts ? 'what fell does not count' : 'what never fell counts'); }
}
{ // a coin for every visit, always on 9 February, once in a visit
  const r = new Rand(5), E = new Encounters({} as any, async () => null as any, 3, null, () => r.next()) as any, come = (e: any): boolean => { E.visit(p.x + 400, p.z); if (E.visit(p.x + 200, p.z), E.there) wrong('tosses the coin too far away'); E.visit(p.x + 30, p.z); const q = E.today(p, e); E.visit(p.x + 210, p.z); E.visit(p.x + 20, p.z); if (E.today(p, e) !== q) wrong('another answer in the same visit'); return q; };
  const often = (e: any): number => { let n = 0; for (let k = 0; k < 2000; k++) if (come(e)) n++; return n / 20; }, on = (s: string, day = 190): any => env(10, { day, date: Date.parse(s) / 864e5 }), some = often(on('2026-12-26')), before = often(on('2027-02-08')), after = often(on('2027-02-10')), then = often(on('2027-02-09')), city = often(on('2026-12-26', 40));
  console.log(`it falls on ${some} % of the visits, on 8 and 10 February on ${before} and ${after} %, on 9 February on ${then} %, if only the city has that date on ${city} %`); if ([some, before, after].some((q) => q < 46 || q > 54)) wrong('not every second time'); if (then < 100 || city < 100) wrong('not always on its day');
  come(on('2027-02-09')); E.coin = 1; if (E.today(p, on('2027-02-09'))) wrong('falls twice in a visit');
}
console.log(bad ? `${bad} things are wrong` : 'all well'); process.exit(bad ? 1 : 0);
