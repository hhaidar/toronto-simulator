// What the posts and rails of see-through fences keep from the sun: strips that face the light, for the shadow maps only.
//VERTEX
#include "frame"
struct Stick { a: vec3f, r: f32, b: vec3f, pad: f32 }
var<storage, read> sticks: array<Stick>;
uniform first: f32;
attribute aPos: vec2f; // along 0..1, side -1..1
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let q = sticks[u32(uniform.first) + pcInstanceIndex];
#if defined(SUNSHADOW0_PASS)
  let M = frame.shadowVP0; let texel = frame.shadowInfo.z;
#else
  let M = frame.shadowVP1; let texel = frame.shadowInfo.w;
#endif
  let side = cross(q.b - q.a, frame.keyDir.xyz); let w = mix(q.a, q.b, input.aPos.x) + side / max(length(side), 1e-4) * input.aPos.y * max(q.r, 0.75 * texel); o.position = M * vec4f(w, 1.0); return o;
}
//FRAGMENT
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput { var o: FragmentOutput; o.color = vec4f(0.0); return o; }
