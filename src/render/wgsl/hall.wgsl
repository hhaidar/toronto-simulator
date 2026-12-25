// Halls behind the big glass fronts of landmarks (src/models/landmarks/halls.ts). To the renderer the panes stay opaque; this follows the
// eye through them and finds the timber or steel right behind the glass, galleries, stairs, visitors and the wall at the back: true
// parallax without a triangle. x runs along the front to the right, y up, z into the building; the uv of the glass are metres on its surface.
struct Hall {
  frame: vec4f, // where x = 0 on the plan, direction of x
  size: vec4f, // length, floor, ceiling, distance of the back wall
  plan: vec4f, // how far the glass line bulges out in the middle, height of a storey (0 = one tall room), reach of the galleries, where visitors stand; with a traced room behind it: which way its escalators climb along the front (1, -1, 0 = there are none), from what height, to what height, how much white pattern is burnt into the glass
  pane: vec4f, // panes: width, height, half width of the bars outside, upright and level
  post: vec4f, rail: vec4f, rib: vec4f, // bars behind the glass: one every … m, half their width, from … to … m behind it
  stair: vec4f, // from x, y to x, y
  more: vec4f, // lean of the ribs, distance of the stairs from the glass, visitors on a metre, distance between lamps
  light: vec4f, // daylight behind the glass, daylight from above, lamps, how warm they are
  paint: vec4u, // bars and ribs, back wall (top byte: what it is made of), floor, bars outside
  glass: vec4f, // how much it mirrors, straight on; the record of the first room behind it + 1 (lobby.wgsl), 0 = a hall worked out here; how many rooms; when visitors come (`life` in halls.ts)
}
var<storage, read> halls: array<Hall>;
/** What comes back through the glass: `glow` as it is, `sunny` once the sun that falls on the pane is known; `bars` = share of the pixel that is frame. */
struct Seen { glow: vec3f, sunny: vec3f, bars: f32 }
const HL_NONE: f32 = 1e3;

