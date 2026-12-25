//VERTEX
#include "frame"
attribute aPos: vec3f;
attribute aBank: vec2f; // metres out from the edge of the land, kind of bank
varying vW: vec3f;
varying vBank: vec2f;
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput { var o: VertexOutput; o.position = frame.viewProj * onLand(input.aPos); o.vW = input.aPos; o.vBank = input.aBank; return o; }
//FRAGMENT
#include "frame"
#include "common"
#include "surface"
#include "town"
var coverWide: texture_2d<f32>;  // shares of grass, treetops, sand; brightness of everything paved
var coverWideSampler: sampler;
var coverFine: texture_2d<f32>;
var coverFineSampler: sampler;
var useWide: texture_2d<f32>;    // shares of houses, town, open water; street light
var useWideSampler: sampler;
var useFine: texture_2d<f32>;     // on the islands: crowns, roofs, open water; street light
var useFineSampler: sampler;
uniform wideBox: vec4f;          // x0, z0, 1 / width, 1 / height
uniform fineBox: vec4f;
varying vW: vec3f;
varying vBank: vec2f;

/** Blocks of small houses: two rows of roofs back to back between the streets, trees in the gardens. rgb, a = how much of it is a treetop. */
fn homes(p: vec2f, fp: f32, leaf: vec3f, lawn: vec3f) -> vec4f {
  let far = smoothstep(3.0, 9.0, fp); let mean = vec4f(vec3f(0.115, 0.108, 0.098) * 0.55 + leaf * 0.45, 0.4); if (far >= 1.0) { return mean; }
  let quarter = floor(p / vec2f(236.0, 86.0)); let q = p - quarter * vec2f(236.0, 86.0); let turn = hash2f(quarter + 7.0);
  var c = lawn; var top = 0.0; let lot = floor(vec2f(q.x / 7.6, q.y / 43.0)); let h = hashU3(bitcast<u32>(i32(lot.x + quarter.x * 31.0)), bitcast<u32>(i32(lot.y + quarter.y * 2.0)), 9u);
  let u = vec2f(q.x - lot.x * 7.6 - 3.8, abs(q.y - 43.0) - 22.0 + (uf(h) - 0.5) * 3.0); let wide = 3.0 + 0.7 * hash1(h, 2u); let deep = 5.5 + 2.5 * hash1(h, 3u);
  let roof = select(vec3f(0.095, 0.092, 0.09), select(vec3f(0.13, 0.095, 0.075), vec3f(0.17, 0.165, 0.155), hash1(h, 5u) > 0.6), hash1(h, 4u) > 0.45) * (0.8 + 0.4 * hash1(h, 6u));
  let side = 1.0 + 0.35 * sign(u.x) * sign(frame.keyDir.x); // the slope that faces the sun
  c = mix(c, roof * side, smoothstep(fp, -fp, max(abs(u.x) - wide, abs(u.y) - deep))); 
  let street = max(smoothstep(4.4 + fp, 4.4 - fp, min(q.y, 86.0 - q.y)), smoothstep(4.4 + fp, 4.4 - fp, min(q.x, 236.0 - q.x))); c = mix(c, vec3f(0.085, 0.084, 0.083), street);
  let g = floor(p / 9.0); let d = length(p / 9.0 - g - 0.3 - 0.4 * vec2f(hash2f(g), hash2f(g + 77.0))); let r = 0.55 * hash2f(g + 13.0) * step(0.42, hash2f(g + 31.0) + 0.1 * turn); top = smoothstep(r + 0.12, r - 0.12, d) * step(0.1, r);
  return mix(vec4f(mix(c, leaf * (1.25 - d), top), top), mean, far);
}
/** Larger roofs, yards and lanes. */
fn town(p: vec2f, fp: f32, grey: f32) -> vec3f {
  let far = smoothstep(5.0, 16.0, fp); let g = floor(p / vec2f(34.0, 27.0)); let q = p - g * vec2f(34.0, 27.0); let h = hashU2(bitcast<u32>(i32(g.x)), bitcast<u32>(i32(g.y)));
  let m = vec2f(3.0 + 5.0 * hash1(h, 1u), 2.5 + 4.0 * hash1(h, 2u)); let roof = smoothstep(-fp, fp, min(min(q.x, 34.0 - q.x) - m.x, min(q.y, 27.0 - q.y) - m.y));
  let c = mix(vec3f(0.12, 0.118, 0.112), mix(vec3f(0.09), vec3f(0.42, 0.41, 0.39), sq(hash1(h, 3u))), roof); return mix(c, vec3f(grey) * vec3f(1.0, 0.985, 0.95), max(far, 0.25));
}
/** Street lamps and lit windows seen from afar, as dots that never get smaller than a pixel. */
fn dots(p: vec2f, dx: vec2f, dy: vec2f, cell: f32, share: f32, seed: f32) -> vec3f {
  let g = floor(p / cell); let h = hashU3(bitcast<u32>(i32(g.x)), bitcast<u32>(i32(g.y)), u32(seed)); let warm = mix(vec3f(1.0, 0.56, 0.24), vec3f(1.0, 0.82, 0.62), hash1(h, 3u)); let e = 19.0 * share;
  let a = max(length(dx), length(dy)); let blur = smoothstep(cell * 0.25, cell * 0.9, a); let mean = warm * e * 0.5 / (cell * cell); if (blur >= 1.0) { return mean; }
  let d = p - (g + 0.2 + 0.6 * vec2f(hash1(h, 1u), hash1(h, 2u))) * cell; let least = mix(9.0, 0.8, smoothstep(0.25, 1.6, a)); let r = vec2f(max(length(vec2f(dx.x, dy.x)) * 0.6, least), max(length(vec2f(dx.y, dy.y)) * 0.6, least)); // from above a lamp is a pool of light, from afar a spark
  let on = step(hash1(h, 4u), 0.5); return mix(warm * e * on * exp(-dot(d / r, d / r)) / (PI * r.x * r.y), mean, blur);
}

