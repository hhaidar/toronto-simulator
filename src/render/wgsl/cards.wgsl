/** Pictures of the signs. In a finished build they lie in cards (render/cards.ts): of those around the visitor the large one is on the chip, of the others a copy a quarter as wide, sixteen of them in one layer. Otherwise in pages. */
var signsTex: texture_2d_array<f32>;
var signsTexSampler: sampler;
#ifdef CARDS
/** For each card: layer of the large picture, how much of it shows, layer of the small copy (255: there is none yet) and its place among the sixteen. */
var cardTable: texture_2d<f32>;
const SIGN_SIDE: f32 = 1024.0;
struct CardAt { big: u32, share: f32, small: u32, corner: vec2f }
fn cardAt(card: u32) -> CardAt { let w = textureLoad(cardTable, vec2u(card, 0u), 0); let cell = u32(w.w * 255.0 + 0.5); return CardAt(u32(w.x * 255.0 + 0.5), w.y, u32(w.z * 255.0 + 0.5), vec2f(f32(cell & 3u), f32(cell >> 2u))); }
fn signAt(q: vec2f, card: u32, dx: vec2f, dy: vec2f) -> vec4f {
  let at = cardAt(card); var c = vec4f(0.0);
  if (at.share < 1.0 && at.small < 255u) { c = textureSampleGrad(signsTex, signsTexSampler, (at.corner + q) * 0.25, at.small, dx * 0.25, dy * 0.25); }
  if (at.share > 0.0) { c = mix(c, textureSampleGrad(signsTex, signsTexSampler, q, at.big, dx, dy), at.share); }
  return c;
}
fn signLevel(q: vec2f, card: u32, lod: f32) -> vec4f {
  let at = cardAt(card); var c = vec4f(0.0);
  if (at.share < 1.0 && at.small < 255u) { c = textureSampleLevel(signsTex, signsTexSampler, (at.corner + q) * 0.25, at.small, max(lod - 2.0, 0.0)); }
  if (at.share > 0.0) { c = mix(c, textureSampleLevel(signsTex, signsTexSampler, q, at.big, lod), at.share); }
  return c;
}
#else
const SIGN_SIDE: f32 = 4096.0;
fn signAt(q: vec2f, page: u32, dx: vec2f, dy: vec2f) -> vec4f { return textureSampleGrad(signsTex, signsTexSampler, q, page, dx, dy); }
fn signLevel(q: vec2f, page: u32, lod: f32) -> vec4f { return textureSampleLevel(signsTex, signsTexSampler, q, page, lod); }
#endif