/** Way along the ray to the next bar of a row and the side it is met on (0 = front). q, v: place and speed across the bars, into: speed into the building. */
fn hlBars(q: f32, v: f32, into: f32, B: vec4f, half_: f32) -> vec2f {
  if (B.y <= 0.0) { return vec2f(HL_NONE, 0.0); }
  let t0 = B.z / into; let f = (fract((q + v * t0) / B.x + 0.5) - 0.5) * B.x; if (abs(f) < half_) { return vec2f(t0, 0.0); }
  let s = select(-1.0, 1.0, v > 0.0); let gap = select(B.x - half_ - s * f, -half_ - s * f, s * f < 0.0); let t = t0 + gap / max(abs(v), 1e-4); return select(vec2f(HL_NONE, 0.0), vec2f(t, -s), t < B.w / into);
}
/** Somebody seen from anywhere: l = metres beside their middle, y above the floor. x: 0 nobody, 7 clothes, 8 skin, 9 legs, 11 hair, 12 shoes and bags; y: how round the body is there. */
fn hlFigure(l0: f32, y0: f32, key: u32) -> vec2f {
  let s = 0.92 + 0.14 * hash1(key, 3u); let side = mix(0.66, 1.0, step(0.35, hash1(key, 20u))); let l = l0 / s; let y = y0 / s; let a = abs(l); if (a > 0.3 || y > 1.76 || y < 0.0) { return vec2f(0.0); }
  let turn = 0.02 * (hash1(key, 23u) * 2.0 - 1.0); let face = sq((l - turn) / 0.074) + sq((y - 1.6) / 0.107); let locks = hash1(key, 22u);
  if (face < 1.0) { return vec2f(select(8.0, 11.0, y > 1.655 + 0.5 * abs(l - turn) * step(0.5, locks) || a > 0.055 + 0.02 * step(0.3, locks)), sqrt(1.0 - sq(l / 0.08))); }
  if (y > 1.55 && sq(l / 0.088) + sq((y - 1.615) / 0.118) < 1.0) { return vec2f(11.0, 0.8); } if (locks > 0.6 && y > 1.36 && y < 1.62 && a < 0.1 - 0.05 * sat((1.45 - y) / 0.09)) { return vec2f(11.0, 0.75); }
  if (y > 1.42 && y < 1.56 && a < 0.043) { return vec2f(8.0, 0.65); }
  let coat = step(0.7, hash1(key, 21u)); let hem = mix(0.86, 0.52, coat); let half_ = side * (mix(mix(0.145, 0.17, coat), 0.185, smoothstep(0.95, 1.32, y)) + 0.03 * coat * sat((0.9 - y) / 0.35)) * (1.0 - 0.7 * smoothstep(1.39, 1.475, y));
  if (y > hem && y < 1.475 && a < half_) { return vec2f(7.0, sqrt(1.0 - 0.85 * sq(a / half_))); }
  let bend = step(0.62, hash1(key, 24u + u32(l > 0.0))); let arm = side * mix(0.212, 0.198, smoothstep(1.0, 1.35, y)) + 0.012; let low = mix(0.8, 1.08, bend); if (y > low && y < 1.41 && abs(a - arm) < 0.043) { return vec2f(7.0, 0.55 + 0.4 * sqrt(1.0 - sq((a - arm) / 0.044))); }
  if (y > low - 0.09 && y <= low && abs(a - arm) < 0.033) { return vec2f(8.0, 0.7); } if (hash1(key, 26u) > 0.7 && y > 0.5 && y < 0.86 && abs(l - arm - 0.02) < 0.055 + 0.03 * step(y, 0.74)) { return vec2f(12.0, 0.8); }
  if (y <= hem && y > 0.075) { let c = side * mix(0.09, 0.08, y); let w = mix(0.05, 0.082, sat(y / 0.85)); if (abs(a - c) < w) { return vec2f(9.0, sqrt(1.0 - 0.8 * sq((a - c) / w))); } }
  return select(vec2f(0.0), vec2f(12.0, 0.7), y <= 0.075 && abs(a - side * 0.098) < 0.058);
}
/** What people wear in a gallery: mostly dark and quiet, now and then a colour. */
fn hlCloth(h: f32) -> vec3f {
  let i = u32(h * 11.99); let c = array<vec3f, 12>(vec3f(0.022, 0.022, 0.026), vec3f(0.03, 0.036, 0.06), vec3f(0.1, 0.1, 0.105), vec3f(0.24, 0.2, 0.15), vec3f(0.5, 0.49, 0.46), vec3f(0.07, 0.1, 0.17), vec3f(0.09, 0.1, 0.06), vec3f(0.2, 0.04, 0.045), vec3f(0.028, 0.028, 0.03), vec3f(0.3, 0.29, 0.28), vec3f(0.06, 0.16, 0.18), vec3f(0.42, 0.26, 0.07)); return c[i] * (0.8 + 0.4 * fract(h * 37.0));
}
/** How many of the visitors are there at this hour, 0..1. */
fn hlBusy(life: u32) -> f32 {
  let h = frame.misc.y; let from_ = array<vec4f, 7>(vec4f(18.1, 18.7, 19.4, 19.55), vec4f(20.58, 20.66, 21.0, 21.12), vec4f(21.9, 22.0, 22.3, 22.8), vec4f(10.5, 19.0, 21.5, 24.0), vec4f(10.45, 11.2, 16.6, 17.5), vec4f(7.6, 9.0, 17.0, 18.6), vec4f(4.7, 5.6, 23.2, 24.0)); var b = select(0.0, 0.07, h > 9.0 && h < 23.0);
  for (var i = select(life + 1u, 0u, life < 2u); i < select(life + 2u, 3u, life < 2u); i++) { let w = from_[i]; b = max(b, smoothstep(w.x, w.y, h) * (1.0 - smoothstep(w.z, w.w, h))); } return b;
}
fn hallView(k: u32, w: vec3f, uv: vec2f, n: vec3f, d: vec3f, fp: f32) -> Seen {
  let U = vec3f(halls[k].frame.z, 0.0, halls[k].frame.w); let In = vec3f(U.z, 0.0, -U.x); let r = w - vec3f(halls[k].frame.x, 0.0, halls[k].frame.y); let len = halls[k].size.x;
  let x0 = dot(r, U); let bow = 4.0 * x0 * (len - x0) / (len * len) * halls[k].plan.x; let o = vec3f(x0, w.y, dot(r, In) + bow); let e = vec3f(dot(d, U), d.y, dot(d, In));
  let fy = halls[k].size.y; let cy = halls[k].size.z; let deep = halls[k].size.w; let S = halls[k].plan.y; let glassIn = max(-dot(d, n), 0.03); let ez = max(e.z, 1e-3);
  // the room itself: 0 back wall, 1 floor, 2 ceiling, 3 edge of a gallery, 4 end wall, 5 rail, 6 stairs, 7 clothes, 8 skin, 9 legs, 10 timber or steel, 11 hair, 12 shoes and bags
  var t = select(HL_NONE, max(deep - o.z, 0.0) / ez, e.z > 1e-3); var N = vec3f(0.0, 0.0, -1.0); var what = 0u; var veil = 1.0; var level = fy; var key = 0u; var round_ = 1.0;
  { let tx = select(select(HL_NONE, (len - o.x) / e.x, e.x > 1e-4), -o.x / e.x, e.x < -1e-4); if (tx < t) { t = max(tx, 0.0); N = vec3f(-sign(e.x), 0.0, 0.0); what = 4u; } }
  { let ty = select(select(HL_NONE, (cy - o.y) / e.y, e.y > 1e-4), (fy - o.y) / e.y, e.y < -1e-4); if (ty < t) { t = max(ty, 0.0); N = vec3f(0.0, -sign(e.y), 0.0); what = select(1u, 2u, e.y > 0.0); } }
  if (S > 0.0 && e.z > 1e-3) { // storeys behind: over the edge of a gallery, or under it
    let te = max((deep - halls[k].plan.z - o.z) / ez, 0.0); let ye = o.y + e.y * te - fy; let j = floor(ye / S); let h = ye - j * S;
    if (te < t && ye > 0.0 && ye < cy - fy) {
      if (h > S - 0.55) { t = te; what = 3u; N = vec3f(0.0, 0.0, -1.0); }
      else if (j > 0.0 && abs(h - 1.08) < 0.035) { t = te; what = 5u; N = vec3f(0.0, 0.0, -1.0); }
      else { if (j > 0.0 && h < 1.05) { veil = 0.86; } let tg = (select(fy + j * S, fy + (j + 1.0) * S - 0.55, e.y > 0.0) - o.y) / e.y; if (tg > te && tg < t) { t = tg; N = vec3f(0.0, -sign(e.y), 0.0); what = select(1u, 2u, e.y > 0.0); } level = fy + j * S; }
    }
  }
  let st = halls[k].stair; if (st.x != st.z && e.z > 1e-3) {
    let ts = (halls[k].more.y - o.z) / ez; let q = o + e * ts; let a = (q.x - st.x) / (st.z - st.x);
    if (ts > 0.0 && ts < t && a > 0.0 && a < 1.0) { let h = q.y - mix(st.y, st.w, a); if (h > -0.38 && h < 0.1) { t = ts; what = 6u; N = vec3f(0.0, 0.0, -1.0); } else if (abs(h - 1.02) < 0.035) { t = ts; what = 5u; N = vec3f(0.0, 0.0, -1.0); } else if (h > 0.0 && h < 1.0) { veil *= 0.86; } }
  }
  let crowd = halls[k].more.z; let busy = select(1.0, hlBusy(u32(halls[k].glass.w)), halls[k].glass.w > 0.0); if (crowd > 0.0 && busy > 0.02 && fp < 0.4) { // visitors, turned towards the eye like the figures on a stage; two rows, one of them further back
    let flat_ = length(e.xz); let eh = e.xz / flat_;
    for (var row = 0u; row < 2u; row++) {
      let zr = halls[k].plan.w * (1.0 + 0.55 * f32(row)); let up = S > 0.0 && zr > deep - halls[k].plan.z; if (e.z < 1e-3) { break; } let i0 = floor((o.x + e.x * max(zr - o.z, 0.0) / ez) * crowd); let lv = select(0u, u32(max(floor((o.y + e.y * max(zr - o.z, 0.0) / ez - fy) / max(S, 1.0)), 0.0)), up); // every floor has its own people
      for (var i = -1.0; i < 1.5; i += 1.0) {
        let q = hashU3(u32(i0 + i + 512.0), row + 8u * lv, k + 77u); if (hash1(q, 1u) > select(0.55, 0.36, up) * busy) { continue; }
        let c = vec2f((i0 + i + 0.2 + 0.6 * hash1(q, 2u)) / crowd + 0.35 * sin(frame.camPos.w * 0.23 + 40.0 * hash1(q, 4u)), zr + 0.9 * (hash1(q, 5u) - 0.5)) - o.xz; let along = dot(c, eh); let tp = along / flat_; if (tp < 0.05 || tp > t || c.x + o.x < 0.4 || c.x + o.x > len - 0.4) { continue; }
        let y = o.y + e.y * tp; let base = fy + f32(lv) * S;
        let f = hlFigure(c.x * eh.y - c.y * eh.x, y - base, q); if (f.x > 0.0) { t = tp; what = u32(f.x); round_ = f.y; N = vec3f(-eh.x, 0.0, -eh.y); key = q; level = base; }
      }
    }
  }
  // what stands along the glass lives in its own frame, so that it follows every bend: T along, B up the pane
  let T = normalize(U - n * dot(U, n)); let B = cross(n, T); let v = vec2f(dot(d, T), dot(d, B)); let grain = 0.82 + 0.36 * vnoise(vec2f(dot(uv, vec2f(23.0, 1.7)), dot(uv, vec2f(1.1, 19.0))));
  let rib = hlBars(uv.x + halls[k].more.x * uv.y, v.x + halls[k].more.x * v.y, glassIn, halls[k].rib, halls[k].rib.y); if (rib.x < t) { t = rib.x; what = 10u; N = normalize(select(T * rib.y, n, rib.y == 0.0)); N = vec3f(dot(N, U), N.y, dot(N, In)); veil = 1.0; }
  let p = o + e * t; gSeen = length(w - frame.camPos.xyz) + t;
  // colours
  let seed = vec2f(p.x, p.y); let wood = unpackRgb(halls[k].paint.x); var alb = wood * grain; let skin = halls[k].paint.y >> 24u;
  if (what == 0u || what == 4u) {
    alb = unpackRgb(halls[k].paint.y); let u = select(p.x, p.z, what == 4u);
    if (skin == 1u) { let c = vec2f(u / 2.44, p.y / 1.22); let j = min(abs(fract(c.x) - 0.5), abs(fract(c.y) - 0.5) * 0.5); alb *= (0.9 + 0.2 * hash2f(floor(c) + 31.0)) * mix(1.0, 0.72, smoothstep(0.5 - 0.004 - fp * 0.4, 0.5, max(abs(fract(c.x) - 0.5), abs(fract(c.y) - 0.5))) * sat(0.03 / max(fp, 0.01))); }
    else if (skin == 2u) { let s = abs(fract(u / 0.24) - 0.5) * 2.0; alb *= mix(0.72, mix(0.3, 1.12, smoothstep(0.18, 0.3, s)), sat(0.1 / max(fp, 0.01) - 0.3)) * (0.9 + 0.2 * hash2f(vec2f(floor(u / 0.24), 5.0))); }
    else if (skin == 4u) { let s = abs(fract(p.y / 0.16) - 0.5) * 2.0; alb *= mix(0.74, mix(0.22, 1.1, smoothstep(0.24, 0.36, s)), sat(0.07 / max(fp, 0.01) - 0.3)) * (0.86 + 0.28 * hash2f(vec2f(floor(p.y / 0.16), floor(u / 3.1 + 0.4 * floor(p.y / 0.16))))); } // level slats
    else if (skin == 3u) { // shelves with books and things for sale: boards every 40 cm, no two things of one height
      let h = p.y - level; let c = vec2f(u / 1.15, h / 0.4); let i = floor(c); let f = fract(c); let wide = mix(0.045, 0.21, sq(hash2f(i + 3.0))); let n0 = floor(f.x * 1.15 / wide); let r = hash2f(vec2f(i.x * 31.0 + n0, i.y + 17.0)); let top = 0.45 + 0.45 * fract(r * 9.1); let near_ = smoothstep(0.3, 0.08, fp);
      let q = hlCloth(fract(r * 5.7)) * 1.5 + 0.05 + vec3f(0.35, 0.05, 0.02) * step(0.93, r); let box_ = step(f.y, top) * step(0.12, r) * step(0.05, fract(f.x * 1.15 / wide)); let frame_ = max(step(f.y, 0.07), step(f.x, 0.03));
      if (h < 2.4) { alb = mix(alb * 0.45, mix(mix(alb * (0.3 + 0.35 * f.y), q, box_), alb * 0.95, frame_), near_); }
    }
  } else if (what == 1u) { alb = unpackRgb(halls[k].paint.z) * (0.88 + 0.24 * mix(0.5, hash2f(vec2f(floor(p.x / 1.7 + 0.37 * floor(p.z / 0.13)), floor(p.z / 0.13))), smoothstep(0.2, 0.05, fp))); }
  else if (what == 2u) { alb = vec3f(0.62); } else if (what == 3u) { alb = vec3f(0.7); } else if (what == 5u) { alb = vec3f(0.3); } else if (what == 6u) { alb = mix(vec3f(0.6), wood, 0.5); }
  else if (what == 7u) { alb = hlCloth(hash1(key, 11u)); } else if (what == 9u) { alb = hlCloth(hash1(key, 17u) * 0.56); } else if (what == 12u) { alb = vec3f(0.03, 0.025, 0.022); }
  else if (what == 8u) { alb = mix(vec3f(0.45, 0.27, 0.18), vec3f(0.12, 0.06, 0.035), sq(hash1(key, 15u))); } else if (what == 11u) { alb = mix(vec3f(0.012, 0.01, 0.009), vec3f(0.2, 0.12, 0.05), sq(sq(hash1(key, 16u)))); }
  // light: the sky through the glass, the sky from above, lamps under the ceiling
  let day = frame.amb.rgb * 0.9 + frame.keyCol.rgb * 0.04; let back = sat(p.z / deep); let high = sat((p.y - fy) / (cy - fy));
  let front = 0.3 + 0.7 * max(-N.z, 0.0) + 0.3 * abs(N.x) + 0.35 * max(N.y, 0.0); var glow = day * (halls[k].light.x * front / (1.0 + 2.2 * back * back) + halls[k].light.y * back * mix(0.35, 1.0, high) * (0.6 + 0.4 * max(N.y, 0.0)));
  let warm = halls[k].light.w; let tone = vec3f(1.0, 0.95 - 0.2 * warm, 0.88 - 0.46 * warm); let gap = halls[k].more.w; let near = abs(fract(p.x / gap) - 0.5) * 2.0;
  var lamp = 0.5 + 0.35 * max(N.y, 0.0) + 0.2 * abs(N.x); if (what == 0u) { let h = select(high, sat((p.y - level) / max(S - 0.55, 1.0)), S > 0.0); lamp = mix(0.55, 1.15, h) * mix(1.0, 0.72 + 0.5 * near, h); } else if (what == 10u) { lamp = select(0.62, 0.2, rib.y == 0.0); } else if (what == 3u) { lamp = 0.45; }
  glow += nightGain() * halls[k].light.z * tone * lamp * 0.55; var c = alb * glow;
  if (what == 2u) { let g = vec2f(fract(p.x / gap) - 0.5, fract(p.z / gap) - 0.5) * gap; let a = 0.09; c += nightGain() * halls[k].light.z * tone * 5.0 * smoothstep(a + fp, a, length(g)) * sat(a * a / max(fp * fp, 1e-5)); }
  if (what >= 7u && what != 10u) { c *= 0.3 + 0.6 * round_; }
  // sun that comes in through the same glass: it casts the shadow of the bars on whatever it meets
  var sunny = vec3f(0.0); let l = vec3f(dot(frame.keyDir.xyz, U), frame.keyDir.y, dot(frame.keyDir.xyz, In)); let nl = dot(N, l);
  if (l.z < -0.02 && nl > 0.0) { let q = p - l * (p.z / l.z); if (q.y > fy && q.y < cy && q.x > 0.0 && q.x < len) { let u = abs(vec2f(fract((uv.x + q.x - o.x) / halls[k].pane.x + 0.5), fract((uv.y + q.y - o.y) / halls[k].pane.y + 0.5)) - 0.5) * halls[k].pane.xy; let s = 0.02 + 0.01 * p.z; sunny = alb * nl * smoothstep(0.03, 0.03 + s, u.x) * smoothstep(0.04, 0.04 + s, u.y); } }
  c *= veil; sunny *= veil;
  // slender bars right behind the glass, never thinner than a pixel: their colour is thinned out instead
  let hp = max(halls[k].post.y, 0.55 * fp); let hr = max(halls[k].rail.y, 0.55 * fp); let post = hlBars(uv.x, v.x, glassIn, halls[k].post, hp); let rail = hlBars(uv.y, v.y, glassIn, halls[k].rail, hr); let one = post.x < rail.x; let m = select(rail, post, one);
  if (m.x < t) { let share = select(halls[k].rail.y / hr, halls[k].post.y / hp, one); let lit = wood * grain * (day * halls[k].light.x * select(0.75, 1.0, m.y == 0.0) + nightGain() * halls[k].light.z * tone * 0.55 * select(0.55, 0.16, m.y == 0.0)); c = mix(c, lit, share); sunny *= 1.0 - share; }
  // caps of the glazing outside
  let g = abs(fract(uv / halls[k].pane.xy + 0.5) - 0.5) * halls[k].pane.xy; let hb = max(halls[k].pane.zw, vec2f(0.5 * fp)); let cap = (1.0 - smoothstep(hb - 0.3 * fp, hb + 0.3 * fp, g)) * halls[k].pane.zw / hb;
  return Seen(c * vec3f(0.80, 0.86, 0.84), sunny * 0.8, max(cap.x, cap.y));
}

