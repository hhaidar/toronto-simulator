#include "frame"
#include "common"
// PASS_DOWN: pick the traced pixel's normal/depth.  PASS_TEMPORAL: reproject + accumulate.  PASS_BLUR: edge-stopping a-trous.
uniform halfRes: vec4f; // half w, h, 1/w, 1/h
#ifndef PASS_DOWN
uniform cfg: vec4f; // blur: step, strength; temporal: max history, is reflection
var halfN: texture_2d<f32>;
var src: texture_2d<f32>;
#endif
#ifdef PASS_DOWN
var gbN: texture_2d<f32>;
#endif
#ifndef PASS_BLUR
var gbDepth: texture_depth_2d;
#endif
#ifdef PASS_TEMPORAL
var gbV: texture_2d<f32>;
var halfPrev: texture_2d<f32>;
var hist: texture_2d<f32>;
#endif
var outTex: texture_storage_2d<rgba16float, write>;
fn pick(id: vec2u) -> vec2u {
  let fi = frame.count.x; let off = vec2u(fi & 1u, (fi >> 1u) & 1u) ^ vec2u((id.x + id.y) & 1u, 0u);
  return min(id * 2u + off, vec2u(frame.res.xy) - 1u);
}
fn worldAt(uv: vec2f, z: f32) -> vec3f { let h = frame.invViewProj * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, z, 1.0); return offLand(h.xyz / h.w); }

#ifdef PASS_DOWN
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (any(vec2f(id.xy) >= uniform.halfRes.xy)) { return; }
  let px = pick(id.xy); let d = textureLoad(gbDepth, px, 0); let n = textureLoad(gbN, px, 0);
  textureStore(outTex, id.xy, vec4f(n.xy, select(frame.camUp.w / max(d, 1e-9), -1.0, d <= 0.0), n.z));
}
#endif

