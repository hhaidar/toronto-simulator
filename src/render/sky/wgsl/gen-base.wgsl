#include "noise"
@group(0) @binding(0) var outTex: texture_storage_3d<rgba8unorm, write>;
/** R big billows blended into Perlin, G medium billows, B Perlin fbm, A single large cells. */
@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let p = (vec3f(id) + 0.5) / 128.0;
  let pf = clamp(perlinFbm(p, 5, 4, 0.5, 11u) * 0.75 + 0.5, 0.0, 1.0);
  let b = billowFbm(p, 5, 11, 22, vec3f(0.56, 0.29, 0.15), 21u);
  let r = clamp((b - 0.30) / 0.58, 0.0, 1.0);
  let pw = clamp(mix(r, pf, 0.30), 0.0, 1.0);
  let g = clamp((billowFbm(p, 13, 26, 43, vec3f(0.58, 0.28, 0.14), 41u) - 0.30) / 0.58, 0.0, 1.0);
  let bl = clamp(perlinFbm(p, 8, 4, 0.55, 71u) * 0.75 + 0.5, 0.0, 1.0);
  let a = clamp((billow3(p * 4.0, 4, 91u) - 0.15) / 0.85, 0.0, 1.0);
  textureStore(outTex, id, vec4f(pw, g, bl, a));
}
