/**
 * Browser half of tools/people/view.ts: a small raw-WebGPU renderer that draws the shipped files the way the game will
 * (storage buffer of 3x4 matrices, looked up per vertex by clip offset + frame + joint; alpha cut-out; no normal maps).
 */
import { loadPeople, socketGrip, type PeopleAssets, type PersonModel } from '../../src/world/people-assets.ts';
import { stage, thing } from './stage.ts';

export interface Actor { person: number; clip: string; /** phase 0..1 */ phase: number; lod?: number; x?: number; z?: number; y?: number; yaw?: number; /** 'umbrella', 'axes', 'helmet' or 'glass', optionally '@socket' (default rightHand); several with commas between */ prop?: string }
export interface Tile { x: number; y: number; w: number; h: number; eye: number[]; at: number[]; fov: number; actors: Actor[]; label?: string; mode?: 'lit' | 'normals' | 'uv' | 'albedo' | 'wire' | 'bones'; /** back-face culling, on by default as in the game */ cull?: boolean; ground?: boolean; /** scroll of the ground, metres */ scroll?: number; /** furniture or bicycle that belongs to the clip of every actor */ stage?: boolean; ortho?: number }

const SHADER = /* wgsl */ `
struct View { vp: mat4x4f, light: mat4x4f, eye: vec4f, sun: vec4f, misc: vec4f };
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var smp: sampler;
@group(0) @binding(2) var shadowTex: texture_depth_2d;
@group(0) @binding(3) var shadowSmp: sampler_comparison;
@group(1) @binding(0) var<storage, read> mats: array<vec4f>;
@group(1) @binding(1) var color: texture_2d<f32>;
struct VIn { @location(0) pos: vec3f, @location(1) nrm: vec3f, @location(2) uv: vec2f, @location(3) joints: vec4u, @location(4) weights: vec4f,
  @location(5) place: vec4f /* x,y,z,yaw */, @location(6) frame: vec4f /* first matrix row a, b, blend, _ */ };
struct VOut { @builtin(position) clip: vec4f, @location(0) world: vec3f, @location(1) nrm: vec3f, @location(2) uv: vec2f, @location(3) bone: vec3f };
fn skin(v: VIn, p: vec4f, base: u32) -> vec3f {
  var o = vec3f(0);
  for (var k = 0u; k < 4u; k++) {
    let r = base + v.joints[k] * 3u;
    o += v.weights[k] * vec3f(dot(mats[r], p), dot(mats[r + 1u], p), dot(mats[r + 2u], p));
  }
  return o;
}
fn hue(i: u32) -> vec3f { let h = fract(f32(i) * 0.61803398875); return clamp(abs(fract(h + vec3f(0, 0.667, 0.333)) * 6 - 3) - 1, vec3f(0), vec3f(1)); }
@vertex fn vs(v: VIn) -> VOut {
  let a = u32(v.frame.x); let b = u32(v.frame.y);
  let p = mix(skin(v, vec4f(v.pos, 1), a), skin(v, vec4f(v.pos, 1), b), v.frame.z);
  let n = mix(skin(v, vec4f(v.nrm, 0), a), skin(v, vec4f(v.nrm, 0), b), v.frame.z);
  let c = cos(v.place.w); let s = sin(v.place.w);
  var o: VOut;
  o.world = vec3f(c * p.x + s * p.z, p.y, -s * p.x + c * p.z) + v.place.xyz;
  o.nrm = vec3f(c * n.x + s * n.z, n.y, -s * n.x + c * n.z);
  o.uv = v.uv;
  o.bone = hue(v.joints.x) * v.weights.x + hue(v.joints.y) * v.weights.y + hue(v.joints.z) * v.weights.z + hue(v.joints.w) * v.weights.w;
  o.clip = view.vp * vec4f(o.world, 1);
  return o;
}
fn sunlit(w: vec3f, n: vec3f) -> f32 {
  let q = view.light * vec4f(w + n * 0.012, 1);
  let uv = q.xy * vec2f(0.5, -0.5) + 0.5;
  var s = 0.0;
  for (var y = -1.5; y < 2; y += 1) { for (var x = -1.5; x < 2; x += 1) { s += textureSampleCompareLevel(shadowTex, shadowSmp, uv + vec2f(x, y) / 2048.0, q.z - 0.0004); } }
  return s / 16.0;
}
fn tone(c: vec3f) -> vec3f { let x = c * 0.45; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0), vec3f(1)); } // linear; the target encodes sRGB
fn shade(albedo: vec3f, n: vec3f, w: vec3f) -> vec3f {
  let sun = max(dot(n, view.sun.xyz), 0) * sunlit(w, n);
  let sky = mix(vec3f(0.42, 0.39, 0.36), vec3f(0.80, 0.90, 1.05), n.y * 0.5 + 0.5);
  let v = normalize(view.eye.xyz - w);
  let rim = pow(1 - max(dot(n, v), 0), 4) * 0.06;
  let h = normalize(v + view.sun.xyz);
  let gloss = 0.04 * pow(max(dot(n, h), 0), 24) * 3 * sun;
  return tone(albedo * (sun * vec3f(2.7, 2.55, 2.35) + sky * 0.95) + rim * sky + gloss);
}
@fragment fn fs(i: VOut, @builtin(front_facing) front: bool) -> @location(0) vec4f {
  let t = textureSample(color, smp, i.uv);
  if (t.a < 0.5) { discard; }
  var n = normalize(i.nrm); if (!front) { n = -n; }
  if (view.misc.x == 1) { return vec4f(pow(n * 0.5 + 0.5, vec3f(2.2)), 1); }
  if (view.misc.x == 2) { let k = floor(i.uv * 32); return vec4f(select(vec3f(0.2), vec3f(0.9), (k.x + k.y) % 2 == 0) * vec3f(i.uv, 0.6), 1); }
  if (view.misc.x == 3) { return vec4f(t.rgb, 1); }
  if (view.misc.x == 5) { return vec4f(shade(i.bone * 0.8, n, i.world), 1); }
  return vec4f(shade(t.rgb, n, i.world), 1);
}
@fragment fn fsShadow(i: VOut) { if (textureSample(color, smp, i.uv).a < 0.5) { discard; } }
struct GOut { @builtin(position) clip: vec4f, @location(0) world: vec3f };
@vertex fn vsGround(@builtin(vertex_index) i: u32) -> GOut {
  var o: GOut; let p = vec2f(f32(i & 1u), f32(i >> 1u)) * 2 - 1;
  o.world = vec3f(p.x * 40, 0, p.y * 40); o.clip = view.vp * vec4f(o.world, 1); return o;
}
@fragment fn fsGround(i: GOut) -> @location(0) vec4f {
  let g = vec2f(i.world.x, i.world.z + view.misc.y); let f = fwidth(g);
  let l = 1 - min(abs(fract(g + 0.5) - 0.5) / f, vec2f(1)); let q = 1 - min(abs(fract(g * 10 + 0.5) - 0.5) / (f * 10), vec2f(1));
  let line = max(max(l.x, l.y) * 0.5, max(q.x, q.y) * 0.16);
  return vec4f(shade(vec3f(0.26, 0.26, 0.265) * (1 - line), vec3f(0, 1, 0), i.world), 1);
}
struct POut { @builtin(position) clip: vec4f, @location(0) world: vec3f, @location(1) nrm: vec3f, @location(2) col: vec3f };
@vertex fn vsProp(@location(0) p: vec3f, @location(1) n: vec3f, @location(2) c: vec3f) -> POut { return POut(view.vp * vec4f(p, 1), p, n, c); }
@fragment fn fsProp(i: POut, @builtin(front_facing) f: bool) -> @location(0) vec4f { let n = normalize(i.nrm); return vec4f(shade(i.col, select(-n, n, f), i.world), 1); }
`;

