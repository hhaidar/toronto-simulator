import { expect, test } from 'bun:test';
import { Motion } from '../src/app/gyro.ts';

const deg = Math.PI / 180;

test('looking follows the phone once, including across north', () => {
  const m = new Motion();
  m.play('walk');
  m.sample(355, 90, 0, 0);
  expect(m.yaw).toBe(0);
  m.sample(5, 90, 0, 0);
  m.sample(5, 90, 0, 0);
  m.sample(5, 80, 0, 0);
  expect(m.yaw).toBeCloseTo(10 * deg, 6);
  expect(m.pitch).toBeCloseTo(-10 * deg, 6);
  m.recenter();
  expect(m.pitch).toBe(0);
  expect(m.level).toBe(true);
});

test('a full turn still covers 360° with the phone inclined', () => {
  const m = new Motion();
  m.play('walk');
  for (let angle = 0; angle <= 360; angle += 5) m.sample(angle % 360, 45, 0, 0);
  expect(m.yaw).toBeCloseTo(2 * Math.PI, 6);
  expect(m.pitch).toBeCloseTo(0, 6);
});

test('both landscape directions give the same yaw and pitch as portrait', () => {
  const m = new Motion();
  m.play('fly');
  m.sensitivity = 1.5;
  for (const side of [1, -1]) {
    // Facing the horizon, with the natural top edge on the left or the right.
    m.sample(90 * side, 0, -90 * side, 90 * side);
    expect(m.yaw).toBe(0);
    expect(m.pitch).toBe(0);
    m.sample(90 * side + 10, 0, -90 * side, 90 * side);
    m.sample(90 * side + 10, 0, -80 * side, 90 * side);
    expect(m.yaw).toBeCloseTo(15 * deg, 6);
    expect(m.pitch).toBeCloseTo(-15 * deg, 6);
  }
});

test('steering holds its angle, ignores small movements, saturates and recenters', () => {
  const m = new Motion();
  m.play('drive');
  m.sample(0, 90, 0, 0);
  const roll = (degrees: number) => m.sample(270, 90 - degrees, 90, 0);
  roll(2);
  expect(Math.abs(m.right)).toBe(0);
  roll(16.5); roll(16.5);
  expect(m.right).toBeCloseTo(.5, 6);
  roll(35);
  expect(m.right).toBe(1);
  m.recenter();
  expect(m.right).toBe(0);
  roll(5);
  expect(m.right).toBeCloseTo(-1, 6);
  expect(m.yaw).toBe(0);
  expect(m.pitch).toBe(0);
});

test('menus, rotation and mode changes discard stale motion', () => {
  const m = new Motion();
  m.play('drive');
  m.sample(0, 0, 0, 0);
  m.sample(30, 0, 0, 0);
  expect(m.right).toBeCloseTo(-1);
  m.sample(30, 0, 0, 90);
  expect(m.right).toBe(0);
  m.play(null);
  m.sample(50, 80, 0, 90);
  m.play('walk');
  m.sample(30, 90, 0, 0);
  expect(m.yaw).toBe(0);
  m.sample(45, 90, 0, 0);
  m.play('tour');
  m.sample(60, 60, 0, 0);
  expect(m.yaw).toBe(0);
  expect(m.pitch).toBe(0);
});
