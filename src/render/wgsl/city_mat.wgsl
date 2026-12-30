//VERTEX
#include "frame"
attribute aPos: vec4f;
varying vW: vec3f;
varying @interpolate(flat, either) vId: f32;
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; o.position = frame.viewProj * onLand(input.aPos.xyz); o.vW = input.aPos.xyz - floor(frame.camPos.xyz / 32.0) * 32.0; o.vId = input.aPos.w; return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "texinfo"
#include "facade"
#include "weather"
#include "gbuffer"
varying vW: vec3f;
varying @interpolate(flat, either) vId: f32;
/** What lies on a flat roof, see src/world/covers.ts: grey gravel, white sheets welded together, tar in rolls, brown pebbles, sedum, pavers. `f` = size of a pixel. */
fn roofCover(cover: u32, seed: u32, p: vec2f, f: vec2f, blot: f32, t: Pbr) -> Surf {
  let k = hash1(seed, 71u); let turn = (seed & 1u) == 1u; let q = select(p, p.yx, turn); let g = select(f, f.yx, turn); var c = mix(vec3f(0.17, 0.165, 0.155), vec3f(0.34, 0.33, 0.32), k); var tint = t.tint; var rough = t.rough; var bump = 0.6; var soil = 0.5;
  switch cover {
    case 1u: { let seam = boxcov(fract(q.x / 1.9) * 1.9, 0.0, 0.07, g.x, 1.9); c = mix(vec3f(0.5, 0.5, 0.49), vec3f(0.63, 0.63, 0.61), k) * (1.0 - 0.16 * seam); tint = mix(vec3f(1.0), tint, 0.25); rough = 0.62; bump = 0.12; soil = 0.34; }
    case 2u: { let seam = boxcov(fract(q.x) , 0.0, 0.06, g.x, 1.0); c = mix(vec3f(0.066, 0.066, 0.07), vec3f(0.125, 0.12, 0.117), k) * (1.0 + 0.35 * seam); tint = mix(vec3f(1.0), tint, 0.5); rough = 0.8; bump = 0.25; }
    case 3u: { c = mix(vec3f(0.25, 0.205, 0.16), vec3f(0.35, 0.3, 0.24), k); }
    case 4u: { // sedum in drifts: green, straw and rust, by how wet it stands
      let a = vnoise(p * 0.34 + k * 90.0); let b = vnoise(p * 1.35 - k * 40.0); let m = sat(blot * 0.9 + a * 0.45 + b * 0.2 - 0.32); c = mix(vec3f(0.1, 0.128, 0.05), vec3f(0.19, 0.178, 0.086), smoothstep(0.3, 0.62, m)); c = mix(c, vec3f(0.21, 0.11, 0.065), 0.75 * smoothstep(0.6, 0.86, a * 0.7 + b * 0.3 + 0.12 * k)); c *= 0.8 + 0.4 * b; tint = mix(vec3f(1.0), tint, 0.7); rough = 0.95; bump = 0.8; soil = 0.2; }
    case 5u: { let s = 0.6; let i = floor(p / s); let line = max(boxcov(fract(p.x / s) * s, 0.0, 0.012, f.x, s), boxcov(fract(p.y / s) * s, 0.0, 0.012, f.y, s)); let one = (hash2f(i) - 0.5) * (1.0 - smoothstep(0.1, 0.5, max(f.x, f.y)));
      c = mix(vec3f(0.34, 0.33, 0.31), vec3f(0.44, 0.42, 0.385), k) * (1.0 + 0.16 * one) * (1.0 - 0.45 * line); tint = mix(vec3f(1.0), tint, 0.35); rough = 0.8; bump = 0.15; soil = 0.22; }
    default: {}
  }
  return Surf(c * tint * (1.0 - soil * 0.5 + soil * blot), rough, normalize(vec3f(t.n * bump, 1.0)), 0.0, vec3f(0.0), CLS_STD, 1.0, t.ao);
}
/** Which way a slope runs, to the nearest 64th of a radian. Multiplied by a place kilometres from the middle of the map, the smallest wavering from pixel to pixel would shift every shingle. */
fn steady(a: vec3f) -> vec3f { let t = round(atan2(a.z, a.x) * 64.0) / 64.0; return vec3f(cos(t), 0.0, sin(t)); }
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let wr = input.vW; let w = wr + floor(frame.camPos.xyz / 32.0) * 32.0; let dwx = dpdx(wr) * finer(); let dwy = dpdy(wr) * finer(); // (counted from near the camera: far from the middle of the map, differences between two pixels would drown in rounding)
  let rnd = noise1(vec2u(input.position.xy), frame.count.x, 0u);
  let vel = velocityOf(w, w); let dist = length(w - frame.camPos.xyz); let rd = (w - frame.camPos.xyz) / dist;
  if (input.vId < 0.0) { // roof
    let B = bldgs[u32(-input.vId - 0.5)]; let seed = B.info >> 16u; var gn = normalize(cross(dwy, dwx)); if (dot(gn, rd) > 0.0) { gn = -gn; }
    let part = u32(round((-input.vId - floor(-input.vId + 0.04)) / 0.08)); // what pitchedRoof() in city.ts says it is: 0 roof, 1 to 3 the wall of a gable, 4 its boards, 5 a pane
    if (part != 0u) {
      let along = steady(cross(vec3f(0.0, 1.0, 0.0), gn)); let q = vec2f(dot(w, along), w.y); let qx = vec2f(dot(dwx, along), dwx.y); let qy = vec2f(dot(dwy, along), dwy.y);
      var s = Surf(unpackRgb(B.trim) * 0.92, 0.6, vec3f(0.0, 0.0, 1.0), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0);
      if (part <= 3u) { gPaint = homeRgb(B, part - 1u) | 0x1000000u; s = cladding(B.info & 15u, B, seed, q.x, q.y + 3.0, qx, qy, abs(qx) + abs(qy)); gPaint = 0u; }
      else if (part == 5u) { s = Surf(vec3f(0.018, 0.022, 0.028), 0.12, s.n, 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0); }
      s.n = normalize(along * s.n.x + vec3f(0.0, s.n.y, 0.0) + gn * s.n.z); s = applyWeather(s, w, s.n, 0.65, length(dwx)); return writeSurf(s, s.n, vel);
    }
    if (abs(gn.y) < 0.96) { // pitched: shingles, or standing-seam metal on domes and mansards
      let kind = (B.info >> 10u) & 7u; let level = cross(vec3f(0.0, 1.0, 0.0), gn); let along = steady(level); let up = cross(gn, normalize(level)); let q = vec2f(dot(w, along), w.y / up.y); let qx = vec2f(dot(dwx, along), dot(dwx, up)); let qy = vec2f(dot(dwy, along), dot(dwy, up)); let f = abs(qx) + abs(qy);
      var s = Surf(vec3f(0.05), 0.85, gn, 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0); let r = hash1(seed, 72u);
      if (kind >= 3u && r < 0.45) { let seam = boxcov(fract(q.x / 0.5) * 0.5, 0.0, 0.035, f.x, 0.5); s.albedo = mix(vec3f(0.17, 0.31, 0.25), vec3f(0.24, 0.27, 0.25), fbm2(q * vec2f(1.2, 0.25))) * (1.0 - 0.35 * seam); s.rough = 0.6; s.metal = 0.2; }
      else {
        let row = floor(q.y / 0.145); let col = floor(q.x / 0.3 + 0.5 * f32(i32(row) & 1)); let k = 1.0 - smoothstep(0.05, 0.2, max(f.x, f.y)); let tone = hash2f(vec2f(col, row)) - 0.5;
        let base = select(select(vec3f(0.072, 0.07, 0.069), vec3f(0.105, 0.082, 0.066), r > 0.55), vec3f(0.05, 0.055, 0.066), r > 0.85); let gap = boxcov(fract(q.y / 0.145) * 0.145, 0.0, 0.016, f.y, 0.145);
        s.albedo = base * (1.0 + tone * 0.55 * k) * (1.0 - 0.45 * gap) * (0.8 + 0.4 * fbm2(q * 0.4));
      }
      s = applyWeather(s, w, gn, select(1.0, 0.0, gn.y < 0.0), length(dwx)); return writeSurf(s, s.n, vel);
    }
    if (gn.y < 0.0) { // underside of something raised: painted panels
      let t = pbr(T_plaster, w.xz, dwx.xz, dwy.xz, 0.0); let j = boxcov(fract(w.x / 2.4) * 2.4, 0.0, 0.02, abs(dwx.x) + abs(dwy.x), 2.4) + boxcov(fract(w.z / 1.2) * 1.2, 0.0, 0.02, abs(dwx.z) + abs(dwy.z), 1.2);
      return writeSurf(Surf(mix(vec3f(0.5, 0.49, 0.47), unpackRgb(B.wall), 0.35) * t.tint * (1.0 - 0.45 * sat(j)), 0.7, gn, 0.0, vec3f(0.0), CLS_STD, 1.0, t.ao), gn, vel);
    }
    let t = pbr(T_roof_gravel, w.xz, dwx.xz, dwy.xz, 0.0); let blot = fbm2(w.xz * 0.21); var s = roofCover((B.info >> 13u) & 7u, seed, w.xz, abs(dwx.xz) + abs(dwy.xz), blot, t);
    s.n = normalize(vec3f(s.n.x, s.n.z, -s.n.y)); s = applyWeather(s, w, vec3f(0.0, 1.0, 0.0), 1.0, length(dwx));
    return writeSurf(s, s.n, vel);
  }
  let id = u32(input.vId + 0.5); let W = walls[id]; let e = leanOf(W); let T = vec3f(W.dir.x, 0.0, W.dir.y); let N = vec3f(-W.dir.y * e.y, e.x, W.dir.x * e.y); let U = vec3f(W.dir.y * e.x, e.y, -W.dir.x * e.x);
  let u = dot(w.xz - W.p0, W.dir); let dx = vec2f(dot(dwx, T), dwx.y); let dy = vec2f(dot(dwy, T), dwy.y);
  let L = frame.keyDir.xyz;
  if (dot(rd, N) > 0.0) { // back of a parapet, seen from the roof
    let t = pbr(T_concrete_wall, vec2f(u, w.y), dx, dy, 0.0); var s = Surf(vec3f(0.27, 0.265, 0.255) * t.tint, t.rough, normalize(-N + T * t.n.x * 0.5), 0.0, vec3f(0.0), CLS_STD, 1.0, t.ao);
    s = applyWeather(s, w, s.n, 1.0, length(dx));
    return writeSurf(s, s.n, vel);
  }
  gPixel = vec2i(input.position.xy); gOut = -dot(w - frame.camPos.xyz, N);
  var s = facade(id, u, w.y, vec3f(dot(rd, T), dot(rd, U), dot(rd, N)), vec3f(dot(L, T), dot(L, U), dot(L, N)), dx, dy, rnd);
  let n = normalize(T * s.n.x + U * s.n.y + N * s.n.z);
  s.n = n; s = applyWeather(s, w, n, 0.65, length(dx));
  if (gSeen > 0.0 && s.cls == CLS_GLASS) {
#ifdef ROOMS
    let m = roomMove(); if (m.x != 0.0) { if (m.z == 0.0) { s.ao = swaying(s.ao); }
      let q = frame.camPos.xyz + rd * m.y; if (m.x > 1.5) { return writeSurf(s, s.n, velocityOf(q, q) + WALKS * frame.outRes.zw); }
      return writeSurf(s, s.n, velocityOf(q, q - m.x * RIDE_SPEED * frame.prevCamPos.w * vec3f(N.x * 0.866, 0.5, N.z * 0.866))); // the escalators of halls that repeat climb towards the street
    }
#endif
    let q = frame.camPos.xyz + rd * gSeen; s.ao = swaying(s.ao); return writeSurf(s, s.n, velocityOf(q, q));
  }
  if (gBack > 0.0) { let q = frame.camPos.xyz + rd * ((gOut + gBack) / max(-dot(rd, N), 1e-3)); s.ao = swaying(s.ao); return writeSurf(s, s.n, velocityOf(q, q)); }
  return writeSurf(s, s.n, vel);
}
