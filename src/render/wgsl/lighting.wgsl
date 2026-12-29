#include "frame"
#include "common"
#include "sky"
#ifdef CARS
#include "cars"
#endif
#ifdef METRO
#include "metro_light"
#else
struct Light { pos: vec3f, range: f32, color: vec3f, cosCone: f32, dir: vec3f, kind: f32 }
var<storage, read> lights: array<Light>;
var<storage, read> lightCells: array<vec2u>;
var<storage, read> lightIdx: array<u32>;
var<storage, read> dynCells: array<u32>;
var<storage, read> skySH: array<vec4f, 9>;
var<storage, read> skyDisc: array<vec4f, 12>;
var volTex: texture_2d<f32>;
var volTexSampler: sampler;
#include "haze"
#endif
var gbA: texture_2d<f32>;
var gbN: texture_2d<f32>;
var gbE: texture_2d<f32>;
var gbV: texture_2d<f32>;
var gbDepth: texture_depth_2d;
var shadowTex: texture_2d<f32>;
var halfN: texture_2d<f32>;
var giTex: texture_2d<f32>;
var reflTex: texture_2d<f32>;
var outTex: texture_storage_2d<rgba16float, write>;
uniform halfRes: vec4f;
uniform debugMode: f32;
uniform dynOrigin: vec4f; // corner of the moving-light grid, 1 / cell size, cells per side
#include "world"
fn worldAt(uv: vec2f, z: f32) -> vec3f { let h = frame.invViewProj * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, z, 1.0); return offLand(h.xyz / h.w); }
#ifndef METRO
fn skyIrr(n: vec3f) -> vec3f {
  let c = skySH[0].rgb * 0.282095 + 0.488603 * (skySH[1].rgb * n.y + skySH[2].rgb * n.z + skySH[3].rgb * n.x)
    + 1.092548 * (skySH[4].rgb * n.x * n.y + skySH[5].rgb * n.y * n.z + skySH[7].rgb * n.x * n.z)
    + 0.315392 * skySH[6].rgb * (3.0 * n.z * n.z - 1.0) + 0.546274 * skySH[8].rgb * (n.x * n.x - n.y * n.y);
  return max(c, vec3f(0.0)) / PI;
}
#endif
fn shadowAt(p: vec2i, z0: f32) -> vec4f { // bilateral clean-up of the one-ray-per-pixel shadow (x), of the closeness of things nearby (y) and of the mean shadow of the last frames (z); w: 1 where all around is one surface
  let size = vec2i(frame.res.xy); var s = textureLoad(shadowTex, p, 0).rgb * 2.0; var w = 2.0; let n0 = textureLoad(gbN, p, 0).xy;
  for (var i = 0; i < 8; i++) { // (looks first, weighs then: a look behind an `if` has to wait for the one before it)
    let o = vec2i(select(-1, 1, (i & 1) == 0), select(-1, 1, (i & 2) == 0)) * select(vec2i(1, 1), vec2i(2, 1), i > 3); let q = clamp(p + o, vec2i(0), size - 1);
    let d = textureLoad(gbDepth, q, 0); let n = textureLoad(gbN, q, 0).xy; let c = textureLoad(shadowTex, q, 0).rgb; let same = f32(abs(frame.camUp.w / max(d, 1e-9) - z0) < 0.02 * z0) * f32(length(n - n0) < 0.35); s += c * same; w += same;
  }
  return vec4f(s / w, step(9.5, w));
}
struct Up { gi: vec3f, refl: vec4f, n: vec3f }
fn upsample(px: vec2i, z0: f32, n0: vec3f) -> Up { // joint-bilateral from half resolution
  let size = vec2i(uniform.halfRes.xy); let hp = (vec2f(px) + 0.5) * 0.5 - 0.5; let b = floor(hp); let f = hp - b;
  var nn = n0 * 0.02; var gi = vec3f(0.0); var rf = vec4f(0.0); var ws = 0.0; var wr = 0.0;
  for (var i = 0; i < 4; i++) {
    let o = vec2f(f32(i & 1), f32(i >> 1)); let q = clamp(vec2i(b + o), vec2i(0), size - 1); let g = textureLoad(halfN, q, 0); let c = textureLoad(giTex, q, 0).rgb; let r = textureLoad(reflTex, q, 0); let there = f32(g.z >= 0.0);
    let bw = (mix(1.0 - f.x, f.x, o.x) * mix(1.0 - f.y, f.y, o.y) + 0.01) * there; let zw = exp(-abs(g.z - z0) / (0.03 * z0 + 0.03)); let gn = octDecode(g.xy); let dn = max(dot(gn, n0), 0.0); nn += gn * bw * zw * step(0.3, dn);
    let w = bw * zw * pow(dn, 8.0) + 1e-6 * there; gi += c * w; ws += w;
    let w2 = bw * zw * pow(dn, 32.0) * step(0.5, r.a) + 1e-7 * there; rf += vec4f(r.rgb, 1.0) * w2; wr += w2;
  }
  for (var i = 0; i < 4; i++) { // the blur of the bounce light reaches further than this: so does the mean slope it stands for
    let o = vec2i(select(-3, 3, (i & 1) == 0), select(-3, 3, (i & 2) == 0)); let g = textureLoad(halfN, clamp(vec2i(b) + o, vec2i(0), size - 1), 0); let gn = octDecode(g.xy); nn += gn * 0.5 * f32(g.z >= 0.0) * exp(-abs(g.z - z0) / (0.03 * z0 + 0.03)) * step(0.3, dot(gn, n0));
  }
  // a thin thing in front of nothing but sky (cranes, wires, twigs far away): the small picture does not know it at all, so it stands in the light of the open sky
#ifdef METRO
  if (ws <= 0.0) { return Up(vec3f(0.0), vec4f(0.0), n0); }
#else
  if (ws <= 0.0) { return Up(skyIrr(n0) * 0.8, vec4f(0.0), n0); }
#endif
  return Up(gi / ws, vec4f(rf.rgb / wr, sat(wr * 1000.0)), normalize(nn));
}
fn brdf(n: vec3f, v: vec3f, l: vec3f, alb: vec3f, f0: vec3f, rough: f32, nv: f32) -> vec3f { // returns (diffuse+spec)*nl
  let nl = sat(dot(n, l)); if (nl <= 0.0) { return vec3f(0.0); }
  let h = normalize(v + l); let nh = sat(dot(n, h)); let vh = sat(dot(v, h)); let a = max(rough * rough, 0.0022);
  let F = F_Schlick(f0, vh); return (alb / PI * (1.0 - F) + min(D_GGX(nh, a) * V_Smith(nv, nl, a), 4000.0) * F) * nl;
}
fn cube(x: vec3f) -> vec3f { return x * x * x; }
/** Everything the light loops need to know about a pixel. */
struct Shade { n: vec3f, v: vec3f, nv: f32, alb: vec3f, f0: vec3f, rough: f32, coat: f32, coatRough: f32, cls: u32, /** share of the clear layer that no dirt covers */ clear: f32 }
fn shade(s: Shade, l: vec3f, floor_: f32) -> vec3f {
  let h0 = normalize(s.v + l); let c = dot(s.n, l);
  if (s.cls == 5u) { // skin: light enters and comes out a little further on, red the furthest; a fine shine lies on top of a broad one
    let w = vec3f(0.42, 0.16, 0.09); let soft = cube(sat3((vec3f(c) + w) / (1.0 + w))) * 0.55 + sat(c) * 0.45; let nl = sat(c); let nh = sat(dot(s.n, h0)); let F = 0.028 + 0.972 * pow5(1.0 - sat(dot(s.v, h0)));
    let a = max(sq(max(s.rough, floor_)), 0.01); let b = max(a * 0.45, 0.01); return s.alb / PI * soft + (D_GGX(nh, a) * V_Smith(s.nv, max(nl, 1e-3), a) * 0.75 + D_GGX(nh, b) * V_Smith(s.nv, max(nl, 1e-3), b) * 0.25) * F * nl;
  }
  if (s.cls == 1u) { return s.alb / PI * sat(c) + 0.3 * brdf(s.n, s.v, l, vec3f(0.0), s.f0, max(s.rough, floor_), s.nv); } // foliage: single leaves glint, the crown as a whole must not turn pale against the light
  if (s.cls == 7u) { // cloth: fibres standing up catch light at the edges
    let nl = sat(c); let nh = sat(dot(s.n, h0)); let sin2 = max(1.0 - nh * nh, 0.0078); let D = 3.2 * pow(sin2, 0.6) / TAU; let V = 1.0 / (4.0 * (nl + s.nv - nl * s.nv) + 1e-3);
    let sheen = (s.alb * 0.6 + 0.4 * lum(s.alb) + 0.012) * D * V * nl; let w = sat((c + 0.18) / 1.18); return s.alb / PI * mix(nl, w * w, 0.5) * 0.96 + sheen * 0.9 + 0.35 * brdf(s.n, s.v, l, vec3f(0.0), s.f0, max(s.rough, floor_), s.nv);
  }
  if (s.cls == 8u) { // hair: every strand is a thin cylinder, so the shine runs across them as a band
    let d = vec3f(0.0, -1.0, 0.0); let t0 = normalize(d - s.n * dot(d, s.n) + vec3f(1e-4, 0.0, 0.0)); let t1 = normalize(t0 + s.n * 0.14); let t2 = normalize(t0 - s.n * 0.10);
    let k1 = pow(sqrt(max(1.0 - sq(dot(t1, h0)), 0.0)), 90.0); let k2 = pow(sqrt(max(1.0 - sq(dot(t2, h0)), 0.0)), 22.0); let w = sat((c + 0.35) / 1.35);
    return s.alb / PI * w * w + (vec3f(0.02) * k1 + (s.alb * 0.5 + 0.003) * k2 * 0.55) * w;
  }
  let base = brdf(s.n, s.v, l, s.alb, s.f0, max(s.rough, floor_), s.nv); if (s.coat <= 0.0) { return base; }
  let nl = sat(dot(s.n, l)); let h = normalize(s.v + l); let a = max(sq(max(s.coatRough, floor_)), 0.0022); let f = s.clear * (s.coat + (1.0 - s.coat) * pow5(1.0 - sat(dot(s.v, h))));
  return base * (1.0 - f) + min(D_GGX(sat(dot(s.n, h)), a) * V_Smith(s.nv, max(nl, 1e-3), a), 4000.0) * f * nl;
}
/** Only what shines back of a lamp. */
fn shine(n: vec3f, v: vec3f, nv: f32, l: vec3f, f0: vec3f, rough: f32) -> vec3f {
  let nl = sat(dot(n, l)); let h = normalize(v + l); let a = max(rough * rough, 0.0022); return min(D_GGX(sat(dot(n, h)), a) * V_Smith(nv, max(nl, 1e-3), a), 4000.0) * F_Schlick(f0, sat(dot(v, h))) * nl;
}
/** Whether something in the picture stands between a spot and the lamp that lights it most: people, furniture, wheels. */
fn lampSeen(P: vec3f, N: vec3f, l: vec3f, len: f32, vz: f32, jit: f32) -> f32 {
  let ro = P + N * (0.008 + 0.0015 * vz); let a = frame.viewProj * onLand(ro); let b = frame.viewProj * onLand(ro + l * len); if (b.w < 0.1) { return 1.0; }
  let sa = vec3f(a.xy / a.w, 1.0 / a.w); let sb = vec3f(b.xy / b.w, 1.0 / b.w);
  var lit = 1.0; var going = true; let top = vec2i(frame.res.xy) - 1; var spot = vec3f(0.0);
  for (var i = 0; i < 14; i++) {
    let t = (f32(i) + jit) / 14.0; let p = mix(sa, sb, t * (0.25 + 0.75 * t)); let uv = p.xy * vec2f(0.5, -0.5) + 0.5; let d = textureLoad(gbDepth, clamp(vec2i(uv * frame.res.xy), vec2i(0), top), 0);
    let behind = 1.0 / p.z - frame.camUp.w / max(d, 1e-9); let off = (min(uv.x, uv.y) <= 0.0) | (max(uv.x, uv.y) >= 1.0); let met = (d > 0.0) & (behind > 0.006 + 0.0015 * vz) & (behind < 0.32 + 0.012 * vz);
    lit = select(lit, smoothstep(0.6, 1.0, t), going & !off & met); spot = select(spot, vec3f(uv, d), going & !off & met); going = going & !off & !met;
  }
#ifdef CARS
  if (N.y > 0.6 && spot.z > 0.0 && onCar(worldAt(spot.xy, spot.z))) { return 1.0; } // (their shadows on the ground come from besideCars; what was met here only stands in front of the ray)
#endif
  return lit;
}
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(vec2f(id.xy) >= frame.res.xy)) { return; }
  let p = vec2i(id.xy); let uv = (vec2f(id.xy) + 0.5) * frame.res.zw; let z = textureLoad(gbDepth, p, 0);
