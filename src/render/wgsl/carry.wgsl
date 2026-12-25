// The inner size has changed: what the last frame knew about light, distance and air moves into pictures of the new size, so that nobody sees the change.
// Always the nearest texel: light and distance of one texel belong together, and a mean of two surfaces would be neither of them.
uniform newSize: vec4f;
#ifdef FULL
var fromA: texture_2d<uff>;
var toA: texture_storage_2d<rgba16float, write>;
var fromN: texture_2d<uff>;
var toN: texture_storage_2d<r32float, write>;
#endif
#ifdef HALF
var fromA: texture_2d<uff>;
var toA: texture_storage_2d<rgba16float, write>;
var fromB: texture_2d<uff>;
var toB: texture_storage_2d<rgba16float, write>;
var fromC: texture_2d<uff>;
var toC: texture_storage_2d<rgba16float, write>;
#endif
#ifdef AIR
var fromA: texture_2d<uff>;
var toA: texture_storage_2d<rgba16float, write>;
#endif
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(vec2f(id.xy) >= uniform.newSize.xy)) { return; }
  let q = vec2i((vec2f(id.xy) + 0.5) * uniform.newSize.zw * vec2f(textureDimensions(fromA))); let p = vec2i(id.xy);
  textureStore(toA, p, textureLoad(fromA, q, 0));
#ifdef FULL
  textureStore(toN, p, vec4f(textureLoad(fromN, q, 0).x));
#endif
#ifdef HALF
  textureStore(toB, p, textureLoad(fromB, q, 0)); textureStore(toC, p, textureLoad(fromC, q, 0));
#endif
}
