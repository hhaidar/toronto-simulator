/** Per-frame constants shared by every shader through one read-only storage buffer called `frame`. */
import * as pc from 'playcanvas';
import { TEX_LAYERS } from '../core/materials.ts';
import { LAND as BOX } from '../shared/land-box.ts';
import { FADE, LEVEL_ROOM, levelWords } from '../shared/level.ts';
import { LAND_CELL, LAND_COLS, LAND_ROWS, landPlanes } from '../shared/rise.ts';
import { LAND_FINE } from '../shared/sheets.ts';
import { registerChunk, storage } from './gpu.ts';

const TEXN = TEX_LAYERS.length;
const FIELDS: [string, string][] = [
  ['viewProj', 'mat4x4f'], // jittered, reversed Z
  ['invViewProj', 'mat4x4f'], // inverse of the above
  ['viewProjU', 'mat4x4f'], // un-jittered
  ['prevViewProjU', 'mat4x4f'], // un-jittered, last frame
  ['shadowVP0', 'mat4x4f'],
  ['shadowVP1', 'mat4x4f'],
  ['camPos', 'vec4f'], // xyz, time (s); on the flat world, like all positions
  ['eye', 'vec4f'], ['prevEye', 'vec4f'], // where the camera really is: the height of the land under it added, in this frame and in the last one
  ['prevCamPos', 'vec4f'], // xyz, dt (s)
  ['camFwd', 'vec4f'], // xyz, tan(fovY/2)
  ['camRight', 'vec4f'], // xyz, aspect
  ['camUp', 'vec4f'], // xyz, near
  ['res', 'vec4f'], // render width, height, 1/w, 1/h
  ['outRes', 'vec4f'], // display width, height, 1/w, 1/h
  ['jitter', 'vec4f'], // current uv jitter xy, previous uv jitter xy
  ['sunDir', 'vec4f'], // to sun, night 0..1
  ['sunCol', 'vec4f'], // direct sun radiance scale, cos(angular radius)
  ['moonDir', 'vec4f'], // to moon, phase
  ['moonCol', 'vec4f'],
  ['keyDir', 'vec4f'], // whichever of sun/moon casts shadows, tan(angular radius)
  ['keyCol', 'vec4f'], // rgb, 1 if sun
  ['wx0', 'vec4f'], // rain, snow, wet, puddle
  ['wx1', 'vec4f'], // snowCover, fog, wind m/s, wind dir (rad)
  ['wx2', 'vec4f'], // flash, temperature, cloud, storm
  ['blow', 'vec4f'], // metres the wind has gone since the start, now and in the last frame (whatever flutters takes its pace from this: time * speed would race on with every change of the wind); speed and direction in the last frame
  ['misc', 'vec4f'], // density of the haze (1 on a usual day), hour, season, day
  ['fine', 'vec4f'], // within these borders (x and z, from and to) shadows are known finely, on a joined map (tall-window.ts)
  ['shadowInfo', 'vec4f'], // cascade0 radius, cascade1 radius, texel0, texel1 (world m)
  ['count', 'vec4u'], // frame index, feature flags, dynamic light count, static light count
  ['amb', 'vec4f'], // mean sky radiance (GPU-written each frame from the sky SH), w = auto exposure
  ['ambUp', 'vec4f'], // irradiance / PI on an upward surface under open sky (GPU-written)
  ['texInfo', `array<vec4f, ${TEXN}>`], // per photographic layer: linear mean albedo rgb, metres per repeat
  ['land', `array<vec4f, ${landPlanes.length / 4}>`], // the land in flat triangles (landPlanes in shared/rise.ts)
  ...(LAND_FINE ? [['level', `array<vec4f, ${LEVEL_ROOM}>`] as [string, string]] : []), // large buildings that stand level (shared/level.ts)
];

export const RT_FLAG = { Reflections: 1, Shadows: 2, Gi: 4, Volumetrics: 8, Phone60: 16 } as const;

const offsets = new Map<string, number>();
let words = 0;
for (const [n, t] of FIELDS) { offsets.set(n, words); words += t === 'mat4x4f' ? 16 : n === 'land' ? landPlanes.length : n === 'level' ? levelWords.length : t.startsWith('array') ? TEXN * 4 : 4; }

/** Where the land begins. Only the level buildings come after it, and both are written once. */
const LAND = offsets.get('land')!;

