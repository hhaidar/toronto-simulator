// Shading for rays that leave the screen: what does the world look like where this ray lands?
struct MatRec { color: vec3f, rough: f32, emis: vec3f, metal: f32, layer: i32, texSize: f32, flags: u32, misc: f32 }
var<storage, read> mats: array<MatRec>;
var<storage, read> skySH: array<vec4f, 9>;
var skyMap: texture_2d<f32>;
var skyMapSampler: sampler;
#include "sunfloor"
var lampMap: texture_2d<f32>;

#ifdef BOARDS
#include "screens_rt"
#endif
#include "world"
#ifndef UPWARD
#include "groundkinds"
#endif

/** Colour of programmed lamps, the same as the object shader draws them. */
fn ledGlow(p: vec3f) -> vec3f { return ledAt(p, frame.camPos.w) * frame.sunDir.w * 0.5; }
fn skyAt(d: vec3f, lod: f32) -> vec3f {
  let e = normalize(vec3f(d.x, max(d.y, 0.002), d.z));
  return textureSampleLevel(skyMap, skyMapSampler, skyUV(e), lod).rgb;
}
/** Sky irradiance / PI for a normal, from spherical harmonics. */
fn skyIrr(n: vec3f) -> vec3f {
  let c = skySH[0].rgb * 0.282095 + 0.488603 * (skySH[1].rgb * n.y + skySH[2].rgb * n.z + skySH[3].rgb * n.x)
    + 1.092548 * (skySH[4].rgb * n.x * n.y + skySH[5].rgb * n.y * n.z + skySH[7].rgb * n.x * n.z)
    + 0.315392 * skySH[6].rgb * (3.0 * n.z * n.z - 1.0) + 0.546274 * skySH[8].rgb * (n.x * n.x - n.y * n.y);
  return max(c, vec3f(0.0)) / PI;
}
/** Is a point lit by the key light? Uses the swept shadow height field, so it costs one fetch. */
fn fieldSun(p: vec3f) -> f32 {
  let uv = worldUV(p.xz);
  if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return 1.0; }
  let h = sunFloor(p.xz);
  return max(smoothstep(-0.8, 1.6, p.y - h), 1.0 - smoothstep(0.1, 1.0, h)); // (open ground in the sun has the height 0: there the sun reaches down to the street itself)
}
fn lampAt(p: vec2f) -> vec3f {
  let uv = worldUV(p);
  if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return vec3f(0.0); }
  return textureSampleLevel(lampMap, skyMapSampler, uv, 0.0).rgb * frame.sunDir.w;
}
fn lakeColour(d: vec3f) -> vec3f {
  let f = 0.02 + 0.98 * pow5(1.0 - sat(-d.y + 0.06));
  return frame.ambUp.rgb * vec3f(0.018, 0.045, 0.05) + skyAt(normalize(vec3f(d.x, abs(d.y) + 0.08, d.z)), 5.0) * f;
}
#ifndef UPWARD
fn groundAlbedo(p: vec2f) -> vec4f {
  let uv = worldUV(p);
  if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return vec4f(0.05, 0.08, 0.09, select(0.0, 1.0, uv.y > 1.0)); }
  return groundTone(uv);
}
#endif
fn litDiffuse(alb: vec3f, p: vec3f, n: vec3f, ao: f32) -> vec3f {
  let nl = max(dot(n, frame.keyDir.xyz), 0.0);
  var e = frame.keyCol.rgb * nl * fieldSun(p) / PI;
  // canyon floors see less sky; a cheap height-aware occlusion stands in for further bounces
  let canyon = mix(0.42, 1.0, sat(p.y / 70.0));
  e += skyIrr(n) * canyon * ao + frame.ambUp.rgb * 0.10 * (1.0 - n.y * 0.5) * ao;
  e += lampAt(p.xz + n.xz * 1.5) * exp(-max(p.y, 0.0) * 0.16) * mix(0.35, 1.0, sat(n.y));
  return alb * e;
}