#ifdef METRO
  if (z <= 0.0) { if (mLight[0].x > 1.5) { textureStore(outTex, p, vec4f(mLight[1].rgb, 0.0)); } return; }
#else
  let vol = textureSampleLevel(volTex, volTexSampler, uv, 0.0);
  if (z <= 0.0) {
    let far = frame.invViewProj * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 1e-5, 1.0); let d = normalize(far.xyz / far.w - frame.eye.xyz);
    let e = vec3f(d.x, max(d.y, 0.0015), d.z); let s = textureSampleLevel(skyMap, skyMapSampler, skyUV(normalize(e)), 0.0);
    var c = s.rgb; if (d.y > -0.01) { c += min(skyDiscs(normalize(e), s.a, frame.camFwd.w * frame.outRes.w, skyDisc), vec3f(6000.0)); }
    textureStore(outTex, p, vec4f(c * mix(1.0, vol.a, 0.35) + vol.rgb * 0.6, 0.0)); return;
  }
#endif
  let ga = textureLoad(gbA, p, 0); let gn = textureLoad(gbN, p, 0); let ge = textureLoad(gbE, p, 0).rgb; let gv = textureLoad(gbV, p, 0);
  let base = ga.rgb * ga.rgb; let cls = classOf(ga.a); let N = octDecode(gn.xy); let rough = gn.z; let metal = gn.w;
  let P = worldAt(uv, z);
