//VERTEX
// Bodies of the far traffic (world/fartraffic.ts): the coarsest form of the real models, boxes further off, and with SHADE the same boxes laid flat on
// the road as their shadow: a piece of road that the sun does not reach.
#include "frame"
#include "common"
#include "far"
var<storage, read> poses: array<Pose>;
var<storage, read> lists: array<u32>;
var<storage, read> farPaint: array<u32>; // 64 colours per type
uniform farList: f32;
attribute aPos: vec3f;
attribute aNrm: vec4f;
attribute aMat: vec2u;
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vE: vec2f; // SHADE: how far from the middle, 1 at the outline
varying @interpolate(flat, either) vMat: u32;
varying @interpolate(flat, either) vKind: u32;
varying @interpolate(flat, either) vPaint: u32;
varying @interpolate(flat, either) vSeed: f32;
fn stand(p: vec3f, at: vec3f, yaw: f32, pitch: f32) -> vec3f { let q = vec3f(p.x, p.y * cos(pitch) - p.z * sin(pitch), p.y * sin(pitch) + p.z * cos(pitch)); let s = sin(yaw); let c = cos(yaw); return at + vec3f(c * q.x + s * q.z, q.y, -s * q.x + c * q.z); }
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let P = poses[lists[u32(uniform.farList) + pcInstanceIndex]]; let type_ = farType(P.kind); var p = input.aPos; o.vE = vec2f(0.0);
#ifdef BOXES
  // one shape for all: half a metre of the body and its cabin stretched to the size of the type; numbers above 1 in aPos.y belong to the cabin
  let D = FAR_DIM[type_]; let H = FAR_HIGH[type_]; let cabin = p.y > 1.0 || input.aNrm.w > 0.5; let upright = cabin && H.z > 2.2; if (upright) { p.x = sign(p.x); p.z = sign(p.z); } // buses, vans and lorries do not taper
  o.vE = p.xz; p = vec3f(p.x * H.x, select(mix(0.28, H.y, p.y), mix(H.y, H.z, p.y - 1.0), p.y > 1.0), select(p.z * D.x * 0.5, mix(H.w, D.x * 0.5 - select(0.5, 0.02, upright), 0.5 + 0.5 * p.z), cabin));
#endif
  var w = stand(p, P.p, P.yaw, P.pitch); var was = stand(p, P.q, P.qyaw, P.pitch);
#ifdef SHADE
  let sunny = step(0.5, frame.keyCol.w) * step(0.06, frame.keyDir.y); let h = select(0.0, p.y, input.aPos.y > 0.0); let slide = frame.keyDir * (sunny * h / max(frame.keyDir.y, 0.22)); let wide = 1.0 + 0.10 * (1.0 - sunny);
  let foot = stand(vec3f(p.x * wide, 0.0, p.z * wide), P.p, P.yaw, P.pitch); w = foot - vec3f(slide.x, 0.0, slide.z) + vec3f(0.0, 0.045, 0.0); was = w + P.q - P.p; o.vE *= wide; if (cabin && sunny < 0.5) { o.vE = vec2f(9.0); }
#endif
  let s = sin(P.yaw); let c = cos(P.yaw); let n = input.aNrm.xyz; o.vN = vec3f(c * n.x + s * n.z, n.y, -s * n.x + c * n.z); o.vW = w; o.vP = was; o.vMat = input.aMat.x; o.vKind = P.kind; o.vPaint = farPaint[type_ * 64u + farHue(P.kind)]; o.vSeed = P.seed; o.position = frame.viewProj * onLand(w); return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "far"
