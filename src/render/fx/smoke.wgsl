// Tobacco and vapour: a thread that climbs from the tip and curls, the breath that follows a drag, the glowing end, a few specks of ash.
// The thread hangs together because every knot is where the tip was k * FX_SMOKE_STEP seconds ago, moved on by warmth, wind and a curl that it keeps.
var<storage, read> smokers: array<vec4f>; // per smoker FX_SMOKE_ROW: mouth, seconds since the breath | direction of it, vapour 0/1 (2: no tobacco, a wide veil over a grill; 3: steam that billows out of a broken radiator), glow | where ash fell from, seconds since | seed, side smoke 0..1 | knots
varying @interpolate(flat) vKind: vec4f; // 0 thread, 1 breath, 2 glow, 3 ash; seed; opacity; age of a breath
varying vQ: vec3f;                       // across -1..1, along (thread: seconds since it left the tip, breath: -1..1), distance along the view axis
varying @interpolate(flat) vL: vec3f;    // radiance
const HEAD: u32 = 4u; const LIFE: f32 = 1.65; const THREAD: u32 = 26u;
fn tip(at: u32, k: i32) -> vec3f { return smokers[at + HEAD + u32(clamp(k, 0, i32(FX_SMOKE_ROW - HEAD) - 1))].xyz; }
/** The thread after `a` seconds: a smooth line through the knots, moved on. The curl belongs to the moment when it left the tip, and grows. */
fn thread(at: u32, a: f32, seed: f32) -> vec3f {
  let s = max(a, 0.0) / FX_SMOKE_STEP; let k = i32(floor(s)); let u = s - floor(s); let p0 = tip(at, k - 1); let p1 = tip(at, k); let p2 = tip(at, k + 1); let p3 = tip(at, k + 2);
  let p = 0.5 * (2.0 * p1 + (p2 - p0) * u + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * u * u + (3.0 * p1 - p0 - 3.0 * p2 + p3) * u * u * u); let t = uniform.fxA.x - a;
  let c = (0.050 * a * a + 0.004 * a) * vec2f(sin(4.1 * t + seed * 40.0) + 0.55 * sin(7.3 * t + seed * 91.0), cos(3.6 * t + seed * 63.0) + 0.55 * sin(8.1 * t + seed * 17.0));
  return p + vec3f(c.x, 0.42 * a - 0.04 * a * a + 0.012 * a * sin(5.7 * t + seed * 23.0), c.y) + vec3f(uniform.fxWind.z, 0.0, uniform.fxWind.w) * 0.34 * a * a / (a + 0.5);
}
#ifdef VS
attribute vertex_position: vec3f;
@vertex fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; o.position = vec4f(0.0, 0.0, -1.0, 1.0); let id = pcInstanceIndex * FX_BATCH + u32(input.vertex_position.z); let q = id % FX_SMOKE_QUADS; let at = id / FX_SMOKE_QUADS * FX_SMOKE_ROW;
  if (id / FX_SMOKE_QUADS >= FX_SMOKERS || smokers[at + 3u].z <= 0.0) { return o; }
  let e = input.vertex_position.xy; let how = smokers[at + 1u]; let seed = smokers[at + 3u].x; let near = smokers[at + 3u].z; let px = focal(); var p = vec3f(0.0);
  if (q < THREAD && how.z > 2.5) { // puffs that swell as they climb, one behind the other for ever
    let life = 512.0 / 220.0; let j = f32(q); let u = fract(uniform.fxA.x / life + j / f32(THREAD) + seed); let a = u * life; let h1 = fract(seed * 7.3 + j * 0.618); let h2 = fract(seed * 3.1 + j * 0.414);
    let c = thread(at, a, fract(seed + j * 0.07)) + vec3f(h1 - 0.5, 0.0, h2 - 0.5) * (0.30 + 0.42 * a) + vec3f(0.0, 0.16 * a, 0.0); let r = (0.07 + 0.30 * pow(a, 0.8)) * (0.75 + 0.5 * h2);
    let dist = distance(c, frame.camPos.xyz); p = c + (frame.camRight.xyz * e.x + frame.camUp.xyz * e.y) * r; let some = smokers[at + 3u].y; // (weak steam: fewer puffs, and thinner ones)
    o.vKind = vec4f(1.0, seed + j * 0.23, near * (0.05 + 0.10 * some) * step(h1, 0.35 + 0.65 * some) * smoothstep(0.0, 0.12, u) * pow(1.0 - u, 1.3) * smoothstep(0.25, 0.9, dist), a); o.vQ = vec3f(e, 1.0);
  } else if (q < THREAD) {
    let a = LIFE * pow(f32(q + select(0u, 1u, e.y > 0.0)) / f32(THREAD), 1.2); let c = thread(at, a, seed); let dist = max(distance(c, frame.camPos.xyz), 0.2);
    let w = select(0.0016 + 0.026 * pow(a, 1.35), 0.03 + 0.075 * pow(a, 0.9), how.z > 1.5); let wide = max(w, 0.8 * dist / px); let side = normalize(cross(thread(at, a + 0.03, seed) - thread(at, a - 0.03, seed), frame.camPos.xyz - c) + vec3f(1e-6));
    p = c + side * e.x * wide; o.vKind = vec4f(0.0, seed, near * smokers[at + 3u].y, select(0.0, 1.0, how.z > 1.5)); o.vQ = vec3f(e.x, a, w / wide);
  } else if (q < FX_SMOKE_QUADS - 4u) { // the breath, in puffs one after the other
    let vape = how.z; let j = f32(q - THREAD); let b = smokers[at].w - j * 0.17; let life = 2.1 + 1.5 * vape; if (smokers[at].w < 0.0 || b <= 0.0 || b >= life) { return o; }
    let r = mix(0.022 + 0.105 * pow(b, 0.72), 0.04 + 0.19 * pow(b, 0.7), vape) * (0.85 + 0.3 * fract(seed * 7.0 + j * 0.37)); let far = (0.52 + 0.2 * vape) * (1.0 - exp(-1.7 * b)) * (1.0 - 0.09 * j);
    let c = smokers[at].xyz + vec3f(how.x, 0.0, how.y) * far + vec3f(uniform.fxWind.z, 0.0, uniform.fxWind.w) * 0.42 * b * b / (b + 0.6) + vec3f(0.0, 0.10 * b - 0.05 * far, 0.0);
    p = c + (frame.camRight.xyz * e.x + frame.camUp.xyz * e.y) * r; o.vKind = vec4f(1.0, seed + j * 0.23, near * mix(0.34 * exp(-1.55 * b), 0.62 * exp(-1.05 * b), vape) * smoothstep(0.0, 0.1, b) * smoothstep(life, life * 0.6, b), b); o.vQ = vec3f(e, 1.0);
  } else if (q == FX_SMOKE_QUADS - 4u) { // the glowing end
    if (how.w <= 0.0) { return o; } let c = smokers[at + HEAD].xyz; let w = 0.0052; let wide = max(w, 1.1 * distance(c, frame.camPos.xyz) / px);
    p = c + (frame.camRight.xyz * e.x + frame.camUp.xyz * e.y) * wide; o.vKind = vec4f(2.0, seed, near * how.w * (w * w) / (wide * wide), 0.0); o.vQ = vec3f(e, 1.0);
  } else { // ash
    let j = f32(q - (FX_SMOKE_QUADS - 3u)); let b = smokers[at + 2u].w - j * 0.05; if (smokers[at + 2u].w < 0.0 || b <= 0.0 || b > 0.62) { return o; }
    let c = smokers[at + 2u].xyz + vec3f(0.10 * (fract(seed * 9.0 + j * 0.61) - 0.5), -1.6 * b * b - 0.25 * b, 0.10 * (fract(seed * 5.0 + j * 0.37) - 0.5)) * vec3f(b * 4.0, 1.0, b * 4.0); let w = 0.0022; let wide = max(w, 0.7 * distance(c, frame.camPos.xyz) / px);
    p = c + (frame.camRight.xyz * e.x + frame.camUp.xyz * e.y) * wide; o.vKind = vec4f(3.0, seed, near * 0.9 * (w * w) / (wide * wide) * smoothstep(0.62, 0.45, b), 0.0); o.vQ = vec3f(e, 1.0);
  }
  if (o.vKind.z < 0.004) { return o; }
  let c = frame.viewProjU * onLand(p); if (c.w < 0.06) { return o; } o.position = vec4f(c.xy, 0.5 * c.w, c.w); o.vQ.z = o.vQ.z; o.vL = airLight(p, normalize(frame.camPos.xyz - p), 0.35, 0.55); return o;
}
#else
@fragment fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var o: FragmentOutput; o.color = vec4f(0.0); let d = 1.0 / pcPosition.w; let room = sceneZ(pcPosition.xy) - d; if (room < -0.01) { return o; } let kind = vKind.x; let q = vQ.xy;
  if (kind < 0.5) {
    let a = q.y / LIFE; let n = textureSampleLevel(noiseTex, noiseTexSampler, vec2f(vKind.y * 3.0 + q.x * 0.035, (uniform.fxA.x * 16.0 / LOOP * 8.0 - q.y * 0.25)), 0.0).r; // denser and thinner stretches climb with it
    if (vKind.w > 0.5) { let soft = 1.0 - q.x * q.x; let x = clamp(vKind.z * soft * soft * smoothstep(0.0, 0.16, a) * pow(1.0 - a, 1.1) * (0.09 + 0.42 * smoothstep(0.2, 0.85, n)), 0.0, 1.0); o.color = vec4f(vL * x, x); return o; } // over a grill: torn, thin at the edges, nothing right above the plate
    let rim = exp(-3.6 * q.x * q.x) * (0.6 + 0.6 * smoothstep(0.05, 0.7, abs(q.x))) * (1.0 - smoothstep(0.8, 1.0, abs(q.x))); let x = clamp(vKind.z * vQ.z * rim * mix(0.72, 0.32, smoothstep(0.0, 0.45, a)) * pow(1.0 - a, 1.2) * (0.35 + 1.3 * n), 0.0, 1.0); o.color = vec4f(vL * x, x); return o;
  }
  let r = length(q); if (r >= 1.0) { return o; }
  if (kind < 1.5) {
    let s = vKind.y * 6.28; let u = mat2x2f(cos(s), sin(s), -sin(s), cos(s)) * q; let n = textureSampleLevel(noiseTex, noiseTexSampler, u * 0.09 + vec2f(vKind.y * 1.7, vKind.w * 0.05), 0.0); let m = n.b * 0.65 + n.r * 0.35;
    let x = clamp(vKind.z * smoothstep(0.0, 1.0, (1.0 - r) * 1.35 + (m - 0.5) * 2.1) * (1.0 - r * r) * smoothstep(-0.01, 0.12, room), 0.0, 1.0); o.color = vec4f(vL * x, x); return o; // (no hard line where it meets something)
  }
  if (kind < 2.5) { o.color = vec4f(vec3f(1.0, 0.20, 0.035) * vKind.z * (1.0 - r * r), 0.0); return o; }
  let x = vKind.z * (1.0 - r * r); o.color = vec4f(vL * 0.6 * x, x); return o;
}
#endif
