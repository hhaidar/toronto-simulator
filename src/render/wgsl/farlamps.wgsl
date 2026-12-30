#include "frame"
#include "common"
#include "world"
#include "far"
// Lamps from where they are smaller than a pixel: one point of light each, laid over the finished picture. A lamp of half a pixel would come and go with
// every step of the camera's jitter if it were drawn as geometry; here its light is worked out from distance and direction and spread over a spot of a
// fixed size, so that it stays the same from frame to frame. Windscreens in the sun work the same way. What a wet road and the lake mirror of a lamp is
// another point, upside down below it, where the picture really shows road or water.
// How much of a lamp lies open is asked of the depths of this one frame, which are shifted by a part of a pixel, other ones every time: behind leaves or the roof of the next car the answer wavers.
// So every vehicle remembers it for some frames.
var<storage, read> poses: array<Pose>;
var<storage, read_write> sparks: array<Spark>;
var<storage, read> farWhere: array<vec4f>; // per type, front then rear: half the distance of its lamps, height, metres from the middle, 1 if there are any
var<storage, read_write> args: array<atomic<u32>>;
var<storage, read_write> known: array<u32>; // per vehicle, one half for this picture and one from the last: how much was to be seen of its right and its left lamp and of what shines on its roof (255: not known), and of whom that was
var sceneDepth: texture_depth_2d;
#include "sunfloor"
uniform farNow: vec4f; // , , slots in use, first set of draw arguments
uniform farMore: vec4f; // vehicles of the detailed simulation, where they begin, room for lamps, how dark drivers find it
uniform farHave: vec4f; // which half of `known` this picture writes, vehicles in each, , strength of the lamps

