/**
 * Sky: physically based atmosphere, ray-marched clouds, night sky.
 *
 * One 2048² hemi-octahedral map of the upper dome feeds the visible sky, ray-traced reflections, ambient light and fog.
 * Clouds are marched into 1024² layers, 1/28 of a layer in every other frame (more when the light or the weather changes fast). Five layers with staggered sub-texel offsets
 * and different ages are drifted with the wind and blended into the map, so the map has full resolution and never pops.
 */
import * as pc from 'playcanvas';
import { rng, type V3 } from '../../core/geo.ts';
import { smoothstep, type EnvState } from '../../shared/env.ts';
import { discVisible, transmittance, type Air } from './atmosphere.ts';
import { tonight } from './evening.ts';
import { bind, buildMips, kernel, ParamBlock, storageTexture, type ParamValue } from './gpu.ts';
import { celestial, tables } from './stars.ts';
import { curve, recipe, type Recipe } from './weather.ts';
import apiSrc from './wgsl/api.wgsl';
import ambientSrc from './wgsl/ambient.wgsl';
import citySrc from './wgsl/city.wgsl';
import cloudsSrc from './wgsl/clouds.wgsl';
import commonSrc from './wgsl/common.wgsl';
import compositeSrc from './wgsl/composite.wgsl';
import discsSrc from './wgsl/discs.wgsl';
import freezeSrc from './wgsl/freeze.wgsl';
import genBaseSrc from './wgsl/gen-base.wgsl';
import genCirrusSrc from './wgsl/gen-cirrus.wgsl';
import genDetailSrc from './wgsl/gen-detail.wgsl';
import genWeatherSrc from './wgsl/gen-weather.wgsl';
import lgMapSrc from './wgsl/lightgrid-map.wgsl';
import lightgridSrc from './wgsl/lightgrid.wgsl';
import mipsSrc from './wgsl/mips.wgsl';
import multiscatterSrc from './wgsl/multiscatter.wgsl';
import noiseSrc from './wgsl/noise.wgsl';
import relightSrc from './wgsl/relight.wgsl';
import resolveSrc from './wgsl/resolve.wgsl';
import shSrc from './wgsl/sh.wgsl';
import skySampleSrc from './wgsl/sky-sample.wgsl';
import skyviewSrc from './wgsl/skyview.wgsl';
import stampSrc from './wgsl/stamp.wgsl';
import traceSrc from './wgsl/trace.wgsl';
import transSampleSrc from './wgsl/trans-sample.wgsl';
import transmittanceSrc from './wgsl/transmittance.wgsl';
import { LEAN } from '../../shared/device.ts';

/** WGSL helpers for consumers: `skyUV`, `skyDir`, `skyIrradiance`, `skyDiscs`. No bindings of its own; see wgsl/api.wgsl and wgsl/discs.wgsl. */
export const SKY_WGSL: string = `${apiSrc}\n${tables()}${discsSrc}`;

const PARAMS = ['sun', 'sunE', 'moon', 'moonE', 'light', 'lightE', 'atm', 'aer', 'ozone', 'dust', 'city', 'night', 'shell', 'cu', 'st', 'shape2', 'eroC', 'eroS', 'opt', 'look',
  'drift', 'evol', 'haze', 'cir', 'cir2', 'pat', 'fog', 'lake', 'flash', 'flash2', 'frame', 'layer', 'w0', 'w1', 'l0', 'l1', 'l2', 'l3', 'l4', 'comp', 'from'] as const;
type ParamName = (typeof PARAMS)[number];

const LAYERS = 5, GRID_ROWS = 192;
/** Texels along the edge of a cloud layer, a quarter of the rays and of the memory on phones; blocks of 8x8 rays in it, and what share of the usual ones that is. */
const LAYER = LEAN ? 512 : 1024, BLOCKS = (LAYER / 8) ** 2, PART = BLOCKS / 16384;
/** Illuminance of the sun above the atmosphere in scene units (100 000 lux at the ground is about 18.5). */
const SUN_E = 22.6;
const LATTICE = [[-0.25, -0.25], [0.25, 0.25], [0.25, -0.25], [-0.25, 0.25]] as const;
const TILE_W = 64000;
/** Chosen so that the days on which the seasons begin have well-grown clouds in good places. */ const SKIES = 2;
/** log10 of the mean clear-sky luminance against sun elevation (degrees), only used to see how fast the light changes. */
const SKY_LOG = [[-18, -2.42], [-11, -2.3], [-8, -2.05], [-5.5, -1.79], [-4, -1.39], [0.5, -1.09], [1.5, -0.94], [7, -0.52], [20, -0.29], [60, -0.17]] as const;

/** The map's 8x8 blocks are redrawn in three rings, because wind moves clouds overhead much faster across the map than clouds near the horizon. */
const RINGS = [16384, 20480, 28672] as const;
function blockOrder(): Uint32Array {
  const rnd = rng(11), out = new Uint32Array(65536), dither = [0, 10, 2, 8, 5, 15, 7, 13, 1, 11, 3, 9, 4, 14, 6, 12];
  const cells: [number, number][][] = [[], [], []];
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const m = Math.max(Math.abs(x - 31.5), Math.abs(y - 31.5)); cells[m < 16 ? 0 : m < 24 ? 1 : 2]!.push([x, y]); }
  let n = 0;
  for (const ring of cells) {
    for (let i = ring.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = ring[i]!; ring[i] = ring[j]!; ring[j] = t; }
    for (const d of dither) for (const [x, y] of ring) out[n++] = (x * 4 + (d & 3)) | ((y * 4 + (d >> 2)) << 8);
  }
  return out;
}

