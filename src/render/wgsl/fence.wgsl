// Fences one can see through: woven wire, bars, rails, cables, chains. A straight run is one upright rectangle, and what stands in it is worked out per
// pixel from the ray: bars are as thick as they look from where one stands, and hide exactly their share of a pixel, so nothing breaks up or flickers far
// away. Drawn into the effects target after the temporal filter, like the wires over the streets.
//VERTEX
#include "frame"
struct Run { a: vec3f, h: f32, b: vec3f, word: u32, post: f32, r: f32, bar: f32, gap: f32, paint: u32, cloth: u32, reach: f32, seed: f32 }
var<storage, read> runs: array<Run>;
uniform first: f32;
attribute aPos: vec2f;
varying vW: vec3f;
varying vQ: vec2f; // metres along and up
varying @interpolate(flat, either) vI: u32;
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; o.position = vec4f(0.0, 0.0, -1.0, 1.0); let i = u32(uniform.first) + pcInstanceIndex; let q = runs[i]; let d = q.b - q.a; let L = length(d.xz); let eye = frame.camPos.xyz;
  let s = clamp(dot(eye.xz - q.a.xz, d.xz) / (L * L), 0.0, 1.0); if (distance(q.a.xz + d.xz * s, eye.xz) > q.reach) { return o; }
  let u = mix(-0.1, L + 0.1, input.aPos.x); let v = mix(-0.02, q.h + select(0.09, 0.42, (q.word & 16u) != 0u), input.aPos.y);
  let w = q.a + d * (u / L) + vec3f(0.0, v, 0.0); let c = frame.viewProjU * onLand(w); o.position = vec4f(c.xy, 0.5 * c.w, c.w); o.vW = w; o.vQ = vec2f(u, v); o.vI = i; return o;
}
//FRAGMENT
#include "frame"
#include "world"
#include "common"
struct Run { a: vec3f, h: f32, b: vec3f, word: u32, post: f32, r: f32, bar: f32, gap: f32, paint: u32, cloth: u32, reach: f32, seed: f32 }
var<storage, read> runs: array<Run>;
var sceneDepth: texture_depth_2d;
var lampMap: texture_2d<f32>;
var lampMapSampler: sampler;
#include "sunfloor"
varying vW: vec3f;
varying vQ: vec2f;
varying @interpolate(flat, either) vI: u32;
/** Share of a pixel of width f that a bar covers: d = distance from its middle, h = half its width. */
fn bar(d: f32, h: f32, f: f32) -> f32 { return clamp(min(d + 0.5 * f, h) - max(d - 0.5 * f, -h), 0.0, f) / f; }
/** The same in a row of bars p apart; far away they melt into a veil. */
fn row(d: f32, h: f32, p: f32, f: f32) -> f32 { return mix(bar(d, h, f), min(2.0 * h / p, 1.0), smoothstep(0.4 * p, 1.1 * p, f)); }
/** From `lo` to `hi`, with soft ends one pixel wide. */
fn span(v: f32, lo: f32, hi: f32, f: f32) -> f32 { return clamp((v - lo) / f + 0.5, 0.0, 1.0) * clamp((hi - v) / f + 0.5, 0.0, 1.0); }
struct Light { sun: vec3f, sky: vec3f, lamp: vec3f, eye: vec3f }
fn lit(l: Light, n: vec3f, c: vec3f, gloss: f32) -> vec3f {
  let key = frame.keyDir.xyz; let nl = max(dot(n, key), 0.0); let nh = max(dot(n, normalize(key + l.eye)), 0.0); let up = 0.5 + 0.5 * n.y; let bounce = (l.sun * max(key.y, 0.0) * 0.05 + l.sky * 0.12) * (1.0 - up);
  return c * (l.sky * (0.42 + 0.5 * up) + l.sun * nl * 0.31 + bounce + l.lamp * 1.6) + gloss * (l.sky * 0.16 * up + l.sun * pow(nh, 30.0) * 0.5 + l.lamp * 0.3);
}
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var o: FragmentOutput; let R = runs[input.vI]; let w = input.vW; let u = input.vQ.x; let v = input.vQ.y; let weave = R.word & 15u; let H = R.h; let d = R.b - R.a; let L = length(d.xz);
  let fu = max(length(vec2f(dpdx(u), dpdy(u))), 1e-4); let fv = max(length(vec2f(dpdx(v), dpdy(v))), 1e-4); let e = vec2f(u + v, u - v) * 0.70711; let fe = vec2f(length(vec2f(dpdx(e.x), dpdy(e.x))), length(vec2f(dpdx(e.y), dpdy(e.y)))) + 1e-5;
  let ray = w - frame.camPos.xyz; let D = normalize(ray); let z = dot(onLand(w).xyz - frame.eye.xyz, frame.camFwd.xyz); let px = vec2i(input.position.xy);
  let seen = frame.camUp.w / max(textureLoad(sceneDepth, clamp(px, vec2i(0), vec2i(textureDimensions(sceneDepth)) - 1), 0), 1e-9); let there = smoothstep(-0.012 - 0.0015 * z, 0.0, seen - z); if (there <= 0.0) { discard; }
  // the ray in the frame of the fence: how far it moves along and up on one metre across
  let T = vec3f(d.x / L, 0.0, d.z / L); let N = vec3f(T.z, 0.0, -T.x); let dn = dot(D, N); let side = select(1.0, -1.0, dn > 0.0); let m = vec2f(dot(D, T), D.y) / max(abs(dn), 0.03); let F = N * side; // F looks to the eye
  let rnd = sqrt(1.0 + m * m); let sqr = 1.0 + abs(m); // how much wider than its face a round and a square bar look
  let hx = worldUV(w.xz); let edge = min(sunFloor(hx), sunFloor(worldUV(w.xz + frame.keyDir.xz * 2.2)));
  let l = Light(frame.keyCol.rgb * smoothstep(edge - 0.9, edge + 0.9, w.y), frame.amb.rgb, textureSampleLevel(lampMap, lampMapSampler, hx, 0.0).rgb * frame.sunDir.w, -D);
  let wet = frame.wx0.z; let paint = pow(unpack4x8unorm(R.paint).rgb, vec3f(2.2)) * (1.0 - 0.25 * wet); let gloss = unpack4x8unorm(R.paint).a * (1.0 + 1.2 * wet); let snow = sat(frame.wx1.x * 1.6);
  var c = vec3f(0.0); var a = 0.0; // what is in front of what follows, premultiplied
  let flatY = normalize(-D - T * dot(-D, T)); let level = normalize(vec3f(-D.x, 0.0, -D.z)); let across = normalize(T - level * dot(T, level) + vec3f(0.0, 1e-5, 0.0));
  // ---- posts and rails: solid pieces in the plane of the fence ----
  let k = clamp(round(u / R.post), 0.0, floor(L / R.post + 0.01)); let du = u - k * R.post; let round_ = weave != 1u; let hp = R.r * select(sqr.x, rnd.x, round_); let topP = H + select(0.0, 0.035, weave != 3u);
  var frm = bar(du, hp, fu) * span(v, -0.05, topP, fv); var q = clamp(du / hp, -1.0, 1.0); var nf = select(normalize(F + T * sign(q) * smoothstep(0.35, 0.65, abs(q)) * abs(m.x) * 1.4), normalize(level * sqrt(max(1.0 - q * q, 0.0)) + across * q), round_);
  let rr = select(0.021, R.bar, weave == 2u); let count = select(1.0, floor((H - 0.12) / max(R.gap, 0.05)) + 1.0, weave == 2u); var rail = 0.0; var nr = F; var cap = 0.0;
  if (weave != 3u) {
    let top = H - select(rr, 0.16, (R.word & 32u) != 0u); let j = select(0.0, clamp(round((top - v) / max(R.gap, 0.05)), 0.0, count - 1.0), weave == 2u); let hr = select(rr * rnd.y, 0.016 * sqr.y, weave == 1u); let dv = v - top + j * R.gap;
    rail = bar(dv, hr, fv) * span(u, 0.0, L, fu); let t = clamp(dv / hr, -1.0, 1.0); nr = normalize(flatY * sqrt(max(1.0 - t * t, 0.02)) + vec3f(0.0, 1.0, 0.0) * t); cap = snow * bar(dv - hr - 0.007, 0.009, fv) * step(j, 0.5) * span(u, 0.0, L, fu);
    if (weave == 1u) { let low = bar(v - 0.13, hr, fv) * span(u, 0.0, L, fu); if (low > rail) { rail = low; nr = F; } }
    if ((R.word & 128u) != 0u) { let low = bar(v - 0.07, hr, fv) * span(u, 0.0, L, fu); if (low > rail) { rail = low; nr = F; } } // frame of a gate
  }
  if (rail > frm) { nf = nr; } frm = 1.0 - (1.0 - frm) * (1.0 - rail); let solid = lit(l, nf, paint, gloss);
  // ---- what hangs between them ----
  var web = 0.0; var ink = vec3f(0.0);
  if (weave == 0u) {
    let p = 0.0508; let black = select(1.0, 1.35, paint.r < 0.05); let thin = 0.00165 * black; let me = vec2f(m.x + m.y, m.x - m.y) * 0.70711; let g = (fract(e / p) - 0.5) * p; let up = span(v, 0.03, H + 0.012, fv) * span(u, 0.0, L, fu);
    let one = row(g.x, thin * sqrt(1.0 + me.x * me.x), p, fe.x); let two = row(g.y, thin * sqrt(1.0 + me.y * me.y), p, fe.y); web = (1.0 - (1.0 - one) * (1.0 - two)) * up; web = 1.0 - (1.0 - web) * (1.0 - bar(v - 0.045, 0.002, fv) * up);
    let roll = select(g.y / thin, g.x / thin, one > two); let n = normalize(F + (T * select(-0.7, 0.7, one > two) + vec3f(0.0, 0.7, 0.0)) * clamp(roll, -1.0, 1.0) * smoothstep(1.6 * thin, 0.5 * thin, min(fe.x, fe.y)) * 0.8 + vec3f(0.0, 0.25, 0.0)); let wire = select(paint * 0.92, pow(unpack4x8unorm(R.cloth).rgb, vec3f(2.2)) * (1.0 - 0.25 * wet), R.cloth != 0u && (R.word & 64u) == 0u); ink = lit(l, n, wire, gloss * 0.8);
    if ((R.word & 64u) != 0u) { // cloth, tied on behind the wire, with little slits for the wind
      let fold = sin(u * 2.1 + R.seed * 40.0 + sin(v * 1.7 + R.seed * 9.0)) * 0.5 + 0.5 * sin(u * 5.3 + v * 2.2 + frame.blow.x * 0.18); let n2 = normalize(F + T * fold * 0.16 + vec3f(0.0, 0.05, 0.0)); let body = pow(unpack4x8unorm(R.cloth).rgb, vec3f(2.2)); let sheet = span(v, 0.09, H - 0.05, fv) * span(u, 0.02, L - 0.02, fu) * 0.9;
      let back = max(dot(-F, frame.keyDir.xyz), 0.0) * 0.12 * l.sun * body; ink = (ink * web + (lit(l, n2, body, 0.02) + back) * sheet * (1.0 - web)) / max(web + sheet * (1.0 - web), 1e-4); web = web + sheet * (1.0 - web);
    }
  } else if (weave == 1u) {
    let s = min(R.post, L); let n = max(round(s / R.gap), 1.0); let p = s / n; let x = u - (floor(u / p) + 0.5) * p; let hb = R.bar * sqr.x; let points = (R.word & 32u) != 0u; let top = H - select(0.02, 0.14, points); web = row(x, hb, p, fu) * span(v, 0.06, top, fv);
    let t = (v - top) / 0.14; if (points && t > 0.0 && t < 1.0) { web = max(web, row(x, 0.026 * select((1.0 - t) / 0.68, 0.34 + 0.66 * t / 0.32, t < 0.32), p, fu)); } web *= span(u, 0.0, L, fu);
    // face or flank: which of them the ray meets first
    let face = 1.0 - smoothstep(R.bar - 0.5 * fu, R.bar + 0.5 * fu, abs(x + m.x * R.bar)); let flank = lit(l, T * -sign(m.x), paint, gloss); let front = lit(l, F, paint, gloss); ink = mix(mix(flank, front, 1.0 / sqr.x), mix(flank, front, face), smoothstep(0.016, 0.006, fu));
    if ((R.word & 256u) != 0u) { // the veil on the viaduct: a cable with a clamp at every rod, and lamps along the wall that shine up at night
      let y = v - H * 0.6; web = max(web, max(bar(y, 0.004, fv), bar(y, 0.013, fv) * row(x, 0.013, p, fu)) * span(u, 0.0, L, fu)); ink += vec3f(0.10, 0.25, 1.0) * (frame.sunDir.w * (0.05 + 0.24 * exp(-0.9 * v)));
    }
  } else if (weave == 3u) {
    let s = fract(clamp(u / R.post, 0.0, 0.9999 * round(L / R.post))); let hang = H - 0.07 - 0.26 * R.post * s * (1.0 - s); let link = 0.72 + 0.28 * abs(sin(u * 78.0)) * smoothstep(0.02, 0.008, fu) + 0.14 * smoothstep(0.008, 0.02, fu); web = bar(v - hang, R.bar * link * rnd.y, fv) * span(u, 0.0, L, fu); ink = lit(l, normalize(F + vec3f(0.0, 0.5, 0.0)), paint, gloss);
  }
  if ((R.word & 16u) != 0u && v > H - 0.02) { // barbed wire: three strands on arms that lean out
    let y = v - H; let j = clamp(round((y - 0.1) / 0.11), 0.0, 2.0); let strand = bar(y - 0.1 - j * 0.11, 0.0016 * rnd.y, fv); let b = u - (floor(u / 0.127) + 0.5) * 0.127; let spike = bar(b, 0.0016, fu) * span(y, 0.1 + j * 0.11 - 0.012, 0.1 + j * 0.11 + 0.012, fv); let arm = bar(du, 0.012, fu) * span(y, 0.0, 0.34, fv);
    let s = 1.0 - (1.0 - max(strand, spike)) * (1.0 - arm); web = 1.0 - (1.0 - web) * (1.0 - s * span(u, 0.0, L, fu)); ink = select(ink, lit(l, normalize(F + vec3f(0.0, 0.6, 0.0)), paint, gloss), s > 0.02);
  }
  // the wire is tied to one side of the posts
  if (weave == 0u && side > 0.0) { a = web; c = ink * web; c += solid * frm * (1.0 - a); a += frm * (1.0 - a); } else { a = frm; c = solid * frm; c += ink * web * (1.0 - a); a += web * (1.0 - a); }
  if (cap > 0.0) { let white = (l.sky * 0.8 + l.sun * max(frame.keyDir.y, 0.1) * 0.26 + l.lamp * 1.4) * 0.86; c = mix(c, white, cap); a = max(a, cap); }
  let fog = frame.wx1.y; let rain = max(frame.wx0.x, frame.wx0.y * 1.2); let far = length(ray); let air = exp(-far * (0.000045 + 0.00055 * rain + 0.01 * fog * fog + 0.0016 * fog)) * smoothstep(R.reach, R.reach * 0.6, far) * there;
  if (a * air < 0.003) { discard; } o.color = vec4f(c, a) * air; return o;
}