/** The same along the edges of the streets of the plan. */
fn lampsAlong(p: vec2f, dx: vec2f, dy: vec2f) -> vec3f {
  let cell = 17.0; let g = floor(p / cell); let h = hashU3(bitcast<u32>(i32(g.x)), bitcast<u32>(i32(g.y)), 17u); let warm = mix(vec3f(1.0, 0.58, 0.27), vec3f(1.0, 0.86, 0.68), step(0.45, hash1(h, 3u))); let a = max(length(dx), length(dy)); let blur = smoothstep(cell * 0.3, cell * 1.0, a);
  let c = (g + 0.12 + 0.76 * vec2f(hash1(h, 1u), hash1(h, 2u))) * cell; let edge = (planAt(c, 0.0).r * 255.0 - 128.0) / 16.0; let on = step(-2.6, edge) * step(edge, 1.4); let mean = warm * 0.026 * sat(1.0 - abs(planAt(p, 3.0).r - 0.42) * 2.0); if (blur >= 1.0) { return mean; }
  let d = p - c; let least = mix(8.0, 0.8, smoothstep(0.25, 1.6, a)); let r = vec2f(max(length(vec2f(dx.x, dy.x)) * 0.6, least), max(length(vec2f(dx.y, dy.y)) * 0.6, least)); return mix(warm * 9.5 * on * exp(-dot(d / r, d / r)) / (PI * r.x * r.y), mean, blur);
}

