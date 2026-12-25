// Where drops land: a crown of thrown droplets, on the ground and on anything that faces up (cars, benches, awnings).
// The spreading rings in puddles belong to the ground shader, which reflects the street in them.
varying vP: vec4f;  // position in the plane of the splash (m), age (s), life fraction
varying vL: vec4f;  // radiance, opacity
varying @interpolate(flat) vS: vec4f;  // half size (m), droplet radius (m), seed, 1 = too far to resolve
#ifdef VS
attribute vertex_position: vec3f;
@vertex fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; o.position = vec4f(0.0, 0.0, -1.0, 1.0);
  let id = pcInstanceIndex * FX_BATCH + u32(input.vertex_position.z);
  // every site lands a new drop n times per loop, each time somewhere else
  let h = hashU2(id, 0xa17u); let n = 900u + h % 900u; let phase = uniform.fxA.x * f32(n) / LOOP + uf(pcg(h));
  let turn = u32(floor(phase)) % n; let age = fract(phase) * LOOP / f32(n); let life = 0.2; if (age > life) { return o; }
  let b = select(11.0, 44.0, (id & 3u) > 1u); let k = hashU3(id, turn, 0x33u); let k1 = pcg(k); let k2 = pcg(k1);
  let cen = frame.camPos.xz + normalize(frame.camFwd.xz + vec2f(1e-4)) * b * 0.42;
  let xz = cen + (fract((vec2f(uf(k), uf(k1)) * b - cen) / b + 0.5) - 0.5) * b;
  let y = groundAt(xz); if (y > frame.camPos.y - 0.2) { return o; }
  let c0 = frame.viewProjU * onLand(vec3f(xz.x, y, xz.y)); if (c0.w < 0.4) { return o; }
  let s0 = toPx(c0); if (any(s0 < vec2f(1.0)) || any(s0 > frame.res.xy - 2.0)) { return o; }
  // land on the surface that is really drawn there, if it faces up
  let p = sceneP(s0); if (p.y < y - 0.3 || p.y > y + 2.8 || roofed(p)) { return o; } let hard = p.y > y + 0.25;
  if (abs(p.y - y) > 0.03 + 0.004 * distance(p, frame.camPos.xyz)) { // (a tyre and a sill stand upright below 25 cm too)
    let f = normalize(cross(sceneP(s0 + vec2f(0.0, 1.0)) - p, sceneP(s0 + vec2f(1.0, 0.0)) - p)); if (abs(f.y) < 0.7) { return o; }
  }
  let to = frame.camPos.xyz - p; let dist = length(to); let v = to / dist; let ppm = focal() / dist; let t = age / life;
  let e = abs(xz - cen) / b; let size = uf(k2); let q = input.vertex_position.xy;
  var s = select(mix(0.035, 0.085, size * size), mix(0.006, 0.013, size * size), hard); // a thin film on paint and glass throws up next to nothing
  let minPx = 1.3 / ppm; let far_ = s < minPx * 2.6; if (far_) { s = max(minPx, s * 0.5); }
  let w = p + frame.camRight.xyz * q.x * s + vec3f(0.0, (q.y + 0.9) * s, 0.0); let c = frame.viewProjU * onLand(w);
  let rd = max(0.0011, 0.62 / ppm); let alpha = smoothstep(0.5, 0.36, max(e.x, e.y)) * select(0.48 * pow(min(0.0013 / rd, 1.0), 0.75), 0.15 * sq(1.0 - t), far_);
  o.position = vec4f(c.xy, 0.5 * c.w, c.w); o.vP = vec4f(q.x * s, (q.y + 0.9) * s, age, t); o.vS = vec4f(s, rd, uf(pcg(k2)), select(0.0, 1.0, far_));
  o.vL = vec4f(airLight(p + vec3f(0.0, 0.1, 0.0), v, 0.45, 0.094), alpha); return o;
}
#else
@fragment fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var o: FragmentOutput; var a = 0.0; let t = vP.z; let rd = vS.y;
  if (vS.w > 0.5) { let d = vP.xy / vS.x - vec2f(0.0, 0.9); a = exp(-2.4 * dot(d, d)); } else {
    let V = sqrt(19.6 * vS.x * 1.3); // speed that throws a droplet to the top of the sprite
    for (var i = 0; i < 7; i++) {
      let s1 = fract(vS.z * 17.3 + f32(i) * 0.618); let s2 = fract(vS.z * 41.7 + f32(i) * 0.381); let u = vec2f(cos((f32(i) + s1) * 0.8976) * (0.18 + 0.3 * s2), 0.45 + 0.5 * s1) * V;
      let t0 = max(t - 0.011, 0.0); let a1 = u * t - vec2f(0.0, 4.9 * t * t); if (a1.y < 0.0) { continue; } let a0 = u * t0 - vec2f(0.0, 4.9 * t0 * t0);
      let ba = a1 - a0; let pa = vP.xy - a0; let d = pa - ba * sat(dot(pa, ba) / max(dot(ba, ba), 1e-9)); let r = rd * (0.75 + 0.5 * s2); a += exp(-dot(d, d) / (r * r)) * (0.45 + 0.55 * s2);
    }
    let sheet = vS.x * 0.55 * smoothstep(0.0, 0.03, t); let up = sat(vP.y / max(sheet, 1e-4)); let wid = vS.x * (0.10 + 5.0 * t * (0.4 + up)); // thin cone of water right at the impact
    a += 0.55 * exp(-sq(vP.x / wid)) * (1.0 - up) * smoothstep(0.075, 0.015, t);
  }
  a = min(a, 1.0) * vL.a; o.color = vec4f(vL.rgb * a, a * 0.8); return o;
}
#endif
