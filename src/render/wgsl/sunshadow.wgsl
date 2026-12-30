#include "frame"
#include "common"
#include "rt"
#ifdef METRO
#include "metro_rt"
#include "metro_light"
#endif
#include "world"
// One jittered ray per pixel towards the sun/moon disc through the city BVH, combined with near shadow maps that hold
// everything too detailed or too mobile for the BVH (people, cars, trees, street furniture).
var gbN: texture_2d<f32>;
var gbDepth: texture_depth_2d;
var gbA: texture_2d<f32>;
var gbV: texture_2d<f32>;
var before: texture_2d<f32>; // what this pass wrote in the last frame
#include "sunfloor"
var sm0: texture_depth_2d;
var sm1: texture_depth_2d;
var outTex: texture_storage_2d<rgba16float, write>;
#ifdef WOODS
#include "canopy"
#endif
/** On the land as it lies, not on the flat world. */
fn seenAt(uv: vec2f, z: f32) -> vec3f { let h = frame.invViewProj * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, z, 1.0); return h.xyz / h.w; }
fn smDepth(c: u32, q: vec2i) -> f32 { if (c == 0u) { return textureLoad(sm0, q, 0); } return textureLoad(sm1, q, 0); }
/** How far a pixel reaches over the surface it shows, from its lower to its upper edge. */
fn patchOf(P: vec3f, N: vec3f) -> vec3f {
  let to = P - frame.camPos.xyz; let d = normalize(to); let up = frame.camUp.xyz * (dot(to, frame.camFwd.xyz) * 2.0 * frame.camFwd.w / frame.res.y); let dn = dot(d, N); let r = up - d * (dot(up, N) / min(dn, -0.06)); return r * min(1.0, 0.4 / max(length(r), 1e-4));
}
fn cascade(c: u32, P: vec3f, N: vec3f, rot: vec2f, nl: f32) -> vec2f { // x = visibility, y = weight
  let texel = select(frame.shadowInfo.z, frame.shadowInfo.w, c == 1u);
  let Q = P + N * texel * (1.2 + 2.0 * (1.0 - nl));
  var h: vec4f; if (c == 0u) { h = frame.shadowVP0 * vec4f(Q, 1.0); } else { h = frame.shadowVP1 * vec4f(Q, 1.0); }
  let uv = h.xy * vec2f(0.5, -0.5) + 0.5; let e = min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y));
  if (e < 0.01 || h.z < 0.0 || h.z > 1.0) { return vec2f(1.0, 0.0); }
  let size = vec2f(textureDimensions(sm0)); let depthRange = 600.0;
  // blocker search
  var blk = 0.0; var nb = 0.0; let R = select(0.10, 0.22, c == 1u) / texel;
  for (var i = 0; i < 6; i++) {
    let a = (f32(i) + 0.5) / 6.0; let t = a * 11.0; let o = vec2f(cos(t), sin(t)) * sqrt(a); let oo = vec2f(o.x * rot.x - o.y * rot.y, o.x * rot.y + o.y * rot.x) * R;
    let d = smDepth(c, vec2i(uv * size + oo)); if (d > h.z) { blk += d; nb += 1.0; }
  }
  if (nb < 0.5) { return vec2f(1.0, smoothstep(0.01, 0.06, e)); }
  let dist = (blk / nb - h.z) * depthRange; let pen = min(dist * frame.keyDir.w * 1.6 / texel, 14.0);
  var v = 0.0;
  if (pen < 1.5) {
    // Whatever is close above the ground has an edge finer than a pixel, and where a vehicle has just driven on there is no frame before to smooth it with: its shadow would run in steps that jump.
    // So the pixel asks along its whole patch of ground how much of it is covered, between the squares of the map.
    var dh: vec4f; if (c == 0u) { dh = frame.shadowVP0 * vec4f(patchOf(P, N), 0.0); } else { dh = frame.shadowVP1 * vec4f(patchOf(P, N), 0.0); }
    let along = dh.xy * vec2f(0.5, -0.5) * size; let wide = smoothstep(0.9, 1.8, length(along)); var close = 0.0;
    // Close by a pixel is finer than the map, and the squares would show along the edge as steps. There sixteen of them are weighed around the place, and the soft edge that comes of it is drawn together again: a straight line.
    if (wide < 1.0) {
      let g = uv * size - 0.5; let m = floor(g); let t = g - m; let q = vec2i(m) - 1; let wx = vec4f(1.0 - t.x, 2.0 - t.x, 1.0 + t.x, t.x); let wy = vec4f(1.0 - t.y, 2.0 - t.y, 1.0 + t.y, t.y);
      for (var j = 0; j < 4; j++) { for (var i = 0; i < 4; i++) { close += select(wx[i] * wy[j], 0.0, smDepth(c, q + vec2i(i, j)) > h.z); } }
      close = sat((close / 16.0 - 0.5) * 1.7 + 0.5); if (wide <= 0.0) { return vec2f(close, smoothstep(0.01, 0.06, e)); }
    }
    for (var i = 0; i < 4; i++) {
      let f = (f32(i) - 1.5) * 0.42; let g = uv * size + along * f - 0.5; let m = floor(g); let t = g - m; let q = vec2i(m); let hz = h.z + dh.z * f;
      let a = select(1.0, 0.0, smDepth(c, q) > hz); let b = select(1.0, 0.0, smDepth(c, q + vec2i(1, 0)) > hz); let d = select(1.0, 0.0, smDepth(c, q + vec2i(0, 1)) > hz); let k = select(1.0, 0.0, smDepth(c, q + vec2i(1, 1)) > hz);
      v += mix(mix(a, b, t.x), mix(d, k, t.x), t.y);
    }
    return vec2f(mix(close, v / 4.0, wide), smoothstep(0.01, 0.06, e));
  }
  for (var i = 0; i < 8; i++) {
    let a = (f32(i) + 0.5) / 8.0; let t = a * 17.0 + 1.0; let o = vec2f(cos(t), sin(t)) * sqrt(a); let oo = vec2f(o.x * rot.x - o.y * rot.y, o.x * rot.y + o.y * rot.x) * pen;
    v += select(1.0, 0.0, smDepth(c, vec2i(uv * size + oo)) > h.z);
  }
  return vec2f(v / 8.0, smoothstep(0.01, 0.06, e));
}
/** How much of the surroundings is closed off by things within arm's reach: darkens where shoes meet the ground, under collars, in door corners. */
fn nearby(id: vec2u, seen: vec3f, slope: vec2f, N: vec3f, vz: f32) -> f32 {
  let R = 0.5 + 0.012 * vz; let px = min(R / (vz * 2.0 * frame.camFwd.w) * frame.res.y, 0.16 * frame.res.y); if (px < 2.0) { return 1.0; }
  let turn = noise1(id, frame.count.x, 6u) * TAU; let step = noise1(id, frame.count.x, 7u); var s = 0.0;
  for (var i = 0; i < 10; i++) {
    let a = (f32(i) + step) / 10.0; let t = turn + f32(i) * 2.39996; let q = vec2i(vec2f(id) + 0.5 + vec2f(cos(t), sin(t)) * (a * a * px + 1.0)); let e = clamp(q, vec2i(0), vec2i(frame.res.xy) - 1);
    let d = textureLoad(gbDepth, e, 0); let there = f32(all(q == e)) * f32(d > 0.0); var v = seenAt((vec2f(q) + 0.5) * frame.res.zw, max(d, 1e-9)) - seen; v.y -= dot(slope, v.xz); let d2 = dot(v, v); let far = 1.0 - d2 / (R * R);
    // samples lie closer together near the centre: weigh them by the ring they stand for
    s += there * max(dot(v, N) - 0.004 - 0.0016 * vz, 0.0) / (sqrt(d2) + 0.01) * max(far, 0.0) * (0.35 + 1.3 * a);
  }
  return sq(1.0 - sat(s / 10.0 * 1.15));
}
/** The last hand's breadth towards the sun, looked up in the depth image: the shadow maps are too coarse for soles, chair legs and kerbs. */
fn contact(seen: vec3f, slope: vec2f, N: vec3f, L: vec3f, vz: f32, jit: f32) -> f32 {
  let len = 0.16 + 0.012 * vz; let ro = seen + N * (0.004 + 0.0012 * vz); let a = frame.viewProj * vec4f(ro, 1.0); let b = frame.viewProj * vec4f(ro + vec3f(L.x, L.y + dot(slope, L.xz), L.z) * len, 1.0); if (b.w < 0.1) { return 1.0; }
  let sa = vec3f(a.xy / a.w, 1.0 / a.w); let sb = vec3f(b.xy / b.w, 1.0 / b.w);
  var lit = 1.0; var going = true; let top = vec2i(frame.res.xy) - 1; // (all looks first: one that waits for the answer of the one before takes the chip far longer)
  for (var i = 0; i < 9; i++) {
    let t = (f32(i) + jit) / 9.0; let p = mix(sa, sb, t * (0.4 + 0.6 * t)); let uv = p.xy * vec2f(0.5, -0.5) + 0.5; let d = textureLoad(gbDepth, clamp(vec2i(uv * frame.res.xy), vec2i(0), top), 0);
    let behind = 1.0 / p.z - frame.camUp.w / max(d, 1e-9); let off = (min(uv.x, uv.y) <= 0.0) | (max(uv.x, uv.y) >= 1.0); let met = (d > 0.0) & (behind > 0.003 + 0.0012 * vz) & (behind < 0.12 + 0.01 * vz);
    lit = select(lit, smoothstep(0.55, 1.0, t), going & !off & met); going = going & !off & !met;
  }
  return lit;
}
/** Mean sun on this spot in the frames before, or `now` if nothing is known about it. */
fn mean(id: vec2u, uv: vec2f, now: f32) -> f32 {
  let q = uv - textureLoad(gbV, id, 0).xy; if (any(q <= vec2f(0.0)) || any(q >= vec2f(1.0))) { return now; }
  let w = textureLoad(before, vec2i(q * frame.res.xy), 0).w; return select(now, w - 1.0, w >= 1.0);
}
#ifndef METRO
/** On the floor of the Great Hall of Union Station: under a roof, but the sun comes in through real windows. Its middle in the world and its half size, from HX, ZN, ZS in src/models/landmarks/union-hall.ts and the place of the station in union-station.ts: whoever moves the hall moves this. */
fn halled(p: vec2f) -> bool { return DOWNTOWN && all(abs(p - vec2f(-23.9, 203.7)) < vec2f(40.0, 14.0)); }
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(vec2f(id.xy) >= frame.res.xy)) { return; }
  let z = textureLoad(gbDepth, id.xy, 0); if (z <= 0.0) { textureStore(outTex, id.xy, vec4f(1.0, 1.0, 1.0, 0.0)); return; }
  let uv = (vec2f(id.xy) + 0.5) * frame.res.zw; let seen = seenAt(uv, z); let land = landUnder(seen); let P = vec3f(seen.x, seen.y - land.x, seen.z); let vz = frame.camUp.w / z;
  let N = octDecode(textureLoad(gbN, id.xy, 0).xy); let ao = nearby(id.xy, seen, land.yz, N, vz); let L = frame.keyDir.xyz; let nl = dot(N, L); let leaf = classOf(textureLoad(gbA, id.xy, 0).a) == 1u;
  // behind a closed cloud cover the sun adds less than one per cent: not worth a ray
  if ((nl <= 0.0 && !leaf) || lum(frame.keyCol.rgb) < max(1e-5, 0.03 * lum(frame.amb.rgb))) { textureStore(outTex, id.xy, vec4f(0.0, ao, 0.0, 1.0)); return; } // (w = 1: dark for good)
  if ((frame.count.y & 2u) == 0u) { textureStore(outTex, id.xy, vec4f(1.0, ao, 1.0, 2.0)); return; } // switched off in the settings (RT_FLAG in frame.ts): sun wherever a surface turns to it
  let dist = length(P - frame.camPos.xyz);
  let u = vec2f(noise1(id.xy, frame.count.x, 1u), noise1(id.xy, frame.count.x, 2u)); let ang = u.x * TAU; let rot = vec2f(cos(ang), sin(ang));
  var vis = 1.0;
  let nearOnly = (frame.count.y & 16u) != 0u;
  if (dist < select(frame.shadowInfo.y * 1.3, frame.shadowInfo.x * 2.1, nearOnly)) {
    let a = cascade(0u, P, N, rot, max(nl, 0.0)); var b = vec2f(1.0, 0.0); if (!nearOnly && a.y < 1.0) { b = cascade(1u, P, N, rot, max(nl, 0.0)); }
    vis = mix(mix(1.0, b.x, b.y), a.x, a.y);
  }
