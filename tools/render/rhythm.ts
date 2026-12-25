/** Does the frame-rate control (src/app/quality.ts) find the right picture? Plays screens, graphics chips and browsers that spare the battery to it, much faster than time. `rhythm.ts [other quality.ts]` */
import type { Quality as Control } from '../../src/app/quality.ts';
const { Quality } = (await import(process.argv[2] ?? '../../src/app/quality.ts')) as { Quality: new () => Control };

/** Refresh rate; ms the chip needs for rung 7; timers; seconds from..to with 30 frames only; how much slower the chip runs then; what should come out before, meanwhile and after: frames a second at least, rung at least and at most. */
interface Case { name: string; hz: number; ms: number; timers: boolean; spare: [number, number]; slower: number; want: [fps: number, least: number, most: number][] }
const CASES: Case[] = [
  { name: 'fast chip', hz: 60, ms: 7, timers: true, spare: [0, 0], slower: 1, want: [[58, 7, 10]] },
  { name: 'fast chip, no timers', hz: 60, ms: 7, timers: false, spare: [0, 0], slower: 1, want: [[58, 7, 10]] },
  { name: 'fast chip, battery spared from the start', hz: 60, ms: 7, timers: true, spare: [0, 400], slower: 1, want: [[29, 7, 7], [58, 7, 10]] },
  { name: 'the same, chip clocked down', hz: 60, ms: 7, timers: true, spare: [0, 400], slower: 2, want: [[29, 7, 7], [58, 7, 10]] },
  { name: 'the same, clocked down further', hz: 60, ms: 7, timers: true, spare: [0, 400], slower: 2.7, want: [[29, 6, 7], [58, 7, 10]] },
  { name: 'spared later on', hz: 60, ms: 9, timers: true, spare: [150, 500], slower: 1.8, want: [[58, 7, 10], [29, 7, 10], [58, 7, 10]] },
  { name: 'spared later on, no timers', hz: 60, ms: 7, timers: false, spare: [150, 500], slower: 1.5, want: [[58, 7, 10], [29, 7, 10], [58, 5, 10]] },
  { name: '120 Hz, spared later on', hz: 120, ms: 7, timers: true, spare: [150, 500], slower: 1.8, want: [[58, 6, 10], [29, 6, 10], [58, 6, 10]] },
  { name: 'slow chip', hz: 60, ms: 30, timers: true, spare: [0, 0], slower: 1, want: [[57, 1, 5]] },
  { name: 'slow chip, no timers', hz: 60, ms: 30, timers: false, spare: [0, 0], slower: 1, want: [[57, 0, 5]] },
  { name: 'slow chip, spared', hz: 60, ms: 30, timers: true, spare: [100, 400], slower: 1.3, want: [[57, 1, 5], [28, 1, 7], [57, 1, 5]] },
  { name: 'too slow for 60', hz: 60, ms: 110, timers: true, spare: [0, 0], slower: 1, want: [[28, 0, 2]] },
  { name: 'too slow for 60, no timers', hz: 60, ms: 110, timers: false, spare: [0, 0], slower: 1, want: [[28, 0, 2]] },
  { name: 'too slow for 60, spared', hz: 60, ms: 110, timers: true, spare: [100, 400], slower: 1.1, want: [[28, 0, 2], [28, 0, 2], [28, 0, 2]] },
];
let wrong = 0;
for (const c of CASES) {
  const q = new Quality(); q.window = 3.7e6; q.begin(7); let seed = 7; const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647, unit = c.ms / q.cost(7);
  const ends = c.want.length === 1 ? [300] : c.spare[0] === 0 ? [c.spare[1], c.spare[1] + 300] : [c.spare[0], c.spare[1], c.spare[1] + 300], out: string[] = []; let t = 0, k = 0, changes = 0, sum = 0, n = 0, low = 99, soft = 0;
  while (k < ends.length) {
    const spared = t >= c.spare[0] && t < c.spare[1], T = spared ? 1000 / 30 : 1000 / c.hz, need = unit * q.cost(q.rung) * (spared ? c.slower : 1) * (0.96 + 0.08 * rnd()), slot = T * q.divisor;
    const interval = Math.max(slot, Math.ceil((need + 0.8) / T) * T) + (rnd() < 0.004 ? T : 0) + (rnd() - 0.5) * 0.6; t += interval / 1000;
    const from = q.rung; if (q.update(c.timers ? Math.max(need, Math.min(need * 1.7, slot * 0.5)) : 0, interval, interval / 1000, 3) && q.rung !== from) changes++;
    const last = t > ends[k]! - 60; if (last) { sum += interval; n++; low = Math.min(low, q.rung); } if (spared && q.rung < c.want[k]![1]) soft += interval / 1000;
    if (t >= ends[k]!) { const fps = (1000 * n) / sum, [f, a, b] = c.want[k]!, ok = fps >= f && low >= a && low <= b && q.rung <= b; if (!ok) wrong++; out.push(`${ok ? '' : 'WRONG '}${fps.toFixed(0)} fps, rung ${low}${q.rung !== low ? `-${q.rung}` : ''}`); k++; sum = n = 0; low = 99; }
  }
  console.log(`${c.name.padEnd(42)} ${out.join(' | ')}   (${changes} changes${soft ? `, softer for ${soft.toFixed(0)} s while spared` : ''})`);
}
console.log(wrong ? `${wrong} things are wrong` : 'nothing wrong'); process.exit(wrong ? 1 : 0);
