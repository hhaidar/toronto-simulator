// What the materials of the land around the harbour have in common.
struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
const CLS_STD: u32 = 0u;
const CLS_LEAF: u32 = 1u;
const CLS_GLASS: u32 = 2u;
const CLS_WATER: u32 = 4u;
const CLS_SNOW: u32 = 6u;
#include "weather"
#include "gbuffer"
/** Colour of a treetop: r = random per tree, kind 0 broadleaf, 1 willow, 2 conifer, 3 poplar. */
fn leafColour(r: f32, kind: f32, season: u32) -> vec3f {
  if (kind > 1.5 && kind < 2.5) { return mix(vec3f(0.018, 0.036, 0.016), vec3f(0.026, 0.044, 0.024), r); }
  let green = mix(vec3f(0.034, 0.062, 0.013), vec3f(0.058, 0.082, 0.018), r) * select(1.0, 1.25, kind > 0.5);
  if (season == 0u) { return mix(green, vec3f(0.085, 0.125, 0.030), 0.55); }
  if (season == 2u) { return mix(mix(vec3f(0.21, 0.105, 0.018), vec3f(0.17, 0.045, 0.015), smoothstep(0.35, 0.75, r)), mix(vec3f(0.20, 0.155, 0.025), green, step(0.6, r)), step(0.5, fract(r * 7.3))); }
  if (season == 3u) { return vec3f(0.095, 0.082, 0.070) * (0.75 + 0.5 * r); } return green;
}

var leafNoise: texture_2d<f32>;
var leafNoiseSampler: sampler;
/** Noise fixed to a place in space, 0..1, features about 0.12 / scale metres across; `fp` = metres per pixel. */
fn grain(p: vec3f, scale: f32, fp: f32) -> f32 {
  let l = log2(max(fp * scale * 180.0, 1.0)); let q = p * scale;
  let a = textureSampleLevel(leafNoise, leafNoiseSampler, vec2f(q.x + 0.31 * q.y, q.z - 0.22 * q.y), l).r; let b = textureSampleLevel(leafNoise, leafNoiseSampler, vec2f(q.y * 1.05 + 0.24 * q.x, 0.8 * (q.x - q.z)), l).g;
  return sat((a + b - 1.0) * 0.95 + 0.5);
}
/** The same for flat ground, without any direction to it. */
fn turf(p: vec2f, scale: f32, fp: f32) -> f32 {
  let l = log2(max(fp * scale * 180.0, 1.0)); let a = textureSampleLevel(leafNoise, leafNoiseSampler, p * scale, l).r; let b = textureSampleLevel(leafNoise, leafNoiseSampler, vec2f(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6) * scale * 1.71, l).g;
  return sat((a + b - 1.0) * 1.05 + 0.5);
}
