/** A few flakes on hair, hats and shoulders, never a closed cover. `d`: how much lies on this person (0..1, src/world/dusting.ts), `up`: normal of the body, `above`: 1 on the head and shoulders. The flakes hang on to the picture, so they walk along. */
fn dusted(s0: Surf, d: f32, uv: vec2f, up: f32, above: f32, far: f32) -> Surf {
  var s = s0; let much = d * above * smoothstep(0.3, 0.9, up); if (much < 0.01) { return s; }
  let field = 0.36 * vnoise(uv * 41.0 + d * 17.0) + 0.4 * vnoise(uv.yx * 560.0 + uv * 90.0) + 0.24 * vnoise(uv * 1030.0); let edge = 0.72 - 0.26 * much; let near = smoothstep(edge, edge + 0.13, field) * smoothstep(0.0, 0.2, much);
  let a = mix(near, 0.34 * much, smoothstep(5.0, 13.0, far)) * 0.8; s.albedo = mix(s.albedo, vec3f(0.84, 0.87, 0.92), a); s.rough = mix(s.rough, 0.6, a); return s;
}
