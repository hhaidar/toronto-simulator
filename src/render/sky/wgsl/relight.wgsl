/**
 * Cloud layers were lit a little while ago. Their radiance is split into a warm part (direct light, horizon glow, street lamps) and a cool part (sky),
 * and each part follows its own light source: one 3x3 matrix per layer. A single gain would turn clouds blue at sunset.
 * amb: 6 warm now (w: lamps), 0 cool now, 2 under-deck now; 8+i, 13+i, 33+i the same when layer i was lit; 18+3i matrix rows,
 * and in the first row's w the lamp light that has come on since: it is added where clouds are, instead of scaling what was there.
 */
fn relight(i: u32) {
  let l1 = amb[6].w;
  let l0 = amb[8u + i].w;
  let old = min(l0, l1);
  let W0 = amb[8u + i].rgb + LAMP * (l0 * 0.38) + 1e-7;
  let C0 = amb[13u + i].rgb + 1e-7;
  // a sun that comes up cannot be guessed from the old layer: let its light grow a little and wait for the next one
  let now = amb[6].rgb + LAMP * (old * 0.38) + 1e-7;
  let W1 = now * min(1.0, P_evol().z * lum(W0) / lum(now));
  let C1 = amb[0].rgb + 1e-7;
  let gain = (W1 + C1) / (W0 + C0);
  let n = cross(W0, C0);
  let s = length(n) / (length(W0) * length(C0));
  let R = n / max(length(n), 1e-20);
  // inverse of [W0 C0 R]
  let k = 1.0 / max(dot(n, R), 1e-20);
  let a = cross(C0, R) * k;
  let b = cross(R, W0) * k;
  let kr = lum(W1 + C1) / lum(W0 + C0);
  // nearly parallel colours cannot be told apart: use the plain gain
  let t = smoothstep(0.03, 0.12, s);
  let deck = P_haze().y;
  let U = max(amb[2].rgb - LAMP * ((l1 - old) * 0.60) + 1e-7, vec3f(1e-7)) / (amb[33u + i].rgb + 1e-7);
  for (var r = 0u; r < 3u; r++) {
    var e = vec3f(0.0);
    e[r] = 1.0;
    let m = mix(e * gain[r], a * W1[r] + b * C1[r] + R * (kr * R[r]), t);
    amb[18u + 3u * i + r] = vec4f(mix(m, e * U[r], deck), select(0.0, l1 - old, r == 0u));
  }
}
