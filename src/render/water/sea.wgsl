// The surface of the lake. 64 waves, longest first, four to a batch; whatever is finer than a pixel becomes roughness, so
// the water keeps its brightness and never shimmers, from the edge of a quay out to the horizon.
const W_ROWS: u32 = 7u;
const W_BATCHES: u32 = 16u;
var<storage, read> waves: array<vec4f>;
var seaNoise: texture_2d<f32>;
var seaNoiseSampler: sampler;
uniform sea: vec4f;       // wind the waves feel (m/s), slope variance below the shortest wave, rain, ice 0..1
uniform seaDrift: vec4f;  // metres travelled by gusts (xy) and by wave groups (zw)
uniform seaBreak: vec4f;  // steepness at which crests break, 1 / usual steepness, share of the water covered, froth at the walls 0..1

/** Slow random phases. Every wave mixes them differently, so trains of crests form and dissolve instead of marching in step. */
fn groups(p: vec2f, lod: f32) -> vec4f {
  let a = textureSampleLevel(seaNoise, seaNoiseSampler, (p - uniform.seaDrift.zw) / 236.0, max(lod - 0.0, 0.0)).xy;
  let b = textureSampleLevel(seaNoise, seaNoiseSampler, (p - uniform.seaDrift.zw * 0.4) / 27.0 + 0.31, max(lod + 3.1, 0.0)).xy; return (vec4f(a, b) - 0.5) * 9.0;
}
fn wavePhase(i: u32, b: u32, p: vec2f, g: vec4f) -> vec4f {
  let n = select(g.zw, g.xy, b < 6u); return waves[i] * p.x + waves[i + 1u] * p.y + waves[i + 2u] + waves[i + 5u] * n.x + waves[i + 6u] * n.y;
}
/** Share of each wave that a mesh of this cell size carries. */
fn meshShare(b: u32, ki: vec4f, cell: f32) -> vec4f { if (b > 8u || cell > 6.0) { return vec4f(0.0); } let q = cell / ki; return exp(-0.32 * q * q); }

/** Displacement of the mesh at rest position p by the waves its cells can carry. */
fn seaMove(p: vec2f, cell: f32, calm: vec2f) -> vec3f {
  var d = vec3f(0.0); if (cell > 6.0) { return d; } let g = groups(p, 0.0);
  for (var b = 0u; b < 9u; b++) {
    let i = b * W_ROWS; let ki = waves[i + 4u]; let w = meshShare(b, ki, cell); if (w.x < 0.01) { break; }
    let a = waves[i + 3u] * ki * w * mix(calm.x, calm.y, f32(b) / 15.0); let th = wavePhase(i, b, p, g); let s = sin(th) * a * ki;
    d += vec3f(-dot(s, waves[i]), dot(cos(th), a), -dot(s, waves[i + 1u]));
  }
  return d;
}

/** big = slope the mesh already shows, fine = what it leaves out, with its variance; lost = variance finer than a pixel. */
struct Slopes { big: vec2f, fine: vec2f, fineVar: f32, lost: f32, crest: f32 }
/** Slopes at rest position p, seen through a pixel whose edges are dx and dy metres long on the water. */
fn seaSlopes(p0: vec2f, dx: vec2f, dy: vec2f, cell: f32, calm: vec2f, gust: f32) -> Slopes {
  var o = Slopes(vec2f(0.0), vec2f(0.0), 0.0, uniform.sea.y * gust * gust * calm.y, 0.0); var p = p0; let g = groups(p0, log2(max(length(dx) + length(dy), 1e-3) * 1.08));
  for (var b = 0u; b < W_BATCHES; b++) {
    let i = b * W_ROWS; let kx = waves[i]; let kz = waves[i + 1u]; let ki = waves[i + 4u]; let t = f32(b) / 15.0;
    let amp = waves[i + 3u] * mix(calm.x, calm.y, t) * mix(1.0, gust, smoothstep(0.3, 0.62, t));
    let fx = kx * dx.x + kz * dx.y; let fy = kx * dy.x + kz * dy.y; let f = exp(-0.17 * (fx * fx + fy * fy)); let e = amp * amp;
    o.lost += 0.5 * dot(e, 1.0 - f * f);
    if (max(max(f.x, f.y), max(f.z, f.w)) < 0.012) { continue; }
    let th = wavePhase(i, b, p, g); let a = amp * f; let s = sin(th) * a * ki; let c = cos(th) * a; let w = meshShare(b, ki, cell); let v = 1.0 - w; let sv = s * v;
    o.big -= vec2f(dot(s * w, kx), dot(s * w, kz)); o.fine -= vec2f(dot(sv, kx), dot(sv, kz)); o.fineVar += 0.5 * dot(a * a, v * v); o.crest += dot(c, vec4f(1.0));
    // the mesh already gathers long waves into crests; do the same for those too short for it
    p += vec2f(dot(sv * ki, kx), dot(sv * ki, kz));
  }
  return o;
}

