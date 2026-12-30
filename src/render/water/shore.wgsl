// Where the water ends, and which slopes of it can be seen.
var shoreNear: texture_2d<f32>;
var shoreNearSampler: sampler;
var shoreFar: texture_2d<f32>;
var shoreFarSampler: sampler;
var sight: texture_2d<f32>;
var sightSampler: sampler;
uniform shoreA: vec4f;    // near field: x0, z0, 1/width, 1/height
uniform shoreB: vec4f;    // far field

/** x = metres to the water's edge (negative on land), y = openness 0..1. */
fn shoreAt(p: vec2f) -> vec2f {
  let a = (p - uniform.shoreA.xy) * uniform.shoreA.zw;
  if (all(a > vec2f(0.002)) && all(a < vec2f(0.998))) { return textureSampleLevel(shoreNear, shoreNearSampler, a, 0.0).xy; }
  let b = (p - uniform.shoreB.xy) * uniform.shoreB.zw; let s = textureSampleLevel(shoreFar, shoreFarSampler, b, 0.0).xy;
  if (-b.y / uniform.shoreB.w > 400.0) { return vec2f(3.0, 0.0); } // so far inland it is a brook or a pond: no waves of the lake
  let out_ = length(max(max(-b, b - 1.0), vec2f(0.0)) / uniform.shoreB.zw); return vec2f(s.x + out_, mix(s.y, 1.0, sat(out_ / 400.0)));
}
/** What gets into a sheltered corner: x = share of the long waves, y = share of the ripples. */
fn shelter(open: f32) -> vec2f { let o = smoothstep(0.06, 0.6, open); return vec2f(mix(0.20, 1.0, o), mix(0.42, 1.0, sqrt(o))); }
/** See sight.ts: x = lean towards the viewer, k = tangent of the viewing angle, both in standard deviations of the slope. */
fn seen(x: f32, k: f32) -> f32 {
  let uv = (vec2f((clamp(x, -4.0, 4.0) + 4.0) / 8.0, (clamp(k, -1.5, 6.5) + 1.5) / 8.0) * 63.0 + 0.5) / 64.0;
  return x + select(textureSampleLevel(sight, sightSampler, uv, 0.0).x, 1.0 / max(k, 1.0), k > 6.5);
}
