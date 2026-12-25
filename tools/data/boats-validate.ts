/**
 * Checks the timetable of the boats (src/render/water/courses.ts) over one whole round: nobody gets too close to another boat,
 * to the shore, to a buoy or to a mooring, and nobody spins on the spot.
 *   bun tools/data/boats-validate.ts [--all]      exit code 1 and a list of problems if anything is off; --all: the closest meetings
 * Run it after changing a course, the shoreline (streets.json) or the buoys and moorings (harbour.json).
 */
import { readFileSync } from 'node:fs';
import { courses, LOOP, SIZE, type Kind } from '../../src/render/water/courses.ts';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { baked } from '../lib/where.ts';

/** Metres of water that have to stay free, and the fastest turn in degrees per second. Boats do berth, so the shore may be near. */
const LIMIT = { boat: 8, shore: 0.2, buoy: 3, turn: 15 };
/** Seconds between two looks; the fastest boats do 7 m/s. */
const STEP = 0.25;
/** Half of a hull seen from above, in shares of its length and width; a ferry is blunt at both ends. */
const BLUNT = [[0.5, 0], [0.49, 0.26], [0.42, 0.38], [0.3, 0.46], [0.1, 0.5], [-0.1, 0.5], [-0.3, 0.46], [-0.42, 0.38], [-0.49, 0.26], [-0.5, 0]] as const;
const SLIM = [[0.5, 0], [0.49, 0.05], [0.42, 0.2], [0.3, 0.46], [0.1, 0.5], [-0.1, 0.5], [-0.3, 0.46], [-0.42, 0.4], [-0.49, 0.36], [-0.5, 0]] as const;

type Line = readonly [ax: number, az: number, bx: number, bz: number];
const toLine = (x: number, z: number, [ax, az, bx, bz]: Line): number => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
const between = (a: Line, b: Line): number => {
  const side = (l: Line, x: number, z: number) => (l[2] - l[0]) * (z - l[1]) - (l[3] - l[1]) * (x - l[0]);
  if (side(a, b[0], b[1]) * side(a, b[2], b[3]) < 0 && side(b, a[0], a[1]) * side(b, a[2], a[3]) < 0) return 0;
  return Math.min(toLine(a[0], a[1], b), toLine(a[2], a[3], b), toLine(b[0], b[1], a), toLine(b[2], b[3], a));
};

const read = <T>(name: string): T => JSON.parse(readFileSync(baked(name), 'utf8')) as T;
const rings = read<StreetsFile>('streets.json').lake.flatMap((p) => [p.outer, ...(p.holes ?? [])]);
const shore: Line[] = rings.flatMap((r) => Array.from({ length: r.length / 2 }, (_, i): Line => { const j = ((i + 1) * 2) % r.length; return [r[i * 2]!, r[i * 2 + 1]!, r[j]!, r[j + 1]!]; }));
const inWater = (x: number, z: number): boolean => { let wet = false; for (const [ax, az, bx, bz] of shore) if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) wet = !wet; return wet; };
const { buoys, moorings } = read<{ buoys: number[]; moorings: number[] }>('harbour.json');
const marks: [number, number][] = []; // both lists are in decimetres
for (let i = 0; i < buoys.length; i += 3) marks.push([buoys[i]! / 10, buoys[i + 1]! / 10]);
for (let i = 0; i < moorings.length; i += 2) marks.push([moorings[i]! / 10, moorings[i + 1]! / 10]);

/** Where everybody is at every look: x, z, heading. */
const steps = LOOP / STEP, o = new Float64Array(6);
const boats = courses().map((c, i) => {
  const at = new Float64Array(steps * 3); let turn = 0, when = 0;
  for (let k = 0; k < steps; k++) { c.at(k * STEP, o); at.set([o[0]!, o[1]!, o[2]!], k * 3); if (Math.abs(o[5]!) > turn) { turn = Math.abs(o[5]!); when = k * STEP; } }
  return { name: `${c.kind} ${i}`, kind: c.kind, at, turn: (turn * 180) / Math.PI, when };
});
/** For distances a hull is a line, as long as the boat less its width, with half the width around it. */
const spine = (kind: Kind, at: Float64Array, k: number): Line => {
  const [long, wide] = SIZE[kind], x = at[k * 3]!, z = at[k * 3 + 1]!, c = (Math.cos(at[k * 3 + 2]!) * (long - wide)) / 2, s = (Math.sin(at[k * 3 + 2]!) * (long - wide)) / 2;
  return [x - c, z - s, x + c, z + s];
};

