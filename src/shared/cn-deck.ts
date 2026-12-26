/**
 * The lifts and the observation level of the CN Tower in numbers: where the cabins run, how fast, what stands on the floor up there. The model (models/landmarks/tower-top.ts), the ride
 * (app/tower.ts) and whoever walks there go by the same ones. Free of engine imports.
 *
 * Places are told in two ways, both from the axis of the tower: `R`, `T` = out through the lift doors and to the right as seen from out there, or a distance and a bearing atan2(z, x) in degrees
 * (0 = east, 90 = south, 180 = west, 270 = north). Heights count from the ground at the foot of the tower.
 */
const D = Math.PI / 180;
export const AXIS = { x: -609.85, z: 329.35 } as const;
/** Metres above the sea of the ground at its foot, for the maps that only see it from afar. */ export const CN_GROUND = 81.4;
/** The lifts that carry visitors run in the notch that looks east-south-east, over the harbour and the towers of the banks: its bearing, the way out of it, the way to the right of somebody who faces it. */
export const NOTCH = 30, OUT = [Math.cos(NOTCH * D), Math.sin(NOTCH * D)] as const, RIGHT = [Math.sin(NOTCH * D), -Math.cos(NOTCH * D)] as const;
export const toRT = (x: number, z: number): [R: number, T: number] => { const a = x - AXIS.x, b = z - AXIS.z; return [a * OUT[0] + b * OUT[1], a * RIGHT[0] + b * RIGHT[1]]; };
export const toXZ = (R: number, T: number): [x: number, z: number] => [AXIS.x + OUT[0] * R + RIGHT[0] * T, AXIS.z + OUT[1] * R + RIGHT[1] * T];
/** A camera with this yaw looks out of the cabin. */ export const OUTWARD = Math.atan2(-OUT[0], -OUT[1]);

/** The middle of either cabin, half its width inside, its back wall, its front, half its door; the wall with the doors at the foot and up there. */
export const CABS = [-1.02, 1.02] as const, HALF = 0.86, BACK = 4.75, FRONT = 6.86, GATE = 0.55, WALL_FOOT = 7.5, WALL_TOP = 7.6, ROOF = 2.42, DOOR_H = 2.16;
/** The shaft both cabins of a notch run in: its back wall, half its width, the inner face of the piers beside the glass, half the width between them; the panes and how far apart the bars
 *  are that hold them, from here to there. The doors at the landings stand in a recess, this far from the axis. */
export const WELL = { back: 4.6, half: 2.3, pier: 7.05, gap: 1.98, pane: 7.3, step: 1.21, y0: 9, y1: 327.6 } as const, SILL_R = 7.02;
/** Floors: the pavement, the main observation level. How far up that is. */
export const PAVE = 0.15, DECK = 346.1, CEIL = 349, HIGH = DECK - PAVE;
/** Metres a second, a second squared, a second cubed: speed comes and goes softly, and it takes 58 seconds from the pavement to the top. At either end a cabin of the timetable rests so many seconds. */
export const SPEED = 6.6, GAIN = 1.35, JERK = 1.6, REST = 45; const GATHER = SPEED / GAIN + GAIN / JERK; export const RIDE = HIGH / SPEED + GATHER;
/** Which part of the tower's near model the underside of the pod is, after the six lifts. */ export const UNDERSIDE = 6; /** And what closes the shafts at the top, after the six counterweights. */ export const LID = UNDERSIDE + 7;
/** How far the two cabins are ahead in their round, see the part kind 'lift'. */ export const AHEAD = [0, 0.41] as const;
/** Metres from the start while it gathers speed: first the push grows, then it stays, then it goes. */
const gathered = (s: number): number => { const a = GAIN / JERK, b = SPEED / GAIN, r = GATHER - s, v = 0.5 * JERK * a * a; return s <= 0 ? 0 : s < a ? (JERK * s ** 3) / 6 : s < b ? (JERK * a ** 3) / 6 + v * (s - a) + 0.5 * GAIN * (s - a) ** 2 : SPEED * (0.5 * GATHER - r) + (JERK * r ** 3) / 6; };
/** Metres above the lower end after so many seconds on the way up, `high` metres in all. */
export const risen = (s: number, high = HIGH): number => { const ride = high / SPEED + GATHER; return s >= ride ? high : s < GATHER ? gathered(s) : s > ride - GATHER ? high - gathered(ride - s) : SPEED * (s - 0.5 * GATHER); };
/** The round of a cabin of the timetable: seconds since it left the lower end, or the upper one. */
function round(high: number, ahead: number, t: number): [s: number, down: boolean, ride: number] { const ride = high / SPEED + GATHER, turn = 2 * (ride + REST), u = (((t / turn + ahead) % 1) + 1) % 1 * turn, down = u > turn / 2; return [down ? u - turn / 2 : u, down, ride]; }
/** Height of a cabin of the timetable above its lowest place, the same as lifted() in uber.wgsl. */
export function lifted(high: number, ahead: number, t: number): number { const [s, down, ride] = round(high, ahead, t), y = risen(Math.min(s, ride), high); return down ? high - y : y; }
/** Whether its doors stand open at the end where it rests: a moment after it has come until a moment before it goes. */
export function waits(ahead: number, t: number): 'foot' | 'top' | null { const [s, down, ride] = round(HIGH, ahead, t); return s > ride + 1.2 && s < ride + REST - 3.4 ? (down ? 'foot' : 'top') : null; }
/** Which trip this is since midnight, so that others ride every time: up and down count as two. */
export function trips(high: number, ahead: number, t: number): number { const turn = 2 * (high / SPEED + GATHER + REST); return Math.floor(2 * (t / turn + ahead)); }

