/**
 * Cut stone, see src/models/landmarks/stone.ts: blocks, joints and weather, worked out from the place on the building. `n0` = the normal of the surface in the world, with the grain of the
 * stone already in it; `g0` = without; fp = size of a pixel on it in metres. What is finer than a pixel fades into its mean, so that nothing crawls.
 */
fn ashlar(s0: Surf, k: u32, w: vec3f, I: Inst, n0: vec3f, g0: vec3f, fp: f32) -> Surf {
  let K = STONES[k]; var s = s0; let c = cos(I.yaw); let sn = sin(I.yaw); let r = w - I.pos;
  let p = vec3f(c * r.x - sn * r.z, r.y, sn * r.x + c * r.z); let g = vec3f(c * g0.x - sn * g0.z, g0.y, sn * g0.x + c * g0.z);
  let flat_ = abs(g.y) > 0.8; let bent = normalize(g.xz + vec2f(1e-5, 0.0)); let turn = round(atan2(bent.y, bent.x) * 2.5464791) / 2.5464791; let side = select(bent, vec2f(cos(turn), sin(turn)), K.rough > 0.0); /* round a turret the courses go in short straight pieces */ let along = vec2f(side.y, -side.x); let own = bitcast<u32>(i32(round(I.pos.x * 8.0))) ^ (bitcast<u32>(i32(round(I.pos.z * 8.0))) << 12u);
  var q = vec2f(dot(p.xz, along), p.y - K.lift); if (K.kind == 1u) { q.x = atan2(p.x, -p.z) * 0.8; } if (flat_) { q = p.xz; }
  // ---- which block, and how far to its edges
  if (K.kind == 4u) { q = vec2f(q.x + q.y, q.y - q.x) * 0.7071; }
  let row = select(floor(q.y / K.high), 0.0, K.kind == 2u); let stagger = select((0.5 * f32(i32(row) & 1) + 0.22 * hash1(bitcast<u32>(i32(row)), 3u)), 0.0, K.kind == 2u);
  let x = q.x / K.len + stagger; let y = q.y / K.high; let col = select(floor(x), 0.0, K.kind == 1u); let fx = x - floor(x); let fy = y - floor(y);
  let on = !flat_ || K.kind == 3u; var e = vec2f(select(min(fx, 1.0 - fx) * K.len, 9.0, K.kind == 1u || !on), select(min(fy, 1.0 - fy) * K.high, 9.0, K.kind == 2u || !on));
  var id = hashU3(bitcast<u32>(i32(row)), bitcast<u32>(i32(col)), own + u32(i32(round(side.x * 2.0) * 3.0 + round(side.y * 2.0) + 9.0)) * u32(!flat_ && K.kind != 1u));
  if (K.kind == 4u) { // two squares side by side, then two one above the other
    let z = q / K.high; let i = vec2i(floor(z)); let f = z - floor(z); let m = ((i.x - i.y) % 4 + 4) % 4; let lies = m < 2; let o = select(vec2i(i.x, i.y - (3 - m)), vec2i(i.x - m, i.y), lies);
    let long = select(f.y + f32(3 - m), f.x + f32(m), lies); let cross_ = select(f.x, f.y, lies); let d = vec2f(min(long, 2.0 - long), min(cross_, 1.0 - cross_)) * K.high; e = select(d.yx, d, lies); id = hashU3(bitcast<u32>(o.x), bitcast<u32>(o.y), own + u32(lies));
  }
  // ---- its tone
  let a = hash1(id, 1u) - 0.5; let b = hash1(id, 2u) - 0.5; let odd = select(1.0, 0.87, hash1(id, 4u) > 0.93 && K.kind != 1u); let whole = smoothstep(0.6, 0.15, fp / min(K.len, min(K.high, 1.2)));
  let cloud = fbm2(q * vec2f(0.7, 0.9) + vec2f(f32(id & 255u), 3.0) * select(0.0, 0.37, K.kind != 1u)) - 0.5; let grain = (vnoise(q * vec2f(9.0, 23.0)) - 0.5) * smoothstep(0.06, 0.01, fp);
  s.albedo *= mix(1.0, (1.0 + 2.0 * K.tone * a) * odd, whole) * (1.0 + 0.2 * cloud + 0.07 * grain) * (vec3f(1.0) + vec3f(0.035, 0.0, -0.055) * b * 2.0 * whole);
  if (K.hue > 0.0) { s.albedo *= mix(vec3f(0.92), select(select(vec3f(1.17, 1.165, 1.145), vec3f(0.89, 0.9, 0.89), b > 0.02), vec3f(0.76, 0.73, 0.765), b > 0.27), K.hue * whole); }
  // ---- its joints: a groove with rounded, here and there chipped edges
  let chip = 1.0 + 1.3 * smoothstep(0.62, 0.9, vnoise(q * 17.0)); let gap = K.gap * chip; let near_ = min(e.x, e.y); let wide = max(gap, 0.55 * fp); let line = (1.0 - smoothstep(wide * 0.6, wide * 1.35, near_)) * min(1.0, gap / wide);
  s.albedo *= 1.0 - 0.52 * line; s.ao *= 1.0 - 0.45 * line; var n = n0;
  if (fp < 0.012 && near_ < 0.03 && K.kind != 4u) {
    let t = (1.0 - smoothstep(gap, gap + 0.013 * chip, near_)) * smoothstep(0.012, 0.004, fp); let T = select(vec3f(c * along.x + sn * along.y, 0.0, -sn * along.x + c * along.y), vec3f(c, 0.0, -sn), flat_); let U = select(vec3f(0.0, 1.0, 0.0), vec3f(sn, 0.0, c), flat_);
    if (e.x < e.y) { n = normalize(n + T * select(0.6, -0.6, fx < 0.5) * t); } else { n = normalize(n + U * select(0.6, -0.6, fy < 0.5) * t); }
  }
  // ---- rock-faced: every block swells out from its margin, in a few coarse facets left by the chisel
  if (K.rough > 0.0 && !flat_ && fp < 0.09) {
    let A = vec3f(c * along.x + sn * along.y, 0.0, -sn * along.x + c * along.y); let near2 = smoothstep(0.09, 0.02, fp) * K.rough; let o = vec2f(f32(id & 63u), f32((id >> 6u) & 63u)) * 1.37;
    let h = vec2f(0.035 + fp, 0.0); let m = q * vec2f(5.2, 7.4) + o; let lump = vec2f(vnoise(m + h.xy * 5.2) - vnoise(m - h.xy * 5.2), vnoise(m + h.yx * 7.4) - vnoise(m - h.yx * 7.4));
    let mid = (vec2f(fx, fy) - 0.5) * 2.0; let swell = mid * mid * mid * vec2f(0.34, 0.5);
    let fine = vec2f(vnoise(q * 31.0 + vec2f(0.4, 0.0)) - vnoise(q * 31.0 - vec2f(0.4, 0.0)), vnoise(q * 31.0 + vec2f(0.0, 0.4)) - vnoise(q * 31.0 - vec2f(0.0, 0.4))) * smoothstep(0.014, 0.004, fp); let d = (swell - lump * 0.4 - fine * 0.3) * near2; n = normalize(n + A * d.x + vec3f(0.0, d.y, 0.0)); s.albedo *= 1.0 + 0.16 * (vnoise(q * vec2f(11.0, 15.0) + o) - 0.5) * near2;
  }
  // ---- weather
  if (!flat_ && K.soot > 0.0) {
    var run = 0.0; for (var i = 0u; i < 4u; i++) { let d = K.ledge[i] - p.y; if (d < -0.02 || d > 3.4) { continue; }
      let broad = vnoise(vec2f(q.x * 1.7 + f32(i) * 9.1, p.y * 0.16)); let fine = 0.6 * vnoise(vec2f(q.x * 4.1 + 0.7 * p.y * (broad - 0.5), p.y * 0.42 + f32(i) * 3.7)) + 0.4 * vnoise(vec2f(q.x * 13.0, p.y * 0.9 + f32(i) * 5.1)); run = max(run, exp(-max(d, 0.0) / (0.16 + 1.5 * broad * broad)) * smoothstep(0.22, 0.78, 0.5 * broad + 0.5 * fine)); }
    s.albedo *= mix(vec3f(1.0), vec3f(0.3, 0.285, 0.265), K.soot * run); s.rough = mix(s.rough, 0.95, 0.5 * run);
  }
  if (flat_ && g.y > 0.0 && K.kind < 3u) { s.albedo *= mix(vec3f(1.0), vec3f(0.5, 0.49, 0.45), K.soot * (0.45 + 0.55 * vnoise(p.xz * 2.1))); }
  if (K.feet > 0.0 && p.y < 2.4) {
    let wave = vnoise(vec2f(q.x * 1.1, 4.0)) * 0.8 + vnoise(vec2f(q.x * 4.7, p.y * 2.0)) * 0.3; let low = K.feet * smoothstep(1.5, 0.1, p.y - 0.55 * wave); s.albedo *= mix(vec3f(1.0), vec3f(0.6, 0.545, 0.49), low * (0.55 + 0.45 * vnoise(q * 3.1)));
    let tide = K.feet * smoothstep(0.16, 0.0, abs(p.y - 0.3 - 0.42 * wave)) * smoothstep(0.35, 0.75, vnoise(q * vec2f(6.0, 11.0))); s.albedo = mix(s.albedo, vec3f(0.42, 0.39, 0.35), 0.13 * tide);
  }
  s.n = n; return s;
}
