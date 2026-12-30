//VERTEX
#include "frame"
#include "common"
#include "inst"
#include "some"
var<storage, read> partDefs: array<vec4f>;
uniform visBase: f32;
uniform partBase: f32;
attribute aPos: vec3f;
attribute aNrm: vec4f;
attribute aUv: vec2f;
attribute aMat: vec2u;
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vUv: vec2f;
varying @interpolate(flat, either) vMat: u32;
varying @interpolate(flat, either) vInst: u32;
fn place(I: Inst, q: vec3f, pos: vec3f, yaw: f32) -> vec3f {
  let sp = sin(I.pitch); let cp = cos(I.pitch); let p = vec3f(q.x, cp * q.y - sp * q.z, sp * q.y + cp * q.z); let s = sin(yaw); let c = cos(yaw);
  return pos + vec3f(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}
/** Something that a car has knocked over (world/knocked.ts) turns about all its axes: about its own z by `steer`, then its x, then the vertical. What the first two were in the last frame lies in the bits of `dist`. */
const LOOSE = 0x10000000u;
fn tumbled(q: vec3f, roll: f32) -> vec3f { let s = sin(roll); let c = cos(roll); return vec3f(c * q.x - s * q.y, s * q.x + c * q.y, q.z); }
fn leant(I: Inst) -> vec2f { let b = bitcast<u32>(I.dist); return vec2f((f32(b & 0xffffu) / 65535.0 - 0.5) * 3.14159265, f32((b >> 16u) - 0x1000u) / 20479.0 * 6.2831853); }
/** It was cut out of a larger model, and turns about this point of it. */
fn anchor(I: Inst) -> vec3f { if ((I.bits & 0x08000000u) == 0u) { return vec3f(0.0); } let b = bitcast<i32>(I.tint); return vec3f(f32(extractBits(b, 0u, 16u)), 0.0, f32(extractBits(b, 16u, 16u))) / 256.0; }
fn turned(q: vec3f, t: f32) -> vec3f { let s = sin(t); let c = cos(t); return vec3f(c * q.x + s * q.z, q.y, -s * q.x + c * q.z); }
/** How far the wind has pushed a point at the time `t`: trees bend, leaves and flags flutter. */
fn blown(I: Inst, flex: f32, w: vec3f, h: f32, free: f32, t: f32, gone: f32) -> vec3f {
  let tree = (I.bits & 0x80000000u) != 0u; let wind = frame.wx1.z; let dir = vec2f(cos(frame.wx1.w), sin(frame.wx1.w)); let ph = dot(I.pos.xz, WIND_WAY) * -0.06 + I.seed * 3.0;
  let gust = 0.55 + 0.45 * sin(t * 0.7 + ph) * sin(t * 0.31 + ph * 1.7 + 1.0); var off = vec3f(0.0);
  if (tree) { let bend = 0.00034 * wind * gust * h * h; off = vec3f(dir.x * bend, -bend * bend * 0.4 / max(h, 1.0), dir.y * bend); }
  if (flex > 0.0) { let f = t * 2.2 + 0.25 * gone + dot(w, vec3f(2.1, 1.7, 2.6)); let a = flex * sat(0.12 + wind * 0.09) * (0.5 + 0.5 * gust); off += vec3f(sin(f), 0.6 * sin(f * 1.3 + 1.0), cos(f * 0.9 + 2.0)) * a * select(sat(free), 1.0, tree); }
  return off;
}
/** Metres a second of wind in the gust that is passing: the same gusts bend the trees. */
fn gusty(at: vec2f, t: f32) -> f32 { let ph = dot(at, WIND_WAY) * -0.06; return frame.wx1.z * (0.55 + 0.45 * sin(t * 0.7 + ph) * sin(t * 0.31 + ph * 1.7 + 1.0)); }
/** Angle of a board that hangs from a bar and looks along `face`: pushed by the gusts, swinging at its own pace, held by its hooks. */
fn hung(at: vec2f, face: f32, pace: f32, t: f32) -> f32 {
  let v = gusty(at, t); let own = at.x * 1.7 + at.y * 2.3; let push = 0.0036 * v * v * cos(face - frame.wx1.w); let a = push + (0.006 * v + 0.25 * abs(push)) * sin(t * pace + own + 0.6 * sin(t * 0.9 + own)); return a / (1.0 + 7.0 * abs(a));
}
fn tipped(q: vec3f, face: f32, a: f32) -> vec3f { let w = vec2f(cos(face), sin(face)); let side = dot(q.xz, w); let s = sin(a); let c = cos(a); let to = side * c - q.y * s; return vec3f(q.x + w.x * (to - side), q.y * c + side * s, q.z + w.y * (to - side)); }
/** The same for the loose edge of an awning or an umbrella, whose cloth looks along `way`. */
fn flap(at: vec2f, way: vec2f, round_: f32, t: f32) -> f32 {
  let v = gusty(at, t); let own = at.x * 1.7 + at.y * 2.3 + round_ * 3.0 * atan2(way.y, way.x); let a = 0.0025 * v * v * dot(way, vec2f(cos(frame.wx1.w), sin(frame.wx1.w))) + (0.01 + 0.012 * v) * (0.6 * sin(t * 5.2 + own) + 0.4 * sin(t * 7.9 - own * 1.7)); return a / (1.0 + 1.6 * abs(a));
}
/** How far up a wiper is. Two strokes and again, every car at its own beat; in a drizzle the second one is left out: it grows with the rain, so that nothing jumps. */
fn wiping(seed: f32, t: f32) -> f32 { let falls = max(frame.wx0.x, frame.wx0.y); let u = fract(t / (2.5 + 0.9 * fract(seed * 7.3)) + seed) * 2.0; return 0.71 * (1.0 - cos(u * TAU)) * smoothstep(0.02, 0.06, falls) * select(1.0, smoothstep(0.25, 0.4, falls), u > 1.0); }
/** Round `up` towards the roof, and with the curve of the glass. */
fn wiped(q: vec3f, up: vec3f, rise: vec2f, a: f32) -> vec3f { let s = sin(a); let c = cos(a); return q * c + cross(q, up) * s + up * (dot(up, q) * (1.0 - c) + dot(q, q) * s * (rise.x * s + rise.y * c)); }
/** The blade between two arms, which go from `half` on one side of the upright to `half` on the other: it keeps its attitude. `rise`: how long they are, and how far the glass comes out halfway. */
fn carried(q: vec3f, up: vec3f, rise: vec2f, half: f32, a: f32) -> vec3f { let u = normalize(vec3f(-up.z, 0.0, up.x)); let s = sin(half - a); let e = s / sin(half); return q + rise.x * (u * (s - sin(half)) + cross(u, up) * (cos(half - a) - cos(half))) + up * (rise.y * (1.0 - e * e)); }
/** Metres a lift has made while it gathers speed: first the push grows, then it stays, then it goes. The numbers are those of shared/cn-deck.ts. */
fn gathered(s: f32) -> f32 {
  let a = 1.35 / 1.6; let b = 6.6 / 1.35; let r = a + b - s; let v = 0.8 * a * a;
  return select(6.6 * (0.5 * (a + b) - r) + 1.6 * r * r * r / 6.0, select(1.6 * a * a * a / 6.0 + v * (s - a) + 0.675 * (s - a) * (s - a), 1.6 * s * s * s / 6.0, s < a), s < b);
}
/** Where a lift is on its way up `high` metres: 6.6 metres a second, as in the CN Tower, reached and lost softly; three quarters of a minute at either end. */
fn lifted(high: f32, ahead: f32, t: f32) -> f32 {
  let g = 6.6 / 1.35 + 1.35 / 1.6; let ride = high / 6.6 + g; let turn = 2.0 * (ride + 45.0); let u = fract(t / turn + ahead) * turn; let down = u > 0.5 * turn; let s = clamp(select(u, u - 0.5 * turn, down), 0.0, ride);
  let y = select(select(6.6 * (s - 0.5 * g), high - gathered(ride - s), s > ride - g), gathered(s), s < g); return select(0.0, select(y, high - y, down), high > 0.0); // (no height at all: it stays where it is and can only be hidden)
}
/** What a crane does at the time `t`: its angle (radians), the place of its trolley (-1 to 1) and how far its hook has come down (0 to 1). It turns, waits, lets the hook down and up again, turns on.
 *  By day only; at night it stands in the middle of its sector with the hook at the top. */
fn slewing(own: f32, arc: f32, t: f32) -> vec3f {
  let h = frame.misc.y; let work = smoothstep(7.0, 7.4, h) * (1.0 - smoothstep(18.6, 19.0, h)); let u = t / (45.0 + 42.0 * arc) + own * 61.0; let n = floor(u); let f = u - n; let k = u32(n) * 2u + u32(own * 4096.0) * 7919u;
  let turn = mix(hash1(k, 0u), hash1(k + 2u, 0u), smoothstep(0.0, 0.6, f)); let out = mix(hash1(k, 1u), hash1(k + 2u, 1u), smoothstep(0.08, 0.5, f));
  return vec3f((turn * 2.0 - 1.0) * arc, out * 2.0 - 1.0, smoothstep(0.62, 0.78, f) * (1.0 - smoothstep(0.85, 1.0, f))) * work;
}
fn flapped(q: vec3f, way: vec2f, a: f32) -> vec3f { return vec3f(q.x - way.x * q.y * sin(a), q.y * cos(a), q.z - way.y * q.y * sin(a)); }
/** In the plane of the direction e and the upright, round the pivot. */
fn tilted(q: vec3f, e: vec3f, b: f32) -> vec3f { let s = sin(b); let c = cos(b); let x = dot(q, e); return q + e * (x * c + q.y * s - x) + vec3f(0.0, q.y * c - x * s - q.y, 0.0); }
/** The fair is closed for this thing (STAFF and SHUT in src/models/fair/mats.ts): its rides stand still, nobody sits in them or behind a counter. */
fn closed(I: Inst) -> bool { return I.seed < 0.0015; }
var<private> resting: bool;
/** One go of a ride, `long` seconds with the time in which people get on and off: 0 at rest, 1 at full swing. */
fn going(t: f32, long: f32, own: f32) -> f32 { if (resting) { return 0.0; } let u = fract(t / long + own); return smoothstep(0.12, 0.42, u) * (1.0 - smoothstep(0.78, 0.97, u)); }
/** The big rides with more than one motion; the numbers are explained in src/models/ride.ts. */
fn coaxed(q: vec3f, B: vec4f, t: f32, far: f32, how: u32, e: vec3f, a: f32) -> vec3f {
  if (how == 7u) { return tilted(turned(q, fract(B.w * t / TAU) * TAU), e, B.z * going(t, 70.0, 0.3) * sin(a)); }
  if (how == 8u) { let k = going(t, 80.0, 0.6); return tilted(turned(q, a), e, B.z * k) + vec3f(0.0, far * B.w * k, 0.0); }
  if (how == 9u) { let k = going(t, 95.0, 0.1); let lean = select(0.0, 0.1 + 0.72 * k, B.w != 0.0); return turned(tilted(q, e, lean) - far * e * B.w, a) + far * (e * B.w + vec3f(0.0, B.z * k, 0.0)); }
  if (how == 14u) { return tilted(q, e, B.z * going(t, 60.0, 0.8) * sin(a)); }
  let turn = 3.0 * atan2(-e.z, e.x);
  if (how == 13u) { let along = vec3f(-e.z, 0.0, e.x); let now = turn + 3.0 * a; let y = B.z * (sin(now) - sin(turn)); let r = turned(q - far * e * B.w, a) + far * e * B.w; return r + vec3f(0.0, far * (y + dot(q, along) * 3.0 * B.z * cos(now) / B.w), 0.0); }
  let up = 0.17 * (1.0 - cos(0.5 * t + turn));
  if (how == 10u) { return turned(tilted(q, -e, -up) - far * e * B.w, a) + far * e * B.w; }
  let L = B.w - 1.0; let lift = select(vec3f(0.0), e * (L - L * cos(up)) + vec3f(0.0, L * sin(up), 0.0), how == 11u);
  return turned(turned(q, fract(B.z * t / TAU) * TAU) + far * (lift - e * B.w), a) + far * e * B.w;
}
/** Rides, rotors, fountains (src/models/ride.ts): where the point q (from the pivot) is at the time t. With `far` 0 only the direction is turned, for normals. */
fn ridden(q: vec3f, B: vec4f, t: f32, far: f32) -> vec3f {
  let how = u32(B.y); let face = fract(B.y) / 0.999 * TAU; let e = vec3f(cos(face), 0.0, -sin(face)); let a = fract(B.x * t / TAU) * TAU;
  if (how == 0u) { return turned(q, a); }
  if (how == 1u || how == 3u) { let b = select(a, B.z * sin(a), how == 3u); let s = sin(b); let c = cos(b); let x = dot(q, e); return q + e * (x * c + q.y * s - x) + vec3f(0.0, q.y * c - x * s - q.y, 0.0); }
  if (how == 2u) { let s = sin(a); let c = cos(a); return q + far * (e * (B.w - B.w * c - B.z * s) + vec3f(0.0, B.z - B.z * c + B.w * s, 0.0)); }
  if (how == 4u) { let s = sin(B.z); let c = cos(B.z); let x = dot(q, e); let l = q + e * (x * c + q.y * s - x) + vec3f(0.0, q.y * c - x * s - q.y, 0.0); return turned(l - far * e * B.w, a) + far * e * B.w; }
  if (how >= 7u) { return coaxed(q, B, t, far, how, e, a); }
  if (how == 5u) { let u = fract(B.x * t); let up = smoothstep(0.1, 0.62, u); let fall = sat((u - 0.74) / 0.05); let h = select(up, 1.0 - fall * fall * (1.0 - 0.25 * fall) / 0.75 * 0.86 - 0.14 * smoothstep(0.79, 0.86, u), u > 0.74); return q + vec3f(0.0, far * B.z * sat(h), 0.0); }
  return q * select(1.0, select(0.0, 1.0, frame.wx2.y > 1.0), far > 0.0);
}
@vertex
fn vertexMain(input: VertexInput) -> VertexOutput {
  var o: VertexOutput; let ii = visIdx[u32(uniform.visBase) + pcInstanceIndex]; let I = insts[ii & SLOT]; let car = (I.bits & 0x40000000u) != 0u; let sc = vec3f(I.sx, select(I.sy, I.sx, car), I.sx);
  var p = input.aPos; var n = input.aNrm.xyz; var wheel = false; var was = vec3f(0.0); // (from where a part is to where it was in the last frame)
  if (input.aMat.y > 0u) {
    let b = u32(uniform.partBase) + (input.aMat.y - 1u) * 2u; let A = partDefs[b]; let B = partDefs[b + 1u]; let k = u32(A.w); var q = p - A.xyz; wheel = k <= 1u;
    if (k <= 1u && B.y > 0.0) { let a = -I.dist / max(B.x, 0.05); let s = sin(a); let c = cos(a); q += vec3f(0.0, c * B.z - s * B.w - B.z, s * B.z + c * B.w - B.w); } // pedals: round, but level
    else if (k <= 1u) { let a = -I.dist / max(B.x, 0.05); let s = sin(a); let c = cos(a); q = vec3f(q.x, c * q.y - s * q.z, s * q.y + c * q.z); n = vec3f(n.x, c * n.y - s * n.z, s * n.y + c * n.z); }
    if (k == 1u && B.x > 1e5) { was = turned(q, I.steer + I.sy - 1.0) - turned(q, I.steer); } // (a steering wheel, whose car says how far it was in the last frame)
    if (k == 1u || k == 2u) { let a = select(I.steer, frame.camPos.w * 1.2 + I.seed * 6.0, k == 2u); let s = sin(a); let c = cos(a); q = vec3f(c * q.x + s * q.z, q.y, -s * q.x + c * q.z); n = vec3f(c * n.x + s * n.z, n.y, -s * n.x + c * n.z); }
    if (k == 4u) { let t = frame.camPos.w; let a = sin(t * 1.9 + B.x) * 0.5 + sin(t * 0.73 + B.x * 2.3) * 0.5; q *= select(0.0, 1.0, frame.wx2.y > 1.0); q.y *= 0.74 + 0.3 * a + 0.05 * sin(t * 11.0 + B.x * 5.0 + p.x * 9.0); }
    if (k == 10u) { // the hand of a clock: twelve o'clock is up, seen from the front it goes to the right
      let r = vec3f(sin(B.x), 0.0, -cos(B.x)); let a = frame.misc.y * (TAU / 12.0) * B.y; let s = sin(a); let c = cos(a); let x = dot(q, r); q += r * (x * c + q.y * s - x) + vec3f(0.0, q.y * c - x * s - q.y, 0.0); let m = dot(n, r); n += r * (m * c + n.y * s - m) + vec3f(0.0, n.y * c - m * s - n.y, 0.0);
    } else if (k == 12u || k == 16u) {
      if (car && (I.bits & 0x800u) == 0u && max(frame.wx0.x, frame.wx0.y) > 0.02) { /* somebody sits in it */ let up = vec3f(B.x, sqrt(max(1.0 - B.x * B.x - B.y * B.y, 0.0)), B.y); let r = q; let far = 2.0 - 4.0 * fract(A.w); let a = far * wiping(I.seed, frame.camPos.w); let a0 = far * wiping(I.seed, frame.camPos.w - frame.prevCamPos.w);
        if (k == 12u) { q = wiped(r, up, B.zw, a); was = wiped(r, up, B.zw, a0) - q; } else { q = carried(r, up, B.zw, 0.71 * far, a); was = carried(r, up, B.zw, 0.71 * far, a0) - q; }
        n = select(up, -up, dot(up, turned(frame.camPos.xyz - I.pos, -I.yaw) - A.xyz) < 0.0); }
    } else if (k == 11u) {
      // a cabin that somebody calls or rides in is held where app/tower.ts says: one metre more than its height, now and in the last frame; less than nothing = the finer one stands in its place
      if (B.z < 0.0) { q = vec3f(0.0); } else { let held = B.z > 0.0; let y = select(lifted(B.x, B.y, frame.camPos.w), B.z - 1.0, held); q.y += y; was.y = select(lifted(B.x, B.y, frame.camPos.w - frame.prevCamPos.w), B.w - 1.0, held) - y; }
    } else if (k == 15u) { resting = closed(I); let t = select(frame.camPos.w, 0.0, resting); let r = q; q = ridden(r, B, t, 1.0); if (!resting) { was = ridden(r, B, t - frame.prevCamPos.w, 1.0) - q; } n = ridden(n, B, t, 0.0);
    } else if (k >= 13u) { // a crane: the jib turns, the trolley runs along it, and the ropes get longer towards the hook
      let t = frame.camPos.w; let own = fract(I.seed + B.y); let arc = select(I.steer, B.x, B.x > 0.0); let now = slewing(own, arc, t); let old = slewing(own, arc, t - frame.prevCamPos.w); let r = q; var e = q;
      if (k == 14u) { let deep = q.y / B.z; let up = -B.z - 6.0; let low = select(I.dist, up, B.x > 0.0); q += vec3f(0.0, deep * (up - now.z * low), now.y * B.w); e += vec3f(0.0, deep * (up - old.z * low), old.y * B.w); }
      q = turned(q, now.x); was = turned(e, old.x) - q; n = turned(n, now.x);
    } else if (k >= 8u) { // in the wind
      let t = frame.camPos.w; let t0 = t - frame.prevCamPos.w; let at = I.pos.xz + A.xz; let r = q;
      if (k == 8u) { let face = B.x - I.yaw; let pace = select(4.3, B.y, B.y > 0.0); let a = hung(at, face, pace, t); q = tipped(r, B.x, a); was = tipped(r, B.x, hung(at, face, pace, t0)) - q; n = tipped(n, B.x, a); }
      else if (q.y < -0.001) { let way = normalize(n.xz + vec2f(1e-5, 0.0)); q = flapped(r, way, flap(at, way, B.y, t)); was = flapped(r, way, flap(at, way, B.y, t0)) - q; }
    } else if (k == 7u) { // cabin doors, the left ones turn the other way. What goes with them is only there while they are shut (1) or while they are not (2)
      let on = (I.bits & 0x180u) == select(0x100u, 0x80u, B.x > 0.0); // (both at once: it is backing up)
#if defined(SUNSHADOW0_PASS) || defined(SUNSHADOW1_PASS)
      if (B.y > 0.5 && (on || B.y > 1.5)) { q = vec3f(0.0); } // the sun looks in
#else
      if (B.y > 0.5 && on == (B.y < 1.5)) { q = vec3f(0.0); }
#endif
      if (on && B.y < 0.5) { let t = B.x * f32(I.tint >> 24u) / 255.0; let s = sin(t); let c = cos(t); let r = q; q = vec3f(c * q.x + s * q.z, q.y, -s * q.x + c * q.z); was = turned(r, B.x * (I.sy - 1.0)) - q; n = vec3f(c * n.x + s * n.z, n.y, -s * n.x + c * n.z); }
    } else if (k >= 5u) { // cargo doors
      let t = select(B.x * f32(I.tint >> 24u) / 255.0, 0.0, countOneBits(I.bits & 0x180u) == 1u);
      let r = q; if (k == 5u) { let s = sin(t); let c = cos(t); q = vec3f(c * q.x + s * q.z, q.y, -s * q.x + c * q.z); if (t != 0.0) { was = turned(r, B.x * (I.sy - 1.0)) - q; } n = vec3f(c * n.x + s * n.z, n.y, -s * n.x + c * n.z); }
      else { q.y += t; if (q.y <= 0.0 && t != 0.0) { was.y = B.x * (I.sy - 1.0) - t; } if (q.y > 0.0) { q = vec3f(q.x, q.z, -q.y); n = vec3f(n.x, n.z, -n.y); } } // round the corner and flat under the roof
    }
    p = q + A.xyz;
  }
  if ((I.bits & 0x40000000u) != 0u && p.y > 3.88 && I.steer > 0.0) { p.y = select(3.88 + (p.y - 3.88) * (1.0 - I.steer / 1.4), p.y - I.steer, p.y > 5.28); } // the wire hangs low: the pantograph folds, its head stays as it is
  if ((I.bits & 0x40000000u) != 0u) { let a = sprung(I.bits); if (!wheel || a.z > 0.0) { let y = vec3f(0.0, ROLL_Y * (1.0 - a.z), 0.0); p = lean(a, p - y) + y; n = lean(a, n); } }
  if (input.aUv.y < -519.0 && closed(I)) { p = vec3f(0.0); }
  p *= sc; let m = &mats[input.aMat.x]; let loose = (I.bits & 0xD0000000u) == LOOSE; var q0 = p + was; if (loose) { let a = anchor(I); q0 = p - a; p = tumbled(p - a, I.steer); n = tumbled(n, I.steer); }
  var w = place(I, p, I.pos, I.yaw); var wp: vec3f;
  if (loose) { let old = leant(I); var J = I; J.pitch = old.x; wp = place(J, tumbled(q0, old.y), I.prev, I.prevYaw); } else { wp = place(I, q0, I.prev, I.prevYaw); }
  if ((*m).misc > 0.0 || (I.bits & 0x80000000u) != 0u) {
    let off = blown(I, (*m).misc, w, p.y, input.aUv.x, frame.camPos.w, frame.blow.x); let at = w; w += off;
#if !defined(SUNSHADOW0_PASS) && !defined(SUNSHADOW1_PASS)
    if (distance(I.pos.xz, frame.camPos.xz) < 90.0) { wp += blown(I, (*m).misc, at, p.y, input.aUv.x, frame.camPos.w - frame.prevCamPos.w, frame.blow.y); } else { wp += off; } // further off it is less than a pixel
#endif
  }
  let s = sin(I.yaw); let c = cos(I.yaw); let sp = sin(I.pitch); let cp = cos(I.pitch); n = n / sc; let n2 = vec3f(n.x, cp * n.y - sp * n.z, sp * n.y + cp * n.z);
  o.vN = vec3f(c * n2.x + s * n2.z, n2.y, -s * n2.x + c * n2.z); if (((*m).flags & 64u) != 0u) { o.vN = normalize(o.vN) * (1.0 - 0.6 * input.aNrm.w); } // (carved: the length tells how open the place is)
  o.vW = w; o.vP = wp; o.vUv = input.aUv; o.vMat = input.aMat.x; o.vInst = ii;
#if defined(SUNSHADOW0_PASS)
  o.position = frame.shadowVP0 * vec4f(w, 1.0);
#elif defined(SUNSHADOW1_PASS)
  o.position = frame.shadowVP1 * vec4f(w, 1.0);
#else
  o.position = frame.viewProj * onLand(w);
#endif
  return o;
}
//FRAGMENT
#include "frame"
#include "common"
#include "inst"
#include "some"
varying vW: vec3f;
varying vP: vec3f;
varying vN: vec3f;
varying vUv: vec2f;
varying @interpolate(flat, either) vMat: u32;
varying @interpolate(flat, either) vInst: u32;
#ifdef CUTOUT
/** Materials that no picture is needed for (works-mats.ts): 2 = orange net, 3 = trench, 4 = manhole; 0 = all others. */
fn drawnBy(m: MatRec) -> u32 { return select(0u, u32(m.texSize - 99.5), m.layer < 0 && m.texSize > 100.0); }
var leavesTex: texture_2d_array<f32>;
var leavesTexSampler: sampler;
#include "cards"
fn atlasAt(id: u32, uv: vec2f, dx: vec2f, dy: vec2f, seed: f32) -> vec4f {
  let page = u32(max(floor(uv.x + 1e-4), 0.0)); let q = vec2f(fract(uv.x), uv.y);
  if (id == 2u) { let autumn = select(0u, 1u, frame.misc.z > 1.5 && frame.misc.z < 2.5 && seed < 0.93); return textureSampleGrad(leavesTex, leavesTexSampler, q, min(page * 2u + autumn, 1u), dx, dy); }
  return signAt(q, page, dx, dy);
}
#endif
#if defined(SUNSHADOW0_PASS) || defined(SUNSHADOW1_PASS)
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  var o: FragmentOutput;
#if defined(SOME) || defined(CUTOUT)
  if (missing(input.vInst, input.position.xy)) { discard; }
#endif
#ifdef CUTOUT
  let f = mats[input.vMat].flags; let at = (f >> 12u) & 3u; let dx = dpdx(input.vUv); let dy = dpdy(input.vUv);
  if (at == 3u) { discard; } // water in the air throws no shadow
  if (at != 0u) { if (atlasAt(at, input.vUv, dx, dy, insts[input.vInst & SLOT].seed).a < 0.4) { discard; } }
  let k = drawnBy(mats[input.vMat]); if (k > 0u && (k != 2u || noise1(vec2u(input.position.xy), 0u, 22u) > 0.45)) { discard; } // the net throws half a shadow, holes none
#endif
  o.color = vec4f(0.0); return o; // ignored: these passes only have a depth target
}
#else
#include "texinfo"
#include "facade"
#include "weather"
#include "gbuffer"
/** Below the expressway (piers.wgsl): how much of the sky a place sees, and how wet it gets from above all the same. */
var<private> gOpen: f32 = 1.0;
var<private> gDrip: f32 = 0.0;
#include "wear"
#include "lamps"
#ifdef CABIN
// Vehicle glass with seats and people behind it. A program of its own, so that no other pixel pays for it.
#include "cabin"
var<storage, read> cabs: array<Cab>;
#ifdef DOORWAY
// The same without glass, where a door stands open. What is seen has its true depth, so that whoever gets in disappears behind the seat and not behind the skin.
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  if (missing(input.vInst, input.position.xy)) { discard; }
  gSpot = input.position.xy;
  let w = input.vW; let dir = normalize(w - frame.camPos.xyz); let fp = length(abs(dpdx(w)) + abs(dpdy(w))) * 0.7 * finer(); let v = cabinView(input.vInst & SLOT, u32(input.vUv.x + 0.5) - 1u, w, dir, fp);
  let near = sat(1.0 - v.far / 1.3); let hit = w + dir * v.far; let clip = frame.viewProj * onLand(hit); let s = Surf(v.base, 0.85, v.n, 0.0, v.glow, CLS_STD, 1.0, 0.14 + 0.5 * near * near); gKeep = 0.0;
  var o = writeSurf(s, s.n, velocityOf(hit, hit + input.vP - w) + gStir); o.fragDepth = clamp(clip.z / clip.w, 0.0, 1.0); return o;
}
#else
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  if (missing(input.vInst, input.position.xy)) { discard; }
  gSpot = input.position.xy;
  let w = input.vW; let dir = normalize(w - frame.camPos.xyz); let fp = length(abs(dpdx(w)) + abs(dpdy(w))) * 0.7 * finer(); let v = cabinView(input.vInst & SLOT, u32(input.vUv.x + 0.5) - 1u, w, dir, fp);
  let m = mats[input.vMat]; let n = normalize(input.vN); var s = Surf(min(v.base + v.sun / max(dot(n, frame.keyDir.xyz), 0.2), vec3f(1.0)), m.rough, n, 0.0, v.glow, CLS_GLASS, 1.0, 1.0); // (after cabinView, see there)
  gKeep = select(1.0, 0.0, (m.flags & 16u) != 0u); s = applyWeather(s, w, n, sat(0.7 + n.y), fp);
  s = wornPane(s, u32(input.vUv.x + 0.5) - 1u, input.vInst, w, fp);
  // seats and people move on the screen by where they sit, not by where the pane is
  let hit = w + dir * min(gBehind, 30.0); let by = input.vP - w; s.ao = select(RIDING, swaying(s.ao), dot(by, by) < 1e-8); return writeSurf(s, s.n, velocityOf(hit, hit + by) + gStir);
}
#endif
#elif defined(HALL)
// Big glass fronts of landmarks with a hall behind them, a program of its own as well.
#include "hall"
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
  if (missing(input.vInst, input.position.xy)) { discard; }
  let w = input.vW; let uv = input.vUv; let fp = length(abs(dpdx(w)) + abs(dpdy(w))) * 0.7 * finer(); let m = mats[input.vMat]; let k = u32(-m.misc - 0.5); let n = normalize(input.vN); let d = normalize(w - frame.camPos.xyz);
  let kind = u32(0.5 - min(halls[k].size.w, 0.0)); if (halls[k].size.w <= 0.0 && kind == 0u) { // free-standing glass with nothing but the sky behind it: some of its pixels are kept in every frame, and mirror so much more
    let f = pow5(1.0 - sat(-dot(d, n))); let share = 0.3 + 0.6 * f; if (noise1(vec2u(input.position.xy), frame.count.x, 21u) > share) { discard; }
    let p = Surf(vec3f(0.3, 0.33, 0.325) + 0.6 * f, m.rough, n, 1.0, vec3f(0.0), CLS_GLASS, 1.0, 1.0); return writeSurf(p, n, velocityOf(w, input.vP));
  }
  if (kind == 3u || kind == 4u) { var glow = vec3f(0.0); var was = input.vP; if (kind == 3u) { glow = beaconAt(uv); } else { glow = tickerAt(uv, fp); was += normalize(vec3f(n.z, 0.0, -n.x)) * TICKER * frame.prevCamPos.w; }
    let p = Surf(vec3f(select(0.02, 0.2, kind == 3u)), 0.3, n, 0.0, glow, CLS_STD, 1.0, 1.0); var out = writeSurf(p, n, velocityOf(w, was)); if (kind == 4u) { out.color3.a = swaying(out.color3.a); } return out; // the words run, the board stands
  }
  if (kind > 0u) {
    let l = laceAt(kind, uv, fp); if (l.x <= noise1(vec2u(input.position.xy), frame.count.x, 22u)) { discard; } let T = normalize(vec3f(n.z, 0.0, -n.x)); let near_ = smoothstep(0.03, 0.01, fp);
    let q = normalize(n * sqrt(max(1.0 - sq(l.y * near_) * 0.9, 0.05)) + T * l.y * near_ + vec3f(0.0, l.z * near_, 0.0)); let p = Surf(unpackRgb(halls[k].paint.x), mix(0.8, m.rough, near_), q, 0.0, vec3f(0.0), CLS_STD, 1.0, 1.0); return writeSurf(p, q, velocityOf(w, input.vP)); // rougher far away, or single pixels catch the headlights
  }
  if (halls[k].glass.y > 0.0) { // rooms that were traced, with their furniture and people, like those behind the walls of the city
    let U = vec3f(halls[k].frame.z, 0.0, halls[k].frame.w); let In = vec3f(U.z, 0.0, -U.x); let O = vec3f(halls[k].frame.x, halls[k].size.y, halls[k].frame.y); let r = w - O;
    gPixel = vec2i(input.position.xy); gOut = dot(O - frame.camPos.xyz, In);
    let at = dot(r, U); var i = u32(halls[k].glass.y) - 1u; let last = i + u32(halls[k].glass.z) - 1u; while (i < last && at >= shops[i].u1) { i++; }
    var light = lobbyRoom(shops[i], vec3f(at - shops[i].u0, max(r.y, 0.0), max(dot(r, In), 0.0) + 0.06), vec3f(dot(d, U), d.y, dot(d, In)), halls[k].size.z - halls[k].size.y, fp);
    // the ends of a hall in its true size are glass, too: how far away things are and how well one sees in goes by this pane, not by the front
    let into = max(-dot(d, n), 1e-3); let way = length(w - frame.camPos.xyz); if (shops[i].slot < 0xfd000000u && ROOM_SIZES[shops[i].kind & 255u].x > 13.3) { gSeen = way + gExit; } gOut = way * into; light *= seeIn(into);
    // caps of the glazing outside, as in hallView
    let g = abs(fract(uv / halls[k].pane.xy + 0.5) - 0.5) * halls[k].pane.xy; let hb = max(halls[k].pane.zw, vec2f(0.5 * fp)); let cap = (1.0 - smoothstep(hb - 0.3 * fp, hb + 0.3 * fp, g)) * halls[k].pane.zw / hb; let bar = max(cap.x, cap.y); let trim = unpackRgb(halls[k].paint.w);
    if (bar > 0.9) { return writeSurf(Surf(trim, 0.45, n, 0.5, vec3f(0.0), CLS_STD, 1.0, 1.0), n, velocityOf(w, input.vP)); }
    if (halls[k].plan.w > 0.0) { // white pattern in the glass: what is seen of the room between the patches, and a little of its light through them
      let white = fritAt(uv, halls[k].plan.w, fp) * (1.0 - bar); let veil = 0.075 * (1.0 - white) * (1.0 - bar); return writeSurf(Surf(vec3f(0.5, 0.52, 0.51) * white + vec3f(0.8, 1.0, 0.95) * veil + trim * bar, mix(m.rough, 0.3, white), n, 0.0, light * (0.8 * (1.0 - white) * (1.0 - bar) + 0.1 * white), CLS_GLASS, 1.0, 1.0), n, velocityOf(w, input.vP)); // three panes and their coatings: never quite dark
    }
#ifdef ROOMS
    let own = roomMove(); let up = select(own.x, 0.0, own.x > 1.5); let q = frame.camPos.xyz + d * own.y; let ao = select(swaying(1.0), 1.0, own.z > 0.0); /* nobody leaves a trace, as in city_mat.wgsl */
#else
    let q = frame.camPos.xyz + d * gSeen; let ao = swaying(1.0);
#endif
    var was = q; var slip = vec2f(0.0);
#ifdef ROOMS
    if (own.x > 1.5) { slip = WALKS * frame.outRes.zw; }
    if (halls[k].plan.x != 0.0) { // steps, handrails and whoever stands on them move on: level near the landings, else at 30 degrees
      let level = q.y < halls[k].plan.y + 0.2 || (q.y > halls[k].plan.z - 0.1 && q.y < halls[k].plan.z + 0.4); was -= up * RIDE_SPEED * frame.prevCamPos.w * select(vec3f(0.0, 0.5, 0.0) + U * halls[k].plan.x * 0.866, U * halls[k].plan.x, level);
    }
#endif
    return writeSurf(Surf(vec3f(halls[k].glass.x * (1.0 - bar)), m.rough, n, 1.0, mix(light * 0.88, trim * (frame.amb.rgb * 0.75 + frame.keyCol.rgb * 0.05), bar), CLS_GLASS, 1.0, ao), n, velocityOf(q, was) + slip);
  }
  let v = hallView(k, w, uv, n, d, fp);
  var s = Surf(vec3f(halls[k].glass.x), m.rough, n, 1.0, v.glow, CLS_GLASS, 1.0, 1.0); let trim = unpackRgb(halls[k].paint.w);
  if (max(v.sunny.x, max(v.sunny.y, v.sunny.z)) > 0.003) { s.metal = 0.0; s.albedo = min(v.sunny / max(dot(n, frame.keyDir.xyz), 0.2), vec3f(1.0)); }
  if (v.bars > 0.9) { return writeSurf(Surf(trim, 0.45, n, 0.5, vec3f(0.0), CLS_STD, 1.0, 1.0), n, velocityOf(w, input.vP)); } else { s.emissive = mix(s.emissive, trim * (frame.amb.rgb * 0.75 + frame.keyCol.rgb * 0.05), v.bars); s.albedo *= 1.0 - v.bars; }
  let q = frame.camPos.xyz + d * gSeen; s.ao = swaying(s.ao); return writeSurf(s, s.n, velocityOf(q, q));
}
#else
#include "calm"
#ifndef CUTOUT
#include "screens"
#else // (no screen is cut out of anything, and what they show is half of this program)
/** The orange net that one looks through: how much of a pixel `f` metres wide it covers. */
fn wires(uv: vec2f, f: f32) -> f32 { let q = abs(fract(uv / vec2f(0.062, 0.05)) - 0.5) * vec2f(0.062, 0.05); let d = length(max(q - vec2f(0.014, 0.006), vec2f(0.0))) - 0.011; return mix(sat(d / max(f, 0.0003) + 0.5), 0.52, smoothstep(0.03, 0.07, f)); }
/** How far below its opening a hole ends for this pixel, metres along the view. */
var<private> gDown: f32;
/** A hole in the ground, traced from its opening, so that nothing has to be cut out of the street. Trench: uv = metres from its left edge and from the end where the excavator digs; manhole: from its middle. U, V = the way of one unit of uv in the world, d = the view. */
fn pitSurf(kind: u32, soil: vec3f, uv: vec2f, U: vec3f, V: vec3f, d: vec3f, fp: f32) -> Surf {
  let k = 1.0 / length(U); let q = vec3f(uv.x, 0.0, uv.y); let L = frame.keyDir.xyz; let s = vec3f(dot(L, U) * k, L.y, dot(L, V) * k) * k; var r = vec3f(dot(d, U) * k, d.y, dot(d, V) * k) * k; r = select(r, vec3f(1e-5), abs(r) < vec3f(1e-5)); r.y = min(r.y, -1e-4); let g = vec2f(fp * 1.3, 0.0);
  var n = vec3f(0.0, 1.0, 0.0); var base = soil; var lit = 0.0; var t = 0.0;
  if (kind == 4u) { // concrete rings with step irons, dark water at the bottom
    let R = 0.335; let a = dot(r.xz, r.xz); let b = dot(q.xz, r.xz); t = (-b + sqrt(max(b * b - a * (dot(q.xz, q.xz) - R * R), 0.0))) / a; var p = q + r * t; let deep = -2.6; if (p.y < deep) { t = deep / r.y; p = q + r * t; base = vec3f(0.012); } else { n = vec3f(-p.x / R, 0.0, -p.z / R); base *= 0.75 + 0.5 * vnoise(vec2f(atan2(p.z, p.x) * 3.0, p.y * 4.0)); base *= 1.0 - 0.6 * smoothstep(0.03, 0.01, abs(fract(p.y / 0.75) - 0.5) * 0.75); if (p.x > 0.24 && abs(fract(p.y / 0.3) - 0.5) < 0.05 && abs(p.z) < 0.17) { base = vec3f(0.2, 0.17, 0.15); } }
    gDown = t; return Surf(base, 0.9, normalize(U * k * n.x + vec3f(0.0, n.y, 0.0) + V * k * n.z), 0.0, vec3f(0.0), CLS_STD, 0.0, mix(0.06, 1.0, exp(p.y * 1.5)));
  }
  let box = vec3f(1.1, 1.5, 8.4); let e = (select(vec3f(0.0), box, r > vec3f(0.0)) - q) / r; let fall = r.y + 0.75 * r.z; let ramp = select(1e5, -0.75 * q.z / fall, fall < 0.0); t = min(min(e.x, e.z), min(-box.y / r.y, ramp));
  let o = vec2f(q.x - 0.46, 1.24); let a = dot(r.xy, r.xy); let b = dot(o, r.xy); let c = b * b - a * (dot(o, o) - 0.0169); let tp = (-b - sqrt(max(c, 0.0))) / a; let laid = c > 0.0 && tp < t && q.z + r.z * tp > 3.3; if (laid) { t = tp; } let p = q + r * t; let sheet = !laid && t == e.x && p.z > 2.9 && p.z < 8.28;
  if (laid) { n = normalize(vec3f(o + r.xy * tp, 0.0)); base = vec3f(0.012, 0.085, 0.33); }
  else if (sheet) { n = vec3f(-sign(r.x), 0.0, 0.0); let rib = abs(fract((p.z - 2.9) / 0.6) - 0.5); base = vec3f(0.034, 0.078, 0.145) * (0.55 + 0.7 * vnoise(p.zy * vec2f(3.0, 1.2))) * (1.0 - 0.5 * smoothstep(0.44, 0.47, rib)); base = mix(base, soil * 0.8, smoothstep(0.55, 0.85, vnoise(p.zy * 5.0 + 3.0)) * 0.7); }
  else { // asphalt, crushed stone, then clay; the bed of the pipe is stone again
    var w = p.xz; var T = U * k; var B = V * k; if (t == e.x) { n = vec3f(-sign(r.x), 0.0, 0.0); w = p.zy; T = V * k; B = vec3f(0.0, 1.0, 0.0); } else if (t == e.z) { n = vec3f(0.0, 0.0, -sign(r.z)); w = p.xy; B = vec3f(0.0, 1.0, 0.0); } else if (t == ramp) { n = vec3f(0.0, 0.8, 0.6); }
    let y = p.y + 0.05 * (vnoise(vec2f(p.x + p.z, 3.0) * 4.0) - 0.5); let stone = y < -1.46 || (y > -0.33 && y < -0.09 && n.y < 0.5); let tx = pbr(select(16u, 17u, stone), w, g, g.yx, select(1.3, 0.8, stone)); base = select(soil * (0.8 + 0.5 * vnoise(w * 1.7)), vec3f(0.24, 0.225, 0.2), stone); if (y > -0.09 && n.y < 0.5) { base = vec3f(0.035); } base *= tx.tint;
    let N = normalize(U * k * n.x + vec3f(0.0, n.y, 0.0) + V * k * n.z + (T * tx.n.x + B * tx.n.y) * 0.8); if (s.y > 0.02) { let x = p + s * (-p.y / s.y); lit = sat(min(min(x.x, box.x - x.x), min(x.z, box.z - x.z)) * 25.0 + 0.5); }
    gDown = t; return Surf(base, 0.95, N, 0.0, vec3f(0.0), CLS_STD, lit, mix(0.14, 1.0, exp(p.y * 1.5)));
  }
  if (s.y > 0.02) { let x = p + s * (-p.y / s.y); lit = sat(min(min(x.x, box.x - x.x), min(x.z, box.z - x.z)) * 25.0 + 0.5); }
  gDown = t; return Surf(base, select(0.55, 0.4, laid), normalize(U * k * n.x + vec3f(0.0, n.y, 0.0) + V * k * n.z), 0.0, vec3f(0.0), CLS_STD, lit, mix(0.14, 1.0, exp(p.y * 1.5)));
}
#endif
#ifndef CUTOUT
#include "ashlar"
#include "piers"
#endif
/** Lamps of the fair (src/models/fair/mats.ts, LIT): what light runs along them; `at` is their place in the row, `how` the pattern. Nothing flashes more than twice a second. */
fn chasing(at: f32, how: f32, t: f32, fp: f32) -> vec3f {
  if (STILL) { return vec3f(0.7); }
  if (how > -512.5) { let u = fract((at - 1.7 * t) / 3.0); return vec3f(mix(0.12 + 1.5 * smoothstep(0.34, 0.24, abs(u - 0.5)), 0.75, smoothstep(0.5, 2.0, fp))); }
  if (how > -513.5) { let u = 0.5 + 0.5 * sin(at * 0.7 - 1.6 * t); return mix(vec3f(0.12, 0.35, 1.2), vec3f(1.1), u * u) * (0.75 + 0.25 * sin(at * 0.21 + 0.9 * t)); }
  if (how > -514.5) { let h = fract(at * 0.03 - 0.12 * t) * 6.0; return (0.12 + 1.1 * clamp(vec3f(abs(h - 3.0) - 1.0, 2.0 - abs(h - 2.0), 2.0 - abs(h - 4.0)), vec3f(0.0), vec3f(1.0))); }
  return vec3f(0.55 + 0.45 * sin(at * 0.4 + 1.3 * t));
}
fn emitGain(ch: u32, I: Inst, phase: f32) -> f32 {
  let night = frame.sunDir.w; let t = frame.camPos.w; let dim = mix(1.0, 0.22, night); let blink = step(0.5, fract(t * 1.35 + I.seed * 7.0)); let braking = mix(3.2, 0.8, night) * f32((I.bits >> 1u) & 1u);
  switch (ch) {
    case 0u: { return dim; }
    case 1u: { return night * 0.55 * step(0.012, I.seed); }
    case 2u: { let on = select(0.0, mix(0.4, 0.5, night), (I.bits & 1u) != 0u); return select(on, max(on, mix(0.24, 0.08, night)), (I.bits & 0xE0000800u) == 0x40000000u); } // whoever drives has lamps on in front by day as well, that is the law in Canada
    case 3u: { return dim * select(0.10 + 0.25 * night * f32(I.bits & 1u), 0.01, (I.bits & 0xE0000800u) == 0x40000800u) + braking; } // nobody sits in a parked car, and its lamps are out
    case 4u: { return mix(3.4, 0.6, night) * blink * f32((I.bits >> 2u) & 1u); }
    case 5u: { return mix(3.4, 0.6, night) * blink * f32((I.bits >> 3u) & 1u); }
    case 6u: { return dim * f32((I.bits >> 6u) & 1u); }
    case 7u: { return dim * f32((I.bits >> 7u) & 1u); }
    case 8u: { return dim * f32((I.bits >> 8u) & 1u); }
    case 9u: { return dim * f32((I.bits >> 9u) & 1u); }
    case 10u: { return dim * f32((I.bits >> 10u) & 1u); }
    case 11u: { return night * 0.6; }
    case 12u: { return night * 0.5 * (0.93 + 0.07 * sin(t * 50.0 + I.seed * 40.0)); }
    case 13u: {
      if ((I.bits >> 30u) == 0u) { return mix(0.7, 0.5, night) * smoothstep(0.2, 0.9, sin(t * 2.1 + I.seed * 5.0)); }
      let k = fract(t * 1.25 + I.seed + phase); return dim * 1.6 * f32((I.bits >> 5u) & 1u) * select(select(0.0, sq(sin(k / 0.55 * 3.14159)), k < 0.55), 0.35, STILL); // siren: one soft pulse a side, blue answers red, two and a half a second in all: three is the limit for eyes that seizures come from. living.ts lights the street in the same beat
    }
    case 14u: { return braking; }
    case 15u: { return select(0.0, mix(1.2, 0.45, night), (I.bits & 0x180u) == 0x180u); }
    default: { return 1.0; }
  }
}
/** The light of a lit place behind glass along one ray, about 0.45 on average. d: the way the eye looks, n: out of the glass, fp: metres a pixel covers there. A strong glow is a hall: storeys of
 *  4.6 m, 5.5 m deep, with a panelled wall, lamps in the ceiling, columns and things that stand about; anything weaker is a room of which one sees that some of it is lighter than the rest. */