var<private> gScale: f32; // pixels per metre at one metre
/** Middle of a place in pixels and its depth; z <= 0 if it is outside the picture. `p` counts from the eye. */
fn onScreen(p: vec3f) -> vec3f { let z = dot(p, frame.camFwd.xyz); if (z < 1.0) { return vec3f(0.0); } let a = vec2f(dot(p, frame.camRight.xyz), -dot(p, frame.camUp.xyz)) * gScale / z + 0.5 * frame.res.xy; if (any(a < vec2f(-16.0)) || any(a > frame.res.xy + 16.0)) { return vec3f(0.0); } return vec3f(a, z); }
fn depthAt(a: vec2i) -> f32 { return textureLoad(sceneDepth, clamp(a, vec2i(0), vec2i(frame.res.xy) - 1), 0); }
/** How much of a small thing at `a` lies open, if whatever is nearer than the depth `far` hides it: a post or a branch in front of it covers it bit by bit. Every pixel around it counts by how far it really is from there in this frame, so that the shift alone changes next to nothing. */
fn openAt(a: vec2f, far: f32) -> f32 {
  let p = a + frame.jitter.xy * frame.res.xy; let b = vec2i(floor(p - 0.5)); var s = 0.0; var n = 0.0;
  for (var j = -1; j < 3; j++) { for (var i = -1; i < 3; i++) { let q = b + vec2i(i, j); let d = vec2f(q) + 0.5 - p; let w = exp(-0.7 * dot(d, d)); n += w; if (depthAt(q) < far) { s += w; } } } return s / n;
}
const NEWS = 0.15; // of what is known about a lamp comes from this frame,
const SURE = 0.16; // and this far it may differ from what the frame shows: whoever walks past in front of a lamp hides it at once
/** A lamp is so bright that the last hundredth of it would still be a white spot, on the back of whoever stands in front of it: what is nearly hidden counts as hidden. */ fn shown(seen: f32) -> f32 { return smoothstep(0.12, 0.6, seen); }
/** What was known about lamp `k`, below 0 if nothing. */ fn before(w: u32, k: u32) -> f32 { let v = (w >> (8u * k)) & 255u; return select(f32(v) / 254.0, -1.0, v == 255u); }
fn kept(v: f32) -> u32 { return select(u32(v * 254.0 + 0.5), 255u, v < 0.0); }
fn air(d: f32) -> f32 { return exp(-d * (0.00007 * frame.misc.x + 0.0028 * frame.wx1.y + 0.0007 * frame.wx0.x + 0.0016 * frame.wx0.y)); }
fn faint(e: vec3f) -> bool { return max(e.r, max(e.g, e.b)) < mix(0.08, 0.0025, frame.sunDir.w); }
fn strip(s: Spark) { let n = atomicAdd(&args[(u32(uniform.farNow.w) + FAR_STRIPS) * 5u + 1u], 1u); if (n < FAR_WET) { sparks[u32(uniform.farMore.z) + n] = s; } else { atomicSub(&args[(u32(uniform.farNow.w) + FAR_STRIPS) * 5u + 1u], 1u); } }
fn emit(s: Spark) { let n = atomicAdd(&args[(u32(uniform.farNow.w) + FAR_SPARKS) * 5u + 1u], 1u); if (n < u32(uniform.farMore.z)) { sparks[n] = s; } else { atomicSub(&args[(u32(uniform.farNow.w) + FAR_SPARKS) * 5u + 1u], 1u); } }
/** A lamp `size` metres wide at `p` (flat world) that sends so much light this way. `was`: how much of it was to be seen a moment ago; returns what is known now, below 0 where nobody could see it anyway. */
fn put(p: vec3f, c: vec3f, size: f32, was: f32) -> f32 {
  let q = onLand(p).xyz - frame.eye.xyz; let a = onScreen(q); if (a.z <= 0.0) { return -1.0; } let d2 = dot(q, q); let e = c * gScale * gScale / d2 * air(sqrt(d2)); if (faint(e)) { return -1.0; }
  let now = openAt(a.xy, frame.camUp.w / (a.z - 0.7 - 0.005 * a.z)); let seen = select(clamp(mix(was, now, NEWS), now - SURE, now + SURE), now, was < 0.0); let k = shown(seen);
  if (k > 0.0) { emit(Spark(a.xy, max(0.62, 0.5 * size * gScale / a.z), 1.0, e * k, 0.0, vec3f(0.0), 0.0)); } return seen;
}
/** What a level surface at height `h` mirrors of it: rough water draws it out towards the eye, by `long` times the gap between the lamp and its image. */
fn mirror(p: vec3f, h: f32, c: vec3f, long: f32) {
  let w = vec3f(p.x, 2.0 * h - p.y, p.z); let q = onLand(w).xyz - frame.eye.xyz; let up = frame.camPos.y - h; if (up < 0.3) { return; } let a = onScreen(q); if (a.z <= 0.0) { return; } let d = length(q); let glance = up / d; let e = c * gScale * gScale / (d * d) * air(d) * (0.03 + 0.97 * pow5(1.0 - min(glance, 1.0))); if (faint(e)) { return; }
  // how much of the nine pixels around it shows that surface, each by its own ray
  let o = a.xy + frame.jitter.xy * frame.res.xy; let b = vec2i(floor(o)); var seen = 0.0; var all_ = 0.0;
  for (var j = -1; j < 2; j++) { for (var i = -1; i < 2; i++) {
    let g = b + vec2i(i, j); let t = vec2f(g) + 0.5 - o; let k = exp(-0.9 * dot(t, t)); all_ += k; let z = frame.camUp.w / max(depthAt(g), 1e-7); if (z > a.z * 1.02 + 1.0 || z < a.z * 0.2) { continue; }
    let hit = offLand(frame.eye.xyz + (q / a.z + (frame.camRight.xyz * t.x - frame.camUp.xyz * t.y) / gScale) * z); if (abs(hit.y - h) <= 0.12 + 0.0015 * z && (h != LAKE_LEVEL || hit.z >= LAKE_FROM)) { seen += k; } // (a slope in the valley of the Don passes the level of the lake too)
  } }
  let size = max(0.7, 0.03 * gScale / a.z); let k = shown(seen / all_); if (k > 0.0) { emit(Spark(a.xy, size, clamp(1.0 + long * (p.y - h) * gScale / (a.z * size), 1.0, 14.0), e * k, 0.0, vec3f(0.0), 0.0)); }
}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let hi = u32(uniform.farNow.z); var i = id.x; if (i >= hi) { i = u32(uniform.farMore.y) + id.x - hi; if (id.x - hi >= u32(uniform.farMore.x)) { return; } } let P = poses[i];
  // its place in the last picture: those of the far traffic keep theirs, the others say it
  let half_ = u32(uniform.farHave.y); let here = u32(uniform.farHave.x) * half_ + i; let there = (1u - u32(uniform.farHave.x)) * half_; known[here] = 0u; if (P.kind == 0xffffffffu) { return; }
  let who = 1u + ((P.kind & 2047u) * 37u) % 255u; var at = i; if (id.x >= hi) { at = (P.kind >> FAR_WAS) & 1023u; if (at > 0u) { at += u32(uniform.farMore.y) - 1u; } } var old = 0xffffffu; if (id.x < hi || at > 0u) { let w = known[there + at]; if ((w >> 24u) == who) { old = w; } } var open = vec3f(-1.0);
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
      if (2.0 * L.x * abs(dot(side, frame.camRight.xz)) * gScale / d < 1.3) { var w = before(old, 0u); if (w >= 0.0 && before(old, 1u) >= 0.0) { w = 0.5 * (w + before(old, 1u)); } open.x = put(mid, col * 2.0 * show, 0.1, w); open.y = open.x; } else { open.x = put(mid + x, col * show, 0.1, before(old, 0u)); open.y = put(mid - x, col * show, 0.1, before(old, 1u)); }
      if (night > 0.05) {
        // the wet road in front of the lamps, spot by spot (farglow.wgsl); a mile away a point has to do
        if (wet > 0.15 && v.y < 0.4) {
          let whole = smoothstep(420.0, 320.0, d) * uniform.farHave.w * night * (1.0 - dark) * air(d); let front = face > 0.0; let off = select(smoothstep(44.0, 54.0, d), smoothstep(70.0, 95.0, d), front && (on & 32u) != 0u); // (nearer by it is lit by the lamps of living.ts)
          let k = select(vec3f(1.5, 0.0045, 0.0035) * (0.16 * f32(lit) + f32(on & 1u)), vec3f(1.0, 0.847, 0.638) * 46.8 * f32(lit), front); if (whole * off > 0.004 && k.r > 0.0) { strip(Spark(ahead * select(-1.0, 1.0, front), L.x, select(-2.0, -1.0, front), k * whole * off * 0.5, P.pitch * select(-1.0, 1.0, front), mid, P.p.y)); }
          if (d > 320.0) { mirror(mid, P.p.y, col * 2.0 * show * (1.0 - dark) * 0.25 * smoothstep(320.0, 420.0, d), 0.9); }
        }
        if (frame.camPos.y < 160.0) { mirror(mid, LAKE_LEVEL, col * 2.0 * show * 0.35, 2.0 + 0.3 * frame.wx1.z); }
      }
    }
  }
  let turn = (on >> 1u) & 3u; if (turn != 0u && L.w > 0.0 && fract(frame.camPos.w * 1.35 + P.seed * 7.0) >= 0.5) { let r = select(-1.0, 1.0, turn == 2u); put(mid + x * r * 1.05, vec3f(1.0, 0.36, 0.02) * (0.25 + 0.6 * abs(face)) * mix(2.0, 0.55, night) * show, 0.08, select(open.y, open.x, turn == 2u)); }
  if ((on & 8u) != 0u && type_ == 3u && night > 0.1) { open.z = put(P.p + vec3f(0.0, 1.55, 0.0), vec3f(1.0, 0.82, 0.55) * 0.10 * show, 0.2, before(old, 2u)); }
  // the sun in its panes: windscreen, rear window and roof are bent a little, so each has a cone of its own into which it throws the sun
  if (frame.keyCol.w > 0.5 && frame.keyDir.y > 0.02 && d < 4000.0) {
    let h = normalize(v + frame.keyDir.xyz); let fwd = vec3f(ahead.x, 0.0, ahead.y); let lean = 0.62 + 0.25 * fract(P.seed * 3.7); let w = vec3f(dot(h, normalize(fwd * lean + vec3f(0.0, 1.0, 0.0) * 0.8)), dot(h, normalize(-fwd * lean + vec3f(0.0, 0.9, 0.0))), h.y); let k = exp(-(1.0 - w) / vec3f(0.0022, 0.0022, 0.0009)) * vec3f(1.0, 0.8, 0.5); let g = k.x + k.y + k.z;
    if (g > 0.02) { let top = P.p + vec3f(0.0, FAR_HIGH[type_].z - 0.2, 0.0); let edge = sunFloor(top.xz); if (top.y > edge) { open.z = put(top, frame.keyCol.rgb * g * 0.30 * smoothstep(80.0, 160.0, d) * (1.0 - 0.6 * wet), 0.5, before(old, 2u)); } }
  }
  known[here] = kept(open.x) | (kept(open.y) << 8u) | (kept(open.z) << 16u) | (who << 24u);
}