// Things drawn on a plain pane by the same program: cast iron and balusters that one sees through, and the lamps of a weather beacon.
/** Share of a pixel that a bar covers: d = distance from its middle, h = half its width. */
fn lcBar(d: f32, h: f32, fp: f32) -> f32 { let w = max(fp, 1e-3); return clamp(h + 0.5 * w - abs(d), 0.0, min(2.0 * h, w)) / w; }
/** The same in a row of bars `p` apart, which melts into a veil far away. */
fn lcRow(d: f32, h: f32, p: f32, fp: f32) -> f32 { return mix(lcBar(d, h, fp), 2.0 * h / p, smoothstep(0.35 * p, 1.2 * p, fp)); }
/** A ring: how far from its line, as a bar. */
fn lcRing(p: vec2f, r: f32, h: f32, fp: f32) -> f32 { return lcBar(length(p) - r, h, fp); }
/** A stroke from a to b. */
fn lcLine(p: vec2f, a: vec2f, b: vec2f, h: f32, fp: f32) -> f32 { let q = b - a; let t = sat(dot(p - a, q) / dot(q, q)); return lcBar(length(p - a - q * t), h, fp); }
/** White pattern burnt into glass, as on the Student Learning Centre: flat-sided patches some 70 cm across with clear glass round them, no two alike, many of them only an outline; `much` = share of the places that have one. How much of the pixel is white. */
fn fritAt(uv: vec2f, much: f32, fp: f32) -> f32 {
  let mean = 0.4 * much; if (fp > 0.7) { return mean; }
  let S = vec2f(0.75, 0.62); let c = floor(uv / S); var q = array<vec2f, 9>(); var near_ = 1e9; var at = 0u;
  for (var i = 0u; i < 9u; i++) { let k = c + vec2f(f32(i % 3u) - 1.0, f32(i / 3u) - 1.0); q[i] = (k + 0.5 + 0.94 * (vec2f(hash2f(k + 71.0), hash2f(k + 173.0)) - 0.5)) * S - uv; let l = dot(q[i], q[i]); if (l < near_) { near_ = l; at = i; } }
  let own = c + vec2f(f32(at % 3u) - 1.0, f32(at / 3u) - 1.0); let kind = hash2f(own + 311.0) / much; if (kind > 1.0) { return mix(0.0, mean, smoothstep(0.25, 0.7, fp)); }
  var e = 1e9; for (var i = 0u; i < 9u; i++) { if (i != at) { e = min(e, dot(0.5 * (q[i] + q[at]), normalize(q[i] - q[at]))); } }
  let w = max(fp, 1e-3); let gap = 0.035 + 0.075 * hash2f(own + 457.0); let ring = select(0.0, sat((e - gap - 0.055) / w + 0.5), kind > 0.55); return mix(sat((e - gap) / w + 0.5) - ring, mean, smoothstep(0.25, 0.7, fp));
}
/** A cast rosette: ring, eight petals, boss. */
fn lcRose(p: vec2f, r: f32, fp: f32) -> f32 { let l = length(p); let a = atan2(p.y, p.x) * 1.2732395; let w = abs(a - floor(a + 0.5)) * 0.7853982 * l; return max(max(lcBar(l - r, 0.12 * r, fp), lcBar(w, (0.05 + 0.1 * smoothstep(0.75, 0.45, l / r)) * r, fp) * step(l, r)), lcBar(l, 0.24 * r, fp)); }
/** A scroll that rolls up round c: two turns, s = which way. */
fn lcCurl(p: vec2f, c: vec2f, r: f32, s: f32, h: f32, fp: f32) -> f32 { let q = (p - c) * vec2f(s, 1.0); let l = length(q); let a = atan2(q.y, q.x) / 6.2831853 + 0.5; return max(lcBar(l - r * (1.0 - 0.42 * a), h, fp), max(lcBar(l - r * (0.58 - 0.34 * a), h, fp) * step(l, 0.6 * r), lcBar(l, 0.16 * r, fp))); }
/** The ironwork of Osgoode Hall, 1867: 5 fence, 6 leaf of a gate, 7 what stands over the gate. As laceAt. */
fn osgoodeAt(kind: u32, uv: vec2f, fp: f32) -> vec3f {
  let v = uv.y;
  if (kind == 5u) { // fluted columns with a spear between any two, a rail that runs through their knobs, a band of rosettes; finials on the cornice
    let p = 0.3; let x = uv.x - (floor(uv.x / p) + 0.5) * p; let y = uv.x - floor(uv.x / p + 0.5) * p; let far = smoothstep(0.08, 0.3, fp);
    if (v > 1.9) { let t = v - 1.99; let stem = max(lcBar(y, 0.014, fp) * step(t, 0.2), max(lcBar(length(vec2f(y, t - 0.13) * vec2f(0.55, 1.0)), 0.03, fp), lcBar(length(vec2f(y, t - 0.22) * vec2f(1.0, 0.5)), 0.024, fp))); return vec3f(mix(stem, 0.13 * step(t, 0.26), far), clamp(y / 0.03, -1.0, 1.0), 0.0); }
    if (v > 1.56) { let c = v - 1.73; let rows = max(lcBar(v - 1.58, 0.022, fp), lcBar(v - 1.885, 0.02, fp)); let all = max(max(rows, lcBar(x, 0.026, fp)), lcRose(vec2f(y, c), 0.108, fp)); return vec3f(mix(all, 0.52, far), clamp(select(y, x, abs(x) < 0.03) / 0.03, -1.0, 1.0) * step(rows, 0.5) * 0.8, 0.0); }
    var h = 0.031 - 0.005 * v; h = max(h, 0.056 - 0.34 * v); h = max(h, 0.05 * step(abs(v - 1.5), 0.05)); h = max(h, 0.04 * step(abs(v - 1.36), 0.016)); h = max(h, 0.052 * sqrt(sat(1.0 - sq((v - 0.78) / 0.045)))); let a = lcRow(x, h, p, fp);
    let t = (v - 0.99) / 0.19; var g = select(0.0, 0.0105, v < 1.0); if (t > 0.0 && t < 1.0) { g = 0.026 * select((1.0 - t) / 0.7, 0.35 + 0.65 * t / 0.3, t < 0.3); } g = max(g, 0.019 * sqrt(sat(1.0 - sq((v - 0.95) / 0.02)))); let b = lcRow(y, g, p, fp); let rail = lcBar(v - 0.78, 0.013, fp);
    let flutes = sin(clamp(x / h, -1.0, 1.0) * 7.0) * 0.35 * smoothstep(0.012, 0.004, fp) * step(abs(v - 0.78), 0.62) * step(0.06, abs(v - 0.78)); return vec3f(1.0 - (1.0 - a) * (1.0 - b) * (1.0 - rail), clamp(select(x / h, y / max(g, 1e-3), b > a) + flutes, -1.0, 1.0) * step(rail, 0.5), 0.0);
  }
  if (kind == 6u) { // a lattice of ovals below, a wheel in an oval of leaves between two narrow panels, four rosettes on top; its frame is built
    let x = uv.x - 0.62; let ax = abs(x); let s = select(-1.0, 1.0, x > 0.0); let q = vec2f(ax, v); let far = smoothstep(0.03, 0.12, fp); var a = 0.0;
    if (v < 0.58) {
      let p = 0.155; let c = uv.x - (floor(uv.x / p) + 0.5) * p; let e = uv.x - floor(uv.x / p + 0.5) * p; let d = uv.x - (floor(uv.x / 0.052) + 0.5) * 0.052;
      a = max(max(lcRing(vec2f(c, v - 0.24), 0.083, 0.011, fp), lcRing(vec2f(c, v - 0.39), 0.083, 0.011, fp)), max(lcRing(vec2f(e, v - 0.315), 0.062, 0.01, fp), max(lcBar(length(vec2f(e, v - 0.315)), 0.024, fp), lcBar(length(vec2f(c, v - 0.24)), 0.02, fp))));
      a = max(a, max(max(lcBar(length(vec2f(d, v - 0.075)), 0.017, fp), lcBar(length(vec2f(d, v - 0.54)), 0.017, fp)), max(lcBar(v - 0.125, 0.014, fp), lcBar(v - 0.5, 0.014, fp)))); return vec3f(mix(a, 0.5, far), 0.0, 0.0);
    }
    if (v > 2.06) { let c = uv.x - (floor(uv.x / 0.31) + 0.5) * 0.31; let e = uv.x - floor(uv.x / 0.31 + 0.5) * 0.31; a = max(lcRose(vec2f(c, v - 2.21), 0.112, fp), lcBar(e, 0.016, fp)); return vec3f(mix(a, 0.5, far), 0.0, 0.0); }
    let m = q - vec2f(0.0, 1.32);
    if (ax > 0.35) { // narrow panel: a stem with leaves, a star at either end
      let w = ax - 0.475; let k = abs(m.y); a = lcBar(ax - 0.35, 0.012, fp); if (k > 0.5) { let c = vec2f(w, k - 0.61); a = max(max(a, lcBar(k - 0.5, 0.012, fp)), max(max(lcBar((c.x + c.y) * 0.7071, 0.012, fp), lcBar((c.x - c.y) * 0.7071, 0.012, fp)), lcBar(length(c), 0.034, fp))); }
      else { let j = 0.25; let y = m.y - (floor(m.y / j) + 0.5) * j; a = max(max(a, lcBar(w, 0.011, fp)), max(lcCurl(vec2f(abs(w), abs(y)), vec2f(0.055, 0.055), 0.044, 1.0, 0.0085, fp), lcBar(length(vec2f(w, y) * vec2f(1.0, 0.6)), 0.03, fp))); }
      return vec3f(mix(a, 0.45, far), 0.0, 0.0);
    }
    let l = length(m); let oval = (length(m / vec2f(0.33, 0.68)) - 1.0) * 0.42; a = lcBar(oval, 0.013, fp);
    if (l < 0.3) { a = max(a, max(lcBar(l - 0.27, 0.025, fp), max(lcRose(m, 0.17, fp), lcRing(m, 0.215, 0.007, fp)))); }
    else if (oval < 0.0) { let k = abs(m.y); a = max(a, max(lcBar(ax, 0.014, fp), max(lcCurl(vec2f(ax, k), vec2f(0.085, 0.385), 0.07, 1.0, 0.012, fp), lcCurl(vec2f(ax, k), vec2f(0.07, 0.515), 0.055, -1.0, 0.011, fp)))); a = max(a, max(lcCurl(vec2f(ax, k), vec2f(0.19, 0.3), 0.045, -1.0, 0.01, fp), lcBar(length(vec2f(ax, k - 0.6) * vec2f(1.0, 0.5)), 0.022, fp))); }
    else { a = max(a, lcCurl(vec2f(ax, abs(m.y)), vec2f(0.27, 0.62), 0.05, 1.0, 0.011, fp)); }
    return vec3f(mix(a, 0.45, far), 0.0, 0.0);
  }
  // over the gate, uv.x from its middle: nine arches with a finial in each, the upper beam, scrolls that rise towards the middle
  let far = smoothstep(0.05, 0.16, fp); let ax = abs(uv.x);
  if (v < 0.56) {
    let p = 0.332; let c = uv.x - floor(uv.x / p + 0.5) * p; let e = uv.x - (floor(uv.x / p) + 0.5) * p; let r = length(vec2f(c, v - 0.375)); let post = lcBar(e, 0.019 + 0.012 * step(v, 0.05) + 0.012 * step(abs(v - 0.35), 0.02), fp) * step(v, 0.39);
    let arch = max(lcBar(r - 0.143, 0.018, fp) * step(0.36, v), sat((r - 0.143) / max(fp, 1e-3)) * step(0.375, v)); let f = max(lcBar(c, 0.013, fp) * step(v, 0.22), max(lcBar(length(vec2f(c, v - 0.14) * vec2f(0.5, 1.0)), 0.028, fp), lcBar(length(vec2f(c, v - 0.215) * vec2f(1.0, 0.5)), 0.026, fp)));
    return vec3f(mix(max(post, max(arch, f)), 0.42, far), clamp(e / 0.02, -1.0, 1.0) * post, 0.0);
  }
  let y = v - 0.66; let q = vec2f(ax, y); let top = 0.06 + 0.4 * exp(-sq(sq(ax / 0.78))); let steep = 2.05 * ax * sq(ax / 0.78) * exp(-sq(sq(ax / 0.78))); // the outer stem, and how steep it falls
  var a = lcBar((y - top) / sqrt(1.0 + sq(steep)), 0.016, fp) * step(ax, 1.14); a = max(a, lcBar(ax, 0.014, fp) * step(y, 0.5));
  a = max(a, max(lcRing(vec2f(uv.x - 0.055, y - 0.2), 0.15, 0.018, fp), lcRing(vec2f(uv.x + 0.055, y - 0.2), 0.15, 0.018, fp))); // two letters that hold each other
  a = max(a, max(lcCurl(q, vec2f(0.36, 0.25), 0.135, 1.0, 0.018, fp), max(lcCurl(q, vec2f(0.36, 0.06), 0.055, -1.0, 0.014, fp), max(lcCurl(q, vec2f(0.6, 0.2), 0.11, -1.0, 0.017, fp), lcCurl(q, vec2f(0.8, 0.11), 0.082, 1.0, 0.015, fp)))));
  a = max(a, max(lcCurl(q, vec2f(0.97, 0.065), 0.055, -1.0, 0.013, fp), max(lcCurl(q, vec2f(0.5, 0.075), 0.06, 1.0, 0.014, fp), lcCurl(q, vec2f(0.24, 0.41), 0.05, 1.0, 0.013, fp))));
  let leaves = array<vec3f, 9>(vec3f(0.33, 0.47, 0.034), vec3f(0.46, 0.44, 0.036), vec3f(0.58, 0.385, 0.036), vec3f(0.7, 0.32, 0.034), vec3f(0.81, 0.245, 0.031), vec3f(0.92, 0.175, 0.028), vec3f(1.05, 0.11, 0.026), vec3f(1.14, 0.045, 0.028), vec3f(0.47, 0.29, 0.03));
  for (var i = 0u; i < 9u; i++) { a = max(a, lcBar(length((q - leaves[i].xy) * mat2x2f(0.8, 0.45, -0.75, 1.3)), leaves[i].z, fp)); }
  return vec3f(mix(a, 0.5 * step(y, top), far) * step(0.0, y), 0.0, 0.0);
}
/** x: how much of the pixel is there, yz: how its surface leans to the right and up. uv in metres from the foot. */
fn laceAt(kind: u32, uv: vec2f, fp: f32) -> vec3f {
  if (kind > 4u) { return osgoodeAt(kind, uv, fp); }
  if (kind == 1u) { // cast iron of 1867: pickets with spear heads, short ones between them, rings between two rails
    let p = 0.15; let v = uv.y; let x = uv.x - floor(uv.x / p + 0.5) * p; let y = uv.x - (floor(uv.x / p) + 0.5) * p; let t = (v - 1.34) / 0.22; let q = (v - 0.4) / 0.14;
    var h = select(0.0, 0.0098, v < 1.36); if (t > 0.0 && t < 1.0) { h = 0.031 * select((1.0 - t) / 0.66, 0.3 + 0.7 * t / 0.34, t < 0.34); } h = max(h, 0.021 * sqrt(sat(1.0 - sq((v - 0.74) / 0.026)))); let a = lcRow(x, h, p, fp);
    var g = select(0.0, 0.0075, v < 0.41); if (q > 0.0 && q < 1.0) { g = 0.02 * select((1.0 - q) / 0.66, 0.4 + 0.6 * q / 0.34, q < 0.34); } let b = lcRow(y, g, p, fp);
    let r = length(vec2f(y, v - 1.12)); let c = mix(lcBar(r - 0.06, 0.0078, fp), 0.2 * step(abs(v - 1.12), 0.07), smoothstep(0.05, 0.18, fp)); let rails = max(lcBar(v - 0.13, 0.016, fp), max(lcBar(v - 1.035, 0.014, fp), lcBar(v - 1.205, 0.014, fp)));
    return vec3f(1.0 - (1.0 - a) * (1.0 - b) * (1.0 - c) * (1.0 - rails), clamp(select(x / max(h, 1e-3), y / max(g, 1e-3), b > a), -1.0, 1.0) * step(rails, 0.5), 0.0);
  }
  // stone balusters, turned: a foot, a belly, a neck
  let p = 0.29; let x = uv.x - (floor(uv.x / p) + 0.5) * p; let v = sat(uv.y / 0.62); let h = mix(mix(0.058, 0.105, smoothstep(0.08, 0.3, v)), 0.05, smoothstep(0.34, 0.74, v)) + 0.04 * smoothstep(0.86, 0.9, v) + 0.045 * smoothstep(0.1, 0.06, v);
  return vec3f(lcRow(x, h, p, fp), clamp(x / h, -1.0, 1.0), 0.4 * (0.4 - v) * step(0.1, v) * step(v, 0.86));
}
/** Weather beacon, uv.x < 0.5: the lamp on top (green = clear, red = cloudy, flashing red = rain, flashing white = snow), else the rings below it, uv.y = how high up: their light runs up while it gets warmer, down while it cools. */
fn beaconAt(uv: vec2f) -> vec3f {
  let t = frame.camPos.w; let hour = frame.misc.y; let gain = 0.35 + 0.65 * frame.sunDir.w;
  if (uv.x < 0.5) {
    let wet = max(frame.wx0.x, frame.wx0.y) > 0.04; let snow = frame.wx0.y > frame.wx0.x; let c = select(select(vec3f(0.04, 1.0, 0.16), vec3f(1.0, 0.045, 0.02), frame.wx2.z > 0.55 || wet), vec3f(1.0, 0.97, 0.9), wet && snow);
    return c * 26.0 * gain * select(1.0, smoothstep(-0.12, 0.12, sin(t * 3.6)) * 0.97 + 0.03, wet);
  }
  let up = hour > 4.5 && hour < 14.5; let down = hour > 15.5 || hour < 3.5; let run = fract(uv.y * 1.0 + select(select(0.0, t * 0.42, down), -t * 0.42, up)); let on = select(1.0, smoothstep(0.0, 0.08, run) * smoothstep(0.62, 0.5, run), up || down);
  return vec3f(1.0, 0.9, 0.72) * 9.0 * gain * (0.05 + 0.95 * on);
}
/** Running line of lights, 62 cm high, uv in metres: nine rows of dots, the letters in the middle seven (words and their packing: src/render/led.ts). */
const TICKER: f32 = 0.85; // metres a second
fn tickerAt(uv: vec2f, fp: f32) -> vec3f {
  let p = 0.0689; let n = f32(LED_COLS); let x = vec2f(uv.x + fract(frame.camPos.w * TICKER / (n * p)) * n * p, uv.y) / p; let row = i32(floor(x.y)) - 1; let c = floor(x.x); let k = u32(c - floor(c / n) * n); let inside = row >= 0 && row < 7;
  let on = select(0.0, f32((LED_DOTS[k / 4u] >> (8u * (k % 4u) + u32(clamp(6 - row, 0, 6)))) & 1u), inside); let q = length(fract(x) - 0.5) * p;
  let dots = mix(0.62 * on, on * smoothstep(0.031, 0.024, q), smoothstep(0.045, 0.02, fp)); let line = select(0.0, 0.2, inside); return vec3f(1.0, 0.9, 0.93) * 4.2 * mix(1.0, 0.26, frame.sunDir.w) * mix(dots, line, smoothstep(0.09, 0.28, fp));
}