#ifdef PASS_TEMPORAL
/** How much a surface bulges across and down the picture (1 / radius in metres). */
fn bulge(id: vec2u, g: vec4f, n: vec3f) -> vec2f {
  var k = vec2f(0.0); let size = vec2u(uniform.halfRes.xy); if (any(id == vec2u(0u)) || any(id + 1u >= size)) { return k; }
  for (var i = 0u; i < 2u; i++) {
    let o = vec2u(1u - i, i); let a = textureLoad(halfN, id - o, 0); let b = textureLoad(halfN, id + o, 0); let far = 0.04 * g.z + 0.03; if (min(a.z, b.z) < 0.0 || max(abs(a.z - g.z), abs(b.z - g.z)) > far) { continue; }
    let na = octDecode(a.xy); let nb = octDecode(b.xy); if (min(dot(na, n), dot(nb, n)) < 0.85) { continue; }
    let ua = (vec2f(pick(id - o)) + 0.5) * frame.res.zw * 2.0 - 1.0; let ub = (vec2f(pick(id + o)) + 0.5) * frame.res.zw * 2.0 - 1.0; let t = vec2f(frame.camFwd.w * frame.camRight.w, -frame.camFwd.w);
    let d = (frame.camFwd.xyz + frame.camRight.xyz * ub.x * t.x + frame.camUp.xyz * ub.y * t.y) * b.z - (frame.camFwd.xyz + frame.camRight.xyz * ua.x * t.x + frame.camUp.xyz * ua.y * t.y) * a.z; k[i] = max(dot(nb - na, d) / max(dot(d, d), 1e-9), 0.0);
  }
  return k;
}
/** Light of a neighbour and 1, or nothing where it belongs to something else or knows no ray. */
fn around(o: vec2i, size: vec2i, z: f32) -> vec4f {
  let q = clamp(o, vec2i(0), size - 1); let gz = textureLoad(halfN, q, 0).z; let c = textureLoad(src, q, 0);
  return select(vec4f(0.0), vec4f(toYCoCg(c.rgb / (1.0 + lum(c.rgb))), 1.0), (gz >= 0.0) & (abs(gz - z) <= 0.1 * z + 0.05) & (c.a >= 0.0));
}
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2i(uniform.halfRes.xy); let p = vec2i(id.xy); if (any(p >= size)) { return; }
  let g = textureLoad(halfN, p, 0); let raw = textureLoad(src, p, 0);
  if (g.z < 0.0) { textureStore(outTex, p, vec4f(0.0)); return; }
  let refl = uniform.cfg.y > 0.5;
  if (refl && raw.a < 0.0) { // dull here in this frame. A rail, a frame or the rim of a puddle fills only some of the four pixels of its cell: what the others know of its mirror image waits for the next ray, or it would begin anew all the time
    let q = clamp(vec2i(floor(vec2f(p) + 0.5 - textureLoad(gbV, pick(id.xy), 0).xy * uniform.halfRes.xy)), vec2i(0), size - 1); let old = textureLoad(hist, q, 0); var kept = vec4f(0.0);
    if (old.a > 1.0) { let gp = textureLoad(halfPrev, q, 0); if (gp.z >= 0.0 && abs(gp.z - g.z) <= 0.1 * g.z + 0.08 && dot(octDecode(gp.xy), octDecode(g.xy)) >= 0.95) { kept = vec4f(old.rgb, old.a - 0.25); } }
    textureStore(outTex, p, kept); return;
  }
  let n = octDecode(g.xy);
  let rests = !refl && raw.a < -1.5; // no ray in this frame: what is known stays as it is
  // local statistics
  var m1 = vec3f(0.0); var m2 = vec3f(0.0); var cnt = 0.0; let R = select(2, 1, refl && g.w < 0.25);
  if (!rests) { // (two loops of fixed length: the chip then looks at all of them at once)
    if (R == 1) { for (var i = 0; i < 9; i++) { let t = around(p + vec2i(i % 3, i / 3) - 1, size, g.z); m1 += t.xyz; m2 += t.xyz * t.xyz; cnt += t.w; } }
    else { for (var i = 0; i < 25; i++) { let t = around(p + vec2i(i % 5, i / 5) - 2, size, g.z); m1 += t.xyz; m2 += t.xyz * t.xyz; cnt += t.w; } }
  }
  m1 /= max(cnt, 1.0); m2 /= max(cnt, 1.0); let sd = sqrt(max(m2 - m1 * m1, vec3f(0.0)));
  let px = pick(id.xy); let z = textureLoad(gbDepth, px, 0); let uv = (vec2f(px) + 0.5) * frame.res.zw;
  let P = worldAt(uv, z);
  var prevUv = uv - textureLoad(gbV, px, 0).xy; var Pv = P;
  let before = frame.prevViewProjU * onLand(P); let expectZ = before.w;
  // what moves on its own was somewhere else in the last frame: the cabin of a car one drives was as near as it is now, not where it would have been had it stood still
  let rideZ = select(expectZ, g.z, ridesAlong(prevUv - frame.jitter.xy, before, frame.outRes.xy));
  if (refl && g.w < 0.35) { // mirror images move with the reflected object, not with the glass
    let ray = normalize(P - frame.camPos.xyz); let deep = min(raw.a, 2000.0) * (1.0 - sq(g.w * 2.0));
    if (g.w > 0.1) { let c = frame.prevViewProjU * onLand(P + ray * deep); if (c.w > 0.1) { prevUv = c.xy / c.w * vec2f(0.5, -0.5) + 0.5 + frame.jitter.xy; } }
    else { // in the bodywork of a car they stand small and close behind the paint, even the sky no deeper than half the radius of the curve: there they move with the car
      let d = deep / (1.0 + 2.0 * deep * bulge(id.xy, g, n)); let a = frame.prevViewProjU * onLand(P + ray * d.x); let b = frame.prevViewProjU * onLand(P + ray * d.y);
      if (min(a.w, b.w) > 0.1 && expectZ > 0.05) { let still = before.xy / before.w * vec2f(0.5, -0.5) + 0.5; prevUv = vec2f(a.x / a.w * 0.5 + 0.5, 0.5 - b.y / b.w * 0.5) + frame.jitter.xy + (1.0 - d / max(deep, 1e-3)) * (prevUv - frame.jitter.xy - still); }
    }
  }
  // validated bilinear history
  // what is remembered belongs to the middle of the cell, the ray of this frame to one of its four pixels: looked up from there, the memory would spread by a quarter of a cell with every frame
  if (refl) { prevUv += (vec2f(p) + 0.5) * uniform.halfRes.zw - uv; }
  let hp = prevUv * uniform.halfRes.xy - 0.5; let b = floor(hp); let f = hp - b; var acc = vec4f(0.0); var ws = 0.0;
  for (var i = 0; i < 4; i++) {
    let o = vec2f(f32(i & 1), f32(i >> 1)); let q = vec2i(b + o); let e = clamp(q, vec2i(0), size - 1); let gp = textureLoad(halfPrev, e, 0); let old = textureLoad(hist, e, 0);
    let tol = select(0.06, 0.3, refl) * expectZ + 0.08; let same = all(q == e) & (gp.z >= 0.0) & (min(abs(gp.z - expectZ), abs(gp.z - rideZ)) <= tol) & (dot(octDecode(gp.xy), n) >= select(0.85, 0.95, refl)) & (!refl | (old.a > 0.0));
    let w = select(0.0, mix(1.0 - f.x, f.x, o.x) * mix(1.0 - f.y, f.y, o.y) + 1e-4, same); acc += old * w; ws += w;
  }
  if (rests) { textureStore(outTex, p, acc / max(ws, 1e-4)); return; }
  var len = 1.0; var c = raw.rgb;
  if (ws > 0.02) {
    // blurred mirror images change slowly and need more samples
    acc /= ws; let maxLen = uniform.cfg.x * select(1.0, 1.0 + 2.0 * smoothstep(0.2, 0.45, g.w), refl); let gain = select(1.0, 2.0, !refl && acc.a >= CALM); len = min(acc.a + gain, maxLen); // a ray that comes every second frame counts for two: light that changes is followed as fast as before
    var h = toYCoCg(acc.rgb / (1.0 + lum(acc.rgb))); let k = select(3.2, 1.6 + 4.0 * g.w, refl);
    // the slack follows the brightness: a fixed one is wide open at night, and passing tail lights then leave trails
    let lim = sd * k + select(min(0.12 * m1.x + 0.0004, 0.02), 0.01, refl); let hc = clamp(h, m1 - lim, m1 + lim); let moved = length(hc - h) / (0.1 * m1.x + 0.0005 + abs(h.x)); len = max(1.0, len * (1.0 - 0.7 * sat(moved)));
    let ht = fromYCoCg(hc); let hv = max(ht / max(1.0 - lum(ht), 0.02), vec3f(0.0));
    c = mix(hv, raw.rgb, min(gain / len, 1.0));
  }
  textureStore(outTex, p, vec4f(max(c, vec3f(0.0)), len));
}
#endif

