// People inside the shops around you. They are drawn before everything else into a picture of their own, light and distance per pixel; the wall
// shader puts them into the room behind the glass, in front of or behind what stands there (`shopRoom` in front.wgsl).
#include "frame"
#include "rooms"
#include "bones"
#include "lids"
struct Guest {
  /** point on the floor in the world */ pos: vec3f, yaw: f32, /** the same point in the room: from its left wall, up, behind the glass */ at: vec3f, fade: f32,
  /** size of the room */ room: vec3f, scale: f32, /** along the front, left to right */ along: vec2f, ta: f32, tb: f32,
  fa: u32, fb: u32, base: u32, look: u32, /** lamps of the room: mean light */ lamp: vec3f, blend: f32, /** 0-7 layer of the room, 8 mirrored, 9 the light pulses, 10 somebody from the street on their way through the door, or what they carry: for them `base` is where their pose begins in `palette`, tb, fa, fb (all as f32) where they were in the last frame and ta their yaw then; 11 they are new; 16-23 seed */ kind: u32, power: f32, /** half the size of a carton */ box: vec2f,
  // 13, 14: an escalator carries them up, down. An escalator itself: `pos` its lower comb, `yaw` where it climbs, `scale` its rise, `ta` how far the steps have moved on, `tb` how far its handrails
}
var<storage, read> guests: array<Guest>;
/** Poses of the people on the street, now and in the last frame. */
var<storage, read> palette: array<vec4f>;
var<storage, read> palettePrev: array<vec4f>;
var peopleTex: texture_2d_array<f32>;
var peopleTexSampler: sampler;
var wearTex: texture_2d_array<f32>;
var wearTexSampler: sampler;
var paintTex: texture_2d<f32>;
#include "looks"
struct Shown { @invariant @builtin(position) position: vec4f, @location(0) w: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) @interpolate(flat) i: u32, /** where that was in the last frame */ @location(4) p: vec3f, /** 1 on the head, -1 on the feet */ @location(5) head: f32, /** see lids.wgsl */ @location(6) lid: vec4f }
fn turned(q: vec3f, yaw: f32) -> vec3f { let s = sin(yaw); let c = cos(yaw); return vec3f(c * q.x + s * q.z, q.y, -s * q.x + c * q.z); }
@vertex fn body(@builtin(instance_index) i: u32, @location(0) aPos: vec3f, @location(1) aNrm: vec4f, @location(2) aUv: vec2f, @location(3) aJoint: vec4u, @location(4) aWeight: vec4f) -> Shown {
  let G = guests[i]; var m: mat3x4f; var m0: mat3x4f; let visits = (G.kind & 1024u) != 0u; let old = visits && (G.kind & 2048u) == 0u; var head = 0.0;
  for (var k = 0u; k < 4u; k++) {
    let w = aWeight[k]; if (w <= 0.0) { continue; } let at = G.base + aJoint[k];
    let b = aJoint[k]; if (b == 5u || b == 6u) { head += w; } else if (b > 28u && b < 35u && b != 31u && b != 32u) { head -= w; }
    if (visits) { let j = G.base + b * 3u; m += mat3x4f(palette[j], palette[j + 1u], palette[j + 2u]) * w; if (old) { m0 += mat3x4f(palettePrev[j], palettePrev[j + 1u], palettePrev[j + 2u]) * w; } continue; }
    var v = boneIn(at, BONES, G.fa, G.ta); if (G.blend > 0.0) { v = v * (1.0 - G.blend) + boneIn(at, BONES, G.fb, G.tb) * G.blend; } m += v * w;
  }
  var p = vec4f(aPos, 1.0); var nrm = aNrm.xyz; var o: Shown; o.lid = eyeMark(aNrm.w, aJoint, G.look & 0x7fffffffu, frame.camPos.w, 0.0, &p, &nrm);
  let q = vec3f(dot(m[0], p), dot(m[1], p), dot(m[2], p)) * G.scale; let n = vec3f(dot(m[0].xyz, nrm), dot(m[1].xyz, nrm), dot(m[2].xyz, nrm));
  o.w = G.pos + turned(q, G.yaw); o.n = turned(n, G.yaw); o.uv = aUv; o.i = i; o.head = head; o.p = o.w; if (visits) { var q0 = q; if (old) { q0 = vec3f(dot(m0[0], p), dot(m0[1], p), dot(m0[2], p)) * G.scale; } o.p = before(G) + turned(q0, G.ta); } o.position = frame.viewProj * onLand(o.w); return o;
}
fn before(G: Guest) -> vec3f { return vec3f(G.tb, bitcast<f32>(G.fa), bitcast<f32>(G.fb)); }
fn lumi(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
/** `hash1` in common.wgsl: whoever comes in wears what they wore outside. */
fn hashed(h: u32, k: u32) -> f32 { let v = (h + k * 0x9e3779b9u) * 747796405u + 2891336453u; let w = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u; return f32(((w >> 22u) ^ w) >> 8u) * (1.0 / 16777216.0); }
/** The light that falls on something of colour c in the room and goes to the eye. */
fn lit(G: Guest, w: vec3f, n: vec3f, c: vec3f, eye: vec3f, far: f32) -> vec3f {
  // what the walls send back from where they face, the lamps from above, the day from the window
  let q = G.at + inRoom(G, w - G.pos); let m = inRoom(G, n); let R = G.room; let p = clamp(q, vec3f(0.05), R - 0.05); let lamp = lampOf(G); let day = mix(vec3f(lumi(frame.amb.rgb)), frame.amb.rgb, 0.5) * 0.6; /* as roomDay in rooms.wgsl */ let blur = R.y * 0.0625; let id = G.kind & 255u;
  let around = roomLight(roomFar(id, p, m, R, blur), lamp, day) * 0.5 + roomLight(roomFar(id, p, normalize(m + vec3f(0.0, 0.9, 0.0)), R, blur), lamp, day) * 0.3 + roomLight(roomFar(id, p, normalize(m * vec3f(1.0, 0.2, 1.0) + vec3f(0.0, 0.0, 0.6)), R, blur), lamp, day) * 0.2;
  let above = G.lamp * lamp * (0.25 + 1.9 * pow(0.5 + 0.5 * m.y, 2.2)); let sill = day * max(0.3 - 0.7 * m.z, 0.0) * 1.5 / (1.0 + p.z * p.z * 0.3); let low = mix(0.5, 1.0, smoothstep(0.0, 0.9, q.y));
  let rim = pow(1.0 - max(dot(n, eye / far), 0.0), 4.0) * 0.1; return c * (around * 1.05 + above + sill) * low + around * rim;
}
struct Body { c: vec3f, n: vec3f, eye: vec3f, far: f32, /** as in facade.wgsl */ cls: u32 }
/** Direction in the room: along the front, up, away from the street. */
fn inRoom(G: Guest, d: vec3f) -> vec3f { let t = dot(d.xz, G.along); return vec3f(select(t, -t, (G.kind & 256u) != 0u), d.y, dot(d.xz, vec2f(G.along.y, -G.along.x))); }
fn lampOf(G: Guest) -> vec3f {
  var l = vec3f(G.power * 0.95 * (0.35 + 0.65 * frame.sunDir.w)); if ((G.kind & 512u) != 0u) { l *= roomPulse(f32((G.kind >> 16u) & 7u)); } return l;
}
/** Colours and folds, as on the street. */
fn dressed(v: Shown) -> Body {
  let G = guests[v.i]; let layer = (G.look >> 8u) & 63u; let look = G.look & 0x7fffffffu; let lid = lidOver(v.lid); var t = textureSampleBias(peopleTex, peopleTexSampler, select(v.uv, v.lid.xy, lid > 0.0), layer, -0.3); if (lid < 0.0) { t = vec4f(t.rgb * 0.16, 1.0); } let dx = dpdx(v.uv); let dy = dpdy(v.uv); let px = dpdx(v.w); let py = dpdy(v.w);
  let veil = fract(52.9829189 * fract(dot(v.position.xy, vec2f(0.06711056, 0.00583715))) + 0.618034 * f32(frame.count.x & 63u)); if (t.a < 0.5 || veil >= G.fade) { discard; }
  let eye = frame.camPos.xyz - v.w; let far = length(eye); var n = normalize(v.n); if (dot(n, eye) < 0.0) { n = -n; }
  // everybody's own clothes, hair and skin, as in crowd.wgsl
  let D = dress(t.rgb, select(v.uv, v.lid.xy, lid > 0.0), dx, dy, layer, look); var c = D.c; let skin = D.skin; let mx = max(t.r, max(t.g, t.b)); let satu = (mx - min(t.r, min(t.g, t.b))) / max(mx, 0.01);
  if ((look & 0x4000u) != 0u && (G.kind & 1024u) != 0u) { // the dark clothes of a courier, as in crowd.wgsl
    let q = hashed(look, 21u); let l = lumi(t.rgb); let dye = select(select(vec3f(0.021, 0.034, 0.082), vec3f(0.098, 0.05, 0.026), q > 0.36), select(vec3f(0.046, 0.05, 0.058), vec3f(0.024, 0.062, 0.042), q > 0.84), q > 0.62); let legs = smoothstep(1.05, 1.35, t.b / max(t.r, 0.004)) * (1.0 - smoothstep(0.6, 0.8, satu));
    c = mix(mix(c, mix(dye, vec3f(0.03, 0.031, 0.036), 0.8 * legs) * (0.5 + 1.35 * sqrt(l)), smoothstep(0.01, 0.035, l) * (1.0 - smoothstep(0.45, 0.7, abs(v.head)))), c, skin);
  }
  // folds and seams from the picture
  if (far < 14.0 && lid == 0.0) {
    let e = 4.0 / 1024.0; let l0 = sqrt(lumi(t.rgb)); let gx = max(length(dx), e); let gy = max(length(dy), e); let hu = sqrt(lumi(textureSampleGrad(peopleTex, peopleTexSampler, v.uv + vec2f(e, 0.0), layer, vec2f(gx, 0.0), vec2f(0.0, gy)).rgb)) - l0; let hv = sqrt(lumi(textureSampleGrad(peopleTex, peopleTexSampler, v.uv + vec2f(0.0, e), layer, vec2f(gx, 0.0), vec2f(0.0, gy)).rgb)) - l0;
    let g = clamp(vec2f(hu, hv), vec2f(-0.2), vec2f(0.2)) / e * mix(0.03, 0.008, skin) * (1.0 - smoothstep(8.0, 14.0, far)); let r1 = cross(py, n); let r2 = cross(n, px); let det = dot(px, r1); var s = sign(det) * (dot(g, dx) * r1 + dot(g, dy) * r2) / max(abs(det), 1e-12); s *= min(1.0, 0.8 / max(length(s), 1e-4)); n = normalize(n - s);
  }
  var cls = 7u; if (skin > 0.5) { cls = 5u; } else if (v.head > 0.67) { cls = select(0u, 8u, sqrt(lumi(t.rgb)) < 0.5); } return Body(c, n, eye, far, cls);
}
@fragment fn light(v: Shown) -> @location(0) vec4f { let b = dressed(v); let G = guests[v.i]; return vec4f(carried(lit(G, v.w, b.n, b.c, b.eye, b.far), G.kind), b.far); }
/** What an escalator carries tells it by the sign of its green (up) or blue (down), which is otherwise that of its red, and whoever walks by both: the pane they are seen through then knows how they move on the screen (`roomMove` in rooms.wgsl). */
fn carried(c: vec3f, kind: u32) -> vec3f { let q = max(c, vec3f(1e-5)); return vec3f(q.x, select(q.y, -q.y, (kind & 8192u) != 0u), select(q.z, -q.z, (kind & 16384u) != 0u)); }
// whoever comes in or goes out, for the light of the street: colour and kind, then direction and motion
struct Worn { @location(0) a: vec4f, @location(1) b: vec4f }
fn worn(G: Guest, v: Shown, c: vec3f, n: vec3f, cls: u32) -> Worn {
  let m = vec3f(dot(n.xz, G.along), n.y, dot(n.xz, vec2f(-G.along.y, G.along.x))); let k = m / (abs(m.x) + abs(m.y) + abs(m.z)); let e = select((1.0 - abs(k.zx)) * select(vec2f(-1.0), vec2f(1.0), k.xz >= vec2f(0.0)), k.xz, k.y >= 0.0);
  let p = frame.viewProjU * onLand(v.w); let q = frame.prevViewProjU * onLand(v.p); var o: Worn; o.a = vec4f(sqrt(clamp(c, vec3f(0.0), vec3f(0.85))), f32(cls + 1u) / 255.0); o.b = vec4f(e, (p.xy / p.w - q.xy / q.w) * vec2f(0.5, -0.5)); return o;
}
@fragment fn wear(v: Shown) -> Worn { let b = dressed(v); return worn(guests[v.i], v, b.c, b.n, b.cls); }
// the parcel in the arms of a courier: a carton with a strip of tape; or a shut umbrella, which is as thin as a stick
@vertex fn carton(@builtin(instance_index) i: u32, @builtin(vertex_index) v: u32) -> Shown {
  let G = guests[i]; let f = v / 6u; let k = v % 6u; let a = f32(k == 1u || k == 2u || k == 4u) * 2.0 - 1.0; let b = f32(k == 2u || k == 4u || k == 5u) * 2.0 - 1.0; let s = f32(f & 1u) * 2.0 - 1.0; let x = f >> 1u;
  let q = select(select(vec3f(a, b, s), vec3f(a, s, b), x == 1u), vec3f(s, a, b), x == 0u); let n = select(select(vec3f(0.0, 0.0, s), vec3f(0.0, s, 0.0), x == 1u), vec3f(s, 0.0, 0.0), x == 0u); let half_ = vec3f(G.box, G.blend);
  var o: Shown; o.w = G.pos + turned(q * half_, G.yaw); o.p = o.w + before(G) - G.pos; o.n = turned(n, G.yaw); o.uv = vec2f(q.z * half_.z, (q.y - 1.0) * half_.y); o.i = i; o.head = 0.0; o.position = frame.viewProj * onLand(o.w); return o;
}
fn carded(v: Shown) -> vec3f {
  let G = guests[v.i]; let veil = fract(52.9829189 * fract(dot(v.position.xy, vec2f(0.06711056, 0.00583715))) + 0.618034 * f32(frame.count.x & 63u)); if (veil >= G.fade) { discard; }
  let c = pow(vec3f(f32(G.look & 255u), f32((G.look >> 8u) & 255u), f32((G.look >> 16u) & 255u)) / 255.0, vec3f(2.2)); return select(c, vec3f(0.34, 0.21, 0.095), abs(v.uv.x) < 0.025 && v.uv.y > -0.07 && (G.look >> 24u) == 0u);
}
@fragment fn card(v: Shown) -> @location(0) vec4f { let eye = frame.camPos.xyz - v.w; let far = length(eye); return vec4f(lit(guests[v.i], v.w, normalize(v.n), carded(v), eye, far), far); }
@fragment fn wearCard(v: Shown) -> Worn { return worn(guests[v.i], v, carded(v), normalize(v.n), 0u); }
// where they stand, the floor gets a little less light: negative distance
struct Blot { @builtin(position) position: vec4f, @location(0) w: vec3f, @location(1) q: vec2f, @location(2) @interpolate(flat) k: f32 }
fn floorAt(i: u32, v: u32) -> Blot {
  let G = guests[i]; let q = vec2f(f32(v == 1u || v == 2u || v == 4u), f32(v == 2u || v == 4u || v == 5u)) * 2.0 - 1.0; var o: Blot; o.w = G.pos + vec3f(q.x * 0.5, 0.012, q.y * 0.5); o.q = q; o.k = G.fade * 0.62; o.position = frame.viewProj * onLand(o.w); return o;
}
/** In bit 12 of `kind`: the room stands in the picture itself (solids.wgsl). The shade of these guests is drawn by itself. */
const SOLID: u32 = 4096u;
@vertex fn floorQuad(@builtin(instance_index) i: u32, @builtin(vertex_index) v: u32) -> Blot { var o = floorAt(i, v); if ((guests[i].kind & SOLID) != 0u) { o.position = vec4f(0.0, 0.0, -1.0, 1.0); } return o; }
@vertex fn floorQuadSolid(@builtin(instance_index) i: u32, @builtin(vertex_index) v: u32) -> Blot { var o = floorAt(i, v); if ((guests[i].kind & SOLID) == 0u) { o.position = vec4f(0.0, 0.0, -1.0, 1.0); } return o; }
/** The same on the floor of a room that stands there itself: a = how much darker it gets. */
@fragment fn floorDim(v: Blot) -> @location(0) vec4f { let r = 1.0 - min(length(v.q), 1.0); return vec4f(0.0, 0.0, 0.0, r * r * (3.0 - 2.0 * r) * v.k); }
@fragment fn floorDark(v: Blot) -> @location(0) vec4f { let r = 1.0 - min(length(v.q), 1.0); let a = r * r * (3.0 - 2.0 * r) * v.k; if (a < 0.03) { discard; } return vec4f(a, 0.0, 0.0, -length(v.w - frame.camPos.xyz)); }

// escalators (src/shared/rides.ts): the steps are worked out here and move, all else is a mesh that stands still
const RIDE_PITCH: f32 = 0.4;
const RIDE_FLAT: f32 = 1.0;
const RIDE_BEND: f32 = 1.6;
const RIDE_LIFT: f32 = 0.014;
const RIDE_T: f32 = 0.5235988;
/** `rideAt` in rides.ts: how far on, how high. */
fn rideAt(rise: f32, s: f32) -> vec2f {
  let sink = RIDE_BEND * (1.0 - cos(RIDE_T)); let arc = RIDE_BEND * RIDE_T; let climb = (rise - 2.0 * sink) * 2.0; let L = 2.0 * (RIDE_FLAT + arc) + climb; let run = 2.0 * RIDE_FLAT + RIDE_BEND + climb * cos(RIDE_T);
  if (s <= RIDE_FLAT) { return vec2f(s, 0.0); } if (s >= L - RIDE_FLAT) { return vec2f(run - (L - s), rise); }
  if (s < RIDE_FLAT + arc) { let q = (s - RIDE_FLAT) / RIDE_BEND; return vec2f(RIDE_FLAT + RIDE_BEND * sin(q), RIDE_BEND * (1.0 - cos(q))); }
  if (s > L - RIDE_FLAT - arc) { let q = (L - RIDE_FLAT - s) / RIDE_BEND; return vec2f(run - RIDE_FLAT - RIDE_BEND * sin(q), rise - RIDE_BEND * (1.0 - cos(q))); }
  let w = s - RIDE_FLAT - arc; return vec2f(RIDE_FLAT + RIDE_BEND * 0.5 + w * cos(RIDE_T), sink + w * 0.5);
}
struct Ridden { @builtin(position) position: vec4f, @location(0) w: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) @interpolate(flat) i: u32, /** what it is made of: RIDE_STUFF */ @location(4) @interpolate(flat) of_: u32, /** height of this step above the one before */ @location(5) @interpolate(flat) up: f32 }
fn rideOut(i: u32, q: vec3f, n: vec3f, uv: vec2f, of_: u32, up: f32) -> Ridden { let G = guests[i]; var o: Ridden; o.w = G.pos + turned(q, G.yaw); o.n = turned(n, G.yaw); o.uv = uv; o.i = i; o.of_ = of_; o.up = up; o.position = frame.viewProj * onLand(o.w); return o; }
@vertex fn ride(@builtin(instance_index) i: u32, @location(0) p: vec3f, @location(1) n: vec4f, @location(2) uv: vec2f, @location(3) of_: u32) -> Ridden { return rideOut(i, p, n.xyz, uv, of_, 0.0); }
/** Eighteen corners a step: what one stands on, then its front, a little hollow. */
@vertex fn rideStep(@builtin(instance_index) i: u32, @builtin(vertex_index) v: u32) -> Ridden {
  let G = guests[i]; let s = (f32(v / 18u) - 1.0) * RIDE_PITCH + G.ta; let f = (v % 18u) / 6u; let k = v % 6u; let x = select(-0.5, 0.5, k == 1u || k == 2u || k == 4u); let far = k == 2u || k == 4u || k == 5u;
  let e = rideAt(G.scale, s); var a = e.x; var y = 0.0; var t = 0.0; var n = vec3f(0.0, 1.0, 0.0);
  if (f == 0u) { a += select(0.0, RIDE_PITCH, far); t = select(0.0, RIDE_PITCH, far); } else if (f == 1u) { a += select(0.022, 0.0, far); y = select(-0.12, 0.0, far); t = y; n = vec3f(0.0, -0.18, 0.984); } else { a += select(0.03, 0.022, far); y = select(-0.215, -0.12, far); t = y; n = vec3f(0.0, -0.084, 0.996); }
  return rideOut(i, vec3f(x, e.y + RIDE_LIFT + y, -a), n, vec2f(x, t), 7u, rideAt(G.scale, s + RIDE_PITCH).y - e.y);
}
/** Lines so and so wide, one every so many metres, 0 to 1; grey where they are finer than the picture; f = width of a pixel. */
fn lines(x: f32, f: f32, every: f32, wide: f32) -> f32 { let d = abs(fract(x / every + 0.5) - 0.5) * every; let q = clamp((wide * 0.5 - d) / f + 0.5, 0.0, 1.0); return mix(q, wide / every, smoothstep(0.3, 0.8, f / every)); }
fn edge(x: f32, f: f32, at: f32) -> f32 { return clamp((x - at) / f + 0.5, 0.0, 1.0); }
@fragment fn rideLight(v: Ridden) -> @location(0) vec4f {
  let f = max(fwidth(v.uv), vec2f(1e-5)); let G = guests[v.i]; let eye = frame.camPos.xyz - v.w; let far = length(eye); var n = normalize(v.n); if (dot(n, eye) < 0.0) { n = -n; } var c = vec3f(0.3); var gloss = 0.0; var shade = 1.0; var glint = vec3f(0.75, 0.77, 0.79); var goes = 0u;
  switch (v.of_) {
    case 0u: { c = vec3f(0.26, 0.265, 0.27); gloss = 0.5; }
    case 1u: { goes = 1u; let x = v.uv.x - G.tb; c = vec3f(0.012) + 0.012 * lines(x, f.x, 1.3, 0.05); gloss = 0.07; glint = vec3f(1.0); } // here and there a scuff, which shows that it moves
    case 2u: { let t = lines(v.uv.x, f.x, 0.0091, 0.0045); c = mix(vec3f(0.62, 0.42, 0.02), vec3f(0.12, 0.08, 0.01), t * (1.0 - edge(v.uv.y, f.y, 0.05))); c = mix(c, vec3f(0.34, 0.35, 0.36), edge(v.uv.y, f.y, 0.1)); gloss = 0.1; }
    case 3u: { c = mix(vec3f(0.36, 0.365, 0.37), vec3f(0.09), 0.75 * lines(v.uv.x, f.x, 0.018, 0.008)); c *= 1.0 - 0.7 * lines(v.uv.y - 0.6, f.y, 0.72, 0.006); gloss = 0.22; }
    case 4u: { let q = lines(v.uv.x + 0.6, f.x, 1.55, 0.012); c = vec3f(0.42, 0.425, 0.43) * (1.0 - 0.75 * q); gloss = 0.08; }
    case 5u: { c = vec3f(0.1, 0.102, 0.105); c = mix(c, vec3f(0.012), edge(v.uv.y, f.y, 0.78) * (1.0 - edge(v.uv.y, f.y, 0.86))); gloss = 0.18; shade = mix(0.35, 1.0, smoothstep(0.45, 1.0, v.uv.y)); } // the brush along the steps
    case 7u: {
      goes = 1u; let groove = lines(v.uv.x, f.x, 0.0091, 0.0042); c = mix(vec3f(0.3, 0.305, 0.31), vec3f(0.035), groove); gloss = 0.16; let side = edge(abs(v.uv.x), f.x, 0.455);
      if (abs(v.n.y) > 0.5) { c = mix(c, vec3f(0.58, 0.4, 0.02), max(side, 1.0 - edge(v.uv.y, f.y, 0.035)) * (1.0 - 0.5 * groove)); shade = mix(1.0, mix(1.0, 0.45, smoothstep(0.16, 0.35, v.uv.y)), smoothstep(0.01, 0.12, v.up)); } else { shade = mix(0.3, 0.9, smoothstep(-0.2, -0.02, v.uv.y)); }
    }
    default: {}
  }
  var o = lit(G, v.w, n, c, eye, far) * shade;
  if (gloss > 0.0) { let R = G.room; let m = inRoom(G, reflect(-eye / far, n)); let q = clamp(G.at + inRoom(G, v.w - G.pos), vec3f(0.05), R - 0.05); let F = gloss + (1.0 - gloss) * pow(1.0 - max(dot(n, eye / far), 0.0), 5.0) * 0.6; o += roomLight(roomFar(G.kind & 255u, q, m, R, R.y * 0.04), lampOf(G), mix(vec3f(lumi(frame.amb.rgb)), frame.amb.rgb, 0.5) * 0.6) * glint * F * shade; }
  return vec4f(-max(o, vec3f(1e-5)) * vec3f(1.0, select(1.0, -1.0, goes == 1u && (G.kind & 8192u) != 0u), select(1.0, -1.0, goes == 1u && (G.kind & 16384u) != 0u)), far);
}
/** Clear panes take a little of what is behind them, more at a slant. */
@fragment fn rideGlass(v: Ridden) -> @location(0) vec4f { let eye = normalize(frame.camPos.xyz - v.w); return vec4f(0.0, 0.0, 0.0, 0.1 + 0.25 * pow(1.0 - abs(dot(normalize(v.n), eye)), 3.0)); }
