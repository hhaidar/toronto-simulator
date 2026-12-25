/** Who else visits the CN Tower: people at the windows with their phones, on the benches, at the café, on the glass, out on the terrace, a few on their way round, and some before the doors at the foot. Figures of the crowd, placed by hand. */
import type { PedState } from '../sim/types.ts';
import { ACT, WHO } from '../sim/types.ts';
import { AXIS, DECK, LOW, NOTCH, PAVE } from '../shared/cn-deck.ts';

/** Bearing, distance from the axis, where they look (degrees from straight out), what they do. */
type Post = readonly [a: number, r: number, look: number, act: number, ...more: ('low' | 'any')[]];
const I = ACT.Idle, F = ACT.Phone, T = ACT.Talk, S = ACT.Sit, L = ACT.Laugh, D = ACT.Drink, G = 20.72, B = 17.63;
/** The first ones are there at any hour, the later ones only while it is busy. 'any': may be a child, and stands beside an adult; all others are grown up. */
const POSTS: readonly Post[] = [
  [300, G, 8, F], [54, G, -5, I], [147, 10.2, 60, F], [268, 20.7, 0, I], [15.6, B, 0, S], [17.4, 17.3, -4, F, 'low'], [139, 14.15, 176, F, 'low'], [224, 15.75, 178, I], [46.6, B, 3, S], [104, G, 0, F],
  // alone, in twos and threes at the windows
  [8, G, 0, F], [303, G, -52, T], [29, G, 14, I], [31.2, G, 4, F], [57, G, -48, T], [84, 20.7, 4, I], [130, G, 0, F], [141, G, 38, L], [143.6, 20.62, -42, T], [171, G, -10, I], [173.4, G, 6, I, 'any'], [250, G, 6, F], [252.6, G, 20, I], [283, G, -14, I], [320, 20.66, 0, I], [322.4, 20.66, 8, I, 'any'], [349, 20.7, 10, F],
  [64, G, 0, F], [98, G, 6, I], [100.4, G, -30, T], [117, G, 0, I], [158, G, 0, F], [183, G, 16, L], [185.6, G, -44, T], [203, G, 0, I], [218, G, 10, F], [240, G, 0, I], [274, G, 28, T], [276.4, G, -36, L], [311, G, 0, F], [336, G, 4, I], [357, G, 0, I], [19, G, 0, F], [41, G, -12, I],
  // on the benches, at the counter, on the glass
  [44, B, 0, S], [12.4, B, 5, S], [107, B, 0, S], [109.6, B, -4, S], [153, B, 0, S], [156, B, 0, S], [181, B, 0, S], [259, B, 0, S], [262, B, 6, S], [292, B, 0, S], [328, B, 0, S], [228, 15.8, 172, D], [220.5, 16.7, 168, F], [154, 9.5, -20, I], [160, 13.0, 200, I],
  // below: at the glass, on the terrace
  [100, 17.32, 8, I, 'low'], [103.4, 17.3, -40, T, 'low'], [204, 17.3, 0, F, 'low'], [282, 17.32, -6, I, 'low'], [161, 14.3, 184, I, 'low'], [116, 14.4, 120, T, 'low'], [118.4, 14.0, 250, T, 'low'], [60, 17.3, 0, F, 'low'], [156, 17.3, 0, I, 'low'], [158.6, 17.3, 6, F, 'low'], [243, 17.3, 0, I, 'low'], [318, 17.3, 0, F, 'low'],
];
/** Those who walk round: distance from the axis, metres a second (against the clock if less than nothing), where they were at midnight. */
const ROUND: readonly (readonly [r: number, v: number, a: number])[] = [[19.35, 0.82, 20], [18.7, -0.74, 200], [19.35, 0.82, 26.5], [18.75, -0.9, 95], [19.3, 0.7, 150], [18.7, -0.82, 310]];
/** Before the doors at the foot, beside the way in: out from the axis, to the right, where they look (degrees from the way to the doors, to the left), what they do. */
const BELOW: readonly (readonly [R: number, T: number, look: number, act: number])[] = [[12.4, -3.3, 60, T], [12.9, -4.3, -110, T], [11.2, 3.2, -20, F], [15.6, 3.9, 8, I], [16.2, 4.9, 40, T], [18.4, -4.0, 0, F], [10.4, -3.1, 0, I]];
const RAD = Math.PI / 180;

const opening = (hour: number): number => (hour > 9.5 && hour < 21.5 ? 1 : hour > 8.5 && hour < 23 ? 0.6 : 0.14);
function put(o: PedState, n: number, k: number, x: number, y: number, z: number, yaw: number, act: number, who: number, speed = 0, dist = 0): void {
  o.id[n] = 0x30000000 + k; o.x[n] = x; o.y[n] = y; o.z[n] = z; o.yaw[n] = yaw; o.speed[n] = speed; o.action[n] = act; o.dist[n] = dist; o.look[n] = (k * 0.7548776662 + 0.13) % 1; o.flags[n] = 0; o.who[n] = who; o.mate[n] = 0; o.load[n] = 0; o.done[n] = 0;
}
/** Writes them behind the others, from `n` up to `end`; returns how many there are then. WHO.Late: dressed as anybody, but grown up. */
export function guestsUpThere(o: PedState, n: number, end: number, hour: number, time: number): number {
  const busy = opening(hour), many = Math.ceil(POSTS.length * busy); for (let k = 0; k < many && n < end; k++) { const [a, r, look, act, ...more] = POSTS[k]!, b = a * RAD, d = b + look * RAD; put(o, n++, k, AXIS.x + Math.cos(b) * r, more.includes('low') ? LOW : DECK, AXIS.z + Math.sin(b) * r, Math.atan2(-Math.cos(d), -Math.sin(d)), act, more.includes('any') ? WHO.Any : WHO.Late); }
  if (busy > 0.3) for (let k = 0; k < ROUND.length && n < end; k++) { const [r, v, a0] = ROUND[k]!, way = v * time, a = a0 * RAD + way / r, s = Math.sign(v); put(o, n++, 200 + k, AXIS.x + Math.cos(a) * r, DECK, AXIS.z + Math.sin(a) * r, Math.atan2(Math.sin(a) * s, -Math.cos(a) * s), ACT.Walk, WHO.Late, Math.abs(v), Math.abs(way)); }
  return n;
}
export function guestsBelow(o: PedState, n: number, end: number, hour: number): number {
  const many = Math.round(BELOW.length * opening(hour)); for (let k = 0; k < many && n < end; k++) { const [R, T, look, act] = BELOW[k]!, c = Math.cos(NOTCH * RAD), s = Math.sin(NOTCH * RAD), d = (NOTCH + 180 - look) * RAD; put(o, n++, 300 + k, AXIS.x + c * R + s * T, PAVE, AXIS.z + s * R - c * T, Math.atan2(-Math.cos(d), -Math.sin(d)), act, WHO.Late); } return n;
}