#ifdef PASS_BLUR
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2i(uniform.halfRes.xy); let p = vec2i(id.xy); if (any(p >= size)) { return; }
  let g = textureLoad(halfN, p, 0); let c0 = textureLoad(src, p, 0);
  if (g.z < 0.0) { textureStore(outTex, p, c0); return; }
#ifdef TURNS // what rests was blurred when its last ray came in
  if (c0.a >= CALM && tileRests(id.xy, frame.count.x)) { textureStore(outTex, p, c0); return; }
#endif
  let refl = uniform.cfg.y > 0.5; let n = octDecode(g.xy);
  // ground that a passing car has just uncovered knows a single ray per pixel: until it has its own, it borrows from around
  let fresh = select(0.0, 1.0 - smoothstep(2.0, 9.0, c0.a), refl && g.w > 0.03);
  if (refl && (g.w > 0.25 || fresh > 0.05) && g.w <= 0.62) {
    // Dull stone: only few rays find the bright boards and lamps, so gather widely, but stay on the surface: its depth is
    // carried on along the slope, otherwise a pavement seen at a flat angle would only be blurred sideways.
    let zl = textureLoad(halfN, clamp(p - vec2i(1, 0), vec2i(0), size - 1), 0).z; let zr = textureLoad(halfN, clamp(p + vec2i(1, 0), vec2i(0), size - 1), 0).z;
    let zu = textureLoad(halfN, clamp(p - vec2i(0, 1), vec2i(0), size - 1), 0).z; let zd = textureLoad(halfN, clamp(p + vec2i(0, 1), vec2i(0), size - 1), 0).z;
    let gx = select(zr - g.z, g.z - zl, abs(g.z - zl) < abs(zr - g.z)); let gy = select(zd - g.z, g.z - zu, abs(g.z - zu) < abs(zd - g.z));
    let far = max(mix(4.0, 14.0, smoothstep(0.25, 0.5, g.w)) * step(0.25, g.w), 11.0 * fresh); let a0 = noise1(id.xy, frame.count.x, 11u) * TAU; var w0 = 1.0 / (1.0 + lum(c0.rgb)); var s = c0.rgb * w0;
    for (var i = 0; i < 14; i++) {
      let a = a0 + f32(i) * 2.39996; let o = vec2f(cos(a), sin(a) * 0.8) * far * sqrt((f32(i) + 0.5) / 14.0); let q = p + vec2i(round(o)); let e = clamp(q, vec2i(0), size - 1); let gq = textureLoad(halfN, e, 0); let c = textureLoad(src, e, 0); let there = f32(all(q == e) & (gq.z >= 0.0) & (c.a > 0.0));
      let dq = vec2f(q - p); let w = there * pow(max(dot(octDecode(gq.xy), n), 0.0), 32.0) * exp(-abs(gq.z - g.z - gx * dq.x - gy * dq.y) / (0.015 * g.z + 0.02)) * exp(-abs(gq.w - g.w) * 6.0) / (1.0 + lum(c.rgb)); s += c.rgb * w; w0 += w;
    }
    textureStore(outTex, p, vec4f(s / w0, c0.a)); return;
  }
  var stepf = uniform.cfg.x;
  if (refl) { if (g.w < 0.045 || g.w > 0.62) { textureStore(outTex, p, c0); return; } stepf *= sat(g.w * 3.2); }
  // well-converged pixels need less spatial help
  let conv = sat(c0.a / 24.0); let sigma = mix(1.0, select(0.42, 0.35, refl), conv);
  let rot = noise1(id.xy, frame.count.x, 11u) * TAU; let cr = cos(rot); let sr = sin(rot); let jitter = select(0.0, 1.0, stepf > 3.0);
  var sum = c0.rgb; var ws = 1.0; let l0 = lum(c0.rgb);
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    if (x == 0 && y == 0) { continue; }
    var o = vec2f(f32(x), f32(y)) * stepf; o = mix(o, vec2f(o.x * cr - o.y * sr, o.x * sr + o.y * cr), jitter);
    let q = clamp(p + vec2i(round(o)), vec2i(0), size - 1); let gq = textureLoad(halfN, q, 0); let c = textureLoad(src, q, 0); let dn = max(dot(octDecode(gq.xy), n), 0.0);
    let w = f32((gq.z >= 0.0) & (!refl | (c.a > 0.0))) * pow(dn, select(24.0, 64.0, refl)) * exp(-abs(gq.z - g.z) / (0.012 * g.z * stepf + 0.02)) * sigma * select(1.0, exp(-abs(lum(c.rgb) - l0) / (0.6 * l0 + 0.02)), refl || conv > 0.5) * select(0.6, 1.0, x == 0 || y == 0);
    sum += c.rgb * w; ws += w;
  } }
  textureStore(outTex, p, vec4f(sum / ws, c0.a));
}
#endif
