// What lies behind the lens of a lamp on the vehicle that the visitor drives (src/models/vehicles/kit/fine.ts). The lens is smooth and follows the body, and the coat on it mirrors the sky;
// everything else lies some millimetres to centimetres deeper and moves against it as one walks past. uv says what it is, by v:
// 64 on: cups of a reflector, one to a unit, each with a diode at its bottom. 96 on: a bar of light, v across it. 128: a projector in its bezel, u and v - 128 from -1 to 1. 160 on: the ribs of a housing, in metres.
struct Behind { /** share of the colour of the material that one sees */ shade: f32, /** the same for its light, 1 on average */ glow: f32, /** grey of glass and chrome that has no colour of its own, and how much of it there is */ grey: vec2f }

/** `n` normal of the lens; `d` the way of the eye; uv with its slopes over the screen, w likewise. */
fn behindLens(uv: vec2f, dx: vec2f, dy: vec2f, wx: vec3f, wy: vec3f, n: vec3f, d: vec3f) -> Behind {
  // how uv changes per metre along the lens, and with it how far things shift for every metre they lie deeper
  let a = cross(wy, n); let b = cross(n, wx); let det = dot(wx, a); let k = select(0.0, 1.0 / det, abs(det) > 1e-14);
  let t = (d - n * dot(d, n)) / 1.45; let into = t / sqrt(max(1.0 - dot(t, t), 0.2)); let slip = vec2f(dot(into, a) * dx.x + dot(into, b) * dy.x, dot(into, a) * dx.y + dot(into, b) * dy.y) * k; let fp = length(abs(dx) + abs(dy));
  if (uv.y > 159.0) { // steps like those of a staircase, the upper side of each catches the light
    let y = (uv.y - 160.0 + slip.y * 0.016) / 0.0085; let f = fract(y); let soft = sat(1.6 - 1.4 * fp / 0.0085); let step_ = mix(0.5, smoothstep(0.0, 0.25, f) * (1.0 - 0.75 * smoothstep(0.35, 0.95, f)), soft); return Behind(0.45 + 1.0 * step_, 1.0, vec2f(0.0));
  }
  if (uv.y > 126.0) {
    let p = vec2f(uv.x, uv.y - 128.0); let r = length(p); let e = p + slip * 0.02; let re = length(e); let soft = fp * 0.7 + 0.02;
    let ring = smoothstep(0.8 - soft, 0.8 + soft, r); // bright rim, flush with the lens
    let ball = 1.0 - smoothstep(0.56 - soft, 0.56 + soft, re); let bowl = (1.0 - ring) * (1.0 - ball); let cone = sat((re - 0.56) / 0.26);
    let glint = smoothstep(0.17 + soft, 0.06, length(e - vec2f(-0.18, 0.26))) * 0.55 + smoothstep(0.34, 0.5, re) * smoothstep(0.1, -0.5, e.y) * 0.4; // the sky in the ball, and below its edge what comes through it
    let grey = ring * (0.34 + 0.5 * smoothstep(-0.7, 0.8, p.y)) + bowl * mix(0.02, 0.16, cone) * (0.7 + 0.6 * smoothstep(0.2, -0.8, e.y)) + ball * (0.015 + glint);
    return Behind(0.0, ball * (2.6 + 1.2 * smoothstep(0.5, 0.0, re)) + bowl * 0.35 + ring * 0.12, vec2f(grey, 1.0));
  }
  if (uv.y > 95.0) { // a rod of clear plastic that light runs through
    let v = clamp(uv.y - 96.0 + slip.y * 0.005, 0.0, 1.0) * 2.0 - 1.0; let edge = 1.0 - smoothstep(0.62, 1.0, abs(v)); return Behind((0.4 + 0.75 * smoothstep(-0.9, 0.8, v)) * (0.35 + 0.65 * edge), 0.42 + 0.95 * edge * edge, vec2f(0.0));
  }
  let c = vec2f(fract(uv.x), fract(uv.y)) * 2.0 - 1.0; var e = c; for (var i = 0; i < 3; i++) { e = clamp(c + 2.0 * slip * 0.013 * (1.0 - 0.45 * min(dot(e, e), 1.6)), vec2f(-1.05), vec2f(1.05)); }
  let r2 = dot(e, e); let soft = smoothstep(0.95, 0.35, fp); let ridge = smoothstep(0.84, 1.0, max(abs(c.x), abs(c.y)));
  let cup = 0.28 + 1.05 * smoothstep(0.25, -0.95, e.y) + 0.35 * smoothstep(0.5, 0.95, e.x) + 0.5 * ridge - 0.4 * exp(-r2 * 14.0); // seen into: its lower half faces the sky
  return Behind(mix(0.62, cup, soft), mix(1.0, 6.0 * exp(-r2 * 8.0) + 0.42 * (1.0 - 0.45 * r2) + 0.22 * smoothstep(0.3, -0.9, e.y), soft), vec2f(0.0));
}
