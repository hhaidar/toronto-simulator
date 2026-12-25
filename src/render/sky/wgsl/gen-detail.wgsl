#include "noise"
@group(0) @binding(0) var outTex: texture_storage_3d<rgba8unorm, write>;
/** R billows, G Perlin fbm, B finer billows, A second Perlin fbm. */
@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = (vec3f(id) + 0.5) / 64.0;
  let r = clamp((billowFbm(p, 4, 9, 18, vec3f(0.56, 0.29, 0.15), 121u) - 0.30) / 0.58, 0.0, 1.0);
  let g = clamp(perlinFbm(p, 4, 4, 0.6, 171u) * 0.75 + 0.5, 0.0, 1.0);
  let b = clamp((billowFbm(p, 8, 15, 23, vec3f(0.6, 0.27, 0.13), 141u) - 0.30) / 0.58, 0.0, 1.0);
  let a = clamp(perlinFbm(p, 5, 4, 0.6, 191u) * 0.75 + 0.5, 0.0, 1.0);
  textureStore(outTex, id, vec4f(r, g, b, a));
}
