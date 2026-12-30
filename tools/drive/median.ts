/**
 * Does whoever jumps get over the barrier between the two directions of the Don Valley Parkway and of the Gardiner, and is everybody else held back by it? Without pictures, with the real walker.
 *
 *   [SHEET=valley] bun tools/drive/median.ts [part/of = 0/1] [--every m = 40] [--list]     exit code 1 if somebody stays behind who should be over, or gets through who should not
 *
 * Along every barrier, from both sides: walks and runs into it (must not get through), then runs, walks and stands in front of it and jumps, straight and at an angle, early and late (must arrive on the road beyond it, on the
 * pavement and not in the air or below it). A car that rubs along it must be held as ever.
 */
import { Player } from '../../src/app/player.ts';
import { Skyway } from '../../src/app/skyway.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { street } from '../sim/street.ts';

const arg = (k: string, d: number): number => { const i = process.argv.indexOf(k); return i < 0 ? d : Number(process.argv[i + 1]); };
const [part, of] = (/^\d+\/\d+$/.test(process.argv[2] ?? '') ? process.argv[2]! : '0/1').split('/').map(Number) as [number, number], EVERY = arg('--every', 40), LIST = process.argv.includes('--list'), DT = 1 / 60;
{ const g = globalThis as Record<string, unknown>, none = { addEventListener() {}, style: {} }; g.window ??= none; g.document ??= none; }
const S = await street(), C = S.col, sky = new Skyway(S.streets); C.holds = S.holds; C.sky = sky;
interface Walker { mode: string; x: number; z: number; feet: number; yaw: number; sYaw: number; air: boolean; up: unknown; keys: Set<string>; teleport(x: number, z: number, yaw: number, pitch: number, y?: number): void; update(dt: number): void }
const walker = (): Walker => new Player({ addEventListener() {}, style: {} } as never, C) as unknown as Walker;

/** What somebody does: how they come (keys), from how far, how far before the barrier they jump (0 = not at all; -1 = they stand before it, jump, and only then go on), and how far from straight on, radians. */
interface Way { what: string; keys: string[]; from: number; jump: number; turn: number; over: boolean }
const RUN = ['KeyW', 'ShiftLeft'], WALK = ['KeyW'], WAYS: Way[] = [
  { what: 'walks into it', keys: WALK, from: 2.4, jump: 0, turn: 0, over: false }, { what: 'runs into it', keys: RUN, from: 2.8, jump: 0, turn: 0.5, over: false },
  ...[0.75, 1.1, 1.6, 2.3, 3].map((jump) => ({ what: `runs and jumps ${jump} m before it`, keys: RUN, from: 3.6, jump, turn: 0, over: true })), { what: 'runs and jumps at an angle', keys: RUN, from: 3, jump: 1.5, turn: 0.8, over: true },
  ...[0.75, 1.3].map((jump) => ({ what: `walks and jumps ${jump} m before it`, keys: WALK, from: 2.4, jump, turn: 0.2, over: true })), { what: 'stands before it and jumps', keys: WALK, from: 0.7, jump: -1, turn: 0, over: true },
];
const found = new Map<string, { n: number; bad: number; at: string[] }>(), count = (what: string, ok: boolean, at: string): void => { let e = found.get(what); if (!e) found.set(what, (e = { n: 0, bad: 0, at: [] })); e.n++; if (!ok) { e.bad++; e.at.push(at); } };
let points = 0, none = 0, slowest = 0, seconds = 0, overs = 0, step = 0; const out: [number, number] = [0, 0];