interface Near { m: number; who: string; t: number }
const closest = (list: Near[]): Near => list.reduce((a, b) => (b.m < a.m ? b : a), { m: Infinity, who: 'nobody', t: 0 });
const errors: string[] = [], judge = (what: string, list: Near[], least: number) => { for (const n of list) if (n.m < least) errors.push(`${n.who}: ${n.m.toFixed(1)} m ${what} after ${n.t} s, at least ${least} m are needed`); };

const meetings: Near[] = [];
boats.forEach((a, i) => boats.slice(0, i).forEach((b) => {
  const near: Near = { m: Infinity, who: `${a.name} and ${b.name}`, t: 0 }, reach = (SIZE[a.kind][0] + SIZE[b.kind][0]) / 2, free = (SIZE[a.kind][1] + SIZE[b.kind][1]) / 2;
  for (let k = 0; k < steps; k++) {
    const far = Math.hypot(a.at[k * 3]! - b.at[k * 3]!, a.at[k * 3 + 1]! - b.at[k * 3 + 1]!); if (far - reach > Math.min(near.m, 60)) continue;
    const m = between(spine(a.kind, a.at, k), spine(b.kind, b.at, k)) - free; if (m < near.m) { near.m = m; near.t = k * STEP; }
  }
  if (near.m < Infinity) meetings.push(near);
}));

const shores: Near[] = [], buoyed: Near[] = [];
for (const { name, kind, at } of boats) {
  const [long, wide] = SIZE[kind], outline = kind === 'ferry' || kind === 'shuttle' || kind === 'tour' ? BLUNT : SLIM, land: Near = { m: Infinity, who: name, t: 0 }, mark: Near = { m: Infinity, who: name, t: 0 };
  for (let k = 0; k < steps; k += 2) {
    const x = at[k * 3]!, z = at[k * 3 + 1]!, c = Math.cos(at[k * 3 + 2]!), s = Math.sin(at[k * 3 + 2]!), t = k * STEP, hull = spine(kind, at, k);
    for (const [mx, mz] of marks) { const m = toLine(mx, mz, hull) - wide / 2; if (m < mark.m) { mark.m = m; mark.t = t; } }
    if (!inWater(x, z)) { errors.push(`${name}: on land after ${t} s (${x.toFixed(0)}, ${z.toFixed(0)})`); break; }
    const near = shore.filter((l) => toLine(x, z, l) < long / 2 + 5); if (!near.length) continue;
    for (const [u, v] of outline) for (const q of [1, -1]) {
      const px = x + u * long * c - v * wide * q * s, pz = z + u * long * s + v * wide * q * c, m = near.reduce((a, l) => Math.min(a, toLine(px, pz, l)), Infinity) * (inWater(px, pz) ? 1 : -1);
      if (m < land.m) { land.m = m; land.t = t; }
    }
  }
  if (land.m < Infinity) shores.push(land); if (mark.m < Infinity) buoyed.push(mark);
}

judge('from each other', meetings, LIMIT.boat); judge('from the shore', shores, LIMIT.shore); judge('from a buoy or mooring', buoyed, LIMIT.buoy);
for (const b of boats) if (b.turn > LIMIT.turn) errors.push(`${b.name}: turns by ${b.turn.toFixed(0)} degrees per second after ${b.when} s, at most ${LIMIT.turn} look right`);
const say = (n: Near) => `${n.m.toFixed(1)} m (${n.who}, after ${n.t} s)`, spin = boats.reduce((a, b) => (b.turn > a.turn ? b : a));
console.log(`${boats.length} boats, one round takes ${LOOP} s\n  closest to each other: ${say(closest(meetings))}\n  closest to the shore: ${say(closest(shores))}\n  closest to a buoy or mooring: ${say(closest(buoyed))}\n  fastest turn: ${spin.turn.toFixed(1)} degrees per second (${spin.name}, after ${spin.when} s)`);
if (process.argv.includes('--all')) for (const [what, list] of [['from each other', meetings], ['from the shore', shores], ['from a buoy or mooring', buoyed]] as const) for (const n of [...list].sort((a, b) => a.m - b.m).slice(0, 10)) console.log(`  ${what}: ${say(n)}`);
for (const e of errors) console.log('  ERROR', e);
console.log(errors.length ? `${errors.length} problems` : 'the timetable is fine');
process.exit(errors.length ? 1 : 0);
