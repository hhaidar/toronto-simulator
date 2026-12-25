/**
 * The lists of what to draw name a slot in the lower 20 bits. Those above say which of its pixels to draw, while two levels of detail share a thing or
 * while it comes up at the edge of sight: 11 bits for the share, the highest bit for "all the others" (src/render/some.ts). 0 = every pixel.
 */
const SLOT = 0xfffffu;
fn missing(raw: u32, px: vec2f) -> bool { let q = raw >> 20u; if (q == 0u) { return false; } let r = noise1(vec2u(px), frame.count.x, 31u); let s = f32(q & 0x7ffu) / 2047.0; return select(r >= s, r < s, (q & 0x800u) != 0u); }
