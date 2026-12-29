//VERTEX
#include "frame"
#include "common"
#include "world"
// Grass on the Don Valley's own ground, as far as one can tell a blade from the next: rings of tiles around the visitor, every tile an instance of the same few thousand blades. A blade asks the map
// (src/world/meadow.ts) how high the ground lies and how the grass stands there. Where nobody mows it grows in tussocks that lean apart, some stems carry seeds or flowers, and gusts run across it.
var<storage, read> meadowTiles: array<vec4f>; // corner of the tile, which way it is turned
var meadow: texture_2d<f32>;                  // height of the grass, how it stands, height of the ground in two bytes; a metre each, 256 around
var meadowSampler: sampler;
uniform first: f32;
uniform side: f32;                            // metres along a tile
uniform reach: vec4f;                         // where this ring comes in and where it goes out
attribute aPos: vec3f;
attribute aOwn: vec4f;
varying vW: vec3f;
varying vN: vec3f;
varying vCol: vec4f;
varying vHead: vec4f;                         // colour of an ear or a flower, and how far up the stem it begins
varying vUp: vec2f;                           // how far up the stem, how wild
//LAWN
struct Spot { high: f32, wild: f32, y: f32, here: f32 }
fn spotAt(p: vec2f) -> Spot {
  let q = p - 0.5; let i = vec2i(floor(q)); let f = q - floor(q); var s = Spot(0.0, 0.0, 0.0, 0.0);
  for (var k = 0; k < 4; k++) { let o = vec2i(k & 1, k >> 1); let w = select(1.0 - f.x, f.x, o.x == 1) * select(1.0 - f.y, f.y, o.y == 1); let t = round(textureLoad(meadow, (i + o) & vec2i(255), 0) * 255.0); s.y += w * (t.z * 256.0 + t.w); if (t.x > 0.5) { s.here += w; s.high += w * t.x; s.wild += w * t.y; } }
  s.y = s.y * 0.01 - 100.0; if (s.here > 0.0) { s.high *= 0.004 / s.here; s.wild /= 127.5 * s.here; } return s;
}
/** What flowers here late in the summer: Queen Anne's lace, goldenrod, chicory, asters. */
const BLOOM = array<vec3f, 4>(vec3f(0.52, 0.52, 0.45), vec3f(0.40, 0.27, 0.018), vec3f(0.15, 0.18, 0.42), vec3f(0.25, 0.13, 0.31));
/** Where on the stem they begin, and half their width. */ const HEAD = array<vec2f, 4>(vec2f(0.955, 0.026), vec2f(0.80, 0.013), vec2f(0.95, 0.012), vec2f(0.92, 0.013));
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; o.position = vec4f(0.0, 0.0, -1.0, 1.0); o.vW = vec3f(0.0); o.vN = vec3f(0.0, 1.0, 0.0); o.vCol = vec4f(0.0); o.vHead = vec4f(0.0, 0.0, 0.0, 2.0); o.vUp = vec2f(0.0);
  let T = meadowTiles[u32(uniform.first) + pcInstanceIndex]; let r = input.aOwn; let turn = T.z * 1.5707963; var q = input.aPos.xy - 0.5; q = vec2f(cos(turn) * q.x + sin(turn) * q.y, cos(turn) * q.y - sin(turn) * q.x);
  let root = T.xy + (0.5 + q) * uniform.side; let eye = frame.camPos.xyz; let away = length(root - eye.xz); if (away > uniform.reach.w) { return o; }
  var s = spotAt(root); if (s.here < 0.5) { return o; }
  let far = length(vec3f(root.x, s.y, root.y) - eye); let share = smoothstep(uniform.reach.x, uniform.reach.y, far) * (1.0 - smoothstep(uniform.reach.z, uniform.reach.w, far)); let grown = sat((share - fract(r.w * 7.0 + r.x * 3.0)) * 5.0); if (grown <= 0.0) { return o; }
  // tussocks: roots draw together, blades lean apart
  let wild = smoothstep(0.25, 0.8, s.wild) * (1.0 - smoothstep(1.3, 1.9, s.wild)); let below = smoothstep(1.2, 1.8, s.wild); let cell = floor(root / 0.62); let id = hashU2(u32(i32(cell.x) + 70000), u32(i32(cell.y) + 70000)); let heart = (cell + 0.18 + 0.64 * vec2f(hash1(id, 1u), hash1(id, 2u))) * 0.62; let off = root - heart;
  let p = root - off * wild * (0.2 + 0.6 * r.y * r.y); let tone = hash1(id, 3u); let season = u32(frame.misc.z + 0.5); let rank = fbm2(p * 0.085 + 40.0); let some = vnoise(p * 0.37 + 9.0);
  if (below > 0.5 && (some < 0.42 || r.z > 0.55)) { return o; }
  var h = s.high * mix(0.75 + 0.5 * r.z, (0.34 + 1.05 * smoothstep(0.25, 0.75, rank)) * (0.62 + 0.62 * tone) * (0.55 + 0.62 * r.z), max(wild, below)) * sat(s.here * 2.2 - 0.9); h *= select(1.0, 0.72, season == 3u) * select(1.0, 0.7, season == 0u && wild > 0.5); h = (h - frame.wx1.x * 0.16) * grown; if (h < 0.008) { return o; }
  let v = input.aPos.z; let level = floor(v * 0.5 + 0.01); let side = v - level * 2.0 - 0.5; // two corners at the foot, two half way up, one at the tip
  let flowering = season > 0u && season < 3u && hash1(id, 5u) > 0.86 && some > 0.4; let stem = wild > 0.5 && r.w > select(0.90, 0.965, flowering); let kind = u32(hash1(id, 6u) * 3.99); let head = HEAD[kind]; let flat_ = uniform.reach.x > 0.0; let over = stem && flat_; // (further away a blade has three corners: that of a stem stands on its tip, so that the ear shows)
  let tip = select(level > 1.5, level < 0.5, over); let straw = mix(vec3f(0.225, 0.180, 0.092), vec3f(0.165, 0.128, 0.066), r.y); if (stem) { h *= 1.22; }
  let up = select(select(select(0.0, select(0.5, select(0.74, head.x, flowering), stem), level > 0.5), 1.0, tip), select(0.0, 1.0, level < 0.5), over); let yaw = r.x * 6.283 + r.w * 40.0; let any = vec2f(cos(yaw), sin(yaw)); let outward = off / max(length(off), 0.05); let along = normalize(mix(any, outward, 0.55 * wild) + vec2f(1e-4, 0.0)); let across = vec2f(-any.y, any.x);
  let wind = frame.wx1.z; let blow = vec2f(cos(frame.wx1.w), sin(frame.wx1.w)); let t = frame.camPos.w; let wave = 0.5 + 0.5 * sin(t * 1.5 - dot(p, WIND_WAY) * 0.42 + 1.4 * vnoise(p * 0.12) * 3.0) * sin(t * 0.47 - dot(p, WIND_WAY) * 0.11 + 2.0); let shiver = 0.12 * sin(t * 5.3 + r.y * 40.0) * wave;
  let lean = along * (0.18 + 0.62 * r.y * r.y) * select(1.0, 0.45, stem) * h + blow * wind * h * (0.10 + 0.34 * wave + shiver); let bend = up * up;
  let pixel = far * frame.camFwd.w * frame.res.w; var wide = mix(0.0019 + 0.0013 * r.z, 0.0024 + 0.0026 * r.z, max(wild, below)); if (stem) { wide = select(wide * 0.4, select(wide * 1.7, head.y, flowering), over || level > 0.5); } wide = max(wide, pixel * select(0.85, 0.55, level > 0.5 && !stem)) * select(1.0, 0.0, select(tip, level > 1.5, over));
  let w = vec3f(p.x + lean.x * bend, s.y - 0.012 + h * up * (1.0 - 0.18 * dot(lean, lean) / (h * h + 1e-4) * up), p.y + lean.y * bend) + vec3f(across.x, 0.0, across.y) * side * 2.0 * wide;
  // colour: that of the ground it stands on, so that nobody sees where the last blades end
  let open = wildAt(p, vec2f(10.0)).rgb; let mown = lawnAt(p, vec2f(10.0)).rgb; let shade = vec3f(0.040, 0.066, 0.018) * (0.8 + 0.5 * tone); var c = mix(mix(mown, open * vec3f(0.95, 1.12, 0.92), smoothstep(0.2, 0.9, s.wild)), shade, below); c *= 0.80 + 0.42 * r.y;
  let ripe = select(select(0.42, 0.06, season == 0u), 0.85, season >= 2u) * wild; c = mix(c, straw, sat(ripe * (0.10 + 0.75 * up) * (0.35 + 1.1 * tone))); c = mix(c, straw * 0.9, smoothstep(0.84, 1.0, fract(r.w * 13.0)) * 0.7 * (1.0 - below)); if (season == 3u) { c = mix(c, straw * (0.7 + 0.4 * r.y), 0.8 * max(wild, below)); } if (stem) { o.vHead = select(vec4f(mix(straw, vec3f(0.115, 0.078, 0.050), 0.55 * tone), 0.72), vec4f(BLOOM[kind] * (0.75 + 0.45 * r.y), head.x), flowering); } o.vUp = vec2f(up, max(wild, below));
  let deep = mix(0.55, 0.30, wild); o.vCol = vec4f(c * (0.62 + 0.62 * up), deep + (1.0 - deep) * up); let face = vec3f(any.x, 0.0, any.y); o.vN = normalize(vec3f(0.0, 1.0, 0.0) + face * 0.35 * (up - 0.4) + vec3f(across.x, 0.0, across.y) * side * 0.6 + vec3f(lean.x, 0.0, lean.y) * 0.4 / max(h, 0.02)); o.vW = w; o.position = frame.viewProj * onLand(w); return o;
}
//FRAGMENT
#include "frame"
#include "common"
varying vW: vec3f;
varying vN: vec3f;
varying vCol: vec4f;
varying vHead: vec4f;
varying vUp: vec2f;
const CLS_STD: u32 = 0u; const CLS_LEAF: u32 = 1u; const CLS_GLASS: u32 = 2u; const CLS_WATER: u32 = 4u; const CLS_SNOW: u32 = 6u; const CLS_CLOTH: u32 = 7u;
struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
#include "weather"
#include "gbuffer"
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let w = input.vW; let n = normalize(input.vN); let a = input.vCol.a; var s = Surf(mix(input.vCol.rgb, input.vHead.rgb, smoothstep(input.vHead.w - 0.015, input.vHead.w + 0.015, input.vUp.x)), 0.7, n, 0.0, vec3f(0.0), CLS_LEAF, 0.25 + 0.75 * a, a); gKeep = 0.5; s = applyWeather(s, w, n, mix(0.8, 0.34, input.vUp.y), 0.004); return writeSurf(s, s.n, velocityOf(w, w));
}
