// What the road does to a vehicle: dust from above, spray behind the wheels and on the tail, salt in winter, beads of rain; and what is in its paint.
// Every vehicle has its share drawn from its seed, so the near and the far model agree. WEAR comes from src/models/vehicles/kit/wear.ts: front axle,
// rear axle, tail (z), then how it is treated: 0 private car, 1 works for its living, 2 looked after, 3 has a depot.
#include "plates"
#include "blinds"
/** Share of the snow that stays on: whoever drives has cleared it off, and the wind takes the rest. */
var<private> gShed: f32 = 1.0;

/** A direction in the world as the vehicle has it (front = -z), and back. */
fn inCar(I: Inst, v: vec3f) -> vec3f {
  let s = sin(I.yaw); let c = cos(I.yaw); let a = vec3f(c * v.x - s * v.z, v.y, s * v.x + c * v.z); let sp = sin(I.pitch); let cp = cos(I.pitch); return vec3f(a.x, cp * a.y + sp * a.z, cp * a.z - sp * a.y);
}
fn outOfCar(I: Inst, v: vec3f) -> vec3f {
  let sp = sin(I.pitch); let cp = cos(I.pitch); let a = vec3f(v.x, cp * v.y - sp * v.z, sp * v.y + cp * v.z); let s = sin(I.yaw); let c = cos(I.yaw); return vec3f(c * a.x + s * a.z, a.y, c * a.z - s * a.x);
}
/** How far winter has got: salt on the roads, more of it while snow lies. */
fn salty() -> f32 { return max(0.6 * step(2.5, frame.misc.z), sat(frame.wx1.x * 1.5)); }
/** How much dust there is on this vehicle (x) and how much road (y), 0..1: a few come from the wash, most are lightly dusty, one in ten is filthy. */
fn soilOf(key: u32, habit: f32) -> vec2f {
  let a = select(hash1(key, 201u), 0.55, habit > 2.5); let x = pow(a, select(select(select(1.0, 0.75, habit == 0.5), 0.55, habit == 1.0), 2.2, habit == 2.0)); let cold = salty() * smoothstep(0.08, 0.4, x);
  let dust = 0.015 + 0.75 * x * x * x * x; let mud = smoothstep(0.48, 1.0, x) * (0.5 + 0.5 * hash1(key, 202u)); return vec2f(1.0 - (1.0 - dust) * (1.0 - 0.45 * cold), 1.0 - (1.0 - mud) * (1.0 - 0.6 * cold));
}
/** What a wheel throws up behind itself: `d` metres behind the axle, `h` above the road. It climbs as it goes back, and thins out. */
fn plume(d: f32, h: f32, reach: f32) -> f32 { let b = d - 0.36; let top = (0.46 + 0.3 * sat(b * 0.9)) * reach; return smoothstep(-0.1, 0.14, b) * exp(-1.1 * max(b, 0.0)) * smoothstep(top * 1.3, top * 0.45, h); }
/** Flakes in the paint. White is mostly plain, silver and grey never, of the rest most have some. */
fn flakesIn(tint: vec3f, key: u32) -> f32 {
  let hi = max(tint.x, max(tint.y, tint.z)); let hue = (hi - min(tint.x, min(tint.y, tint.z))) / max(hi, 1e-4); let l = lum(tint); let r = hash1(key, 203u);
  if (l > 0.5) { return 0.16 * step(r, 0.3); } if (hue < 0.4) { return select(0.85, 0.5 * step(r, 0.6), l < 0.01); } return 0.65 * step(r, 0.75);
}
/** Beads of water on a waxed surface: slope along p, and whether there is one. */
fn beadAt(p: vec2f, size: f32, key: u32, much: f32) -> vec3f {
  let c = p / size; let i = vec2i(floor(c)); let h = hashU3(bitcast<u32>(i.x), bitcast<u32>(i.y), key); let r = 0.16 + 0.3 * sq(uf(h)); let o = (vec2f(uf(pcg(h)), uf(pcg(h + 1u))) - 0.5) * (1.0 - 2.0 * r); let d = (fract(c) - 0.5 - o) / r; let l = dot(d, d);
  return select(vec3f(0.0), vec3f(d * 0.75, 1.0), l < 1.0 && uf(pcg(h + 2u)) < much);
}

