#include "params"
#include "layer"
var srcTex: texture_2d<uff>;
var layerOut: texture_storage_2d_array<rgba16float, write>;

fn at(p: vec2i) -> vec4f { return textureLoad(srcTex, clamp(p, vec2i(0), vec2i(i32(LAYER) - 1)), 0); }

/** Publishes a finished layer: single rays that slipped past a distant cloud, or found the only gap in a deck, follow their neighbours. */
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) gid: vec3u) {
  let p = vec2i(vec2u(gid.x, gid.y + u32(P_layer().z)));
  let c = at(p);
  let n = array<vec4f, 8>(at(p + vec2i(-1, 0)), at(p + vec2i(1, 0)), at(p + vec2i(0, -1)), at(p + vec2i(0, 1)), at(p + vec2i(-1, -1)), at(p + vec2i(1, -1)), at(p + vec2i(-1, 1)), at(p + vec2i(1, 1)));
  var lo = n[0];
  var hi = n[0];
  // neighbours of a different opacity: a pinhole or crumb of one or two texels has at least six of them
  var other = vec4f(0.0);
  var others = 0.0;
  for (var i = 0; i < 8; i++) {
    lo = min(lo, n[i]);
    hi = max(hi, n[i]);
    if (abs(n[i].a - c.a) > 0.22) { other += n[i]; others += 1.0; }
  }
  let v = select(clamp(c, lo, hi), other / max(others, 1.0), others > 5.5);
  textureStore(layerOut, p, i32(P_layer().x), v);
}
