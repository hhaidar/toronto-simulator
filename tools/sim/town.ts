/** What the tests of people on foot share: the city with everything that is solid in it, exactly as src/app/world.ts hands it to the simulation, the parts they look at, and the weather. */
import { north } from '../../src/shared/northern.ts';
import { DOWNTOWN, NORTHERN, SHEET } from '../../src/shared/sheets.ts';
import { BAKED } from '../lib/where.ts';
import '../lib/flat-canvas.ts';
import { layLand } from '../lib/land.ts';
import { Metro } from '../../src/app/metro.ts';
import { LANDMARKS } from '../../src/models/landmarks/index.ts';
import { PrimList } from '../../src/render/bvh.ts';
import { addTables } from '../../src/shared/patio-tables.ts';
import type { PatiosFile } from '../../src/shared/patios-types.ts';
import type { BuildingsFile, StreetsFile } from '../../src/shared/city-types.ts';
import type { MetroFile } from '../../src/shared/metro.ts';
import type { EnvState } from '../../src/shared/env.ts';
import { layFronts } from '../../src/sim/fronts.ts';
import { layPaths, layRoads, type Prebuilt } from '../../src/sim/prebuilt.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import type { Thicket } from '../../src/shared/thicket.ts';
import { buildCity, HF_H, HF_TEXEL, HF_W } from '../../src/world/city.ts';
import { buildGround } from '../../src/world/ground.ts';
import { insideAny } from '../../src/world/rings.ts';
import type { Stair } from '../../src/sim/visits.ts';

const DOWN: Record<string, [number, number]> = { harbour: [-560, 760], queensquay: [100, 690], queenwest: [-800, -600], university: [-320, -700], dundas: [120, -900], stlawrence: [780, -20], spadina: [-1100, 100], kingwest: [-650, -160] };
const NORTH: Record<string, [number, number]> = { frontcampus: [-310, 720], legislature: [0, 860], parknorth: [0, 480], bloor: [-60, -40], yorkville: [220, -90], collegespadina: [-800, 1000], yongecollege: [620, 1050], philosopher: [-155, 230] };
const VALLEYS: Record<string, [number, number]> = { broadview: [-1500, 1719], chester: [-900, 1735], greektown: [-330, 1752], leaside: [-268, -290], donmills: [1290, -2411], science: [780, -2050], lawrence: [2392, -4390], riverside: [-1700, 3770] };
export const AREAS: Record<string, [number, number]> = { ...(SHEET.id === 'valley' ? VALLEYS : {}), ...(DOWNTOWN ? DOWN : {}), ...(NORTHERN ? Object.fromEntries(Object.entries(NORTH).map(([k, [x, z]]) => [k, north(x, z)])) : {}) };
const DATA = `${BAKED}/`;
export interface Town { streets: StreetsFile; buildings: BuildingsFile; /** Outlines of everything that stands on the ground. */ solid: number[][]; /** Which of them are landmarks: from, to. */ marks: [number, number]; /** What is on top of a place: roofs, canopies, bridges. */ heightAt: (x: number, z: number) => number; made: Prebuilt; /** The stairs to the subway, for `CitySim.stairs`, and the middle of every station. */ stairs: Stair[]; stations: Record<string, [number, number]>; /** The ground as it is drawn. */ base: ReturnType<typeof buildGround> }
/** Streets, houses and everything solid, without the paths and lanes of the living city, which take longest. */
export async function ground(): Promise<Omit<Town, 'made'>> {
  await layLand();
  const streets = (await Bun.file(`${DATA}streets.json`).json()) as StreetsFile, buildings = (await Bun.file(`${DATA}buildings.json`).json()) as BuildingsFile, plans = Bun.file(`${DATA}metro.json`), metro = new Metro((await plans.exists()) ? ((await plans.json()) as MetroFile) : /* (only downtown has them) */ { version: 1, attribution: '', tracks: [{ p: [0, 0, 0, 1, 0, 0] }, { p: [0, 0, 0, 1, 0, 0] }] as unknown as MetroFile['tracks'], stations: [] }, 1834), marks = LANDMARKS.map((d) => ({ d, b: d.build() })), taken = marks.flatMap((m) => m.d.clear);
  const prims = new PrimList(), height = new Float32Array(HF_W * HF_H), base = buildGround(streets, prims, height, [...marks.flatMap((m) => m.b.pits ?? []), ...metro.pits]), city = buildCity(buildings, prims, { height, skip: (b) => insideAny(taken, b.outer), extra: marks.flatMap((m) => m.b.buildings ?? []) });
  const houses = city.buildings.filter((b) => b.y0 < 2.1 && b.y1 > 0.6).map((b) => b.outer), own = marks.flatMap(({ b }) => b.solid), solid = [...houses, ...own, ...base.solids, ...metro.outlines];
  const heightAt = (x: number, z: number): number => { const i = Math.floor((x - WORLD.minX) / HF_TEXEL), j = Math.floor((z - WORLD.minZ) / HF_TEXEL); return i < 0 || j < 0 || i >= HF_W || j >= HF_H ? 0 : height[j * HF_W + i]!; }; // as World.heightAt
  return { streets, buildings, solid, marks: [houses.length, houses.length + own.length], heightAt, base, stairs: metro.climbs, stations: Object.fromEntries(metro.file.stations.map((s) => [s.id, [s.x, s.z] as [number, number]])) };
}
const thicket = async (): Promise<Thicket> => { const f = Bun.file(`${DATA}thicket.bin`); return !process.argv.includes('--without') && (await f.exists()) ? [{ cells: await f.arrayBuffer(), dx: 0, dz: 0 }] : []; };
export async function load(): Promise<Town> { const g = await ground(), patios = (await Bun.file(`${DATA}patios.json`).json()) as PatiosFile; addTables(patios, g.streets.furniture); return { ...g, made: layPaths(g.streets, layRoads(g.streets), 7, g.solid, layFronts(g.buildings), patios, await thicket()) }; }
export const env = (hour: number, more: Partial<EnvState> = {}): EnvState => ({ hour, day: 180, night: hour < 5.5 || hour > 21 ? 1 : 0, rain: 0, snow: 0, snowCover: 0, wet: 0, storm: 0, fog: 0, temperature: 20, wind: 3, ...more }) as unknown as EnvState;
