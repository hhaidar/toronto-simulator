// Panes of clear glass in front of rooms that are really there (models/landmarks/panes.ts). Drawn into the effects target after the temporal filter, like the fences: what stands
// behind stays as sharp as it is, a little dimmer, and the mirror image on top is worked out per pixel from the plane of the pane: the sky, the street, and the houses opposite
// as flat fronts of the right distance, height and colour (world/clearglass.ts looks them up). No rays, no grain, nothing that smears.
//VERTEX
#include "frame"
attribute aPos: vec3f;
attribute aNormal: vec3f;
attribute aUv: vec3f; // panes along and up, which kind
varying vW: vec3f;
varying vN: vec3f;
varying vQ: vec2f;
varying @interpolate(flat, either) vK: u32;
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let w = input.aPos; let c = frame.viewProjU * onLand(w); o.position = vec4f(c.xy, 0.5 * c.w, c.w);
  o.vW = w; o.vN = input.aNormal; o.vQ = input.aUv.xy; o.vK = u32(input.aUv.z + 0.5); return o;
}
//FRAGMENT
#include "frame"
#include "world"
#include "common"
#include "sky"
struct Kind { size: vec2f, joint: vec2f, metal: vec3f, mirror: f32, tint: vec3f, clear: f32, tilt: f32, bulge: f32, first: f32, count: f32, a: vec2f, t: vec2f } // count < 0: the other side is a dark shaft
var<storage, read> kinds: array<Kind>;
var<storage, read> houses: array<vec4u>; // every 2 m along a street: distance and height in cm, wall colour, then storey, ground floor and bay in dm and which house
var sceneDepth: texture_depth_2d;
var skyMap: texture_2d<f32>;
var skyMapSampler: sampler;
var groundMap: texture_2d<f32>;
var groundMapSampler: sampler;
var lampMap: texture_2d<f32>;
var lampMapSampler: sampler;
#include "sunfloor"
varying vW: vec3f;
varying vN: vec3f;
varying vQ: vec2f;
varying @interpolate(flat, either) vK: u32;
/** Share of a pixel of width f that a bar covers: d = distance from its middle, h = half its width. */
fn bar(d: f32, h: f32, f: f32) -> f32 { return clamp(min(d + 0.5 * f, h) - max(d - 0.5 * f, -h), 0.0, f) / f; }
fn sunAt(p: vec3f) -> vec3f {
  let edge = min(sunFloor(worldUV(p.xz)), sunFloor(worldUV(p.xz + frame.keyDir.xz * 2.2)));
  return frame.keyCol.rgb * smoothstep(edge - 0.9, edge + 0.9, p.y) * 0.318;
}
fn lampsAt(p: vec2f) -> vec3f { return textureSampleLevel(lampMap, lampMapSampler, worldUV(p), 0.0).rgb * frame.sunDir.w; }
struct Hit { c: vec3f, t: f32 }
/** The houses on the other side of the street. `wide`: width of a pixel at one metre, `gone`: metres to the pane. */
fn opposite(k: Kind, w: vec3f, r: vec3f, wide: f32, gone: f32) -> Hit {
  let none = Hit(vec3f(0.0), 1e9); let T = k.t; let N = vec2f(-T.y, T.x); let rq = dot(r.xz, N); if (k.count < 1.0 || rq < 0.04) { return none; }
  let p = w.xz - k.a; let s0 = dot(p, T); let q0 = dot(p, N); let slip = dot(r.xz, T) / rq; var far = 22.0; var s = 0.0; var h = vec4u(0u);
  for (var i = 0; i < 4; i++) { s = s0 + slip * max(far - q0, 0.5); let c = floor((s + 150.0) * 0.5); if (c < 0.0 || c >= k.count) { return none; } h = houses[u32(k.first + c)]; if (h.x != 0u) { far = f32(h.x) * 0.01; } }
  if (h.x == 0u) { return none; } let t = max(far - q0, 0.5) / rq; let y = w.y + r.y * t; if (y < 0.1 || y > f32(h.y) * 0.01) { return none; }
  // rows of windows, a shop window on the ground floor
  let size = vec4f(vec4u(h.w & 255u, (h.w >> 8u) & 255u, (h.w >> 16u) & 255u, h.w >> 24u)) * vec4f(0.1, 0.1, 0.1, 1.0); let shop = y < size.y;
  let f2 = vec2f(s / size.z, select((y - size.y) / size.x, y / size.y, shop)); let cell = floor(f2) + vec2f(0.0, select(1.0, 0.0, shop)); let f = fract(f2);
  let open = select(vec2f(0.24, 0.3), vec2f(0.43, 0.35), shop); let d = abs(f - vec2f(0.5, select(0.5, 0.44, shop))) - open; let soft = (gone + t) * wide / vec2f(size.z, select(size.x, size.y, shop));
  let sharp_ = clamp(0.5 - d.x / soft.x, 0.0, 1.0) * clamp(0.5 - d.y / soft.y, 0.0, 1.0); let win = mix(sharp_, 4.0 * open.x * open.y, smoothstep(0.5, 1.5, max(soft.x, soft.y)));
  let at = k.a + T * s + N * (far - 0.8); let n = vec3f(-N.x, 0.0, -N.y); let wall = pow(unpack4x8unorm(h.z).rgb, vec3f(2.2)) * (1.0 - 0.2 * frame.wx0.z);
  let light = sunAt(vec3f(at.x, y, at.y)) * max(dot(n, frame.keyDir.xyz), 0.0) + frame.amb.rgb * 0.62 + lampsAt(at) * exp(-y * 0.16);
  let awake = step(hash2f(cell + vec2f(size.w * 7.0, 3.0)), select(0.3, 0.7, shop)) * frame.sunDir.w; let glass = frame.amb.rgb * 0.24 + vec3f(1.0, 0.68, 0.4) * awake * (0.06 + 0.1 * hash2f(cell + vec2f(5.0, size.w)));
  return Hit(mix(wall * light, glass, win), t);
}
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var o: FragmentOutput; let k = kinds[input.vK]; let w = input.vW; let q = input.vQ; let fu = max(length(vec2f(dpdx(q.x), dpdy(q.x))), 1e-5); let fv = max(length(vec2f(dpdx(q.y), dpdy(q.y))), 1e-5);
  let ray = w - frame.camPos.xyz; let gone = length(ray); let D = ray / max(gone, 1e-3); let z = dot(ray, frame.camFwd.xyz); let px = vec2i(input.position.xy);
  let seen = frame.camUp.w / max(textureLoad(sceneDepth, clamp(px, vec2i(0), vec2i(textureDimensions(sceneDepth)) - 1), 0), 1e-9); let steep = select(0.0, min(0.8 * (abs(dpdx(z)) + abs(dpdy(z))), 4.0), k.count < 0.0); // (up a tall shaft one pixel covers metres of it, and the bars right behind the glass would come through in rings)
  let there = smoothstep(-0.012 - 0.0015 * z - steep, -steep, seen - z); if (there <= 0.0) { discard; }
  // every pane hangs a little differently; that has to go before a pane gets as small as a pixel, nothing filters this picture any more
  let cell = floor(q); let f = q - cell; let calm = smoothstep(0.45, 0.12, max(fu, fv)); let id = cell + vec2f(f32(input.vK) * 31.0, 7.0); let lean = vec2f(hash2f(id), hash2f(id + vec2f(17.0, 5.0))) - 0.5;
  var n = normalize(input.vN); if (dot(n, D) > 0.0) { n = -n; } let side = normalize(cross(vec3f(0.0, 1.0, 0.0), n) + vec3f(1e-5, 0.0, 0.0)); let up = cross(n, side); let turn = (lean * k.tilt * 2.0 + (f - 0.5) * k.bulge) * calm;
  n = normalize(n + side * turn.x + up * turn.y); let F = k.mirror + (1.0 - k.mirror) * pow5(1.0 - max(-dot(n, D), 0.0)); let r = reflect(D, n); let wide = 2.0 * frame.camFwd.w * frame.res.w;
  // what it mirrors: the sky, or the street if the ray gets there first, or a house
  var seenIn = textureSampleLevel(skyMap, skyMapSampler, skyUV(normalize(vec3f(r.x, max(r.y, 0.0015), r.z))), 0.0).rgb; let house = opposite(k, w, r, wide, gone); var t = 1e8;
  if (r.y < -0.002) {
    t = (w.y - 0.05) / -r.y; let g = w.xz + r.xz * t; let a = textureSampleLevel(groundMap, groundMapSampler, worldUV(g), 0.0).rgb; let c = mix(a * a, vec3f(0.72), frame.wx1.x * 0.55);
    seenIn = c * (sunAt(vec3f(g.x, 0.15, g.y)) * max(frame.keyDir.y, 0.0) + frame.amb.rgb * 0.8 + lampsAt(g));
  }
  if (house.t < t) { seenIn = house.c; } let sun = sunAt(w); let nl = max(dot(n, frame.keyDir.xyz), 0.0);
  seenIn += sun * 14.0 * pow(max(dot(r, frame.keyDir.xyz), 0.0), 2500.0);
  if (k.count < 0.0 && dot(input.vN, D) > 0.0) { seenIn = frame.amb.rgb * 0.015; } // seen from the dark shaft behind it
  let body = pow(k.tint, vec3f(2.2)); let sky = frame.amb.rgb * (0.7 + 0.25 * n.y); let lamp = lampsAt(w.xz) * exp(-max(w.y, 0.0) * 0.12);
  var c = seenIn * F + body * (sky + sun * nl) * 0.1; var a = 1.0 - (1.0 - F) * k.clear;
  // joints: dark sealant or a slim steel cap
  let m = (0.5 - abs(f - 0.5)) * k.size; let e = vec2f(fu, fv) * k.size; let flat_ = 2.0 * k.joint / k.size; let j = mix(vec2f(bar(m.x, k.joint.x, e.x), bar(m.y, k.joint.y, e.y)), flat_, smoothstep(vec2f(0.4), vec2f(1.1), vec2f(fu, fv)));
  let rim = 1.0 - (1.0 - j.x) * (1.0 - j.y); let metal = pow(k.metal, vec3f(2.2)); c = mix(c, metal * (sky + sun * nl + lamp) + sky * 0.03, rim); a = mix(a, 1.0, rim);
  // snow stays where the glass lies nearly flat, it slides off the rest
  let patch_ = smoothstep(0.72, 0.95, abs(input.vN.y)) * frame.wx1.x; if (patch_ > 0.01) { let p = floor(w.xz * 3.0); let g = fract(w.xz * 3.0); let s = g * g * (3.0 - 2.0 * g); let v = mix(mix(hash2f(p), hash2f(p + vec2f(1.0, 0.0)), s.x), mix(hash2f(p + vec2f(0.0, 1.0)), hash2f(p + vec2f(1.0, 1.0)), s.x), s.y); let cover = smoothstep(1.0 - patch_, 1.25 - patch_, v + 0.15) * 0.9; c = mix(c, (sky + sun * max(frame.keyDir.y, 0.1)) * 0.8, cover); a = mix(a, 1.0, cover); }
  let fog = frame.wx1.y; let rain = max(frame.wx0.x, frame.wx0.y * 1.2); let air = exp(-gone * (0.000045 + 0.00055 * rain + 0.01 * fog * fog + 0.0016 * fog)) * there;
  if (air < 0.003) { discard; } o.color = vec4f(c, a) * air; return o;
}
