//VERTEX
#include "frame"
#include "common"
#include "shoreline"
/*SIZES*/
attribute aCorner: vec2f;                 // corner 0 .. 21, number of the box in the batch
var<storage, read> boxes: array<vec4u>;   // place; half sizes, direction; height, roof, kind; chance
var<storage, read> batches: array<vec2u>; // first box, how many + 65536 * level
varying vW: vec3f;
varying vUv: vec2f; // walls: metres from the middle, height; roofs: along the ridge, away from it
varying @interpolate(flat, either) vN: vec3f;
varying @interpolate(flat, either) vWho: vec2u; // box, face: 0 +u, 1 -u, 2 +v, 3 -v, 4 roof, 8 and more a gable above that wall
/** Height of a flat or leaning roof over a point of the plan. */
fn topAt(b: Home, u: f32, v: f32) -> f32 {
  if (b.roof != 3u) { return b.eaves; } let s = select(-1.0, 1.0, (b.front & 1u) == 0u); return b.eaves + b.rise * (0.5 - 0.5 * s * select(v / b.h.y, u / b.h.x, b.front < 2u));
}
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let batch = batches[input.instanceIndex]; let i = u32(input.aCorner.y); o.vW = vec3f(0.0); o.vUv = vec2f(0.0); o.vN = vec3f(0.0, 1.0, 0.0); o.vWho = vec2u(0u); o.position = vec4f(0.0, 0.0, -1.0, 1.0);
  if (i >= (batch.y & 0xffffu)) { return o; }
  let id = batch.x + i; let b = home(boxes[id]); let to = frame.camPos.xz - b.c; let d = length(vec3f(to.x, frame.camPos.y, to.y)); let reach = REACH[batch.y >> 16u];
  let sink = 1.0 - smoothstep(reach * 0.84, reach, d); if (sink <= 0.0) { return o; } // far ones sink into the painted plan instead of vanishing
  let k = u32(input.aCorner.x); let across = vec2f(-b.axis.y, b.axis.x); let su = select(-1.0, 1.0, dot(to, b.axis) > 0.0); let sv = select(-1.0, 1.0, dot(to, across) > 0.0);
  let pitched = b.roof == 1u || b.roof == 2u; let hip = select(0.0, min(b.h.y, b.h.x * 0.92), b.roof == 2u); let up = b.rise; let eave = select(0.0, select(0.18, 0.36, b.kind == 0u), pitched); let drop = eave * up / b.h.y; let lip = select(eave * 0.8, 0.0, b.roof == 2u);
  var p = vec3f(0.0); var n = vec3f(0.0, 1.0, 0.0); var uv = vec2f(0.0); var face = 4u;
  if (k < 4u) { let v = select(-1.0, 1.0, k == 1u || k == 2u) * b.h.y; p = vec3f(su * b.h.x, select(0.0, topAt(b, su * b.h.x, v), k > 1u), v); n = vec3f(su, 0.0, 0.0); uv = vec2f(-v * su, p.y); face = select(1u, 0u, su > 0.0); }
  else if (k < 10u) { // gable or hip at either end
    let s = select(su, -su, k > 6u); let q = (k - 4u) % 3u; let v = select(select(0.0, 1.0, q == 1u), -1.0, q == 0u);
    if (b.roof == 2u) { let ou = eave * hip / b.h.y; p = vec3f(s * select(b.h.x + ou, b.h.x - hip, q == 2u), select(b.eaves - drop, b.eaves + up, q == 2u), v * (b.h.y + eave)); n = normalize(vec3f(s * up, hip, 0.0)); uv = vec2f(p.z, b.h.x - abs(p.x)); }
    else if (pitched) { p = vec3f(s * b.h.x, select(b.eaves, b.eaves + up, q == 2u), v * b.h.y); n = vec3f(s, 0.0, 0.0); uv = vec2f(-p.z * s, p.y); face = select(9u, 8u, s > 0.0); } else { return o; }
  } else if (k < 14u) { let u = select(-1.0, 1.0, k == 11u || k == 12u) * b.h.x; p = vec3f(u, select(0.0, topAt(b, u, sv * b.h.y), k > 11u), sv * b.h.y); n = vec3f(0.0, 0.0, sv); uv = vec2f(u * sv, p.y); face = select(3u, 2u, sv > 0.0); }
  else { // the two slopes
    let s = select(-1.0, 1.0, k < 18u); let q = (k - 14u) % 4u; let e = select(-1.0, 1.0, q == 1u || q == 2u);
    if (pitched) { let ridge = q > 1u; p = vec3f(e * select(b.h.x + max(lip, eave * hip / b.h.y), b.h.x - hip + lip, ridge), select(b.eaves - drop, b.eaves + up, ridge), select(s * (b.h.y + eave), 0.0, ridge)); n = normalize(vec3f(0.0, b.h.y, s * up)); }
    else { p = vec3f(e * b.h.x, 0.0, select(s * b.h.y, 0.0, q > 1u)); p.y = topAt(b, p.x, p.z); if (b.roof == 3u) { let g = b.rise * select(-1.0, 1.0, (b.front & 1u) == 0u) * 0.5; n = normalize(select(vec3f(0.0, 1.0, g / b.h.y), vec3f(g / b.h.x, 1.0, 0.0), b.front < 2u)); } }
    uv = p.xz;
  }
  let ground = select(0.0, LAND_Y, b.kind > 7u); let at = b.c + b.axis * p.x + across * p.z; let w = vec3f(at.x, ground + p.y * sink, at.y); let m = b.axis * n.x + across * n.z;
  o.position = frame.viewProj * onLand(w); o.vW = w; o.vUv = uv; o.vN = vec3f(m.x, n.y, m.y); o.vWho = vec2u(id, face); return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "surface"
