// Packs pictures into block compressed textures on the graphics chip: a quarter of the memory, and faster to sample.
// Own module, not part of the material chunks: src/render/bc.ts builds its pipelines.
struct Job { /** corner in the source, size */ src: vec4u, /** blocks per row of the result, first block, spare, what `picture` makes */ dst: vec4u, /** corner and size of the daylight share in the source, 0 = none */ share: vec4f }
@group(0) @binding(0) var<uniform> job: Job;
@group(0) @binding(1) var srcTex: texture_2d<f32>;
@group(0) @binding(2) var<storage, read_write> blocks: array<vec4u>;
@group(0) @binding(3) var dstTex: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(4) var<storage, read_write> bytes: array<u32>;

fn toLin(c: vec3f) -> vec3f { return select(pow((c + 0.055) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(0.04045)); }
fn toSrgb(c: vec3f) -> vec3f { return select(1.055 * pow(max(c, vec3f(0.0)), vec3f(1.0 / 2.4)) - 0.055, c * 12.92, c <= vec3f(0.0031308)); }

/** Cuts one picture out of a sheet and puts the daylight share, which the sheet holds much smaller, into alpha. */
fn compose(id: vec2u) -> vec4f {
  let c = textureLoad(srcTex, job.src.xy + id, 0); var a = c.a;
  if (job.share.z > 0.0) {
    let q = clamp((vec2f(id) + 0.5) / vec2f(job.src.zw) * job.share.zw - 0.5, vec2f(0.0), job.share.zw - 1.001); let i = vec2u(floor(q)); let f = fract(q); let o = vec2u(job.share.xy) + i;
    a = mix(mix(textureLoad(srcTex, o, 0).r, textureLoad(srcTex, o + vec2u(1u, 0u), 0).r, f.x), mix(textureLoad(srcTex, o + vec2u(0u, 1u), 0).r, textureLoad(srcTex, o + vec2u(1u, 1u), 0).r, f.x), f.y);
  }
  return vec4f(c.rgb, a);
}
/** Next smaller level: the mean of four pixels, of colours taken in linear light. */
fn shrink(id: vec2u, colours: bool) -> vec4f {
  let top = vec2i(textureDimensions(srcTex)) - 1; var s = vec4f(0.0);
  for (var k = 0; k < 4; k++) { let c = textureLoad(srcTex, min(vec2i(id) * 2 + vec2i(k & 1, k >> 1), top), 0); s += vec4f(select(c.rgb, toLin(c.rgb), colours), c.a) * 0.25; }
  return vec4f(select(s.rgb, toSrgb(s.rgb), colours), s.a);
}
/** Next smaller level of a surface map (slope x, slope y, roughness, shade of the cavities): what the averaged slopes lose in relief comes back as roughness, or stone, metal and wet ground far away would shine as if they were polished. */
fn coarser(id: vec2u) -> vec4f {
  let top = vec2i(textureDimensions(srcTex)) - 1; var s = vec4f(0.0); var q = vec2f(0.0); var a = 0.0;
  for (var k = 0; k < 4; k++) { let c = textureLoad(srcTex, min(vec2i(id) * 2 + vec2i(k & 1, k >> 1), top), 0); let n = c.xy * 2.0 - 1.0; s += c * 0.25; q += n * n * 0.25; a += c.z * c.z * c.z * c.z * 0.25; }
  let m = s.xy * 2.0 - 1.0; let v = max(q - m * m, vec2f(0.0));
  return vec4f(s.xy, sqrt(sqrt(min(1.0, a + 0.5 * (v.x + v.y)))), s.a);
}
/** A small picture at a larger size, for the levels above it until the large picture is here. */
fn enlarge(id: vec2u) -> vec4f {
  let n = vec2i(textureDimensions(srcTex)); let p = (vec2f(id) + 0.5) / vec2f(job.src.zw) * vec2f(n) - 0.5; let i = vec2i(floor(p)) + n; let f = fract(p); let j = (i + 1) % n; let k = i % n;
  return mix(mix(textureLoad(srcTex, k, 0), textureLoad(srcTex, vec2i(j.x, k.y), 0), f.x), mix(textureLoad(srcTex, vec2i(k.x, j.y), 0), textureLoad(srcTex, j, 0), f.x), f.y);
}
/** Everything that makes a picture out of a picture, chosen by job.dst.w: one program, because every one costs a fifth of a second to compile, however small it is. */
@compute @workgroup_size(8, 8) fn picture(@builtin(global_invocation_id) id: vec3u) {
  if (any(id.xy >= job.src.zw)) { return; } var c = vec4f(0.0);
  switch (job.dst.w) {
    case 0u: { c = compose(id.xy); }
    case 1u: { c = shrink(id.xy, true); }
    case 2u: { c = coarser(id.xy); }
    case 3u: { c = enlarge(id.xy); }
    case 4u: { c = shrink(id.xy, false); }
    default: { c = vec4f(textureLoad(srcTex, job.src.xy + id.xy, 0).rg, textureLoad(srcTex, vec2u(job.share.xy) + id.xy / 2u, 0).rg); } // two depth pictures as one: red and green of picture A, and behind them those of the half-size picture B. job.src = A, job.share.xy = corner of B
  }
  textureStore(dstTex, id.xy, c);
}

const W4: array<u32, 16> = array<u32, 16>(0u, 4u, 9u, 13u, 17u, 21u, 26u, 30u, 34u, 38u, 43u, 47u, 51u, 55u, 60u, 64u);
var<private> px: array<vec4f, 16>;
struct Try { a: vec4u, b: vec4u, pa: u32, pb: u32, lo: u32, hi: u32, err: f32 }
/** Seven bits and one shared lowest bit per end. */
fn snap(e: vec4f) -> vec4u {
  let q0 = clamp(round(e * 0.5), vec4f(0.0), vec4f(127.0)); let q1 = clamp(round((e - 1.0) * 0.5), vec4f(0.0), vec4f(127.0)); let d0 = q0 * 2.0 - e; let d1 = q1 * 2.0 + 1.0 - e;
  return select(vec4u(q1) * 2u + 1u, vec4u(q0) * 2u, dot(d0, d0) <= dot(d1, d1));
}
/** Error of a pair of ends, with the best step for every pixel. */
fn attempt(e0: vec4f, e1: vec4f) -> Try {
  let a = snap(e0); let b = snap(e1); let fa = vec4f(a); let d = vec4f(b) - fa; let dd = max(dot(d, d), 1e-6); var t = Try(a, b, a.x & 1u, b.x & 1u, 0u, 0u, 0.0);
  for (var i = 0u; i < 16u; i++) {
    let k = u32(clamp(round(dot(px[i] - fa, d) / dd * 15.0), 0.0, 15.0)); let w = W4[k]; let c = (a * (64u - w) + b * w + 32u) >> vec4u(6u); let r = vec4f(c) - px[i]; t.err += dot(r * r, vec4f(1.0, 1.4, 0.8, 0.5));
    if (i < 8u) { t.lo |= k << (i * 4u); } else { t.hi |= k << ((i - 8u) * 4u); }
  }
  return t;
}
struct Line { a: vec4f, b: vec4f }
/** Reads the sixteen pixels of a block and lays a line through their colours, as long as they reach. */
fn lineOf(block: vec2u) -> Line {
  let top = job.src.xy + job.src.zw - 1u; var m = vec4f(0.0);
  for (var i = 0u; i < 16u; i++) { px[i] = textureLoad(srcTex, min(job.src.xy + block * 4u + vec2u(i & 3u, i >> 2u), top), 0) * 255.0; m += px[i] / 16.0; }
  var c0 = vec4f(0.0); var c1 = vec4f(0.0); var c2 = vec4f(0.0); var c3 = vec4f(0.0); var ax = vec4f(0.0);
  for (var i = 0u; i < 16u; i++) { let d = px[i] - m; c0 += d * d.x; c1 += d * d.y; c2 += d * d.z; c3 += d * d.w; if (dot(d, d) > dot(ax, ax)) { ax = d; } }
  for (var k = 0; k < 6; k++) { let v = c0 * ax.x + c1 * ax.y + c2 * ax.z + c3 * ax.w; let l = max(max(abs(v.x), abs(v.y)), max(abs(v.z), abs(v.w))); if (l < 1e-4) { break; } ax = v / l; }
  let dd = max(dot(ax, ax), 1e-6); var t0 = 1e9; var t1 = -1e9; for (var i = 0u; i < 16u; i++) { let t = dot(px[i] - m, ax) / dd; t0 = min(t0, t); t1 = max(t1, t); }
  return Line(clamp(m + ax * t0, vec4f(0.0), vec4f(255.0)), clamp(m + ax * t1, vec4f(0.0), vec4f(255.0)));
}
/** BC7 mode 6: one line through colour space with sixteen steps. */
@compute @workgroup_size(8, 8) fn bc7(@builtin(global_invocation_id) id: vec3u) {
  let nb = (job.src.zw + 3u) / 4u; if (any(id.xy >= nb)) { return; }
  let line = lineOf(id.xy); var best = attempt(line.a, line.b);
  for (var r = 0; r < 3; r++) { // the ends that fit these steps best
    var aa = 0.0; var bb = 0.0; var ab = 0.0; var xa = vec4f(0.0); var xb = vec4f(0.0);
    for (var i = 0u; i < 16u; i++) { let k = select((best.hi >> ((i & 7u) * 4u)) & 15u, (best.lo >> (i * 4u)) & 15u, i < 8u); let w = f32(W4[k]) / 64.0; let v = 1.0 - w; aa += v * v; bb += w * w; ab += v * w; xa += px[i] * v; xb += px[i] * w; }
    let det = aa * bb - ab * ab; if (abs(det) < 1e-4) { break; }
    let n = attempt(clamp((xa * bb - xb * ab) / det, vec4f(0.0), vec4f(255.0)), clamp((xb * aa - xa * ab) / det, vec4f(0.0), vec4f(255.0))); if (n.err >= best.err) { break; } best = n;
  }
  var a = best.a; var b = best.b; var lo = best.lo; var hi = best.hi;
  if ((lo & 8u) != 0u) { let t = a; a = b; b = t; lo = ~lo; hi = ~hi; } // the first pixel has one bit less
  let q = a >> vec4u(1u); let p = b >> vec4u(1u);
  let w0 = 0x40u | (q.x << 7u) | (p.x << 14u) | (q.y << 21u) | (p.y << 28u); let w1 = (p.y >> 4u) | (q.z << 3u) | (p.z << 10u) | (q.w << 17u) | (p.w << 24u) | ((a.x & 1u) << 31u);
  let w2 = (b.x & 1u) | ((lo & 7u) << 1u) | (lo & 0xfffffff0u);
  blocks[job.dst.y + id.y * job.dst.x + id.x] = vec4u(w0, w1, w2, hi);
}

/** One channel of a BC5 block: its two ends, the larger one first, and which of the eight steps between them every pixel takes. */
struct Scale { a: f32, b: f32, lo: u32, hi: u32, err: f32 }
fn scaled(v: ptr<function, array<f32, 16>>, x: f32, y: f32) -> Scale {
  let a = round(clamp(max(x, y), 0.0, 255.0)); let b = round(clamp(min(x, y), 0.0, 255.0)); var s = Scale(a, b, 0u, 0u, 0.0); if (a == b) { for (var i = 0u; i < 16u; i++) { let d = (*v)[i] - a; s.err += d * d; } return s; } // (all steps 0: the first end)
  for (var i = 0u; i < 16u; i++) { let k = clamp(round((a - (*v)[i]) / (a - b) * 7.0), 0.0, 7.0); let d = mix(a, b, k / 7.0) - (*v)[i]; s.err += d * d; if (i < 8u) { s.lo |= u32(k) << (i * 3u); } else { s.hi |= u32(k) << ((i - 8u) * 3u); } }
  return s;
}
fn scale(c: u32) -> vec2u {
  var v: array<f32, 16>; var top = 0.0; var low = 255.0; for (var i = 0u; i < 16u; i++) { v[i] = px[i][c]; top = max(top, v[i]); low = min(low, v[i]); }
  var best = scaled(&v, top, low);
  for (var r = 0; r < 2; r++) { // the ends that fit these steps best
    var aa = 0.0; var bb = 0.0; var ab = 0.0; var xa = 0.0; var xb = 0.0; if (best.err < 0.5) { break; }
    for (var i = 0u; i < 16u; i++) { let w = f32((select(best.hi >> ((i & 7u) * 3u), best.lo >> (i * 3u), i < 8u)) & 7u) / 7.0; let u = 1.0 - w; aa += u * u; bb += w * w; ab += u * w; xa += v[i] * u; xb += v[i] * w; }
    let det = aa * bb - ab * ab; if (abs(det) < 1e-4) { break; } let n = scaled(&v, (xa * bb - xb * ab) / det, (xb * aa - xa * ab) / det); if (n.err >= best.err) { break; } best = n;
  }
  var bits = array<u32, 2>(0u, 0u); // in the block the ends are 0 and 1, and the steps between them 2 to 7
  for (var i = 0u; i < 16u; i++) { let k = (select(best.hi >> ((i & 7u) * 3u), best.lo >> (i * 3u), i < 8u)) & 7u; let code = select(select(k + 1u, 1u, k == 7u), 0u, k == 0u); let at = 16u + i * 3u; bits[at >> 5u] |= code << (at & 31u); if ((at & 31u) > 29u) { bits[1] |= code >> (32u - (at & 31u)); } }
  return vec2u(bits[0] | u32(best.a) | (u32(best.b) << 8u), bits[1]);
}
/** BC5: two channels that have nothing to do with each other, red and green of the picture or (job.dst.z = 1) blue and alpha. */
@compute @workgroup_size(8, 8) fn bc5(@builtin(global_invocation_id) id: vec3u) {
  let nb = (job.src.zw + 3u) / 4u; if (any(id.xy >= nb)) { return; } let top = job.src.xy + job.src.zw - 1u;
  for (var i = 0u; i < 16u; i++) { px[i] = textureLoad(srcTex, min(job.src.xy + id.xy * 4u + vec2u(i & 3u, i >> 2u), top), 0) * 255.0; }
  blocks[job.dst.y + id.y * job.dst.x + id.x] = vec4u(scale(job.dst.z * 2u), scale(job.dst.z * 2u + 1u));
}

/** ASTC, what phones have instead: blocks of the same size, one line with ends of eight bits. Where everything is solid eight steps on it, else four. */
const W3: array<u32, 8> = array<u32, 8>(0u, 9u, 18u, 27u, 37u, 46u, 55u, 64u);
const W2: array<u32, 8> = array<u32, 8>(0u, 21u, 43u, 64u, 64u, 64u, 64u, 64u);
fn stepAt(k: u32, solid: bool) -> u32 { return select(W2[k], W3[k], solid); }
fn attemptAstc(e0: vec4f, e1: vec4f, solid: bool) -> Try {
  let a = vec4u(round(e0)); let b = vec4u(round(e1)); let fa = vec4f(a); let d = vec4f(b) - fa; let dd = max(dot(d, d), 1e-6); let last = select(3.0, 7.0, solid); var t = Try(a, b, 0u, 0u, 0u, 0u, 0.0);
  for (var i = 0u; i < 16u; i++) {
    let k = u32(clamp(round(dot(px[i] - fa, d) / dd * last), 0.0, last)); let w = stepAt(k, solid); let r = vec4f((a * (64u - w) + b * w + 32u) >> vec4u(6u)) - px[i]; t.err += dot(r * r, vec4f(1.0, 1.4, 0.8, 0.5));
    if (i < 8u) { t.lo |= k << (i * 4u); } else { t.hi |= k << ((i - 8u) * 4u); }
  }
  return t;
}
@compute @workgroup_size(8, 8) fn astc(@builtin(global_invocation_id) id: vec3u) {
  let nb = (job.src.zw + 3u) / 4u; if (any(id.xy >= nb)) { return; }
  let line = lineOf(id.xy); var solid = true; for (var i = 0u; i < 16u; i++) { if (px[i].w < 254.5) { solid = false; } }
  var best = attemptAstc(line.a, line.b, solid);
  for (var r = 0; r < 3; r++) {
    var aa = 0.0; var bb = 0.0; var ab = 0.0; var xa = vec4f(0.0); var xb = vec4f(0.0);
    for (var i = 0u; i < 16u; i++) { let k = select((best.hi >> ((i & 7u) * 4u)) & 15u, (best.lo >> (i * 4u)) & 15u, i < 8u); let w = f32(stepAt(k, solid)) / 64.0; let v = 1.0 - w; aa += v * v; bb += w * w; ab += v * w; xa += px[i] * v; xb += px[i] * w; }
    let det = aa * bb - ab * ab; if (abs(det) < 1e-4) { break; }
    let n = attemptAstc(clamp((xa * bb - xb * ab) / det, vec4f(0.0), vec4f(255.0)), clamp((xb * aa - xa * ab) / det, vec4f(0.0), vec4f(255.0)), solid); if (n.err >= best.err) { break; } best = n;
  }
  var a = best.a; var b = best.b; let turn = b.x + b.y + b.z < a.x + a.y + a.z; if (turn) { let t = a; a = b; b = t; } // the darker end comes first, or the decoder takes them for something else
  var early = 0u; var rest = 0u; let bits = select(2u, 3u, solid); // the steps, first pixel in the lowest bits
  for (var i = 0u; i < 16u; i++) {
    var k = select((best.hi >> ((i & 7u) * 4u)) & 15u, (best.lo >> (i * 4u)) & 15u, i < 8u); if (turn) { k = select(3u, 7u, solid) - k; }
    let at = i * bits; if (at < 32u) { early |= k << at; if (at + bits > 32u) { rest |= k >> (32u - at); } } else { rest |= k << (at - 32u); }
  }
  let kind = select(0x42u | (12u << 13u), 0x53u | (8u << 13u), solid); // 4 x 4 steps of two or three bits; ends with alpha or without
  let w0 = kind | (a.x << 17u) | (b.x << 25u); let w1 = (b.x >> 7u) | (a.y << 1u) | (b.y << 9u) | (a.z << 17u) | (b.z << 25u); let w2 = (b.z >> 7u) | select((a.w << 1u) | (b.w << 9u), reverseBits(rest), solid);
  blocks[job.dst.y + id.y * job.dst.x + id.x] = vec4u(w0, w1, w2, reverseBits(early)); // the steps stand at the far end, back to front
}

/**
 * For the search through a room: the nearest thing (largest red value) in a square of picture A and of the half-size picture B, with one
 * square of margin all around. job.src = A, job.share.xy = corner of B, job.dst.z = side of the square in A. One byte per result.
 */
@compute @workgroup_size(8, 8) fn nearest(@builtin(global_invocation_id) id: vec3u) {
  let s = i32(job.dst.z); let n = vec2i(job.src.zw) / s; if (i32(id.x) * 4 >= n.x || i32(id.y) >= n.y) { return; }
  let h = s / 2; let nb = vec2i(job.src.zw) / 2; var w = 0u;
  for (var k = 0; k < 4; k++) {
    let o = vec2i(i32(id.x) * 4 + k, i32(id.y)); var m = 0.0;
    for (var y = -s; y < 2 * s; y++) { for (var x = -s; x < 2 * s; x++) { let q = o * s + vec2i(x, y); if (all(q >= vec2i(0)) && all(q < vec2i(job.src.zw))) { m = max(m, textureLoad(srcTex, vec2i(job.src.xy) + q, 0).r); } } }
    for (var y = -h; y < 2 * h; y++) { for (var x = -h; x < 2 * h; x++) { let q = o * h + vec2i(x, y); if (all(q >= vec2i(0)) && all(q < nb)) { m = max(m, textureLoad(srcTex, vec2i(job.share.xy) + q, 0).r); } } }
    w |= u32(round(m * 255.0)) << (u32(k) * 8u);
  }
  bytes[job.dst.y + id.y * job.dst.x + id.x] = w;
}
fn byteAt(q: vec2i) -> u32 { return (bytes[job.src.x + u32(q.y) * job.dst.x + u32(q.x) / 4u] >> ((u32(q.x) & 3u) * 8u)) & 255u; }
/** The next coarser level of the same. job.src = first word, spare, width and height of the finer level. */
@compute @workgroup_size(8, 8) fn pool(@builtin(global_invocation_id) id: vec3u) {
  let f = vec2i(job.src.zw); let n = f / 2; if (i32(id.x) * 4 >= n.x || i32(id.y) >= n.y) { return; } var w = 0u;
  for (var k = 0; k < 4; k++) { var m = 0u; for (var y = -1; y < 3; y++) { for (var x = -1; x < 3; x++) { let q = vec2i(i32(id.x) * 4 + k, i32(id.y)) * 2 + vec2i(x, y); if (all(q >= vec2i(0)) && all(q < f)) { m = max(m, byteAt(q)); } } } w |= m << (u32(k) * 8u); }
  bytes[job.dst.y + id.y * job.dst.x + id.x] = w;
}
