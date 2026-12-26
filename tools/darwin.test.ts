import { expect, test } from 'bun:test';
import { ANIMALS } from '../src/models/animals/index.ts';
import { COATS } from '../src/models/animals/count.ts';
import { Season } from '../src/shared/env.ts';
import { BEAST, DOES as D, KINDS, makeState } from '../src/sim/beasts.ts';
import { Darwin, darwinChance, ikea } from '../src/sim/darwin.ts';
import { SPARE } from '../src/sim/spare.ts';
import { ACT, makePedState, PFLAG } from '../src/sim/types.ts';

const city = await Bun.file(new URL('../public/data/buildings.json', import.meta.url)).json();
const front = ikea(city)!;
const date = (iso: string) => Date.parse(iso) / 864e5;

function street(force = false) {
  const c = {
    x: front.x + 4, z: front.z, px: 1e6, pz: 1e6, playerOn: false, playerHigh: false,
    date: date('2026-12-09'), day: 190, season: Season.Summer, snow: 0, hidden: () => true,
  };
  const s = makeState(2), p = makePedState(2), photos: number[] = [];
  const folk = { find: (_id: number, at: number) => at, halts: () => true,
    halt: (i: number, _secs: number, action: number) => { if (action === SPARE.Photo) photos.push(i); } };
  const darwin = new Darwin(s, 1, c, front, folk, 1834, force);
  const step = (n = 1) => { for (let j = 0; j < n; j++) darwin.update(1 / 30, p); };
  return { c, s, p, photos, step };
}

test('IKEA is a ground-floor shop on Yonge. Maps without it have no encounter', () => {
  expect(front.door.x).toBeCloseTo(287, 0);
  expect(front.door.z).toBeCloseTo(-1353, 0);
  expect(ikea({ ...city, shops: [] })).toBeNull();
});

test('one daily draw with higher odds in winter and snow, always on December 9', () => {
  expect(darwinChance(false, Season.Summer, 0)).toBe(0.05);
  expect(darwinChance(false, Season.Winter, 0)).toBe(0.2);
  expect(darwinChance(false, Season.Winter, 0.2)).toBe(0.4);
  const { c, s, step } = street();
  for (const day of ['2026-12-09', '2028-12-09']) {
    c.date = date(day); step(); expect(s.kind[1]).toBe(BEAST.Darwin);
    c.x += 200; step(); expect(s.kind[1]).toBe(BEAST.None);
    c.x -= 200; step(); expect(s.kind[1]).toBe(BEAST.Darwin);
  }
  c.date = date('2026-06-02'); step(1000); expect(s.kind[1]).toBe(BEAST.None);
  c.snow = 0.5; step(); expect(s.kind[1]).toBe(BEAST.Darwin);
  c.hidden = () => false; c.snow = 0; step(); expect(s.kind[1]).toBe(BEAST.Darwin);
  c.hidden = () => true; step(); expect(s.kind[1]).toBe(BEAST.None);
});

test('forced sighting stays on the pavement, visiting the glass and sitting down', () => {
  const { c, s, step } = street(true);
  c.date = date('2026-06-02');
  const seen = new Set<number>();
  let min = Infinity, max = -Infinity, width = 0;
  for (let j = 0; j < 4500; j++) {
    step(); seen.add(s.does[1]!);
    const dx = s.x[1]! - front.x, dz = s.z[1]! - front.z;
    const out = dx * front.nx + dz * front.nz;
    min = Math.min(min, out); max = Math.max(max, out);
    width = Math.max(width, Math.abs(dx * front.tx + dz * front.tz));
  }
  expect([...s.kind]).toEqual([BEAST.None, BEAST.Darwin]);
  expect(min).toBeCloseTo(0.42, 1); expect(max).toBeLessThan(2.11); expect(width).toBeLessThan(front.width / 2);
  for (const action of [D.Stand, D.Walk, D.Reach, D.Sit]) expect(seen.has(action)).toBeTrue();
});

test('approaching on foot makes Darwin freeze, look up and run away', () => {
  const { c, s, step } = street();
  step(90);
  const x = s.x[1]!, z = s.z[1]!;
  c.playerOn = true; c.px = x + 1; c.pz = z;
  step(30); expect(s.does[1]).toBe(D.Alert); expect(s.x[1]).toBe(x); expect(s.z[1]).toBe(z);
  expect(s.yaw[1]).toBeCloseTo(-Math.PI / 2);
  step(20); expect(s.does[1]).toBe(D.Run);
  step(90); expect(Math.hypot(s.x[1]! - c.px, s.z[1]! - c.pz)).toBeGreaterThan(3);
});

test('walkers catch his eye and only a free passerby can pause for a picture', () => {
  const { p, s, step, photos } = street();
  p.count = 2; p.action.fill(ACT.Walk); p.flags[0] = PFLAG.Dog;
  p.x.fill(front.x + 4); p.z.fill(front.z); p.y.fill(0.15);
  let watched = false;
  for (let j = 0; j < 3000; j++) { step(); watched ||= s.does[1] === D.Peek && Math.abs(s.dist[1]! - 0.5) > 0.1; }
  expect(watched).toBeTrue(); expect(photos.length).toBeGreaterThan(0);
  expect(photos.every(i => i === 1)).toBeTrue();
});

test('the model, animation frames and baked coat are registered together', async () => {
  expect(ANIMALS.length).toBe(KINDS);
  const m = ANIMALS[BEAST.Darwin]!();
  expect(m.id).toBe('darwin'); expect(m.frames.every(Number.isFinite)).toBeTrue();
  expect(m.clips.map(c => c.name).sort()).toEqual(['peek', 'reach', 'run', 'sit', 'stand', 'stare', 'walk']);
  const sizes = [0, 1, 2].map(l => m.flesh.mesh(l).tris);
  expect(sizes[0]).toBeGreaterThan(sizes[1]!); expect(sizes[1]).toBeGreaterThan(sizes[2]!);
  expect(await Bun.file(new URL(`../public/textures/nature/coat_${COATS - 1}.webp`, import.meta.url)).exists()).toBeTrue();
});

test('Darwin stays upright and alternates planted feet as he walks and runs', () => {
  const m = ANIMALS[BEAST.Darwin]!(), rig = m.flesh.rig;
  // Apply one row of the skinning matrix to the joint's rest position.
  function height(frame: number, name: string) {
    const joint = rig.of(name), [x, y, z] = rig.at[joint]!, row = (frame * m.joints + joint) * 12 + 4;
    return m.frames[row]! * x + m.frames[row + 1]! * y + m.frames[row + 2]! * z + m.frames[row + 3]!;
  }
  const ankle = rig.at[rig.of('heelR')]![1];
  for (const clip of m.clips) {
    if (clip.name === 'sit') continue;
    let leftOnly = false, rightOnly = false, airborne = false;
    for (let f = clip.first; f < clip.first + clip.frames; f++) {
      expect(height(f, 'head') - height(f, 'hips')).toBeGreaterThan(0.21);
      expect(Math.min(height(f, 'wristL'), height(f, 'wristR'))).toBeGreaterThan(0.16);
      const left = height(f, 'heelL') <= ankle + 0.001, right = height(f, 'heelR') <= ankle + 0.001;
      leftOnly ||= left && !right;
      rightOnly ||= right && !left;
      airborne ||= !left && !right;
    }
    const moving = clip.name === 'walk' || clip.name === 'run';
    expect(leftOnly).toBe(moving);
    expect(rightOnly).toBe(moving);
    expect(airborne).toBe(clip.name === 'run');
  }
});
