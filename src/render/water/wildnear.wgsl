//VERTEX
#include "frame"
#include "common"
/*SIZES*/
// A plant of the Don Valley close by, as woodnear.wgsl does it for the harbour: a trunk, a limb to every leaf mass, sprays of leaves (in winter: twigs) all over the masses. Grass is a dozen cards full of blades.
attribute aCorner: vec3f;
var<storage, read> trees: array<vec4f>;
var<storage, read> masses: array<vec4f>;
var<storage, read> nearest: array<u32>;
uniform reach: f32;                        // distance at which the plain ones take over: trees
uniform reachLow: f32;                     // bushes and grass
varying vUv: vec2f;                        // −1..1 on the card
varying vW: vec3f;
varying @interpolate(flat, either) vN: vec3f;
varying @interpolate(flat, either) vA: vec4f; // plant colour, card seed, share in the blend, 0 leaves 1 wood 2 twigs 3 grass
varying @interpolate(flat, either) vB: vec4f; // light from the sun, shade (leaves: how squarely their mass is seen there), kind, half size in metres
varying @interpolate(flat, either) vC: vec4f; // middle of the crown, height of the plant
/** No part of a ball of radius r around c can be in the picture. */
fn outside(c: vec3f, r: f32) -> bool {
  let m = frame.viewProj; let p = m * onLand(c); let wide = vec2f(length(vec3f(m[0].x, m[1].x, m[2].x)), length(vec3f(m[0].y, m[1].y, m[2].y)));
  return p.w < -r || any(abs(p.xy) > vec2f(p.w) + r * (1.0 + wide));
}
fn turned(m: vec3f, a: vec2f) -> vec3f { return vec3f(m.x * a.x - m.z * a.y, m.y, m.x * a.y + m.z * a.x); }
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let id = nearest[input.instanceIndex]; let t = tree(trees[id]); let h = t.z; let kind = u32(t.w); let k = KIND[kind]; let rnd = fract(t.w); let hue = plantHue(trees[id].xy, rnd); let turn = rnd * 97.0 + hue * 31.0; let cs = vec2f(cos(turn), sin(turn)); let shape = (kind * SHAPES + u32(hue * 61.0) % SHAPES) * MASSES;
  let foot = vec3f(t.x, treeFoot(trees[id]), t.y); let c = foot + vec3f(0.0, k.z * h, 0.0); let q = u32(input.aCorner.z); let seed = hashU2(id, q); let bare = frame.misc.z > 2.5 && kind != 2u; let near = select(uniform.reach, uniform.reachLow, isLow(kind)); let share = 1.0 - smoothstep(near * CHANGE.y, near, distance(frame.camPos.xz, foot.xz));
  let sway = vec3f(cos(frame.wx1.w), 0.0, sin(frame.wx1.w)) * frame.wx1.z * (0.6 + 0.4 * sin(frame.camPos.w * 1.7 + turn));
  var w = vec3f(0.0); o.vC = vec4f(c, h); o.vUv = input.aCorner.xy; o.vA = vec4f(hue, hash1(seed, 9u), share, 1.0); o.vB = vec4f(0.7, 0.8, f32(kind), 0.1); o.vN = vec3f(0.0, 1.0, 0.0);
  if (share <= 0.0 || (kind == 7u && q >= TUFTS) || outside(c, 1.2 * h + 1.0)) { o.position = vec4f(0.0, 0.0, -1.0, 1.0); o.vW = foot; return o; }
  if (kind == 7u) { let f = TAU * hash1(seed, 1u); let side = vec3f(cos(f), 0.0, sin(f)); let out_ = vec3f(-side.z, 0.0, side.x) * (2.0 * hash1(seed, 2u) - 1.0); let e = input.aCorner.y * 0.5 + 0.5; let tall = h * (0.72 + 0.34 * hash1(seed, 3u)); let wide = 0.42 * h * (0.7 + 0.5 * hash1(seed, 4u));
    w = foot + out_ * 0.55 * h + side * (input.aCorner.x * wide + (hash1(seed, 5u) - 0.5) * 0.7 * h) + vec3f(0.0, tall * e - 0.04, 0.0) + (out_ * 0.35 * h + sway * 0.035 * h) * e * e; o.vA = vec4f(rnd, hash1(seed, 9u), share, 3.0); o.vB = vec4f(0.55 + 0.45 * e, 0.45 + 0.55 * e, hue, wide); o.vN = normalize(vec3f(0.0, 1.0, 0.0) + normalize(frame.camPos.xyz - foot) * 0.6); o.vW = w; o.position = frame.viewProj * onLand(w); return o; }
  let y0 = select(0.30, 0.06, kind == 2u || kind == 4u || kind == 5u); let top = foot + vec3f((hash1(id, 1u) - 0.5) * 0.06 * h, h * (k.z + select(0.02, 0.36, kind == 2u || kind == 3u)), (hash1(id, 2u) - 0.5) * 0.06 * h);
  if (q <= MASSES || bare) { // trunk, limbs, twigs: ribbons that face the viewer
    var a = foot - vec3f(0.0, 0.1, 0.0); var b = top; var ra = k.w * h * 1.35; var rb = k.w * h * 0.45;
    if (q > 0u) { let m = masses[shape + (q - 1u) % MASSES] * h; let g = c + turned(m.xyz, cs); let u = y0 + 0.62 * hash1(seed, 1u); a = mix(foot, top, u); b = g; ra = k.w * h * 0.5; rb = k.w * h * 0.12;
      if (q > MASSES) { let z = 1.0 - 2.0 * hash1(seed, 4u); let f = TAU * hash1(seed, 5u); let dir = vec3f(sqrt(1.0 - z * z) * cos(f), z * 0.8 + 0.25, sqrt(1.0 - z * z) * sin(f)); a = mix(mix(foot, top, 0.45 + 0.5 * hash1(seed, 6u)), g, 0.35 + 0.65 * hash1(seed, 7u)); b = g + normalize(dir) * m.w * (0.9 + 0.35 * hash1(seed, 8u)); ra = distance(a, b) * 0.42; rb = ra; o.vA.w = 2.0; } }
    let v = normalize(frame.camPos.xyz - mix(a, b, 0.5)); let axis = b - a; let side = normalize(cross(axis, v)); let e = input.aCorner.y * 0.5 + 0.5; let px = distance(frame.camPos.xyz, a) * 2.0 * frame.camFwd.w * frame.res.w;
    let half_ = max(mix(ra, rb, e), 0.6 * px); w = mix(a, b, e) + side * input.aCorner.x * half_; o.vN = normalize(v + vec3f(0.0, 0.3, 0.0)); o.vB = vec4f(0.6, mix(0.45, 0.9, e), f32(kind), length(axis) * 0.5);
  } else {
    let i = q - MASSES - 1u; let m = masses[shape + i % MASSES] * h; let g = turned(m.xyz, cs); let z = 1.0 - 2.0 * (f32(i / MASSES) + hash1(seed, 1u)) / f32(SPRAYS); let f = TAU * (f32(i) * 0.618034 + 0.3 * hash1(seed, 2u)); let dir = vec3f(sqrt(max(0.0, 1.0 - z * z)) * cos(f), z, sqrt(max(0.0, 1.0 - z * z)) * sin(f));
    let at = g + dir * m.w * (0.54 + 0.32 * hash1(seed, 3u)); let size = m.w * (0.42 + 0.20 * hash1(seed, 4u)); let v = normalize(frame.camPos.xyz - c - at); let lean = normalize(v + dir * 0.55); let r0 = normalize(cross(vec3f(0.0, 1.0, 0.0), lean) + vec3f(1e-4, 0.0, 0.0)); let u0 = cross(lean, r0); let s = TAU * hash1(seed, 6u);
    let r = r0 * cos(s) + u0 * sin(s); let u = u0 * cos(s) - r0 * sin(s); w = c + at + (r * input.aCorner.x + u * input.aCorner.y) * size + sway * 0.006 * h * (0.4 + at.y / h) * (0.7 + 0.6 * hash1(seed, 7u));
    o.vN = dir; o.vA.w = 0.0; o.vB = vec4f(1.0, sq(sat(dot(dir, v) + 0.25)), f32(kind), size);
  }
  o.vW = w; o.position = frame.viewProj * onLand(w); return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "surface"
