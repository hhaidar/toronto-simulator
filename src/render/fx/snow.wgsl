// Snowflakes: tumbling clumps up close that drift out of focus, down to single pixels far off.
varying vQ: vec4f;  // along (px), across (px), half length (px), radius (px)
varying vL: vec4f;  // radiance, opacity
varying @interpolate(flat) vS: vec4f;  // softness 0..1, spin (rad), seed, squash
varying vZ: f32;
#ifdef VS
attribute vertex_position: vec3f;
@vertex fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; o.position = vec4f(0.0, 0.0, -1.0, 1.0);
  let id = pcInstanceIndex * FX_BATCH + u32(input.vertex_position.z); let slot = id & 15u;
  let h = hashU2(id, 0x9e1u); let h1 = pcg(h); let h2 = pcg(h1); let h3 = pcg(h2); let h4 = pcg(h3); let h5 = pcg(h4);
  var b = 48.0; var scale = 2.1; if (slot < 1u) { b = 6.0; scale = 1.0; } else if (slot < 5u) { b = 12.0; scale = 1.15; } else if (slot < 10u) { b = 24.0; scale = 1.5; }
  let k = f32(8u + h3 % 9u) / 16.0; let c = boxCentre(b);
  var p = wrapBox(vec3f(uf(h), uf(h1), uf(h2)) * b + vec3f(uniform.fxD.x, -uniform.fxD.y * k, uniform.fxD.z), c, b); let fade = boxFade(p, c, b);
  // flutter: each flake swings on its own; eddies: neighbours swirl together
  let om = TAU * f32(80u + h4 % 180u) / LOOP; let ph = TAU * vec3f(uf(h4), uf(h5), uf(pcg(h5))); let tt = uniform.fxA.x; let sway = 0.05 + 0.13 * uf(h5);
  p += vec3f(sin(om * tt + ph.x), 0.35 * sin(2.0 * om * tt + ph.y), cos(om * tt + ph.z)) * sway;
  let nuv = (p.xz - uniform.fxD.xz * 0.6) / 38.4 + vec2f(p.y / 23.0, tt * 8.0 / LOOP);
  let e1 = textureSampleLevel(noiseTex, noiseTexSampler, nuv, 2.5); let e2 = textureSampleLevel(noiseTex, noiseTexSampler, nuv.yx + vec2f(0.37, 0.61), 2.5);
  p += (vec3f(e1.r, e2.a, e2.r) - 0.5) * vec3f(2.0, 1.1, 2.0) * uniform.fxE.x;
  if (p.y < groundAt(p.xz) || roofed(p)) { return o; }
  let to = frame.camPos.xyz - p; let dist = length(to); let v = to / dist;
  let swing = vec3f(cos(om * tt + ph.x), 0.0, -sin(om * tt + ph.z)) * sway * om;
  let half_ = (vec3f(uniform.fxWind.z, -uniform.fxCamV.w * k, uniform.fxWind.w) + swing - uniform.fxCamV.xyz) * uniform.fxE.y * 0.5;
  let ca = frame.viewProjU * onLand(p - half_); let ce = frame.viewProjU * onLand(p + half_); if (min(ca.w, ce.w) < 0.12) { return o; }
  let w = 0.5 * (ca.w + ce.w); let pa = toPx(ca); let pe = toPx(ce); let mid = 0.5 * (pa + pe);
  if (any(mid < vec2f(-60.0)) || any(mid > frame.res.xy + 60.0) || w > sceneZ(mid) + 0.15) { return o; }
  let gale = uniform.fxB.z; let u = uf(pcg(h4 ^ h)); let r = mix(0.0021, 0.0058, u * u) * scale * mix(1.0, 0.72, gale);
  let px = r * focal() / w; let blur = uniform.fxA.z * max(1.0 / w - 0.25, 0.0); let rad = max(length(vec2f(px, blur)), 0.85);
  let d = pe - pa; let len = length(d); let dir = select(vec2f(1.0, 0.0), d / max(len, 1e-4), len > 0.5); let nrm = vec2f(-dir.y, dir.x);
  let gust = mix(1.0, 0.25 + 1.5 * smoothstep(0.2, 0.85, e1.r), gale);
  let alpha = min(1.15 * pow(min(px / rad, 1.0), 1.15), 1.0) * sqrt(rad / (rad + 0.4 * len)) * fade * smoothstep(0.18, 0.5, dist) * gust; if (alpha < 0.012) { return o; }
  let q = input.vertex_position.xy; let ext = rad * 1.45; let end = select(pa, pe, q.x > 0.0); let cw = select(ca.w, ce.w, q.x > 0.0);
  let s = end + dir * q.x * ext + nrm * q.y * ext; let ndc = (s * frame.res.zw - 0.5) * vec2f(2.0, -2.0);
  o.position = vec4f(ndc * cw, 0.5 * cw, cw); o.vZ = cw;
  // plates flash as they turn face-on to the light
  let spin = om * 1.7 * tt + ph.y; let glint = pow(abs(sin(spin * 1.3 + ph.x)), 24.0);
  o.vQ = vec4f(q.x * (0.5 * len + ext), q.y * ext, 0.5 * len, rad); o.vS = vec4f(sat(blur / max(px, 0.3) * 0.7), spin, uf(h5) * 6.28, 0.62 + 0.38 * abs(sin(spin * 0.7 + ph.z)));
  o.vL = vec4f(airLight(p, v, 0.5, 0.45) * (1.05 + 0.9 * glint), alpha); return o;
}
#else
@fragment fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var o: FragmentOutput; let R = vQ.w; let q = vec2f(sign(vQ.x) * max(abs(vQ.x) - vQ.z, 0.0), vQ.y) / R; let r = length(q); var a: f32;
  if (R < 2.4) { a = exp(-1.6 * r * r) * smoothstep(1.45, 1.0, r); } else {
    // a loose aggregate of crystals: lobed, uneven, soft at the edge; it melts into a plain disc of light as it leaves focus
    let c = cos(vS.y); let s = sin(vS.y); let e = vec2f(q.x * c - q.y * s, (q.x * s + q.y * c) / vS.w); let er = length(e); let an = atan2(e.y, e.x);
    let lobes = 0.70 + 0.15 * cos(an * 3.0 + vS.z) + 0.09 * cos(an * 5.0 - vS.z * 2.3) + 0.06 * cos(an * 8.0 + vS.z * 4.1);
    let fluff = 0.72 + 0.42 * vnoise(e * 4.5 + vS.z * 9.0); let clump = smoothstep(lobes, lobes * 0.35, er) * fluff;
    let disc = smoothstep(1.3, 0.5, r) * 0.9; a = mix(clump, disc, vS.x);
  }
  let lon = abs(vQ.x) / (vQ.z + R); a *= mix(1.0, 1.0 - 0.85 * lon * lon, sat(vQ.z / R - 0.5)); // streaks thin out towards their ends
  a = min(a * vL.a, 1.0) * smoothstep(-0.03, 0.12, sceneZ(pcPosition.xy) - vZ); o.color = vec4f(vL.rgb * a, a); return o;
}
#endif
