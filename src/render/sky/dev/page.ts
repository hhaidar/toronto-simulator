/** Browser half of the sky test bench: drives SkySystem without an app and draws tone-mapped views, contact sheets, timings and time-lapses. */
import * as pc from 'playcanvas';
import { deriveEnv, sunDirection, type EnvState, type WeatherKind } from '../../../shared/env.ts';
import { bind, kernel, storageTexture } from '../gpu.ts';
import { SKY_WGSL, SkySystem } from '../index.ts';
import type { Recipe } from '../weather.ts';
import meterSrc from './meter.wgsl';
import sliceSrc from './slice.wgsl';
import viewSrc from './view.wgsl';

type Weather = Partial<Omit<EnvState, 'sunDir' | 'moonDir' | 'moonPhase' | 'night'>>;
/** The settled values of src/app/director.ts, with a typical temperature. */
export const KINDS: Record<WeatherKind, Weather> = {
  clear: { cloud: 0.08, wind: 2.2, temperature: 25 }, fair: { cloud: 0.36, fog: 0.02, wind: 3.4, temperature: 23 }, overcast: { cloud: 0.88, storm: 0.16, fog: 0.07, wind: 4.2, temperature: 14 },
  drizzle: { cloud: 0.94, storm: 0.28, rain: 0.26, wet: 0.6, puddle: 0.4, fog: 0.17, wind: 3.6, temperature: 11 },
  rain: { cloud: 0.98, storm: 0.5, rain: 0.66, wet: 1, puddle: 0.85, fog: 0.15, wind: 6, temperature: 10 },
  storm: { cloud: 1, storm: 1, rain: 1, wet: 1, puddle: 0.85, fog: 0.18, wind: 11.5, temperature: 20 }, fog: { cloud: 0.7, storm: 0.08, fog: 0.72, wind: 0.8, temperature: 10 },
  flurries: { cloud: 0.62, storm: 0.1, snow: 0.2, snowCover: 0.5, fog: 0.05, wind: 3.4, temperature: -4 }, snow: { cloud: 0.95, storm: 0.24, snow: 0.6, snowCover: 0.85, fog: 0.18, wind: 4.2, temperature: -6 },
  blizzard: { cloud: 1, storm: 0.6, snow: 1, snowCover: 1, fog: 0.4, wind: 13.5, temperature: -10 },
};

export interface View { w: number; h: number; yaw?: number; pitch?: number; fov?: number; fish?: boolean; scene?: boolean; ev?: number; agx?: boolean; exposure?: number }

let device: pc.GraphicsDevice, sky: SkySystem;
let view: pc.Compute, meter: pc.Compute, meterBuf: pc.StorageBuffer;
const targets = new Map<string, pc.Texture>();
let time = 0;

export function env(kind: WeatherKind, day: number, hour: number, patch: Weather = {}): EnvState {
  const e: EnvState = {
    hour, day, season: 1, time, cloud: 0, storm: 0, rain: 0, snow: 0, wet: 0, puddle: 0, snowCover: 0, fog: 0, wind: 4, windDir: 0.6, flash: 0,
    temperature: 20, sunDir: [0, 1, 0], moonDir: [0, 1, 0], moonPhase: 0, night: 0, ...KINDS[kind], ...patch,
  };
  return deriveEnv(e);
}
/** Hour at which the sun reaches an elevation (degrees) before or after noon. */
export function hourFor(day: number, elev: number, rising: boolean): number {
  let a = rising ? 0.3 : 12.3, b = rising ? 12.3 : 24.3;
  const f = (h: number) => Math.asin(sunDirection(day, h)[1]) * 57.29578 - elev;
  if (f(rising ? b : a) < 0) return 12.3;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if ((f(m) > 0) === rising) b = m; else a = m; }
  return ((a + b) / 2) % 24;
}

const target = (w: number, h: number) => {
  const key = `${w}x${h}`;
  let t = targets.get(key);
  if (!t) targets.set(key, (t = storageTexture(device, 'devView', { w, h, format: pc.PIXELFORMAT_RGBA8 })));
  return t;
};

export async function init(_: object = {}) {
  const canvas = document.getElementById('c') as HTMLCanvasElement;
  device = await pc.createGraphicsDevice(canvas, { deviceTypes: [pc.DEVICETYPE_WEBGPU] } as never) as pc.GraphicsDevice;
  if (!device.isWebGPU) throw new Error('no WebGPU');
  (device as never as { wgpu: GPUDevice }).wgpu.addEventListener('uncapturederror', (ev) => console.error('GPU:', (ev as GPUUncapturedErrorEvent).error.message));
  sky = new SkySystem(device);
  const includes = new Map([['api', SKY_WGSL]]);
  view = kernel(device, 'dev-view', viewSrc, { includes });
  meter = kernel(device, 'dev-meter', meterSrc, { includes });
  meterBuf = new pc.StorageBuffer(device, 17 * 16, pc.BUFFERUSAGE_COPY_SRC | pc.BUFFERUSAGE_COPY_DST);
  (window as never as { sky: SkySystem }).sky = sky;
}
export const system = () => sky;
/** Start again with a new system, for repeatable sequences. */
export function fresh(): SkySystem { sky.destroy(); time = 0; sky = new SkySystem(device); return sky; }
export const gpu = () => device;

export function frame(e: EnvState, dt = 1 / 60, camY = 1.7) {
  time += dt; e.time = time;
  sky.update(e, dt, camY);
  device.frameStart();
  for (const p of sky.passes) p.render();
  device.frameEnd();
}
export const idle = () => (device as never as { wgpu: GPUDevice }).wgpu.queue.onSubmittedWorkDone();
export async function settle(e: EnvState, n = 44) {
  for (let i = 0; i < n; i++) { frame(e); if (i % 8 === 7) { await idle(); await new Promise((r) => setTimeout(r)); } }
  await idle();
}

