// Steam from manholes and vents: one box per plume, marched through a leaning cone of noise that rides up with the air.
var<storage, read> vents: array<vec4f>;
varying @interpolate(flat) vBase: vec4f;  // vent, strength
varying @interpolate(flat) vSeed: vec4f;  // noise offsets, height (m), drag of the wind on the rise
varying vL: vec3f;  // radiance
const PLUME_T: f32 = 3.4; // seconds until the last wisp is gone
fn plumeAge(h: f32, k: f32) -> f32 { return pow(max(h, 0.0) * k / 1.2, 1.25); }
fn plumeShift(age: f32) -> vec2f { return uniform.fxWind.zw * age * 0.62 * age / (age + 0.7); }
fn plumeRadius(age: f32) -> f32 { return 0.29 + 0.36 * pow(age, 0.85); }
#ifdef VS
attribute vertex_position: vec3f;
@vertex fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; o.position = vec4f(0.0, 0.0, -1.0, 1.0);
  let id = pcInstanceIndex * FX_BATCH + u32(input.vertex_position.z); if (id >= FX_VENTS) { return o; }
  let vent = vents[id]; if (vent.w <= 0.0) { return o; }
  let k = 1.0 + 0.11 * length(uniform.fxWind.zw); let H = 1.2 * pow(PLUME_T, 0.8) / k; let top = vent.xyz + vec3f(plumeShift(PLUME_T).x, H, plumeShift(PLUME_T).y);
  let mid = mix(vent.xyz, top, 0.5); let to = frame.camPos.xyz - mid; let dist = length(to);
  let fade = smoothstep(130.0, 80.0, dist) * smoothstep(0.6, 2.4, length(frame.camPos.xz - vent.xz)); if (fade < 0.01) { return o; }
  let axis = normalize(top - vent.xyz); let side = normalize(cross(axis, to / dist)); let q = input.vertex_position.xy; let r = plumeRadius(PLUME_T) * 1.15 + 0.25;
  let w = select(vent.xyz - axis * 0.45, top + axis * r * 0.7, q.y > 0.0) + side * q.x * r; let c = frame.viewProjU * onLand(w);
  let h = hashU2(bitcast<u32>(vent.x), bitcast<u32>(vent.z));
  o.position = vec4f(c.xy, 0.5 * c.w, c.w); o.vBase = vec4f(vent.xyz, fade * select(uniform.fxB.w, max(uniform.fxB.w, 0.13), vent.w > 1.5) * (0.65 + 0.35 * uf(h))); o.vSeed = vec4f(uf(pcg(h)), uf(pcg(h + 1u)), H, k);
  let at = vent.xyz + vec3f(0.0, select(0.4, H * 0.8, q.y > 0.0), 0.0); o.vL = airLight(at, normalize(frame.camPos.xyz - at), 0.3, 0.5); return o;
}
#else
fn tapN(uv: vec2f) -> vec4f { return textureSampleLevel(noiseTex, noiseTexSampler, uv, 0.5); }
@fragment fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var o: FragmentOutput; let ro = frame.eye.xyz - onLand(vBase.xyz).xyz; let rd = viewRay(pcPosition.xy); let zEnd = sceneZ(pcPosition.xy); let hz = max(length(rd.xz), 0.12); let k = vSeed.w;
  // where does the ray pass closest to the leaning axis?
  var h = clamp(vSeed.z * 0.4, 0.0, vSeed.z); var tc = 0.0;
  for (var i = 0; i < 3; i++) { tc = dot(plumeShift(plumeAge(h, k)) - ro.xz, rd.xz) / (hz * hz); h = clamp(ro.y + rd.y * tc, 0.0, vSeed.z); }
  let R = plumeRadius(plumeAge(h, k)) * 1.25 / hz; let t0 = max(tc - R, 0.1); let t1 = min(tc + R, zEnd); if (t1 <= t0) { o.color = vec4f(0.0); return o; }
  let N = 11; let dt = (2.0 * R) / f32(N); var T = 1.0; var c = 0.0; let flow = uniform.fxA.x * 152.0 / LOOP;
  for (var i = 0; i < N; i++) {
    let t = tc - R + (f32(i) + 0.5) * dt; if (t < 0.1 || t > zEnd) { continue; } let p = ro + rd * t; if (p.y < 0.0 || p.y > vSeed.z) { continue; }
    let age = plumeAge(p.y, k); let q = (p.xz - plumeShift(age)) / plumeRadius(age); let g = exp(-1.7 * dot(q, q)); if (g < 0.02) { continue; }
    // the pattern rides up with the air; each layer is tilted a different way so that nothing lines up along the view ray
    let life = age / PLUME_T; let v = age * 0.30 - flow; let u = q * (1.0 + 0.4 * age); let puff = tapN(vec2f(vSeed.x * 7.0, v * 0.25)).r;
    let n1 = tapN(vec2f(u.x * 0.15 + u.y * 0.07 + vSeed.x, v + q.y * 0.11 - q.x * 0.05)); let n2 = tapN(vec2f(u.y * 0.15 - u.x * 0.06 + vSeed.y, v + 0.31 + q.x * 0.13));
    let n3 = tapN(vec2f(u.x * 0.33 - u.y * 0.12 + n1.r * 0.3 + vSeed.y, v * 2.0 + q.y * 0.24 + n2.r * 0.3)); let body = n1.b * 0.40 + n2.b * 0.34 + n3.b * 0.26;
    let d = sat((g * 0.95 + body * 1.5 - 1.02 - 0.32 * life + 0.35 * (puff - 0.5)) * 1.9) * pow(1.0 - life, 1.6) * smoothstep(-0.04, 0.75, p.y);
    let a = 1.0 - exp(-d * vBase.w * 2.7 * dt * hz / (0.30 + 0.70 * plumeRadius(age))); c += T * a * (0.70 + 0.55 * n1.r * n2.r + 0.12 * p.y); T *= 1.0 - a;
  }
  o.color = vec4f(vL * c, 1.0 - T); return o;
}
#endif
