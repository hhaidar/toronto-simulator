// Takes the pictures for the trees in the distance (world/fartrees.ts): every model from the side, four times as large as needed, then shrunk.
#include "common"
struct MatRec { color: vec3f, rough: f32, emis: vec3f, metal: f32, layer: i32, texSize: f32, flags: u32, misc: f32 }
/** side: cosine and sine of the direction it is seen from, half width and height of what the picture shows. mean: middle of its leaves on the leaf page, that page, 1 = without leaves. to: corner of the four pictures on the sheet. */
struct Shot { side: vec4f, mean: vec4f, to: vec4f }
@group(0) @binding(0) var<storage, read> mats: array<MatRec>;
@group(0) @binding(1) var leaves: texture_2d_array<f32>;
@group(0) @binding(2) var soft: sampler;
@group(0) @binding(3) var<storage, read> shots: array<Shot>;
@group(0) @binding(4) var big: texture_2d<f32>;
@group(0) @binding(5) var bigN: texture_2d<f32>;
/*SIZES*/
fn toLin(c: vec3f) -> vec3f { return select(pow((c + 0.055) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(0.04045)); }
fn toSrgb(c: vec3f) -> vec3f { return select(1.055 * pow(max(c, vec3f(0.0)), vec3f(1.0 / 2.4)) - 0.055, c * 12.92, c <= vec3f(0.0031308)); }
fn speck(p: vec2f) -> f32 { let i = floor(p); let f = smoothstep(vec2f(0.0), vec2f(1.0), fract(p)); return mix(mix(hash2f(i), hash2f(i + vec2f(1.0, 0.0)), f.x), mix(hash2f(i + vec2f(0.0, 1.0)), hash2f(i + 1.0), f.x), f.y); } // (the noise of common use reads a texture)
struct Seen { @builtin(position) at: vec4f, @location(0) n: vec3f, @location(1) uv: vec2f, @location(2) p: vec3f, @location(3) @interpolate(flat, either) mat: u32, @location(4) @interpolate(flat, either) shot: u32 }
struct Pair { @location(0) colour: vec4f, @location(1) normal: vec4f }

@vertex fn model(@location(0) p: vec3f, @location(1) n: vec4f, @location(2) uv: vec2f, @location(3) m: vec2u, @builtin(instance_index) i: u32) -> Seen {
  let S = shots[i]; let c = S.side.x; let s = S.side.y; var o: Seen; let turn = mat3x3f(vec3f(c, 0.0, s), vec3f(0.0, 1.0, 0.0), vec3f(-s, 0.0, c)); // to the right, up, towards the eye
  o.p = turn * p; o.n = turn * n.xyz; o.uv = uv; o.mat = m.x; o.shot = i;
  let q = PAD + vec2f(0.5 + 0.5 * o.p.x / S.side.z, 1.0 - o.p.y / S.side.w) * (1.0 - 2.0 * PAD); // place in its own picture, from the upper left
  o.at = vec4f((f32(i % SIDES) + q.x) / f32(SIDES) * 2.0 - 1.0, 1.0 - 2.0 * q.y, 0.5 - 0.45 * o.p.z / S.side.z, 1.0); return o;
}
@fragment fn shot(in: Seen) -> Pair {
  let m = mats[in.mat]; var c = m.color; var leaf = 0.0; let dx = dpdx(in.uv); let dy = dpdy(in.uv); let face = abs(normalize(cross(dpdx(in.p), dpdy(in.p))).z);
  if (((m.flags >> 12u) & 3u) == 2u) { // leaves, and the bark of birches, as in uber.wgsl
    let t = textureSampleGrad(leaves, soft, vec2f(fract(in.uv.x), in.uv.y), u32(shots[in.shot].mean.z), dx, dy); if (t.a < 0.45) { discard; } c *= t.rgb / max(t.a, 0.3); leaf = f32((m.flags & 8u) != 0u);
    if (leaf > 0.5 && speck(in.uv * 45.0) > smoothstep(0.07, 0.36, face)) { discard; }
  }
  var n = normalize(in.n); if (n.z < 0.0) { n = -n; } return Pair(vec4f(toSrgb(min(c, vec3f(1.0))), 1.0), vec4f(vec3f(n.xy, in.p.z / shots[in.shot].side.z) * 0.5 + 0.5, leaf)); // (the normal looks at the eye, so two of its numbers are enough; the third is how far in front of the trunk this is)
}

struct Spot { @builtin(position) at: vec4f, @location(0) @interpolate(flat, either) shot: u32 }
@vertex fn whole(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> Spot { return Spot(vec4f(f32(v & 1u) * 4.0 - 1.0, f32(v >> 1u) * 4.0 - 1.0, 0.0, 1.0), i); }
/** Alpha is how much of a pixel is covered. Where nothing is, there is the mean colour, so that no dark rim shows when it is drawn small. */
@fragment fn shrink(in: Spot) -> Pair {
  let S = shots[in.shot]; let q = (vec2i(in.at.xy) - vec2i(S.to.xy)) * LARGE; var a = 0.0; var c = vec3f(0.0); var n = vec3f(0.0); var l = 0.0;
  for (var k = 0; k < LARGE * LARGE; k++) { let o = q + vec2i(k % LARGE, k / LARGE); let t = textureLoad(big, o, 0); if (t.a > 0.5) { let u = textureLoad(bigN, o, 0); a += 1.0; c += toLin(t.rgb); n += u.xyz * 2.0 - 1.0; l += u.a; } }
  let page = textureSampleLevel(leaves, soft, S.mean.xy, u32(S.mean.z), 7.0); let mean = mix(page.rgb / max(page.a, 0.05), vec3f(0.27, 0.225, 0.19), S.mean.w);
  if (a > 0.0) { c /= a; n /= a; l /= a; } else { c = mean; n = vec3f(0.0, 0.3, 0.4); l = 1.0 - S.mean.w; }
  return Pair(vec4f(toSrgb(c), a / f32(LARGE * LARGE)), vec4f(toSrgb(n * 0.5 + 0.5), l)); // (the packer takes everything for colours and gives back what was meant)
}