/** Umbrella and shopping bag used to check the sockets: [position, normal, colour] triangles in prop space (origin at the grip, +Y up). */
export function propMesh(kind: string, lod = 0): number[] {
  const out: number[] = [], tri = (a: number[], b: number[], c: number[], col: number[]) => { const u = a.map((x, i) => b[i]! - x), v = a.map((x, i) => c[i]! - x), n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!]; for (const p of [a, b, c]) out.push(...p, ...n, ...col); };
  const tube = (r: number, y0: number, y1: number, col: number[], cz = 0) => { for (let i = 0; i < 8; i++) { const p = (k: number, y: number) => [Math.cos((k / 8) * 6.2832) * r, y, Math.sin((k / 8) * 6.2832) * r + cz]; tri(p(i, y0), p(i, y1), p(i + 1, y1), col); tri(p(i, y0), p(i + 1, y1), p(i + 1, y0), col); } };
  const box = (lo: number[], hi: number[], col: number[]) => { const c = (i: number) => [i & 1 ? hi[0]! : lo[0]!, i & 2 ? hi[1]! : lo[1]!, i & 4 ? hi[2]! : lo[2]!]; for (const f of [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]) { tri(c(f[0]!), c(f[1]!), c(f[2]!), col); tri(c(f[0]!), c(f[2]!), c(f[3]!), col); } };
  if (kind === 'umbrella') {
    tube(0.014, -0.07, 0.07, [0.02, 0.02, 0.02]); tube(0.006, 0.07, 0.82, [0.3, 0.3, 0.32]);
    for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) { const p = (a: number, t: number) => [Math.sin(t * 1.15) * 0.56 * Math.cos((a / 8) * 6.2832), 0.82 - (1 - Math.cos(t * 1.15)) * 0.42, Math.sin(t * 1.15) * 0.56 * Math.sin((a / 8) * 6.2832)]; tri(p(i, k / 4), p(i + 1, (k + 1) / 4), p(i, (k + 1) / 4), [0.03, 0.05, 0.09]); tri(p(i, k / 4), p(i + 1, k / 4), p(i + 1, (k + 1) / 4), [0.03, 0.05, 0.09]); }
  } else if (kind === 'axes') { box([0, 0, 0], [0.15, 0.008, 0.008], [0.9, 0.05, 0.05]); box([0, 0, 0], [0.008, 0.15, 0.008], [0.05, 0.8, 0.05]); box([0, 0, -0.15], [0.008, 0.008, 0], [0.05, 0.1, 0.9]); }
  else return thing(kind, lod);
  return out;
}

