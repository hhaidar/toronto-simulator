// The wild woods of the Don Valley for rays: src/world/woods.ts writes down how high the crowns reach over every spot. The ray to the sun counts the metres that it goes through leaves, the river mirrors the first crown in its way.
var canopy: texture_2d<f32>;
/** Is this place on the map of the crowns? */
fn onCanopy(p: vec2f) -> bool { let q = p - CANOPY_AT; return all(q > vec2f(0.0)) && all(q < CANOPY_SIZE); }
fn crownsAt(p: vec2f) -> vec2f { if (!onCanopy(p)) { return vec2f(CANOPY_LOW); } return textureLoad(canopy, vec2i(floor((p - CANOPY_AT) * CANOPY_SPOT)), 0).xy * CANOPY_SPAN + CANOPY_LOW; }
/** Metres to the first trees along a ray, 0 if there are none; below a crown stand trunks and bushes, which close the view as well. */
fn crownAhead(ro: vec3f, rd: vec3f, far: f32, jit: f32) -> f32 {
  var t = 1.5 + 2.0 * jit; var dt = 2.4; for (var i = 0; i < 22; i++) { let q = ro + rd * t; if (t > far || q.y > CANOPY_TOP) { break; } let c = crownsAt(q.xz + (jit - 0.5) * 3.0); if (c.x > CANOPY_LOW + 0.1 && q.y < c.x) { return t; } t += dt; dt = min(dt * 1.16, 14.0); } return 0.0;
}
fn crownLight(p: vec3f) -> vec3f {
  let c = crownsAt(p.xz); let up = sat(0.25 + 0.16 * (p.y - c.y)); let green = select(vec3f(0.050, 0.066, 0.024), vec3f(0.085, 0.074, 0.062), frame.misc.z > 2.5); return green * (frame.ambUp.rgb * (0.35 + 0.65 * up) + frame.keyCol.rgb * 0.30 * up);
}
/** Share of the sunlight that gets to P; `from`: metres of the way that do not count, for leaves that would shade themselves. */
fn throughLeaves(P: vec3f, L: vec3f, id: vec2u, from_: f32) -> f32 {
  if (L.y < 0.02 || !onCanopy(P.xz)) { return 1.0; } let j = vec2f(noise1(id, frame.count.x, 22u), noise1(id, frame.count.x, 23u)) - 0.5; var t = from_ + 1.3 * noise1(id, frame.count.x, 21u); var dt = 1.3; var thick = 0.0;
  for (var i = 0; i < 15; i++) {
    let q = P + L * t; if (q.y > CANOPY_TOP) { break; } let c = textureLoad(canopy, vec2i(floor((q.xz - CANOPY_AT) * CANOPY_SPOT + j)), 0).xy * CANOPY_SPAN + CANOPY_LOW;
    thick += select(0.0, dt, (c.x > CANOPY_LOW + 0.1) & (q.y < c.x) & (q.y > c.y)); t += dt; dt = min(dt * 1.27, 9.0);
  }
  return exp(-thick * select(0.62, 0.13, frame.misc.z > 2.5));
}
