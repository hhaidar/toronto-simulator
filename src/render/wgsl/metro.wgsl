//VERTEX
#include "frame"
// Everything below ground: stations, tunnels, trains. One program; what a surface looks like stands in a table (world/metro-surfaces.ts).
struct MInst { pos: vec3f, yaw: f32, prev: vec3f, prevYaw: f32, pitch: f32, prevPitch: f32, open: vec2f, prevOpen: vec2f, seed: f32, spare: f32 }
var<storage, read> mInst: array<MInst>;
var<storage, read> mParts: array<vec4f>; // door leaves: side (-1 left, 1 right), which way they slide, how far
uniform first: f32;
uniform partBase: f32;
attribute aPos: vec3f;
attribute aNrm: vec4f;
attribute aUv: vec2f;
attribute aMat: vec2u;
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vUv: vec2f;
varying @interpolate(flat, either) vMat: u32;
varying @interpolate(flat, either) vInst: u32;
fn placed(q: vec3f, pos: vec3f, yaw: f32, pitch: f32) -> vec3f { let sp = sin(pitch); let cp = cos(pitch); let p = vec3f(q.x, cp * q.y - sp * q.z, sp * q.y + cp * q.z); let s = sin(yaw); let c = cos(yaw); return pos + vec3f(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let i = u32(uniform.first) + pcInstanceIndex; let I = mInst[i]; var p = input.aPos; var q = p;
  if (input.aMat.y > 0u) { let d = mParts[u32(uniform.partBase) + input.aMat.y - 1u]; let k = u32(d.x > 0.0); p.z += d.y * d.z * I.open[k]; q.z += d.y * d.z * I.prevOpen[k]; }
  let w = placed(p, I.pos, I.yaw, I.pitch); o.vW = w; o.vP = placed(q, I.prev, I.prevYaw, I.prevPitch); o.vN = placed(input.aNrm.xyz, vec3f(0.0), I.yaw, I.pitch); o.vUv = input.aUv; o.vMat = input.aMat.x; o.vInst = i; o.position = frame.viewProj * onLand(w); return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "texinfo"
struct Surf { albedo: vec3f, rough: f32, n: vec3f, metal: f32, emissive: vec3f, cls: u32, sun: f32, ao: f32 }
#include "gbuffer"
var<storage, read> mSurf: array<vec4f>;
var pbrA: texture_2d_array<f32>;
var pbrASampler: sampler;
var pbrB: texture_2d_array<f32>;
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vUv: vec2f;
varying @interpolate(flat, either) vMat: u32;
varying @interpolate(flat, either) vInst: u32;
/** g: slope of the surface, along u and v. */
struct Look { c: vec3f, rough: f32, g: vec2f, ao: f32, metal: f32, e: vec3f }
/** Share of a footprint w around x that lies in 0..b, of something that comes back every `period`. */
fn stripe(x: f32, b: f32, w: f32, period: f32) -> f32 { let t = fract((x + 0.5 * b) / period) * period; let ww = max(w, 1e-5); return mix(sat((min(t + 0.5 * ww, b) - max(t - 0.5 * ww, 0.0)) / ww) + sat((t + 0.5 * ww - period) / ww), b / period, smoothstep(0.45, 1.2, ww / period)); }
fn cellHash(c: vec2f, k: u32) -> u32 { return hashU3(bitcast<u32>(i32(c.x)), bitcast<u32>(i32(c.y)), k); }
fn wavy(p: vec2f) -> vec2f { return vec2f(vnoise(p), vnoise(p + 31.7)) - 0.5; }

/** Glazed tiles: every one lies a little differently and is a little different in colour, the joints lie back. */
fn tiles(k: u32, uv: vec2f, f: vec2f, L: ptr<function, Look>) {
  let A = mSurf[k + 3u]; let B = mSurf[k + 4u]; let J = mSurf[k + 5u]; let size = A.xy; let row = floor(uv.y / size.y); let x = uv.x + A.w * size.x * (row - 2.0 * floor(row * 0.5)); let col = floor(x / size.x);
  let q = vec2f(x - col * size.x, uv.y - row * size.y); let e = min(q, size - q); let jx = stripe(x, A.z, f.x, size.x); let jy = stripe(uv.y, A.z, f.y, size.y); let j = jx + jy - jx * jy;
  let apart = 1.0 - smoothstep(0.3, 0.9, max(f.x / size.x, f.y / size.y)); let h = cellHash(vec2f(col, row), k); let r1 = uf(h); let r2 = uf(pcg(h)); let r3 = uf(pcg(h + 7u)); let r4 = uf(pcg(h + 13u));
  (*L).c *= 1.0 + (r1 - 0.5) * B.x * apart - 0.1 * step(0.986, r4) * apart * step(0.01, B.x);
  let b = max(B.z, 1e-4); let t = sat3(vec3f(1.0 - (e - 0.5 * A.z) / b, 0.0)); let side = sign(q - 0.5 * size);
  (*L).g += (vec2f(r2, r3) - 0.5) * 2.0 * B.y * apart + side * t.xy * t.xy * 0.55 * clamp(b / max(f, vec2f(1e-5)), vec2f(0.0), vec2f(1.0)) + wavy(uv * vec2f(7.0, 9.0) + r1 * 40.0 * apart) * 0.012 * apart;
  let low = exp(-max(uv.y, 0.0) * 4.0); let film = fbm2(uv * vec2f(1.7, 0.9) + 3.0); (*L).rough += 0.05 * r2 * apart + 0.10 * smoothstep(0.45, 0.85, film); (*L).c *= 1.0 - B.w * (low * (0.4 + 0.9 * film) + 0.18 * smoothstep(0.5, 0.9, film));
  (*L).c = mix((*L).c, J.rgb * (1.0 - 0.5 * B.w * low), j); (*L).rough = mix((*L).rough, 0.85, j); (*L).ao *= 1.0 - 0.3 * j * sat(A.z / max(max(f.x, f.y), 1e-5));
}
/** Chips of marble in cement: which one, and how far inside of it. */
fn chip(p: vec2f, cell: f32, seed: u32) -> vec2f {
  let q = p / cell; let i = floor(q); var best = 9.0; var who = 0u;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let c = i + vec2f(f32(x), f32(y)); let h = cellHash(c, seed); let d = q - c - 0.15 - 0.7 * vec2f(uf(h), uf(pcg(h))); let t = uf(pcg(h + 3u)) * 3.14; let e = vec2f(cos(t) * d.x + sin(t) * d.y, cos(t) * d.y - sin(t) * d.x); let r = (0.62 * max(abs(e.x) * 0.8, abs(e.y) * 1.25) + 0.42 * length(e)) / (0.55 + 0.75 * uf(pcg(h + 5u))); if (r < best) { best = r; who = h; }
  } }
  return vec2f(uf(pcg(who + 11u)), best);
}
fn chipTone(t: f32, dark: f32) -> f32 { return select(select(select(1.38, 1.04, t < 0.72), 0.74, t < dark + 0.24), 0.36, t < dark); }
fn terrazzo(k: u32, uv: vec2f, f: vec2f, w: vec3f, L: ptr<function, Look>) {
  let A = mSurf[k + 3u]; let B = mSurf[k + 4u]; let J = mSurf[k + 5u]; let ff = max(f.x, f.y); let mean = 1.03 - 0.68 * B.y; var tone = 1.0;
  let big = 1.0 - smoothstep(0.45, 1.3, ff / A.x);
  if (big > 0.0) {
    let a = chip(uv, A.x, 1u); let b = chip(uv + 5.3, A.x * 0.42, 2u); let blur = 0.10 + 0.5 * ff / A.x; let ia = 1.0 - smoothstep(0.42 - blur, 0.42 + blur, a.y); let ib = 1.0 - smoothstep(0.40 - blur, 0.40 + 2.0 * blur, b.y);
    let m = mix(1.0, chipTone(b.x, B.y), ib * 0.75 * (1.0 - smoothstep(0.4, 1.1, ff / (A.x * 0.42)))); tone = mix(mean, mix(m, chipTone(a.x, B.y), ia), big * B.x + (1.0 - B.x) * 0.5 * big) / mean;
    (*L).c *= mix(vec3f(1.0), vec3f(1.04, 1.0, 0.93), (a.x - 0.5) * ia * big * B.z);
  }
  let worn = fbm2(w.xz * 0.45); let fine = fbm2(w.xz * 3.1 + 9.0); (*L).c *= tone * (0.94 + 0.12 * worn) * (1.0 - 0.07 * smoothstep(0.55, 0.8, fine)); (*L).rough += 0.10 * smoothstep(0.35, 0.75, worn) + 0.07 * smoothstep(0.5, 0.8, fine);
  { let c = floor(w.xz / 0.55); let h = cellHash(c, 77u); if (uf(h) < 0.16) { let d = length(w.xz - (c + 0.12 + 0.76 * vec2f(uf(pcg(h)), uf(pcg(h + 1u)))) * 0.55) / (0.008 + 0.009 * uf(pcg(h + 2u))); let g = (1.0 - smoothstep(0.75, 1.1 + ff * 60.0, d)) * sat(0.018 / max(ff, 1e-4)); (*L).c *= 1.0 - 0.55 * g; (*L).rough = mix((*L).rough, 0.7, g); } } // chewing gum
  if (A.w > 0.0) { let jx = stripe(uv.x, A.w, f.x, A.y); let jy = stripe(uv.y, A.w, f.y, A.z); let j = jx + jy - jx * jy; let c = cellHash(floor(uv / A.yz + 0.5 * A.w / A.yz), k); (*L).c *= 1.0 + (uf(c) - 0.5) * 0.07; (*L).c = mix((*L).c, J.rgb, j); (*L).rough = mix((*L).rough, 0.6, j); }
  (*L).g += wavy(w.xz * 1.9) * 0.004;
}
/** The yellow strip that warns the blind: flat-topped domes. */
fn studs(k: u32, uv: vec2f, f: vec2f, w: vec3f, L: ptr<function, Look>) {
  let A = mSurf[k + 3u]; let J = mSurf[k + 5u]; let q = (fract(uv / A.x) - 0.5) * A.x; let d = length(q); let ff = max(f.x, f.y); let sharp = sat(A.y * 0.7 / max(ff, 1e-5)); let r0 = A.y * 0.55; let s = smoothstep(r0 - ff * 0.5, r0 + ff * 0.5 + 0.001, d) * (1.0 - smoothstep(A.y - ff * 0.5, A.y + ff * 0.5 + 0.001, d));
  (*L).g += q / max(d, 1e-4) * s * 0.75 * sharp; let top = 1.0 - smoothstep(r0 - 0.001, r0 + ff + 0.001, d); let foot = smoothstep(A.y * 0.9, A.y, d) * (1.0 - smoothstep(A.y, A.y * 1.45 + ff, d)); let dirt = fbm2(w.xz * 1.3); let grit = fbm2(w.xz * 17.0);
  (*L).c *= (0.86 + 0.24 * dirt) * mix(1.0, 1.0 - 0.38 * smoothstep(0.35, 0.75, grit), 0.8 * (1.0 - top * sharp)); (*L).c = mix((*L).c, (*L).c * 1.12 + 0.02, top * sharp * 0.6); (*L).ao *= 1.0 - 0.35 * foot * sharp; (*L).rough = mix((*L).rough + 0.12 * grit, (*L).rough - 0.12, top * sharp);
  let j = stripe(uv.x, A.w, f.x, A.z); (*L).c = mix((*L).c, J.rgb, j);
}
/** Front of a lamp: a white pane between ribs. */
fn lamp(k: u32, uv: vec2f, f: vec2f, L: ptr<function, Look>) {
  let A = mSurf[k + 3u]; let J = mSurf[k + 5u]; let jx = stripe(uv.x, A.z, f.x, A.x); let jy = select(stripe(uv.y, A.z, f.y, A.y), 0.0, A.y <= 0.0); let j = jx + jy - jx * jy; let r = uf(cellHash(vec2f(floor(uv.x / max(A.w, 0.1)), 0.0), k)); let q = abs(fract(uv.x / A.x) - 0.5) * 2.0;
  let warm = mix(vec3f(1.05, 1.0, 0.92), vec3f(0.96, 1.0, 1.06), r); (*L).e *= warm * (0.93 + 0.14 * uf(pcg(u32(r * 1e6)))) * (1.0 - 0.18 * q * q) * (1.0 - j); (*L).c = mix((*L).c, J.rgb, j);
}
/** Concrete, plaster, ballast: from the photographs of the city, with stains that run down. */
fn poured(k: u32, uv: vec2f, dx: vec2f, dy: vec2f, f: vec2f, L: ptr<function, Look>) {
  let T = mSurf[k + 2u]; let A = mSurf[k + 3u]; let B = mSurf[k + 4u]; let J = mSurf[k + 5u]; let layer = u32(T.y); let s = 1.0 / select(frame.texInfo[layer].w, T.z, T.z > 0.0);
  let a = textureSampleGrad(pbrA, pbrASampler, uv * s, layer, dx * s, dy * s); let b = textureSampleGrad(pbrB, pbrASampler, uv * s, layer, dx * s, dy * s);
  (*L).c *= mix(vec3f(1.0), a.rgb / max(frame.texInfo[layer].rgb, vec3f(0.004)), B.x); (*L).g += (b.xy * 2.0 - 1.0) * B.y; (*L).rough = clamp((*L).rough + (b.z - 0.7) * 0.6, 0.05, 1.0); (*L).ao *= mix(1.0, b.w, B.x);
  let run = fbm2(vec2f(uv.x * 2.3, uv.y * 0.22)); let spot = fbm2(uv * 0.7 + 11.0); (*L).c *= 1.0 - B.z * (0.75 * smoothstep(0.45, 0.8, run) + 0.5 * smoothstep(0.5, 0.8, spot));
  if (A.z > 0.0) { let jx = stripe(uv.x, A.z, f.x, A.x); let jy = select(stripe(uv.y, A.z, f.y, A.y), 0.0, A.y <= 0.0); let j = jx + jy - jx * jy; (*L).c = mix((*L).c, J.rgb, j); (*L).ao *= 1.0 - 0.4 * j; }
}
/** Paint on steel or plaster: not quite even, seams between plates, dust. */
fn paint(k: u32, uv: vec2f, f: vec2f, w: vec3f, L: ptr<function, Look>) {
  let A = mSurf[k + 3u]; let B = mSurf[k + 4u]; let J = mSurf[k + 5u]; (*L).g += wavy(uv * 2.7) * B.x + wavy(uv * 160.0) * B.x * 0.8 * (1.0 - smoothstep(0.002, 0.006, max(f.x, f.y))); let d = fbm2(uv * vec2f(0.9, 0.6) + w.y); let run = fbm2(vec2f(uv.x * 3.1 + 7.0, uv.y * 0.3));
  (*L).c *= 1.0 - B.z * (0.6 * smoothstep(0.4, 0.8, d) + 0.6 * smoothstep(0.55, 0.85, run)); (*L).rough += 0.12 * d;
  if (A.z > 0.0) { let jx = stripe(uv.x, A.z, f.x, A.x); let jy = select(stripe(uv.y, A.z, f.y, A.y), 0.0, A.y <= 0.0); let j = jx + jy - jx * jy; (*L).c = mix((*L).c, J.rgb, j); (*L).ao *= 1.0 - 0.35 * j; }
}
/** Sheet steel with round holes, of benches and ceilings. */
fn holes(k: u32, uv: vec2f, f: vec2f, L: ptr<function, Look>) {
  let A = mSurf[k + 3u]; let r = floor(uv.y / A.y); let q = vec2f(fract(uv.x / A.x + 0.5 * (r - 2.0 * floor(r * 0.5))) - 0.5, fract(uv.y / A.y) - 0.5) * A.xy; let ff = max(f.x, f.y); let share = PI * A.z * A.z / (A.x * A.y); let h = mix(1.0 - smoothstep(A.z - 0.5 * ff, A.z + 0.5 * ff + 1e-4, length(q)), share, smoothstep(0.5, 1.2, ff / A.x));
  (*L).c *= 1.0 - 0.92 * h; (*L).metal *= 1.0 - h; (*L).rough = mix((*L).rough, 0.9, h); (*L).ao *= 1.0 - 0.6 * h;
}
fn brushed(k: u32, uv: vec2f, f: vec2f, L: ptr<function, Look>) { let A = mSurf[k + 3u]; let n = vnoise(uv * vec2f(9.0, 700.0)) - 0.5; let m = fbm2(uv * vec2f(2.0, 5.0)); let near = 1.0 - smoothstep(0.0015, 0.006, f.y); (*L).g.y += n * 0.07 * near; (*L).rough += 0.10 * m + 0.05 * n * near; (*L).c *= 0.94 + 0.12 * m; if (A.z > 0.0) { let j = stripe(uv.x, A.z, f.x, A.x); (*L).c *= 1.0 - 0.8 * j; (*L).metal *= 1.0 - j; } }
/** Lining of a bored tunnel: rings of cast segments with flanges and bolts. A.x ring, A.y segment, A.z width of a flange. */
fn rings(k: u32, uv: vec2f, f: vec2f, L: ptr<function, Look>) {
  let A = mSurf[k + 3u]; let B = mSurf[k + 4u]; let ring = floor(uv.x / A.x); let y = uv.y + 0.37 * A.y * (ring - 2.0 * floor(ring * 0.5)); let fx = stripe(uv.x, A.z, f.x, A.x); let fy = stripe(y, A.z, f.y, A.y); let j = fx + fy - fx * fy; let ax = (fract(uv.x / A.x + 0.5) - 0.5) * A.x; let ay = (fract(y / A.y + 0.5) - 0.5) * A.y; let h = 0.5 * A.z;
  let wx = 1.0 - smoothstep(0.0, 0.03, abs(abs(ax) - h)); let wy = 1.0 - smoothstep(0.0, 0.03, abs(abs(ay) - h)); (*L).g += vec2f(sign(ax) * wx, sign(ay) * wy) * 0.9 * sat(0.03 / max(max(f.x, f.y), 1e-4)); (*L).ao *= 1.0 - 0.35 * (1.0 - j) * sat(1.0 - min(abs(ax) - h, abs(ay) - h) / 0.12);
  let d = fbm2(uv * vec2f(1.3, 0.5)); let run = fbm2(vec2f(uv.x * 3.0, uv.y * 0.3) + 5.0); (*L).c *= mix(1.0, 1.25, j) * (1.0 - B.z * (0.7 * smoothstep(0.4, 0.75, d) + 0.7 * smoothstep(0.5, 0.8, run))); (*L).rough += 0.1 * d;
}
/** Face of a clock with the time of the city: marks, two hands. */
fn dial(k: u32, uv: vec2f, f: vec2f, L: ptr<function, Look>) {
  let R = mSurf[k + 3u].x; let r = length(uv) / R; let w = max(f.x, f.y) / R * 0.7 + 1e-4; let a = atan2(uv.x, uv.y) / TAU + 1.0; let m = fract(a * 60.0 + 0.5) - 0.5; let big = abs(fract(a * 12.0 + 0.5) - 0.5) < 0.1; let len = select(0.90, 0.80, big); let half = select(0.10, 0.17, big);
  var ink = smoothstep(half + w * 9.0, half - w * 2.0, abs(m)) * step(len, r) * step(r, 0.95); let h = frame.misc.y; let p = uv / R;
  let hand = array<vec3f, 2>(vec3f(fract(h / 12.0), 0.52, 0.034), vec3f(fract(h), 0.8, 0.024)); for (var i = 0; i < 2; i++) { let t = hand[i].x * TAU; let d = vec2f(sin(t), cos(t)); let l = dot(p, d); let s = abs(p.x * d.y - p.y * d.x); ink = max(ink, smoothstep(hand[i].z + w, hand[i].z - w, s) * step(-0.12, l) * step(l, hand[i].y)); } ink = max(ink, smoothstep(0.05 + w, 0.05 - w, r));
  (*L).c *= 1.0 - 0.95 * ink; (*L).e *= 1.0 - 0.97 * ink;
}
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let k = input.vMat * 6u; let a = mSurf[k]; let b = mSurf[k + 1u]; let t = mSurf[k + 2u]; let w = input.vW; let uv = input.vUv; let px = dpdx(w); let py = dpdy(w); let ux = dpdx(uv); let uy = dpdy(uv); let dx = ux * finer(); let dy = uy * finer(); let f = abs(dx) + abs(dy);
  var L = Look(a.rgb, a.w, vec2f(0.0), 1.0, b.w, b.rgb); let kind = u32(t.x); let n0 = normalize(input.vN);
  switch (kind) {
    case 1u: { tiles(k, uv, f, &L); }
    case 2u: { terrazzo(k, uv, f, w, &L); }
    case 3u: { studs(k, uv, f, w, &L); }
    case 4u: { lamp(k, uv, f, &L); }
    case 5u: { poured(k, uv, dx, dy, f, &L); }
    case 6u: { paint(k, uv, f, w, &L); }
    case 7u: { holes(k, uv, f, &L); }
    case 8u: { brushed(k, uv, f, &L); }
    case 9u: { rings(k, uv, f, &L); }
    case 10u: { dial(k, uv, f, &L); }
    default: {}
  }
  var n = n0; if (dot(L.g, L.g) > 1e-9) { // directions in which u and v grow
    let c1 = cross(py, n0); let c2 = cross(n0, px); let T = c1 * ux.x + c2 * uy.x; let B = c1 * ux.y + c2 * uy.y; let s = inverseSqrt(max(max(dot(T, T), dot(B, B)), 1e-20)) * sign(dot(cross(px, py), n0) + 1e-20); n = normalize(n0 + (T * L.g.x + B * L.g.y) * s);
    let v = normalize(frame.camPos.xyz - w); let nv = dot(n, v); if (nv < 0.02) { n = normalize(n + v * (0.02 - nv)); }
  }
  return writeSurf(Surf(min(L.c, vec3f(0.92)), clamp(L.rough, 0.03, 1.0), n, L.metal, L.e, u32(t.w), 1.0, L.ao), n, velocityOf(w, input.vP));
}
