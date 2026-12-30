//VERTEX
#include "frame"
attribute aPos: vec3f;
attribute aDat: vec3f;
varying vW: vec3f;
varying vD: vec2f;
varying @interpolate(flat, either) vK: f32;
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; o.position = frame.viewProj * onLand(input.aPos); o.vW = input.aPos; o.vD = input.aDat.xy; o.vK = input.aDat.z; return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "texinfo"
#include "facade"
#include "weather"
#include "gbuffer"
#include "road"
#include "viaduct"
varying vW: vec3f;
varying vD: vec2f;
varying @interpolate(flat, either) vK: f32;
#ifdef SHEET
var groundKinds: texture_2d<u32>;
#else
#ifdef SWARD
var groundKinds: texture_2d<u32>;
#endif
#endif
#ifdef SHEET
fn kindOf(p: vec2f) -> u32 { let size = vec2i(textureDimensions(groundKinds)); return textureLoad(groundKinds, clamp(vec2i(floor(worldUV(p) * vec2f(size))), vec2i(0), size - 1), 0).r & 31u; }
#endif
#ifdef SWARD
var meadow: texture_2d<f32>; // src/world/sward-map.ts
var meadowSampler: sampler;
/** How the grass stands here, `gSward` in road.wgsl: from the map of the blades close by, from the one of the whole city further away. */
fn swardAt(p: vec2f) -> vec3f {
  let far = length(p - frame.camPos.xz); var s = vec4f(0.0); if (far < 112.0) { let q = p - 0.5; let i = vec2i(floor(q)); let f = q - floor(q); for (var k = 0; k < 4; k++) { let o = vec2i(k & 1, k >> 1); let w = select(1.0 - f.x, f.x, o.x == 1) * select(1.0 - f.y, f.y, o.y == 1); let t = round(textureLoad(meadow, (i + o) & vec2i(255), 0) * 255.0); if (t.z + t.w > 0.0) { s += w * vec4f(select(0.0, 1.0, t.x > 0.5 && t.y < 64.0), select(1.0, 0.0, t.x > 0.5), t.x * 0.004, 1.0); } } if (s.w > 0.0) { s = vec4f(s.xyz / s.w, s.w * (1.0 - smoothstep(90.0, 112.0, far))); } }
  var there = vec2f(0.0); if (s.w < 1.0) { let size = vec2i(textureDimensions(groundKinds)); let q = worldUV(p) * vec2f(size) - 0.5; let i = vec2i(floor(q)); let f = fract(q); for (var k = 0; k < 4; k++) { let o = vec2i(k & 1, k >> 1); let w = select(1.0 - f.x, f.x, o.x == 1) * select(1.0 - f.y, f.y, o.y == 1); let how = textureLoad(groundKinds, clamp(i + o, vec2i(0), size - 1), 0).r; if ((how >> 5u) == 1u) { there.x += w; } else if (how == K_GRASS) { there.y += w; } } }
  return vec3f(mix(there, s.xy, s.w), s.z * s.w);
}
/** How high the bed lies below the river, as far as that map reaches. */
fn bedAt(p: vec2f) -> f32 {
  if (length(p - frame.camPos.xz) > 108.0) { return -1e3; } let q = p - 0.5; let i = vec2i(floor(q)); let f = q - floor(q); var y = 0.0;
  for (var k = 0; k < 4; k++) { let o = vec2i(k & 1, k >> 1); let t = round(textureLoad(meadow, (i + o) & vec2i(255), 0) * 255.0); if (t.z + t.w == 0.0) { return -1e3; } y += select(1.0 - f.x, f.x, o.x == 1) * select(1.0 - f.y, f.y, o.y == 1) * (t.z * 2.56 + t.w * 0.01 - 100.0); } return y;
}
#endif
/**
 * Walls of the railway: bays between flat piers, a coping, the marks of the boards, streaks that run down from the top, squares of grey paint over old tags.
 * d.y >= 0: metres below the top, the foot is at street level. d.y < 0: a wall inside the cut, metres above its foot, whose top is the parapet beside the street; down there nobody paints it over.
 */
