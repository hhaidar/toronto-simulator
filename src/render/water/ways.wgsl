//VERTEX
#include "frame"
attribute aPos: vec3f;
attribute aDat: vec3f; // metres across, metres along, kind + 8 * lanes + 64 * number of the line
varying vW: vec3f;
varying vD: vec2f;
varying @interpolate(flat, either) vK: f32;
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; o.position = frame.viewProj * onLand(input.aPos); o.vW = input.aPos; o.vD = input.aDat.xy; o.vK = input.aDat.z; return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "surface"
#include "town"
uniform gone: f32; // metres the traffic has gone, see ways.ts
varying vW: vec3f;
varying vD: vec2f;
varying @interpolate(flat, either) vK: f32;

/** Share of a pixel, `w` wide around x, that lies between a and b; the second one repeats every `n` metres. */
fn cov(x: f32, a: f32, b: f32, w: f32) -> f32 { return sat((min(b, x + w * 0.5) - max(a, x - w * 0.5)) / max(w, 1e-4)); }
fn sum(x: f32, a: f32, b: f32, n: f32) -> f32 { let k = floor(x / n); return k * (b - a) + clamp(x - k * n, a, b) - a; }
fn covn(x: f32, a: f32, b: f32, w: f32, n: f32) -> f32 { let h = max(w, 1e-3) * 0.5; return sat((sum(x + h, a, b, n) - sum(x - h, a, b, n)) / (2.0 * h)); }

/** The same stone as on the viaduct of the square (road.wgsl). */
fn stone(p: vec2f, fp: f32) -> vec3f {
  let old = smoothstep(0.3, 0.7, fbm2(p * vec2f(0.035, 0.09))); let c = mix(vec3f(0.118, 0.115, 0.110), vec3f(0.076, 0.069, 0.061), old); return c * (0.72 + 0.56 * fbm2(p * 0.4)) * mix(1.0, 0.55 + 0.9 * vnoise(p * 17.0), 1.0 - smoothstep(0.02, 0.12, fp));
}

struct Cars { body: f32, paint: vec3f, glass: f32, light: vec3f, go: f32 }
/** Traffic on lane `k`, seen from anywhere: u = metres from the middle of the lane, a = metres along the road; w = size of the pixel across and along; toEye = how much the traffic comes towards the eye. */
fn cars(u: f32, a: f32, k: f32, id: f32, w: vec2f, toEye: f32, night: f32) -> Cars {
  var c = Cars(0.0, vec3f(0.0), 0.0, vec3f(0.0), 0.0); let hour = frame.misc.y; let rush = exp(-sq((hour - 8.3) / 1.4)) + exp(-sq((hour - 17.3) / 1.7)); let busy = clamp(0.10 + 0.34 * smoothstep(5.5, 7.5, hour) * smoothstep(23.5, 20.0, hour) + 0.34 * rush, 0.0, 0.8);
  let gap = 38.0; let v = mix(25.0, 14.0, sat(rush * 0.8)) - 1.3 * k + fract(id * 0.37); let s = a - uniform.gone + (1.3 * k - fract(id * 0.37)) * (frame.camPos.w % 3600.0); let cell = floor(s / gap); c.go = v;
  for (var i = 0; i < 2; i++) { // the car of this stretch, and the one behind that shines into it
    let h = hashU3(bitcast<u32>(i32(cell) - i), u32(k), u32(id)); if (hash1(h, 1u) > busy) { continue; } let truck = hash1(h, 2u) < 0.09; let L = select(2.3, 6.5, truck); let W = select(0.93, 1.25, truck); let d = s - (cell - f32(i) + 0.24 + 0.5 * hash1(h, 3u)) * gap; let side = u - (hash1(h, 4u) - 0.5) * 0.5;
    let on = cov(d, -L, L, w.y) * cov(side, -W, W, w.x); let t = hash1(h, 5u); var paint = select(select(select(vec3f(0.03), vec3f(0.24, 0.25, 0.26), t < 0.72), vec3f(0.62, 0.62, 0.61), t < 0.44), mix(vec3f(0.30, 0.03, 0.03), vec3f(0.03, 0.08, 0.24), hash1(h, 6u)), t < 0.16); if (truck) { paint = vec3f(0.68, 0.68, 0.66); }
    if (on > c.body) { c.body = on; c.paint = paint; c.glass = select(cov(d, 0.45, 1.25, w.y) + cov(d, -1.7, -1.15, w.y), cov(d, 5.3, 5.9, w.y), truck); }
    if (night > 0.02) {
      let ahead = d - L; let beam = smoothstep(0.0, 5.0, ahead) * exp(-ahead / 11.0) * exp(-sq(side / (1.0 + 0.09 * max(ahead, 0.0)))); c.light += vec3f(1.0, 0.90, 0.74) * 0.10 * beam; // on the road
      let lamp = cov(abs(side), W - 0.42, W - 0.12, w.x); c.light += vec3f(1.0, 0.93, 0.82) * 26.0 * lamp * cov(ahead, -0.35, 0.05, w.y) * smoothstep(0.02, 0.5, toEye) + vec3f(1.0, 0.05, 0.02) * 7.0 * lamp * cov(d + L, -0.05, 0.3, w.y) * smoothstep(0.02, 0.5, -toEye);
      c.light += vec3f(1.0, 0.04, 0.02) * 0.035 * exp(-sq((d + L + 1.5) / 1.8)) * exp(-sq(side / 1.3));
    }
  }
  return c;
}

