/**
 * Rain, snow, splashes, steam, and the smoke of cigarettes.
 *
 * Particles are stateless: the GPU derives every position from an index and a handful of accumulated distances, so there is
 * nothing to simulate, upload or sort, and the cost is zero when the sky is dry. Everything is drawn into one RGBA16F target
 * WITHOUT a depth attachment as premultiplied HDR radiance; hidden particles are dropped by reading the scene depth.
 */
import * as pc from 'playcanvas';
import { CURB_H, LAKE_Y } from '../../shared/geo-ref.ts';
import { smoothstep, type EnvState } from '../../shared/env.ts';
import { FRAME_WGSL } from '../frame.ts';
import { storage, upload, wgslIncludes } from '../gpu.ts';
import { WORLD_WGSL } from '../world-wgsl.ts';
import { NOISE_SIZE, bakeNoise } from './noise.ts';
export { noiseAhead } from './noise.ts';
import { COMMON } from '../common.ts';
import vnoise from '../wgsl/vnoise.wgsl' with { type: 'text' };
import shared from './fx.wgsl' with { type: 'text' };
import rainSrc from './rain.wgsl' with { type: 'text' };
import splashSrc from './splash.wgsl' with { type: 'text' };
import snowSrc from './snow.wgsl' with { type: 'text' };
import veilSrc from './veil.wgsl' with { type: 'text' };
import steamSrc from './steam.wgsl' with { type: 'text' };
import smokeSrc from './smoke.wgsl' with { type: 'text' };

export interface FxContext {
  device: pc.GraphicsDevice;
  /** The per-frame constants, see src/render/frame.ts. */ frame: pc.StorageBuffer;
  /** R32F over WORLD: height of the tallest solid thing. */ cityHeight: pc.Texture; /** the same around the visitor, finer, on a joined map */ cityNear: pc.Texture | null;
  /** RGBA16F over WORLD: light from street lamps on the ground, at full night. */ lampMap: pc.Texture;
  /** Scene depth, reversed Z with an infinite far plane (view distance = near / depth, 0 = sky). */ depth: pc.Texture;
  /** The last picture in radiance, strongly blurred, without weather: what a drop shows of the lights behind it. */ blur: pc.Texture;
}
export interface FxCamera { x: number; y: number; z: number; yaw: number; pitch: number }

/** Quads per instance: big enough batches that vertices are not wasted on instance set-up. */
const BATCH = 128;
/** Particles drawn at full intensity. */
const MAX_RAIN = 46_000, MAX_SPLASH = 13_000, MAX_SNOW = 64_000;
/** Steam plumes drawn at once. */
const MAX_VENTS = 24;
/** People who smoke near the camera: how many at once, vec4 per person (four, then the places of the tip in the last moments), seconds between two of these, quads per person. Laid out in smoke.wgsl, filled by app/pastimes.ts. */
export const SMOKE = { max: 8, row: 16, step: 0.15, quads: 36, head: 4 } as const;
/** Accumulated distances wrap here: a multiple of every particle box, times the sixteen speed steps. */
const WRAP = 768, LOOP = 512;

const CONSTANTS = `
const FX_BATCH: u32 = ${BATCH}u;
const FX_VENTS: u32 = ${MAX_VENTS}u;
const FX_LAKE: f32 = ${LAKE_Y};
const FX_CURB: f32 = ${CURB_H};
const FX_SMOKERS: u32 = ${SMOKE.max}u;
const FX_SMOKE_ROW: u32 = ${SMOKE.row}u;
const FX_SMOKE_QUADS: u32 = ${SMOKE.quads}u;
const FX_SMOKE_STEP: f32 = ${SMOKE.step};
`;
const PREFIX = `${FRAME_WGSL}\n${COMMON}\n${vnoise}\n${WORLD_WGSL}\n${CONSTANTS}\n${shared}\n`;

const CODE = { veil: veilSrc, steam: steamSrc, smoke: smokeSrc, splash: splashSrc, snow: snowSrc, rain: rainSrc };
export type FxName = keyof typeof CODE;
/** All of them, and the program of one. (Outside of the class, so that they can be compiled before there is any weather.) */
export const FX = Object.keys(CODE) as FxName[];
export function fxMaterial(name: FxName): pc.ShaderMaterial {
  const code = `${PREFIX.replace('#include "cityheight"', () => wgslIncludes().get('cityheight')!)}${CODE[name]}`, m = new pc.ShaderMaterial({ uniqueName: `fx-${name}`, attributes: { vertex_position: pc.SEMANTIC_POSITION }, vertexWGSL: `#define VS\n${code}`, fragmentWGSL: code } as any);
  m.name = `fx-${name}`; m.cull = pc.CULLFACE_NONE; m.blendType = pc.BLEND_PREMULTIPLIED; m.depthTest = false; m.depthWrite = false; m.update(); return m;
}

export class WeatherFx {
  readonly meshInstances: pc.MeshInstance[];
  /** Nothing to run beforehand; kept so the renderer can treat every effect alike. */
  readonly passes: pc.FramePass[] = [];

