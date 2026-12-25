//VERTEX
#include "frame"
struct PaperRec { p: vec3f, yaw: f32, size: vec2f, radius: f32, roll: f32, at: vec2u, kind: u32, seed: f32, far_: f32, lift: f32, hue: f32, when: f32 }
var<storage, read> papers: array<PaperRec>;
attribute aPos: vec2f;
varying vW: vec3f;
varying vN: vec3f;
varying vQ: vec2f;
varying @interpolate(flat, either) vI: u32;
/** How far a banner held at top and bottom is blown out of its plane. */
fn billow(q: vec2f, seed: f32, p: vec3f, N: vec3f) -> f32 {
  let t = frame.camPos.w; let wind = frame.wx1.z; let dir = vec3f(cos(frame.wx1.w), 0.0, sin(frame.wx1.w)); let push = clamp(dot(dir, N) * wind * 0.011, -0.12, 0.12); let ph = seed * 40.0 + dot(p.xz, WIND_WAY) * -0.08;
  let gust = 0.6 + 0.4 * sin(t * 0.9 + ph) * sin(t * 0.37 + ph * 1.3); let held = sin(q.y * 3.14159); let free = 0.25 + 0.75 * q.x;
  return held * free * (push * gust + (0.006 + 0.0032 * wind) * gust * (sin(t * 5.1 + q.y * 7.0 - q.x * 4.0 + ph) + 0.6 * sin(t * 8.3 - q.y * 11.0 + q.x * 3.0 + ph * 2.0))) + 0.012 * held * sin(seed * 90.0);
}
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let t = papers[pcInstanceIndex]; let q = input.aPos; let N = vec3f(-sin(t.yaw), 0.0, -cos(t.yaw)); let R = vec3f(N.z, 0.0, -N.x); let Y = vec3f(0.0, 1.0, 0.0);
  let to = frame.camPos.xyz - t.p; let d = length(to); let back = t.kind == 2u || t.kind == 3u; let winter = frame.misc.z > 2.5; let shown = d < t.far_ && (back || dot(to, N) > 0.0) && (t.when == 0.0 || (t.when == 1.0) == winter);
  let c = cos(t.roll); let s = sin(t.roll); let e = (q - 0.5) * t.size; let a = vec2f(c * e.x - s * e.y, s * e.x + c * e.y); let lift = t.lift + d * 0.00012;
  var w: vec3f; var n = N;
  if (t.radius > 0.0) { let th = a.x / t.radius; n = N * cos(th) + R * sin(th); w = t.p + n * (t.radius - a.y * 0.0072 + lift) + Y * a.y; }
  else { w = t.p + R * a.x + Y * a.y + N * lift; }
  if (t.kind == 3u) { // cloth between two arms; the pole is on the left of the picture
    let f = billow(q, t.seed, t.p, N); let fx = (billow(q + vec2f(0.03, 0.0), t.seed, t.p, N) - f) / (0.03 * t.size.x); let fy = (billow(q + vec2f(0.0, 0.03), t.seed, t.p, N) - f) / (0.03 * t.size.y); w += N * f; n = normalize(N - R * fx - Y * fy);
  }
  o.position = select(vec4f(0.0, 0.0, -1.0, 1.0), frame.viewProj * onLand(w), shown); o.vW = w; o.vN = n; o.vQ = q; o.vI = pcInstanceIndex; return o;
}
//FRAGMENT
#include "frame"
#include "common"
struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
// the classes of facade.wgsl, whose buffers this does not need
const CLS_STD: u32 = 0u; const CLS_LEAF: u32 = 1u; const CLS_GLASS: u32 = 2u; const CLS_COAT: u32 = 3u; const CLS_WATER: u32 = 4u; const CLS_SKIN: u32 = 5u; const CLS_SNOW: u32 = 6u; const CLS_CLOTH: u32 = 7u; const CLS_HAIR: u32 = 8u;
#include "weather"
#include "gbuffer"
struct PaperRec { p: vec3f, yaw: f32, size: vec2f, radius: f32, roll: f32, at: vec2u, kind: u32, seed: f32, far_: f32, lift: f32, hue: f32, when: f32 }
var<storage, read> papers: array<PaperRec>;
var artTex: texture_2d_array<f32>;
var artTexSampler: sampler;
varying vW: vec3f;
varying vN: vec3f;
varying vQ: vec2f;
varying @interpolate(flat, either) vI: u32;
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let t = papers[input.vI]; let w = input.vW; let dwx = dpdx(w); let dwy = dpdy(w); let px = vec2u(input.position.xy); let rnd = noise1(px, frame.count.x, 34u); let fp = length(abs(dwx) + abs(dwy)) * 0.7;
  var q = input.vQ; let m = q * t.size; let to = frame.camPos.xyz - w; var n = normalize(input.vN); let behind = dot(n, to) < 0.0; if (behind) { n = -n; }
  if (behind && t.kind == 3u) { q.x = 1.0 - q.x; } // printed on both sides
  let qx = dpdx(input.vQ); let qy = dpdy(input.vQ); let o = unpack2x16unorm(t.at.x); let e = unpack2x16unorm(t.at.y); let g = vec2f(1.0, -1.0) * e;
  let c = textureSampleGrad(artTex, artTexSampler, o + vec2f(q.x, 1.0 - q.y) * e, 0u, qx * g, qy * g); var a = c.a; let edge = min(min(m.x, t.size.x - m.x), min(m.y, t.size.y - m.y)); let near = smoothstep(0.012, 0.003, fp);
  var s = Surf(c.rgb, 0.85, n, 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0); let old = fract(t.seed * 7.31);
  if (t.hue != 0.0) { let k = vec3f(0.57735); let si = sin(t.hue); let co = cos(t.hue); s.albedo = max(s.albedo * co + cross(k, s.albedo) * si + k * dot(k, s.albedo) * (1.0 - co), vec3f(0.0)); }
  let up = vec3f(0.0, 1.0, 0.0); let side = normalize(cross(up, n) + vec3f(1e-5, 0.0, 0.0));
  switch (t.kind) {
    case 0u: { // paper: bleached and soaked, torn at a corner or two, waves where the paste let go
      let k = m * 21.0 + t.seed * 77.0; let rip = fbm2(k * 0.6) * 0.75 + 0.25 * vnoise(k * 3.0); let cn = vec2f(select(m.x, t.size.x - m.x, fract(t.seed * 13.7) > 0.5), select(m.y, t.size.y - m.y, fract(t.seed * 29.3) > 0.35)); let torn = (0.02 + 0.13 * old * old) * t.size.y * 2.2;
      a *= smoothstep(-fp, fp + 1e-4, cn.x + cn.y * 0.8 - torn * (0.4 + 1.1 * rip) * step(0.3, old)) * smoothstep(-fp, fp + 1e-4, edge - 0.006 * rip * old);
      let white = lum(s.albedo); s.albedo = mix(s.albedo, vec3f(white) * vec3f(0.95, 0.93, 0.86) + 0.05, 0.1 + 0.45 * old); s.albedo *= mix(vec3f(1.0), vec3f(0.86, 0.79, 0.66), old * (0.25 + 0.5 * vnoise(m * 9.0 + t.seed * 31.0)));
      let h0 = vnoise(m * vec2f(17.0, 11.0) + t.seed * 53.0); let hx = vnoise((m + vec2f(0.012, 0.0)) * vec2f(17.0, 11.0) + t.seed * 53.0); let hy = vnoise((m + vec2f(0.0, 0.012)) * vec2f(17.0, 11.0) + t.seed * 53.0); s.n = normalize(n + (side * (h0 - hx) + up * (h0 - hy)) * 1.5 * near); s.albedo *= 1.0 - 0.35 * smoothstep(0.006, 0.0, edge) * near;
    }
    case 1u: { s.rough = mix(0.3, 0.6, old); let worn = vnoise(m * 55.0 + t.seed * 19.0); a *= smoothstep(0.0, 0.25, worn - 0.34 * old * old); s.albedo = mix(s.albedo, vec3f(lum(s.albedo)) * 0.9 + 0.07, 0.4 * old); }
    case 2u: { // sheet metal, the back is bare
      if (behind) { s.albedo = vec3f(0.5, 0.51, 0.515); s.rough = 0.45; s.metal = 0.8; } else { s.rough = 0.36; s.albedo *= 0.9 + 0.1 * vnoise(m * 14.0 + t.seed * 17.0); }
    }
    case 3u: { // woven and printed: passes a little light, bleaches in the sun
      let hem = smoothstep(0.045, 0.03, min(m.y, t.size.y - m.y)); s.rough = 0.8; s.cls = CLS_LEAF; s.albedo = mix(s.albedo, vec3f(lum(s.albedo)) * 0.9 + 0.06, 0.05 + 0.22 * old) * (1.0 - 0.18 * hem); s.albedo *= 0.96 + 0.04 * sin(m.y * 2600.0) * smoothstep(0.0012, 0.0003, fp);
    }
    case 4u: { s.rough = 0.28; s.emissive = c.rgb * c.rgb * mix(0.0, 2.3, frame.sunDir.w); s.albedo *= 0.85; }
    default: { // sprayed: gloss on metal, on a wall as wide as this rain has washed soot over it and flakes have come off
      s.rough = 0.42; s.albedo *= 0.95; if (t.size.x > 2.5) { let p = vec2f(dot(w.xz, side.xz), w.y); let run = vnoise(p * vec2f(2.6, 0.22)) * 0.55 + vnoise(p * vec2f(9.0, 0.5) + 40.0) * 0.45; let chip = vnoise(p * 1.3 + t.seed * 61.0) * 0.6 + vnoise(p * 11.0 + t.seed * 17.0) * 0.4;
        s.rough = 0.8; s.albedo *= 1.0 - 0.5 * smoothstep(0.46, 0.8, run) - 0.25 * old * chip; a *= smoothstep(0.17, 0.23, chip) * smoothstep(0.0, 0.03 + fp, edge - 0.05 * chip); }
    }
  }
  a *= 1.0 - smoothstep(0.78, 1.0, length(t.p - frame.camPos.xyz) / t.far_); if (a <= rnd * 0.98 + 0.01) { discard; }
  let grime = smoothstep(0.9, 0.1, w.y) * 0.3; s.albedo *= 1.0 - grime * fbm2(w.xz * 3.0 + w.y * 5.0); s = applyWeather(s, w, n, select(0.7, 0.45, t.kind == 0u), fp); if (s.cls == CLS_SNOW) { s.cls = CLS_STD; }
  return writeSurf(s, s.n, velocityOf(w, w));
}
