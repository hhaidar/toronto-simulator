#include "crowd_types"
#include "bones"
// Blend baked animation frames into one matrix palette per person.
var<storage, read> peds: array<Ped>;
var<storage, read> tilts: array<vec2f>; // nose up and lean to the right in radians, for whoever sits on a bike
var<storage, read> arms: array<vec4f>; // per person the numbers of a left and a right arm that reach for something, how far they bow and the height of their hips; then fifteen rows per arm, see world/arms.ts
var<storage, read_write> palette: array<vec4f>;
uniform cfg: vec4f; // bones, count, where the arms begin, bone of the left hand (the right one is ten further)
/** The bone on the other side of the body: arms lie ten bones apart, legs four. */
fn other(b: u32, hand: u32) -> u32 { if (b + 3u < hand || b >= hand + 25u) { return b; } if (b < hand + 17u) { return select(b - 10u, b + 10u, b < hand + 7u); } return select(b - 4u, b + 4u, b < hand + 21u); }
/** A pose of that one, as in a mirror. */
fn turned(m: mat3x4f) -> mat3x4f { let k = vec4f(-1.0, 1.0, 1.0, 1.0); return mat3x4f(m[0] * -k, m[1] * k, m[2] * k); }
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let bones = u32(uniform.cfg.x); let i = id.x / bones; if (i >= u32(uniform.cfg.y)) { return; }
  let b = id.x - i * bones; let P = &peds[i]; let at = (*P).base & 0xffffffu; let o = id.x * 3u; let hand = u32(uniform.cfg.w); let how = vec2<bool>(((*P).base & 0x80000000u) != 0u, ((*P).base & 0x40000000u) != 0u);
  var rows = boneIn(at + select(b, other(b, hand), how.x), bones, (*P).fa, (*P).ta); if (how.x) { rows = turned(rows); }
  if ((*P).blend > 0.0) { var old = boneIn(at + select(b, other(b, hand), how.y), bones, (*P).fb, fract((*P).tb)); if (how.y) { old = turned(old); } rows = rows * (1.0 - (*P).blend) + old * (*P).blend; }
  let right = b >= hand + 8u; let k = b - select(hand - 2u, hand + 8u, right); // 0 upper arm, 1 forearm, 2 hand, then two bones each of thumb, index and the other fingers
  if (b + 2u >= hand && k < 9u) {
    let arm = u32(select(arms[i].x, arms[i].y, right));
    if (arm > 0u) { let q = u32(uniform.cfg.z) + arm * 15u + select(min(k, 2u), 3u + ((k - 5u) & 1u), k >= 5u) * 3u; let m = rows; for (var r = 0u; r < 3u; r++) { let a = arms[q + r]; rows[r] = a.x * m[0] + a.y * m[1] + a.z * m[2] + vec4f(0.0, 0.0, 0.0, a.w); } }
  }
  let bow = arms[i].z;
  if (bow != 0.0 && (b < hand + 17u || b > hand + 24u)) { // all but the legs, the pelvis and the lowest part of the back less
    let a = -bow * select(1.0, select(0.72, 0.36, b == 0u), b < 2u); let s = sin(a); let c = cos(a); let h = vec4f(0.0, 0.0, 0.0, arms[i].w); let y = rows[1] - h; rows[1] = c * y - s * rows[2] + h; rows[2] = s * y + c * rows[2];
  }
  let t = tilts[i];
  if (t.x != 0.0 || t.y != 0.0) { // about the line under the wheels, as `lean` in inst.wgsl
    let s = sin(t); let c = cos(t); let y = c.x * rows[1] - s.x * rows[2]; rows[2] = s.x * rows[1] + c.x * rows[2]; rows[1] = c.y * y - s.y * rows[0]; rows[0] = c.y * rows[0] + s.y * y;
  }
  for (var r = 0u; r < 3u; r++) { palette[o + r] = rows[r]; }
}