#ifdef METRO
  if (!below(P)) { return; }
#endif
  let toCam = frame.camPos.xyz - P; let dist = length(toCam); let V = toCam / dist; let nv = max(dot(N, V), select(0.001, 0.42, cls == 1u)); let vz = frame.camUp.w / z; // (the leaves of a crown look every way, only their mean is known here)
  var S = Shade(N, V, nv, base * (1.0 - metal), mix(vec3f(0.04), base, metal), rough, 0.0, rough, cls, 1.0); if (cls == 4u) { S.f0 = vec3f(0.02); } else if (cls == 1u) { S.f0 = vec3f(0.024); }
  if (cls == 3u) {
    let k = coatFlake(metal); S.alb = base * (1.0 - 0.55 * k); S.f0 = mix(vec3f(0.03), base, k * 0.8); S.rough = 0.42; S.coat = coatF0(metal);
    // car paint: no satin below the clear coat, or black turns grey; flakes lie flat and shine around the mirror direction. Photographs show its mirror stronger than the 0.04 of the textbook
    if (isCarPaint(metal)) { S.alb = base * (1.0 - 0.6 * k); S.f0 = base * k * 0.9 + 0.004 * k; S.rough = 0.36; S.coat = 0.062; S.clear = coatClear(metal); }
  } else if (cls == 2u && metal < 0.5) { S.f0 = vec3f(0.075); } // the panes of vehicles: light comes back from both faces of the glass
  let alb = S.alb; let f0 = S.f0;
  // Both effects have analytic fallbacks below. Avoid filtering two unused histories.
  var u: Up;
  if ((frame.count.y & 5u) != 0u) { u = upsample(p, vz, N); }
