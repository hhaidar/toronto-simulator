import { expect, test } from 'bun:test';
import { Quality } from '../src/app/quality.ts';
import { Crowding } from '../src/app/crowding.ts';

function play(q: Quality, seconds: number, period: number, gpu: number) {
  for (let elapsed = 0; elapsed < seconds * 1000;) {
    const interval = period * q.divisor;
    q.update(gpu, interval, interval / 1000, 4);
    elapsed += interval;
  }
}

test('phone performance leaves the half-rate fallback and stays responsive under load', () => {
  const q = new Quality('phone');
  play(q, 7, 24, 20);
  expect(q.divisor).toBe(2);
  q.set('performance');
  expect(q.divisor).toBe(1);
  play(q, 90, 24, 20);
  expect(q.divisor).toBe(1);
  expect(q.rung).toBe(0);
  expect(q.output).toBeLessThan(900000);
  play(q, 5, 1000 / 60, 8);
  expect(q.rung).toBe(0);
  play(q, 8, 1000 / 60, 8);
  expect(q.rung).toBe(1);
  expect(q.output).toBe(900000);
  play(q, 2, 21, 10);
  expect(q.rung).toBe(0);
});

test('a previous Auto setting cannot take performance beyond its two steps', () => {
  const q = new Quality('phone');
  q.begin(3); q.set('performance');
  play(q, 5, 1000 / 60, 13);
  play(q, 30, 1000 / 60, 7);
  expect(q.rung).toBe(1);
  q.set('auto');
  expect(q.rung).toBe(3);
  expect(q.pixels).toBe(2300000);
  expect(q.proven).toBe(-1);
});

test('the 60 fps preset respects high refresh displays and a browser battery cap', () => {
  const q = new Quality('phone'); q.set('performance');
  play(q, 15, 1000 / 120, 7);
  expect(q.divisor).toBe(2);
  play(q, 15, 1000 / 30, 7);
  expect(q.divisor).toBe(1);
  play(q, 15, 1000 / 60, 7);
  expect(q.divisor).toBe(1);
  expect(q.goal).toBeCloseTo(1000 / 60);
});

test('other devices keep their performance presets', () => {
  const tablet = new Quality('tablet'), desktop = new Quality('computer');
  tablet.set('performance'); desktop.set('performance');
  expect(tablet.output).toBe(900000);
  expect(desktop.output).toBe(3700000);
  expect(desktop.preset.race).toBe(true);
});

test('a distant crowd limit preserves local demand and respects manual settings', () => {
  const c = new Crowding();
  c.ceiling = 0.7;
  expect(c.dose).toEqual([1, 1, 0.7, 0.7]);
  c.set('people', 1.2);
  expect(c.dose).toEqual([0.7, 1.2, 0.7, 1.2]);
});
