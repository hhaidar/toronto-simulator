// ---- value noise ---------------------------------------------------------------------------------------------------
// From a table of 512 x 512 random numbers (noise.ts), the same that hash2f gives for 0 to 511: one look-up, blended by the chip on the way, instead of four hashes.
// Comes by itself with every shader that calls one of the two, see assemble() in gpu.ts.
var noiseTab: texture_2d<f32>;
var noiseTabSampler: sampler;
fn vnoise(p: vec2f) -> f32 { let i = floor(p); let f = p - i; return textureSampleLevel(noiseTab, noiseTabSampler, fract(i * (1.0 / 512.0)) + (f * f * (3.0 - 2.0 * f) + 0.5) * (1.0 / 512.0), 0.0).r; }
fn fbm2(p: vec2f) -> f32 {
  return vnoise(p) * 0.533 + vnoise(p * 2.03 + 17.1) * 0.267 + vnoise(p * 4.11 + 3.7) * 0.133 + vnoise(p * 8.27 + 41.3) * 0.067;
}