#ifdef METRO
  let near = shadowAt(p, vz); var c = vec3f(0.0); var ll = vec3f(0.0); var fill = vec3f(0.0); if (mLight[0].x < 1.5) { c = frame.keyCol.rgb * gv.z * shade(S, frame.keyDir.xyz, 0.0) * near.z; } // (the sun looks down the stairs)
  { // rows of lamps, metrolight.wgsl
    let body = cls == 1u || cls == 5u || cls == 7u || cls == 8u; let shine = select(S.rough, S.coatRough, S.coat > 0.0); let a = max(sq(shine), 0.0022); let top = select(f0, vec3f(S.coat), S.coat > 0.0); let gloss = smoothstep(0.045, 0.075, shine); let matt = S.alb / PI * (1.0 - lum(top));
    for (var i = 0u; i < rows(); i++) {
      let r = rowAt(i); let k = reach(r, P); if (k <= 0.0) { continue; } let e = rowIrr(r, P, N, select(0.0, 1e3, body)); let m = length(e); if (m < 1e-6) { continue; } fill += r.c * (k * m);
      if (body) { ll += r.c * (k * m) * shade(S, e / m, 0.35); continue; }
      var l = N; let s = rowSpec(r, P, N, V, nv, a, &l); ll += r.c * k * (matt * max(dot(e, N), 0.0) + F_Schlick(top, sat(dot(V, normalize(V + l)))) * (s * gloss));
    }
    ll *= near.x;
  }
  // switched off in the settings: as below, but there is no sky here, only what walls and floor give back of the lamps
  if ((frame.count.y & 4u) == 0u) { u.gi = fill * (0.3 / PI); u.n = N; }
  if ((frame.count.y & 1u) == 0u) { u.refl = vec4f(0.0); }
