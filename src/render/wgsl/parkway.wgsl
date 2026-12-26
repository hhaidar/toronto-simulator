// ---- the surface of the parkway, after photographs from its bridges --------------------------------------------------
// It is paved in strips a lane wide, by machine and without a single trench in it. So it is an even grey; what ages it are the seams between the strips, which open and are poured full of tar beside the
// painted lines, and long cracks that wander across. Lanes that were milled and laid again are a tone darker, with straight edges. `age` comes with the stretch of road (ageOf in src/world/viaduct-lines.ts).
/** x = tar in seams and cracks, y = cracks that are open and full of pale dust. fs, ft = size of the pixel across the road and along it: seen by a driver it is long and narrow. */
fn sealedAt(r: RoadAt, l: vec2f, age: f32, fs: f32, ft: f32) -> vec2f {
  var c = vec2f(0.0); let id = r.seg & 0xffffu; let u = r.t; let tarry = smoothstep(0.36, 0.62, age);
  if (l.y > 0.0) { // two along every lane: the seam beside the painted line, straight, and a crack under the wheels or between them, which jumps about
    let v = r.s + r.half_; let jag = (vnoise(vec2f(u * 0.33, 3.0 + floor(v / l.y) * 7.3)) - 0.5) * 0.62 + (vnoise(vec2f(u * 1.15, 40.0 + floor(v / l.y) * 3.1)) - 0.5) * 0.34 + (vnoise(vec2f(u * 3.7, 9.0)) - 0.5) * 0.10;
    for (var i = 0u; i < 2u; i++) {
      let k = select(floor(v / l.y + 0.5), floor(v / l.y) + 0.5, i == 1u); let far_ = select(34.0, 15.0, i == 1u); let y = u / far_ + 0.31 * k; let n = floor(y); let h = hashU3(u32(i32(n) + 4096), u32(i32(k * 2.0) + 16), id + i); let q = (y - n) * far_;
      if (uf(h) > select(0.30 + 0.75 * age, 0.05 + 0.62 * age, i == 1u)) { continue; } let to = far_ * select(1.0, 0.35 + 0.6 * hash1(h, 3u), i == 1u); let on = smoothstep(0.0, 0.8, q) * smoothstep(to, to - 0.8, q); if (on <= 0.0) { continue; }
      let x = v - k * l.y + select(select(0.20, -0.20, hash1(h, 1u) < 0.35) + (vnoise(vec2f(u * 0.21, k * 7.3)) - 0.5) * 0.26 + (vnoise(vec2f(u * 1.3, k * 3.1 + 40.0)) - 0.5) * 0.08, (hash1(h, 1u) - 0.5) * 1.5 + jag, i == 1u);
      let band = (0.022 + 0.045 * vnoise(vec2f(u * 0.9, k * 5.0 + 9.0))) * on; if (hash1(h, 2u) < tarry) { c.x = max(c.x, boxcov(x, -band, band, fs, 100.0)); } else { c.y = max(c.y, boxcov(x, -0.007, 0.007, max(fs, 0.005), 100.0) * on); }
    }
  }
  if (ft < 0.9) { // across: two sets that do not keep step; the first is nearly straight and goes far, the second bends off slantwise
    for (var i = 0u; i < 2u; i++) {
      let long = select(12.0, 17.0, i == 1u); let n = floor(u / long); let h = hashU3(u32(i32(n) + 4096), id, 91u + i); if (uf(h) > (0.22 + 0.7 * age) * select(1.0, 0.75, i == 1u)) { continue; }
      let mid = (hash1(h, 1u) - 0.5) * 2.0 * r.half_; let reach = select(3.0 + hash1(h, 2u) * 1.6 * r.half_, 0.9 + 3.2 * hash1(h, 2u), i == 1u); let end = smoothstep(reach, reach - 0.4, abs(r.s - mid)); if (end <= 0.0) { continue; }
      let slant = (hash1(h, 3u) - 0.5) * select(0.12, 2.6, i == 1u); let x = u - (n + 0.32 + 0.36 * hash1(h, 4u)) * long + (r.s - mid) * slant * 0.6 + (vnoise(vec2f(r.s * 0.42 + 30.0, n * 3.7)) - 0.5) * select(0.5, 1.6, i == 1u) + (vnoise(vec2f(r.s * 1.9, n * 1.9 + 60.0)) - 0.5) * select(0.16, 0.55, i == 1u); let f = ft + fs * (1.0 + abs(slant));
      let band = (0.018 + 0.036 * vnoise(vec2f(r.s * 1.1, n * 2.3))) * end; if (hash1(h, 5u) < tarry * select(0.45, 0.95, i == 1u)) { c.x = max(c.x, boxcov(x, -band, band, f, 100.0)); } else { c.y = max(c.y, boxcov(x, -0.007, 0.007, max(f, 0.005), 100.0) * end); }
    }
  }
  return c;
}
fn parkwayRoad(p: vec2f, dx: vec2f, dy: vec2f, r: RoadAt, wear: vec2f, fp: f32) -> Surf {
  let id = r.seg & 0xffffu; let age = hash1(id + 17u, 3u); let l = laneAt(r); let side = vec2f(-r.dir.y, r.dir.x); let fs = abs(dot(dx, side)) + abs(dot(dy, side)); let ft = abs(dot(dx, r.dir)) + abs(dot(dy, r.dir));
  let a = pbr(T_asphalt, p, dx, dy, 0.0); let b = pbr(T_asphalt_worn, p.yx * 0.93, dx.yx * 0.93, dy.yx * 0.93, 0.0); let large = fbm2(p * 0.021 + 3.0); let m = sat(age * 1.35 - 0.22 + (large - 0.5) * 0.5);
  var s = Surf(mix(vec3f(0.064, 0.0645, 0.067) * a.tint, vec3f(0.118, 0.114, 0.108) * b.tint, m), mix(a.rough, b.rough, m), normalize(vec3f(mix(a.n, b.n, m) * 1.3, 1.0)), 0.0, vec3f(0.0), CLS_STD, 1.0, mix(a.ao, b.ao, m));
  let close = smoothstep(0.05, 0.012, fp); if (close > 0.0) { s.albedo *= 1.0 + smoothstep(0.55, 0.85, a.h) * close * (0.30 + 0.3 * wear.x) - 0.26 * smoothstep(0.55, 0.3, a.h) * close; }
  s.albedo *= 0.90 + 0.20 * fbm2(p * 0.33 + 9.0); let st = vnoise(vec2f(r.t * 0.045, r.s * 1.9 + f32(id & 31u))) * 0.6 + vnoise(vec2f(r.t * 0.16 + 9.0, r.s * 5.3)) * 0.4; s.albedo *= 1.0 + (st - 0.5) * 0.24;
  if (l.y > 0.0) { // every strip has a tone of its own, and some were laid again
    let k = u32(i32(floor((r.s + r.half_) / l.y) + 8.0)); let n = floor(r.t / 95.0 + 0.37 * f32(k)); let h = hashU3(u32(i32(n) + 4096), k, id); let q = (r.t / 95.0 + 0.37 * f32(k) - n) * 95.0; let to = 38.0 + 54.0 * hash1(h, 2u);
    s.albedo *= 0.965 + 0.07 * hash1(hashU2(k, id), 5u); if (uf(h) < 0.05 + 0.16 * age) { let e = min(q - 1.0, to - q); let in_ = smoothstep(-ft, ft, e) * boxcov(l.x, -0.5 * l.y + 0.12, 0.5 * l.y - 0.12, fs, 100.0); s.albedo = mix(s.albedo, vec3f(0.060, 0.060, 0.063) * a.tint * (0.85 + 0.5 * hash1(h, 3u)), in_ * 0.7); }
  }
  // wheels polish two tracks, oil drips between them
  s.albedo *= 1.0 - 0.10 * wear.x; s.rough -= 0.10 * wear.x; let drip = wear.y * (0.35 + 0.65 * smoothstep(0.35, 0.75, vnoise(vec2f(r.t * 0.09, f32(id & 15u) + 0.4 * r.s)))); s.albedo *= 1.0 - 0.26 * drip; s.rough -= 0.10 * drip;
  // beyond the painted edge nobody drives: the old shoulders are pale, washed out and sandy
  let out_ = smoothstep(-0.08, 0.08 + 0.5 * fs, abs(r.s) - r.half_ + 0.12) * smoothstep(0.34, 0.66, age); if (out_ > 0.0) { let g = vnoise(vec2f(r.t * 0.13, r.s * 0.9 + 70.0)); s.albedo = mix(s.albedo, mix(vec3f(0.182, 0.168, 0.146), vec3f(0.112, 0.098, 0.078), smoothstep(0.45, 0.75, g)) * b.tint * (0.85 + 0.3 * vnoise(p * 3.1)), out_ * 0.85); }
  let c = sealedAt(r, l, age, fs, ft); let dusty = mix(vec3f(0.215, 0.212, 0.205), vec3f(0.018), smoothstep(0.4, 0.75, age)); s.albedo = mix(mix(s.albedo, dusty, c.y * 0.8), vec3f(0.022, 0.022, 0.023), c.x * 0.9); s.rough = mix(s.rough, 0.5, c.x); s.n = normalize(mix(s.n, vec3f(0.0, 0.0, 1.0), c.x * 0.8)); s.ao *= 1.0 - 0.4 * c.y;
  return s;
}
