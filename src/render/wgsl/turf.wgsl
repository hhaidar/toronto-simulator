//VERTEX
#include "frame"
#include "common"
#include "world"
// Standing grass around the walker: every tile of a metre is one instance of the same few hundred blades. A blade asks a small map how far it is
// from the edge of the lawn, grows taller there, and takes its colour from the lawn it stands in (lawnAt in road.wgsl).
var<storage, read> turfTiles: array<vec4f>;
var field: texture_2d<f32>;
var fieldSampler: sampler;
var edges: texture_2d<f32>;
var edgesSampler: sampler;
uniform first: f32;
uniform reach: vec4f;
attribute aPos: vec3f;
attribute aOwn: vec4f;
varying vW: vec3f;
varying vN: vec3f;
varying vCol: vec4f;
//LAWN
fn border(p: vec2f) -> f32 { return (textureSampleLevel(field, fieldSampler, p / 40.0, 0.0).r - 0.5) * 1.6; }
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let T = turfTiles[u32(uniform.first) + pcInstanceIndex]; let r = input.aOwn; let turn = u32(T.z + 0.5); let spin = f32(turn & 3u) * 1.5707963; let slope = (vec2f(f32((turn >> 2u) & 1023u), f32(turn >> 12u)) - 512.0) / 400.0; var q = input.aPos.xy - 0.5; q = vec2f(cos(spin) * q.x + sin(spin) * q.y, cos(spin) * q.y - sin(spin) * q.x);
  var p = T.xy + 0.5 + q; let v = input.aPos.z; let up = floor(v * 0.5 + 0.01) * 0.5; let side = v - floor(v * 0.5 + 0.01) * 2.0 - 0.5; // two corners per level, the tip has one
  var d = border(p); if (d > 0.0 && d < 0.34 && r.x > 0.35) { let g = vec2f(border(p + vec2f(0.12, 0.0)) - border(p - vec2f(0.12, 0.0)), border(p + vec2f(0.0, 0.12)) - border(p - vec2f(0.0, 0.12))); let l = length(g); if (l > 0.02) { p -= g / l * d * 0.8 * r.y; d *= 1.0 - 0.8 * r.y; } } // more of them where nobody mows
  let far = length(vec3f(p.x, 0.15 + T.w, p.y) - frame.camPos.xyz); let fade = (1.0 - smoothstep(uniform.reach.x, uniform.reach.y, far)) * smoothstep(uniform.reach.z, uniform.reach.w, far);
  var o4 = vec4f(0.0, 0.0, -1.0, 1.0); o.vW = vec3f(0.0); o.vN = vec3f(0.0, 1.0, 0.0); o.vCol = vec4f(0.0);
  if (d > -0.015 && fade > 0.02) {
    let c = lawnAt(p, edgeAt(p)); let lush = vnoise(p * 2.3); let wild = exp(-max(d, 0.0) / 0.06); let cold = step(2.5, frame.misc.z); var h = (0.026 + 0.034 * r.z + 0.02 * lush) * mix(1.0, 0.75, cold) + wild * (0.02 + 0.10 * r.z * r.z * (0.35 + lush)); h = (h - frame.wx1.x * 0.075) * fade;
    if (h > 0.006 && c.w < 0.2 + 0.3 * r.w) {
      let yaw = r.x * 6.283 + r.w * 40.0; let along = vec2f(cos(yaw), sin(yaw)); let across = vec2f(-along.y, along.x); let wind = frame.wx1.z; let t = frame.camPos.w; let gust = 0.5 + 0.5 * sin(t * 1.7 - dot(p, WIND_WAY) * 0.8 + r.y * 2.0);
      let lean = along * (0.25 + 0.75 * r.y) * h * 0.95 + vec2f(cos(frame.wx1.w), sin(frame.wx1.w)) * wind * h * (0.02 + 0.06 * gust); let wide = max(0.0021 + 0.0016 * r.z, far * frame.camFwd.w * frame.res.w * 0.75) * select(1.0, 0.72, up > 0.3 && up < 0.8);
      let w = vec3f(p.x, 0.148 + T.w + dot(p - T.xy - 0.5, slope), p.y) + vec3f(lean.x * up * up, h * up * (1.0 - 0.22 * up * r.y), lean.y * up * up) + vec3f(across.x, 0.0, across.y) * side * 2.0 * wide * select(1.0, 0.0, up > 0.8);
      o.vW = w; let face = vec3f(along.x, 0.0, along.y) * (0.35 + 0.3 * up); o.vN = normalize(vec3f(0.0, 1.0, 0.0) - face * 0.8 + vec3f(across.x, 0.0, across.y) * side * 0.7);
      let dry = smoothstep(0.80, 1.0, r.w) * (0.45 + 0.4 * cold); let own = mix(c.rgb * vec3f(0.92 + 0.3 * r.y, 1.0 + 0.12 * r.y, 0.9), vec3f(0.23, 0.185, 0.085), dry); o.vCol = vec4f(own * (0.5 + 0.95 * up) * (0.82 + 0.36 * r.z), 0.42 + 0.58 * up);
      o4 = frame.viewProj * onLand(w);
    }
  }
  o.position = o4; return o;
}
//FRAGMENT
#include "frame"
#include "common"
varying vW: vec3f;
varying vN: vec3f;
varying vCol: vec4f;
const CLS_STD: u32 = 0u; const CLS_LEAF: u32 = 1u; const CLS_GLASS: u32 = 2u; const CLS_WATER: u32 = 4u; const CLS_SNOW: u32 = 6u; const CLS_CLOTH: u32 = 7u;
struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
#include "weather"
#include "gbuffer"
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let w = input.vW; let n = normalize(input.vN); var s = Surf(input.vCol.rgb, 0.7, n, 0.0, vec3f(0.0), CLS_LEAF, 0.55 + 0.45 * input.vCol.a, input.vCol.a); gKeep = 0.5; s = applyWeather(s, w, n, 0.8, 0.004); return writeSurf(s, s.n, velocityOf(w, w));
}
