//VERTEX
#include "frame"
// Plants of the beds: leaves, blades and petals as real geometry, clipped bodies with a drawn coat of leaves, and the soil they stand in.
struct Plant { pos: vec3f, yaw: f32, size: f32, high: f32, seed: f32, tint: u32 }
var<storage, read> plants: array<Plant>;
var<storage, read> plantVis: array<u32>;
uniform visBase: f32;
uniform fade: f32;
attribute aPos: vec3f;
attribute aNrm: vec4f;
attribute aCol: vec4f;
attribute aUv: vec4f;
varying vW: vec3f;
varying vN: vec3f;
varying vCol: vec4f;
varying vUv: vec2f;
varying vL: vec3f;
varying vP: vec3f;
varying @interpolate(flat, either) vWhat: vec2u;
/** How far the wind moves a corner: gusts run through the bed, leaves tremble. */
fn swing(P: Plant, l: vec3f, h: f32, sway: f32, t: f32, gone: f32) -> vec3f {
  let wind = frame.wx1.z; let dir = vec2f(cos(frame.wx1.w), sin(frame.wx1.w)); let ph = dot(P.pos.xz, WIND_WAY) * -0.4 + P.seed * 1.7; let gust = 0.5 + 0.5 * sin(t * 1.25 + ph) * sin(t * 0.43 + ph * 1.7 + 1.0);
  let bend = sway * sway * h * wind * (0.35 + gust) * 0.021; let f = t * 3.1 + 0.3 * gone + dot(l, vec3f(23.0, 17.0, 29.0)) + P.seed * 9.0; let a = sway * sat01(0.1 + wind * 0.07) * 0.007; return vec3f(dir.x * bend, -bend * bend * 0.5 / max(h, 0.1), dir.y * bend) + vec3f(sin(f), 0.6 * sin(f * 1.3 + 1.0), cos(f * 0.9 + 2.0)) * a;
}
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let raw = plantVis[u32(uniform.visBase) + pcInstanceIndex]; let P = plants[raw & 0xfffffu]; let s = sin(P.yaw); let c = cos(P.yaw); let gone = 1.0 - smoothstep(uniform.fade * 0.86, uniform.fade, length(P.pos.xz - frame.camPos.xz)); let sc = vec3f(P.size, P.size * P.high, P.size) * gone; var q = input.aPos * sc; var nq = input.aNrm.xyz / vec3f(1.0, P.high, 1.0);
  let turn = P.tint >> 24u; if (turn > 0u) { let a = (f32(turn) - 128.0) * 0.024737; let C = cos(a); let S = sin(a); q = vec3f(q.x * C + q.y * S, q.y * C - q.x * S, q.z); nq = vec3f(nq.x * C + nq.y * S, nq.y * C - nq.x * S, nq.z); } // ivy grows every way along its wall
  let l = vec3f(c * q.x + s * q.z, q.y, -s * q.x + c * q.z); var w = P.pos + l; var wp = w;
  let sway = input.aNrm.w; if (sway > 0.01) { let t = frame.camPos.w; w += swing(P, input.aPos, q.y, sway, t, frame.blow.x); wp += swing(P, input.aPos, q.y, sway, t - frame.prevCamPos.w, frame.blow.y); }
  o.vW = w; o.vN = vec3f(c * nq.x + s * nq.z, nq.y, -s * nq.x + c * nq.z); o.vCol = vec4f(input.aCol.rgb, input.aUv.z); o.vUv = input.aUv.xy; o.vL = l; o.vP = wp; o.vWhat = vec2u(u32(input.aCol.w * 255.0 + 0.5), raw);
#if defined(SUNSHADOW0_PASS)
  o.position = frame.shadowVP0 * vec4f(w, 1.0);
#elif defined(SUNSHADOW1_PASS)
  o.position = frame.shadowVP1 * vec4f(w, 1.0);
#else
  o.position = frame.viewProj * onLand(w);
