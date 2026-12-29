#ifdef PREP
#include "frame_rw"
var<storage, read> skySH: array<vec4f, 9>;
@compute @workgroup_size(1)
fn main() {
  frameRW.amb = vec4f(max(skySH[0].rgb * 0.282095, vec3f(0.0)) / 3.14159265, frameRW.amb.w);
  let c = skySH[0].rgb * 0.282095 + 0.488603 * skySH[1].rgb - 0.315392 * skySH[6].rgb - 0.546274 * skySH[8].rgb; frameRW.ambUp = vec4f(max(c, vec3f(0.0)) / 3.14159265, 0.0);
}
#endif
#ifdef FINE
// The same around the visitor, finer: src/render/tall-window.ts.
#include "world"
#include "finesweep"
uniform step_: vec4f; // metres to go, x and z; how much lower the sun stands there
uniform rect: vec4f; // what may be read of the window
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let a = textureLoad(src, id.xy, 0).r; let q = placeOf(id.xy, uniform.rect.xy - 1.25) + uniform.step_.xy; var b = -1e4;
  if (all(q > uniform.rect.xy) && all(q < uniform.rect.zw)) { b = swept(q) - uniform.step_.z; } else { let uv = worldUV(q); if (all(uv > vec2f(0.0)) && all(uv < vec2f(1.0))) { b = beyond(uv) - uniform.step_.z; } }
  textureStore(outTex, id.xy, vec4f(max(a, b), 0.0, 0.0, 1.0));
}
#endif
#ifdef SWEEP
// Shadow height field: above this height a point sees the key light. Built by pointer doubling along the light direction.
#include "sweptmap"
uniform step_: vec4f; // uv offset, height drop, unused
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let s = vec2f(textureDimensions(src)); let uv = (vec2f(id.xy) + 0.5) / s; let a = textureLoad(src, id.xy, 0).r; let q = uv + uniform.step_.xy;
  var b = -1e4; if (all(q > vec2f(0.0)) && all(q < vec2f(1.0))) { b = swept(q) - uniform.step_.z; }
  textureStore(outTex, id.xy, vec4f(max(a, b), 0.0, 0.0, 1.0));
}
#endif