#include "town"
/*SIZES*/
var<storage, read> boxes: array<vec4u>;
varying vW: vec3f;
varying vUv: vec2f;
varying @interpolate(flat, either) vN: vec3f;
varying @interpolate(flat, either) vWho: vec2u;
/** How much of a pixel an opening covers that repeats every `p` metres and is `w` wide; its mean once pixels are too large. */
fn slot(x: f32, p: f32, w: f32, fp: f32) -> f32 { let d = abs(fract(x / p) - 0.5) * p; return mix(sat((w * 0.5 - d) / max(fp, 0.01) + 0.5), w / p, smoothstep(0.35, 0.9, fp / p)); }
/** Share of a pixel within `h` of zero. */
fn bar(x: f32, h: f32, fp: f32) -> f32 { return sat((h - abs(x)) / max(fp, 0.01) + 0.5) * min(1.0, 2.0 * h / max(fp, 0.01)); }
fn pick4(r: f32, a: vec3f, b: vec3f, c: vec3f, d: vec3f) -> vec3f { return select(select(select(d, c, r < 0.75), b, r < 0.5), a, r < 0.25); }
const SHINGLE = array<vec3f, 8>(vec3f(0.050, 0.050, 0.053), vec3f(0.034, 0.035, 0.038), vec3f(0.070, 0.060, 0.050), vec3f(0.100, 0.080, 0.062), vec3f(0.104, 0.105, 0.107), vec3f(0.137, 0.134, 0.128), vec3f(0.062, 0.073, 0.064), vec3f(0.105, 0.068, 0.055));
const TAR = array<vec3f, 8>(vec3f(0.050, 0.050, 0.050), vec3f(0.086, 0.085, 0.082), vec3f(0.124, 0.119, 0.110), vec3f(0.170, 0.168, 0.160), vec3f(0.255, 0.248, 0.232), vec3f(0.340, 0.336, 0.322), vec3f(0.470, 0.465, 0.450), vec3f(0.215, 0.195, 0.165));
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let w = input.vW; let uv = input.vUv; let b = home(boxes[input.vWho.x]); let face = input.vWho.y; let fp = max(length(dpdx(w)), length(dpdy(w))) * 0.8; var n = input.vN; let side = face & 3u; let gable = face > 7u;
  let dirt = grain(w, 0.045, fp); let fine = grain(w, 0.5, fp); let night = frame.sunDir.w; let one = b.seed; let own = b.own; let sharp_ = 1.0 - smoothstep(0.04, 0.16, fp);
  var s = Surf(vec3f(0.3), 0.88, n, 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0); let y = uv.y; let street = side == b.front; let rear = side == (b.front ^ 1u);
  if (face == 4u) { // ---- roofs
    if (b.roof == 1u || b.roof == 2u) {
      let t = hash1(own, 3u); s.albedo = SHINGLE[b.tone] * (0.66 + 0.42 * dirt + 0.30 * fine) * (0.92 + 0.16 * t); let down = abs(uv.y); let course = fract(down * 1.15 / 0.29); s.albedo *= 1.0 - 0.22 * sharp_ * smoothstep(0.78, 0.98, course);
      s.albedo *= 1.0 - 0.3 * smoothstep(0.62, 0.9, grain(vec3f(uv.x * 1.0 + b.c.x, 0.0, down * 0.12 + b.c.y), 0.16, fp)); s.rough = 0.92; let gutter = bar(down - b.h.y - 0.3, 0.07, fp) * select(0.0, 1.0, b.kind == 0u); s.albedo = mix(s.albedo, vec3f(0.42, 0.42, 0.40), gutter);
    } else if (b.kind == 8u || b.kind == 9u) { let c = carPaint(one); s.albedo = c * (0.9 + 0.2 * dirt); s.rough = 0.16; if (b.kind == 8u) { s.albedo = mix(s.albedo, vec3f(0.015, 0.018, 0.02), bar(abs(uv.x) - 1.25, 0.42, fp) * step(abs(uv.y), 0.74)); s.rough = 0.1; } gKeep = 0.8; }
    else if (b.kind == 6u) { s.albedo = vec3f(0.36, 0.37, 0.37) * (0.75 + 0.4 * dirt); s.rough = 0.5; let fan = length((fract(uv / 1.1) - 0.5) * 1.1); s.albedo *= 1.0 - 0.75 * smoothstep(0.42 + fp, 0.42 - fp, fan); }
    else { let rim = min(b.h.x - abs(uv.x), b.h.y - abs(uv.y)); let old = grain(vec3f(uv.x + b.c.x, 1.0, uv.y + b.c.y), 0.03, fp); s.albedo = TAR[b.tone] * (0.62 + 0.42 * dirt + 0.34 * old + 0.12 * fine) * (0.86 + 0.28 * hash1(own, 3u)); s.albedo *= 1.0 - 0.4 * smoothstep(0.6, 0.85, old) * smoothstep(0.5, 2.5, rim);
      let seam = (1.0 - slot(uv.x, 2.4, 2.3, fp)) * step(3.5, f32(b.tone)); s.albedo *= 1.0 - 0.18 * seam; let wall = smoothstep(0.32 + fp * 0.5, 0.32 - fp * 0.5, rim); s.albedo = mix(s.albedo, vec3f(0.30, 0.29, 0.27) * (0.7 + 0.5 * dirt), wall * select(0.85, 0.35, b.kind == 0u)); s.ao = mix(1.0, 0.72, smoothstep(1.4, 0.35, rim) * (1.0 - wall)); s.rough = 0.93; }
  } else { // ---- walls
    let wide = 2.0 * select(b.h.x, b.h.y, side < 2u); let x = uv.x + wide * 0.5; var wall = vec3f(0.0); var open = 0.0; var on = 0.0; var glow = mix(vec3f(1.0, 0.60, 0.29), vec3f(1.0, 0.76, 0.50), hash1(own, 13u)); var pane = vec3f(0.020, 0.024, 0.028); var bars = 0.0; let c = hash1(one, 1u);
    if (b.kind == 0u || b.kind == 1u) {
      let brick = pick4(fract(c * 7.3), vec3f(0.178, 0.086, 0.062), vec3f(0.205, 0.112, 0.074), vec3f(0.122, 0.077, 0.060), vec3f(0.285, 0.228, 0.160)); let paint = pick4(fract(c * 13.7), vec3f(0.50, 0.49, 0.455), vec3f(0.29, 0.295, 0.29), vec3f(0.155, 0.185, 0.21), vec3f(0.36, 0.33, 0.26));
      let painted = c > 0.74 || (gable && fract(c * 5.1) > 0.45); let tone = select(brick, paint, painted); let lines_ = select(0.10 * (1.0 - slot(y, 0.075, 0.062, fp)), 0.16 * (1.0 - slot(y, 0.18, 0.15, fp)), painted); wall = tone * (0.74 + 0.30 * dirt + 0.22 * fine) * (0.92 + 0.16 * hash1(own, 5u)) * (1.0 - lines_ * sharp_);
    }
    if (b.kind == 0u) { // ---- a house
      let fh = 2.95; let fl = floor(max(y, 0.0) / fh); let want = select(select(5.2, 3.0, rear), 2.75, street); let bays = max(round(wide / want), 1.0); let bw = wide / bays; let i = floor(x / bw); let h = hashU3(own, u32(max(i, 0.0)) + side * 37u, u32(fl)); let fits = step((fl + 1.0) * fh, b.eaves + 0.75);
      let here = select(select(step(hash1(h, 2u), 0.34), 1.0, rear), 1.0, street); let door = street && fl < 0.5 && (u32(max(i, 0.0)) & 1u) == (own & 1u); let ww = select(select(0.9, 1.05, rear), select(1.15, 1.75, fl < 0.5 && bw > 2.5), street); let sill = select(0.95, 0.72, street && fl < 0.5); let wh = select(1.42, 1.75, street && fl < 0.5); let q = vec2f((fract(x / bw) - 0.5) * bw, y - fl * fh - sill);
      if (gable) { let gx = abs(uv.x); let gy = y - b.eaves - 0.22; open = bar(gx, 0.42, fp) * bar(gy - 0.62, 0.62, fp) * step(1.9, b.h.y) * step(1.9, b.rise); bars = sharp_ * step(min(gx, abs(gy - 0.62)), 0.03); let trim = bar(gx, 0.54, fp) * bar(gy - 0.62, 0.74, fp) * step(1.9, b.h.y) * step(1.9, b.rise); wall = mix(wall, vec3f(0.48, 0.475, 0.45), trim * (1.0 - open)); let edge = (b.eaves + b.rise * (1.0 - gx / b.h.y) - y) * b.h.y / sqrt(b.rise * b.rise + b.h.y * b.h.y); wall = mix(wall, vec3f(0.46, 0.455, 0.43), smoothstep(0.2 + fp * 0.5, 0.2 - fp * 0.5, edge)); on = step(hash1(one, 8u), 0.2); }
      else if (door) { let dq = vec2f(q.x, y - 0.25); let leaf = bar(dq.x, 0.47, fp) * bar(dq.y - 1.05, 1.05, fp); let col = pick4(hash1(own, 6u), vec3f(0.035, 0.038, 0.04), vec3f(0.17, 0.022, 0.018), vec3f(0.03, 0.055, 0.085), vec3f(0.42, 0.40, 0.36)); let trim = bar(dq.x, 0.62, fp) * bar(dq.y - 1.2, 1.25, fp); wall = mix(mix(wall, vec3f(0.44, 0.435, 0.41), trim), col, leaf); open = bar(dq.x, 0.3, fp) * bar(dq.y - 1.95, 0.2, fp); on = step(hash1(h, 3u), 0.5); }
      else { open = bar(q.x, ww * 0.5, fp) * bar(q.y - wh * 0.5, wh * 0.5, fp) * fits * here; let lintel = bar(q.x, ww * 0.5 + 0.12, fp) * (bar(q.y + 0.07, 0.07, fp) + bar(q.y - wh - 0.1, 0.1, fp)) * fits * here; wall = mix(wall, select(vec3f(0.36, 0.34, 0.30), vec3f(0.46, 0.455, 0.43), c > 0.5), min(lintel, 1.0)); bars = sharp_ * step(min(min(ww * 0.5 - abs(q.x), min(q.y, wh - q.y)), abs(q.y - wh * 0.52)), 0.045); on = mix(step(hash1(h, 3u), 0.36), 0.36, smoothstep(1.0, 3.0, fp)); pane = mix(pane, vec3f(0.36, 0.345, 0.31), 0.75 * sharp_ * step(1.0 - 0.7 * hash1(h, 6u) * step(0.5, hash1(h, 7u)), q.y / wh)); }
      wall = mix(wall, vec3f(0.17, 0.165, 0.155) * (0.7 + 0.5 * fine), smoothstep(0.5 + fp * 0.5, 0.5 - fp * 0.5, y) * 0.8); // foundation
    } else if (b.kind == 1u) { // ---- a shop with flats above
      let sign_ = pick4(hash1(own, 6u), vec3f(0.26, 0.025, 0.020), vec3f(0.028, 0.030, 0.034), vec3f(0.022, 0.075, 0.13), mix(vec3f(0.05, 0.15, 0.07), vec3f(0.48, 0.44, 0.34), step(0.5, hash1(own, 7u))));
      if (street && y < 3.75) { let m = fract(x / 1.7) - 0.5; let h = hashU2(own, u32(max(x / 6.4, 0.0))); open = bar(y - 1.62, 1.24, fp) * (1.0 - bar(abs(m) - 0.5, 0.03, fp)) * step(0.25, x) * step(0.25, wide - x); wall = mix(vec3f(0.11, 0.105, 0.10), sign_ * (0.85 + 0.3 * dirt), step(2.98, y)); on = mix(step(hash1(h, 3u), 0.6), 0.6, smoothstep(2.0, 6.0, fp)); glow = mix(vec3f(1.0, 0.80, 0.56), vec3f(0.94, 0.97, 1.0), hash1(h, 4u)) * 1.5; pane = vec3f(0.03, 0.032, 0.034);
        let word = step(0.42, vnoise(vec2f(x * 5.0 + f32(own & 255u), 3.0))) * bar(y - 3.36, 0.14, fp) * step(abs(uv.x), wide * 0.32); wall = mix(wall, vec3f(0.62, 0.60, 0.55), word * (1.0 - smoothstep(0.1, 0.4, fp))); s.emissive += (sign_ * 0.8 + 0.6 * word) * night * step(2.98, y) * step(0.4, hash1(own, 8u)); }
      else { let fh = 3.2; let base = 3.75; let fl = floor((y - base) / fh); let bays = max(round(wide / select(select(5.0, 3.2, rear), 2.15, street)), 1.0); let bw = wide / bays; let i = floor(x / bw); let h = hashU3(own, u32(max(i, 0.0)) + side * 37u, u32(max(fl, 0.0)) + 7u); let fits = step(base + (fl + 1.0) * fh, b.eaves + 0.9) * step(0.0, fl) * select(select(step(hash1(h, 2u), 0.25), 1.0, rear), 1.0, street); let q = vec2f((fract(x / bw) - 0.5) * bw, y - base - fl * fh - 0.7); let ww = 1.05;
        open = bar(q.x, ww * 0.5, fp) * bar(q.y - 0.9, 0.9, fp) * fits; let lintel = bar(q.x, ww * 0.5 + 0.14, fp) * (bar(q.y + 0.07, 0.07, fp) + bar(q.y - 1.95, 0.15, fp)) * fits; wall = mix(wall, vec3f(0.36, 0.34, 0.30), min(lintel, 1.0)); bars = sharp_ * step(min(min(ww * 0.5 - abs(q.x), min(q.y, 1.8 - q.y)), abs(q.y - 0.95)), 0.045); on = mix(step(hash1(h, 3u), 0.32), 0.32, smoothstep(1.0, 3.0, fp));
        if (street) { let band = smoothstep(b.eaves - 0.62 - fp, b.eaves - 0.62 + fp, y); wall = mix(wall, mix(wall * 1.25, vec3f(0.34, 0.32, 0.28), step(0.4, hash1(own, 9u))), band); wall *= 1.0 - 0.45 * bar(y - b.eaves + 0.66, 0.06, fp); } }
    } else if (b.kind == 2u) { // ---- flats and offices
      let office = c > 0.72; wall = select(pick4(fract(c * 9.1), vec3f(0.30, 0.255, 0.195), vec3f(0.215, 0.125, 0.088), vec3f(0.36, 0.345, 0.315), vec3f(0.255, 0.25, 0.24)), pick4(fract(c * 9.1), vec3f(0.17, 0.19, 0.205), vec3f(0.34, 0.335, 0.32), vec3f(0.11, 0.115, 0.12), vec3f(0.26, 0.225, 0.18)), office) * (0.78 + 0.26 * dirt + 0.14 * fine);
      let fh = select(2.9, 3.7, office); let fl = floor(y / fh); let bays = max(round(wide / select(3.5, 1.7, office)), 1.0); let bw = wide / bays; let fits = step((fl + 1.0) * fh, b.eaves + 0.3); let h = hashU3(own, u32(max(x / bw, 0.0)) + side * 37u, u32(max(fl, 0.0)) + 7u); let win = select(vec2f(bw * 0.62, 1.5), vec2f(bw * 0.9, 2.3), office);
      open = slot(x, bw, win.x, fp) * slot(y - fl * fh - 0.8 - win.y * 0.5 + fh * 0.5, fh, win.y, fp) * fits; let blur = smoothstep(bw * 0.4, bw * 1.2, fp); on = mix(step(hash1(h, 3u), 0.42), 0.42, blur); if (office) { glow = vec3f(0.92, 0.95, 1.0) * 0.7; }
      if (!office && c > 0.3) { let slab = (1.0 - slot(y, fh, fh - 0.24, fp)) * step(0.4, y); wall = mix(wall, vec3f(0.40, 0.39, 0.37), slab * 0.8); }
    } else if (b.kind == 3u) { // ---- halls, schools, supermarkets
      wall = pick4(fract(c * 9.1), vec3f(0.195, 0.108, 0.076), vec3f(0.30, 0.255, 0.19), vec3f(0.34, 0.34, 0.33), vec3f(0.20, 0.215, 0.23)) * (0.76 + 0.3 * dirt + 0.16 * fine); let fh = select(3.6, max(b.eaves, 4.0), c > 0.55); let fl = floor(y / fh); let bays = max(round(wide / 4.4), 1.0); let bw = wide / bays; let fits = step((fl + 1.0) * fh, b.eaves + 0.5); let h = hashU3(own, u32(max(x / bw, 0.0)) + side * 37u, u32(max(fl, 0.0)) + 7u); let win = select(vec2f(bw * 0.72, 1.7), vec2f(bw * 0.8, 0.9), c > 0.55);
      open = slot(x, bw, win.x, fp) * bar(y - fl * fh - select(1.85, fh * 0.76, c > 0.55), win.y * 0.5, fp) * fits * step(0.2, hash1(h, 2u)); bars = sharp_ * step(abs(fract(x / bw * 3.0) - 0.5), 0.03); on = mix(step(hash1(h, 3u), 0.16), 0.16, smoothstep(1.5, 5.0, fp)); glow = mix(vec3f(1.0, 0.80, 0.56), vec3f(0.95, 0.96, 1.0), hash1(one, 12u)) * 0.55; wall = mix(wall, vec3f(0.24, 0.235, 0.225), smoothstep(b.eaves - 0.4 - fp, b.eaves - 0.4 + fp, y));
    } else if (b.kind == 4u) { wall = pick4(c, vec3f(0.34, 0.33, 0.30), vec3f(0.16, 0.13, 0.10), vec3f(0.22, 0.235, 0.24), vec3f(0.155, 0.085, 0.065)) * (0.7 + 0.5 * dirt) * (0.92 + 0.08 * slot(y, 0.18, 0.15, fp)); if (side == (own & 3u) && !gable) { let door = bar(uv.x, min(wide * 0.4, 2.3), fp) * bar(y - 1.05, 1.05, fp); wall = mix(wall, vec3f(0.44, 0.43, 0.41) * (0.88 + 0.12 * slot(y, 0.5, 0.46, fp)), door); } }
    else if (b.kind == 5u) { wall = vec3f(0.150, 0.080, 0.062) * (0.7 + 0.6 * dirt); }
    else if (b.kind == 6u) { wall = vec3f(0.34, 0.35, 0.35) * (0.7 + 0.5 * dirt) * (0.82 + 0.18 * slot(y, 0.2, 0.14, fp)); s.rough = 0.55; }
    else if (b.kind == 7u) { // ---- a porch: posts and railing, shade behind them
      let post = max(1.0 - slot(x, max(wide / max(round(wide / 2.3), 1.0), 0.8), max(wide / max(round(wide / 2.3), 1.0), 0.8) - 0.2, fp), smoothstep(0.16 + fp, 0.16, min(x, wide - x))); let rail = bar(y - 0.98, 0.05, fp) + step(y, 0.95) * step(0.3, y) * 0.55 * (1.0 - slot(x, 0.16, 0.10, fp)); let beam = smoothstep(b.eaves - 0.3 - fp, b.eaves - 0.3 + fp, y); let base = smoothstep(0.32 + fp, 0.32 - fp, y);
      wall = mix(vec3f(0.030, 0.026, 0.024), vec3f(0.44, 0.435, 0.41), sat(post + rail + beam)); wall = mix(wall, vec3f(0.17, 0.16, 0.15), base); s.ao = 0.8; s.emissive += vec3f(1.0, 0.70, 0.40) * night * 0.16 * (1.0 - sat(post + rail + beam)) * step(hash1(one, 11u), 0.45);
    } else { // ---- a parked car
      let paint = carPaint(one); if (b.kind == 9u) { let rise = b.eaves - y; let glass = smoothstep(0.10, 0.12 + fp, rise) * (1.0 - select(0.0, bar(uv.x, 0.05, fp), side > 1u)); wall = mix(paint, vec3f(0.014, 0.017, 0.02), glass); s.rough = mix(0.2, 0.06, glass); }
      else { wall = paint * (0.85 + 0.3 * dirt); s.rough = 0.2; let wheel = length(vec2f(abs(uv.x) - 1.32, y - 0.30)); if (side > 1u) { wall = mix(wall, vec3f(0.02), smoothstep(0.36 + fp, 0.36 - fp, wheel)); wall = mix(wall, vec3f(0.26), smoothstep(0.2 + fp, 0.2 - fp, wheel)); } else { wall = mix(wall, select(vec3f(0.5, 0.5, 0.48), vec3f(0.24, 0.012, 0.01), side == 0u), bar(abs(uv.x) - 0.66, 0.16, fp) * bar(y - 0.62, 0.07, fp)); } wall = mix(wall, vec3f(0.012), smoothstep(0.22 + fp, 0.22 - fp, y)); }
    }
    let room = mix(1.0, 0.55 + 0.7 * vnoise(vec2f(x * 1.9, y * 1.6) + f32(own & 63u)), sharp_); pane = mix(pane, vec3f(0.46, 0.455, 0.44), bars); s.albedo = mix(wall, pane, open); if (b.kind < 8u) { s.rough = mix(max(s.rough, 0.55), 0.10, open * (1.0 - bars)); } s.emissive += glow * room * on * open * (1.0 - 0.85 * bars) * night * 0.40 * (0.3 + 1.1 * hash1(hashU2(own, u32(x / 2.7) + side * 7u), 4u));
    s.ao *= mix(0.62, 1.0, smoothstep(0.0, 2.2, y));
  }
  // what stands around it: neighbours take light from narrow gaps, houses and trees throw their shade
  if (b.kind < 8u) { let by = w.xz + n.xz * 2.6; s.ao *= 1.0 - 0.5 * smoothstep(0.3, 3.5, heightOf(streetAt(by, 1.0).y) - w.y) - 0.2 * crownAt(by, 1.0).x * smoothstep(9.0, 4.0, w.y); }
  s.sun *= shade(w + n * 0.3, 0.7);
  s = applyWeather(s, w, n, select(1.0, 0.3, b.kind == 7u && face != 4u), fp); s = melt(s, w); return writeSurf(s, s.n, velocityOf(w, w));
}