#ifdef WOODS
  if (vis > 0.0) { vis *= throughLeaves(P + N * 0.2, L, id.xy, select(0.2, 5.0, leaf)); if (vis < 0.015) { vis = 0.0; } }
#endif
  if (vis > 0.0 && dist < select(70.0, 20.0, nearOnly) && !leaf) { vis *= contact(seen, land.yz, N, L, vz, u.x); }
  if (vis > 0.0) {
    // skip rays where the swept height field is unambiguous
    let q = P.xz + N.xz * 3.2; let off = sunGrain(q); var lo = 1e9; var hi = -1e9;
    for (var i = 0; i < 5; i++) { let o = vec2f(select(select(0.0, 1.0, i == 1), -1.0, i == 2), select(select(0.0, 1.0, i == 3), -1.0, i == 4)) * off; let h = sunFloor(q + o); lo = min(lo, h); hi = max(hi, h); }
    let inside = inWorld(P.xz, 10.0);
    if (inside && P.y < lo - 7.0 && N.y > 0.7 && !halled(P.xz)) { vis = 0.0; }
    else if (!(inside && P.y > hi + 9.0 && N.y > 0.7)) {
      let m = onb(L); let r = sqrt(u.y) * frame.keyDir.w; let rd = normalize(L + m[0] * (rot.x * r) + m[1] * (rot.y * r));
      if (traceAny(P + N * (0.015 + dist * 0.0007), rd, 1600.0)) { vis = 0.0; }
    }
  }
  let m = mean(id.xy, uv, vis); textureStore(outTex, id.xy, vec4f(vis, ao, m, 1.0 + mix(m, vis, 0.25)));
}
#else
/** People and bags are not in the tree: the picture itself tells whether one stands in the way, over the first two metres. */
fn unhindered(ro: vec3f, l: vec3f, len: f32, vz: f32, jit: f32) -> f32 {
  let a = frame.viewProj * onLand(ro); let b = frame.viewProj * onLand(ro + l * len); if (b.w < 0.1) { return 1.0; } let sa = vec3f(a.xy / a.w, 1.0 / a.w); let sb = vec3f(b.xy / b.w, 1.0 / b.w);
  for (var i = 0; i < 14; i++) {
    let t = (f32(i) + jit) / 14.0; let p = mix(sa, sb, t * (0.25 + 0.75 * t)); let uv = p.xy * vec2f(0.5, -0.5) + 0.5; if (any(uv <= vec2f(0.0)) || any(uv >= vec2f(1.0))) { return 1.0; }
    let d = textureLoad(gbDepth, vec2i(uv * frame.res.xy), 0); if (d <= 0.0) { continue; } let behind = 1.0 / p.z - frame.camUp.w / d; if (behind > 0.006 + 0.0015 * vz && behind < 0.36 + 0.012 * vz) { return smoothstep(0.7, 1.0, t); }
  }
  return 1.0;
}
/** Below ground x is what one sees of the lamps: every pixel looks at one spot of one row, taken more often the more light it should bring, and the frames are averaged. z is the sun, on the stairs. */
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(vec2f(id.xy) >= frame.res.xy)) { return; } let deep = mLight[0].x > 1.5; let z = textureLoad(gbDepth, id.xy, 0); if (z <= 0.0) { if (deep) { textureStore(outTex, id.xy, vec4f(1.0, 1.0, 1.0, 0.0)); } return; }
  let uv = (vec2f(id.xy) + 0.5) * frame.res.zw; let seen = seenAt(uv, z); let land = landUnder(seen); let P = vec3f(seen.x, seen.y - land.x, seen.z); if (!below(P)) { return; } let vz = frame.camUp.w / z; let N = octDecode(textureLoad(gbN, id.xy, 0).xy); let ao = nearby(id.xy, seen, land.yz, N, vz); let ro = P + N * (0.006 + 0.0008 * vz);
  var q = noise1(id.xy, frame.count.x, 1u); let q2 = noise1(id.xy, frame.count.x, 2u); let q3 = noise1(id.xy, frame.count.x, 3u); var sum = 0.0; var pick = 0u; var vis = 1.0; var part = 0;
  for (var i = 0u; i < rows(); i++) {
    let r = rowAt(i); let k = reach(r, P); if (k <= 0.0) { continue; } let v = rowIrr(r, P, N, 0.0); let w = lum(r.c) * k * (max(dot(v, N), 0.0) + 0.02 * length(v)); if (w <= 0.0) { continue; }
    sum += w; let s = w / sum; if (q < s) { pick = i; q /= s; } else { q = (q - s) / max(1.0 - s, 1e-5); }
  }
  if (sum > 1e-5) {
    let r = rowAt(pick); var A = r.a - P; var B = A + r.u * r.len; let da = dot(A, N); let db = dot(B, N); if (da < 0.0 && db > 0.0) { A = mix(A, B, da / (da - db)); } else if (db < 0.0 && da > 0.0) { B = mix(B, A, db / (db - da)); }
    let l1 = dot(A, r.u); let l2 = dot(B, r.u); let D = A - r.u * l1; let d2 = max(dot(D, D), 1e-3); let x = mix(l1 / sqrt(d2 + l1 * l1), l2 / sqrt(d2 + l2 * l2), q2); // even in the angle's sine: where the row is near, more often
    let to = D + r.u * (sqrt(d2) * x / sqrt(max(1.0 - x * x, 1e-5))) + normalize(vec3f(-r.u.z, 0.0, r.u.x)) * ((q3 - 0.5) * 0.9 * r.w); let len = length(to); let rd = to / len;
    if (dot(rd, N) > 0.0) { if (mAny(ro, rd, len - 0.09)) { vis = 0.0; } else if (carNear(ro, rd, len - 0.09, &part) > 0.0) { vis = 0.0; } else if (vz < 45.0) { vis = unhindered(ro, rd, min(2.2, len - 0.3), vz, q); } }
  }
  let nearOnly = (frame.count.y & 16u) != 0u;
  var sun = 0.0; let L = frame.keyDir.xyz; let nl = dot(N, L);
  if (!deep && nl > 0.0 && lum(frame.keyCol.rgb) > max(1e-5, 0.03 * lum(frame.amb.rgb))) {
    let ang = q2 * TAU; let rot = vec2f(cos(ang), sin(ang)); let a = cascade(0u, P, N, rot, nl); var b = vec2f(1.0, 0.0); if (!nearOnly && a.y < 1.0) { b = cascade(1u, P, N, rot, nl); } sun = mix(mix(1.0, b.x, b.y), a.x, a.y); if (sun > 0.0 && vz < 70.0) { sun *= contact(seen, land.yz, N, L, vz, q2); }
    if (sun > 0.0) { let m = onb(L); let r = sqrt(q3) * frame.keyDir.w; let rd = normalize(L + m[0] * (rot.x * r) + m[1] * (rot.y * r)); if (mAny(ro, rd, 40.0) || traceAny(ro, rd, 1600.0)) { sun = 0.0; } }
  }
  let m = mix(mean(id.xy, uv, vis), vis, 0.14); textureStore(outTex, id.xy, vec4f(m, ao, select(sun, m, deep), 1.0 + m));
}
#endif