/** log10 of the lift of the twilight against the depth of the sun below the horizon (degrees). */
const LIFT = [[0.3, 0], [1, 0.09], [3, 0.45], [4, 0.70], [5.5, 1.14], [8, 1.96], [10, 2.565]] as const;

interface Layer { w: number; target: number; rate: number; dx: number; dz: number; lx: number; lz: number; /** Number of jumps before this layer was started. */ epoch: number }

const wrap = (x: number, n: number) => ((x % n) + n) % n;

/** What a frame does, for even and odd frames: march some blocks of the running cloud layer, repaint the map (all of it, or some blocks).
 *  They take turns: every dispatch waits for its slowest ray, so half as many dispatches of twice the size are much cheaper. */
interface Plan { march: readonly [number, number]; paint: readonly [boolean, boolean]; whole: boolean }
const PLANS = {
  /** The first two frames. */ start: { march: [2048, 2048], paint: [true, true], whole: true },
  /** Time or weather jumped: relight at once. */ jump: { march: [0, 0], paint: [true, true], whole: true },
  /** After a jump, until new clouds are there. */ dash: { march: [1536, 0], paint: [false, true], whole: false },
  /** Extreme time-lapse through a sunrise or sunset: every frame differs visibly from the one before. */ rush: { march: [576, 0], paint: [true, true], whole: true },
  /** The picture changes fast: weather, lightning, time-lapse, dragging the clock, clouds from before a jump fading out. */ race: { march: [896, 0], paint: [false, true], whole: true },
  /** Sunrise and sunset: half of the map at half resolution. */ dusk: { march: [576, 0], paint: [false, true], whole: false },
  calm: { march: [576, 0], paint: [false, true], whole: false },
} as const satisfies Record<string, Plan>;

class SkyPass extends pc.FramePass {
  constructor(device: pc.GraphicsDevice, private readonly run: () => void) { super(device); this.name = 'Sky'; }
  override execute(): void { this.run(); }
}

export class SkySystem {
  /** Compute passes to run each frame, in order. */
  readonly passes: pc.FramePass[];
  /** 2048² RGBA16F with a full mip chain, hemi-octahedral upper dome. rgb = radiance, a = transmittance of clouds and fog. */
  readonly map: pc.Texture;
  /** 9 × vec4f, SH irradiance of the dome (cosine-convolved). */
  readonly sh: pc.StorageBuffer;
  /** Parameters of `skyDiscs` (12 × vec4f), refreshed by `update`: as a storage buffer, and as plain numbers for a uniform array. */
  readonly discs: pc.StorageBuffer;
  readonly discData = new Float32Array(48);
  /** Direct sun and moon light at street level after atmosphere and clouds. */
  sunColor: V3 = [0, 0, 0];
  moonColor: V3 = [0, 0, 0];

  /** Current parameters (atmosphere, composite) and the frozen copy the running cloud layer uses. */
  private readonly now = new ParamBlock<ParamName>(PARAMS);
  private readonly snap = new ParamBlock<ParamName>(PARAMS);
  private readonly tex: Record<'trans' | 'ms' | 'sky' | 'mie' | 'sky0' | 'mie0' | 'base' | 'detail' | 'weather' | 'cirrus' | 'layers' | 'scratch' | 'grid', pc.Texture>;
  private readonly k: Record<'genBase' | 'genDetail' | 'genWeather' | 'genCirrus' | 'trans' | 'ms' | 'sky' | 'amb' | 'stamp' | 'freeze' | 'grid' | 'trace' | 'resolve' | 'comp' | 'quick' | 'mipA' | 'mipB' | 'sh', pc.Compute>;
  private readonly amb: pc.StorageBuffer;
  private readonly probe: pc.StorageBuffer;
  private readonly blocks: pc.StorageBuffer;
  private readonly layers: Layer[] = Array.from({ length: LAYERS }, () => ({ w: 0, target: 0, rate: 0, dx: 0, dz: 0, lx: 0, lz: 0, epoch: 0 }));