#else
  // switched off in the settings (RT_FLAG in frame.ts): nobody traces it then, and the open sky stands in for it instead of the last picture that was traced. As in litDiffuse (hit.wgsl): between houses only part of the sky is seen, and by night the lamps leave a little light everywhere near the street
  if ((frame.count.y & 4u) == 0u) { u.gi = skyIrr(N) * mix(0.42, 1.0, sat(P.y / 70.0)) + frame.ambUp.rgb * 0.10 * (1.0 - N.y * 0.5) + vec3f(0.05, 0.038, 0.026) * frame.sunDir.w * exp(-max(P.y, 0.0) * 0.1); u.n = N; }
  if ((frame.count.y & 1u) == 0u) { u.refl = vec4f(0.0); } // `soft` below is the sky and the bounce light, without a picture in it
  // bounce light comes at half size and smoothed: give it back the slopes it does not know, judged by how the sky lights them
  { let e = lum(skyIrr(N)) / max(lum(skyIrr(u.n)), 1e-6); let body = f32(cls == 5u) + 0.5 * f32(cls >= 7u); let side = 1.0 + 0.55 * (1.0 - 0.7 * body) * dot(N - u.n, normalize(frame.keyDir.xyz + vec3f(0.0, 0.6, 0.0))); u.gi *= clamp(pow(e, 1.5 - 1.05 * body) * side, mix(0.45, 0.78, body), mix(1.9, 1.35, body)); }
  // direct sun or moon
  let L = frame.keyDir.xyz; let near = shadowAt(p, vz); let sh = near.x * gv.z;
  let full = frame.keyCol.rgb * gv.z * shade(S, L, 0.0); var c = full * near.x;
  if (cls == 1u) { // thin leaves and cloth pass light
    let back = sat(-dot(N, L)); let deep = 1.0 - min(alb.r, min(alb.g, alb.b)) / max(max(alb.r, max(alb.g, alb.b)), 1e-4);
    let tint = mix(vec3f(0.5), vec3f(0.95, 1.1, 0.45), smoothstep(0.25, 0.55, deep)); // what a leaf lets through is yellower than the leaf; pale cloth keeps its colour and lets less through
    c += frame.keyCol.rgb * textureLoad(shadowTex, p, 0).r * alb * tint * (back * 0.75 + 0.25 * pow(sat(dot(-V, L)), 6.0)) / PI;
  }
  // street lamps, headlights
  var ll = vec3f(0.0); var top = vec3f(0.0); var topL = vec4f(0.0); // the strongest of them, with its direction and distance
  let oneSided = cls == 0u || cls == 2u || cls == 3u || cls == 4u;
#ifdef CARS
  let painted = cls == 3u && isCarPaint(metal); // the hood of a low car is not the ground below it
  let beside = N.y > 0.6 && !painted && vz < 60.0 && nearCar(P.xz); // there every lamp throws its own shadow: if only the strongest did, two lamps of the same strength would share the pixels among them like a swarm of dots