  private readonly mats: pc.ShaderMaterial[] = [];
  private readonly rain: pc.MeshInstance;
  private readonly splash: pc.MeshInstance;
  private readonly snow: pc.MeshInstance;
  private readonly veil: pc.MeshInstance;
  private readonly steam: pc.MeshInstance;
  private readonly smoke: pc.MeshInstance;
  private readonly ventBuffer: pc.StorageBuffer; private readonly smokeBuffer: pc.StorageBuffer;
  private readonly ventData = new Float32Array(MAX_VENTS * 4);
  private vents: Vent[] = [];
  private ventClock = 0;

  private readonly a = new Float32Array(4);
  private readonly b = new Float32Array(4);
  private readonly c = new Float32Array(4);
  private readonly d = new Float32Array(4);
  private readonly e = new Float32Array(4);
  private readonly wind = new Float32Array(4);
  private readonly camV = new Float32Array(4); /** The umbrella or awning that keeps the rain off, see fx.wgsl. */ readonly roof = [new Float32Array(4), new Float32Array(4)] as const;
  private readonly prev = { x: NaN, y: 0, z: 0 };
  private time = 0;

  constructor(private readonly ctx: FxContext) {
    const { device } = ctx;
    const noise = new pc.Texture(device, {
      name: 'fx-noise', width: NOISE_SIZE, height: NOISE_SIZE, format: pc.PIXELFORMAT_RGBA8, mipmaps: true, levels: [bakeNoise()],
      minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT,
    } as any);
    this.ventBuffer = storage(device, MAX_VENTS * 16); this.smokeBuffer = storage(device, SMOKE.max * SMOKE.row * 16);
    const quads = quadMesh(device, BATCH), screen = quadMesh(device, 1);
    const make = (name: FxName, mesh: pc.Mesh, order: number): pc.MeshInstance => {
      const m = fxMaterial(name);
      m.setParameter('frame', ctx.frame as any); m.setParameter('cityHeight', ctx.cityHeight); if (ctx.cityNear) m.setParameter('cityNear', ctx.cityNear); m.setParameter('lampMap', ctx.lampMap);
      m.setParameter('sceneDepth', ctx.depth); m.setParameter('noiseTex', noise);
      m.setParameter('fxA', this.a); m.setParameter('fxB', this.b); m.setParameter('fxC', this.c); m.setParameter('fxD', this.d); m.setParameter('fxE', this.e);
      m.setParameter('fxWind', this.wind); m.setParameter('fxCamV', this.camV); m.setParameter('fxRoofA', this.roof[0]); m.setParameter('fxRoofB', this.roof[1]);
      if (name === 'rain' || name === 'veil') m.setParameter('blurTex', ctx.blur);
      if (name === 'steam') m.setParameter('vents', this.ventBuffer as any); if (name === 'smoke') m.setParameter('smokers', this.smokeBuffer as any);
      m.update(); this.mats.push(m);
      const mi = new pc.MeshInstance(mesh, m, new pc.GraphNode(m.name));
      mi.setInstancing(true); mi.instancingCount = 0; mi.cull = false; mi.drawOrder = order;
      return mi;
    };
    this.veil = make('veil', screen, 0);
    this.steam = make('steam', quads, 1);
    this.splash = make('splash', quads, 2);
    this.snow = make('snow', quads, 3);
    this.rain = make('rain', quads, 4);
    this.smoke = make('smoke', quads, 1);
    this.meshInstances = [this.veil, this.steam, this.smoke, this.splash, this.snow, this.rain];
  }

  /** Who smokes near the camera in this frame: `SMOKE.row` vec4 each. Costs nothing while nobody does. */
  setSmokers(data: Float32Array, n: number): void { if (n) upload(this.smokeBuffer, data); this.smoke.instancingCount = n ? Math.ceil((n * SMOKE.quads) / BATCH) : 0; }

  /** The scene depth texture is recreated whenever the render resolution changes. */
  setDepth(depth: pc.Texture): void {
    this.ctx.depth = depth;
    for (const m of this.mats) m.setParameter('sceneDepth', depth);
  }

  /** So is the blurred picture whenever the window changes. */
  setBlur(blur: pc.Texture): void { this.ctx.blur = blur; for (const m of [this.rain, this.veil]) m.material!.setParameter('blurTex', blur); }

  /** Where steam rises: manholes, street grates, rooftop and wall vents. Only the nearest ones are drawn. */
  setVents(p: Vent[]): void { this.vents = p; this.ventClock = 0; }