// --- the main observation level ---------------------------------------------------------------------------------------
/** The core is a hexagon: so far from the axis to its sides, which look along 30, 90 … 330 degrees. */ export const CORE = WALL_TOP;
/** The glass at floor height and at its upper end, 2.4 m higher: it leans out. The handrail before it. */
export const GLASS_LOW = 21.72, GLASS_HIGH = 21.98, HEAD = 348.55, RAIL = 21.12, /** the sill where the wall is half as high */ SILL = 346.8;
/** Where the glass reaches down to the floor: three stretches, over the harbour and the banks, over downtown, over the stadium and the west. */
export const FULL: readonly (readonly [from: number, to: number])[] = [[-6, 66], [126, 186], [246, 306]];
const within = (a: number, [from, to]: readonly [number, number]): boolean => (((a - from) % 360) + 360) % 360 <= to - from;
export const fullGlass = (a: number): boolean => FULL.some((s) => within(a, s));
/** Rooms nobody gets into: washrooms, kitchen, stores. Bearings and distances. */
export const ROOMS: readonly Sector[] = [{ a0: 192, a1: 352, r0: 6, r1: 13.4 }, { a0: 62, a1: 76, r0: 6, r1: 12.6 }];
/** The café: its counter stands before the rooms. */ export const COUNTER: Sector = { a0: 212, a1: 238, r0: 14.35, r1: 15 };
export interface Sector { a0: number; a1: number; r0: number; r1: number }
export const BENCHES: readonly Sector[] = [[8, 22], [38, 52], [104, 118], [146, 160], [176, 188], [252, 266], [286, 300], [322, 334]].map(([a0, a1]) => ({ a0: a0!, a1: a1!, r0: 17.35, r1: 17.95 }));
/** Round columns between floor and ceiling. */ export const COLUMNS = { r: 14.9, size: 0.3, at: Array.from({ length: 12 }, (_, i) => 15 + i * 30).filter((a) => ![15, 45, 225].includes(a)) };
/** Telescopes stand where the wall is half as high. */ export const SCOPES: readonly number[] = [76, 92, 108, 194, 210, 226, 314, 330, 344], SCOPE_R = 20.45;

// --- the level below, with the glass floor and the way out to the terrace ----------------------------------------------
/** Its floor and its ceiling; the wall with the windows to the terrace; the parapet of the terrace, where its handrail runs. */ export const LOW = 342.2, LOW_CEIL = 345.3, WINDOW = 15.4, EDGE = 17.9, OUTER_RAIL = 17.72;
/** The room runs from this bearing to that one; doors to the terrace, as wide as one pane of the wall. */ export const ROOM = [84, 186] as const, GATES_OUT: readonly (readonly [number, number])[] = [[90, 97.5], [172.5, 180]];
/** Panes one stands on, one above the other. */ export const PANE_TOP: Sector = { a0: 135, a1: 165, r0: 9, r1: 13.3 }, PANE_LOW: Sector = { a0: 129, a1: 171, r0: 8.7, r1: 14.4 };
/** The stairs between both levels, down towards the west. */ export const STAIRS: Sector & { n: number } = { a0: 90, a1: 124, r0: 10.4, r1: 12.4, n: 22 };
/** Height of the stairs at a bearing. */
export const stairAt = (a: number): number => { const k = Math.floor(((a - STAIRS.a0) / (STAIRS.a1 - STAIRS.a0)) * STAIRS.n + 1e-6); return DECK - ((DECK - LOW) * Math.max(0, Math.min(STAIRS.n, k + 1))) / STAIRS.n; };
/** Where somebody up there is: on which level, between them, or out on the terrace. */ export type Level = 'top' | 'stairs' | 'low' | 'out';