#endif
  let cell = lampCell(P.xz);
  if (cell >= 0 && frame.sunDir.w > 0.01) {
    let lc = lightCells[cell]; // (in front of these lists: how far every lamp gets before a building stops it, reach.ts)
    for (var i = 0u; i < min(lc.y, 24u); i++) {
      let li = lightIdx[lc.x + i]; let lt = lights[li]; let d = lt.pos - P; let d2 = dot(d, d); if (d2 > lt.range * lt.range) { continue; }
      let l = d / sqrt(d2); var att = sq(sat(1.0 - sq(d2 / (lt.range * lt.range)))) / (d2 + 0.6); if (lt.cosCone > -0.99) { let cs = dot(-l, lt.dir); if (lt.kind > 0.5) { att *= smoothstep(lt.cosCone, lt.cosCone + 0.27, cs) * min(4.0, 1.0 / (cs * cs)); } else { att *= smoothstep(lt.cosCone, lt.cosCone + 0.35, cs); } } // the lens of a street lamp throws most of its light far along the road
      if (att <= 1e-6 || (oneSided && dot(N, l) <= 0.0)) { continue; } // outside its cone or behind the wall: spare the shading
      let far = max(abs(d.x) + abs(d.z), 1e-4); let ax = -d.x / far; let turn = clamp(select(3.0 + ax, 1.0 - ax, d.z <= 0.0) * 16.0, 0.0, 63.999); let w0 = u32(turn); let w1 = (w0 + 1u) & 63u;
      let wall = far * mix(f32((lightIdx[li * 32u + (w0 >> 1u)] >> ((w0 & 1u) * 16u)) & 65535u), f32((lightIdx[li * 32u + (w1 >> 1u)] >> ((w1 & 1u) * 16u)) & 65535u), fract(turn)) / 65535.0; // above 1: behind the first wall
      if (wall > 1.0) { att *= 1.0 - smoothstep(0.6, 1.6, length(d.xz) * (1.0 - 1.0 / wall)); if (att <= 1e-6) { continue; } }
      var q = lt.color * att * shade(S, l, 0.09);
#ifdef CARS
      if (beside) { q *= besideCars(P, l, sqrt(d2)); }
#endif
      ll += q; if (lum(q) > lum(top)) { top = q; topL = vec4f(l, sqrt(d2)); }
    }
  }
  ll *= frame.sunDir.w; top *= frame.sunDir.w;
  let dc = vec2i(floor((P.xz - uniform.dynOrigin.xy) * uniform.dynOrigin.z)); let dn = i32(uniform.dynOrigin.w);
  if (frame.count.z > 0u && all(dc >= vec2i(0)) && all(dc < vec2i(dn))) {
    for (var i = 0; i < 12; i++) { // DYN_SLOTS in renderer.ts
      let li = dynCells[(dc.y * dn + dc.x) * 12 + i]; if (li == 0xffffffffu) { break; }
      let lt = lights[li]; let d = lt.pos - P; let d2 = dot(d, d); if (d2 > lt.range * lt.range) { continue; }
      let l = d / sqrt(d2); var att = sq(sat(1.0 - sq(d2 / (lt.range * lt.range)))) / (d2 + 0.6); if (lt.cosCone > -0.99) { att *= smoothstep(lt.cosCone, min(lt.cosCone + 0.13, 0.999), dot(-l, lt.dir)); }
#ifdef CARS
      if (dist < 4.0) { att *= shielded(P, lt.pos); }
#endif

      if (att <= 1e-6 || (oneSided && dot(N, l) <= 0.0)) { continue; }
      var q = vec3f(0.0);
      if (lt.kind < 0.0 && cls == 0u && rough < 0.6) { // one light for both lamps of a vehicle: it falls on the road from the middle, but a wet road mirrors each of them
        let side = normalize(vec3f(lt.dir.z, 0.0, -lt.dir.x)) * lt.kind; let r2 = max(rough, 0.09);
        q = lt.color * att * (alb / PI * sat(dot(N, l)) + 0.5 * (shine(N, V, nv, normalize(d + side), f0, r2) + shine(N, V, nv, normalize(d - side), f0, r2)));
      } else { q = lt.color * att * shade(S, l, 0.09); }
#ifdef CARS
      if (beside) { q *= besideCars(P, l, sqrt(d2)); }
#endif
      ll += q; if (lum(q) > lum(top)) { top = q; topL = vec4f(l, sqrt(d2)); }
    }
  }
  if (topL.w > 0.4 && vz < 60.0 && lum(top) > 0.12 * lum(ll) && lum(top) > 0.02 * lum(alb * frame.ambUp.rgb)) {
    let open = lampSeen(P, N, topL.xyz, min(1.9, topL.w - 0.3), vz, noise1(id.xy, frame.count.x, 8u));
    ll -= top * (1.0 - open) * (1.0 - smoothstep(40.0, 60.0, vz));
  }
  var sky = 1.0;
#ifdef CARS
  let flat_ = N.y > 0.6 && !painted && vz < 115.0; // vehicles press their mark into the ground under any sky
  if (flat_ || (P.y < 0.5 && frame.sunDir.w > 0.01)) { let k = belowCars(P); ll *= 1.0 - 0.93 * k.x; if (flat_) { sky = mix(k.y, 1.0, smoothstep(85.0, 115.0, vz)); u.gi *= sky; ll *= mix(1.0, sky, 0.5); } }