@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  let w = input.vW; let dx = dpdx(w); let dy = dpdy(w); let code = u32(input.vK + 0.5); let kind = code & 7u; let lanes = f32((code >> 3u) & 7u); let id = f32(code >> 6u); let p = w.xz; let x = input.vD.x; let a = input.vD.y;
  let ax = vec2f(dpdx(a), dpdy(a)); let px = vec2f(max(length(vec2f(dpdx(x), dpdy(x))), 0.004), max(length(ax), 0.004)); let fp = min(length(dx), length(dy)); let night = frame.sunDir.w; let season = u32(frame.misc.z + 0.5);
  var N = normalize(cross(dy, dx)); let eye = frame.camPos.xyz - w; if (dot(N, eye) < 0.0) { N = -N; } var vel = velocityOf(w, w); var slack = 0.3; var open = 1.0; gKeep = 0.9;
  var s = Surf(vec3f(0.0), 0.92, N, 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0);
  if (kind == 1u) { s.albedo = stone(p, fp); }
  else if (kind == 0u) { // a track, as trackSurf in road.wgsl draws it
    let off = abs(x); let seed = u32(id) + 7u; s.albedo = stone(p, fp); let grime = exp(-sq(x / 0.62)) * (0.35 + 0.6 * vnoise(vec2f(a * 0.07, id * 3.7))); let rust = exp(-sq((off - 0.7525) / 0.2)); s.albedo = mix(s.albedo * (1.0 - 0.55 * grime), vec3f(0.092, 0.058, 0.038), 0.5 * rust);
    let gap = 0.56; let h = hashU3(u32(i32(floor(a / gap)) + 9000), seed, 5u); let long = cov(off, -2.0, 1.29, px.x); let tone = mix(0.5, uf(h), 1.0 - smoothstep(0.15, 0.6, px.y)); let wood = mix(vec3f(0.060, 0.049, 0.041), vec3f(0.118, 0.103, 0.090), tone); let slab = vec3f(0.235, 0.228, 0.212) * (0.85 + 0.25 * tone);
    s.albedo = mix(s.albedo, mix(select(wood, slab, hash1(seed, 9u) < 0.3), s.albedo, 0.45 * rust), covn(a, 0.16, 0.40, px.y, gap) * long * 0.85);
    let head = cov(off, 0.7165, 0.7885, px.x); s.albedo = mix(s.albedo, vec3f(0.50, 0.485, 0.46), head); s.metal = head; s.rough = mix(s.rough, 0.24, head); gKeep = (1.0 - head) * (0.93 - 0.3 * rust - 0.25 * grime); s.n = vec3f(0.0, 1.0, 0.0);
  } else if (kind == 2u) { // grass and scrub on the bank, stone that has rolled down from the top
    let dry = select(0.25, 0.75, season == 3u || (season == 0u && frame.misc.w < 100.0)); let on = vec2f(a, w.y * 1.15); let mid = fbm2(on * 0.22 + id); let tuft = mix(0.5, 0.6 * vnoise(on * 5.0) + 0.4 * vnoise(on * 13.0 + 7.0), 1.0 - smoothstep(0.08, 0.4, fp)); let grass = mix(vec3f(0.050, 0.074, 0.023), vec3f(0.135, 0.112, 0.052), sat(dry * (0.4 + mid))) * (0.55 + 0.9 * tuft);
    s.albedo = mix(grass, stone(p, fp), smoothstep(0.45, 0.62, mid + 0.12 * (w.y - 2.5) - 0.25 * tuft)); slack = 1.6; s.n = normalize(N + vec3f(tuft - 0.5, 0.0, mid - 0.5) * 0.7);
  } else if (kind == 3u) {
    let streak = 0.72 + 0.3 * vnoise(vec2f(a * 1.1, w.y * 0.16)) + 0.18 * vnoise(vec2f(a * 0.13, w.y * 0.7)); s.albedo = vec3f(0.33, 0.32, 0.30) * streak * mix(0.72, 1.0, smoothstep(0.0, 1.2, w.y)); s.rough = 0.85; slack = 1.1; open = smoothstep(-0.2, 0.4, N.y);
    if (N.y < -0.5) { s.ao = 0.4; } s.sun = 1.0;
  } else { // the road
    let half_ = lanes * 1.8; s.n = vec3f(0.0, 1.0, 0.0); let q = x + half_; let k = clamp(floor(q / 3.6), 0.0, lanes - 1.0); let u = q - (k + 0.5) * 3.6; let mid = fbm2(p * 0.09); let worn = exp(-sq((abs(u) - 0.85) / 0.33)); let oil = exp(-sq(u / 0.45));
    s.albedo = mix(vec3f(0.092, 0.091, 0.089), vec3f(0.140, 0.137, 0.130), smoothstep(0.35, 0.7, vnoise(vec2f(a * 0.012, id * 5.1)))) * (0.78 + 0.4 * mid) * (1.0 + 0.10 * worn - 0.16 * oil); s.rough = 0.88 - 0.08 * worn;
    s.albedo = mix(s.albedo, vec3f(0.045), 0.7 * covn(a, 0.0, 0.12, px.y, 23.0) * step(3.0, w.y)); // joints between the spans
    let rightEdge = cov(x, half_ + 0.05, half_ + 0.2, px.x); let leftEdge = cov(x, -half_ - 0.2, -half_ - 0.05, px.x); let between = cov(abs(u), 1.735, 1.9, px.x) * step(0.5, select(k, k + 1.0, u > 0.0)) * step(select(k, k + 1.0, u > 0.0), lanes - 0.5) * covn(a, 0.0, 3.0, px.y, 12.0);
    s.albedo = mix(s.albedo, vec3f(0.62, 0.62, 0.60), 0.85 * max(rightEdge, between)); s.albedo = mix(s.albedo, vec3f(0.62, 0.42, 0.06), 0.85 * leftEdge); gKeep = mix(0.85, 0.22, smoothstep(1.7, 1.1, abs(u)) * step(abs(x), half_));
    // which way the traffic runs in the world, from how `a` changes over the screen
    let e = dx.xz; let f = dy.xz; let det = e.x * f.y - e.y * f.x; var T = vec2f(1.0, 0.0); if (abs(det) > 1e-12) { T = vec2f(ax.x * f.y - ax.y * e.y, ax.y * e.x - ax.x * f.x) / det; T = T / max(length(T), 1e-6); }
    let c = cars(u, a, k, id, px, dot(T, normalize(eye.xz)), night); let show = smoothstep(0.03, 0.07, max(px.x, px.y)); // flat cars would not stand up to a close look
    if (abs(x) < half_) {
      // rubber on dry asphalt, spray when it is wet
      s.albedo = mix(s.albedo, mix(c.paint, vec3f(0.02), sat(c.glass) * 0.85), c.body * show); s.rough = mix(s.rough, 0.3, c.body * show); s.emissive += c.light * night * show; gKeep *= 1.0 - c.body * show; if (c.body * show > 0.5) { vel = velocityOf(w, w - vec3f(T.x, 0.0, T.y) * c.go * frame.prevCamPos.w); }
    }
    let post = (fract(a / 46.0 + 0.5) - 0.5) * 46.0; s.emissive += s.albedo * vec3f(1.0, 0.80, 0.58) * night * (0.022 + 0.075 * exp(-(sq(post / 12.0) + sq((abs(x) - half_) / 9.0))));
  }
  if (N.y > -0.5) { let near = smoothstep(16.0, 8.0, fp); if (near > 0.0) { s.sun *= mix(1.0, shade(w + vec3f(N.x, 0.0, N.z) * 2.6, slack), near); } } else { s.sun = 0.0; }
  if (kind != 4u && night > 0.02) { s.emissive += s.albedo * vec3f(1.0, 0.70, 0.42) * night * select(0.012, 0.05, kind == 3u); } // what the lit streets around give back
  s = applyWeather(s, w, s.n, open, fp); s = melt(s, w); return writeSurf(s, s.n, vel);
}