// --- walking there ----------------------------------------------------------------------------------------------------
/** What the walker asks of the ground, whichever it is: the city (app/collide.ts) or this. */
export interface DeckState { /** Height of the cabin floor. */ y: number; /** Who stands in the cabin: out from the axis, to the right of its middle, two numbers each. */ folk?: readonly number[]; /** Which cabin. */ cab: number; /** How far its doors are open, 0 to 1, and where they lead to. */ open: number; at: 'foot' | 'top' | null; level: Level }
export type Zone = 'foot' | 'cab' | 'top';
/** How close the middle of somebody comes to a wall in the cabin and elsewhere. */ const SLIM = 0.24; export const BODY = 0.32;
const wrap = (a: number): number => ((a % 360) + 540) % 360 - 180;

/** Pushes (R, T) out of the core of the tower, but for the open door; says whether somebody has gone in there. */
export function walkTop(p: [R: number, T: number], s: DeckState): Zone {
  if (s.level !== 'top') return walkBelow(p, s);
  let [R, T] = p; const door = s.at === 'top' && s.open > 0.55, off = T - CABS[s.cab]!;
  if (door && Math.abs(off) < GATE - 0.12 && R < CORE + BODY && R > FRONT - 0.6) { p[1] = CABS[s.cab]! + Math.max(-GATE + SLIM, Math.min(GATE - SLIM, off)); return R < FRONT ? 'cab' : 'top'; }
  for (let round = 0; round < 3; round++) {
    // the hexagon: its side that looks most this way
    let best = -Infinity, bc = 1, bs = 0; for (let k = 0; k < 6; k++) { const c = Math.cos(k * 60 * D), q = Math.sin(k * 60 * D), d = R * c + T * q; if (d > best) { best = d; bc = c; bs = q; } }
    if (best < CORE + BODY) { R += bc * (CORE + BODY - best); T += bs * (CORE + BODY - best); }
    // `T` runs to the right of somebody who looks at the tower, so bearings run the other way
    let r = Math.hypot(R, T), a = NOTCH - Math.atan2(T, R) / D, hit = false;
    const box = (q: Sector) => { const m = (q.a0 + q.a1) / 2, h = (q.a1 - q.a0) / 2, e = wrap(a - m), ca = Math.max(-h, Math.min(h, e)), cr = Math.max(q.r0, Math.min(q.r1, r)), da = (e - ca) * D, dx = r * Math.cos(da) - cr, dy = r * Math.sin(da), d = Math.hypot(dx, dy); if (d >= BODY) return; hit = true;
      if (d > 1e-4) { const nx = cr + (dx / d) * BODY, ny = (dy / d) * BODY; r = Math.hypot(nx, ny); a = m + ca + Math.atan2(ny, nx) / D; return; }
      const out = q.r1 + BODY - r, inn = r - q.r0 + BODY, side = (h - Math.abs(e)) * D * r + BODY; // in the middle of it: out on the nearest side
      if (q.r0 > CORE && inn < out && inn < side) r -= inn; else if (out < side) r += out; else a = m + Math.sign(e || 1) * (h + BODY / r / D); };
    const post = (at: number, from: number, size: number) => { const e = wrap(a - at) * D, dx = r * Math.cos(e) - from, dy = r * Math.sin(e), d = Math.hypot(dx, dy), need = size + BODY; if (d >= need) return; hit = true; const k = d > 1e-4 ? need / d : 0, nx = from + (k ? dx * k : -need), ny = dy * k; r = Math.hypot(nx, ny); a = at + Math.atan2(ny, nx) / D; };
    { const e = wrap(a - STAIRS.a0); if (r > STAIRS.r0 + 0.14 && r < STAIRS.r1 - 0.14 && e > -1.7 && e < 8) { s.level = 'stairs'; return walkBelow(p, s); } }
    box(STAIRS); for (const q of ROOMS) box(q); box(COUNTER); for (const q of BENCHES) box(q); for (const c of COLUMNS.at) post(c, COLUMNS.r, COLUMNS.size); for (const c of SCOPES) post(c, SCOPE_R, 0.14);
    if (r > RAIL - BODY) { r = RAIL - BODY; hit = true; }
    const t = (NOTCH - a) * D; R = r * Math.cos(t); T = r * Math.sin(t); if (!hit) break;
  }
  p[0] = R; p[1] = T; return 'top';
}
/** On the stairs, on the lower level and out on the terrace. */
function walkBelow(p: [R: number, T: number], s: DeckState): Zone {
  let r = Math.hypot(p[0], p[1]), a = NOTCH - Math.atan2(p[1], p[0]) / D; const S = STAIRS, side = BODY / D, put = (): Zone => { const t = (NOTCH - a) * D; p[0] = r * Math.cos(t); p[1] = r * Math.sin(t); return 'top'; };
  a = ((a % 360) + 360) % 360;
  if (s.level === 'stairs') { r = Math.max(S.r0 + BODY, Math.min(S.r1 - BODY, r)); if (a < S.a0 - 1.9 || a > 300) { s.level = 'top'; a = Math.min(a, S.a0 - 1.95); } else if (a > S.a1 + 1.9) s.level = 'low'; return put(); }
  const gate = GATES_OUT.find((g) => a > g[0] && a < g[1]);
  const inn = WINDOW - BODY - 0.1, out = WINDOW + BODY; if (gate && r > inn && r < out) { a = Math.max(gate[0] + side / WINDOW, Math.min(gate[1] - side / WINDOW, a)); return put(); } // in a door to the terrace
  if (gate && s.level === 'low' && r >= out) s.level = 'out'; else if (gate && s.level === 'out' && r <= inn) s.level = 'low';
  if (s.level === 'out') { r = Math.max(out, Math.min(OUTER_RAIL - BODY, r)); return put(); } r = Math.min(r, inn);
  if (a > S.a1 - 6 && a < S.a1 + 1.8 && r > S.r0 + 0.14 && r < S.r1 - 0.14) { s.level = 'stairs'; r = Math.max(S.r0 + BODY, Math.min(S.r1 - BODY, r)); return put(); }
  // round the stairs, then the walls and the core
  for (let k = 0; k < 3; k++) {
    if (a > S.a0 - side / r && a < S.a1 + side / r && r > S.r0 - BODY && r < S.r1 + BODY) { const end = (S.a1 + side / r - a) * D * r, start = (a - S.a0 + side / r) * D * r, low = r - S.r0 + BODY, high = S.r1 + BODY - r, least = Math.min(end, start, low, high); if (least === end) a = S.a1 + side / r; else if (least === start) a = S.a0 - side / r; else r = least === low ? S.r0 - BODY : S.r1 + BODY; }
    a = Math.max(ROOM[0] + side / r, Math.min(ROOM[1] - side / r, a));
    let best = -Infinity, m = 0; for (let q = 0; q < 6; q++) { const d = r * Math.cos((a - NOTCH - q * 60) * D); if (d > best) { best = d; m = q; } } const need = CORE + BODY; if (best < need) { const e = (a - NOTCH - m * 60) * D, x = need, y = r * Math.sin(e); r = Math.hypot(x, y); a = NOTCH + m * 60 + Math.atan2(y, x) / D; if (a > 360) a -= 360; } else break;
  }
  return put();
}
/** Height of the floor under somebody up there. */
export function floorAt(R: number, T: number, s: DeckState): number { return s.level === 'top' ? DECK : s.level !== 'stairs' ? LOW : stairAt((((NOTCH - Math.atan2(T, R) / D) % 360) + 360) % 360); }
/** The same inside the cabin: its walls, and the way out once the doors are open. */
export function walkCab(p: [R: number, T: number], s: DeckState): Zone {
  const m = CABS[s.cab]!, off = p[1] - m, door = s.at !== null && s.open > 0.55;
  if (door && p[0] > FRONT - SLIM - 0.05 && Math.abs(off) < GATE - 0.08) { p[1] = m + Math.max(-GATE + SLIM, Math.min(GATE - SLIM, off)); return p[0] > (s.at === 'top' ? WALL_TOP : WALL_FOOT) + 0.12 ? s.at! : 'cab'; }
  for (let k = 0, f = s.folk ?? []; k < f.length; k += 2) { const a = p[0] - f[k]!, b = p[1] - m - f[k + 1]!, d = Math.hypot(a, b), need = 0.4; if (d < need && d > 1e-4) { p[0] += (a / d) * (need - d); p[1] += (b / d) * (need - d); } }
  p[0] = Math.max(BACK + SLIM, Math.min(FRONT - SLIM, p[0])); p[1] = m + Math.max(-HALF + SLIM, Math.min(HALF - SLIM, p[1] - m)); return 'cab';
}
/** Before the doors at the foot, on the last steps from the pavement. */
export function walkFoot(p: [R: number, T: number], s: DeckState): Zone {
  const m = CABS[s.cab]!, off = p[1] - m, door = s.at === 'foot' && s.open > 0.55;
  if (p[0] < WALL_FOOT + BODY) { if (door && Math.abs(off) < GATE - 0.1) { p[1] = m + Math.max(-GATE + SLIM, Math.min(GATE - SLIM, off)); return p[0] < FRONT ? 'cab' : 'foot'; } p[0] = WALL_FOOT + BODY; }
  return 'foot';
}