type M4 = number[];
const mulM = (a: M4, b: M4): M4 => { const o = new Array<number>(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r]! += a[k * 4 + r]! * b[c * 4 + k]!; return o; };
function look(eye: number[], at: number[]): M4 {
  const n = (v: number[]) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const x3 = (a: number[], b: number[]) => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
  const z = n([eye[0]! - at[0]!, eye[1]! - at[1]!, eye[2]! - at[2]!]), x = n(x3(Math.abs(z[1]!) > 0.999 ? [0, 0, -1] : [0, 1, 0], z)), y = x3(z, x);
  const d = (a: number[]) => -(a[0]! * eye[0]! + a[1]! * eye[1]! + a[2]! * eye[2]!);
  return [x[0]!, y[0]!, z[0]!, 0, x[1]!, y[1]!, z[1]!, 0, x[2]!, y[2]!, z[2]!, 0, d(x), d(y), d(z), 1];
}
const persp = (fov: number, asp: number, n: number, f: number): M4 => { const t = 1 / Math.tan((fov * Math.PI) / 360); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, f / (n - f), -1, 0, 0, (n * f) / (n - f), 0]; };
const ortho = (r: number, t: number, n: number, f: number): M4 => [1 / r, 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, 1 / (n - f), 0, 0, 0, n / (n - f), 1];

export interface Gpu { device: GPUDevice; assets: PeopleAssets; draw(tiles: Tile[], width: number, height: number): Promise<void> }

