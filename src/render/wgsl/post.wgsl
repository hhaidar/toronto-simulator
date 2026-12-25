#include "common"
// BLOOM_DOWN / BLOOM_UP: progressive blur pyramid.  EXPOSURE: eye adaptation.
var src: texture_2d<f32>;
var srcSampler: sampler;
#ifdef BLOOM_UP
var low: texture_2d<f32>;
var lowSampler: sampler;
#endif
#ifndef EXPOSURE
var outTex: texture_storage_2d<rgba16float, write>;
uniform outSize: vec4f;
uniform first: f32;
#endif
#ifdef BLOOM_DOWN
// alpha carries what the eye would adapt to: the mean of the brightness in stops (0 = middle grey), in which a small lamp counts for no more than its size
var<storage, read> expo: array<vec4f, 2>;
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(vec2f(id.xy) >= uniform.outSize.xy)) { return; }
  let uv = (vec2f(id.xy) + 0.5) * uniform.outSize.zw; let t = uniform.outSize.zw * 0.5; var c = vec4f(0.0); var ws = 0.0;
  if (uniform.first > 0.5) { // straight to a quarter of the picture, every pixel of it looked at once; single very bright ones count less
    for (var y = 0; y < 4; y++) { for (var x = 0; x < 4; x++) { let s = textureSampleLevel(src, srcSampler, uv + (vec2f(f32(x), f32(y)) * 2.0 - 3.0) * t * 0.5, 0.0).rgb; let w = select(1.0, 2.0, x == 1 || x == 2) * select(1.0, 2.0, y == 1 || y == 2) / (1.0 + lum(s) * 0.25); c += vec4f(s, log2(clamp(lum(s) * expo[0].x * 5.0, 0.002, 64.0))) * w; ws += w; } }
  } else {
    for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let w = select(1.0, 2.0, x == 0) * select(1.0, 2.0, y == 0); c += textureSampleLevel(src, srcSampler, uv + vec2f(f32(x), f32(y)) * t * 1.35, 0.0) * w; ws += w; } }
  }
  textureStore(outTex, id.xy, c / ws);
}
#endif
#ifdef BLOOM_UP
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(vec2f(id.xy) >= uniform.outSize.xy)) { return; }
  let uv = (vec2f(id.xy) + 0.5) * uniform.outSize.zw; let t = 1.0 / vec2f(textureDimensions(low)); var c = vec4f(0.0);
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { c += textureSampleLevel(low, lowSampler, uv + vec2f(f32(x), f32(y)) * t, 0.0) * select(1.0, 2.0, x == 0) * select(1.0, 2.0, y == 0); } }
  textureStore(outTex, id.xy, mix(textureSampleLevel(src, srcSampler, uv, 0.0), c / 16.0, uniform.first));
}
#endif
#ifdef EXPOSURE
var<storage, read_write> expo: array<vec4f, 2>;
uniform params: vec4f; // dt, min, max, haste (1 = the eye's own pace)
uniform lift: f32;     // a white world must not be metered down to grey
uniform day: f32;      // 1 by day: a dark thing right before the eyes does not open the iris for the whole street
var<workgroup> cell: array<vec2f, 256>; var<workgroup> line: array<vec2f, 16>; var<workgroup> mean: f32;
/** Mean of all cells, for thread 0 in `mean`: first along the columns, then along the row that is left. */
fn gather(at: u32) {
  workgroupBarrier(); if (at < 16u) { var t = vec2f(0.0); for (var y = 0u; y < 16u; y++) { t += cell[at + y * 16u]; } line[at] = t; }
  workgroupBarrier(); if (at == 0u) { var t = vec2f(0.0); for (var x = 0u; x < 16u; x++) { t += line[x]; } mean = t.x / t.y; }
  workgroupBarrier();
}
@compute @workgroup_size(16, 16, 1)
fn main(@builtin(local_invocation_id) id: vec3u, @builtin(local_invocation_index) at: u32) {
  var mine: array<vec2f, 4>; var sum = vec2f(0.0);
  for (var i = 0u; i < 4u; i++) {
    let uv = (vec2f(id.xy * 2u + vec2u(i & 1u, i >> 1u)) + 0.5) / 32.0; let l = max(lum(textureSampleLevel(src, srcSampler, uv, 0.0).rgb), 1e-5); let c = uv - vec2f(0.5, 0.56); let k = exp(-dot(c, c) * 3.0);
    let e = clamp(log2(l), -11.0, 5.5); mine[i] = vec2f(e, k); sum += vec2f(e * k, k);
  }
  cell[at] = sum; gather(at);
  if (uniform.day > 0.0) {
    let first = mean; sum = vec2f(0.0);
    for (var i = 0u; i < 4u; i++) { let below = max(first - 1.5 - mine[i].x, 0.0) / 1.2; let k = mine[i].y * mix(1.0, exp(-below * below), uniform.day); sum += vec2f(mine[i].x * k, k); }
    cell[at] = sum; gather(at);
  }
  if (at != 0u) { return; }
  let avg = exp2(mean); // darker scenes are allowed to stay darker, as the eye expects of night
  let key = 0.25 * pow(avg, -0.78) * uniform.lift; let target_ = clamp(key, uniform.params.y, uniform.params.z); var cur = expo[0].x; if (cur <= 0.0) { cur = target_; }
  let rate = select(1.1, 2.4, target_ < cur); cur = exp2(mix(log2(cur), log2(target_), 1.0 - exp(-uniform.params.x * rate * uniform.params.w))); expo[0] = vec4f(cur, avg, 0.0, 0.0);
}
#endif