@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  // these triangles are kilometres long, too long for exact interpolation: meet the ground along the view ray instead
  var w = input.vW; let lane = input.vBank.y > 9.5; let bank = !lane && input.vBank.x > 0.001;
  if (!bank && !lane) { let ndc = vec2f(input.position.x * frame.res.z * 2.0 - 1.0, 1.0 - input.position.y * frame.res.w * 2.0); let h = frame.invViewProj * vec4f(ndc, 1e-3, 1.0); let rd = h.xyz / h.w - frame.eye.xyz; w = frame.eye.xyz + rd * ((LAND_Y + rise(w.xz) - frame.eye.y) / rd.y); w.y = LAND_Y; }
  let dw = dpdx(w); let ew = dpdy(w); let dx = dw.xz; let dy = ew.xz; let fp = min(length(dx), length(dy)); let wide = max(length(dx), length(dy)); let p = w.xz;
  let ff = (p - uniform.fineBox.xy) * uniform.fineBox.zw; let near = all(ff > vec2f(0.002)) && all(ff < vec2f(0.998)); var a: vec4f; var u: vec4f;
  let jag = (vec2f(vnoise(p * 0.33), vnoise(p * 0.33 + 71.0)) - 0.5) * select(7.0, 2.6, near); // hides the texels
  let fw = (p + jag - uniform.wideBox.xy) * uniform.wideBox.zw; let fn_ = ff + jag * uniform.fineBox.zw;
  if (near) { a = textureSampleGrad(coverFine, coverFineSampler, fn_, dx * uniform.fineBox.zw, dy * uniform.fineBox.zw); u = textureSampleGrad(useFine, useFineSampler, fn_, dx * uniform.fineBox.zw, dy * uniform.fineBox.zw); }
  else { a = textureSampleGrad(coverWide, coverWideSampler, fw, dx * uniform.wideBox.zw, dy * uniform.wideBox.zw); u = textureSampleGrad(useWide, useWideSampler, fw, dx * uniform.wideBox.zw, dy * uniform.wideBox.zw); }
  let off = max(max(-fw, fw - 1.0), vec2f(0.0)) / uniform.wideBox.zw; let beyond = sat(max(off.x, off.y) / 900.0); a = mix(a, vec4f(0.34, 0.34, 0.0, 0.075), beyond); u = mix(u, vec4f(0.55, 0.12, 0.0, 0.35), beyond);

  let season = u32(frame.misc.z + 0.5); let big = fbm2(p * 0.013 + 3.0); let mid = fbm2(p * 0.11 + 9.0); let close = 1.0 - smoothstep(0.03, 0.35, fp); let fine = turf(p, 0.13, fp); let tuft = mix(0.5, turf(p.yx, 0.8, fp), close);
  let dry = select(0.16, 0.72, season == 3u || (season == 0u && frame.misc.w < 100.0)); let lawn = mix(vec3f(0.057, 0.094, 0.0205), vec3f(0.150, 0.128, 0.056), sat(dry * (0.2 + 0.8 * mid + 0.7 * big) + 0.22 * smoothstep(0.62, 0.9, fine))) * (0.62 + 0.44 * fine + 0.32 * tuft);
  let leaf = leafColour(hash2f(floor(p / 11.0)), 0.0, season) * (0.6 + 0.8 * mid);
  let joint = 1.0 - 0.25 * (1.0 - smoothstep(0.03, 0.09 + fp, min(abs(fract(p.x / 6.0) - 0.5), abs(fract(p.y / 6.0) - 0.5)) * 6.0)) * (1.0 - smoothstep(0.1, 0.5, fp)) * smoothstep(0.12, 0.2, a.a);
  // yards and lots: every plot has had its own asphalt, gravel or concrete
  let tilt = vec2f(p.x * 0.985 + p.y * 0.174, p.y * 0.985 - p.x * 0.174); let pc = floor((tilt + 9.0 * (vnoise(p * 0.02) - 0.5)) / vec2f(74.0, 47.0)); let ph = hashU3(bitcast<u32>(i32(pc.x)), bitcast<u32>(i32(pc.y)), 5u); let yard = select(1.0 - smoothstep(0.12, 0.4, u.r + u.g), 0.0, near);
  let own = mix(vec3f(1.0), mix(vec3f(0.62), mix(vec3f(1.9, 1.84, 1.7), vec3f(1.65, 1.42, 1.12), hash1(ph, 2u)), sq(hash1(ph, 1u))), yard * (1.0 - smoothstep(12.0, 40.0, fp)));
  let soil = sat(1.0 - a.r - a.g - a.b); let paved = a.a * own * vec3f(1.0, 0.985, 0.95) * (0.72 + 0.36 * mid + 0.2 * fine + 0.1 * tuft) * joint; let beach = vec3f(0.40, 0.34, 0.235) * (0.74 + 0.36 * fine + 0.16 * tuft);
  // edges between surfaces: grass wins or loses by its own texture instead of fading
  let edge = smoothstep(0.35, 0.65, a.r + (tuft - 0.5) * 0.5 * close); let green = select(a.r, mix(a.r, edge, close), near && soil > 0.02);
  var c = lawn * green + leaf * a.g + beach * a.b + paved * select(1.0, (1.0 - green) / max(1.0 - a.r, 0.05), near && soil > 0.02); var tops = a.g;
  // the town around the square is known house by house, street by street
  let tf = (p - uniform.planBox.xy) * uniform.planBox.zw; let rim = min(tf, 1.0 - tf) / max(uniform.planBox.zw, vec2f(1e-9)); let town_ = select(smoothstep(20.0, 260.0, min(rim.x, rim.y)), 0.0, near || lane || uniform.planBox.z <= 0.0); var asphalt = 0.0; var q = vec4f(0.0);
  if (town_ > 0.0) {
    q = textureSampleGrad(plan, planSampler, tf, dx * uniform.planBox.zw, dy * uniform.planBox.zw); let inside = (q.r * 255.0 - 128.0) / 16.0; let soft = max(fp * 0.7, 0.10); let homely = sat(u.r * 1.4 - u.g); asphalt = smoothstep(-soft, soft, inside) * (1.0 - u.b);
    var g = mix(c, mix(lawn, leaf * 0.9, 0.35 * mid) * (0.8 + 0.4 * tuft), homely * 0.8); // gardens
    let slabs = vec3f(0.235, 0.228, 0.212) * (0.78 + 0.26 * mid + 0.2 * tuft) * joint; let walk = mix(smoothstep(-4.2 - soft, -4.2 + soft, inside), sat((0.8 - abs(inside + 2.3)) / (2.0 * soft) + 0.5) * min(1.0, 1.6 / fp), homely); g = mix(g, slabs, walk * (1.0 - u.b) * sat(1.0 - a.b));
    let patch_ = vnoise(p * 0.045); let tar = vec3f(0.079, 0.079, 0.080) * (0.72 + 0.4 * mid + 0.16 * fine) * (0.8 + 0.45 * smoothstep(0.35, 0.7, patch_)); g = mix(g, tar, asphalt); g = mix(g, vec3f(0.27, 0.265, 0.25), sat((0.11 - abs(inside + 0.05)) / (2.0 * soft) + 0.5) * min(1.0, 0.22 / fp) * step(0.02, asphalt + walk));
    let roofed = sat(q.g * 7.0) * smoothstep(1.4, 3.2, fp); g = mix(g, vec3f(1.0, 0.95, 0.88) * q.a / max(sat(q.g * 7.0), 0.15), roofed); c = mix(c, g, town_); tops *= 1.0 - town_;
  }
  if (!near && town_ < 1.0) {
    if (u.r > 0.02) { let h = homes(p, fp, leaf, lawn); c = mix(c, h.rgb, u.r * (1.0 - town_)); tops = mix(tops, h.a, u.r * (1.0 - town_)); }
    if (u.g > 0.02) { c = mix(c, town(p, fp, 0.17), u.g * 0.8 * (1.0 - town_)); }
  }
  c = mix(c, vec3f(0.010, 0.022, 0.020), u.b);
  var s = Surf(c, 0.93, normalize(vec3f((tuft - 0.5) * 0.5 * a.r, 1.0, (fine - 0.5) * 0.4 * a.r)), 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0);
  if (lane) { // asphalt, paved path, boardwalk, gravel
    let what = u32(input.vBank.y - 9.5); let along = input.vBank.x; let board = floor(along / 0.16); let gaps = 1.0 - 0.55 * smoothstep(0.02 + fp, 0.02, abs(along / 0.16 - board - 0.5) * 0.16 * 2.0 - 0.14) * (1.0 - smoothstep(0.03, 0.12, fp));
    if (what == 0u) { s.albedo = vec3f(0.092, 0.091, 0.089) * (0.72 + 0.34 * mid + 0.24 * tuft); } else if (what == 1u) { s.albedo = vec3f(0.19, 0.183, 0.17) * (0.7 + 0.4 * mid + 0.24 * tuft); }
    else if (what == 2u) { s.albedo = vec3f(0.23, 0.195, 0.15) * (0.6 + 0.8 * mix(0.5, hash1(u32(board), 3u), 1.0 - smoothstep(0.05, 0.2, fp))) * gaps; } else { s.albedo = vec3f(0.27, 0.235, 0.175) * (0.6 + 0.4 * fine + 0.4 * tuft); }
    s.n = vec3f(0.0, 1.0, 0.0); tops = 0.0;
  }
  // treetops from above: round, lit on one side, dark in between
  if (tops > 0.03 && fp < 7.0 && !near) {
    let k = (1.0 - smoothstep(2.5, 7.0, fp)) * tops; let e = 0.7; let o = vec2f(vnoise(p * 0.16 + vec2f(e, 0.0)) - vnoise(p * 0.16 - vec2f(e, 0.0)), vnoise(p * 0.16 + vec2f(0.0, e)) - vnoise(p * 0.16 - vec2f(0.0, e)));
    s.n = normalize(vec3f(-o.x * 1.5 * k, 1.0, -o.y * 1.5 * k)); s.ao = mix(1.0, 0.45 + 0.7 * vnoise(p * 0.16), k); s.albedo *= mix(1.0, 0.6 + 0.8 * vnoise(p * 0.16), k);
  }
  if (near) { // shade of trees and houses: their plan, looked up along the light at a few heights
    let lod = max(0.0, log2(max(fp / 2.0, 1.0))); let over = textureSampleLevel(useFine, useFineSampler, ff, lod + 1.0); s.ao *= 1.0 - 0.5 * over.r - 0.25 * over.g; let leafy = select(1.0, 0.45, season == 3u);
    if (frame.keyDir.y > 0.03) {
      let run = frame.keyDir.xz / max(frame.keyDir.y, 0.14); var clear = 1.0; let spot = (vec2f(vnoise(p * 1.9), vnoise(p * 1.9 + 31.0)) - 0.5) * 2.2;
      for (var i = 0; i < 5; i++) { let y = 1.5 + 2.8 * f32(i); let q = textureSampleLevel(useFine, useFineSampler, (p + run * y + spot - uniform.fineBox.xy) * uniform.fineBox.zw, lod); clear *= 1.0 - (select(0.62, 0.25, i == 0) * leafy * smoothstep(0.25, 0.8, q.r)); if (i < 2) { clear *= 1.0 - 0.95 * smoothstep(0.35, 0.65, q.g); } } s.sun = mix(0.04, 1.0, clear);
    }
  }
  if (town_ > 0.0) { let around = textureSampleLevel(plan, planSampler, tf, max(0.0, log2(max(fp / 2.5, 1.0))) + 1.5); s.ao *= 1.0 - town_ * (0.42 * around.b + 0.3 * sat(around.g * 5.0)); if (fp < 14.0) { s.sun *= mix(1.0, shade(w, 0.3), town_ * smoothstep(14.0, 7.0, fp)); } }
  if (bank) {
    let out_ = input.vBank.x; let kind = input.vBank.y; let g = normalize(cross(ew, dw)); s.n = g * sign(g.y + 1e-5); let wet = smoothstep(0.45, -0.05, w.y - LAKE_Y + 0.25 * (vnoise(p * 0.8) - 0.5)); let bf = max(length(dw), length(ew)) * 0.7;
    // piled rock: cells of a 3D grid, each a stone with a tilt and a shade of its own, dark gaps between
    let q = w / vec3f(1.15, 0.85, 1.15) + 0.35 * vec3f(vnoise(p * 0.7), 0.0, vnoise(p * 0.7 + 9.0)); let qi = floor(q); var d1 = 9.0; var d2 = 9.0; var who = 0u;
    for (var i = 0; i < 27; i++) { let o = vec3f(f32(i % 3), f32((i / 3) % 3), f32(i / 9)) - 1.0; let c3 = qi + o; let h = hashU3(bitcast<u32>(i32(c3.x)), bitcast<u32>(i32(c3.y)), bitcast<u32>(i32(c3.z))); let v = c3 + 0.15 + 0.7 * vec3f(hash1(h, 1u), hash1(h, 2u), hash1(h, 3u)) - q; let dd = dot(v, v); if (dd < d1) { d2 = d1; d1 = dd; who = h; } else if (dd < d2) { d2 = dd; } }
    let gap_ = smoothstep(0.0, 0.16, sqrt(d2) - sqrt(d1)); let seen = 1.0 - smoothstep(0.25, 0.9, bf); let stone = mix(vec3f(0.16, 0.155, 0.145), vec3f(0.31, 0.295, 0.27), mix(0.5, hash1(who, 5u), seen)) * (0.7 + 0.6 * grain(w, 0.35, bf));
    let ribs = 0.72 + 0.4 * smoothstep(-0.6, 0.6, sin((w.x + w.z) * 5.2) * (1.0 - smoothstep(0.2, 0.7, bf))); let wall = mix(vec3f(0.20, 0.165, 0.135) * ribs, vec3f(0.36, 0.35, 0.33), smoothstep(LAND_Y - 0.62, LAND_Y - 0.52, w.y)) * (0.6 + 0.8 * grain(w * vec3f(1.0, 0.3, 1.0), 0.12, bf));
    let sandy = smoothstep(2.4, 2.9, kind); let rocky = smoothstep(1.2, 1.7, kind) * (1.0 - sandy); s.albedo = mix(mix(wall, stone, rocky), vec3f(0.42, 0.36, 0.25) * (0.74 + 0.36 * fine + 0.16 * tuft), sandy); s.albedo = mix(s.albedo, lawn, smoothstep(0.7, 0.0, out_ - 0.5 * tuft) * step(1.5, kind));
    s.ao = mix(1.0, mix(0.35, 1.0, gap_), rocky * seen); s.n = normalize(s.n + (vec3f(hash1(who, 6u), hash1(who, 7u) * 0.6, hash1(who, 8u)) - vec3f(0.5, 0.2, 0.5)) * 1.1 * rocky * seen); s.sun = mix(s.sun, s.sun * mix(0.3, 1.0, gap_), rocky * seen);
    s.albedo *= mix(1.0, 0.42, wet); s.albedo = mix(s.albedo, vec3f(0.035, 0.05, 0.02), 0.5 * wet * (1.0 - sandy)); s.rough = mix(0.92, 0.35, wet); gKeep = 1.0 - wet;
    if (VALLEY && kind > 3.5) { s.albedo = mix(lawn, vec3f(0.034, 0.054, 0.018), 0.55 * smoothstep(0.38, 0.62, vnoise(p * 0.12))) * (0.62 + 0.5 * vnoise(p * 0.31)); s.n = normalize(g * sign(g.y + 1e-5) + vec3f(0.0, 0.6, 0.0)); s.ao = 1.0; s.rough = 0.92; gKeep = 1.0; } // the side of the Don Valley: rough grass and thicket
  } else { gKeep = select(1.0 - 0.55 * soil * sat(1.0 - u.r), 0.5, lane); }
  s = applyWeather(s, w, s.n, 1.0, fp);
  // the city goes on to the horizon, and so do its lights
  let night = frame.sunDir.w; if (night > 0.02) {
    let warm = vec3f(1.0, 0.64, 0.33); var e = s.albedo * warm * u.a * select(0.17, 2.2, near);
    if (!near) {
      // beyond the plan: quarters with more and with less light, a few strong lamps that can be told apart from miles away
      let far_ = 0.22 * e * (0.25 + 1.5 * smoothstep(0.35, 0.7, vnoise(p * 0.0045))) + 0.30 * dots(p, dx, dy, 31.0, sat(u.r + u.g * 1.6 + soil * 0.5), 3.0) + 0.35 * dots(p, dx, dy, 13.0, 0.10 * sat(u.r * 0.8 + u.g * 2.0), 11.0) + dots(p, dx, dy, 170.0, 1.6 * sat(u.r * 0.5 + u.g + soil * 0.3), 23.0);
      // on the plan: the streets are lit, gardens and yards get what is left
      let inside = (q.r * 255.0 - 128.0) / 16.0; let lit = sat((inside + 7.5) / 7.5); let plan_ = s.albedo * mix(warm, vec3f(1.0, 0.80, 0.60), 0.35) * (0.13 * lit * lit + 0.0025) + lampsAlong(p, dx, dy) + dots(p, dx, dy, 13.0, 0.06 * sat(u.r * 0.8 + u.g * 2.0) * smoothstep(2.5, 7.0, fp), 11.0);
      e = mix(far_, plan_, town_);
    } s.emissive += e * night;
  }
  s = melt(s, w); return writeSurf(s, s.n, velocityOf(w, w));
}