  private frame = 0;
  private cycle = 0;
  private block = 0;
  private cur = 0;
  private gridRow = GRID_ROWS;
  private marching = false;
  /** Next block to redraw in each ring, and how many of the following frames should still work faster to restore full sharpness. */
  private readonly from = [0, 0, 0];
  private sharpen = 0;
  private quarter = 0;
  /** Frames left of accelerated convergence after a jump. */
  private hot = 60;
  /** Set by update() when time or weather jumped; `restart` waits for a good moment to begin a fresh cloud layer. */
  private jumped = true;
  private restart = false;
  private epoch = 0;
  /** Epoch of the newest finished layer. */
  private shown = 0;
  private lastJump = -99;
  private lastDrop = -99;
  private lastLut = -99;
  /** Relative change of the light per frame, falling off slowly. */
  private rate = 0;
  private prevLight: number[] | null = null;
  /** How fast the shape of the clouds changes with the weather (per frame, falling off slowly). */
  private morph = 0;
  private prevShape: number[] | null = null;
  private driftX = 0; private driftZ = 0; private driftNX = 0; private driftNZ = 0; private lift = 0; private liftD = 0; private cirX = 0; private cirZ = 0;
  /** How much denser than usual the haze is this evening. */ haze = 1;
  private rec!: Recipe;
  /** Which pattern of high clouds is up, and how much of it. */ private sheet = [0, 0]; /** How fast the light on them comes and goes, per frame, and its last value. */ private blush = 0; private red = NaN;
  private lutKey: number[] = []; private airKey: number[] = [];
  private lutDirty = 0;
  private readonly cover: { sun: number; moon: number; tSun: number; tMoon: number } = { sun: 1, moon: 1, tSun: 1, tMoon: 1 };
  private reading = false;
  private flashWas = 0;
  /** The map lags behind a fast change; it still shows lightning. */
  private due = false;
  private lit = false;
  private strike = [0, 0, 0, 0];
  private seed = 1;
  private prevEnv: number[] | null = null;
  /** The day whose clouds are up. */ private skyDay = NaN;
  /** Development hook: mutate the recipe before it is used. */
  tweak: ((r: Recipe) => void) | null = null;
  /** Names each dispatch group separately for GPU profiling. */
  profile = false;

  constructor(readonly device: pc.GraphicsDevice) {
    const inc = new Map<string, string>([['common', commonSrc], ['noise', noiseSrc], ['transSample', transSampleSrc], ['skySample', skySampleSrc], ['clouds', cloudsSrc],
      ['lgMap', lgMapSrc], ['relight', relightSrc], ['city', citySrc], ['api', apiSrc], ['params', this.now.wgsl()], ['layer', `const LAYER: f32 = ${LAYER}.0;\nconst LAYER_ROW: u32 = ${LAYER / 8}u;\n`]]);
    const o = { includes: inc };
    this.map = storageTexture(device, 'skyMap', { w: 2048, h: 2048, mips: true });
    this.sh = new pc.StorageBuffer(device, 9 * 16, pc.BUFFERUSAGE_COPY_SRC | pc.BUFFERUSAGE_COPY_DST);
    this.discs = new pc.StorageBuffer(device, 12 * 16, pc.BUFFERUSAGE_COPY_SRC | pc.BUFFERUSAGE_COPY_DST);
    this.amb = new pc.StorageBuffer(device, 49 * 16, pc.BUFFERUSAGE_COPY_SRC | pc.BUFFERUSAGE_COPY_DST);
    this.probe = new pc.StorageBuffer(device, 2 * 16, pc.BUFFERUSAGE_COPY_SRC | pc.BUFFERUSAGE_COPY_DST);
    this.blocks = new pc.StorageBuffer(device, 65536 * 4, pc.BUFFERUSAGE_COPY_DST);
    this.blocks.write(0, blockOrder(), 0, 65536);
    const t = this.tex = {
      trans: storageTexture(device, 'skyTrans', { w: 256, h: 64 }),
      ms: storageTexture(device, 'skyMs', { w: 32, h: 32 }),
      sky: storageTexture(device, 'skyView', { w: 192, h: 104, repeatU: true }),
      mie: storageTexture(device, 'skyMie', { w: 192, h: 104, repeatU: true }),
      sky0: storageTexture(device, 'skyViewFrozen', { w: 192, h: 104, repeatU: true }),
      mie0: storageTexture(device, 'skyMieFrozen', { w: 192, h: 104, repeatU: true }),
      base: storageTexture(device, 'skyNoiseBase', { w: 128, h: 128, d: 128, format: pc.PIXELFORMAT_RGBA8, mips: true, repeat: true }),
      detail: storageTexture(device, 'skyNoiseDetail', { w: 64, h: 64, d: 64, format: pc.PIXELFORMAT_RGBA8, mips: true, repeat: true }),
      weather: storageTexture(device, 'skyWeather', { w: 1024, h: 1024, mips: true, repeat: true }),
      cirrus: storageTexture(device, 'skyCirrus', { w: 1024, h: 1024, format: pc.PIXELFORMAT_RGBA8, mips: true, repeat: true }),
      layers: storageTexture(device, 'skyLayers', { w: LAYER, h: LAYER, layers: LAYERS }),
      scratch: storageTexture(device, 'skyScratch', { w: LAYER, h: LAYER }),
      grid: storageTexture(device, 'skyLightGrid', { w: 192, h: 192, d: 24 }),
    };
    const now = { 'P[0]': this.now.data }, snap = { 'P[0]': this.snap.data };
    const mk = (name: string, src: string, params: Record<string, ParamValue>, extra: { defines?: Record<string, string>; volumeOut?: number } = {}) =>
      bind(kernel(device, name, src, { ...o, ...extra }), params);
    const mip = (i: number) => this.map.getView(i);
    const comp = { ...now, out0: mip(0), out1: mip(1), out2: mip(2), out3: mip(3), skyLut: t.sky, mieLut: t.mie, transLut: t.trans, cirrusTex: t.cirrus, weatherTex: t.weather, layers: t.layers, amb: this.amb };
    this.k = {
      genBase: mk('gen-base', genBaseSrc, { outTex: t.base.getView(0) }, { volumeOut: pc.PIXELFORMAT_RGBA8 }),
      genDetail: mk('gen-detail', genDetailSrc, { outTex: t.detail.getView(0) }, { volumeOut: pc.PIXELFORMAT_RGBA8 }),
      genWeather: mk('gen-weather', genWeatherSrc, { outTex: t.weather.getView(0) }),
      genCirrus: mk('gen-cirrus', genCirrusSrc, { outTex: t.cirrus.getView(0) }),
      trans: mk('transmittance', transmittanceSrc, { ...now, outTex: t.trans }),
      ms: mk('multiscatter', multiscatterSrc, { ...now, transLut: t.trans, outTex: t.ms }),
      sky: mk('skyview', skyviewSrc, { ...now, transLut: t.trans, msLut: t.ms, outSky: t.sky, outMie: t.mie }),
      amb: mk('ambient', ambientSrc, { ...now, transLut: t.trans, skyLut: t.sky, mieLut: t.mie, amb: this.amb }),
      stamp: mk('stamp', stampSrc, { ...snap, amb: this.amb }),
      freeze: mk('freeze', freezeSrc, { skyLut: t.sky, mieLut: t.mie, outSky: t.sky0, outMie: t.mie0 }),
      grid: mk('lightgrid', lightgridSrc, { ...snap, outTex: t.grid, weatherTex: t.weather, baseTex: t.base }, { volumeOut: pc.PIXELFORMAT_RGBA16F }),
      resolve: mk('resolve', resolveSrc, { ...snap, srcTex: t.scratch, layerOut: t.layers }),
      trace: mk('trace', traceSrc, { ...snap, scratchOut: t.scratch, weatherTex: t.weather, baseTex: t.base, detailTex: t.detail, lightGrid: t.grid, transLut: t.trans, skyLut: t.sky0, mieLut: t.mie0, amb: this.amb }),
      comp: mk('composite', compositeSrc, { ...comp, blocks: this.blocks }),
      quick: mk('composite-quick', compositeSrc, comp, { defines: { HALF: '' } }),
      mipA: mk('mips-a', mipsSrc, { ...now, srcTex: mip(3), o0: mip(4), o1: mip(5), o2: mip(6), o3: mip(7) }),
      mipB: mk('mips-b', mipsSrc, { ...now, srcTex: mip(7), o0: mip(8), o1: mip(9), o2: mip(10), o3: mip(11) }, { defines: { LAST: '' } }),
      sh: mk('sh', shSrc, { ...now, mapTex: this.map, shOut: this.sh, probe: this.probe }),
    };
    this.passes = [new SkyPass(device, () => this.execute())];
  }