#endif
#endif
  // what is close by takes light from every side; pale things pass more of it on
  // (skin lets light through at ears, nose and fingers)
  let open = mix(near.y, 1.0, 0.35 * f32(cls == 5u)) * abs(gv.w); ll *= mix(1.0, open, 0.65);
  let ao3 = max(vec3f(open), ((vec3f(open) * (2.0404 * alb - 0.3324) + (-4.7951 * alb + 0.6417)) * open + (2.7552 * alb + 0.6903)) * open);
  c += ll;
  // bounce light and reflections
  let ao = open; let R = reflect(-V, N);
#ifdef METRO
  let soft = u.gi;
#else
  // how much of the sky this spot sees: the light that really arrives against the light under an open sky. Without it the road under an expressway and the back of a porch shone as if nothing stood above them
  let free = sat(1.25 * lum(u.gi) / max(lum(skyIrr(N)) * sky, 1e-6));
  let soft = mix(u.gi, skyIrr(normalize(mix(R, N, S.rough))) * sky, 0.35 * free);
#endif
  let sharp = mix(soft, u.refl.rgb, u.refl.a * (1.0 - smoothstep(0.48, 0.6, rough))) * mix(1.0, ao, sat(rough * 1.5));
  if (cls == 3u) { let fc = S.clear * (S.coat + (1.0 - S.coat) * pow5(1.0 - nv)); c += (u.gi * alb * ao3 + soft * ao * envBRDF(f0, S.rough, nv)) * (1.0 - fc) + sharp * fc; }
  else { c += u.gi * alb * ao3 + sharp * envBRDF(f0, rough, nv) * select(1.0, 0.4, cls == 7u); if (cls == 7u) { c += soft * ao * (alb * 0.6 + 0.4 * lum(alb) + 0.012) * pow(1.0 - nv, 3.0) * 0.8; } }
  var tr = 1.0; if (cls == 2u) { tr = 1.0 - lum(F_Schlick(f0, nv)); } else if (cls == 3u) { tr = 1.0 - S.coat; } c += ge * tr;
#ifdef METRO
  let turned = 0.0; let sh = near.x;
#else
  // somebody's shadow comes or goes: the picture then must not hold on to what it remembers of this spot (taa.wgsl)
  // (not on outlines: there one frame hits the wall and the next one the sky)
  let turned = near.w * smoothstep(0.35, 0.65, abs(near.x - near.z)) * smoothstep(0.1, 0.3, lum(full) * abs(near.x - near.z) / max(lum(c) + lum(full) * max(near.z - near.x, 0.0), 1e-6));
  // from a mile away on everything melts into the horizon, the modelled city as well as the land around it, which has done so already (melt.wgsl). The lake has its own way (waterlight.wgsl)
  if (dist > HAZE_FROM && ga.a < 0.06 && !(cls == 4u && gv.w > 0.5)) { c = mix(c, hazeColor(-V), hazeAt(dist) * smoothstep(HAZE_FROM, HAZE_FULL, dist)); }
  // the air is worked out for blocks of pixels and remembered for some frames: before something thin or quick that is close (a wiper, a post, somebody walking by) that is the haze of the street
  // behind it. There can never be more of it than fits between the eye and this spot, in the thickest air of volume.wgsl
  let fog = frame.wx1.y; let thick = 0.000045 * frame.misc.x + 0.00055 * max(frame.wx0.x, frame.wx0.y * 1.2) + 0.00004 * frame.wx2.z + 1.45 * (0.010 * fog * fog + 0.0016 * fog);
  let most = 1.0 - exp(-thick * dist); let veil = min(1.0, most / max(1.0 - vol.a, 1e-5)); c = c * (1.0 - (1.0 - vol.a) * veil) + vol.rgb * veil;
#endif
  let dm = u32(uniform.debugMode);
  if (dm == 1u) { c = base; } else if (dm == 2u) { c = N * 0.5 + 0.5; } else if (dm == 3u) { c = vec3f(sh); } else if (dm == 4u) { c = u.gi; } else if (dm == 5u) { c = u.refl.rgb * u.refl.a; } else if (dm == 6u) { c = vec3f(rough, metal, ao); } else if (dm == 7u) { c = ge; } else if (dm == 8u) { c = ll; }
  if (!finite3(c)) { c = vec3f(0.0); } // one bad pixel would otherwise reach bloom, exposure and history
  textureStore(outTex, p, vec4f(min(max(c, vec3f(0.0)), vec3f(20000.0)), turned));
}