let run = 0; for (const q of S.streets.barriers ?? []) for (let i = 3; i < q.length; i += 3) {
  const x0 = q[i - 3]!, y0 = q[i - 2]!, z0 = q[i - 1]!, dx = q[i]! - x0, dy = q[i + 1]! - y0, dz = q[i + 2]! - z0, L = Math.hypot(dx, dz) || 1;
  for (; run < L; run += EVERY) {
    if (step++ % of !== part) continue; const t = run / L, X = x0 + dx * t, Y = y0 + dy * t, Z = z0 + dz * t; if (X < WORLD.minX + 30 || X > WORLD.maxX - 30 || Z < WORLD.minZ + 30 || Z > WORLD.maxZ - 30) continue; points++;
    /** Near its ends one walks around it. */ const end = Math.min(Math.hypot(X - q[0]!, Z - q[2]!), Math.hypot(X - q.at(-3)!, Z - q.at(-1)!)) < 14;
    for (const side of [-1, 1] as const) {
      const nx = (-dz / L) * side, nz = (dx / L) * side, /** of a road beside it */ road = (d: number, y: number): number => sky.at(X + nx * d, Z + nz * d, y), here = [Y, Y - 0.6, Y + 0.6].map((y) => road(2.6, y)).find((v) => v === v) ?? NaN, there = [Y, Y - 0.6, Y + 0.6].map((y) => road(-2.6, y)).find((v) => v === v) ?? NaN, name = `${X.toFixed(0)}, ${Z.toFixed(0)}${side > 0 ? ' +' : ' -'}`;
      if (here !== here || there !== there) { none++; if (LIST) console.log(`no road ${here !== here ? 'before' : 'beyond'} the barrier at ${name}`); continue; }
      if (sky.push(X + nx * 0.7, Z + nz * 0.7, 1, here, out)) count('a car is held', out[0] * nx + out[1] * nz > 0.3, name); else count('a car is held', false, name);
      for (const w of WAYS) {
        if (end && !w.over) continue;
        const me = walker(); me.mode = 'walk'; const a = w.turn, hx = -nx * Math.cos(a) + nz * Math.sin(a), hz = -nz * Math.cos(a) - nx * Math.sin(a), back = w.from / Math.cos(a), yaw = Math.atan2(-hx, -hz);
        me.teleport(X - hx * back, Z - hz * back, yaw, 0, here); if (Math.abs(me.feet - here) > 0.5) { count('stands on the road at first', false, `${name}: feet ${me.feet.toFixed(1)}, road ${here.toFixed(1)}`); continue; } count('stands on the road at first', true, name);
        /** Metres before the barrier, below 0 beyond it: from the nearest piece of it, since it bends. */ const off = (): number => { let best = Infinity, on = 0; for (let k = Math.max(3, i - 60); k < Math.min(q.length, i + 63); k += 3) { const ax = q[k - 3]!, az = q[k - 1]!, ex = q[k]! - ax, ez = q[k + 2]! - az, l = Math.hypot(ex, ez) || 1, u = Math.max(0, Math.min(1, ((me.x - ax) * ex + (me.z - az) * ez) / (l * l))), px = me.x - ax - ex * u, pz = me.z - az - ez * u, d = Math.hypot(px, pz); if (d < best) { best = d; on = Math.sign((-ez * px + ex * pz) * side); } } return best * (on || 1); }; let leapt = false, T = 0, over = NaN, start = NaN; if (w.jump >= 0) for (const k of w.keys) me.keys.add(k);
        for (; T < 4.5; T += DT) {
          if (!leapt && w.jump && (w.jump < 0 ? T > 0.3 : off() < w.jump)) { me.keys.add('Space'); leapt = true; start = T; if (w.jump < 0) for (const k of w.keys) me.keys.add(k); }
          me.update(DT); if (off() < -1 && !me.air && !me.up) { over = T; break; }
        }
        const h = sky.at(me.x, me.z, me.feet), lands = Math.abs(me.feet - h) < 0.2; if (w.over) { count(w.what, over === over && lands, `${name}: ${over === over ? `feet ${me.feet.toFixed(2)}, road ${h.toFixed(2)}` : `${off().toFixed(2)} m before it, ${(me.feet - here).toFixed(2)} m up`}`); if (over === over && start === start) { overs++; seconds += over - start; slowest = Math.max(slowest, over - start); } } else count(w.what, over !== over && off() > 0.25, `${name}: ${off().toFixed(2)} m`);
      }
    }
  }
  run -= L;
}
let wrong = 0; for (const [what, e] of found) { wrong += e.bad; console.log(`${e.bad ? 'WRONG' : '   ok'} ${what}: ${e.n - e.bad} of ${e.n}${e.bad ? `, not at ${e.at.slice(0, LIST ? 99 : 4).join(' | ')}` : ''}`); }
console.log(`${points} places on ${(S.streets.barriers ?? []).length} barriers, ${none} sides without a road; over it in ${overs ? (seconds / overs).toFixed(1) : '-'} s on average, ${slowest.toFixed(1)} s at most`); process.exit(wrong ? 1 : 0);
