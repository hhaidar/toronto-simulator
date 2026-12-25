/** The pickup of somebody who builds things, and the car of a police patrol. */
import { Geo, m4, type V3 } from '../../core/geo.ts';
import type { Cabin } from '../../models/vehicles/kit/cabins.ts';
import { VT } from '../../sim/types.ts';
import type { Room } from '../cabins.ts';
import { at, board, C, DIAL, hubOf, mix, strip } from '../cockpit.ts';
import { belt, bolt, column, dash, display, door, footwell, gauge, grab, hood, type Hull, hull, instrument, K, keys, knob, label, lampUnit, louvre, lying, type M, mirror, on, peg, pillar, pipe, plane, post, print, rearEnd, revScale, rimOf, rockers, seat, soft, speaker, speedScale, spun, upper, visors } from './works-kit.ts';
import { cover } from './greenhouse.ts';
import { clipboard, cup, digits, glove, hardhat, holders, laptop, lid, mic, plan, rack, radio, slips, tape } from './works-things.ts';

/** Two dials beside each other around a middle. */
const pair = (p: V3, d: number): V3[] => [[p[0] - d, p[1], p[2]], [p[0] + d, p[1], p[2]]];

// ------------------------------------------------------------------------------------------------ pickup
const pickupDials = (c: Cabin): V3 => [-c.hip[0], c.screen[2] + 0.077, c.screen[3] + 0.024];
/** The face of what stands out of the dashboard in the middle, and the screen on it. */
const stack = (c: Cabin): M => at(0, c.screen[2] - 0.175, c.screen[3] + 0.062, -0.12), stackScreen = (c: Cabin): M => on(stack(c), 0, 0.122, 0.02);
/** Square, tall and made for gloves: a stack held by bolts, large dials with four small ones between them, the gear lever on the column, a bench whose middle folds down. */
function pickup(c: Cabin): Geo {
  const g = new Geo(), h = hull(c), { hx, hy, hz, dy, dz, H, X } = h;
  dash(g, h, [{ m: K.stone, p: [[-0.6, -0.3], [-0.42, -0.12], [-0.3, -0.035], [-0.225, -0.02]] }, { m: C.gap, p: [[-0.225, -0.02], [-0.219, -0.032]] }, { m: C.satin, p: [[-0.219, -0.034], [-0.135, -0.03]] }, { m: C.gap, p: [[-0.135, -0.03], [-0.129, -0.008]] }, { m: K.coal, p: [[-0.129, -0.004], [-0.11, 0.006], [-0.045, 0.016], [-0.012, 0.01], [0, -0.01]] }, { m: C.gap, p: [[0, -0.01], [-0.002, -0.015]] }, { m: C.hard, p: [[0.002, -0.018], [0.006, -0.1], [0.006, -0.3], [0.002, -0.44]] }, { m: C.gap, p: [[0.002, -0.44], [-0.04, -0.55], [-0.3, -0.9]] }]);
  { // instruments
    const p = pickupDials(c), rev = revScale(VT.Pickup), m = instrument(p), [a, b] = pair(p, 0.122); hood(g, { x: p[0], y: dy - 0.004, z: dz + 0.075, half: 0.208, high: 0.17, square: 0.26, long: 0.3, deep: 0.085, m: K.coal, lip: 0.013 });
    gauge(g, a!, 0.06, { top: rev.top / 1000, step: 1, between: 4, red: rev.red / 1000, name: 'RPM' }); gauge(g, b!, 0.06, { top: speedScale(VT.Pickup), step: 20, between: 2, each: 2, name: 'KM/H', figures: 0.0078 });
    ([['OIL', -0.028, 0.036, 0.55], ['TEMP', 0.028, 0.036, 0.5], ['FUEL', -0.028, -0.024, 0.7], ['VOLT', 0.028, -0.024, 0.6]] as const).forEach(([name, u, v, hand]) => gauge(g, on(m, u, v, 0.002), 0.0235, { top: 4, step: 1, figures: 0, hand, name, ring: C.hard })); board(g, m, -0.04, -0.071, 0.04, -0.056, K.lcd, 0.002); label(g, m, '20416', 0.004, -0.0635, 0.0085, C.soft, 0.003);
  }
  { // the stack: screen, vents, knobs, switches
    const s = stack(c), w = 0.47; soft(g, on(s, 0, 0, -0.1), w, 0.47, 0.2, 0.014, K.coal, 'z'); soft(g, on(s, 0, 0, 0.001), w - 0.03, 0.44, 0.006, 0.003, C.hard, 'z'); for (const u of [-1, 1]) for (const v of [-0.208, 0.03, 0.208]) bolt(g, on(s, u * 0.212, v, 0.004), 0.0062);
    const d = stackScreen(c); display(g, d, 0.262, 0.15, 0.014, 0.03, C.soft); board(g, d, 0.062, -0.075, 0.131, 0.075, C.map, 0.0006); label(g, d, '21', 0.096, 0.05, 0.02, C.lit); label(g, d, '98.4', 0.096, 0.012, 0.0125, K.amber); print(g, d, 0.07, -0.006, 0.05, 0.012, 3, 0.004, C.street, 0.001); for (let i = 0; i < 2; i++) board(g, d, 0.068 + i * 0.031, -0.069, 0.094 + i * 0.031, -0.051, i ? C.street : C.route, 0.001);
    for (const u of [-1, 1]) louvre(g, spun(on(s, u * 0.184, 0.122, 0.004), Math.PI / 2), 0.13, 0.044, 5, C.satin, C.soft, 0); keys(g, on(s, 0, 0.012, 0.004), 8, 1, 0.042, 0.03, 0.036, 0.02, C.soft);
    ['FAN', 'TEMP', 'MODE'].forEach((t, i) => { const u = (i - 1) * 0.128; knob(g, on(s, u, -0.052, 0.004), 0.027, 0.03, C.soft, [0.8, -0.4, 0.2][i]!, 12); label(g, s, t, u, -0.1, 0.0075, K.legend, 0.0048); }); rockers(g, on(s, 0, -0.142, 0.004), 7, 0.036, 0.044, 0.012, C.soft, [K.legend, K.legend, K.amber, K.legend], [2]);
    for (const u of [-0.12, 0, 0.12]) { peg(g, on(s, u, -0.2, 0.004), 0.016, 0.01, C.soft, 16); strip(g, on(s, u, -0.2, 0.0146), -0.007, 0, 0.007, 0, 0.002, K.legend, 0); }
  }
  for (const u of [-1, 1]) louvre(g, at(u * (X - 0.155), dy - 0.068, dz + 0.047, -0.05), 0.13, 0.062, 4, C.satin, C.soft); { const m = at(-hx, dy - 0.178, dz - 0.026); knob(g, on(m, -0.205, 0), 0.023, 0.026, C.soft, 0.5, 12); label(g, m, 'LIGHTS', -0.205, 0.033, 0.006, C.soft); knob(g, on(m, 0.18, 0), 0.026, 0.028, C.soft, -0.6, 12); label(g, m, '2H 4H 4L', 0.18, 0.034, 0.006, C.soft); }
  { // two glove boxes, one above the other, and a bar to hold on to
    const x = 0.55; soft(g, at(x, dy - 0.066, dz + 0.012), 0.4, 0.088, 0.02, 0.006, K.coal, 'z'); soft(g, at(x, dy - 0.33, dz - 0.05, -0.42), 0.5, 0.17, 0.03, 0.01, K.stone, 'z'); for (const [v, z, k] of [[-0.066, 0.024, C.satin], [-0.29, -0.002, C.hard]] as const) soft(g, at(x, dy + v, dz + z), 0.09, 0.02, 0.012, 0.004, k); grab(g, [x - 0.14, dy - 0.177, dz - 0.026], [x + 0.14, dy - 0.177, dz - 0.026], [0, 0, 0.05], 0.0125, C.soft); }
  { // a tray on top, and what lies in it
    const y = dy + 0.0075; soft(g, at(0.12, y + 0.002, dz - 0.22), 0.62, 0.006, 0.24, 0.002, K.rubber, 'y'); for (const z of [-0.1, -0.34]) soft(g, at(0.12, y + 0.007, dz + z), 0.64, 0.02, 0.012, 0.005, C.soft, 'y'); for (const x of [-0.19, 0.43]) soft(g, at(x, y + 0.007, dz - 0.22), 0.012, 0.02, 0.25, 0.005, C.soft, 'y');
    plan(g, lying(0.045, y + 0.005, dz - 0.215, 0.32), 0.3, 0.19); tape(g, lying(-0.115, y + 0.005, dz - 0.17, -0.7)); glove(g, lying(0.31, y + 0.005, dz - 0.24, 1.15), 1); glove(g, spun(lying(0.345, y + 0.03, dz - 0.2, 0.7), 0.1), -1); pipe(g, lying(0.17, y + 0.019, dz - 0.14, 1.2), [[-0.09, 0, 0], [0.08, 0, 0]], 0.0042, K.orange, 6);
  }
  column(g, plane(c), hubOf(c).size, C.soft, 0.17, true);
  upper(g, h, K.stone, K.coal, C.lining);
  for (const side of [-1, 1]) {
    const d = door(g, h, side, h.zt, { low: K.stone, rest: C.hard, band: C.satin, top: K.coal, deep: 0.13 }), a = d.arm; soft(g, d.m(a + 0.09, dz + 0.16, 0.004), 0.15, 0.036, 0.02, 0.007, C.soft); soft(g, d.m(a + 0.09, dz + 0.17, 0.016), 0.1, 0.02, 0.012, 0.005, C.satin); if (side < 0) { const m = m4.mul(at(-(h.hw(a) - 0.09), a + 0.006, dz + 0.27, -0.06), m4.rotX(-Math.PI / 2)); soft(g, on(m, 0, 0, 0.002), 0.062, 0.17, 0.012, 0.004, C.soft); for (let i = 0; i < 4; i++) soft(g, on(m, i % 2 ? 0.013 : -0.013, i < 2 ? 0.045 : 0.008, 0.01), 0.017, 0.028, 0.009, 0.003, C.hard); soft(g, on(m, 0, -0.045, 0.01), 0.036, 0.02, 0.008, 0.003, C.hard); }
    grab(g, [side * (h.hw(a) - 0.06), a - 0.16, dz + 0.34], [side * (h.hw(a) - 0.06), a - 0.015, dz + 0.58], [side * -0.035, 0, 0], 0.013, C.soft); speaker(g, d.m(h.floor + 0.24, dz + 0.24, -0.002), 0.085, C.soft); soft(g, d.m(h.floor + 0.12, dz + 0.6, 0.02), 0.52, 0.15, 0.05, 0.012, K.stone); soft(g, d.m(h.floor + 0.2, dz + 0.55, 0.02), 0.2, 0.08, 0.012, 0.002, K.paper);
    const spot = pillar(h, side), p = spot(0.16), q = spot(0.62); grab(g, [p[0] - side * 0.035, p[1], p[2] + 0.02], [q[0] - side * 0.035, q[1], q[2] + 0.02], [side * -0.035, 0, 0.035], 0.0135, C.hard); post(g, h, side, h.zB, 0.14, a - 0.02, K.stone); belt(g, h, side, h.zB, H - 0.24);
  }
  rearEnd(g, h, C.dark); visors(g, h, C.lining, true); lampUnit(g, m4.mul(at(0, H - 0.022, h.pane(H) + 0.27), m4.rotX(Math.PI / 2)), 0.2, 0.17, K.stone); mirror(g, h, 0.27, 0.078); footwell(g, h, h.zt, K.rubber, true);
  seat(g, [-hx, hy, hz], { w: 0.56, back: 0.44, hide: K.stone, panel: C.weave, pleats: 5, trim: C.hard }); seat(g, [hx, hy, hz], { w: 0.56, back: 0.6, hide: K.stone, panel: C.weave, head: true, pleats: 5, trim: C.hard }); for (const x of [-0.41, 0.41]) seat(g, [x, hy + 0.03, hz + h.rear], { w: 0.62, back: 0.54, hide: K.stone, panel: C.weave, head: true, pleats: 4 });
  { // the middle of the bench, folded down
    soft(g, at(0, hy - 0.16, hz - 0.1), 0.24, 0.3, 0.62, 0.02, C.hard); soft(g, at(0, hy + 0.03, hz + 0.07), 0.25, 0.09, 0.34, 0.03, K.stone); for (let i = 0; i < 3; i++) soft(g, at(0, hy + 0.074, hz - 0.03 + i * 0.1), 0.17, 0.014, 0.092, 0.006, C.weave, 'y'); holders(g, lying(0, hy + 0.012, hz - 0.2), 2, 0.041, C.soft); cup(g, lying(-0.048, hy - 0.03, hz - 0.2)); slips(g, lying(0.02, hy, hz - 0.36, 0.3), 3, 0.09, 0.16); }
  { // a vest over the other seat; a helmet and a cool box behind
    const m = m4.mul(m4.translate(hx, hy - 0.1, hz + 0.125), m4.rotX(0.3)), f = m4.mul(on(m, 0, 0.45, -0.026), m4.rotY(Math.PI)); soft(g, on(m, 0, 0.45, 0.04), 0.52, 0.33, 0.13, 0.05, K.lime); for (const u of [-0.15, 0.15]) board(g, f, u - 0.025, -0.115, u + 0.025, 0.115, K.band, 0.0015); board(g, f, -0.21, -0.06, 0.21, -0.02, K.band, 0.002); hardhat(g, lying(0.36, hy, hz + h.rear - 0.12, 0.5), K.white);
    const b = lying(-0.36, hy - 0.05, hz + h.rear - 0.12, 0.2); soft(g, on(b, 0, 0, 0.11), 0.36, 0.26, 0.22, 0.02, C.red); soft(g, on(b, 0, 0, 0.235), 0.37, 0.27, 0.05, 0.018, K.white); }
  return g;
}