struct MatRec { color: vec3f, rough: f32, emis: vec3f, metal: f32, layer: i32, texSize: f32, flags: u32, misc: f32 }
var<storage, read> mats: array<MatRec>;
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vE: vec2f;
varying @interpolate(flat, either) vMat: u32;
varying @interpolate(flat, either) vKind: u32;
varying @interpolate(flat, either) vPaint: u32;
varying @interpolate(flat, either) vSeed: f32;
const CLS_STD: u32 = 0u; const CLS_LEAF: u32 = 1u; const CLS_GLASS: u32 = 2u; const CLS_COAT: u32 = 3u; const CLS_WATER: u32 = 4u; const CLS_SNOW: u32 = 6u; const CLS_CLOTH: u32 = 7u;
struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
#include "weather"
#include "gbuffer"
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let w = input.vW; let fp = length(abs(dpdx(w)) + abs(dpdy(w))) * 0.7; let night = frame.sunDir.w;
#ifdef SHADE
  let sunny = step(0.5, frame.keyCol.w) * step(0.06, frame.keyDir.y); let e = max(abs(input.vE.x), abs(input.vE.y)); if (sunny < 0.5 && 0.9 * (1.0 - smoothstep(0.86, 1.1, e)) < noise1(vec2u(input.position.xy), frame.count.x, 41u)) { discard; }
  var g = Surf(vec3f(0.085, 0.084, 0.082), 0.88, vec3f(0.0, 1.0, 0.0), 0.0, vec3f(0.0), CLS_STD, 0.0, 0.6); gKeep = 0.25; g = applyWeather(g, w, g.n, 1.0, fp); return writeSurf(g, g.n, velocityOf(w, input.vP));
#else
  let m = mats[input.vMat]; let dim = mix(1.0, 0.22, night); let on = farOn(input.vKind); let type_ = farType(input.vKind); let ch = (m.flags >> 8u) & 15u; let tint = unpackRgb(input.vPaint); var body = (m.flags & 1u) != 0u;
  var s = Surf(m.color, m.rough, normalize(input.vN), m.metal, vec3f(0.0), CLS_STD, 1.0, 1.0); if (body) { s.albedo *= tint; }
#ifdef BOXES
  body = body || ((FAR_SOLID >> type_) & 1u) != 0u; let roomy = ((FAR_ROOMY >> type_) & 1u) != 0u; if (body) { s.albedo = select(tint, vec3f(0.50, 0.50, 0.49), roomy && s.n.y > 0.5); }
#endif
  if (body || m.misc < 0.0) { // a few weeks of dust on it, as roadWorn() gives the models close by
    let hi = max(tint.x, max(tint.y, tint.z)); let hue = (hi - min(tint.x, min(tint.y, tint.z))) / max(hi, 1e-4); let l = lum(s.albedo); let flake = select(select(0.49, select(0.85, 0.3, l < 0.01), hue < 0.4), 0.05, l > 0.5); let film = 0.05 + 0.05 * sat(s.n.y);
    s.albedo = mix(s.albedo, vec3f(0.24, 0.23, 0.21), film); s.cls = CLS_COAT; s.rough = 0.03; s.metal = bodyPaint(flake, 1.0 - 1.15 * film);
  } else if ((m.flags & 2u) != 0u) { s.metal = 1.0; s.cls = CLS_GLASS; s.albedo = vec3f(0.055); s.emissive = m.color * frame.amb.rgb * 0.35; if (((FAR_ROOMY >> type_) & 1u) != 0u) { s.emissive += vec3f(1.0, 0.86, 0.66) * 0.16 * night; } }
  else if ((m.flags & 4u) != 0u) { s.cls = CLS_COAT; s.metal = coatPaint(m.metal); s.rough = 0.035 + 0.25 * smoothstep(0.35, 0.8, m.rough); }
  if (max(m.emis.x, max(m.emis.y, m.emis.z)) > 0.0) { // the lamps, as emitGain() in uber.wgsl has them; from where they are smaller than a pixel farlamps.wgsl takes over
    let blink = step(0.5, fract(frame.camPos.w * 1.35 + input.vSeed * 7.0)); let lit = f32(farLit(input.vKind, night)); let brake = mix(2.1, 0.75, night) * f32(on & 1u); var e = 0.0;
    switch (ch) { case 0u: { e = dim; } case 1u: { e = night * 0.55; } case 2u: { e = max(lit * mix(0.4, 0.5, night), mix(0.24, 0.08, night)); } case 3u: { e = dim * (0.10 + 0.25 * night * lit) + brake; } case 4u: { e = mix(3.4, 0.6, night) * blink * f32((on >> 1u) & 1u); } case 5u: { e = mix(3.4, 0.6, night) * blink * f32((on >> 2u) & 1u); } case 6u: { e = dim * f32((on >> 3u) & 1u); } case 14u: { e = brake; } default: {} }
    s.emissive += m.emis * e * smoothstep(0.35, 0.12, fp);
  }
  gKeep = 0.42; s = applyWeather(s, w, s.n, sat(0.7 + s.n.y), fp); return writeSurf(s, s.n, velocityOf(w, input.vP));
#endif
}
