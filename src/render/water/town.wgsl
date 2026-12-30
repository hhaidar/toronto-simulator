// The plan of the town around the square: streets, roofs, treetops. Shared by the ground and the houses.
#include "melt"
#include "landmap"
var plan: texture_2d_array<f32>; // metres inside a street (128 = its edge, 16 a metre); height of the roof; crown of a tree; brightness of the roof
var planSampler: sampler;
uniform planBox: vec4f;    // x0, z0, 1 / width, 1 / height; no town if the width is 0
/** The first two of these. */
fn streetAt(p: vec2f, lod: f32) -> vec2f { return mapFirst(plan, planSampler, (p - uniform.planBox.xy) * uniform.planBox.zw, lod); }
/** The last two. */
fn crownAt(p: vec2f, lod: f32) -> vec2f { return mapLast(plan, planSampler, (p - uniform.planBox.xy) * uniform.planBox.zw, lod); }
/** Metres above the ground; the scale is finer near the ground. */
fn heightOf(g: f32) -> f32 { return g * g * 300.0; }
/** Share of the direct light that reaches a point: the plan is looked up along the way to the sun. `slack`: what may stick out unnoticed. */
fn shade(w: vec3f, slack: f32) -> f32 {
  if (frame.keyDir.y < 0.03) { return 1.0; } let run = frame.keyDir.xz / max(frame.keyDir.y, 0.12); var clear = 1.0; let leafy = select(0.62, 0.26, u32(frame.misc.z + 0.5) == 3u); let ragged = (vec2f(vnoise(w.xz * 1.7), vnoise(w.xz * 1.7 + 31.0)) - 0.5) * 2.0;
  let up = array<f32, 8>(1.3, 3.0, 5.2, 8.0, 12.5, 20.0, 33.0, 55.0);
  for (var i = 0; i < 8; i++) { let y = w.y + up[i]; let q = streetAt(w.xz + run * up[i], max(0.0, f32(i) - 4.0) * 0.6); clear *= 1.0 - 0.96 * smoothstep(slack, slack + 1.3, heightOf(q.y) - y); if (y > 1.8 && y < 10.5) { let t = crownAt(w.xz + run * up[i] + ragged, 0.0).x; clear *= 1.0 - leafy * smoothstep(0.25, 0.8, t); } }
  return mix(0.03, 1.0, clear);
}