/** Radiance arriving along rd from ro given a BVH result (or NO_HIT). `cone` = tan of the ray footprint's half-angle. With UPWARD defined all rays go up, as from water: they never meet the ground, and the program does without the map of it. */
fn shadeRay(h: Hit, ro: vec3f, rd: vec3f, cone: f32, rnd: f32) -> vec3f {
#ifdef UPWARD
  if (h.prim == NO_HIT) { return skyAt(rd, clamp(log2(max(cone, 1e-4) * 1400.0), 0.0, 8.0)); }
#else
  var tg = 1e9;
  if (rd.y < -1e-4) { tg = (0.05 - ro.y) / rd.y; if (tg < 0.0) { tg = 1e9; } }
  if (h.prim == NO_HIT || tg < h.t) {
    if (tg > 6000.0) { return skyAt(rd, clamp(log2(max(cone, 1e-4) * 1400.0), 0.0, 8.0)); }
    let p = ro + rd * tg; let g = groundAlbedo(p.xz);
    var c: vec3f;
    if (g.a > 0.75) { c = lakeColour(rd); } else {
      c = litDiffuse(mix(g.rgb * mix(1.0, 0.6, frame.wx0.z), vec3f(0.8, 0.82, 0.86), frame.wx1.x * 0.8), p, vec3f(0.0, 1.0, 0.0), 0.8);
    }
    return mix(c, skyAt(vec3f(rd.x, 0.03, rd.z), 5.0), 1.0 - exp(-tg * (0.00011 + 0.003 * frame.wx1.y)));
  }
#endif
  let pr = bvhPrims[h.prim]; let kind = (pr.flags >> 1u) & 7u; let p = ro + rd * h.t;
  let fp = cone * h.t + 0.004;
  var c = vec3f(0.0);
  if (kind == 0u) {
    let W = walls[pr.id]; let e = leanOf(W); let T = vec3f(W.dir.x, 0.0, W.dir.y); let N = vec3f(-W.dir.y * e.y, e.x, W.dir.x * e.y); let U = vec3f(W.dir.y * e.x, e.y, -W.dir.x * e.x);
    if (dot(rd, N) > 0.0) { return vec3f(0.004); }
    let u = dot(p.xz - W.p0, W.dir); let slope = 1.0 / max(-dot(rd, N), 0.15);
    let d = vec3f(dot(rd, T), dot(rd, U), dot(rd, N)); let Lk = frame.keyDir.xyz; let L = vec3f(dot(Lk, T), dot(Lk, U), dot(Lk, N));
    gFlat = 1.0; let s = facade(pr.id, u, p.y, d, L, vec2f(fp * slope, 0.0), vec2f(0.0, fp), rnd);
    let n = normalize(T * s.n.x + U * s.n.y + N * s.n.z);
    if (s.cls == CLS_GLASS) {
      let f = F_Schlick(s.albedo, sat(-dot(rd, n))); let r = reflect(rd, n);
      let up = skyAt(vec3f(r.x, abs(r.y) + 0.02, r.z), 3.0) * mix(0.5, 1.0, sat(p.y / 60.0 + r.y));
      let glint = pow(max(dot(r, frame.keyDir.xyz), 0.0), 900.0) * 60.0 * frame.keyCol.rgb * fieldSun(p);
      c = s.emissive * (1.0 - f) + (up + min(glint, vec3f(30.0))) * f;
    } else if (s.cls == CLS_COAT) {
      let f0 = coatF0(s.metal); let f = f0 + (1.0 - f0) * pow5(1.0 - sat(-dot(rd, n))); let r = reflect(rd, n);
      c = (litDiffuse(s.albedo, p, n, s.ao) + s.emissive) * (1.0 - f) + skyAt(vec3f(r.x, abs(r.y) + 0.02, r.z), 3.0) * mix(0.5, 1.0, sat(p.y / 60.0 + r.y)) * f;
    } else { c = litDiffuse(s.albedo * (1.0 - s.metal * 0.6), p, n, s.ao) * mix(0.75, 1.0, s.sun) + s.emissive; }
  } else if (kind == 1u) {
    var n = normalize(cross(pr.e1, pr.e2)); if (n.y < 0.0) { n = -n; }
    c = litDiffuse(mix(vec3f(0.12, 0.115, 0.11), vec3f(0.8, 0.82, 0.86), frame.wx1.x * smoothstep(0.4, 0.8, n.y)), p, n, 1.0);
  } else if (kind == 3u) { // LED board
    if (dot(cross(pr.e1, pr.e2), rd) > 0.0) { return vec3f(0.004); }
    let q = p - pr.a; var uv = vec2f(dot(q, pr.e1) / dot(pr.e1, pr.e1), dot(q, pr.e2) / dot(pr.e2, pr.e2)); c = vec3f(0.2); if (pr.aux != 0u) { let part = unpack2x16unorm(pr.aux); uv.x = mix(part.x, part.y, uv.x); } // one piece of a curved board
#ifdef BOARDS
    scr_foot = vec2f(fp * 1.6 / length(pr.e1), fp * 1.6 / length(pr.e2)); c = screenContent(pr.flags >> 4u, uv, frame.camPos.w);
    if (screenPrinted(pr.flags >> 4u)) { let n = normalize(cross(pr.e1, pr.e2)); return litDiffuse(c * 0.82 + 0.012, p, n, 0.95) + c * 0.17 * frame.sunDir.w; }
#endif
    c *= 2.4 * mix(1.0, 0.28, frame.sunDir.w);
  } else {
    let m = mats[pr.flags >> 4u]; var n = normalize(cross(pr.e1, pr.e2)); if (dot(n, rd) > 0.0) { n = -n; }
    var a = m.color; if (n.y > 0.5) { a = mix(a, vec3f(0.8, 0.82, 0.86), frame.wx1.x * 0.9); }
    if ((m.flags & 2u) != 0u || m.metal > 0.5) {
      let r = reflect(rd, n); let f = F_Schlick(select(vec3f(0.08), a, m.metal > 0.5), sat(-dot(rd, n)));
      c = a * 0.3 * frame.amb.rgb + skyAt(vec3f(r.x, abs(r.y) + 0.02, r.z), 3.0 + 4.0 * m.rough) * f;
    } else { c = litDiffuse(a, p, n, 0.9); }
    let ch = (m.flags >> 8u) & 15u;
    c += m.emis * select(select(0.0, 1.0, ch == 0u || ch == 15u), frame.sunDir.w, ch == 1u || ch == 11u || ch == 12u);
    if (ch == 14u) { c += m.emis * ledGlow(p); }
  }
  return mix(c, skyAt(vec3f(rd.x, 0.03, rd.z), 5.0), 1.0 - exp(-h.t * (0.00011 + 0.003 * frame.wx1.y)));
}