/** Steepness of the long waves at p, in standard deviations. */
fn crestAt(p: vec2f, g: vec4f) -> f32 { var s = 0.0; for (var b = 0u; b < 6u; b++) { let i = b * W_ROWS; s += dot(cos(wavePhase(i, b, p, g)), waves[i + 3u]); } return s * uniform.seaBreak.y; }

/** Bubbles: a net of threads whose holes open up as the foam gets old. */
fn lace(p: vec2f, dx: vec2f, dy: vec2f) -> f32 {
  let a = textureSampleGrad(seaNoise, seaNoiseSampler, p / 5.3, dx / 5.3, dy / 5.3).a; let b = textureSampleGrad(seaNoise, seaNoiseSampler, p.yx / 1.9 + 0.37, dx.yx / 1.9, dy.yx / 1.9).a; return a * 0.55 + b * 0.45;
}

/** Share of a pixel that is white. Crests run on and leave their foam behind, so look downwind for the crest that made it. */
fn whitecaps(p: vec2f, dx: vec2f, dy: vec2f, calm: f32, gust: f32) -> f32 {
  let W = uniform.seaBreak; if (W.z <= 0.0) { return 0.0; }
  let deep = max(length(dx), length(dy)); let far = smoothstep(4.0, 16.0, deep); let share = W.z * smoothstep(0.45, 1.0, calm) * mix(0.35, 1.0, sat(gust)); if (far >= 1.0) { return share; }
  let d = vec2f(cos(frame.wx1.w), sin(frame.wx1.w)); let g = groups(p, 0.0); let net = lace(p, dx, dy); let rag = textureSampleGrad(seaNoise, seaNoiseSampler, p / 11.0, dx / 11.0, dy / 11.0).y - 0.5;
  let z = max(crestAt(p, g), max(crestAt(p + d * 0.8, g) - 0.18, max(crestAt(p + d * 1.9, g) - 0.5, crestAt(p + d * 3.3, g) - 0.95))) * calm;
  let age = (z + rag * 1.1 + (gust - 1.0) * 0.8 - W.x) / 0.55; return mix(smoothstep(0.0, 0.5, sat(age) - net * 0.62), share, far);
}

/** Froth where the water slaps against a wall; d = metres to it. */
fn wallFroth(p: vec2f, d: f32, dx: vec2f, dy: vec2f) -> f32 {
  let e = uniform.seaBreak.w; if (e <= 0.02 || d > 3.0 || d < -1.5) { return 0.0; } let t = frame.camPos.w;
  let surge = sin(t * 1.9 + p.x * 0.71 + p.y * 0.53) * 0.5 + sin(t * 1.3 - p.x * 0.37 + p.y * 0.91) * 0.5; let net = lace(p + surge * 0.12, dx, dy);
  return smoothstep(0.0, 0.45, sat(1.05 - max(d, 0.0) / (0.25 + e * (1.25 + 0.7 * surge))) - net * 0.75) * sat(e * 2.2);
}

/** Rings from single drops, as a slope. */
fn seaRings(p: vec2f, t: f32, rain: f32) -> vec2f {
  var n = vec2f(0.0);
  for (var l = 0u; l < 3u; l++) {
    let q = p * (2.6 + 0.9 * f32(l)) + f32(l) * 7.7; let c = floor(q); let h = hash2f(c + 31.0 * f32(l)); let a = t * (0.8 + 0.4 * h) + h * 9.0; let ph = fract(a); let k = floor(a);
    if (hash2f(c + 5.0 + k) > rain) { continue; }
    let d2 = q - c - vec2f(0.32 + 0.36 * hash2f(c + 3.0 + k), 0.32 + 0.36 * hash2f(c + 8.0 + k)); let d = length(d2); let r = ph * 0.42;
    n += d2 / max(d, 0.01) * sin((d - r) * 52.0) * exp(-sq((d - r) * 13.0)) * sq(1.0 - ph) * smoothstep(0.32, 0.26, max(abs(d2.x), abs(d2.y)) - 0.18);
  }
  return n;
}