// ------------------------------------------------------------------------------------------------ police
const patrolDials = (c: Cabin): V3 => [-c.hip[0], c.screen[2] + 0.082, c.screen[3] + 0.05];
/** The keyboard of the computer between the seats; width, depth, and how far its screen leans back. */
const desk = (c: Cabin): M => lying(0.075, c.hip[1] + 0.215, c.screen[3] + 0.235, -0.52, -0.1), LID = [0.3, 0.215, 0.32] as const, MAP = 0.56;
/** Calls and the state of the unit on the computer of a patrol; what is right of them is the map of navigator.ts. */
function calls(g: Geo, m: M, w: number, h: number): void {
  const x = w / 2, y = h / 2, wide = w * (1 - MAP); board(g, m, -x, y - h * 0.1, x, y, C.route, 0.0005); label(g, m, 'CALLS', -x + w * 0.12, y - h * 0.05, h * 0.05, C.lit, 0.0009); label(g, m, '14:06', x - w * 0.12, y - h * 0.05, h * 0.05, C.lit, 0.0009); board(g, m, -x, -y, -x + wide - w * 0.01, y - h * 0.1, C.map, 0.0005);
  for (let i = 0; i < 6; i++) { const v = y - h * (0.19 + i * 0.115); board(g, m, -x + w * 0.015, v - h * 0.045, -x + w * 0.045, v + h * 0.045, [K.red, K.lane, K.lane, K.green, K.green, C.street][i]!, 0.0009); print(g, m, -x + w * 0.065, v + h * 0.035, wide - w * 0.09, h * 0.042, 2, h * 0.022, i ? C.street : C.lit, 0.0009); } for (let i = 0; i < 4; i++) { const u = -x + wide + w * (0.1375 * i); board(g, m, u + w * 0.006, -y + h * 0.015, u + w * 0.13, -y + h * 0.12, i === 1 ? K.green : C.street, 0.0009); }
}
/** The horn of the radar, looking out over the hood. */
function horn(g: Geo, m: M): void { peg(g, m4.mul(m, m4.rotY(Math.PI)), 0.034, 0.1, K.coal, 20, 0.03); peg(g, m, 0.026, 0.012, C.hard, 16); soft(g, on(m, 0, -0.04, -0.04), 0.03, 0.03, 0.05, 0.005, C.hard); }
/** Everything black and hard, and between the seats a tower of sheet steel with radio, siren and computer. */
function police(c: Cabin): Geo {
  const g = new Geo(), h = hull(c), { hx, hy, hz, dy, dz, H, X } = h;
  dash(g, h, [{ m: K.coal, p: [[-0.6, -0.34], [-0.4, -0.14], [-0.27, -0.05], [-0.21, -0.034]] }, { m: C.gap, p: [[-0.21, -0.034], [-0.206, -0.044]] }, { m: C.hard, p: [[-0.206, -0.042], [-0.17, -0.032], [-0.135, -0.01]] }, { m: C.gap, p: [[-0.135, -0.01], [-0.131, -0.004]] }, { m: K.coal, p: [[-0.131, -0.002], [-0.09, 0.014], [-0.045, 0.018], [-0.012, 0.004], [0.006, -0.03]] }, { m: C.gap, p: [[0.006, -0.03], [0.004, -0.0345]] }, { m: C.soft, p: [[0.007, -0.037], [0.012, -0.12], [0.012, -0.3], [0.004, -0.56]] }, { m: C.gap, p: [[0.004, -0.56], [-0.04, -0.7], [-0.3, -1.05]] }], { round: 0.09 });
  { const p = patrolDials(c), rev = revScale(VT.Police), m = instrument(p), [a, b] = pair(p, 0.106); hood(g, { x: p[0], y: dy, z: dz + 0.105, half: 0.19, high: 0.166, square: 0.5, long: 0.36, deep: 0.085, m: C.soft }); gauge(g, a!, 0.054, { top: rev.top / 1000, step: 1, between: 2, red: rev.red / 1000, figures: 0.008, ring: C.hard }); gauge(g, b!, 0.054, { top: speedScale(VT.Police), step: 20, between: 2, each: 2, figures: 0.006, ring: C.hard }); board(g, m, -0.042, -0.045, 0.042, 0.052, C.map, 0.002); label(g, m, 'KM/H', 0, -0.012, 0.0062, K.legend, 0.003); for (let i = 0; i < 8; i++) board(g, m, -0.032 + i * 0.0082, -0.036, -0.026 + i * 0.0082, -0.027, i < 6 ? K.green : C.street, 0.003); }
  for (const u of [-1, 1]) louvre(g, at(u * (X - 0.165), dy - 0.07, dz + 0.05, -0.1), 0.12, 0.05, 4, C.hard, C.soft); for (const u of [-0.075, 0.075]) louvre(g, at(u, dy - 0.075, dz + 0.02, -0.1), 0.12, 0.05, 4, C.hard, C.soft); soft(g, at(0.52, dy - 0.27, dz - 0.03, -0.3), 0.44, 0.16, 0.03, 0.01, K.coal, 'z'); soft(g, at(0.52, dy - 0.215, dz, -0.3), 0.08, 0.018, 0.012, 0.004, C.hard);
  { const m = at(-hx, dy - 0.168, dz - 0.022, -0.2); knob(g, on(m, -0.21, 0), 0.018, 0.018, C.soft, 0.5); rockers(g, on(m, 0.2, 0), 2, 0.026, 0.026, 0.008, C.soft, [K.legend]); }
  { // the speed of the others, measured from the dashboard
    const m = at(-0.045, dy + 0.047, dz - 0.2, -0.12, -0.42); soft(g, on(m, 0, 0, -0.03), 0.178, 0.062, 0.06, 0.007, K.coal); ([[[5, 2], K.amber], [[4, 7], C.digits], [[0, 0], K.green]] as const).forEach(([n, k], i) => { digits(g, on(m, (i - 1) * 0.055, 0.008), 0.048, 0.03, [...n], k); label(g, m, ['TARGET', 'LOCK', 'PATROL'][i]!, (i - 1) * 0.055, -0.0175, 0.0052, K.legend); }); soft(g, at(-0.045, dy + 0.014, dz - 0.23), 0.1, 0.02, 0.07, 0.005, C.hard); horn(g, at(0.12, dy + 0.055, dz - 0.4)); }
  clipboard(g, lying(0.44, dy + 0.016, dz - 0.25, 0.5, 0.05), 0.225, 0.3, C.hard); slips(g, lying(0.14, dy + 0.0135, dz - 0.2, -0.3), 3, 0.085, 0.15); column(g, plane(c), 1, C.soft, 0.17, true);
  { // the tower between the seats
    const w = 0.27, f = at(0, hy + 0.06, dz + 0.13, -1.02), face = (v: number, high: number): M => { const m = on(f, 0, v, 0.002); soft(g, on(m, 0, 0, -0.001), w - 0.012, high - 0.006, 0.006, 0.002, C.hard, 'z'); for (const s of [-1, 1]) for (const q of [-1, 1]) bolt(g, on(m, s * (w / 2 - 0.014), q * (high / 2 - 0.013), 0.002), 0.004); return on(m, 0, 0, 0.0025); }; soft(g, on(f, 0, 0, -0.16), w, 0.42, 0.32, 0.008, K.coal, 'z'); soft(g, at(0, hy - 0.16, hz + 0.02), w, 0.26, 0.62, 0.01, K.coal);
    radio(g, on(face(0.155, 0.075), 0, 0, 0.012), 0.2, 0.058, 'DISP 1', 'CH 04', K.amber, { deep: 0.04, keys: 6 }); { const m = face(0.055, 0.115); label(g, m, 'SIREN', -0.085, 0.045, 0.0066, K.legend); label(g, m, 'LIGHTS', 0.045, 0.045, 0.0066, K.legend); knob(g, on(m, -0.085, 0.004), 0.021, 0.018, C.soft, 0.7); keys(g, on(m, 0.045, 0.014), 4, 1, 0.037, 0.03, 0.032, 0.026, C.soft, null); for (let i = 0; i < 4; i++) board(g, on(m, 0.045 + (i - 1.5) * 0.037, 0.014, 0.0066), -0.01, -0.0025, 0.01, 0.0025, [K.red, C.route, K.amber, K.legend][i]!, 0); keys(g, on(m, 0.045, -0.026), 4, 1, 0.037, 0.03, 0.032, 0.022, C.soft); soft(g, on(m, -0.085, -0.037, 0.004), 0.05, 0.012, 0.01, 0.003, C.red); }
    rockers(g, face(-0.05, 0.085), 5, 0.03, 0.05, 0.014, C.soft, [K.legend, K.legend, K.amber], [2]); { const m = face(-0.145, 0.09); holders(g, on(m, 0, 0, 0.006), 2, 0.036, C.soft, 0.1); cup(g, on(m, 0.05, 0, -0.02)); } soft(g, at(0, hy + 0.02, hz + 0.12), w * 0.86, 0.07, 0.34, 0.024, C.black); mic(g, on(f, 0.155, 0.1, 0.02), m4.point(f, [0.12, 0.17, 0.02]), 0.13);
    pipe(g, null, [[0.09, hy + 0.04, dz + 0.17], [0.09, hy + 0.13, dz + 0.2], [0.075, hy + 0.17, dz + 0.215]], 0.021, C.satin, 12); const l = desk(c); soft(g, on(l, 0, -0.01, -0.036), 0.16, 0.13, 0.014, 0.004, C.satin); laptop(g, l, ...LID, (m, a, b) => calls(g, m, a, b)); // on its arm, turned towards the driver
  }
  upper(g, h, C.weave, K.coal, C.weave);
  for (const side of [-1, 1]) {
    const d = door(g, h, side, h.zt - 0.3, { low: K.coal, rest: C.soft, band: C.hard, top: K.coal }), a = d.arm; soft(g, d.m(a + 0.075, dz + 0.18), 0.12, 0.03, 0.014, 0.005, C.satin); speaker(g, d.m(h.floor + 0.22, dz + 0.3, -0.002), 0.075, C.hard); if (side < 0) for (let i = 0; i < 4; i++) soft(g, at(-(h.hw(a) - 0.09), a + 0.01, dz + 0.24 + i * 0.036, 0.08), 0.026, 0.012, 0.026, 0.004, C.hard); soft(g, d.m(h.floor + 0.1, dz + 0.55, 0.02), 0.5, 0.13, 0.045, 0.01, K.coal); soft(g, d.m(h.floor + 0.17, dz + 0.5, 0.02), 0.24, 0.05, 0.016, 0.003, K.lime);
    const spot = pillar(h, side); if (side < 0) { const p = spot(0.2); pipe(g, null, [[p[0] + 0.03, p[1], p[2]], [p[0] + 0.1, p[1] - 0.005, p[2] + 0.05]], 0.011, C.alloy, 10); pipe(g, null, [[p[0] + 0.1, p[1] - 0.005, p[2] + 0.05], [p[0] + 0.115, p[1] - 0.095, p[2] + 0.09]], (t) => mix(0.013, 0.0175, t), C.soft, 12); soft(g, at(p[0] + 0.122, p[1] - 0.06, p[2] + 0.092, 0.3), 0.012, 0.022, 0.008, 0.003, C.red); } // (the handle of the search light)
    post(g, h, side, h.zB, 0.17, a - 0.02, C.weave, 0.03); belt(g, h, side, h.zB, H - 0.22, true, 0.03); cover(g, h.house!, h.over!, side, 1, h.sill + 0.03, C.weave, 0.022); cover(g, h.house!, h.over!, side, 2, h.sill + 0.05, C.weave, 0.014);
  }
  cage(g, h, hz + 0.58); rearEnd(g, h, C.dark); visors(g, h, C.weave); { const m = m4.mul(at(0, H - 0.02, h.pane(H) + 0.22), m4.rotX(Math.PI / 2)); lampUnit(g, m, 0.22, 0.12, K.coal); board(g, m, -0.02, -0.03, 0.02, 0.03, C.red, 0.0135); } mirror(g, h, 0.27, 0.075); footwell(g, h, h.zt - 0.3, K.rubber, true);
  for (const s of [-1, 1]) seat(g, [s * hx, hy, hz], { w: 0.5, back: s < 0 ? 0.42 : 0.58, hide: C.cloth, panel: C.soft, head: s > 0, pleats: 4 }); clipboard(g, lying(hx, hy - 0.085, hz - 0.17, 0.25, 0.09), 0.23, 0.32, C.satin);
  { // the bench behind is one hard shell
    const z = hz + h.rear, y = hy - 0.05; soft(g, at(0, y - 0.12, z - 0.1, 0.12), 1.36, 0.16, 0.5, 0.05, K.ash); for (const x of [-0.36, 0.36]) soft(g, at(x, y - 0.036, z - 0.1, 0.12), 0.46, 0.02, 0.4, 0.01, C.hard, 'y'); soft(g, at(0, y + 0.22, z + 0.24, 0.24), 1.36, 0.62, 0.1, 0.045, K.ash); for (const x of [-0.36, 0.36]) soft(g, at(x, y + 0.24, z + 0.185, 0.24), 0.44, 0.44, 0.02, 0.009, C.hard, 'Z'); }
  return g;
}
/** Between the front seats and the bench: sheet steel below, a clear pane above on the driver's side, wire on the other. An empty rack stands before it. */
function cage(g: Geo, h: Hull, z: number): void {
  const y0 = h.floor, y1 = h.hy + 0.3, y2 = h.H - 0.05, W = (y: number): number => h.hw(y) - 0.06, m = at(0, 0, z, 0, Math.PI), bar = (a: V3, b: V3, r = 0.014): void => pipe(g, null, [a, b], r, C.soft, 8); // (`m` looks at the driver)
  g.use(K.coal).quad([W(y1), y0, z], [-W(y1), y0, z], [-W(y1), y1, z], [W(y1), y1, z]).quad([-W(y1), y0, z + 0.012], [W(y1), y0, z + 0.012], [W(y1), y1, z + 0.012], [-W(y1), y1, z + 0.012]); for (const x of [-0.52, -0.26, 0.26, 0.52]) soft(g, on(m, x, mix(y0, y1, 0.55), 0.004), 0.05, (y1 - y0) * 0.8, 0.012, 0.004, K.coal, 'z');
  for (const s of [-1, 1]) { bar([s * W(y1), y1, z], [s * W(y2), y2, z]); for (const y of [y1 + 0.03, mix(y1, y2, 0.55), y2 - 0.03]) bolt(g, on(m, -s * (W(y) - 0.001), y, 0.012), 0.006); } bar([-W(y1), y1, z], [W(y1), y1, z], 0.017); bar([-W(y2), y2, z], [W(y2), y2, z]); bar([0, y1, z], [0, y2, z]);
  // wire behind the passenger: two sets of slanting strands, cut off at the frame
  const near = 0.015, wide = W(y1) - 0.02, tall = y2 - y1 - 0.02, slope = (W(y2) - W(y1)) / tall; for (const d of [-1, 1]) for (let i = -9; i <= 28; i++) { const u0 = near + (i / 19) * wide, k = d * 0.62; let lo = 0, hi = tall; /* u = u0 + k v has to stay between `near` and wide + slope v */ const keep = (a: number, b: number): void => { if (a > 0) hi = Math.min(hi, b / a); else if (a < 0) lo = Math.max(lo, b / a); else if (b < 0) hi = -1; }; keep(-k, u0 - near); keep(k - slope, wide - u0); if (hi - lo < 0.02) continue; strip(g, on(m, 0, y1 + 0.01), -u0 - k * lo, lo, -u0 - k * hi, hi, 0.0035, C.hard, d * 0.0015); }
  // the clear pane: one sees it by its edges, its screws and the little window that slides
  const pane = (u0: number, v0: number, u1: number, v1: number, k: number, r: number): void => { for (const [a, b, c, d] of [[u0, v0, u1, v0], [u1, v0, u1, v1], [u1, v1, u0, v1], [u0, v1, u0, v0]] as const) pipe(g, m, [[a, b, 0], [c, d, 0]], r * 0.6, k, 4); }; pane(0.03, y1 + 0.03, W(y2) - 0.03, y2 - 0.03, K.edge, 0.008); pane(0.2, y1 + 0.08, 0.46, y2 - 0.09, C.soft, 0.016); soft(g, on(m, 0.225, mix(y1, y2, 0.5), 0.014), 0.014, 0.05, 0.016, 0.004, C.satin); rack(g, on(m, 0, h.hy + 0.16, 0.022), 0.66);
}

export const PICKUP: Room = { body: pickup, wheel: () => rimOf({ thick: 0.0165, wide: 0.036, hub: 0.05, spokes: [0.12, Math.PI - 0.12, Math.PI / 2 - 0.42, Math.PI / 2 + 0.42], pad: [0.165, 0.125], keys: true }), dials: (c) => pair(pickupDials(c), 0.122), nav: (c) => ({ m: on(stackScreen(c), -0.036, 0), w: 0.186, h: 0.146, span: 210, round: 0.003 }) };
export const POLICE: Room = { body: police, wheel: () => rimOf({ thick: 0.0155, wide: 0.036, hub: 0.05, spokes: [0.05, Math.PI - 0.05, Math.PI / 2], pad: [0.13, 0.115], keys: true }), dials: (c) => pair(patrolDials(c), 0.106), figures: (c) => ({ at: m4.point(instrument(patrolDials(c)), [0, 0.02, 0.003]), high: 0.03, raise: DIAL }), nav: (c) => { const s = lid(desk(c), ...LID); return { m: on(s.m, (s.w * (1 - MAP)) / 2, s.h * 0.015), w: s.w * MAP, h: s.h * 0.75, span: 320, skin: 'night', round: 0.001 }; } };