#endif
  return o;
}
fn sat01(x: f32) -> f32 { return clamp(x, 0.0, 1.0); }
//FRAGMENT
#include "frame"
#include "common"
#include "some"
struct Plant { pos: vec3f, yaw: f32, size: f32, high: f32, seed: f32, tint: u32 }
var<storage, read> plants: array<Plant>;
varying vW: vec3f;
varying vN: vec3f;
varying vCol: vec4f;
varying vUv: vec2f;
varying vL: vec3f;
varying vP: vec3f;
varying @interpolate(flat, either) vWhat: vec2u;
#if defined(SUNSHADOW0_PASS) || defined(SUNSHADOW1_PASS)
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput { var o: FragmentOutput; o.color = vec4f(0.0); return o; }
#else
const CLS_STD: u32 = 0u; const CLS_LEAF: u32 = 1u; const CLS_GLASS: u32 = 2u; const CLS_WATER: u32 = 4u; const CLS_SNOW: u32 = 6u; const CLS_CLOTH: u32 = 7u;
struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
#include "weather"
#include "gbuffer"
/** Things strewn over a plane, one per cell: xy = how the topmost one leans, z = how high it lies there (0 = none), w = which one. `slim` is width by length. */
fn strewn(p: vec2f, slim: f32, along: f32) -> vec4f {
  let c = floor(p); var best = vec4f(0.0); for (var k = 0; k < 9; k++) {
    let g = c + vec2f(f32(k % 3) - 1.0, f32(k / 3) - 1.0); let h = hashU2(u32(i32(g.x) + 40000), u32(i32(g.y) + 40000)); let d = p - g - vec2f(0.15 + 0.7 * hash1(h, 1u), 0.15 + 0.7 * hash1(h, 2u)); let a = hash1(h, 3u) * TAU * along; let q = vec2f(cos(a) * d.x + sin(a) * d.y, cos(a) * d.y - sin(a) * d.x);
    let e = 1.0 - sq(q.x / 0.86) - sq(q.y / (0.86 * slim)); if (e <= 0.0) { continue; } let z = 0.25 + 0.6 * hash1(h, 4u) + 0.15 * sqrt(e); if (z > best.z) { let t = 6.283 * hash1(h, 5u); best = vec4f(vec2f(cos(t), sin(t)) * 0.45 + vec2f(-sin(a), cos(a)) * q.y / slim * 0.5, z, hash1(h, 6u)); }
  } return best;
}
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
#if defined(SOME)
  if (missing(input.vWhat.y, input.position.xy)) { discard; }
