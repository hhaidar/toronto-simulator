#include "frame"
#include "common"
#include "sky"
#include "rt"
#ifdef METRO
#include "metro_rt"
#include "metro_light"
#include "metro_hit"
#else
#include "texinfo"
#include "facade"
#include "hit"
#endif
#ifdef CARS
#include "cars"
#ifdef MODE_REFL
#include "carmirror"
#endif
#endif
// Half-resolution ray tracing. MODE 0 = diffuse bounce light, MODE 1 = reflections.
var gbA: texture_2d<f32>;
var gbN: texture_2d<f32>;
var gbDepth: texture_depth_2d;
// last frame's resolved HDR image, display resolution
var history: texture_2d<f32>;
var historySampler: sampler;
var outTex: texture_storage_2d<rgba16float, write>;
uniform halfRes: vec4f;

fn worldAt(uv: vec2f, z: f32) -> vec3f {
  let h = frame.invViewProj * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, z, 1.0); return offLand(h.xyz / h.w);
}
fn viewZ(d: f32) -> f32 { return frame.camUp.w / max(d, 1e-7); }

/** Look for the ray in the depth buffer first: catches cars, people, trees and signs that are not in the BVH. */
fn screenTrace(ro: vec3f, rd: vec3f, tmax: f32, jit: f32, steps: i32, hit: ptr<function, vec4f>) -> bool {
  let a = frame.viewProj * onLand(ro); var b = frame.viewProj * onLand(ro + rd * tmax); if (b.w < 0.15) { b = frame.viewProj * onLand(ro + rd * (tmax * sat((a.w - 0.15) / (a.w - b.w)))); } // not past the eye
  let sa = vec3f(a.xy / a.w, 1.0 / a.w); let sb = vec3f(b.xy / b.w, 1.0 / b.w);
  // clip to the screen
  var k = 1.0; let del = sb.xy - sa.xy;
  if (del.x > 1e-6) { k = min(k, (1.0 - sa.x) / del.x); } else if (del.x < -1e-6) { k = min(k, (-1.0 - sa.x) / del.x); }
  if (del.y > 1e-6) { k = min(k, (1.0 - sa.y) / del.y); } else if (del.y < -1e-6) { k = min(k, (-1.0 - sa.y) / del.y); }
  let se = mix(sa, sb, sat(k)); let n = f32(steps); var prevT = 0.0;
  for (var i = 0; i < steps; i++) {
    let s = (f32(i) + jit) / n; let t = s * s * 0.35 + s * 0.65; let p = mix(sa, se, t);
    let uv = p.xy * vec2f(0.5, -0.5) + 0.5; let px = vec2i(uv * frame.res.xy);
    let d = textureLoad(gbDepth, px, 0);
    let zr = 1.0 / p.z; let zs = viewZ(d);
    if (d > 0.0 && zr > zs + 0.02 && zr < zs + 0.5 + zr * 0.06) { // passed behind something: refine once
      var lo = prevT; var hi = t;
      for (var j = 0; j < 4; j++) { let m = 0.5 * (lo + hi); let q = mix(sa, se, m); let quv = q.xy * vec2f(0.5, -0.5) + 0.5; let qz = viewZ(textureLoad(gbDepth, vec2i(quv * frame.res.xy), 0)); if (1.0 / q.z > qz + 0.02) { hi = m; } else { lo = m; } }
      let q = mix(sa, se, hi); let quv = q.xy * vec2f(0.5, -0.5) + 0.5; let dd = textureLoad(gbDepth, vec2i(quv * frame.res.xy), 0);
      if (abs(1.0 / q.z - viewZ(dd)) > 0.35 + 0.05 * viewZ(dd)) { prevT = t; continue; }
      let w = worldAt(quv, dd); *hit = vec4f(quv, dd, length(w - ro));
      return true;
    }
    prevT = t;
  }
  return false;
}
fn historyAt(w: vec3f) -> vec4f {
  let c = frame.prevViewProjU * onLand(w); if (c.w < 0.05) { return vec4f(0.0); }
  let uv = c.xy / c.w * vec2f(0.5, -0.5) + 0.5; let e = min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y));
  if (e < 0.0) { return vec4f(0.0); }
  return vec4f(textureSampleLevel(history, historySampler, uv, 0.0).rgb, smoothstep(0.0, 0.05, e));
}

#ifdef MODE_GI
var gbV: texture_2d<f32>;
var halfPrev: texture_2d<f32>;
var giOld: texture_2d<f32>; // the bounce light of the last frame; alpha: how many rays it knows
/**
 * Where a spot has already gathered many rays and still shows the same surface, a new one goes out every second frame only, in tiles of 8 x 8 points that take turns (denoise.wgsl leaves them alone meanwhile).
 * As soon as the light changes there the memory is cut short, and the rays are back in the next frame.
 */