fn hallAt(w: vec3f, n: vec3f, d: vec3f, fp: f32, hall: bool) -> vec3f {
  let t = normalize(vec3f(n.z, 0.0, -n.x)); let e = vec3f(dot(d, t), d.y, max(-dot(d, n), 0.06)); let u = dot(w, t); let far = smoothstep(0.12, 0.7, fp);
  if (!hall) { // stretches of wall, shelves and doorways at the back, and here and there a lamp that hangs in front of them
    let k = 3.1 / e.z; let q = vec2f(u + e.x * k + dot(w, n) * 0.31, w.y + e.y * k); let wide = fp * (1.0 + 0.12 * k); let i = floor(q.x / 1.7); let r = hash1(u32(i32(i) + 4096), 11u); let r2 = hash1(u32(i32(i) + 4097), 11u); let f = fract(q.x / 1.7) * 1.7;
    let a = mix(0.3 + 0.55 * r, 0.3 + 0.55 * r2, smoothstep(1.7 - 0.5 * r2 - wide, 1.7 - 0.5 * r2 + wide, f)); let shelf = step(0.7, r) * smoothstep(0.03 + wide, 0.03, abs(fract(q.y / 0.42) - 0.5) * 0.42) * smoothstep(0.1, 0.03, wide);
    let kl = 1.7 / e.z; let l = vec2f(u + e.x * kl, w.y + e.y * kl) / vec2f(3.4, 3.6); let c = floor(l); let o = (l - c - vec2f(0.3 + 0.4 * hash1(u32(i32(c.x) + 4096), 5u), 0.62)) * vec2f(3.4, 3.6); let glow = 2.6 * exp(-dot(o, o) * 26.0) + 0.3 * exp(-dot(o, o) * 1.6);
    return mix(vec3f(1.0, 0.94, 0.86) * (a * (1.0 - 0.45 * shelf)) + glow, vec3f(0.62), far); }
  let H = 4.6; let foot = floor((w.y + 0.2) / H) * H - 0.2; let y = w.y - foot; let side = select(y, H - y, e.y > 0.0); let kz = 5.5 / e.z; let ky = side / max(abs(e.y), 1e-3); let k = min(kz, ky); let p = vec3f(u + e.x * k, y + e.y * k, e.z * k);
  let store = u32(i32(foot * 3.0) + 900); let wide = fp * (1.0 + 0.12 * k); var c = 0.0; var tint = vec3f(1.0);
  if (kz < ky) { // the wall at the back, washed by the lamps above it
    let i = floor(p.x / 3.2); let f = abs(fract(p.x / 3.2) - 0.5) * 3.2; let r = hash1(u32(i32(i) + 4096), store); c = (0.16 + 0.44 * sq(p.y / H)) * (0.7 + 0.6 * r); tint = mix(vec3f(1.0), vec3f(1.12, 0.8, 0.52), step(0.62, fract(r * 5.7)));
    let door = smoothstep(wide, -wide, f - 0.95) * smoothstep(wide, -wide, p.y - 2.5); c *= 1.0 - 0.62 * door * step(0.55, r) - 0.12 * smoothstep(1.56 - wide, 1.6, f);
    let art = smoothstep(wide, -wide, f - 0.8) * smoothstep(wide, -wide, abs(p.y - 2.0) - 0.6); c *= 1.0 + 0.7 * art * step(r, 0.3);
  } else if (e.y > 0.0) { // lamps in rows
    let g = abs(fract(vec2f(p.x / 1.8, p.z / 1.8)) - 0.5) * 1.8; let soft = wide / max(e.y, 0.12); let lamp = mix(smoothstep(0.16 + soft, 0.16 - min(soft, 0.12), length(g)), 0.025, smoothstep(0.25, 0.9, soft)); c = 0.26 + 5.0 * lamp;
  } else { c = 0.13 + 0.14 * smoothstep(5.5, 0.5, p.z); }
  let kc = 1.9 / e.z; let cu = u + e.x * kc; let cy = y + e.y * kc; if (kc < k) { let q = abs(fract(cu / 5.8 + 0.31) - 0.5) * 5.8; let on = smoothstep(wide, -wide, q - 0.26); c = mix(c, 0.2 + 0.2 * smoothstep(0.0, 4.0, cy), on); tint = mix(tint, vec3f(1.0), on); }
  let kf = 3.3 / e.z; let fy = y + e.y * kf; if (kf < k && fy < 1.7) { let fu = (u + e.x * kf) / 1.5; let r = hash1(u32(i32(floor(fu)) + 8192), store); let q = abs(fract(fu) - 0.5) * 1.5; let high = select(0.0, 0.7 + 1.0 * fract(r * 7.3), r > 0.42);
    c = mix(c, 0.05 + 0.1 * fract(r * 13.0), smoothstep(wide, -wide, q - 0.2 - 0.42 * fract(r * 3.7)) * smoothstep(wide, -wide, fy - high)); }
  return mix(tint * c, vec3f(0.42), far);
}
@fragment
fn fragmentMain(input: FragmentInput) -> FragmentOutput {
#if defined(SOME) || defined(CUTOUT)
  if (missing(input.vInst, input.position.xy)) { discard; }
#endif
  let w = input.vW; let m = mats[input.vMat]; let I = insts[input.vInst & SLOT]; let uv = input.vUv; let dx = dpdx(uv) * finer(); let dy = dpdy(uv) * finer(); let wx = dpdx(w) * finer(); let wy = dpdy(w) * finer(); let toCam = frame.camPos.xyz - w; let dist = length(toCam); let fp = length(abs(wx) + abs(wy)) * 0.7;
  var n = normalize(input.vN); let at = (m.flags >> 12u) & 3u; let ch = (m.flags >> 8u) & 15u;
  var s = Surf(m.color, m.rough, vec3f(0.0, 0.0, 1.0), m.metal, vec3f(0.0), CLS_STD, 1.0, 1.0);
  if ((m.flags & 1u) != 0u && (I.bits & 0xD8000000u) != 0x18000000u) { s.albedo *= unpackRgb(I.tint); } // (there the colour is a place, see `anchor`)
  var emis = m.emis;
#ifdef CUTOUT
  if (dot(n, toCam) < 0.0) { n = -n; }
  if (at == 3u) { // spray: soft at the edges, torn into drops that shoot along the streak
    let t = frame.camPos.w; let edge = 1.0 - abs(2.0 * uv.x - 1.0); let ends = smoothstep(0.0, 0.12, uv.y) * smoothstep(1.0, 0.45, uv.y);
    let torn = vnoise(vec2f(uv.x * 2.0 + w.x * 7.0, uv.y * 5.0 - t * 9.0 + w.z * 5.0)); let a = 0.85 * edge * edge * ends * smoothstep(0.15, 0.75, torn + 0.25 * edge);
    if (a < noise1(vec2u(input.position.xy), frame.count.x, 21u)) { discard; }
    emis *= mix(1.0, 0.06, frame.sunDir.w); // at night only the lamps light it; a glow of its own would sprinkle sparks over the whole square
  } else if (at != 0u) {
    let a = atlasAt(at, uv, dx, dy, I.seed); let texel = max(length(dx), length(dy)) * select(2048.0, SIGN_SIDE * 0.5, at == 1u); var cov = (a.a - 0.45) / clamp(texel * 0.55, 0.12, 0.9) + 0.5;
    if ((m.flags & 8u) != 0u) { // a spray of leaves is flat. Seen from its edge it would be a streak, right before the eyes a wall: there it goes, leaf by leaf
      let keep = smoothstep(0.07, 0.36, abs(dot(normalize(cross(wx, wy)), toCam)) / dist) * smoothstep(0.5, 1.7, dist); if (keep < 0.99 && vnoise(uv * 45.0 + I.seed * 9.0) > keep) { discard; }
    }
    if (cov < noise1(vec2u(input.position.xy), frame.count.x, 21u)) { discard; }
    s.albedo *= a.rgb / max(a.a, 0.3) * select(1.0, a.a, at == 1u); emis *= a.rgb;
    if (at == 2u) { // the painted sprays are brighter and yellower than a leaf of maple or linden, which gives back 6, 10 and 4 % of red, green and blue; autumn leaves are right as they are
      s.albedo *= 0.78 + 0.44 * fract(I.seed * 7.31); s.albedo *= mix(vec3f(1.0), vec3f(0.76, 0.78, 1.12), smoothstep(1.12, 1.45, s.albedo.g / max(s.albedo.r, 1e-4)));
    }
  }
  let drawn = drawnBy(m); if (drawn > 2u) { let det = dx.x * dy.y - dx.y * dy.x; let d = -toCam / dist; let p = pitSurf(drawn, m.color, uv, (wx * dy.y - wy * dx.y) / det, (wy * dx.x - wx * dy.x) / det, d, fp); gKeep = 0.0; let q = w + d * gDown; return writeSurf(p, p.n, velocityOf(q, q)); }
  if (drawn > 0u) { if (wires(uv, max(length(dx), length(dy))) <= noise1(vec2u(input.position.xy), frame.count.x, 22u)) { discard; } } else if ((m.flags & 8u) != 0u) { s.cls = CLS_LEAF; }
#endif
  if (m.layer >= 0) {
    let t = pbr(u32(m.layer), uv, dx, dy, m.texSize); s.albedo *= t.tint; s.rough = mix(m.rough, t.rough, 0.6); s.ao = t.ao;
    let det = dx.x * dy.y - dx.y * dy.x; let T0 = (wx * dy.y - wy * dx.y) * sign(det); let T = normalize(T0 - n * dot(n, T0) + vec3f(1e-6, 0.0, 0.0)); let B = cross(n, T); n = normalize(n + (T * t.n.x + B * t.n.y) * 0.9);
  }
  if ((m.flags & 128u) != 0u) { // carved stone: soot and lichen in the folds and where no rain comes, washed pale on top
    let open = sat((length(input.vN) - 0.4) / 0.6); let spots = fbm2(w.xz * 1.7 + w.y * 2.3); let fine = vnoise(w.xz * 23.0 + w.y * 31.0);
    let dirt = sat(smoothstep(0.75, 0.3, open + 0.22 * (spots - 0.5)) * 0.72 + smoothstep(0.1, -0.7, n.y) * 0.22 + 0.16 * (spots - 0.4)); s.albedo *= mix(vec3f(1.05), vec3f(0.5, 0.45, 0.38), dirt) * (0.95 + 0.1 * fine); s.ao *= mix(0.35, 1.0, smoothstep(0.15, 0.85, open)); s.rough = mix(s.rough, 0.95, dirt);
  }
#ifndef CUTOUT
  if (m.misc < -199.5) { s = pierSurf(s, u32(-m.misc - 199.5), w, uv, n, normalize(input.vN), fp); n = s.n; } // the expressway
  else if (m.misc < -15.5) { s = ashlar(s, u32(-m.misc - 15.5), w, I, n, normalize(input.vN), fp); n = s.n; } // cut stone
#endif
  let grime = smoothstep(0.9, 0.0, w.y) * 0.22; s.albedo *= 1.0 - grime * (1.0 - s.metal) * fbm2(w.xz * 2.0 + w.y * 3.0);
  if ((m.flags & 2u) != 0u) { // vehicle and prop glazing
    s.metal = 1.0; s.cls = CLS_GLASS; let g = m.color; s.albedo = vec3f(0.055); s.emissive = g * frame.amb.rgb * 0.35;
    if ((I.bits & 16u) != 0u) { let seat = 0.55 + 0.45 * vnoise(vec2f(dot(w.xz, vec2f(I.yaw * 0.0 + 1.7, 1.7)) * 1.1, w.y * 2.6)); s.emissive += vec3f(1.0, 0.86, 0.66) * 0.34 * frame.sunDir.w * seat; }
  } else if ((m.flags & 4u) != 0u) { s.cls = CLS_COAT; s.metal = coatPaint(m.metal); s.rough = 0.035 + 0.25 * smoothstep(0.35, 0.8, m.rough); }
  if ((m.flags & 0x18000u) != 0u && (I.bits & 0x40000000u) != 0u) { s = finished(s, m, I); }
  var lit = 1.0; if ((m.flags & 0x4000u) != 0u) { let l = behindLens(uv, dx, dy, wx, wy, n, -toCam / dist); s.albedo = mix(s.albedo * l.shade, vec3f(l.grey.x), l.grey.y); lit = l.glow; }
  gGrain = abs(dx) + abs(dy); if ((I.bits & 0x40000000u) != 0u) { s.n = n; s = roadWorn(s, m, I, w, uv, toCam, fp); n = s.n;
    if (m.misc < -1.5) { let q = vec2f(abs(fract(uv.x) - 0.5) - 0.23, 1.0 - fract(uv.y)); lit = lum(s.albedo) * (0.12 + 1.6 * exp(-dot(q * vec2f(3.2, 1.7), q * vec2f(3.2, 1.7)))); } } // the rear plate under its two small lamps
  var ran = vec3f(0.0); // the way of running text since the last frame, or its memory would lie beside it in stripes
  if (max(emis.x, max(emis.y, emis.z)) > 0.0) {
    let rides = (I.bits >> 30u) == 1u; // on vehicles the last two channels are lamps
#ifndef CUTOUT
    if (ch == 15u && !rides) { let id = u32(max(floor(uv.x + 1e-4), 0.0)); scr_foot = (abs(dx) + abs(dy)) / finer(); let c = screenContent(id, vec2f(fract(uv.x), uv.y), frame.camPos.w);
      let det = dx.x * dy.y - dx.y * dy.x; if (abs(det) > 1e-14) { ran = (wx * dy.y - wy * dx.y) / det * (screenRun() * frame.prevCamPos.w); }
      if (screenPrinted(id)) { s.albedo = c * 0.82 + 0.012; s.rough = 0.55; s.emissive = c * mix(0.0, 0.17, frame.sunDir.w) * (0.75 + 0.6 * uv.y); } // cloth under a row of lamps
      else { s.emissive = c * emis * mix(1.0, 0.28, frame.sunDir.w); s.albedo = vec3f(0.02); s.rough = 0.25; } }
    else if (ch == 14u && !rides) { s.emissive = ledAt(w, frame.camPos.w) * emis * frame.sunDir.w * 0.5; }
    else
#endif
    { var run = vec3f(1.0); if (ch == 1u && uv.y < -511.0) { run = chasing(uv.x, uv.y, frame.camPos.w, abs(dx.x) + abs(dy.x)); }
      if (ch == 11u && !rides && (m.flags & 2u) != 0u && abs(n.y) < 0.4 && frame.sunDir.w > 0.02) { run = hallAt(w, n, -toCam / dist, fp, emis.x > 1.3); }
      // a lamp of a vehicle that is smaller than a pixel would be there in one frame and gone in the next: it goes as far as its point of light has come in (`show` in farlamps.wgsl), as in farcar.wgsl. A train, the ferry or an aeroplane has none and keeps its lamps (LONE in living.ts)
      let lens = select(1.0, 1.0 - smoothstep(50.0, 130.0, dist) * smoothstep(0.10, 0.30, 2.0 * frame.camFwd.w * frame.res.w * dist), rides && I.sx <= 1.0 && ((ch >= 2u && ch <= 5u) || ch == 14u));
      s.emissive += emis * lit * lens * run * gLit * emitGain(ch, I, select(0.0, 0.5, emis.z > emis.x)) * select(1.0, mix(1.0, 0.1, min(1.0, 1.6 * frame.sunDir.w)), ch == 0u && (m.flags & 32u) != 0u); } // (up in the CN Tower the lamps are turned down at night, for the view)
  }
  s.n = n; gKeep = select(gShed, 0.0, (m.flags & 16u) != 0u); if ((m.flags & 96u) == 0u) { s = applyWeather(s, w, n, max(sat(0.7 + n.y) * gOpen, 0.8 * gDrip), fp); } // (32, 64: it is indoors)
  let mist = at == 3u; // water in the air is a cloud of dots, other ones in every frame: what is remembered has to average them, not to start again wherever one comes or goes
  var out = writeSurf(s, s.n, velocityOf(w, select(input.vP, w, mist) + ran)); if (m.misc > 0.0 || mist || (I.bits & 0x80000000u) != 0u) { out.color3.a = swaying(out.color3.a); } return out;
}
#endif
#endif