  update(env: EnvState, dt: number, cam: FxCamera, /** seconds for the visitor, however slowly time goes in the city */ real = dt): void {
    const step = Math.min(Math.max(dt, 0), 0.1), h = (this.time = (this.time + step) % LOOP);
    // how fast the camera moves decides which way streaks lean; ignore teleports
    if (step > 1e-4) {
      const dx = cam.x - this.prev.x, dy = cam.y - this.prev.y, dz = cam.z - this.prev.z;
      const jump = !(Math.hypot(dx, dy, dz) < 6), k = jump ? 1 : 1 - Math.exp(-step * 14);
      [dx, dy, dz].forEach((v, i) => { const t = jump ? 0 : Math.max(-24, Math.min(24, v / step)); this.camV[i]! += (t - this.camV[i]!) * k; });
      this.prev.x = cam.x; this.prev.y = cam.y; this.prev.z = cam.z;
    }
    // Down in the street a breeze is much weaker than the forecast; a gale is not, and it comes in gusts.
    const gale = smoothstep(6, 17, env.wind), gust = 1 + gale * (0.5 * wobble(h * 0.25) + 0.22 * wobble(h + 40)) + 0.12 * wobble(h * 0.125 + 80);
    const wx = Math.cos(env.windDir) * env.wind * gust, wz = Math.sin(env.windDir) * env.wind * gust;
    const onRain = 0.35 + 0.25 * gale, onSnow = 0.24 + 0.52 * gale, rainFall = 7.4 + 2.2 * env.rain, snowFall = 0.95 + 0.55 * gale + 0.3 * env.snow;
    this.wind[0] = wx * onRain; this.wind[1] = wz * onRain; this.wind[2] = wx * onSnow; this.wind[3] = wz * onSnow;
    this.camV[3] = snowFall;
    const carry = (v: Float32Array, x: number, fall: number, z: number) => {
      [x, fall, z, Math.hypot(x, z)].forEach((s, i) => { v[i] = (((v[i]! + s * step) % WRAP) + WRAP) % WRAP; });
    };
    carry(this.c, this.wind[0]!, rainFall, this.wind[1]!); carry(this.d, this.wind[2]!, snowFall, this.wind[3]!);
    this.a[0] = h; this.a[1] = 1 / 46; this.a[2] = 7.5; this.a[3] = rainFall;
    this.b[0] = env.rain; this.b[1] = env.snow; this.b[2] = gale; this.b[3] = 0.018 + 0.98 * smoothstep(13, -11, env.temperature); // on warm days there is hardly any, in autumn wisps, thick clouds only in frost
    this.e[0] = 0.18 + 0.22 * smoothstep(1, 7, env.wind) + 0.75 * gale;
    this.e[1] = 0.004 + 0.012 * gale;
    // light weather only softens the distance, which the renderer's own haze already does; a blizzard hides it
    this.e[2] = 0.0007 * env.rain ** 3 + env.snow * (0.0007 * env.snow ** 2 + 0.009 * gale * gale);

    const n = (mi: pc.MeshInstance, quads: number) => { mi.instancingCount = Math.ceil(quads / BATCH); };
    const r = env.rain > 0.005 ? env.rain : 0, s = env.snow > 0.005 ? env.snow : 0;
    n(this.rain, r * MAX_RAIN * (0.45 + 0.55 * r)); n(this.splash, r * MAX_SPLASH * (0.5 + 0.5 * r)); n(this.snow, s * MAX_SNOW * (0.4 + 0.6 * s));
    this.veil.instancingCount = r + s > 0 || (env.snowCover > 0.1 && env.wind > 8) ? 1 : 0;
    this.pickVents(cam, real);
  }

  destroy(): void { for (const m of this.mats) m.destroy(); this.ventBuffer.destroy(); this.smokeBuffer.destroy(); }

  /** Keep the nearest vents on the GPU, refreshed a few times a second. */
  private pickVents(cam: FxCamera, dt: number): void {
    if ((this.ventClock -= dt) > 0) return;
    this.ventClock = 0.4;
    const near = this.vents.map((v) => ({ v, d: Math.hypot(v[0] - cam.x, v[1] - cam.y, v[2] - cam.z) })).filter((o) => o.d < 135).sort((p, q) => p.d - q.d).slice(0, MAX_VENTS);
    this.ventData.fill(0);
    near.forEach(({ v }, i) => { this.ventData.set([v[0], v[1], v[2], v[3] ?? 1], i * 4); });
    upload(this.ventBuffer, this.ventData);
    this.steam.instancingCount = near.length ? 1 : 0;
  }
}

/** x, y, z and, for the smoke of a kitchen that shows in summer too, 2. */
export type Vent = [number, number, number, number?];
/** Smooth noise in -1..1 that repeats every LOOP seconds of its argument's whole-number multiples. */
function wobble(t: number): number {
  const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f);
  const at = (n: number) => { let x = Math.imul((n % 4096) ^ 0x5bd1e995, 0x2545f491); x ^= x >>> 15; x = Math.imul(x, 0x9e3779b1); x ^= x >>> 13; return ((x >>> 0) / 4294967295) * 2 - 1; };
  return at(i) + (at(i + 1) - at(i)) * u;
}

/** n separate quads: xy = corner (-1 or 1), z = index of the quad. */
function quadMesh(device: pc.GraphicsDevice, n: number): pc.Mesh {
  const p = new Float32Array(n * 12), idx = new Uint16Array(n * 6);
  for (let i = 0; i < n; i++) {
    p.set([-1, -1, i, 1, -1, i, 1, 1, i, -1, 1, i], i * 12);
    idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }
  const m = new pc.Mesh(device);
  m.setPositions(p); m.setIndices(idx); m.update(pc.PRIMITIVE_TRIANGLES);
  return m;
}