const STRUCT = `
struct Frame {
${FIELDS.map(([n, t]) => `  ${n}: ${t},`).join('\n')}
}
`;
const real = (v: number) => v.toFixed(4);
const PLAIN_WGSL = `/** A place of the flat world as the matrices of the camera want it: frame.viewProj * onLand(w). */
fn raised(p: vec3f) -> f32 { return rise(p.xz); }
fn onLand(p: vec3f) -> vec4f { return vec4f(p.x, p.y + rise(p.xz), p.z, 1.0); }
/** What the inverse matrix gives back, on the flat world again. */
fn offLand(p: vec3f) -> vec3f { return vec3f(p.x, p.y - rise(p.xz), p.z); }
/** For a place that is lifted already: by how much, and in yz the slope there. */
fn landUnder(p: vec3f) -> vec3f { return riseWithSlope(p.xz); }
`;
/** The same with large buildings that stand level: shared/level.ts says how. */
const LEVEL_WGSL = `fn cellOf(p: vec2f) -> vec4f {
  let g = clamp((p - vec2f(${real(BOX.minX)}, ${real(BOX.minZ)})) * ${1 / LAND_CELL}, vec2f(0.0), vec2f(${real(LAND_COLS - 1)}, ${real(LAND_ROWS - 1)})); let i = min(vec2u(g), vec2u(${LAND_COLS - 2}u, ${LAND_ROWS - 2}u)); let f = g - vec2f(i);
  let c = frame.land[(i.y * ${LAND_COLS - 1}u + i.x) * 2u + u32(f.x > f.y)]; return vec4f(c.x + c.y * f.x + c.z * f.y, c.yz * ${1 / LAND_CELL}, c.w);
}
/** Which building with a height of its own stands here, of those in a cell: the place of its entry in frame.level, or 0. */
fn levelAt(p: vec2f, first: u32) -> u32 {
  var at = first; for (var guard = 0u; at != 0u && guard < 16u; guard++) {
    let head = frame.level[at]; let w = u32(head.x); let n = w % 256u; var turns = i32(w / 256u) - 8;
    for (var k = 0u; k < n; k++) { let e = frame.level[at + 2u + k]; if ((e.y <= p.y) != (e.w <= p.y) && e.x + (p.y - e.y) / (e.w - e.y) * (e.z - e.x) > p.x) { turns += select(-1, 1, e.w > e.y); } }
    if (turns != 0) { return at; } at = u32(head.w);
  }
  return 0u;
}
/** What a place of the flat world is lifted by: the height of the land, or above its doors that of a large building which stands level. \`liftAt\` of shared/rise.ts. */
fn raised(p: vec3f) -> f32 {
  let c = cellOf(p.xz); if (c.w == 0.0) { return c.x; } let at = levelAt(p.xz, u32(c.w)); if (at == 0u) { return c.x; }
  let a = frame.level[at]; let z = frame.level[at + 1u]; return c.x + (a.y - c.x) * clamp(min((p.y - z.x) / (z.y - z.x), (a.z + ${real(FADE)} - p.y) * ${1 / FADE}), 0.0, 1.0);
}
/** A place of the flat world as the matrices of the camera want it: frame.viewProj * onLand(w). */
fn onLand(p: vec3f) -> vec4f { return vec4f(p.x, p.y + raised(p), p.z, 1.0); }
/** For a place that is lifted already: by how much, and in yz the slope there. */
fn landUnder(p: vec3f) -> vec3f {
  let c = cellOf(p.xz); if (c.w == 0.0) { return c.xyz; } let at = levelAt(p.xz, u32(c.w)); if (at == 0u) { return c.xyz; }
  let a = frame.level[at]; let z = frame.level[at + 1u]; let d = a.y - c.x; let t = p.y - c.x; if (t <= z.x) { return c.xyz; }
  let low = z.x + (t - z.x) / (1.0 + d / (z.y - z.x)); if (low < z.y) { return vec3f(p.y - low, c.yz * (1.0 - (low - z.x) / (z.y - z.x))); }
  if (t - d <= a.z) { return vec3f(a.y, 0.0, 0.0); } let high = a.z + (t - d - a.z) / (1.0 - d * ${1 / FADE}); if (high < a.z + ${real(FADE)}) { return vec3f(p.y - high, c.yz * ((high - a.z) * ${1 / FADE})); } return c.xyz;
}
/** What the inverse matrix gives back, on the flat world again. */
fn offLand(p: vec3f) -> vec3f { return vec3f(p.x, p.y - landUnder(p).x, p.z); }
`;
export const FRAME_WGSL = `${STRUCT}var<storage, read> frame: Frame;
/** Height of the land at a place, metres: \`riseAt\` of shared/rise.ts. The whole city is laid out, lit and traced on a flat world; the land comes in on the way to the screen only. */
fn rise(p: vec2f) -> f32 {
  let g = clamp((p - vec2f(${real(BOX.minX)}, ${real(BOX.minZ)})) * ${1 / LAND_CELL}, vec2f(0.0), vec2f(${real(LAND_COLS - 1)}, ${real(LAND_ROWS - 1)})); let i = min(vec2u(g), vec2u(${LAND_COLS - 2}u, ${LAND_ROWS - 2}u)); let f = g - vec2f(i);
  let c = frame.land[(i.y * ${LAND_COLS - 1}u + i.x) * 2u + u32(f.x > f.y)]; return c.x + c.y * f.x + c.z * f.y;
}
/** Height of the land and, in yz, its slope towards east and south, metres per metre. For whoever needs it all around one place: the land runs straight there. */
fn riseWithSlope(p: vec2f) -> vec3f {
  let g = clamp((p - vec2f(${real(BOX.minX)}, ${real(BOX.minZ)})) * ${1 / LAND_CELL}, vec2f(0.0), vec2f(${real(LAND_COLS - 1)}, ${real(LAND_ROWS - 1)})); let i = min(vec2u(g), vec2u(${LAND_COLS - 2}u, ${LAND_ROWS - 2}u)); let f = g - vec2f(i);
  let c = frame.land[(i.y * ${LAND_COLS - 1}u + i.x) * 2u + u32(f.x > f.y)]; return vec3f(c.x + c.y * f.x + c.z * f.y, c.yz * ${1 / LAND_CELL});
}
${LAND_FINE ? LEVEL_WGSL : PLAIN_WGSL}/** The way the wind blows most of the time. Gusts run through the city along this one: far from the middle a line that turned with the wind would sweep past in no time. */
const WIND_WAY = vec2f(0.8253, -0.5646);
/** The picture is drawn smaller than it is shown and put together from several frames. Detail for the size shown: footprints times this. */
fn finer() -> f32 { return frame.res.x * frame.outRes.z; }
`;
registerChunk('frame', FRAME_WGSL);
registerChunk('frame_rw', `${STRUCT}var<storage, read_write> frameRW: Frame;
`);
registerChunk('texinfo', TEX_LAYERS.map((n, i) => `const T_${n}: u32 = ${i}u;`).join('\n'));

