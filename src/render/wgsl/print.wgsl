//VERTEX
#include "frame"
struct PrintRec { p: vec3f, w: f32, h: f32, dx: f32, dz: f32, wall: u32, at: vec2u, coat: u32, seed: f32, hue: f32, lift: f32, far_: f32, pad: f32 }
var<storage, read> prints: array<PrintRec>;
attribute aPos: vec2f;
varying vW: vec3f;
varying vQ: vec2f;
varying @interpolate(flat, either) vI: u32;
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let t = prints[pcInstanceIndex]; let q = input.aPos; let N = vec3f(-t.dz, 0.0, t.dx);
  let mid = t.p + vec3f(t.dx, 0.0, t.dz) * t.w * 0.5; let d = length(mid - frame.camPos.xyz); let shown = d < t.far_ + t.w && dot(frame.camPos.xyz - t.p, N) > 0.0;
  // further away the paint stands off a little more, so that it never fights with the wall
  let w = t.p + vec3f(t.dx * q.x * t.w, q.y * t.h, t.dz * q.x * t.w) + N * (t.lift + d * 0.00012);
  o.position = select(vec4f(0.0, 0.0, -1.0, 1.0), frame.viewProj * onLand(w), shown); o.vW = w; o.vQ = q; o.vI = pcInstanceIndex; return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "texinfo"
#include "facade"
#include "weather"
#include "gbuffer"
struct PrintRec { p: vec3f, w: f32, h: f32, dx: f32, dz: f32, wall: u32, at: vec2u, coat: u32, seed: f32, hue: f32, lift: f32, far_: f32, pad: f32 }
var<storage, read> prints: array<PrintRec>;
var artTex: texture_2d_array<f32>;
var artTexSampler: sampler;
varying vW: vec3f;
varying vQ: vec2f;
varying @interpolate(flat, either) vI: u32;
/** Turns a colour around the grey axis; keeps its brightness. */
fn turnHue(c: vec3f, a: f32) -> vec3f { let k = vec3f(0.57735); let s = sin(a); let q = cos(a); return max(c * q + cross(k, c) * s + k * dot(k, c) * (1.0 - q), vec3f(0.0)); }
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let t = prints[input.vI]; let w = input.vW; let q = input.vQ; let dwx = dpdx(w); let dwy = dpdy(w); let qx = dpdx(q); let qy = dpdy(q); let px = vec2u(input.position.xy); let rnd = noise1(px, frame.count.x, 33u);
  let sz = vec2f(t.w, t.h); let m = q * sz; // metres from the lower left corner
  // the picture itself, then a rolled base coat with a torn edge behind it
  var paint = vec3f(0.0); var a = 0.0; var gloss = 0.0; let seen = 1.0 - smoothstep(0.78, 1.0, length(w - frame.camPos.xyz) / t.far_); // comes in slowly

  if (t.at.y != 0u) {
    let o = unpack2x16unorm(t.at.x); let e = unpack2x16unorm(t.at.y); let uv = o + vec2f(q.x, 1.0 - q.y) * e; let gx = vec2f(qx.x, -qx.y) * e; let gy = vec2f(qy.x, -qy.y) * e;
    let c = textureSampleGrad(artTex, artTexSampler, uv, 0u, gx, gy); a = c.a * seen; paint = c.rgb; if (t.hue != 0.0) { paint = turnHue(paint, t.hue); }
  }
  let coat = f32(t.coat >> 24u) / 255.0 * seen; let far = length(dwx) + length(dwy);
  if (a <= rnd) {
    if (coat <= 0.0) { discard; }
    let edge = min(min(m.x, t.w - m.x), min(m.y + 0.35, t.h - m.y)); let n = fbm2(m * 1.7 + t.seed * 91.0); let run = 0.35 * smoothstep(0.62, 0.95, vnoise(vec2f((m.x + t.seed * 57.0) * 5.0, 3.5))) * smoothstep(0.5, 0.0, m.y);
    if (coat * smoothstep(0.02, 0.02 + 0.03 + far, edge - n * 0.24 + run) <= rnd) { discard; }
    let roll = 0.5 + 0.5 * vnoise(vec2f(m.x * 4.2, m.y * 0.6) + t.seed * 31.0); paint = unpackRgb(t.coat) * (0.86 + 0.16 * n + 0.1 * roll);
  }
  let W = walls[t.wall]; let B = bldgs[W.b]; let T = vec3f(W.dir.x, 0.0, W.dir.y); let N = vec3f(-W.dir.y, 0.0, W.dir.x); let u = dot(w.xz - W.p0, W.dir); let dx = vec2f(dot(dwx, T), dwx.y); let dy = vec2f(dot(dwy, T), dwy.y);
  let rd = normalize(w - frame.camPos.xyz); let L = frame.keyDir.xyz;
  var s = facade(t.wall, u, w.y, vec3f(dot(rd, T), rd.y, dot(rd, N)), vec3f(dot(L, T), L.y, dot(L, N)), dx, dy, noise1(px, frame.count.x, 0u));
  if (s.cls != CLS_STD || s.emissive.x + s.emissive.y + s.emissive.z > 0.0) { discard; } // nobody paints the glass
  // joints and stains of the wall stay visible, and the lowest hand's breadth has caught years of slush
  let base = max(lum(unpackRgb(B.wall)), 0.03); let relief = clamp(lum(s.albedo) / base, 0.45, 1.35); let dirt = smoothstep(0.55, 0.0, w.y - 0.15) * (0.35 + 0.65 * vnoise(vec2f(u * 3.0, w.y * 5.0))) * 0.45;
  let sun = 0.9 + 0.1 * vnoise(vec2f(u * 0.7, w.y * 0.9) + t.seed * 13.0);
  s.albedo = mix(paint * mix(1.0, relief, 0.42) * sun, vec3f(0.09, 0.085, 0.075), dirt); s.rough = mix(s.rough, 0.52, 0.65); s.metal = 0.0; _ = gloss;
  let n = normalize(T * s.n.x * 0.85 + vec3f(0.0, s.n.y * 0.85, 0.0) + N * s.n.z); s.n = n; s = applyWeather(s, w, n, 0.65, length(dx));
  return writeSurf(s, s.n, velocityOf(w, w));
}