fn rests(id: vec2u, uv: vec2f, P: vec3f, N: vec3f) -> bool {
  if (!tileRests(id, frame.count.x)) { return false; }
  let size = vec2i(uniform.halfRes.xy); let before = frame.prevViewProjU * onLand(P); let expectZ = before.w; let old = uv - textureLoad(gbV, vec2u(uv * frame.res.xy), 0).xy; let rideZ = select(expectZ, (frame.viewProjU * onLand(P)).w, ridesAlong(old - frame.jitter.xy, before, frame.outRes.xy)); let hp = old * uniform.halfRes.xy - 0.5; let b = floor(hp); let f = hp - b; var ws = 0.0;
  for (var i = 0; i < 4; i++) {
    let o = vec2f(f32(i & 1), f32(i >> 1)); let q = vec2i(b + o); if (any(q < vec2i(0)) || any(q >= size)) { continue; }
    let gp = textureLoad(halfPrev, q, 0); if (gp.z < 0.0 || min(abs(gp.z - expectZ), abs(gp.z - rideZ)) > 0.06 * expectZ + 0.08 || dot(octDecode(gp.xy), N) < 0.85) { continue; }
    if (textureLoad(giOld, q, 0).a < CALM) { return false; } ws += mix(1.0 - f.x, f.x, o.x) * mix(1.0 - f.y, f.y, o.y);
  }
  return ws > 0.3;
}
#endif
#ifndef METRO
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (f32(id.x) >= uniform.halfRes.x || f32(id.y) >= uniform.halfRes.y) { return; }
  let fi = frame.count.x;
  let off = vec2u(fi & 1u, (fi >> 1u) & 1u) ^ vec2u((id.x + id.y) & 1u, 0u);
  let px = min(id.xy * 2u + off, vec2u(frame.res.xy) - 1u);
  let z = textureLoad(gbDepth, px, 0);
  if (z <= 0.0) { textureStore(outTex, id.xy, vec4f(0.0, 0.0, 0.0, 1e4)); return; }
  let uv = (vec2f(px) + 0.5) * frame.res.zw; let P = worldAt(uv, z);
  let gn = textureLoad(gbN, px, 0); let N = octDecode(gn.xy);
  let toCam = frame.camPos.xyz - P; let dist = length(toCam); let V = toCam / dist;
  let u = noise2(id.xy, fi, 3u); let r = noise1(id.xy, fi, 5u);
  let eps = 0.012 + dist * 0.0006; let pixel = 2.0 * frame.camFwd.w * frame.res.w;
#ifdef MODE_GI
  if (u32(textureLoad(gbA, px, 0).a * 255.0 + 0.5) == 4u) { textureStore(outTex, id.xy, vec4f(frame.ambUp.rgb * 0.5, 1e4)); return; } // water has no diffuse colour to light
  if (rests(id.xy, uv, P, N)) { textureStore(outTex, id.xy, vec4f(0.0, 0.0, 0.0, -2.0)); return; }
  let rd = cosineDir(N, u);
  let ro = P + N * eps;
  let h = traceClosest(ro, rd, 400.0);
  var hitT = h.t; var c: vec3f; var sh: vec4f; var done = false; var reach = 6.0;
#ifdef CARS
  var under = false; let tc = carHit(ro, rd, h.t, &under); if (tc > 0.0) { reach = min(reach, tc + 0.4); }
#endif
  if (screenTrace(ro, rd, min(h.t, reach), r, 8, &sh)) { // contact-range bounce and occlusion from people, cars, trees
    let hc = historyAt(worldAt(sh.xy, sh.z)); if (hc.a > 0.0) { c = hc.rgb; hitT = sh.w; done = true; }
  }
#ifdef CARS
  if (!done && tc > 0.0) { c = frame.ambUp.rgb * select(0.2, 0.015, under); hitT = tc; done = true; }
#endif
  if (!done) { c = shadeRay(h, ro, rd, 0.22, r); }
  let l = lum(c); let cap = 3.0 * lum(frame.ambUp.rgb) + mix(1.2, 0.3, frame.sunDir.w); if (l > cap) { c *= cap / l; } // tame fireflies
  textureStore(outTex, id.xy, select(vec4f(0.0, 0.0, 0.0, 1e4), vec4f(c, min(hitT, 1e4)), finite3(c)));
#else
  let rough = gn.z; let metal = gn.w;
  if (rough > 0.6) { textureStore(outTex, id.xy, vec4f(0.0, 0.0, 0.0, -1.0)); return; } // resolved from sky + GI instead: lighting.wgsl has faded the mirror image out by then (leaves and snow are at 0.62)
  var rd = reflect(-V, N); if (rough > 0.03) { rd = ggxReflect(V, N, rough, vec2f(u.x, u.y * 0.92)); }
  if (dot(rd, N) < 0.0) { rd = reflect(rd, N); }
  let ro = P + N * eps; let cone = pixel + rough * rough * 0.7;
  let h = traceClosest(ro, rd, 3500.0);
  var hitT = h.t; var c: vec3f; var sh: vec4f; var done = false; var reach = 90.0;