fn retainSurf(s0: Surf, w: vec3f, d: vec2f, N: vec3f, T: vec3f, fp: f32) -> Surf {
  var s = s0; if (d.x > 9e4) { s.albedo = vec3f(0.004); s.rough = 1.0; s.ao = 0.02; s.sun = 0.0; return s; } let inside = d.y < 0.0; let below = select(d.y, 1.2 - w.y, inside); let up = select(w.y, -d.y, inside); let along = select(w.z, w.x, abs(N.z) > abs(N.x)); let near = 1.0 - smoothstep(0.02, 0.09, fp); let mid = 1.0 - smoothstep(0.08, 0.35, fp);
  let bay = 6.2; let c = floor(along / bay); let x = along - c * bay; let id = hashU2(u32(i32(c) + 4096), select(3u, 11u, N.z + N.x > 0.0) + select(0u, 64u, inside));
  let row = floor(w.y / 0.19); let board = hash2f(vec2f(row, c)); var tone = (0.88 + 0.2 * board * mid) * (1.0 - 0.32 * near * boxcov(fract(w.y / 0.19) * 0.19, 0.0, 0.008, fp, 0.19));
  // piers stand out by a hand, the fields between them lie back
  let e = min(x, bay - x) - 0.36; let f = min(e, min(below - 0.62, select(up - 0.55, 9.0, inside))); let field = smoothstep(0.0, 0.02 + fp, f); tone *= 1.0 - 0.13 * field; s.ao *= 1.0 - 0.42 * field * exp(-max(f, 0.0) * 5.0);
  if (f > -0.045 && f < 0.0) { let side = e < below - 0.62; s.n = normalize(s.n + mid * select(vec3f(0.0, select(0.55, -0.55, below < 1.0), 0.0), T * select(0.55, -0.55, x > bay * 0.5), side)); }
  let lip = smoothstep(0.34 + fp, 0.34, below); tone *= 1.0 + 0.16 * lip - 0.4 * mid * smoothstep(0.3, 0.345, below) * smoothstep(0.62, 0.36, below);
  // rain takes the soot down, lime comes out of the joints
  let run = vnoise(vec2f(along * 2.6, w.y * 0.22)) * 0.6 + vnoise(vec2f(along * 9.0, w.y * 0.5 + 40.0)) * 0.4; tone *= 1.0 - 0.52 * smoothstep(0.46, 0.8, run) * exp(-max(below - 0.3, 0.0) * 0.36); s.albedo *= tone * vec3f(1.0, 0.985, 0.95);
  let lime = smoothstep(0.7, 0.88, vnoise(vec2f(along * 1.4 + 90.0, w.y * 0.13))) * smoothstep(0.5, 1.4, below); s.albedo = mix(s.albedo, vec3f(0.55, 0.54, 0.51), lime * 0.42);
  let rust = smoothstep(0.075, 0.0, abs(x - bay * 0.5 - 0.05 * sin(up * 7.0))) * smoothstep(1.02, 0.96, up) * smoothstep(0.1, 0.8, up); s.albedo = mix(s.albedo, vec3f(0.2, 0.085, 0.035), rust * 0.55 * mid); if (length(vec2f(x - bay * 0.5, up - 1.0)) < 0.05) { s.albedo *= 0.12; }
  s.albedo = mix(s.albedo * vec3f(0.72, 0.74, 0.62), s.albedo, smoothstep(0.0, 0.5 + 0.3 * vnoise(vec2f(along, 5.0)), up));
  let r = hash1(id, 1u); let x0 = 0.7 + 1.9 * hash1(id, 2u); let wide = 1.5 + 2.1 * hash1(id, 3u); let y0 = 0.35 + 0.35 * hash1(id, 4u); let high = 0.95 + 0.75 * hash1(id, 5u); let q = vec2f((x - x0) / wide, (up - y0) / high); let on = q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0 && f > 0.03;
  if (on && !inside && r < 0.3) { let edge = min(min(q.x, 1.0 - q.x) * wide, min(q.y, 1.0 - q.y) * high) + 0.05 * (vnoise(w.xz * 9.0 + w.y * 7.0) - 0.5); s.albedo = mix(s.albedo, vec3f(0.27, 0.268, 0.255) * (0.8 + 0.45 * hash1(id, 6u)), 0.86 * smoothstep(0.0, 0.03 + fp, edge)); s.rough = 0.62; }
  return s;
}
/** How open the bed of the tracks lies to the sky: under the train shed of Union Station (its place as in union-platforms.ts) hardly any snow or rain gets to it, a little drifts in at the ends. */
fn underShed(k: u32, w: vec3f) -> f32 {
  if (!DOWNTOWN || (k != K_BALLAST && k != K_TRACK)) { return 1.0; } let d = w.xz - vec2f(-23.9, 203.5); let q = vec2f(d.x + 0.0085 * d.y, d.y - 0.0085 * d.x);
  let e = min(min(q.x + 179.0, 176.0 - q.x) + 2.0 * (vnoise(w.xz * 0.7) - 0.5), 3.0 * min(q.y - 28.0, 126.0 - q.y)); return mix(1.0, 0.06, smoothstep(-0.5, 6.0, e) * step(5.0, w.y));
}
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let w = input.vW; let dx = dpdx(w) * finer(); let dy = dpdy(w) * finer(); let gn = normalize(cross(dy, dx)); let ux = dpdx(input.vD) * finer(); let uy = dpdy(input.vD) * finer();
#ifdef SHEET
  // From afar: what lies here says the map, at one place within the pixel, another one in every frame, and where a part of the city has its seam the other one goes on. Water of the lake and beds of tracks are drawn by others
  let away = noise2(vec2u(input.position.xy), frame.count.x, 77u) - 0.5; let k = kindOf(w.xz + (dx.xz * away.x + dy.xz * away.y) * 1.3); if (k == K_BALLAST || k == K_QUAY || k == K_OUTER || valleyHere(w.xz) != seamAt(w.xz)) { discard; var none: FragmentOutput; return none; } // (a pixel that is thrown away goes on to the end all the same, unless it is sent home)