/** Log-average luminance of the dome plus radiance samples along directions. */
export async function measure(dirs: number[][] = []): Promise<{ avg: number; max: number; d: number[][] }> {
  const u = new Float32Array(64);
  dirs.forEach((d, i) => u.set(d, i * 4));
  bind(meter, { skyMap: sky.map, o: meterBuf, 'dirs[0]': u }).setupDispatch(1, 1, 1);
  device.frameStart(); device.computeDispatch([meter], 'meter'); device.frameEnd();
  const r = await meterBuf.read(0, 17 * 16, new Float32Array(68) as never, true) as Float32Array;
  return { avg: r[0]!, max: r[1]!, d: dirs.map((_, i) => Array.from(r.slice(4 + i * 4, 8 + i * 4))) };
}

export function autoExposure(avg: number): number {
  const x = Math.log10(Math.max(avg, 1e-4)), t = Math.min(1, Math.max(0, (x + 2.6) / 2.4));
  return (0.085 + 0.13 * t * t * (3 - 2 * t)) / avg;
}

export async function render(e: EnvState, v: View): Promise<ImageData> {
  const t = target(v.w, v.h), yaw = v.yaw ?? 0, pitch = v.pitch ?? 0.2;
  const f = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)], r = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up = [r[1]! * f[2]! - r[2]! * f[1]!, r[2]! * f[0]! - r[0]! * f[2]!, r[0]! * f[1]! - r[1]! * f[0]!];
  const cam = new Float32Array(44);
  cam.set(r, 0); cam.set(up, 4); cam[7] = v.scene === false ? 0 : 1; cam.set(f, 8);
  const exposure = v.exposure ?? autoExposure((await measure()).avg) * Math.pow(2, v.ev ?? 0);
  cam.set([Math.tan(((v.fov ?? 60) * Math.PI) / 360), v.fish ? 1 : 0, exposure, v.agx === false ? 0 : 1], 12);
  cam.set([Math.cos(yaw), 0, -Math.sin(yaw)], 16); cam.set([0, 1, 0], 20); cam.set([Math.sin(yaw), 0, Math.cos(yaw)], 24); cam.set(e.sunDir, 28);
  cam.set([...e.moonDir, e.snowCover], 32); cam.set(sky.sunColor, 36); cam.set(sky.moonColor, 40);
  bind(view, { 'cam[0]': cam, 'skyDisc[0]': sky.discData, skyMap: sky.map, sh: sky.sh, outTex: t }).setupDispatch(Math.ceil(v.w / 8), Math.ceil(v.h / 8), 1);
  device.frameStart(); device.computeDispatch([view], 'view'); device.frameEnd();
  const px = await t.read(0, 0, v.w, v.h, { immediate: true } as never) as Uint8Array;
  return new ImageData(new Uint8ClampedArray(px.buffer as ArrayBuffer, px.byteOffset, v.w * v.h * 4), v.w, v.h);
}

export interface Cell { img: ImageData; x: number; y: number }
export async function png(w: number, h: number, cells: Cell[], labels: { x: number; y: number; t: string }[] = [], bg = '#222'): Promise<string> {
  const c = new OffscreenCanvas(w, h), g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  for (const k of cells) g.putImageData(k.img, k.x, k.y);
  g.font = '12px sans-serif'; g.textBaseline = 'top';
  for (const l of labels) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(l.x, l.y, g.measureText(l.t).width + 6, 15); g.fillStyle = '#fff'; g.fillText(l.t, l.x + 3, l.y + 2); }
  const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
  let s = '';
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s);
}

export async function slice(name: string, o: { size?: number; tiles?: number; z?: number; mask?: number[]; gain?: number; bias?: number }): Promise<ImageData> {
  const t = (sky as never as { tex: Record<string, pc.Texture> }).tex[name]!, n = o.size ?? 512, out = target(n, n);
  const k = bind(kernel(device, 'slice', sliceSrc, { includes: new Map(), defines: t.volume ? { VOL: '' } : {} }), {
    src: t, outTex: out, 'S[0]': new Float32Array([o.tiles ?? 1, o.z ?? 0.5, o.gain ?? 1, o.bias ?? 0, ...(o.mask ?? [1, 0, 0, 0])]) });
  k.setupDispatch(n / 8, n / 8, 1);
  device.frameStart(); device.computeDispatch([k], 'slice'); device.frameEnd();
  const px = await out.read(0, 0, n, n, { immediate: true } as never) as Uint8Array;
  return new ImageData(new Uint8ClampedArray(px.buffer as ArrayBuffer, px.byteOffset, n * n * 4), n, n);
}
export async function readTexture(name: string): Promise<{ w: number; h: number; data: Float32Array | Uint8Array | Uint16Array }> {
  const t = (sky as never as { tex: Record<string, pc.Texture> }).tex[name] ?? sky.map;
  return { w: t.width, h: t.height, data: await t.read(0, 0, t.width, t.height, { immediate: true } as never) as Uint16Array };
}
export function halfToFloat(h: number): number {
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023;
  return e === 0 ? s * m * 2 ** -24 : e === 31 ? (m ? NaN : s * Infinity) : s * (1 + m / 1024) * 2 ** (e - 15);
}
export const yawTo = (d: readonly number[], off = 0) => Math.atan2(-d[0]!, -d[2]!) + off;
export type { Recipe };