#ifdef CARS
  var under = false; let tc = carHit(ro, rd, h.t, &under); if (tc > 0.0) { reach = tc + 0.6; } // wet asphalt below a car mirrors its floor, not the sky
  if (metal > 0.5 && rough < 0.0165) { var seen = vec3f(0.0); let t = carSeen(ro, rd, min(h.t, 130.0), &seen); if (t > 0.0) { textureStore(outTex, id.xy, vec4f(min(seen, vec3f(60.0)), t)); return; } } // a mirror proper: who drives behind
#endif
  if (screenTrace(ro, rd, min(h.t + 0.5, reach), r, select(18, 28, rough < 0.3), &sh)) {
    let hc = historyAt(worldAt(sh.xy, sh.z)); if (hc.a > 0.0) { c = hc.rgb; hitT = sh.w; done = true; }
  }
#ifdef CARS
  if (!done && tc > 0.0) { // a vehicle outside the picture: its paint, windows and lamps, as in a mirror
    c = frame.ambUp.rgb * select(0.2, 0.015, under); hitT = tc; done = true;
    if (!under) { var skin = vec3f(0.0); let t = carSeen(ro, rd, min(h.t, tc + 8.0), &skin); if (t > 0.0) { c = min(skin, vec3f(60.0)); hitT = t; } }
  }
#endif
  if (!done) { c = shadeRay(h, ro, rd, cone, r); }
  let l = lum(c); let cap = select(60.0, mix(12.0, mix(6.0, 0.8, smoothstep(0.2, 0.45, rough)), frame.sunDir.w), rough > 0.1); if (l > cap) { c *= cap / l; }
  textureStore(outTex, id.xy, select(vec4f(0.0, 0.0, 0.0, 1e4), vec4f(c, min(hitT, 1e4)), finite3(c)));
#endif
}
#else
/** Below ground: a tree of its own for the rays. The light of the lamps is worked out without them, so a ray that meets a lamp brings nothing, except in a mirror. */
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (f32(id.x) >= uniform.halfRes.x || f32(id.y) >= uniform.halfRes.y) { return; }
  let fi = frame.count.x; let off = vec2u(fi & 1u, (fi >> 1u) & 1u) ^ vec2u((id.x + id.y) & 1u, 0u); let px = min(id.xy * 2u + off, vec2u(frame.res.xy) - 1u); let z = textureLoad(gbDepth, px, 0); let deep = mLight[0].x > 1.5;
  if (z <= 0.0) { if (deep) { textureStore(outTex, id.xy, vec4f(0.0, 0.0, 0.0, 1e4)); } return; }
  let uv = (vec2f(px) + 0.5) * frame.res.zw; let P = worldAt(uv, z); if (!below(P)) { return; } let gn = textureLoad(gbN, px, 0); let N = octDecode(gn.xy); let toCam = frame.camPos.xyz - P; let dist = length(toCam); let V = toCam / dist;
  let u = noise2(id.xy, fi, 3u); let r = noise1(id.xy, fi, 5u); let ro = P + N * (0.008 + dist * 0.0006); var sh: vec4f; var c = vec3f(0.0); var part = 0;
#ifdef MODE_GI
  if (rests(id.xy, uv, P, N)) { textureStore(outTex, id.xy, vec4f(0.0, 0.0, 0.0, -2.0)); return; }
  let rd = cosineDir(N, u); let mirror = 0.0; let far = 6.0; let steps = 8; let cap = 4.0;
#else
  let rough = gn.z; if (rough > 0.62) { textureStore(outTex, id.xy, vec4f(0.0, 0.0, 0.0, -1.0)); return; }
  var rd = reflect(-V, N); if (rough > 0.03) { rd = ggxReflect(V, N, rough, vec2f(u.x, u.y * 0.92)); } if (dot(rd, N) < 0.0) { rd = reflect(rd, N); }
  let mirror = max(1.0 - smoothstep(0.045, 0.075, rough), 0.002); let far = 90.0; let steps = select(18, 28, rough < 0.3); let cap = select(60.0, 6.0, rough > 0.1);
#endif
  let h = mClosest(ro, rd, 240.0); let tc = carNear(ro, rd, h.t, &part); var hitT = select(h.t, tc, tc > 0.0); var done = false;
  if (screenTrace(ro, rd, min(hitT + 0.4, far), r, steps, &sh)) {
    let hc = historyAt(worldAt(sh.xy, sh.z)); if (hc.a > 0.0) { let lamp = u32(textureLoad(gbA, vec2i(sh.xy * frame.res.xy), 0).a * 255.0 + 0.5) == 9u; c = select(hc.rgb, mix(vec3f(0.3), hc.rgb, mirror) * step(1e-3, mirror), lamp); hitT = sh.w; done = true; }
  }
  if (!done) { if (tc > 0.0) { c = shadeCar(part, ro + rd * tc, 1.0); } else { c = shadeBelow(h, ro, rd, mirror); } }
  let l = lum(c); if (l > cap) { c *= cap / l; }
  textureStore(outTex, id.xy, select(vec4f(0.0, 0.0, 0.0, 1e4), vec4f(c, min(hitT, 1e4)), finite3(c)));
}
#endif
