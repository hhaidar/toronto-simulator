//VERTEX
#include "frame"
struct Mark { p: vec3f, w: f32, h: f32, face: u32, first: u32, second: u32 }
var<storage, read> marks: array<Mark>;
var<storage, read> markVis: array<u32>;
var<storage, read> markRects: array<vec4f>;
attribute aPos: vec2f;
varying vUv: vec2f;
varying @interpolate(flat, either) vFirst: vec4f;
varying @interpolate(flat, either) vSecond: vec4f;
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let t = marks[markVis[pcInstanceIndex]]; let a = f32(t.face & 0xffffu) * (6.2831853 / 65536.0); let ground = ((t.face >> 16u) & 1u) != 0u; let level = f32((t.face >> 19u) & 3u); let q = input.aPos;
  let to = frame.camPos.xyz - t.p; let d = length(to); let m = max(t.w, t.h);
  // the same formula as reachOf in world/grime-marks.ts; it fades over the last third of the way
  let reach = select(26.0 + 58.0 * min(3.0, m), 10.0 + 46.0 * min(1.6, m) + 9.0 * max(0.0, m - 1.6), ground); let seen = 1.0 - smoothstep(0.64, 1.0, d / reach);
  let turned = vec3f(-sin(a), 0.0, -cos(a)); let N = select(turned, vec3f(0.0, 1.0, 0.0), ground); let R = select(vec3f(N.z, 0.0, -N.x), vec3f(cos(a), 0.0, -sin(a)), ground); let U = select(vec3f(0.0, 1.0, 0.0), turned, ground);
  let roll = select((f32(t.face >> 24u) - 128.0) * 0.004, 0.0, ground); let c = cos(roll); let s = sin(roll); let e = (q - vec2f(0.5)) * vec2f(t.w, t.h);
  // further away it stands off a little more, so that it never fights with what it lies on
  let w = t.p + R * (c * e.x - s * e.y) + U * (s * e.x + c * e.y) + N * (0.006 + 0.003 * level + d * 0.00014);
  // on level ground nothing of it is left under snow; wet things are darker
  let bare = select(1.0, 1.0 - smoothstep(0.08, 0.45, frame.wx1.x), ground); let ink = f32(t.first >> 24u) / 255.0 * seen * bare; let wet = 1.0 - frame.wx0.z * select(0.16, 0.4, ground); let shown = ink > 0.004 && dot(to, N) > 0.0;
  o.position = select(vec4f(0.0, 0.0, -1.0, 1.0), frame.viewProj * onLand(w), shown);
  let c1 = unpack4x8unorm(t.first).rgb; let c2 = unpack4x8unorm(t.second).rgb; o.vFirst = vec4f(c1 * c1 * wet, ink); o.vSecond = vec4f(c2 * c2 * wet, 0.0);
  let at = markRects[t.second >> 24u]; let x = select(q.x, 1.0 - q.x, ((t.face >> 18u) & 1u) != 0u); o.vUv = at.xy + vec2f(x, 1.0 - q.y) * at.zw; return o;
}
//FRAGMENT
#include "frame"
var grimeTex: texture_2d_array<f32>;
var grimeTexSampler: sampler;
varying vUv: vec2f;
varying @interpolate(flat, either) vFirst: vec4f;
varying @interpolate(flat, either) vSecond: vec4f;
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  // green = how far it covers, blue = which of the two colours; the G-buffer holds the square root of a colour
  var o: FragmentOutput; let c = textureSample(grimeTex, grimeTexSampler, input.vUv, 0); o.color = vec4f(sqrt(mix(input.vFirst.rgb, input.vSecond.rgb, c.b)), clamp(c.g * input.vFirst.a, 0.0, 1.0));
  o.color1 = vec4f(0.0); o.color2 = vec4f(0.0); o.color3 = vec4f(0.0); return o; // never written, see `over` in world/grime.ts
}