#else
  let k = u32(input.vK + 0.5);
#endif
  let vel = velocityOf(w, w); let fp = length(abs(dx) + abs(dy)) * 0.7;
  var N = gn; if (dot(N, frame.camPos.xyz - w) < 0.0) { N = -N; }
  var s: Surf;
  gEye = normalize(frame.camPos.xyz - w);
  if (k == K_DECK || k > K_SAND) { gDeck = deckAt(w.xz, select(w.y - select(input.vD.y, 0.95, k == K_COPING), select(w.y + 1.7, w.y, k == K_DECK), k == K_DECK || k == K_UNDER)); }
  if (k > K_SAND) { // the expressway beside and below its road
    var T = normalize(cross(select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(N.y) > 0.9), N)); if (dot(T, dx) * ux.x + dot(T, dy) * uy.x < 0.0) { T = -T; } // the way u grows
    var t = Pbr(vec3f(1.0), 0.5, vec2f(0.0), 0.9, 1.0); if (k != K_UNDER) { t = pbr(T_concrete_wall, input.vD, ux, uy, 0.0); } s = viaductSurf(k, w, input.vD, N, T, dx, dy, t, fp);
    let sky = select(select(1.0, 0.3, gBehindFace > 0.0), 0.0, k == K_UNDER); s = applyWeather(s, w, s.n, sky, fp); let q = w - gEye * gBehindFace; return writeSurf(s, s.n, velocityOf(q, q));
  }
  let sloped = fract(input.vK) > 0.1; // land that is not flat brings its slope along
  gWild = IN_VALLEY && sloped; gBelow = 0.15 - w.y;
#ifdef SWARD
  if (gWild && k == K_GRASS) { gSward = swardAt(w.xz); } if (gWild && k == K_POOL) { gBed = bedAt(w.xz); }
