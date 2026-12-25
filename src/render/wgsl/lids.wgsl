// Eyelids and glances, see src/world/eyes.ts for how eyeballs and upper lashes are marked in the vertices.
fn lidHash(a: u32, b: u32) -> f32 { var h = (a ^ (b * 0x9e3779b9u)) * 0x85ebca6bu; h = (h ^ (h >> 15u)) * 0xc2b2ae35u; return f32((h ^ (h >> 16u)) >> 8u) * (1.0 / 16777216.0); }
/** One blink that began q seconds ago: shut in 70 ms, closed for 80, open again after another 140. */
fn lidOnce(q: f32) -> f32 { return smoothstep(0.0, 0.07, q) * (1.0 - smoothstep(0.15, 0.29, q)); }
/** How far the lids are shut, 0..1. Everybody blinks once in five seconds, at a moment of their own: 2 to 8 seconds lie between two; now and then somebody blinks twice. */
fn lidsShut(who: u32, time: f32) -> f32 {
  let t = time + lidHash(who, 1u) * 5.0; let k = floor(t * 0.2); let turn = u32(k) * 7u; let q = t - k * 5.0 - 0.3 - 3.0 * lidHash(who, turn + 11u);
  return max(lidOnce(q), select(0.0, lidOnce(q - 0.36), lidHash(who, turn + 12u) < 0.14));
}
/** Where the eyes look, radians to the side: mostly ahead, now and then for a second at something beside the way. */
fn glance(who: u32, time: f32) -> f32 {
  let t = time + lidHash(who, 2u) * 4.0; let k = floor(t * 0.25); let turn = u32(k) * 7u; let q = t - k * 4.0; let at = 2.2 * lidHash(who, turn + 13u); let long = 0.7 + 0.9 * lidHash(who, turn + 14u); let r = lidHash(who, turn + 15u); if (r > 0.45) { return 0.0; }
  return smoothstep(at, at + 0.05, q) * (1.0 - smoothstep(at + long, at + long + 0.05, q)) * select(-0.3, 0.3, r > 0.225) * (0.6 + 0.4 * lidHash(who, turn + 16u));
}
/** Place of the lid in the picture (xy), height on the eyeball (0..1, 0: this is no eyeball) and how far it is shut. Moves the eyeball or the lashes on the way. */
fn eyeMark(mark: f32, joint: vec4u, who: u32, time: f32, held: f32, p: ptr<function, vec4f>, n: ptr<function, vec3f>) -> vec4f {
  if (mark == 0.0) { return vec4f(0.0); } let shut = max(lidsShut(who, time), held); if (mark < 0.0) { (*p).y -= 0.0095 * shut; (*p).z += 0.0015 * shut; return vec4f(0.0); }
  let a = glance(who, time) * (1.0 - shut); let s = sin(a); let c = cos(a); let m = (*n).xyz; let q = vec3f(c * m.x + s * m.z, m.y, -s * m.x + c * m.z); *p += vec4f((q - m) * 0.0125, 0.0); *n = q; // the ball turns about its middle
  return vec4f(f32(joint.y | ((joint.z & 15u) << 8u)) / 4095.0, f32((joint.z >> 4u) | (joint.w << 4u)) / 4095.0, mark, shut);
}
/** 1 where the lid covers the eyeball, less than 0 on its edge, where the lashes are. `e` as from `eyeMark`. */
fn lidOver(e: vec4f) -> f32 { if (e.z <= 0.0 || e.w < 0.02) { return 0.0; } let edge = mix(0.8, 0.29, e.w); return select(select(0.0, -1.0, e.z > edge - 0.075), 1.0, e.z > edge || e.z < mix(0.12, 0.27, e.w)); }