export class FrameData {
  readonly f = new Float32Array(words);
  readonly u = new Uint32Array(this.f.buffer);
  readonly buffer: pc.StorageBuffer;
  constructor(device: pc.GraphicsDevice) { this.buffer = storage(device, words * 4); this.land(); }
  /** Takes over the heights of the land. */
  land(): void { this.f.set(landPlanes, LAND); if (LAND_FINE) this.f.set(levelWords, LAND + landPlanes.length); this.buffer.write(LAND * 4, this.f, LAND, words - LAND); }
  mat(name: string, m: ArrayLike<number>): void { this.f.set(m as any, offsets.get(name)!); }
  vec(name: string, x: number, y = 0, z = 0, w = 0): void {
    const o = offsets.get(name)!;
    this.f[o] = x; this.f[o + 1] = y; this.f[o + 2] = z; this.f[o + 3] = w;
  }
  uvec(name: string, x: number, y = 0, z = 0, w = 0): void {
    const o = offsets.get(name)!;
    this.u[o] = x; this.u[o + 1] = y; this.u[o + 2] = z; this.u[o + 3] = w;
  }
  texInfo(layer: number, mean: ArrayLike<number>, metres: number): void {
    const o = offsets.get('texInfo')! + layer * 4;
    this.f[o] = mean[0]!; this.f[o + 1] = mean[1]!; this.f[o + 2] = mean[2]!; this.f[o + 3] = metres;
  }
  copyMat(dst: string, src: string): void { const s = offsets.get(src)!; this.f.copyWithin(offsets.get(dst)!, s, s + 16); }
  /** Everything but the land, which is large and stays. */
  commit(): void { this.buffer.write(0, this.f, 0, LAND); }
}