#endif
  if (sloped || N.y > 0.7) { s = groundSurf(k, w, select(input.vD, w.xz, sloped), dx.xz, dy.xz, fp); if (sloped && k != K_POOL) { s.n = normalize(s.n - vec3f(input.vD.x, 0.0, input.vD.y)); } }
  else { // vertical faces: kerbs, quay walls, deck sides
    let t = pbr(T_concrete_wall, input.vD, ux, uy, 0.0); let T = normalize(cross(select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(N.y) > 0.9), N)); // undersides need another axis
    var c = vec3f(0.36, 0.35, 0.33); if (k == K_KERB) { c = vec3f(0.42, 0.41, 0.385); }
    s = Surf(c * t.tint, t.rough, normalize(T * t.n.x + N + vec3f(0.0, t.n.y, 0.0)), 0.0, vec3f(0.0), CLS_STD, 1.0, t.ao);
    if (k == K_KERB) { let e = sat(input.vD.y / 0.15); s.n = normalize(s.n + vec3f(0.0, smoothstep(0.72, 1.0, e) * 1.3, 0.0)); s.albedo *= mix(0.45, 1.0, smoothstep(0.0, 0.5, e)) * (1.0 - 0.5 * boxcov(fract(input.vD.x / 3.0) * 3.0, 0.0, 0.015, fp, 3.0)); s.ao *= mix(0.6, 1.0, e); }
    if (IN_VALLEY && k == K_BALLAST) { let g = vnoise(w.xz * 5.0); s = Surf(mix(vec3f(0.082, 0.070, 0.045), vec3f(0.052, 0.066, 0.021), smoothstep(0.3, 0.6, g)) * (0.7 + 0.6 * vnoise(w.xz * 17.0)), 0.95, normalize(N + vec3f(0.0, 0.8, 0.0)), 0.0, vec3f(0.0), CLS_STD, 1.0, 0.9); } // the steep shoulder of a trail or a railway: earth and weeds
    if (k == K_RETAIN) { s = retainSurf(s, w, input.vD, N, T, fp); }
    if (k == K_SIDE) { // girders and parapets of bridges: joints, and what the rain leaves behind
      let along = select(w.z, w.x, abs(N.z) > abs(N.x)); let run = vnoise(vec2f(along * 2.9, w.y * 0.3)) * 0.6 + vnoise(vec2f(along * 11.0, w.y * 0.7 + 20.0)) * 0.4; s.albedo *= (1.0 - 0.42 * smoothstep(0.48, 0.82, run)) * (1.0 - 0.6 * boxcov(fract(along / 3.05) * 3.05, 0.0, 0.016, fp, 3.05)) * (0.9 + 0.2 * vnoise(vec2f(along * 0.4, w.y * 0.6)));
      if (IN_VALLEY && w.y > -0.3 && abs(N.y) < 0.5) { let own = w.xz - PART_AT; // the parapets over the Don Valley: old pale concrete with a warm tone; on the Leaside Bridge every slab has a pattern of angular lines cast into it
        s.albedo = mix(s.albedo, vec3f(0.47, 0.435, 0.36) * t.tint * (0.82 + 0.3 * vnoise(vec2f(along * 0.7, w.y * 1.3))), 0.72);
        if (own.x > -340.0 && own.x < -235.0 && own.y > -720.0 && own.y < -290.0) { let q = vec2f(abs(fract(along / 2.4) - 0.5) * 2.4, abs(w.y - 0.37)); let m = max((q.x + 0.5 * q.y) / 1.05, q.y / 0.27 * 0.8 + 0.2 * smoothstep(0.35, 0.6, q.x)); let l = fract(m * 3.2 + 0.1); let g = smoothstep(0.62, 0.70, l) * smoothstep(0.98, 0.90, l) * step(m, 1.12) * sat(0.05 / max(fp, 0.001)); s.albedo *= 1.0 - 0.24 * g; s.ao *= 1.0 - 0.22 * g; }
      }
    }
    if (k == K_TRACK) { s = Surf(vec3f(0.135, 0.075, 0.045) * (0.8 + 0.4 * vnoise(input.vD * vec2f(20.0, 3.0))), 0.8, N, 0.0, vec3f(0.0), CLS_STD, 1.0, 0.8); } // rusty rail webs
    if (k == K_QUAY) { let wl = w.y + 1.6; s.albedo *= mix(0.22, 1.0, smoothstep(-0.05, 0.55 + 0.25 * vnoise(w.xz * 1.3 + w.y), wl)) * (0.7 + 0.5 * fbm2(vec2f(input.vD.x * 0.4, w.y * 1.5))); s.rough = mix(0.25, s.rough, smoothstep(0.0, 0.5, wl)); }
  }
  s = applyWeather(s, w, s.n, underShed(k, w), fp);
  return writeSurf(s, s.n, vel);
}