/** Wheels and window trim in the finish that somebody has bought: every fifth car has all of it in black, the others silver, grey or polished. */
fn finished(s0: Surf, m: MatRec, I: Inst) -> Surf {
  var s = s0; let key = u32(I.seed * 16777216.0); let r = hash1(key, 231u); let dark = lum(m.color) < 0.1;
  if (r > 0.8) { return Surf(vec3f(0.011, 0.011, 0.012), 0.14, s.n, 0.0, s.emissive, CLS_STD, s.sun, s.ao); }
  let q = hash1(key, 232u); if ((m.flags & 0x10000u) != 0u) { if (dark) { if (q > 0.62) { s.albedo = vec3f(0.62, 0.63, 0.65); s.metal = 1.0; s.rough = 0.16; } } else if (q > 0.7) { s.albedo = vec3f(0.4, 0.41, 0.42); s.rough = 0.34; } return s; }
  if (q > 0.6) { s.cls = CLS_STD; }
  if (dark) { if (q > 0.66) { s.albedo = vec3f(0.33, 0.34, 0.35); s.metal = 0.88; s.rough = 0.3; } else if (q > 0.6) { s.metal = 0.8; s.rough = 0.33; } } else if (q > 0.82) { s.albedo = vec3f(0.56, 0.57, 0.59); s.metal = 1.0; s.rough = 0.17; } else if (q > 0.6) { s.albedo = vec3f(0.052, 0.053, 0.057); s.metal = 0.8; s.rough = 0.33; }
  return s;
}
/** How much of a spot on the roof belongs to a pane of glass: 1 in the middle, 0 on the metal. p = x and z on the body. */
fn roofPane(p: vec2f, row: u32, key: u32, fp: f32) -> f32 {
  let R = ROOF[row]; if (hash1(key, 233u) >= R.w) { return 0.0; } let half_ = vec2f(R.z, (R.y - R.x) * 0.5); let q = abs(vec2f(p.x, p.y - (R.x + R.y) * 0.5)) - half_ + 0.07; let d = length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0) - 0.07; return smoothstep(fp + 0.001, -fp - 0.001, d);
}

