import { expect, test } from 'bun:test';
import { Fleet } from '../src/app/living.ts';
import { buildVehicle, BIKE_IDS, VEHICLE_IDS, type ModelId } from '../src/models/vehicles/index.ts';
import { buildFinest } from '../src/models/vehicles/finest.ts';
import { FM, VM } from '../src/models/vehicles/kit/mats.ts';
import type { Ctx } from '../src/sim/ctx.ts';
import { rare, isPurrari } from '../src/sim/rare.ts';
import { VT } from '../src/sim/types.ts';
import type { Objects } from '../src/world/objects.ts';
import { packGeo } from '../src/world/pack.ts';

test('Purrari sightings follow the exotic traffic rules and use one in eight supercar colours', () => {
  const weather = { hour: 19, temp: 24, rain: 0, snow: 0, snowCover: 0, date: 180, weekday: 6 } as Ctx;
  const traffic = { nextId: 1, hi: 1, alive: new Uint8Array(1), type: Uint8Array.of(VT.Supercar) };
  const spawn = () => rare(VT.Sedan, traffic, weather, 'King Street West', -650, -160);
  while (traffic.nextId < 10000 && spawn() !== VT.Supercar) traffic.nextId++;
  const type = spawn();
  const paints = Array.from({ length: 64 }, (_, i) => i / 64);
  expect(paints.filter((t) => isPurrari(type, t))).toHaveLength(8);
  expect(paints.some((t) => isPurrari(VT.SuperGt, t))).toBeFalse();
  traffic.alive[0] = 1;
  expect(spawn()).toBe(VT.Sedan);
  traffic.alive[0] = 0;
  weather.snowCover = 0.2;
  expect(spawn()).toBe(VT.Sedan);
});

test('the wrap and vanity plate follow the car through traffic and into the driving model', () => {
  const packed = (id: ModelId) => { const v = buildVehicle(id); return { ...v, lods: v.lods.map(packGeo) }; };
  const models = [...VEHICLE_IDS, ...BIKE_IDS], index = models.indexOf('purrari');
  const base = packed('supercar'), car = packed('purrari');
  const batch = models.map((id, model) => ({ model, v: id === 'purrari' ? car : base }));
  const fleet = new Fleet({} as Objects, 0, 1, batch);
  const sky = fleet.palettes[index]![0]!;
  for (let i = 0; i < 64; i++) {
    const kind = fleet.kindOf(VT.Supercar, 1755, i / 64);
    expect(kind).toBe(i >= 56 ? index : VT.Supercar);
    expect(fleet.palettes[VT.Supercar]![i] === sky).toBe(kind === index);
    expect(fleet.kindOf(VT.Supercar, 0x40000001, i / 64)).toBe(kind);
  }
  expect(car.headlights).toHaveLength(2);
  expect(car.taillights).toHaveLength(2);
  // there is never more than one on the road: from close by it may be finer than the others, from afar it may not
  car.lods.forEach((lod, i) => expect(lod.tris).toBeLessThanOrEqual([12500, 2000, 250][i]!));
  for (const mesh of [car.lods[0]!, packGeo(buildFinest('purrari'))]) {
    expect(mesh.panes).toBeGreaterThan(0);
    const f = new Float32Array(mesh.buf), u = new Uint16Array(mesh.buf), plates = new Set<number>();
    for (let i = 0; i < mesh.n; i++) {
      const mat = u[i * 14 + 12];
      if (mat !== VM.plate && mat !== FM.plate) continue;
      expect(f[i * 7 + 4]!).toBeLessThan(0);
      plates.add(Math.sign(f[i * 7 + 2]!));
    }
    expect(plates.size).toBe(2);
  }
});