export async function start(canvas: HTMLCanvasElement, base: string): Promise<Gpu> {
  const assets = await loadPeople(base);
  const adapter = (await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }))!;
  const device = await adapter.requestDevice({ requiredLimits: { maxStorageBufferBindingSize: adapter.limits.maxStorageBufferBindingSize, maxBufferSize: adapter.limits.maxBufferSize } });
  device.addEventListener('uncapturederror', (e) => console.error((e as GPUUncapturedErrorEvent).error.message));
  const ctx = canvas.getContext('webgpu')!, plain = navigator.gpu.getPreferredCanvasFormat(), format = `${plain}-srgb` as GPUTextureFormat;
  ctx.configure({ device, format: plain, viewFormats: [format], alphaMode: 'opaque' });
  const mod = device.createShaderModule({ code: SHADER });

  const buf = (data: ArrayBufferView, usage: number) => { const b = device.createBuffer({ size: Math.max(16, (data.byteLength + 3) & ~3), usage: usage | GPUBufferUsage.COPY_DST }); device.queue.writeBuffer(b, 0, data as Uint8Array<ArrayBuffer>); return b; };
  // --- colour images with a plain box-filtered mip chain
  const blit = device.createShaderModule({ code: `@group(0) @binding(0) var t: texture_2d<f32>; @group(0) @binding(1) var s: sampler;
    struct O { @builtin(position) p: vec4f, @location(0) uv: vec2f }; @vertex fn v(@builtin(vertex_index) i: u32) -> O { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return O(vec4f(q * vec2f(2, -2) + vec2f(-1, 1), 0, 1), q); }
    @fragment fn f(i: O) -> @location(0) vec4f { return textureSampleLevel(t, s, i.uv, 0); }` });
  const linear = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const blitPipe = device.createRenderPipeline({ layout: 'auto', vertex: { module: blit }, fragment: { module: blit, targets: [{ format: 'rgba8unorm-srgb' }] } });
  const loadTex = async (url: string) => {
    const bmp = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const levels = 1 + Math.floor(Math.log2(Math.max(bmp.width, bmp.height)));
    const tex = device.createTexture({ size: [bmp.width, bmp.height], format: 'rgba8unorm-srgb', mipLevelCount: levels, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
    device.queue.copyExternalImageToTexture({ source: bmp }, { texture: tex, premultipliedAlpha: false }, [bmp.width, bmp.height]);
    const enc = device.createCommandEncoder();
    for (let l = 1; l < levels; l++) {
      const pass = enc.beginRenderPass({ colorAttachments: [{ view: tex.createView({ baseMipLevel: l, mipLevelCount: 1 }), loadOp: 'clear', storeOp: 'store' }] });
      pass.setPipeline(blitPipe);
      pass.setBindGroup(0, device.createBindGroup({ layout: blitPipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: tex.createView({ baseMipLevel: l - 1, mipLevelCount: 1 }) }, { binding: 1, resource: linear }] }));
      pass.draw(3); pass.end();
    }
    device.queue.submit([enc.finish()]);
    return tex;
  };

  const viewLayout = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: 3, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: 176 } }, { binding: 1, visibility: 2, sampler: {} },
    { binding: 2, visibility: 2, texture: { sampleType: 'depth' } }, { binding: 3, visibility: 2, sampler: { type: 'comparison' } }] });
  const personLayout = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: 1, buffer: { type: 'read-only-storage' } }, { binding: 1, visibility: 2, texture: {} }] });
  const layout = device.createPipelineLayout({ bindGroupLayouts: [viewLayout, personLayout] }), groundLayout = device.createPipelineLayout({ bindGroupLayouts: [viewLayout] });
  const buffers: GPUVertexBufferLayout[] = [
    { arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] }, { arrayStride: 12, attributes: [{ shaderLocation: 1, offset: 0, format: 'float32x3' }] },
    { arrayStride: 8, attributes: [{ shaderLocation: 2, offset: 0, format: 'float32x2' }] }, { arrayStride: 4, attributes: [{ shaderLocation: 3, offset: 0, format: 'uint8x4' }] },
    { arrayStride: 4, attributes: [{ shaderLocation: 4, offset: 0, format: 'unorm8x4' }] },
    { arrayStride: 32, stepMode: 'instance', attributes: [{ shaderLocation: 5, offset: 0, format: 'float32x4' }, { shaderLocation: 6, offset: 16, format: 'float32x4' }] }];
  const depth = (o: Partial<GPUDepthStencilState> = {}): GPUDepthStencilState => ({ format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', ...o });
  const targets = [{ format }], ms = { count: 4 };
  const main = device.createRenderPipeline({ layout, vertex: { module: mod, entryPoint: 'vs', buffers }, fragment: { module: mod, entryPoint: 'fs', targets }, depthStencil: depth(), multisample: { count: 4 } });
  const culled = device.createRenderPipeline({ layout, vertex: { module: mod, entryPoint: 'vs', buffers }, primitive: { cullMode: 'back' }, fragment: { module: mod, entryPoint: 'fs', targets }, depthStencil: depth(), multisample: { count: 4 } });
  const wire = device.createRenderPipeline({ layout, vertex: { module: mod, entryPoint: 'vs', buffers }, primitive: { topology: 'line-list' }, fragment: { module: mod, entryPoint: 'fs', targets }, depthStencil: depth(), multisample: ms });
  const shadowPipe = device.createRenderPipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [viewLayout, personLayout] }), vertex: { module: mod, entryPoint: 'vs', buffers }, fragment: { module: mod, entryPoint: 'fsShadow', targets: [] }, depthStencil: depth() });
  const ground = device.createRenderPipeline({ layout: groundLayout, vertex: { module: mod, entryPoint: 'vsGround' }, primitive: { topology: 'triangle-strip' }, fragment: { module: mod, entryPoint: 'fsGround', targets }, depthStencil: depth(), multisample: ms });

  const propPipe = device.createRenderPipeline({ layout: groundLayout, vertex: { module: mod, entryPoint: 'vsProp', buffers: [{ arrayStride: 36, attributes: [0, 12, 24].map((offset, shaderLocation) => ({ shaderLocation, offset, format: 'float32x3' as const })) }] }, fragment: { module: mod, entryPoint: 'fsProp', targets }, depthStencil: depth(), multisample: ms });
  const placed = (a: Actor, tris: number[]): Float32Array => { const c = Math.cos(a.yaw ?? 0), s = Math.sin(a.yaw ?? 0), o = Float32Array.from(tris); for (let i = 0; i < o.length; i += 9) for (const [k, w] of [[0, 1], [3, 0]] as const) { const x = o[i + k]!, z = o[i + k + 2]!; o[i + k] = c * x + s * z + (a.x ?? 0) * w; o[i + k + 1]! += (a.y ?? 0) * w; o[i + k + 2] = -s * x + c * z + (a.z ?? 0) * w; } return o; };
  /** A prop held or worn by an actor: instance · bone matrix · grip, exactly what the game does. */
  const held = (a: Actor, prop: string): Float32Array | null => {
    const p = assets.people[a.person]!, c = assets.clips.findIndex((q) => q.name === a.clip), n = assets.clips[c]!.frames, [kind, socket = 'rightHand'] = prop.split('@') as [string, string?];
    if (!socketGrip(p, socket)) return null;
    const o = ((p.clipOffset[c]! + (Math.floor((((a.phase % 1) + 1) % 1) * n) % n)) * assets.bones + assets.sockets[socket]!) * 12, B = p.matrices.subarray(o, o + 12), G = socketGrip(p, socket)!, cy = Math.cos(a.yaw ?? 0), sy = Math.sin(a.yaw ?? 0);
    const go = (v: number[], w: number) => { const t = [0, 1, 2].map((r) => G[r * 4]! * v[0]! + G[r * 4 + 1]! * v[1]! + G[r * 4 + 2]! * v[2]! + G[r * 4 + 3]! * w), q = [0, 1, 2].map((r) => B[r * 4]! * t[0]! + B[r * 4 + 1]! * t[1]! + B[r * 4 + 2]! * t[2]! + B[r * 4 + 3]! * w); return [cy * q[0]! + sy * q[2]! + (a.x ?? 0) * w, q[1]! + (a.y ?? 0) * w, -sy * q[0]! + cy * q[2]! + (a.z ?? 0) * w]; };
    const m = propMesh(kind, a.lod), out = new Float32Array(m.length);
    for (let i = 0; i < m.length; i += 9) out.set([...go(m.slice(i, i + 3), 1), ...go(m.slice(i + 3, i + 6), 0), ...m.slice(i + 6, i + 9)], i);
    return out;
  };

  const smp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 8 });
  const shadowMap = device.createTexture({ size: [2048, 2048], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
  const dummyDepth = device.createTexture({ size: [1, 1], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
  const cmp = device.createSampler({ compare: 'less', magFilter: 'linear', minFilter: 'linear' });
  const STRIDE = 256, MAXV = 1024, viewBuf = device.createBuffer({ size: STRIDE * MAXV, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const group = (t: GPUTexture) => device.createBindGroup({ layout: viewLayout, entries: [{ binding: 0, resource: { buffer: viewBuf, size: 176 } }, { binding: 1, resource: smp }, { binding: 2, resource: t.createView() }, { binding: 3, resource: cmp }] });
  const vgMain = group(shadowMap), vgShadow = group(dummyDepth);

  // --- per person
  const V = GPUBufferUsage.VERTEX, I = GPUBufferUsage.INDEX;
  const gpuPeople = await Promise.all(assets.people.map(async (p) => {
    const tex = await loadTex(assets.colorUrls[p.layer]!);
    return {
      group: device.createBindGroup({ layout: personLayout, entries: [{ binding: 0, resource: { buffer: buf(p.matrices, GPUBufferUsage.STORAGE) } }, { binding: 1, resource: tex.createView() }] }),
      lods: p.lods.map((l) => {
        const lines = new Uint32Array(l.indexCount * 2);
        for (let t = 0; t < l.indexCount; t += 3) for (let k = 0; k < 3; k++) { lines[(t + k) * 2] = l.indices[t + k]!; lines[(t + k) * 2 + 1] = l.indices[t + ((k + 1) % 3)]!; }
        return { vb: [l.positions, l.normals, l.uvs, l.joints, l.weights].map((a) => buf(a, V)), ib: buf(l.indices, I), n: l.indexCount, lb: buf(lines, I) };
      }),
    };
  }));

  const sun = (() => { const v = [-0.45, 0.78, -0.55], l = Math.hypot(...v); return v.map((x) => x / l); })();
  async function draw(tiles: Tile[], width: number, height: number): Promise<void> {
    canvas.width = width; canvas.height = height;
    const mk = (f: GPUTextureFormat) => device.createTexture({ size: [width, height], format: f, sampleCount: 4, usage: GPUTextureUsage.RENDER_ATTACHMENT });
    const colorMs = mk(format), depthMs = mk('depth32float'), target = ctx.getCurrentTexture().createView({ format });
    const inst: number[] = [], plan: { tile: Tile; draws: { actor: Actor; first: number }[] }[] = [];
    for (const t of tiles) {
      const draws = t.actors.map((a) => {
        const p = assets.people[a.person]!, c = assets.clips.findIndex((q) => q.name === a.clip);
        if (c < 0) throw new Error(`no clip ${a.clip}`);
        const clip = assets.clips[c]!, f = (((a.phase % 1) + 1) % 1) * clip.frames, f0 = Math.floor(f) % clip.frames, f1 = (f0 + 1) % clip.frames;
        const first = inst.length / 8, row = (fr: number) => (p.clipOffset[c]! + fr) * assets.bones * 3;
        inst.push(a.x ?? 0, a.y ?? 0, a.z ?? 0, a.yaw ?? 0, row(f0), row(f1), f - Math.floor(f), 0);
        return { actor: a, first };
      });
      plan.push({ tile: t, draws });
    }
    const instBuf = buf(Float32Array.from(inst), V);
    // shadow pass and colour pass per tile, each its own submit so the one shadow map can be reused
    for (let i = 0; i < plan.length; i++) {
      const { tile: t, draws } = plan[i]!, asp = t.w / t.h, d = Math.hypot(...t.eye.map((v, k) => v - t.at[k]!));
      const cx = draws.reduce((s, q) => s + (q.actor.x ?? 0), 0) / Math.max(1, draws.length), cz = draws.reduce((s, q) => s + (q.actor.z ?? 0), 0) / Math.max(1, draws.length);
      const R = Math.max(1.6, ...draws.map((q) => Math.hypot((q.actor.x ?? 0) - cx, (q.actor.z ?? 0) - cz) + 1.6));
      const c = [cx, 0.8, cz], D = Math.max(20, R * 1.3), light = mulM(ortho(R, R, 0.1, D * 2), look([c[0]! + sun[0]! * D, c[1]! + sun[1]! * D, c[2]! + sun[2]! * D], c));
      const proj = t.ortho ? ortho(t.ortho * asp, t.ortho, 0.05, 60) : persp(t.fov, asp, Math.max(0.02, d * 0.05), d * 40 + 20);
      const mode = { lit: 0, normals: 1, uv: 2, albedo: 3, wire: 0, bones: 5 }[t.mode ?? 'lit'];
      const write = (o: number, vp: M4) => device.queue.writeBuffer(viewBuf, o * STRIDE, Float32Array.from([...vp, ...light, ...t.eye, 1, ...sun, 0, mode, t.scroll ?? 0, 0, 0]));
      write(0, light); write(1, mulM(proj, look(t.eye, t.at)));
      const enc = device.createCommandEncoder();
      const cast = (pass: GPURenderPassEncoder, w: boolean) => {
        for (const q of draws) {
          const gp = gpuPeople[q.actor.person]!, l = gp.lods[q.actor.lod ?? 0]!;
          pass.setBindGroup(1, gp.group); l.vb.forEach((b, k) => pass.setVertexBuffer(k, b)); pass.setVertexBuffer(5, instBuf);
          pass.setIndexBuffer(w ? l.lb : l.ib, 'uint32'); pass.drawIndexed(w ? l.n * 2 : l.n, 1, 0, 0, q.first);
        }
      };
      const sp = enc.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: shadowMap.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' } });
      sp.setPipeline(shadowPipe); sp.setBindGroup(0, vgShadow, [0]); cast(sp, false); sp.end();
      const last = i === plan.length - 1;
      const pass = enc.beginRenderPass({
        colorAttachments: [{ view: colorMs.createView(), resolveTarget: last ? target : undefined, clearValue: { r: 0.42, g: 0.52, b: 0.62, a: 1 }, loadOp: i ? 'load' : 'clear', storeOp: 'store' }],
        depthStencilAttachment: { view: depthMs.createView(), depthClearValue: 1, depthLoadOp: i ? 'load' : 'clear', depthStoreOp: 'store' },
      });
      pass.setViewport(t.x, t.y, t.w, t.h, 0, 1); pass.setScissorRect(t.x, t.y, t.w, t.h); pass.setBindGroup(0, vgMain, [STRIDE]);
      if (t.ground !== false) { pass.setPipeline(ground); pass.draw(4); }
      pass.setPipeline(t.mode === 'wire' ? wire : t.cull === false ? main : culled); cast(pass, t.mode === 'wire');
      for (const { actor: a } of draws) for (const h of [...(a.prop?.split(',').map((k) => held(a, k)) ?? []), t.stage ? placed(a, stage(a.clip, a.phase, a.lod)) : null]) if (h?.length) { pass.setPipeline(propPipe); pass.setVertexBuffer(0, buf(h, V)); pass.draw(h.length / 9); }
      pass.end();
      device.queue.submit([enc.finish()]);
    }
    await device.queue.onSubmittedWorkDone();
    colorMs.destroy(); depthMs.destroy();
  }
  return { device, assets, draw };
}

export type { PersonModel };
export { socketGrip };
