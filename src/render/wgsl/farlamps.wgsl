#include "frame"
#include "common"
#include "world"
#include "far"
// Lamps from where they are smaller than a pixel: one point of light each, laid over the finished picture. A lamp of half a pixel would come and go with
// every step of the camera's jitter if it were drawn as geometry; here its light is worked out from distance and direction and spread over a spot of a
// fixed size, so that it stays the same from frame to frame. Windscreens in the sun work the same way. What a wet road and the lake mirror of a lamp is
// another point, upside down below it, where the picture really shows road or water.
var<storage, read> poses: array<Pose>;
var<storage, read_write> sparks: array<Spark>;
var<storage, read> farWhere: array<vec4f>; // per type, front then rear: half the distance of its lamps, height, metres from the middle, 1 if there are any
var<storage, read_write> args: array<atomic<u32>>;
var sceneDepth: texture_depth_2d;
#include "sunfloor"
uniform farNow: vec4f; // , , slots in use, first set of draw arguments
uniform farMore: vec4f; // vehicles of the detailed simulation, where they begin, room for lamps, how dark drivers find it
uniform farHave: vec4f; // , , , strength of the lamps

var<private> gScale: f32; // pixels per metre at one metre
/** Middle of a place in pixels and its depth; z <= 0 if it is outside the picture. `p` counts from the eye. */
fn onScreen(p: vec3f) -> vec3f { let z = dot(p, frame.camFwd.xyz); if (z < 1.0) { return vec3f(0.0); } let a = vec2f(dot(p, frame.camRight.xyz), -dot(p, frame.camUp.xyz)) * gScale / z + 0.5 * frame.res.xy; if (any(a < vec2f(-16.0)) || any(a > frame.res.xy + 16.0)) { return vec3f(0.0); } return vec3f(a, z); }
fn depthAt(a: vec2f) -> f32 { return textureLoad(sceneDepth, clamp(vec2i(a + frame.jitter.xy * frame.res.xy), vec2i(0), vec2i(frame.res.xy) - 1), 0); }
fn air(d: f32) -> f32 { return exp(-d * (0.00007 * frame.misc.x + 0.0028 * frame.wx1.y + 0.0007 * frame.wx0.x + 0.0016 * frame.wx0.y)); }
fn faint(e: vec3f) -> bool { return max(e.r, max(e.g, e.b)) < mix(0.08, 0.0025, frame.sunDir.w); }
fn emit(s: Spark) { let n = atomicAdd(&args[(u32(uniform.farNow.w) + FAR_SPARKS) * 5u + 1u], 1u); if (n < u32(uniform.farMore.z)) { sparks[n] = s; } else { atomicSub(&args[(u32(uniform.farNow.w) + FAR_SPARKS) * 5u + 1u], 1u); } }
/** A lamp `size` metres wide at `p` (flat world) that sends so much light this way. */
fn put(p: vec3f, c: vec3f, size: f32) {
  let q = onLand(p).xyz - frame.eye.xyz; let a = onScreen(q); if (a.z <= 0.0) { return; } let d2 = dot(q, q); let e = c * gScale * gScale / d2 * air(sqrt(d2)); if (faint(e)) { return; }
  // five looks, so that a post or a branch in front of it covers it bit by bit
  let far = frame.camUp.w / (a.z - 0.7 - 0.005 * a.z); let away = array<vec2f, 5>(vec2f(0.0), vec2f(1.1, 0.4), vec2f(-0.4, 1.1), vec2f(-1.1, -0.4), vec2f(0.4, -1.1)); var seen = 0.0; for (var i = 0; i < 5; i++) { if (depthAt(a.xy + away[i]) < far) { seen += 0.2; } }
  if (seen > 0.0) { emit(Spark(a.xy, max(0.62, 0.5 * size * gScale / a.z), 1.0, e * seen, 0.0, vec3f(0.0), 0.0)); }
}
/** What a level surface at height `h` mirrors of it: rough water draws it out towards the eye, by `long` times the gap between the lamp and its image. */
fn mirror(p: vec3f, h: f32, c: vec3f, long: f32) {
  let w = vec3f(p.x, 2.0 * h - p.y, p.z); let q = onLand(w).xyz - frame.eye.xyz; let up = frame.camPos.y - h; if (up < 0.3) { return; } let a = onScreen(q); if (a.z <= 0.0) { return; } let d = length(q); let glance = up / d; let e = c * gScale * gScale / (d * d) * air(d) * (0.03 + 0.97 * pow5(1.0 - min(glance, 1.0))); if (faint(e)) { return; }
  let z = frame.camUp.w / max(depthAt(a.xy), 1e-7); if (z > a.z * 1.02 + 1.0 || z < a.z * 0.2) { return; } let hit = offLand(frame.eye.xyz + q * (z / a.z)); let miss = abs(hit.y - h); let near = 0.12 + 0.0015 * z; if (miss > near || (h == LAKE_LEVEL && hit.z < LAKE_FROM)) { return; } // (a slope in the valley of the Don passes the level of the lake too)
  let size = max(0.7, 0.03 * gScale / a.z); emit(Spark(a.xy, size, clamp(1.0 + long * (p.y - h) * gScale / (a.z * size), 1.0, 14.0), e, 0.0, vec3f(0.0), 0.0));
}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let hi = u32(uniform.farNow.z); var i = id.x; if (i >= hi) { i = u32(uniform.farMore.y) + id.x - hi; if (id.x - hi >= u32(uniform.farMore.x)) { return; } } let P = poses[i]; if (P.kind == 0xffffffffu) { return; }
  let q = onLand(P.p).xyz - frame.eye.xyz; let d = length(q); if (d < 45.0 || dot(q, frame.camFwd.xyz) < -8.0) { return; } gScale = 0.5 * frame.res.y / frame.camFwd.w;
  let night = frame.sunDir.w; let type_ = farType(P.kind); let on = farOn(P.kind); let lit = farLit(P.kind, uniform.farMore.w); let s = sin(P.yaw); let c = cos(P.yaw); let ahead = vec2f(-s, -c); let side = vec2f(c, -s); let v = -q / d;
  let flat_ = max(length(v.xz), 1e-3); let face = dot(v.xz, ahead) / flat_;
  // An eye gathers a lamp a mile away in a point; here it has to share a pixel with two metres of lit road. So whoever looks down on the streets from high up gets more of it, in the street nobody does
  let show = smoothstep(50.0, 130.0, d) * uniform.farHave.w * (1.0 + 3.5 * night * smoothstep(250.0, 1200.0, d) * smoothstep(0.03, 0.2, v.y / flat_)); let L = farWhere[type_ * 2u + select(1u, 0u, face > 0.0)]; let mid = P.p + vec3f(s * L.z, L.y, c * L.z); let x = vec3f(side.x, 0.0, side.y) * L.x; let wet = frame.wx0.z; let dark = sq(1.0 - min(wet, 1.0));
  if (L.w > 0.0) {
    var col = vec3f(0.0);
    if (face > 0.0) { // dipped beams: a bright cone below the horizon, and what the lens scatters all around. By day the small lamps that burn whenever somebody drives
      let turn = acos(min(face, 1.0)); let up = v.y / flat_; let beam = exp(-sq(turn / 0.17)) * exp(-sq(max(up - 0.005, 0.0) / 0.03)) + 0.30 * exp(-sq(turn / 0.5)) * exp(-sq(max(up, 0.0) / 0.13)); let glow = face * face * (0.4 + 5.0 * exp(-max(up, 0.0) / 0.22)); // (1 is some 37 candela: 200 a lamp just above the road, 80 where the CN Tower looks down on it from a mile away)
      let tone = fract(P.seed * 5.3); col = mix(vec3f(1.0, 0.80, 0.55), select(vec3f(0.98, 0.96, 0.90), vec3f(0.86, 0.93, 1.0), tone > 0.75), step(0.38, tone)) * select(0.22 * face, glow + 4.6 * beam, lit);
    } else { let back = -face * (1.0 - 0.5 * sat(v.y / flat_)); col = vec3f(1.0, 0.030, 0.012) * back * (0.24 * f32(lit) + 1.8 * f32(on & 1u)); }
    if (max(col.r, col.b) > 0.0) {
      if (2.0 * L.x * abs(dot(side, frame.camRight.xz)) * gScale / d < 1.3) { put(mid, col * 2.0 * show, 0.1); } else { put(mid + x, col * show, 0.1); put(mid - x, col * show, 0.1); }
      if (night > 0.05) {
        // the wet road in front of the lamps, spot by spot (farglow.wgsl); a mile away a point has to do
        if (wet > 0.15 && v.y < 0.4) {
          let whole = smoothstep(420.0, 320.0, d) * uniform.farHave.w * night * (1.0 - dark) * air(d); let front = face > 0.0; let off = select(smoothstep(44.0, 54.0, d), smoothstep(70.0, 95.0, d), front && (on & 32u) != 0u); // (nearer by it is lit by the lamps of living.ts)
          let k = select(vec3f(1.5, 0.0045, 0.0035) * (0.16 * f32(lit) + f32(on & 1u)), vec3f(1.0, 0.847, 0.638) * 46.8 * f32(lit), front); if (whole * off > 0.004 && k.r > 0.0) { emit(Spark(ahead * select(-1.0, 1.0, front), L.x, select(-2.0, -1.0, front), k * whole * off * 0.5, P.pitch * select(-1.0, 1.0, front), mid, P.p.y)); }
          if (d > 320.0) { mirror(mid, P.p.y, col * 2.0 * show * (1.0 - dark) * 0.25 * smoothstep(320.0, 420.0, d), 0.9); }
        }
        if (frame.camPos.y < 160.0) { mirror(mid, LAKE_LEVEL, col * 2.0 * show * 0.35, 2.0 + 0.3 * frame.wx1.z); }
      }
    }
  }
  let turn = (on >> 1u) & 3u; if (turn != 0u && L.w > 0.0 && fract(frame.camPos.w * 1.35 + P.seed * 7.0) >= 0.5) { let r = select(-1.0, 1.0, turn == 2u); put(mid + x * r * 1.05, vec3f(1.0, 0.36, 0.02) * (0.25 + 0.6 * abs(face)) * mix(2.0, 0.55, night) * show, 0.08); }
  if ((on & 8u) != 0u && type_ == 3u && night > 0.1) { put(P.p + vec3f(0.0, 1.55, 0.0), vec3f(1.0, 0.82, 0.55) * 0.10 * show, 0.2); }
  // the sun in its panes: windscreen, rear window and roof are bent a little, so each has a cone of its own into which it throws the sun
  if (frame.keyCol.w > 0.5 && frame.keyDir.y > 0.02 && d < 4000.0) {
    let h = normalize(v + frame.keyDir.xyz); let fwd = vec3f(ahead.x, 0.0, ahead.y); let lean = 0.62 + 0.25 * fract(P.seed * 3.7); let w = vec3f(dot(h, normalize(fwd * lean + vec3f(0.0, 1.0, 0.0) * 0.8)), dot(h, normalize(-fwd * lean + vec3f(0.0, 0.9, 0.0))), h.y); let k = exp(-(1.0 - w) / vec3f(0.0022, 0.0022, 0.0009)) * vec3f(1.0, 0.8, 0.5); let g = k.x + k.y + k.z;
    if (g > 0.02) { let top = P.p + vec3f(0.0, FAR_HIGH[type_].z - 0.2, 0.0); let edge = sunFloor(worldUV(top.xz)); if (top.y > edge) { put(top, frame.keyCol.rgb * g * 0.30 * smoothstep(80.0, 160.0, d) * (1.0 - 0.6 * wet), 0.5); } }
  }
}
