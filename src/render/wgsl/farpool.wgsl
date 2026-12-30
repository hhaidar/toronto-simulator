//VERTEX
// The light that lamps throw on the road in front of a car and behind it. Seen from above, from a tower, this is most of what there is to see of traffic at
// night: the beams themselves point the other way. As bright as on the expressways beyond the city (water/ways.wgsl). Drawn into every frame and shifted with it, so that the edges of the cars that stand in it are smooth and still.
#include "frame"
#include "common"
#include "far"
var<storage, read> poses: array<Pose>;
var<storage, read> lists: array<u32>;
uniform farList: f32;
uniform farDark: f32; // how dark drivers find it
attribute aCorner: vec2f;
varying vAt: vec2f; // metres to the right of the middle and ahead of the bumper
varying @interpolate(flat, either) vHow: vec4f; // half its width, its length, strength ahead, strength behind
varying vZ: f32;
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; o.position = vec4f(0.0, 0.0, -1.0, 1.0); let P = poses[lists[u32(uniform.farList) + pcInstanceIndex]]; let D = FAR_DIM[farType(P.kind)]; let d = distance(P.p, frame.camPos.xyz); let on = farOn(P.kind);
  if (!farLit(P.kind, uniform.farDark)) { return o; } let s = sin(P.yaw); let c = cos(P.yaw); let along = mix(-D.x - 5.0, 24.0, 0.5 + 0.5 * input.aCorner.y); let x = input.aCorner.x * 3.6; let z = -(along + 0.5 * D.x); let w = P.p + vec3f(c * x + s * z, 0.06 - z * sin(P.pitch), -s * x + c * z);
  let near = smoothstep(80.0, 125.0, d) * smoothstep(1100.0, 700.0, d); o.vAt = vec2f(x, along); o.vHow = vec4f(D.w * 0.5, D.x, near, near * (1.0 + 3.0 * f32(on & 1u))); let q = frame.viewProj * onLand(w); o.vZ = q.w; o.position = vec4f(q.xy, 0.5 * q.w, q.w); return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "far"
var sceneDepth: texture_depth_2d;
varying vAt: vec2f;
varying @interpolate(flat, either) vHow: vec4f;
varying vZ: f32;
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var o: FragmentOutput; let z = input.vZ; let seen = frame.camUp.w / max(textureLoad(sceneDepth, clamp(vec2i(input.position.xy), vec2i(0), vec2i(frame.res.xy) - 1), 0), 1e-7); let on = smoothstep(0.7 + 0.004 * z, 0.3 + 0.002 * z, abs(seen - z)); if (on <= 0.0) { discard; }
  let x = input.vAt.x; let a = input.vAt.y; let W = input.vHow.x; let ahead = max(a, 0.0); let two = exp(-sq((abs(x) - 0.62 * W) / (0.45 + 0.10 * ahead))); let beam = smoothstep(0.0, 3.5, a) * exp(-ahead / 8.5) * two * smoothstep(24.0, 14.0, a);
  let b = -a - input.vHow.y; let red = exp(-sq((b - 0.9) / 1.5)) * exp(-sq(x / (W + 0.4))) * step(-0.4, b); let wet = 1.0 - 0.55 * min(frame.wx0.z, 1.0); let edge = smoothstep(3.6, 2.6, abs(x));
  o.color = vec4f((vec3f(1.0, 0.90, 0.74) * 0.13 * beam * input.vHow.z + vec3f(1.0, 0.04, 0.02) * 0.03 * red * input.vHow.w) * on * edge * wet * air(z), 0.0); return o;
}
fn air(d: f32) -> f32 { return exp(-d * (0.00007 * frame.misc.x + 0.0028 * frame.wx1.y + 0.0007 * frame.wx0.x + 0.0016 * frame.wx0.y)) * smoothstep(0.05, 0.5, frame.sunDir.w); }
