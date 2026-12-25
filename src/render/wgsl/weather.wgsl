/** Share of the snow that traffic and shovels leave on a ground pixel; set by groundSurf. */
var<private> gKeep: f32 = 1.0;
/** How far water closes over a wet surface: stone and asphalt mirror the lights, between blades of grass it runs away. */
var<private> gFilm: f32 = 1.0;
// How rain and snow change any surface. w = world position, s0.n must already be the WORLD normal, n0 = facing used for
// snow build-up, open = how much the point is open to the sky.
fn applyWeather(s0: Surf, w: vec3f, n0: vec3f, open: f32, fp: f32) -> Surf {
  var s = s0;
  let wet = frame.wx0.z * open; let cover = frame.wx1.x * open * gKeep;
  if (s.cls == CLS_GLASS || s.cls == CLS_WATER || s.cls == CLS_SNOW) { return s; } // water shows rain by its rings
  if (wet > 0.01) { // porous materials darken, everything gets shinier
    let porous = sat((s.rough - 0.25) * 1.6) * (1.0 - s.metal);
    let k = wet * mix(0.55, 1.0, sat(n0.y));
    s.albedo *= mix(1.0, 0.52, porous * k);
    s.rough = mix(s.rough, max(min(0.12, s.rough), s.rough * 0.42), k * 0.85 * (0.35 + 0.65 * gFilm)); // (varnish and car paint are smoother than a film of water)
    if (n0.y < 0.4 && s0.rough > 0.62) { s.rough = max(s.rough, 0.63); } // a wet wall shines, but mirrors nothing that would be worth a ray for every pixel
    let film = wet * smoothstep(0.7, 0.95, n0.y) * gFilm; // on level ground water fills the pores: smoother, flatter, and streets mirror the lights
    s.n = normalize(mix(s.n, n0, 0.5 * film)); s.rough = mix(s.rough, max(min(0.11, s.rough), s.rough * 0.55), film);
  }
  if (cover > 0.005 && n0.y > 0.17) { // nothing settles on anything steeper, so walls need no noise
    // fine crumbs: turned against the street grid and bent by the coarse pattern, so that no square cells show in slush
    let big = fbm2(w.xz * 1.3 + w.y * 0.7); let q = mat2x2f(0.8, 0.6, -0.6, 0.8) * w.xz; let bend = vec2f(big, vnoise(q.yx * 3.7 + 5.0)) * 1.9;
    let crumbs = 0.65 * vnoise(q * 5.3 + bend) + 0.35 * vnoise(q.yx * 13.0 - bend * 2.0);
    let noise = big * 0.6 + crumbs * 0.4 * smoothstep(0.3, 0.02, fp) + 0.2 * smoothstep(0.02, 0.3, fp);
    let facing = smoothstep(0.35, 0.85, n0.y + (noise - 0.5) * 0.35);
    let a = facing * smoothstep(0.0, 0.18, cover * 1.25 - noise * 0.75 * (1.0 - cover));
    if (a > 0.0) {
      let sp = hash2f(floor(w.xz * 420.0)); // sparkle grain
      s.albedo = mix(s.albedo, vec3f(0.86, 0.88, 0.92) * (0.93 + 0.07 * noise), a);
      s.rough = mix(s.rough, 0.62 - 0.3 * f32(sp > 0.985) * smoothstep(0.02, 0.004, fp), a);
      s.metal *= 1.0 - a; s.emissive *= 1.0 - 0.8 * a; s.n = normalize(mix(s.n, vec3f(0.0, 1.0, 0.0), a * 0.7));
      if (a > 0.5) { s.cls = CLS_SNOW; }
    }
  }
  return s;
}