/** A surface of a vehicle as it looks after some weeks in town. Needs s.n in the world; changes it where drops sit. */
fn roadWorn(s0: Surf, m: MatRec, I: Inst, w: vec3f, uv: vec2f, toCam: vec3f, fp: f32) -> Surf {
  var s = s0; if (((I.bits >> 29u) & 1u) != 0u || (m.flags & 32u) != 0u) { return s; } // a bike with somebody on it, or the inside of a car
  var q = inCar(I, w - I.pos); let n = inCar(I, s.n); let blind = m.misc < -1.5 && uv.x > 6.0; let paint = (m.misc < 0.0 && m.misc > -1.5) || (blind && uv.x > 32.0); var row = 0u; if (blind) { row = select(select(WEAR_TRAM.x, WEAR_TRAM.y, uv.x > 40.0), 0u, uv.x > 48.0); } else if (paint && uv.x > 16.0) { row = u32((uv.x + 16.0) / 32.0); q = vec3f(q.x, uv.y, uv.x - 32.0 * f32(row)); }
  let W = WEAR[row]; let key = u32(I.seed * 16777216.0); let soil = soilOf(key, W.w); let cold = salty(); let wet = frame.wx0.z; let top = smoothstep(0.3, 0.9, n.y); let up = max(1.0 - abs(n.y), 0.0);
  gShed = select(1.0, 0.42 * smoothstep(-1.1, -0.2, q.z), (I.bits & 0x800u) == 0u); // the bonnet is warm
  // one pair of coordinates for sides, top and ends, so that no pattern is ever drawn out into streaks
  let at = vec2f(q.z + q.x * 0.73, q.y + q.x * 0.41) + vec2f(hash1(key, 204u), hash1(key, 205u)) * 37.0; let close = smoothstep(0.03, 0.006, fp);
  var big = 0.5; var mid = 0.5; var run = 0.5; var grain = 0.5;
  if (fp < 0.05) { big = vnoise(at * 1.9); mid = vnoise(at.yx * 8.3); run = vnoise(vec2f(at.x * 29.0, at.y * 1.7)); if (fp < 0.008) { grain = mix(0.5, vnoise(at * 61.0) * 0.6 + vnoise(at.yx * 173.0) * 0.4, smoothstep(0.008, 0.003, fp)); } }
  let h = q.y; let back = smoothstep(W.z - 0.4, W.z - 0.06, q.z) * step(0.3, n.z); let reach = select(1.0, 1.35, W.w == 1.0);
  let film = soil.x * (0.12 + 0.5 * top + 0.5 * smoothstep(1.1, 0.2, h) * (1.0 - top) + 0.35 * back) * (0.5 + big) * mix(1.0, 0.82 + 0.36 * run, (1.0 - top) * close) * mix(1.0, 0.8 + 0.4 * grain, close);
  let sill = smoothstep(0.62 * reach, 0.2, h + (mid - 0.5) * 0.24); let road = max(max(sill * 0.75, plume(q.z - W.y, h, reach) * 0.95), max(plume(q.z - W.x, h, reach), back * smoothstep(1.35 * reach, 0.35, h) * 0.8));
  var mud = soil.y * road * (1.0 - top) * (0.45 + 1.1 * mid); mud = sat(mud * (0.88 + 0.24 * run)); mud = sat(mud + (grain - 0.5) * 1.2 * mud * (1.0 - mud));
  let af = sat(film) * 0.42 * (1.0 - 0.65 * wet); let am = mud * 0.8 * (1.0 - 0.4 * wet); let cover = 1.0 - (1.0 - af) * (1.0 - am);
  let dust = mix(vec3f(0.26, 0.247, 0.222), vec3f(0.43, 0.44, 0.45), cold); let grime = mix(vec3f(0.105, 0.098, 0.086), vec3f(0.3, 0.295, 0.285), cold * 0.85) * mix(1.0, 0.5, wet) * (0.85 + 0.3 * grain);
  if (blind) { s.albedo = blindAt(s.albedo, I, uv); } else if (m.misc < -1.5) { s.albedo = plateAt(key, uv, fp); }
  var pane = 0.0; if (paint && !blind && row > 0u && top > 0.4 && h > 1.2) { pane = roofPane(q.xz, row, key, fp); s.albedo = mix(s.albedo, vec3f(0.007, 0.0075, 0.008), pane); }
  let base = s.albedo; s.albedo = mix(mix(base, dust, af), grime, am);
  if (!paint) { if (s.cls == CLS_STD) { s.metal *= 1.0 - cover; } s.rough = mix(s.rough, max(s.rough, 0.7), sat(cover * 1.3)); }
  else {
    let k = select(0.0, select(flakesIn(unpackRgb(I.tint), key), 0.0, W.w == 1.0 && lum(base) > 0.5), (m.flags & 1u) != 0u) * (1.0 - pane);
    s.cls = CLS_COAT; s.rough = 0.02 + 0.22 * am * am; s.metal = bodyPaint(k * (1.0 - cover), mix(1.0 - sat(1.15 * cover), 1.0 - 0.5 * cover, wet));
    if (k > 0.0 && fp < 0.006 && frame.keyCol.w > 0.5) { // single flakes catch the sun, for whoever stands close. The lighting multiplies this with sun and shadow
      let c = max(fp, 0.0009); let g = exp2(ceil(log2(c))); let a = abs(n); let p = select(select(q.xy, q.zy, a.x > a.z), q.xz, a.y > max(a.x, a.z)); let i = vec2i(floor(p / g)); let r = hashU3(bitcast<u32>(i.x), bitcast<u32>(i.y), key);
      let lean = (vec2f(uf(r), uf(pcg(r))) - 0.5) * 0.56; let f = normalize(onb(s.n) * vec3f(lean, 1.0)); let hit = smoothstep(0.9988, 0.9999, dot(f, normalize(normalize(toCam) + frame.keyDir.xyz)));
      s.sun *= 1.0 + hit * smoothstep(0.006, 0.0025, fp) * (1.0 - cover) * min(k * 0.12 / (lum(s.albedo) + 0.004), 14.0);
    }
  }
  // rain stands in beads on wax and glass, thicker on top than on the sides
  if (wet > 0.05 && fp < 0.0032 && (paint || m.metal > 0.5) && s.rough < 0.3) {
    let a = abs(n); let flat_ = a.y > max(a.x, a.z); let p = select(select(q.xy, vec2f(q.z, q.y * 0.8), a.x > a.z), q.xz, flat_); let much = mix(0.35, 0.9, top) * (0.35 + 1.3 * vnoise(p * 7.0 + soil * 19.0)); /* here more, there fewer, never by the square */ var b = beadAt(p, 0.0085, key, much); let c = beadAt(p + 3.7, 0.0047, key + 7u, much); if (b.z == 0.0) { b = c; }
    let k = b.z * smoothstep(0.0032, 0.0014, fp) * smoothstep(0.05, 0.5, wet);
    if (k > 0.0) { let t = select(select(vec3f(b.x, b.y, 0.0), vec3f(0.0, b.y, b.x), a.x > a.z), vec3f(b.x, 0.0, b.y), flat_); s.n = normalize(s.n + outOfCar(I, t) * k); }
  }
  return s;
}
#ifdef CABIN
/** Whether a wiper of a bus, truck or tram goes over the place `d` from its pivot (1 = in the middle of its way); `up` is the same height along the glass. The numbers are those of `cleared` in kit/wiper-list.ts. */
fn swept(d: vec3f, up: f32, high: f32, ends: vec2f, turn: f32, edge: f32) -> f32 {
  if (turn > 5.0) { let half = turn - 9.0; let s = d.x / high; let y = up - high * (sqrt(max(1.0 - s * s, 0.0)) - cos(half)); return smoothstep(ends.x - edge, ends.x, y) * smoothstep(ends.y + edge, ends.y, y) * smoothstep(high * sin(half) + edge, high * sin(half), abs(d.x)); }
  let l = sqrt(max(dot(d, d) - high * high, 1e-4)); let a = (atan2(up, d.x * sign(turn)) - atan2(high, l)) * l; let far = 1.42 * abs(turn) * l; // (metres along its way)
  return smoothstep(ends.x - edge, ends.x, l) * smoothstep(ends.y + edge, ends.y, l) * smoothstep(-edge, 0.0, a) * smoothstep(far + edge, far, a);
}
/** A pane of a vehicle: dust that the wipers leave in the corners, beads of rain, and snow where nobody has driven for a while. `c` cabin, `v` vehicle. */
fn wornPane(s0: Surf, c: u32, v: u32, w: vec3f, fp: f32) -> Surf {
  let I = insts[v & 0xfffffu]; var s = s0; let q = inCar(I, w - I.pos); let n = inCar(I, s.n); let key = u32(I.seed * 16777216.0); let trade = cabs[c].more.z; let wet = frame.wx0.z;
  let soil = soilOf(key, select(select(select(0.0, 1.0, trade == 4.0), 2.0, trade == 1.0 || trade == 2.0 || trade == 6.0), 3.0, trade == 3.0 || trade == 5.0));
  let ahead = n.z < -0.3; let k = cabs[c].shell.x / 0.8; let e = vec2f(q.x / k, (q.y - cabs[c].screen.z) / sqrt(max(1.0 - n.y * n.y, 0.05)) + 0.05); // along the windscreen, from the foot of the wipers
  let a = e - vec2f(-0.57, 0.0); let b = e - vec2f(0.0, 0.0); let ra = length(a); let rb = length(b); let edge = 0.012 + fp;
  var wiped = f32(ahead) * max(smoothstep(0.86, 0.86 - edge, ra) * smoothstep(0.02, 0.06, a.x / max(ra, 0.05)) * smoothstep(0.21, 0.24, ra), smoothstep(0.69, 0.69 - edge, rb) * smoothstep(0.02, 0.06, b.x / max(rb, 0.05)) * smoothstep(0.17, 0.2, rb));
  let o = cbCount() + c; if (ahead && cabs[o].shell.z != 0.0) { let A = cabs[o]; let t = sqrt(max(1.0 - n.y * n.y, 0.05)); let da = q - A.hip.xyz; let db = q - A.screen.xyz; wiped = swept(da, da.y / t, A.hip.w, A.shell.xy, A.shell.z, edge); if (A.tail.z != 0.0) { wiped = max(wiped, swept(db, db.y / t, A.screen.w, A.tail.xy, A.tail.z, edge)); } }
  let film = sat((0.1 + 0.9 * soil.x) * (0.35 + 0.3 * f32(ahead) + 0.5 * soil.y * step(0.3, n.z)) * (0.6 + 0.8 * vnoise(vec2f(q.z + q.x, q.y + q.x * 0.4) * 5.0 + soil * 40.0))) * (1.0 - 0.88 * wiped) * (1.0 - 0.7 * wet);
  s.albedo = mix(s.albedo, mix(vec3f(0.3, 0.27, 0.225), vec3f(0.43, 0.44, 0.45), salty()), film * 0.4); s.emissive *= 1.0 - 0.4 * film;
  let parked = (I.bits & 0x800u) != 0u;
  if (parked && frame.wx1.x > 0.02 && n.y > 0.17) { let keep = gKeep; gKeep = 0.92; var t = s; t.cls = CLS_STD; t = applyWeather(t, w, s.n, sat(0.7 + n.y), fp); gKeep = keep; if (t.cls == CLS_SNOW) { return t; } }
  if (wet > 0.05 && fp < 0.0032) {
    let g = abs(n); let flat_ = g.y > max(g.x, g.z); let p = select(select(q.xy, vec2f(q.z, q.y * 0.8), g.x > g.z), q.xz, flat_); var d = beadAt(p, 0.0085, key, 0.85); let d2 = beadAt(p + 3.7, 0.0047, key + 7u, 0.85); if (d.z == 0.0) { d = d2; }
    let m = d.z * smoothstep(0.0032, 0.0014, fp) * smoothstep(0.05, 0.5, wet) * (1.0 - wiped * f32(!parked));
    if (m > 0.0) { let t = select(select(vec3f(d.x, d.y, 0.0), vec3f(0.0, d.y, d.x), g.x > g.z), vec3f(d.x, 0.0, d.y), flat_); s.n = normalize(s.n + outOfCar(I, t) * m); }
  }
  return s;
}
#endif
