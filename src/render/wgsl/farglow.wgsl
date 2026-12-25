//VERTEX
// The points of light of farlamps.wgsl: a spot as sharp as the picture allows, and the faint ring around it that every lens and every eye adds. Drawn
// after the picture has been put together from several frames, so nothing of it is smeared or left behind.
// And what a wet road mirrors of the lamps of vehicles: a strip of road towards the eye, on which every spot is worked out like the light of the lamps near by.
#include "frame"
#include "common"
#include "far"
var<storage, read> sparks: array<Spark>;
attribute aCorner: vec2f;
varying vAt: vec2f; // pixels from the middle
varying @interpolate(flat, either) vC: vec3f;
varying @interpolate(flat, either) vS: vec3f; // half its width, how many times as high, up to where it is drawn
varying @interpolate(flat, either) vP: vec4f; // middle between two lamps, height of the road
varying @interpolate(flat, either) vA: vec4f; // where they look, half their distance, slope of the road that way
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let S = sparks[pcInstanceIndex]; o.vC = S.c; o.vP = vec4f(S.p, S.h); o.vA = vec4f(S.at, S.size, tan(S.b));
  if (S.tall < 0.0) {
    let to = frame.camPos.xz - S.p.xz; let far = max(length(to), 1.0); let k = input.aCorner.y * 0.5 + 0.5; let way = to / far * mix(-0.4, min(33.0, far * 0.75), k); let slope = tan(S.b) * dot(way, S.at);
    let w = vec3f(S.p.x + way.x, S.h + slope, S.p.z + way.y) + frame.camRight.xyz * (input.aCorner.x * (S.size + mix(0.55, 1.5, k))); let q = frame.viewProjU * onLand(w); o.vAt = vec2f(0.0); o.vS = vec3f(0.0, S.tall, 0.0); o.position = vec4f(q.xy, 0.5 * q.w, q.w); return o;
  }
  let top = max(S.c.r, max(S.c.g, S.c.b)) * frame.amb.w; let reach = clamp(S.size * 3.0 + 1.5 * sqrt(top), 2.2, 22.0); let q = vec2f(input.aCorner.x * reach, select(-reach, reach * (2.0 * S.tall - 1.0), input.aCorner.y > 0.0)); // (what is drawn out reaches down, towards the eye)
  let a = (S.at + q) * frame.res.zw; o.position = vec4f(a.x * 2.0 - 1.0, 1.0 - a.y * 2.0, 0.5, 1.0); o.vAt = q; o.vS = vec3f(S.size, S.tall, reach); return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "far"
var sceneDepth: texture_depth_2d;
varying vAt: vec2f;
varying @interpolate(flat, either) vC: vec3f;
varying @interpolate(flat, either) vS: vec3f;
varying @interpolate(flat, either) vP: vec4f;
varying @interpolate(flat, either) vA: vec4f;
/** What the road at `w` throws towards the eye of a lamp at `p`. */
fn image(p: vec3f, w: vec3f, n: vec3f, v: vec3f, nv: f32, a: f32, dir: vec3f, front: bool) -> f32 {
  let d = p - w; let d2 = dot(d, d); let l = d / sqrt(d2); let R2 = select(81.0, 1156.0, front); var att = sq(sat(1.0 - sq(d2 / R2))) / (d2 + 0.6); if (front) { att *= smoothstep(0.87, 0.999, dot(-l, dir)); }
  let nl = sat(dot(n, l)); let h = normalize(v + l); return att * min(D_GGX(sat(dot(n, h)), a) * V_Smith(nv, max(nl, 1e-3), a), 4000.0) * F_Schlick(vec3f(0.04), sat(dot(v, h))).x * nl;
}
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var o: FragmentOutput;
  if (input.vS.y < 0.0) {
    let at = clamp(vec2i(input.position.xy + frame.jitter.xy * frame.res.xy), vec2i(0), vec2i(frame.res.xy) - 1); let z = frame.camUp.w / max(textureLoad(sceneDepth, at, 0), 1e-7); let q = (input.position.xy - 0.5 * frame.res.xy) * (2.0 * frame.camFwd.w * frame.res.w);
    let w = offLand(frame.eye.xyz + (frame.camFwd.xyz + frame.camRight.xyz * q.x - frame.camUp.xyz * q.y) * z); let along = dot(w.xz - input.vP.xz, input.vA.xy); let level = smoothstep(0.16 + 0.0016 * z, 0.08 + 0.0008 * z, abs(w.y - input.vP.w - input.vA.w * along)); if (level <= 0.0) { discard; }
    let e = frame.camPos.xyz - w; let v = normalize(e); let front = input.vS.y > -1.5; let dir = normalize(vec3f(input.vA.x, input.vA.w - 0.09, input.vA.y)); let side = vec3f(-input.vA.y, 0.0, input.vA.x) * input.vA.z;
    // uneven asphalt: the image wavers, and where water stands it is sharper and brighter than between
    let m = vnoise(w.xz * 0.9); let f = vnoise(w.xz * vec2f(3.1, 3.1) + 7.0); let n = normalize(vec3f((f - 0.5) * 0.035, 1.0, (vnoise(w.zx * 3.7) - 0.5) * 0.035)); let a = mix(0.085, 0.045, smoothstep(0.35, 0.75, m)); let nv = max(dot(n, v), 0.001);
    o.color = vec4f(input.vC * ((image(input.vP.xyz + side, w, n, v, nv, a, dir, front) + image(input.vP.xyz - side, w, n, v, nv, a, dir, front)) * level * mix(0.45, 1.25, 0.6 * m + 0.4 * f)), 0.0); return o;
  }
  let q = vec2f(input.vAt.x, input.vAt.y / select(1.0, 2.0 * input.vS.y - 1.0, input.vAt.y > 0.0)); let r2 = dot(q, q); let s2 = input.vS.x * input.vS.x; let edge = sat(1.0 - r2 / (input.vS.z * input.vS.z)); let a = 1.4;
  let core = 0.9 * exp(-0.5 * r2 / s2) / (TAU * s2); let ring = 0.1 * a / (TAU * pow(r2 + a * a, 1.5)); o.color = vec4f(input.vC * (core + ring) * edge * edge / input.vS.y, 0.0); return o;
}