#endif
  let what = input.vWhat.x; let P = plants[input.vWhat.y & SLOT]; let w = input.vW; let toCam = frame.camPos.xyz - w; let far = length(toCam); let fp = far * frame.camFwd.w * frame.res.w * 2.0; var c = toLinear(input.vCol.rgb); let u = input.vUv; var ao = input.vCol.a;
  var n = normalize(input.vN); if (what != 3u && what < 8u && dot(n, toCam) < 0.0) { n = -n; } let n0 = n; var rough = 0.62; var cls = CLS_LEAF; var keep = 0.85; var sun = 0.45 + 0.55 * ao;
  let own = hash1(u32(P.seed * 4096.0), 3u) - 0.5; c *= (1.0 + 0.22 * own) * vec3f(1.0 + 0.12 * own, 1.0, 1.0 - 0.1 * own);
  if ((P.tint >> 24u) > 0u) { // ivy: full and thin places lie side by side on its wall, darker where one looks in between
    let q = vec2f(w.x + w.z, w.y);
    let full = 0.55 * vnoise(q * 0.42 + 3.1) + 0.45 * vnoise(q * 1.35 + 11.7);
    c *= mix(0.55, 1.3, smoothstep(0.2, 0.8, full));
    cls = CLS_STD; // behind these leaves is a wall, no light comes through
    ao *= mix(0.7, 1.0, smoothstep(0.15, 0.6, full));
  }
  switch (what) {
    case 0u: { let a = abs(u.x - 0.5) * 2.0; let near = smoothstep(0.0022, 0.0006, fp); let rib = smoothstep(0.12, 0.0, a); let q = abs(fract(u.y * 6.0 - a * 1.4) - 0.5) * 2.0; c *= 1.0 + near * (0.35 * rib + 0.22 * smoothstep(0.72, 1.0, q) * (1.0 - rib) - 0.06); rough = 0.56; }
    case 7u: { let a = abs(u.x - 0.5) * 2.0; let near = smoothstep(0.004, 0.0012, fp); let q = abs(fract(a * 5.0 * (1.0 - 0.25 * u.y)) - 0.5) * 2.0; c *= 1.0 + near * (0.24 * smoothstep(0.1, 0.0, a) - 0.24 * smoothstep(0.7, 1.0, q)); ao *= 1.0 - 0.12 * near * smoothstep(0.7, 1.0, q); rough = 0.46; }
    case 1u: { c *= 0.92 + 0.16 * u.y; rough = 0.8; keep = 0.6; }
    case 6u: { c *= unpackRgb(P.tint); c *= 0.8 + 0.3 * u.y; rough = 0.74; keep = 0.6; }
    case 4u: { let a = abs(u.x - 0.5) * 2.0; c *= 0.86 + 0.2 * a; rough = 0.55; keep = 0.3; }
    case 5u: { let g = input.vL.xy * vec2f(1.0, 0.7) + input.vL.zx * vec2f(0.7, 1.0); c *= 0.5 + 0.62 * vnoise(g * 165.0) + 0.24 * vnoise(g * 390.0); rough = 0.95; keep = 0.35; }
    case 2u: { cls = CLS_STD; rough = 0.82; c *= 0.8 + 0.4 * vnoise(vec2f(u.x * 9.0, input.vL.y * 60.0)); keep = 0.5; }
    case 3u: { // a coat of leaves, drawn: light and dark, each with its own slope
      cls = CLS_STD; rough = 0.72; let a = abs(input.vN); let L = w; let size = 0.026; var q = L.xz; if (a.x > a.y && a.x > a.z) { q = L.zy; } else if (a.z > a.y) { q = L.xy; } let near = smoothstep(size * 0.55, size * 0.12, fp); let t = select(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), a.y > 0.5 || a.z > a.x); let b = cross(n0, t); let mid = smoothstep(0.085, 0.014, fp);
      if (mid > 0.0) { let k = q * vec2f(19.0, 23.0); let m = vnoise(k); let g = vec2f(vnoise(k + vec2f(0.4, 0.0)), vnoise(k + vec2f(0.0, 0.4))) - m; let h = 0.45 * m + 0.3 * vnoise(q * 43.0 + 1.3) + 0.25 * vnoise(q * 5.7 + 3.7); c *= mix(1.0, 0.45 + 1.1 * h, mid); ao *= mix(1.0, 0.6 + 0.7 * h, mid); n = normalize(n0 - (normalize(cross(b, n0) + vec3f(1e-4)) * g.x + b * g.y) * mid * 0.7); }
      if (near > 0.0) { let s = strewn(q / size, 0.5, 1.0); let deep = smoothstep(0.2, 0.75, s.z); c *= mix(1.0, (0.4 + 0.95 * deep) * (0.82 + 0.5 * s.w), near); ao *= mix(1.0, 0.5 + 0.5 * deep, near); n = normalize(n + (normalize(cross(b, n0) + vec3f(1e-4)) * s.x + b * s.y) * near * 0.85); sun *= mix(1.0, 0.5 + 0.5 * deep, near); }
    }
    case 8u: { // shredded bark, dark earth between
      cls = CLS_STD; rough = 0.93; keep = 1.0; let p = w.xz; let near = smoothstep(0.012, 0.002, fp); let bend = vec2f(vnoise(p * 19.0), vnoise(p.yx * 23.0 + 9.0)) * 0.7; let s = strewn(p * 31.0 + bend, 0.27, 1.0); let r = strewn(p.yx * 53.0 + 7.0 - bend, 0.42, 1.0); let top = select(r, s, s.z > r.z * 0.8 && s.w > 0.3); let on = smoothstep(0.1, 0.4, top.z); let tone = fbm2(p * 1.7) * 0.6 + 0.4 * vnoise(p * 7.0);
      let chips = mix(vec3f(0.016, 0.011, 0.008), mix(vec3f(0.036, 0.022, 0.014), vec3f(0.105, 0.066, 0.041), top.w * top.w), on); c = mix(vec3f(0.043, 0.0275, 0.0178), chips, near) * (0.55 + 0.9 * tone); ao *= mix(0.8, 0.45 + 0.55 * on, near); n = normalize(n0 + vec3f(top.x, 0.0, top.y) * near * 0.5);
    }
    case 9u: { // granite kerb around a raised bed
      cls = CLS_STD; keep = 1.0; let near = smoothstep(0.006, 0.0012, fp); c = vec3f(0.27, 0.262, 0.25) * (0.78 + 0.34 * fbm2(w.xz * 2.1 + w.y * 3.0)) * (1.0 + near * (vnoise(w.xz * 230.0 + w.y * 190.0) - 0.5) * 0.55); rough = 0.78; c *= 0.72 + 0.28 * smoothstep(0.15, 0.2, w.y);
      if (w.y > 0.31 && fp < 0.05) { let along = select(w.x, w.z, abs(n0.x) > abs(n0.z)); let q = abs(fract(along / 1.22) - 0.5) * 1.22; let seam = smoothstep(0.605 - fp, 0.606, q) * smoothstep(0.05, 0.01, fp); c *= 1.0 - 0.55 * seam; ao *= 1.0 - 0.3 * seam; } // slabs of a wall, 1.2 m long
    }
    default: {}
  }
  if ((P.tint >> 24u) > 0u) { rough = max(rough, 0.86); }
  var s = Surf(min(c, vec3f(0.85)), rough, n, 0.0, vec3f(0.0), cls, sun, ao); gKeep = keep; s = applyWeather(s, w, n0, sat(0.25 + 0.75 * ao), fp); var out = writeSurf(s, s.n, velocityOf(w, input.vP)); out.color3.a = swaying(out.color3.a); return out;
}
#endif