  update(env: EnvState, dt: number, camY: number): void {
    const step = Math.min(Math.max(dt, 0), 0.1);
    // --- wind: cloud level is faster than the street and never quite still
    const v = Math.min(env.wind * 1.7 + 3.5, 0.028 * Math.max(this.rec ? this.rec.base - camY : 1000, 160)), cx = Math.cos(env.windDir + 0.3), cz = Math.sin(env.windDir + 0.3);
    this.driftX = wrap(this.driftX + cx * v * step, TILE_W); this.driftZ = wrap(this.driftZ + cz * v * step, TILE_W);
    this.driftNX = wrap(this.driftNX + cz * 1.2 * step, TILE_W); this.driftNZ = wrap(this.driftNZ - cx * 1.2 * step, TILE_W);
    this.lift = wrap(this.lift + (1.6 + 2.5 * env.storm) * step, TILE_W); this.liftD = wrap(this.liftD + (2.6 + 4 * env.storm) * step, TILE_W);
    this.cirX += (cx * 0.8 + 0.6) * 24 * step; this.cirZ += cz * 0.8 * 24 * step; // (never wrapped: the turned pattern does not repeat along the wind)

    const r = this.rec = recipe(env);
    this.tweak?.(r);
    const { air, high } = tonight(env, r); this.haze = air.mie / r.mie;
    const p = this.now, h = Math.max(camY, 2) / 1000;
    const sunEl = Math.asin(Math.min(1, Math.max(-1, env.sunDir[1]))) * 57.29578, moonEl = Math.asin(Math.min(1, Math.max(-1, env.moonDir[1]))) * 57.29578;

    // Twilight is lifted towards the (also lifted) night level so dusk stays rich instead of falling into the city glow.
    const boost = 10 ** curve(-sunEl, LIFT);
    const dark = smoothstep(-4, -11, sunEl);
    const lit = 0.5 - 0.5 * Math.cos(env.moonPhase * Math.PI * 2);
    const sE = SUN_E * boost, mE = SUN_E * 0.0034 * Math.pow(lit, 1.4) * smoothstep(-5, -10, sunEl) * smoothstep(-2, 6, moonEl);
    const bySun = sunEl > -5;
    p.set('sun', ...env.sunDir, dark);
    p.set('sunE', sE, sE, sE * 1.02, dark);
    p.set('moon', ...env.moonDir, lit);
    p.set('moonE', mE * 0.80, mE * 0.90, mE, 0);
    const L = bySun ? env.sunDir : env.moonDir;
    p.set('light', L[0], L[1], L[2], bySun ? 1 : 0);
    if (bySun) p.set('lightE', sE, sE, sE * 1.02, 0); else p.set('lightE', mE * 0.80, mE * 0.90, mE, 0);
    const alb = 0.13 + 0.55 * env.snowCover;
    p.set('atm', air.mie * 0.93, air.mie, Math.max(h, 0.03), alb); p.set('aer', ...air.tint); p.set('ozone', ...air.ozone); p.set('dust', ...air.dust);
    // lamps are on well before their glow can compete with the twilight; under a closed deck there is no twilight to compete with
    const late = smoothstep(-1, -7.5, sunEl), lamp = env.night * (late + (1 - late) * r.deck);
    p.set('city', 0.0205 * lamp, 0.0205 * 0.86 * lamp, 0.0205 * 0.79 * lamp, 1 + 1.2 * env.rain + 1.5 * env.snow);
    p.set('night', 0.0009 * dark, 0.0015 * dark, 0.0033 * dark, dark);
    const base = Math.max(r.base, camY + 160);
    p.set('shell', base, base + (r.top - r.base), r.dMax, camY);
    p.set('cu', ...r.cu); p.set('st', ...r.st);
    p.set('shape2', r.baseRamp, r.soft, r.gradient, Math.max(r.cu[1] * 0.00105, r.st[1] * 0.00115));
    p.set('eroC', ...r.eroC); p.set('eroS', ...r.eroS);
    p.set('opt', r.sigma, r.q, r.tauDeck, r.mottle);
    p.set('look', r.powder, r.diffuse, r.up, r.down);
    p.set('drift', this.driftX, this.driftZ, this.driftNX, this.driftNZ);
    p.set('evol', this.lift, this.liftD, this.hot > 0 || this.jumped ? 1e6 : 1.5, 1 - smoothstep(0.42, 0.6, env.cloud));
    p.set('haze', r.rainHaze, r.deck, r.any ? 1 : 0, sat01(env.rain * 0.7 + env.snow * 0.8));
    // each sheet starts at its own origin, so that a day shows the same clouds whenever it is visited
    if (high.turn !== this.sheet[0]) { if (Math.min(high.amount, this.sheet[1]!) > 0.02) this.jumped = true; this.cirX = this.cirZ = 0; } this.sheet = [high.turn, high.amount];
    const turn = 0.55 + high.turn, tile = 64000 * high.size, co = Math.cos(turn) / tile, si = Math.sin(turn) / tile;
    p.set('cir', high.amount, high.tau, high.height * 1000, high.cells); p.set('cir2', high.film, high.relief, high.rose, high.rake);
    p.set('pat', co, si, high.x - (co * this.cirX - si * this.cirZ), high.z - (si * this.cirX + co * this.cirZ));
    // mist glows around the sun when the sun is out; in dense fog the glow is all there is to see of it
    const out = bySun ? this.cover.sun : this.cover.moon;
    p.set('fog', r.fogOD, 0.26 * (1 - r.deck) * (out + (1 - out) * smoothstep(0.35, 0.65, env.fog)), smoothstep(0.3, 0.65, env.fog), 0);
    p.set('lake', r.lake, 0.92, r.slate, 0);

    // --- lightning: a new cell every time a flash starts
    if (env.flash > 0.02 && this.flashWas <= 0.02) {
      const rnd = () => { this.seed = Math.imul(this.seed ^ (this.seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((this.seed ^ (this.seed >>> 13)) >>> 0) / 4294967296; };
      const a = rnd() * 6.2832, q = 1500 + 6500 * rnd();
      this.strike = [Math.cos(a) * q, Math.sin(a) * q, Math.cos(a + 0.5) * q * 1.3, Math.sin(a + 0.5) * q * 1.3];
    }
    p.set('flash', env.flash, this.strike[0]!, this.strike[1]!, r.curtain);
    p.set('flash2', this.strike[2]!, this.strike[3]!, 0, 1.1);

    // --- jumps in time or weather: relight at once and converge fast
    const key = [env.sunDir[0], env.sunDir[1], env.sunDir[2], env.cloud * 0.25, env.storm * 0.25, env.fog * 0.25, env.snow * 0.25, env.rain * 0.25];
    if (this.prevEnv) {
      let d = 0;
      for (let i = 0; i < key.length; i++) d = Math.max(d, Math.abs(key[i]! - this.prevEnv[i]!));
      if (d > 0.026) this.jumped = true;
    }
    this.prevEnv = key;
    // Every day has its own stretch of the cloud map overhead: the same day always looks the same, the next one does not. Never while the clouds are in view, so not at midnight either.
    if (this.jumped && env.day !== this.skyDay) { const at = rng(Math.round(env.day) * 7919 + SKIES); this.driftX = at() * TILE_W; this.driftZ = at() * TILE_W; p.set('drift', this.driftX, this.driftZ, this.driftNX, this.driftNZ); }
    this.skyDay = env.day;
    // how fast the light changes: direct light on the clouds, clear sky, lamps, then deck and fog
    const up = transmittance((base + 800) / 1000, env.sunDir[1], air, [0, 0, 0]), cool = 10 ** curve(sunEl, SKY_LOG);
    const warm = 0.3 * cool + 0.16 * sE * discVisible(env.sunDir[1], (base + 800) / 1000, 0.0062) * (0.3 * up[0] + 0.6 * up[1] + 0.1 * up[2]) + 0.012 * lamp;
    const light = [Math.log(warm + cool), 0.5 * Math.log(cool), r.deck, Math.log(r.tauDeck + 6) * r.deck, r.fogOD * 0.4];
    let change = 0;
    if (this.prevLight) for (let i = 0; i < light.length; i++) change += Math.abs(light[i]! - this.prevLight[i]!);
    this.prevLight = light;
    this.rate = Math.max(this.rate * 0.9, this.jumped ? 0 : Math.min(change, 0.1));
    // The red on the high clouds goes out while the rest of the sky hardly changes. That only matters for how evenly the map is repainted.
    const red = Math.log(cool + 0.15 * sE * high.amount * discVisible(env.sunDir[1], high.height, 0.0062) * transmittance(high.height, env.sunDir[1], air, [0, 0, 0])[0]!);
    this.blush = Math.max(this.blush * 0.9, this.jumped || Number.isNaN(this.red) ? 0 : Math.min(Math.abs(red - this.red), 0.1)); this.red = red;
    const shape = [r.cu[0] / 0.1, r.st[0] / 0.3, r.st[3] / 120, Math.log(r.base) / 0.2, Math.log(r.sigma) / 0.4, r.mottle / 2, r.deck / 0.3];
    let bend = 0;
    if (this.prevShape && !this.jumped) for (let i = 0; i < shape.length; i++) bend += Math.abs(shape[i]! - this.prevShape[i]!);
    this.prevShape = shape;
    this.morph = Math.max(this.morph * 0.97, Math.min(bend, 0.1));
    const lk = [env.sunDir[0], env.sunDir[1], env.sunDir[2], mE * 8, r.deck * 0.05, r.tauDeck * 0.0004, lamp * 0.02, h * 0.002, dark * 0.02], ak = [alb * 0.03, air.mie * 0.4, air.tint[2] * 0.02, air.ozone[1] * 60, air.dust[0] * 10];
    const far = (x: number[], was: number[], by: number) => x.some((v, i) => !(Math.abs(v - was[i]!) <= by));
    // what the air is made of changes slowly while the sun moves on, so it has a memory of its own
    if (far(ak, this.airKey, 0.0003)) { this.lutDirty = 2; this.airKey = ak; this.lutKey = lk; }
    else if (far(lk, this.lutKey, this.rate > 0.0008 ? 0.0001 : 0.0004)) { this.lutDirty = Math.max(this.lutDirty, 1); this.lutKey = lk; }
    this.direct(env, sE, mE, h, air, step);
    this.bodies(env, sE, h, air, sunEl);
    this.flashWas = env.flash;
  }

  private direct(env: EnvState, sE: number, mE: number, h: number, air: Air, dt: number): void {
    const k = 1 - Math.exp(-dt / (this.frame - this.lastJump < 100 ? 0.1 : 0.35)), c = this.cover;
    if (this.jumped) { c.sun = c.tSun; c.moon = c.tMoon; }
    c.sun += (c.tSun - c.sun) * k; c.moon += (c.tMoon - c.moon) * k;
    // a closed deck lets less than one per cent through: that throws no shadow anybody sees, and without it the renderer can leave out all shadow work
    const seen = (x: number) => x * smoothstep(0.004, 0.015, x);
    const s = transmittance(h, env.sunDir[1], air, this.sunColor), vs = discVisible(env.sunDir[1], h, 0.0062) * seen(c.sun) * sE;
    s[0] *= vs; s[1] *= vs; s[2] *= vs * 1.02;
    const m = transmittance(h, env.moonDir[1], air, this.moonColor), vm = discVisible(env.moonDir[1], h, 0.0062) * seen(c.moon) * mE;
    m[0] *= vm * 0.80; m[1] *= vm * 0.90; m[2] *= vm;
  }

  /** Parameters of the sun disc, moon and stars. */
  private bodies(env: EnvState, sE: number, h: number, air: Air, sunEl: number): void {
    const d = this.discData, S = env.sunDir, M = env.moonDir, put = (i: number, v: readonly number[], w: number) => { d[i * 4] = v[0]!; d[i * 4 + 1] = v[1]!; d[i * 4 + 2] = v[2]!; d[i * 4 + 3] = w; };
    const rad = 0.00475, area = Math.PI * rad * rad, low = smoothstep(9, 0, sunEl);
    // upper and lower limb: a sun on the horizon is redder at the bottom. Radiance is capped at 24 000 so it fits half floats and blooms calmly.
    const a = transmittance(h, S[1] + rad * 0.8, air, [0, 0, 0]), b = transmittance(h, S[1] - rad * 0.8, air, [0, 0, 0]);
    const cap = Math.min(1, 24000 / ((sE / area) * Math.max(a[0], a[1], a[2], 1e-9)));
    put(0, S, rad);
    put(1, a.map((x) => (x * sE * cap) / area), area / cap);
    put(2, b.map((x) => (x * sE * cap) / area), 1 + 0.17 * low * low);
    const dark = smoothstep(-2, -10, sunEl), t = transmittance(h, M[1], air, [0, 0, 0]), up = discVisible(M[1], h, 0.0068);
    const lum = (0.42 + 0.35 * dark) * up;
    put(3, M, 0.0068);
    put(4, [t[0] * lum, t[1] * lum * 0.985, t[2] * lum * 0.95], 0.012 + 0.02 * dark);
    put(5, S, dark * (0.5 - 0.5 * Math.cos(env.moonPhase * Math.PI * 2)));
    const sky = celestial(env.day, env.hour), gain = Math.pow(smoothstep(-1.5, -11, sunEl), 1.6);
    put(6, sky.axes[0], gain); put(7, sky.axes[1], env.time % 4096); put(8, sky.axes[2], 0.0026 * smoothstep(-8, -14, sunEl) * (1 - 0.6 * smoothstep(-5, 25, Math.asin(M[1]) * 57.3)));
    sky.planets.forEach(([v, f], i) => put(9 + i, v, f));
    this.discs.write(0, d, 0, 48);
  }

  private dispatch(name: string, list: pc.Compute[]): void {
    this.device.computeDispatch(list, this.profile ? `sky.${name}` : 'sky');
  }

  private execute(): void {
    const k = this.k, p = this.now;
    if (this.frame === 0) {
      k.genBase.setupDispatch(32, 32, 32); k.genDetail.setupDispatch(16, 16, 16);
      k.genWeather.setupDispatch(128, 128, 1); k.genCirrus.setupDispatch(128, 128, 1);
      this.dispatch('noise', [k.genBase, k.genDetail, k.genWeather, k.genCirrus]);
      for (const t of [this.tex.base, this.tex.detail, this.tex.weather, this.tex.cirrus]) buildMips(this.device, t);
    }
    const jump = this.jumped, lastJump = this.lastJump;
    this.jumped = false;
    if (jump) { this.epoch++; this.lastJump = this.frame; this.restart = true; this.hot = Math.max(this.hot, 60); }
    // the light is updated together with the map, in odd frames, or at once after a jump (but not while somebody drags the clock)
    const even = this.frame % 2 === 0, again = this.frame - lastJump < 3, rush = this.rate > 0.008;
    if (this.lutDirty && ((jump && !again) || rush || this.frame < 2 || (!even && this.frame - this.lastLut >= (this.rate > 0.0008 ? 2 : 4)))) {
      const list: pc.Compute[] = [];
      if (this.lutDirty > 1) { k.trans.setupDispatch(32, 8, 1); k.ms.setupDispatch(4, 4, 1); list.push(k.trans, k.ms); }
      k.sky.setupDispatch(24, 13, 1); k.amb.setupDispatch(1, 1, 1);
      list.push(k.sky, k.amb);
      this.dispatch('atmosphere', list);
      this.lutDirty = 0; this.lastLut = this.frame;
    }
    // clouds from before a jump are still fading out
    const stale = this.layers.some((l) => l.w > 0 && l.epoch !== this.shown), flash = p.get('flash')[0] > 0;
    // Neighbouring blocks of the map must never differ visibly in age, so the whole map is repainted at once whenever the picture changes fast.
    const race = flash || this.lit || stale || again || this.rate > 0.003 || this.morph > 0.0015 || this.due;
    const plan: Plan = this.frame < 2 ? PLANS.start : jump && !again ? PLANS.jump : rush ? PLANS.rush : race ? PLANS.race : this.hot > 0 ? PLANS.dash : this.rate > 0.0005 ? PLANS.dusk : PLANS.calm;
    const rays = plan.march[even ? 0 : 1] * PART, paint = plan.paint[even ? 0 : 1];
    if (rays > 0) this.clouds(rays);
    // weights move on in every frame: over a whole cycle in general, in a third of a second when stale layers are replaced
    const pace = ((plan.march[0] + plan.march[1]) / 2) * PART;
    this.fade(stale ? 0.05 : pace / (BLOCKS + 4 * pace));
    if (paint) this.composite(p, plan.whole);
    // the last frame of a fast change has to reach the map too, and so has the first one after a flash
    this.due = plan.whole && !paint;
    if (paint) this.lit = flash;
    if (this.hot > 0) this.hot--;
    if (jump || rush || this.frame % (plan === PLANS.calm ? 4 : 2) === 1) { k.sh.setupDispatch(1, 1, 1); this.dispatch('sh', [k.sh]); }
    this.readProbe();
    this.frame++;
  }

  /** March the next part of the running cloud layer; start a new one when it is done. */
  private clouds(share: number): void {
    const { k, snap, layers } = this;
    const idle = !this.marching;
    // drop a half-finished layer once per jump, but let layers complete while somebody drags the clock
    const drop = this.restart && !idle && this.frame - this.lastDrop > 24;
    if (drop) this.lastDrop = this.frame;
    if (idle || drop) this.begin();
    if (this.block >= BLOCKS) {
      // all rays are in: publish the layer (a frame of its own keeps the load even)
      k.resolve.setupDispatch(LAYER / 8, LAYER / 8, 1);
      this.dispatch('resolve', [k.resolve]);
      this.finish();
      return;
    }
    if (this.gridRow < GRID_ROWS) {
      // fill the light volume before the first ray, so that all rays of a layer see the same light
      const rows = this.hot > 0 ? GRID_ROWS / 2 : GRID_ROWS / 3;
      snap.set('frame', 0, this.gridRow, 0, 0);
      k.grid.setupDispatch(24, rows / 8, 24);
      this.dispatch('grid', [k.grid]);
      this.gridRow += rows;
      return;
    }
    // the very first layers have to be there quickly
    const n = Math.min(this.cycle < 2 ? 2048 * PART : share, BLOCKS - this.block);
    snap.set('frame', this.block, 0, layers[this.cur]!.lx, layers[this.cur]!.lz);
    k.trace.setupDispatch(n, 1, 1);
    this.dispatch('clouds', [k.trace]);
    this.block += n;
  }

  /** Moves the layer weights towards their targets. */
  private fade(step: number): void {
    for (const l of this.layers) { const v = Math.max(step, l.rate); l.w = l.target > l.w ? Math.min(l.target, l.w + v) : Math.max(l.target, l.w - v); }
  }

  private begin(): void {
    const l = this.layers[this.cur]!;
    this.snap.data.set(this.now.data);
    this.block = 0; this.gridRow = 0; this.marching = true; this.restart = false;
    const lat = LATTICE[this.cycle % 4]!;
    l.lx = lat[0]; l.lz = lat[1]; l.dx = this.driftX; l.dz = this.driftZ; l.w = 0; l.target = 0; l.epoch = this.epoch;
    this.snap.set('layer', this.cur, (this.cycle * 0.61803399) % 1, 0, 0);
    this.k.stamp.setupDispatch(1, 1, 1); this.k.freeze.setupDispatch(24, 13, 1);
    this.dispatch('stamp', [this.k.stamp, this.k.freeze]);
    // the layer after this one is the next to be overwritten
    const next = this.layers[(this.cur + 1) % LAYERS]!;
    next.target = 0;
  }

  private finish(): void {
    const l = this.layers[this.cur]!, first = this.layers.every((x) => x.w === 0 && x.target === 0);
    l.target = 1; l.rate = 0; l.w = first ? 1 : 0; this.shown = l.epoch;
    // layers from before a jump, or old ones while time races, were lit by another sun; while the weather changes two layers dissolve into each other
    const morph = this.morph > 0.0015, keep = morph ? 1 : this.rate > 0.004 ? 2 : LAYERS;
    for (let a = 1; a < LAYERS; a++) {
      const o = this.layers[(this.cur - a + LAYERS) % LAYERS]!;
      // while time races the oldest goes as slowly as the newest comes: the light on the clouds then moves on evenly and not once a second
      if (a >= keep || o.epoch !== l.epoch) { o.target = 0; o.rate = morph || o.epoch === l.epoch ? 0 : 0.05; }
    }
    this.cur = (this.cur + 1) % LAYERS; this.cycle++; this.marching = false;
  }

  private composite(p: ParamBlock<ParamName>, whole: boolean): void {
    const { k, layers } = this;
    // stale layers count as one, so that a single new one replaces them evenly
    const old = Math.max(1, layers.filter((l) => l.w > 0 && l.epoch !== this.shown).length);
    const w = layers.map((l) => (l.w * l.w * (3 - 2 * l.w)) / (l.epoch !== this.shown ? old : 1));
    p.set('w0', w[0]!, w[1]!, w[2]!, w[3]!); // while the light races, layers of different age differ in brightness: blend them evenly instead of picking the sharpest
    p.set('w1', w[4]!, 0.18 + 6 * Math.max(smoothstep(0.0012, 0.005, this.rate), Math.min(1, this.hot / 20)));
    const half = TILE_W / 2, rel = (a: number, b: number) => wrap(a - b + half, TILE_W) - half;
    layers.forEach((l, i) => p.set(`l${i}` as ParamName, rel(this.driftX, l.dx), rel(this.driftZ, l.dz), l.lx, l.lz));
    k.mipA.setupDispatch(16, 16, 1); k.mipB.setupDispatch(1, 1, 1);
    if (whole || this.rate > 0.0005 || this.blush > 0.0015) {
      // the light changes fast: half-resolution evaluation of all blocks at once, or of one half after the other
      const n = whole ? 4 : 2;
      p.set('comp', this.quarter); k.quick.setupDispatch(64, 64, n);
      this.quarter = (this.quarter + n) % 4;
      this.dispatch('composite', [k.quick, k.mipA, k.mipB]);
      this.sharpen = 14;
    } else {
      // number of repaints until a block's turn comes again, per ring. Neighbouring blocks may differ in age by that much, so it follows from how fast light and clouds move
      const every = Math.max(this.rate, this.blush) > 0.0002 ? [3, 4, 6] : [3, 6, 12], boost = this.sharpen > 0 ? 1.6 : this.rec.deck > 0.9 ? 1.3 : 1;
      if (this.sharpen > 0) this.sharpen--;
      const n = RINGS.map((size, r) => Math.round((size / every[r]!) * boost));
      p.set('comp', n[0]!, n[1]!, n[2]!); p.set('from', this.from[0]!, this.from[1]!, this.from[2]!);
      k.comp.setupDispatch(n[0]! + n[1]! + n[2]!, 1, 1);
      this.dispatch('composite', [k.comp, k.mipA, k.mipB]);
      n.forEach((x, r) => { this.from[r] = (this.from[r]! + x) % RINGS[r]!; });
    }
  }

  private readProbe(): void {
    if (this.reading || this.frame % 4 !== 3) return;
    this.reading = true;
    const out = new Float32Array(8);
    (this.probe.read(0, 32, out as never, false) as Promise<Float32Array>).then((d) => { this.cover.tSun = d[0]!; this.cover.tMoon = d[1]!; }, () => {}).finally(() => { this.reading = false; });
  }

  destroy(): void {
    for (const c of Object.values(this.k)) { c.shader?.destroy(); c.destroy(); }
    for (const t of Object.values(this.tex)) t.destroy();
    this.map.destroy(); this.sh.destroy(); this.discs.destroy(); this.amb.destroy(); this.probe.destroy(); this.blocks.destroy();
  }
}

function sat01(x: number): number { return Math.min(1, Math.max(0, x)); }
