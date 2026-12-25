// Wires over the streets. Most of them are thinner than a pixel, and thin triangles would break into dashes there. So each piece is a strip that
// faces the eye, drawn into the effects target after the temporal filter, and it hides exactly the share of a pixel that the real wire would hide.
//VERTEX
#include "frame"
#include "world"
struct Wire { a: vec3f, r: f32, b: vec3f, look: u32 }
var<storage, read> wires: array<Wire>;
var lampMap: texture_2d<f32>;
var lampMapSampler: sampler;
uniform first: f32;
attribute aPos: vec2f; // along 0..1, side -1..1
varying vS: vec3f; // pixels off the middle, half width in pixels, 1 / distance: all linear on the screen
varying @interpolate(flat, either) vD: vec4f; // direction of the wire, reach
varying @interpolate(flat, either) vK: u32;
varying vW: vec3f;
varying vL: vec3f;
varying vU: vec2f; // the way across, on the screen
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; o.position = vec4f(0.0, 0.0, -1.0, 1.0); let q = wires[u32(uniform.first) + pcInstanceIndex]; let reach = f32((q.look >> 8u) & 255u) * 4.0; let to = frame.camPos.xyz;
  let ab = q.b - q.a; let t0 = clamp(dot(to - q.a, ab) / dot(ab, ab), 0.0, 1.0); if (distance(q.a + ab * t0, to) > reach) { return o; }
  var ca = frame.viewProjU * onLand(q.a); var cb = frame.viewProjU * onLand(q.b); let near = 0.12; if (max(ca.w, cb.w) < near) { return o; }
  var a = q.a; var b = q.b; // cut off what lies behind the eye
  if (ca.w < near) { let k = (near - ca.w) / (cb.w - ca.w); ca = mix(ca, cb, k); a = mix(a, b, k); } else if (cb.w < near) { let k = (near - cb.w) / (ca.w - cb.w); cb = mix(cb, ca, k); b = mix(b, a, k); }
  let half_ = frame.res.xy * 0.5; let pa = ca.xy / ca.w * half_; let pb = cb.xy / cb.w * half_; let d = pb - pa; let l = length(d); let dir = select(vec2f(1.0, 0.0), d / max(l, 1e-4), l > 1e-3); let nrm = vec2f(-dir.y, dir.x);
  let end = input.aPos.x > 0.5; let c = select(ca, cb, end); let p = select(a, b, end); let rp = q.r * half_.y / (frame.camFwd.w * c.w); let ext = rp + 1.0; let s = select(pa, pb, end) + nrm * input.aPos.y * ext;
  o.position = vec4f(s / half_, 0.5, 1.0); o.vS = vec3f(input.aPos.y * ext, rp, 1.0 / c.w); o.vD = vec4f(normalize(ab), reach); o.vK = q.look & 255u; o.vW = p; o.vU = nrm;
  o.vL = textureSampleLevel(lampMap, lampMapSampler, worldUV(p.xz), 0.0).rgb * frame.sunDir.w; return o;
}
//FRAGMENT
#include "frame"
#include "common"
var sceneDepth: texture_depth_2d;
varying vS: vec3f;
varying @interpolate(flat, either) vD: vec4f;
varying @interpolate(flat, either) vK: u32;
varying vW: vec3f;
varying vL: vec3f;
varying vU: vec2f;
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var o: FragmentOutput; let r = input.vS.y; let d = abs(input.vS.x); let z = 1.0 / input.vS.z; let cover = clamp(min(d + 0.5, r) - max(d - 0.5, -r), 0.0, 1.0);
  let px = vec2i(input.position.xy); let seen = frame.camUp.w / max(textureLoad(sceneDepth, clamp(px, vec2i(0), vec2i(textureDimensions(sceneDepth)) - 1), 0), 1e-9);
  let fog = frame.wx1.y; let wet = max(frame.wx0.x, frame.wx0.y * 1.2); let air = exp(-z * (0.000045 + 0.00055 * wet + 0.01 * fog * fog + 0.0016 * fog));
  let alpha = cover * air * smoothstep(-0.10, 0.02, seen - z) * smoothstep(input.vD.w, input.vD.w * 0.62, z); if (alpha < 0.004) { discard; }
  // round where it is wide enough to show it
  let v = normalize(frame.camPos.xyz - input.vW); let front = normalize(v - input.vD.xyz * dot(v, input.vD.xyz)); let side = normalize(frame.camRight.xyz * input.vU.x + frame.camUp.xyz * input.vU.y);
  let u = clamp(input.vS.x / max(r, 0.5), -1.0, 1.0) * smoothstep(0.6, 1.6, r); let n = normalize(side * u + front * sqrt(max(1.0 - u * u, 0.0)));
  var alb = vec3f(0.018); var gloss = 0.10; // cable
  switch (input.vK) { case 0u: { alb = vec3f(0.036, 0.022, 0.015); gloss = 0.22; } case 1u: { alb = vec3f(0.07, 0.075, 0.08); gloss = 0.16; } case 3u: { alb = vec3f(0.10, 0.105, 0.11); gloss = 0.24; } default: {} }
  let key = frame.keyDir.xyz; let h = normalize(key + v); let nh = max(dot(n, h), 0.0); let nl = max(dot(n, key), 0.0);
  let c = alb * (frame.amb.rgb * (0.62 + 0.38 * n.y) + frame.keyCol.rgb * nl * 0.17 + input.vL * 2.2) + gloss * (frame.amb.rgb * 0.10 * (0.5 + 0.5 * n.y) + frame.keyCol.rgb * pow(nh, 24.0) * 0.10 + input.vL * 0.35);
  o.color = vec4f(c * alpha, alpha); return o;
}
