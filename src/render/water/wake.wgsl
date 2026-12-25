// What boats write on the water: the V of waves behind the bow, foam along the hull and astern, and the smooth lane that
// their propellers leave in the ripples for a minute or two. See wakes.ts.
var<storage, read> wakes: array<vec4f>;   // per boat: bow, course; half width, length, churn, wave height; then the trail: x, z, metres behind the bow, speed
var<storage, read> wakeMap: array<u32>;   // one bit per boat that has been near
struct Wake { slope: vec2f, foam: f32, calm: f32, lost: f32 }

fn wakeOf(at: u32, p: vec2f, dx: vec2f, dy: vec2f, o: ptr<function, Wake>) {
  let hull = wakes[at + 1u]; var a = wakes[at + 2u]; var best = 1e9; var s = -1.0; var side = 1.0; var v = 0.0; var age = 0.0; var dir = vec2f(1.0, 0.0); var tail = 1.0;
  for (var j = 1u; j < WAKE_POINTS; j++) { // nearest point of the trail
    let c = wakes[at + 2u + j]; let e = a.xy - c.xy; let l2 = dot(e, e);
    if (l2 > 0.04) {
      let r = p - c.xy; let t = dot(r, e) / l2; let k = sat(t); let q = r - e * k; let d2 = dot(q, q);
      if (d2 < best) { best = d2; dir = e * inverseSqrt(l2); side = select(-1.0, 1.0, r.y * dir.x - r.x * dir.y > 0.0); s = mix(c.z, a.z, k); if (j == 1u && t > 1.0) { s = (1.0 - t) * sqrt(l2); } v = mix(c.w, a.w, k); age = mix(WAKE_AGES[j], WAKE_AGES[j - 1u], k); }
    }
    a = c;
  }
  if (s <= 0.0 || v < 0.25) { return; } let y = sqrt(best); let end = 1.0 - smoothstep(70.0, 98.0, age); if (end <= 0.0) { return; }
  // Kelvin's pattern: two trains of waves meet along a line 19.5° off the course; each runs at an angle whose tangent is T
  let u = y / max(s, 0.5);
  if (u < 0.43) {
    let k0 = 9.81 / max(v * v, 0.5); let root = sqrt(max(1.0 - 8.0 * u * u, 0.0)); let T = vec2f(2.0 * u / (1.0 + root), (1.0 + root) / max(4.0 * u, 1e-3)); let w = sqrt(1.0 + T * T) * k0;
    let phase = w * (s + y * T); let k = w * sqrt(1.0 + T * T); // length of each wave vector
    let high = hull.w * v * v * 2.0 * sqrt(12.0 / (s + 12.0)) / sqrt(max(root, 0.22)) * smoothstep(0.43, 0.35, u) * exp(-age / 50.0) * end * smoothstep(0.0, hull.y * 0.35, s);
    let h = high * vec2f(0.32, 1.0) * exp(-sq2(k * hull.x * 0.31)); // a hull cannot raise waves much shorter than it is wide
    let wx = w.x * (-dir + vec2f(-dir.y, dir.x) * side * T.x); let wy = w.y * (-dir + vec2f(-dir.y, dir.x) * side * T.y);
    let f = exp(-0.17 * vec2f(sq(dot(wx, dx)) + sq(dot(wx, dy)), sq(dot(wy, dx)) + sq(dot(wy, dy)))); let g = h * f * sin(phase); (*o).slope -= wx * g.x + wy * g.y; (*o).lost += 0.5 * dot(sq2(h * k), 1.0 - f * f);
  }
  // foam: off the shoulders of the bow, along the sides, and boiling behind the stern
  let astern = max(s - hull.y * 0.96, 0.0); let wide = hull.x * 0.78 + 0.5 * sqrt(astern) * (0.35 + hull.x * 0.12); let px = max(length(dx), length(dy)); if (y > max(wide * 1.6, hull.x + 4.0) + px) { return; }
  let fast = hull.z * smoothstep(0.4, 3.0, v); let shoulder = hull.x * pow(sat(s / (hull.y * 0.34)), 0.62); let fan = y - shoulder - 0.05 * s; let thick = 0.22 + 0.035 * s + px * 0.5;
  var white = fast * 1.15 * exp(-sq(fan / thick)) * exp(-s / (hull.y * 0.9)) * smoothstep(0.0, 0.6, s) + fast * 0.55 * exp(-sq((y - hull.x) / (0.3 + px * 0.5))) * step(s, hull.y) * step(hull.y * 0.2, s);
  if (astern > 0.0) { // eddies tear its edges and stir dark water in
    let churn = textureSampleGrad(seaNoise, seaNoiseSampler, p / 13.0, dx / 13.0, dy / 13.0).y * 0.6 + textureSampleGrad(seaNoise, seaNoiseSampler, p.yx / 4.7 + 0.13, dx.yx / 4.7, dy.yx / 4.7).x * 0.4; let e = (y - px * 0.25) / wide * (0.7 + 0.6 * churn);
    let lane = (1.0 - smoothstep(0.45, 1.0, e)) * (0.72 + 0.4 * smoothstep(0.1, 0.6, e)); white += fast * 1.35 * lane * exp(-astern / (7.0 + 30.0 * fast * hull.x / 5.0)) * (0.35 + 1.2 * churn); (*o).calm = max((*o).calm, sat(fast * 1.3) * 0.72 * (1.0 - smoothstep(0.35, 1.3, e)) * exp(-age / 40.0) * end); (*o).foam = max((*o).foam, 0.055 * fast * fast * (1.0 - smoothstep(0.1, 1.05, e)) * exp(-age / 13.0)); // bubbles stay under the surface a little longer
  }
  if (white > 0.02) { let net = lace(p, dx, dy); (*o).foam = max((*o).foam, smoothstep(0.0, 0.85, min(white, 1.15) - net * mix(0.4, 0.75, smoothstep(1.1, 0.4, white)))); }
}
fn sq2(v: vec2f) -> vec2f { return v * v; }

/** Everything that boats have done to the water at p. */
fn wakesAt(p: vec2f, dx: vec2f, dy: vec2f) -> Wake {
  var o = Wake(vec2f(0.0), 0.0, 0.0, 0.0); let c = vec2i(floor((p - WAKE_FROM) / WAKE_CELL)); if (any(c < vec2i(0)) || any(c >= WAKE_MAP)) { return o; }
  var who = wakeMap[u32(c.y * WAKE_MAP.x + c.x)]; while (who != 0u) { let i = firstTrailingBit(who); who &= who - 1u; wakeOf(i * WAKE_ROWS, p, dx, dy, &o); } return o;
}
