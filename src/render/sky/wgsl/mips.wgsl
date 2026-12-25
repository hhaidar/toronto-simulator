#include "params"
#include "common"
var srcTex: texture_2d<f32>;
var o0: texture_storage_2d<rgba16float, write>;
var o1: texture_storage_2d<rgba16float, write>;
var o2: texture_storage_2d<rgba16float, write>;
var o3: texture_storage_2d<rgba16float, write>;
var<workgroup> px: array<vec4f, 64>;

/** Four mip levels per dispatch from a single-level view of the level above. */
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(workgroup_id) wid: vec3u, @builtin(local_invocation_id) lid: vec3u, @builtin(local_invocation_index) li: u32) {
  let o = wid.xy * 8u;
  let p = o + lid.xy;
  let s = vec2i(p * 2u);
  var v = 0.25 * (textureLoad(srcTex, s, 0) + textureLoad(srcTex, s + vec2i(1, 0), 0) + textureLoad(srcTex, s + vec2i(0, 1), 0) + textureLoad(srcTex, s + vec2i(1, 1), 0));
  px[li] = v;
  workgroupBarrier();
#ifdef LAST
  // the last levels are too coarse for a reflection; they are the light on surfaces, seen by an eye that adapts
  var all_ = vec3f(0.0);
  for (var i = 0; i < 64; i++) { all_ += px[i].rgb; }
  v = vec4f(v.rgb * eyeGain(all_), v.a);
  workgroupBarrier();
  px[li] = v;
  workgroupBarrier();
#endif
  textureStore(o0, p, v);
  let e1 = all((lid.xy & vec2u(1u)) == vec2u(0u));
  let e2 = all((lid.xy & vec2u(3u)) == vec2u(0u));
  var m = vec4f(0.0);
  if (e1) {
    m = 0.25 * (px[li] + px[li + 1u] + px[li + 8u] + px[li + 9u]);
    textureStore(o1, p >> vec2u(1u), m);
  }
  workgroupBarrier();
  if (e1) { px[li] = m; }
  workgroupBarrier();
  if (e2) {
    m = 0.25 * (px[li] + px[li + 2u] + px[li + 16u] + px[li + 18u]);
    textureStore(o2, p >> vec2u(2u), m);
  }
  workgroupBarrier();
  if (e2) { px[li] = m; }
  workgroupBarrier();
  if (li == 0u) { textureStore(o3, p >> vec2u(3u), 0.25 * (px[0] + px[4] + px[32] + px[36])); }
}