/*SIZES*/
varying vUv: vec2f;
varying vW: vec3f;
varying @interpolate(flat, either) vN: vec3f;
varying @interpolate(flat, either) vA: vec4f;
varying @interpolate(flat, either) vB: vec4f;
varying @interpolate(flat, either) vC: vec4f;
/** The same pattern as on the plain plant (wild.wgsl), at the same places: that is what makes the two look alike where one takes over from the other. */
fn leaves(p: vec3f, scale: f32, fp: f32, w: vec3f) -> vec4f {
  let l = log2(max(fp * scale * 190.0, 1.0)); let q = p * scale; var s = textureSampleLevel(leafNoise, leafNoiseSampler, q.xy, l) * w.z + textureSampleLevel(leafNoise, leafNoiseSampler, q.zy + 0.37, l) * w.x;
  if (w.y > 0.1) { s += textureSampleLevel(leafNoise, leafNoiseSampler, q.xz + 0.71, l) * w.y; } else { s /= 1.0 - w.y; } return clamp((s - 0.5) * 1.45 + 0.5, vec4f(0.0), vec4f(1.0));
}
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let part = input.vA.w; let season = u32(frame.misc.z + 0.5); let dither = noise1(vec2u(input.position.xy), frame.count.x, u32(input.vA.y * 255.0)); if (dither > input.vA.z) { discard; }
  let uv = input.vUv; let fp = length(dpdx(input.vW)); let kind = u32(input.vB.z); let rnd = input.vA.x; var s = Surf(vec3f(0.09, 0.075, 0.06) * (0.8 + 0.4 * rnd), 0.9, input.vN, 0.0, vec3f(0.0), CLS_STD, input.vB.x, input.vB.y); let L = frame.keyDir.xyz;
  if (part > 2.5) { let b = blades(vec2f(uv.x, uv.y * 0.5 + 0.5), input.vA.y * 61.0, fp / input.vB.w); if (fract(dither / max(input.vA.z, 1e-3) * 7.13) > b.x) { discard; } s.albedo = grassColour(rnd, input.vB.z, uv.y * 0.5 + 0.5, season) * b.y; s.cls = CLS_LEAF; s.rough = 0.8; }
  else if (part > 1.5) { // a spray of twigs: one stem, side shoots in pairs that lean forward
    let y = uv.y * 0.5 + 0.5; let x = abs(uv.x + 0.12 * sin(y * 7.0 + input.vA.y * 40.0) * y); let unit = input.vB.w * 2.0; let px = max(fp / unit, 1e-4); let stem = 0.010 * (1.0 - 0.7 * y); let reach = 0.95 * (1.0 - y * 0.75) * smoothstep(-0.05, 0.25, y);
    let row = y * 7.0 - x * 2.6 + 0.35 * sign(uv.x); let shoot = abs(fract(row) - 0.5) / 7.0 * 0.9; let fine = abs(fract(y * 23.0 + x * 9.0 * sign(fract(row) - 0.5)) - 0.5) / 23.0;
    var cover = sat(stem / px * 2.0) * smoothstep(px, 0.0, x * 0.42 - stem); if (x < reach) { cover = max(cover, sat(0.0065 / px) * smoothstep(px, 0.0, shoot - 0.0045)); cover = max(cover, 0.7 * sat(0.0045 / px) * smoothstep(px, 0.0, fine - 0.002) * smoothstep(0.05, 0.3, x)); }
    if (fract(dither / max(input.vA.z, 1e-3) * 7.13) > cover) { discard; } s.albedo = wildColour(rnd, 0u, 3u); s.sun = 0.85; s.ao = 0.9;
  } else if (part < 0.5) { // a spray of leaves
    if (dot(uv, uv) > 1.16) { discard; } // (whatever the noise says below)
    let C = input.vC.xyz; let h = input.vC.w; let k = KIND[kind]; let at = input.vW - C; var ww = normalize(frame.camPos.xyz - C); ww *= ww; ww *= ww; ww /= ww.x + ww.y + ww.z; let clump = select(0.15, 0.42, isLow(kind)) * (0.85 + 0.3 * rnd); let tone = leaves(input.vW, clump, fp, ww);
    if (1.0 - dot(uv, uv) < 0.85 * tone.y - 0.16) { discard; } // ragged at the rim
    let grid = max(select(7.0, 9.0, kind == 2u), input.vB.w / 0.145); let q = uv * grid + input.vA.y * 31.0; let small = input.vB.w / grid; let whole = smoothstep(small * 0.45, small * 0.75, fp); var shade = 1.0; var hit = 0.0; // from where a leaf is a pixel on it is a surface with a pattern
    if (whole < 1.0) {
      for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) { let g = floor(q) + vec2f(f32(i), f32(j)); let mid = (g + 0.5 - input.vA.y * 31.0) / grid; if (dot(mid, mid) > 0.8649) { continue; } let hh = hashU2(bitcast<u32>(i32(g.x)), bitcast<u32>(i32(g.y))); let d = q - g - vec2f(0.15 + 0.7 * hash1(hh, 2u), 0.15 + 0.7 * hash1(hh, 3u)); if (dot(d, d) > 0.609) { continue; } let a = TAU * hash1(hh, 1u); let e = vec2f(d.x * cos(a) + d.y * sin(a), d.y * cos(a) - d.x * sin(a));
        if (length(mid) > 0.93 - 0.35 * hash1(hh, 4u)) { continue; } let slim = select(0.42, 0.13, kind == 2u || kind == 1u); if (abs(e.y) < slim * (1.0 - sq(e.x / 0.78)) && abs(e.x) < 0.78 && hash1(hh, 5u) >= hit * 0.999) { hit = hash1(hh, 5u) + 0.001; shade = 0.75 + 0.5 * hash1(hh, 6u) + 0.25 * e.y / slim; } } }
      if (hit <= 0.0) { if (fract(dither / max(input.vA.z, 1e-3) * 7.13) >= whole) { discard; } } shade = mix(shade, 1.0, whole);
    }
    // from here on as on the plain plant: colour, the side away from the sun, the underside, the gaps between the masses
    let fine = leaves(input.vW, clump * 4.3, fp, ww); let tip = sat(0.55 * tone.x + 0.45 * tone.y); s.cls = CLS_LEAF; s.rough = mix(0.62, 0.85, whole); s.n = normalize(input.vN + (tone.yzw - 0.5) * 1.5 + (fine.xyz - 0.5) * 0.9 + (vec3f(hash1(u32(hit * 65535.0), 1u), hash1(u32(hit * 65535.0), 2u), hash1(u32(hit * 65535.0), 3u)) - 0.5) * 0.7 * (1.0 - whole));
    s.albedo = wildColour(rnd, kind, season) * shade * (0.5 + 0.75 * tone.x + 0.5 * (fine.x - 0.5) + 0.35 * (fine.w - 0.5)) * mix(vec3f(0.86, 0.90, 0.95), vec3f(1.16, 1.10, 0.92), sat(1.6 * tip - 0.3));
    s.sun = smoothstep(-0.55, 0.45, dot(at, L) / (max(k.x, k.y) * h) + (tone.x - 0.5) * 0.9 + (fine.x - 0.5) * 0.3); s.ao = mix(0.26, 1.0, smoothstep(-1.05, 0.45, at.y / (k.y * h))) * mix(0.42, 1.0, smoothstep(0.03, 0.55, input.vB.y)) * (0.45 + 0.85 * tone.x) * (0.8 + 0.4 * fine.z);
  } else { let v = normalize(frame.camPos.xyz - input.vW); s.n = normalize(input.vN + normalize(cross(input.vN, vec3f(0.0, 1.0, 0.0)) + vec3f(1e-4)) * -uv.x * 0.9); s.albedo *= 0.7 + 0.6 * grain(input.vW * vec3f(1.0, 0.25, 1.0), 0.6, fp); }
  gKeep = 0.7; s = applyWeather(s, input.vW, s.n, 1.0, fp); return writeSurf(s, s.n, velocityOf(input.vW, input.vW));
}
