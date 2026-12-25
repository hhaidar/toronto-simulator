// Whoever sits or stands in the vehicles around you: the same people as on the street. First their pose is worked out: a clip for the legs, one for trunk and
// arms, the back against the seat, the head to where they look, the hands on the wheel, a pole or a strap. Then they are drawn before everything else into a
// picture of colour, direction and distance, and the pane shader sets that between seats, wheel and dashboard (`cabinView` in cabin.wgsl).
/** One of them, see `Occupants` in src/world/occupants.ts. Metres and directions from the hips (standing: from the floor between the feet), looking along -z, in the size of the figure. */
struct Rider {
  /** hips (standing: feet) in the vehicle */ seat: vec3f, /** which way they face there */ face: f32,
  slot: u32, /** 0-7 which figure, 8-19 its palette, 20 the one beside it (last bit turned) holds the pose of the frame before */ person: u32, look: u32, /** 0 sleeps, 1 reflective bands, 3 stands, 4 belt from the left shoulder, 5 from the right one, 8-10 what the hand holds: 1 a cup, 2 a strap, 11 the left one, 12 the pose of an earlier frame will do, 13 white letters across the chest that the belt leaves free */ kind: u32,
  base: u32, /** frames: whole body; trunk and arms, and those they take over from */ fa: u32, fb: u32, fc: u32, ta: f32, tb: f32, tc: f32, blend: f32,
  /** how much trunk and arms have a clip of their own */ lay: f32, /** back leans backwards */ recline: f32, /** and turns to the left */ twist: f32, scale: f32,
  /** head: to the left, up, on the shoulder */ yaw: f32, nod: f32, tilt: f32, /** everything leans to the right */ lean: f32,
  /** left hand: where the fist closes, how much of that counts; along which axis; which way it points */ la: vec3f, lw: f32, ly: vec3f, /** fingers lifted, radians */ tap: f32, lf: vec3f, fade: f32,
  ra: vec3f, rw: f32, ry: vec3f, /** standing: height of the rail a strap hangs from; sitting: of the floor */ rail: f32, rf: vec3f, /** `ra` counts from the mouth */ mouth: f32,
}
var<storage, read> riders: array<Rider>;
/** Per figure: where each bone turns, then from bind space to the grip of the left and of the right hand (three rows each). */
var<storage, read> build: array<vec4f>;
const FIGURE: u32 = BONES + 6u;
/** Middle of the closed fist from its grip, mirrored on the left. */ const HOLLOW: vec3f = vec3f(0.004, 0.0, 0.018);
#ifdef POSE
#include "bones"
var<storage, read_write> pal: array<vec4f>;
var<private> P: u32; // where the palette of this one begins
fn bone(b: u32) -> mat3x4f { let i = P + b * 3u; return mat3x4f(pal[i], pal[i + 1u], pal[i + 2u]); }
fn put(b: u32, m: mat3x4f) { let i = P + b * 3u; pal[i] = m[0]; pal[i + 1u] = m[1]; pal[i + 2u] = m[2]; }
fn onto(m: mat3x4f, p: vec3f) -> vec3f { let q = vec4f(p, 1.0); return vec3f(dot(m[0], q), dot(m[1], q), dot(m[2], q)); }
fn way(m: mat3x4f, d: vec3f) -> vec3f { return vec3f(dot(m[0].xyz, d), dot(m[1].xyz, d), dot(m[2].xyz, d)); }
/** First b, then a; matrices by rows. */
fn times(a: mat3x4f, b: mat3x4f) -> mat3x4f {
  return mat3x4f(a[0].x * b[0] + a[0].y * b[1] + a[0].z * b[2] + vec4f(0.0, 0.0, 0.0, a[0].w), a[1].x * b[0] + a[1].y * b[1] + a[1].z * b[2] + vec4f(0.0, 0.0, 0.0, a[1].w), a[2].x * b[0] + a[2].y * b[1] + a[2].z * b[2] + vec4f(0.0, 0.0, 0.0, a[2].w));
}
/** The way back, for something rigid. */
fn back(m: mat3x4f) -> mat3x4f {
  let t = vec3f(m[0].w, m[1].w, m[2].w); let x = vec3f(m[0].x, m[1].x, m[2].x); let y = vec3f(m[0].y, m[1].y, m[2].y); let z = vec3f(m[0].z, m[1].z, m[2].z); return mat3x4f(vec4f(x, -dot(x, t)), vec4f(y, -dot(y, t)), vec4f(z, -dot(z, t)));
}
/** A turn by the angle with sine s and cosine c about the direction a, that takes the point p to q. */
fn spun(a: vec3f, s: f32, c: f32, p: vec3f, q: vec3f) -> mat3x4f {
  let t = 1.0 - c; let x = vec3f(t * a.x * a.x + c, t * a.x * a.y - s * a.z, t * a.x * a.z + s * a.y); let y = vec3f(t * a.x * a.y + s * a.z, t * a.y * a.y + c, t * a.y * a.z - s * a.x); let z = vec3f(t * a.x * a.z - s * a.y, t * a.y * a.z + s * a.x, t * a.z * a.z + c);
  return mat3x4f(vec4f(x, q.x - dot(x, p)), vec4f(y, q.y - dot(y, p)), vec4f(z, q.z - dot(z, p)));
}
fn about(p: vec3f, a: vec3f, angle: f32) -> mat3x4f { return spun(a, sin(angle), cos(angle), p, p); }
/** The shortest turn from direction a to b that takes p to q. */
fn swing(a: vec3f, b: vec3f, p: vec3f, q: vec3f) -> mat3x4f { let x = cross(a, b); let s = length(x); return spun(select(vec3f(1.0, 0.0, 0.0), x / max(s, 1e-6), s > 1e-5), s, dot(a, b), p, q); }
fn joint(person: u32, b: u32) -> vec3f { return build[person * FIGURE + b].xyz; }
fn clipAt(at: u32, f: u32, t: f32) -> mat3x4f { return boneIn(at, BONES, f, t); }
/** Turns the bones from `first` to `last`; the legs stay out of it. */
fn turnAll(first: u32, last: u32, m: mat3x4f) { for (var b = first; b <= last; b++) { if (b < LEGS || b >= LEGS + 8u) { put(b, times(m, bone(b))); } } }
const LEGS: u32 = 27u; const PHONE: u32 = 35u;
@compute @workgroup_size(1)
fn pose(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= arrayLength(&riders)) { return; } let R = &riders[id.x]; if (((*R).kind & 4096u) != 0u) { return; } P = (((*R).person >> 8u) & 4095u) * BONES * 3u; let who = (*R).person & 255u; let base = (*R).base; let stands = ((*R).kind & 8u) != 0u;
  for (var b = 0u; b < BONES; b++) { put(b, clipAt(base + b, (*R).fa, (*R).ta)); }
  if ((*R).lay > 0.0) { // trunk and arms from other clips, hung on the lowest part of the back
    let low = bone(1u); let kb = times(low, back(clipAt(base + 1u, (*R).fb, (*R).tb))); let kc = times(low, back(clipAt(base + 1u, (*R).fc, (*R).tc))); let mixes = (*R).blend < 1.0;
    for (var b = 2u; b < BONES; b++) { if (b >= LEGS && b < LEGS + 8u) { continue; } var m = times(kb, clipAt(base + b, (*R).fb, (*R).tb)); if (mixes) { m = m * (*R).blend + times(kc, clipAt(base + b, (*R).fc, (*R).tc)) * (1.0 - (*R).blend); } put(b, bone(b) * (1.0 - (*R).lay) + m * (*R).lay); }
  }
  let hip = onto(bone(0u), joint(who, 0u)); let shift = vec3f(hip.x, select(hip.y, 0.0, stands), hip.z); let o = hip - shift; // the hips from now on
  for (var b = 0u; b < BONES; b++) { var m = bone(b); m[0].w -= shift.x; m[1].w -= shift.y; m[2].w -= shift.z; put(b, m); }
  var lap = array<mat3x4f, 2>(bone(10u), bone(20u)); // the hands before the back leans: they stay on the thighs
  if (!stands) { // the soles on the floor of this vehicle, under a low seat farther ahead
    for (var k = 0u; k < 2u; k++) {
      let t = LEGS + k * 4u; let j3 = joint(who, t + 2u); let S = onto(bone(t), joint(who, t)); let K = onto(bone(t), joint(who, t + 1u)); let A = onto(bone(t + 1u), j3); let l1 = distance(S, K); let l2 = distance(K, A);
      let far = vec3f(A.x, (*R).rail + j3.y, A.z - 0.9 * max(0.5 + (*R).rail, 0.0)) - S; let d = min(length(far), (l1 + l2) * 0.985); let n = normalize(far); let W = S + n * d; let c = clamp((l1 * l1 + d * d - l2 * l2) / (2.0 * l1 * d), -1.0, 1.0);
      let pole = normalize(K - S) + vec3f(0.0, 0.2, 0.0); let E = S + n * l1 * c + normalize(pole - n * dot(pole, n)) * l1 * sqrt(1.0 - c * c); let thigh = swing(normalize(K - S), normalize(E - S), S, S);
      put(t, times(thigh, bone(t))); put(t + 1u, times(swing(normalize(A - K), normalize(W - E), K, E), bone(t + 1u))); lap[k] = times(thigh, lap[k]); for (var b = t + 2u; b < t + 4u; b++) { var m = bone(b); m[0].w += W.x - A.x; m[1].w += W.y - A.y; m[2].w += W.z - A.z; put(b, m); }
    }
  }
  let right = vec3f(1.0, 0.0, 0.0); let up = vec3f(0.0, 1.0, 0.0); let ahead = vec3f(0.0, 0.0, 1.0); let recline = (*R).recline;
  if (stands) { let m = times(about(vec3f(0.0), right, recline), about(vec3f(0.0), ahead, -(*R).lean)); for (var b = 0u; b < BONES; b++) { put(b, times(m, bone(b))); } } // from the feet
  else { let side = about(o, ahead, -(*R).lean); put(0u, times(about(o, right, recline * 0.6), bone(0u))); turnAll(1u, BONES - 1u, times(side, about(o, right, recline))); }
  if ((*R).twist != 0.0) { turnAll(2u, BONES - 1u, about(onto(bone(2u), joint(who, 2u)), up, (*R).twist * 0.5)); turnAll(3u, BONES - 1u, about(onto(bone(3u), joint(who, 3u)), up, (*R).twist * 0.5)); }
  for (var k = 0u; k < 2u; k++) { // neck, then head: upright again, and to where they look
    let j = onto(bone(4u + k), joint(who, 4u + k)); let s = select(0.45, 0.55, k == 1u); turnAll(4u + k, 6u, times(about(j, ahead, ((*R).tilt + (*R).lean * 0.8) * s), times(about(j, up, (*R).yaw * s), about(j, right, ((*R).nod - recline) * s))));
  }
  let mouth = onto(bone(5u), joint(who, 5u)) + vec3f(0.0, 0.045, -0.115);
  for (var side = 0u; side < 2u; side++) {
    let w = select((*R).lw, (*R).rw, side == 1u); let lay = select((*R).lay, 1.0, stands); if (w <= 0.0 && lay >= 1.0) { continue; }
    let u = select(8u, 18u, side == 1u); let hand = u + 2u; let g = who * FIGURE + BONES + side * 3u; let grip = mat3x4f(build[g], build[g + 1u], build[g + 2u]); let old = bone(hand); let G = back(grip); let a = times(old, G); let b = times(lap[side], G); // the grip where the clip has it, and where it lies on the lap: its axes are the columns
    var to = select((*R).la, (*R).ra, side == 1u); if (side == 1u) { to = mix(to, to + mouth, (*R).mouth); }
    let at = mix(mix(vec3f(b[0].w, b[1].w, b[2].w), vec3f(a[0].w, a[1].w, a[2].w), lay), to, w); let y = normalize(mix(mix(vec3f(b[0].y, b[1].y, b[2].y), vec3f(a[0].y, a[1].y, a[2].y), lay), select((*R).ly, (*R).ry, side == 1u), w)); let f = mix(-mix(vec3f(b[0].z, b[1].z, b[2].z), vec3f(a[0].z, a[1].z, a[2].z), lay), select((*R).lf, (*R).rf, side == 1u), w); let z = -normalize(f - y * dot(f, y)); let x = cross(y, z);
    let thin = w * f32(side == 0u || ((*R).kind & 0x700u) != 0x100u); let place = at - (x * HOLLOW.x * select(-1.0, 1.0, side == 1u) + z * HOLLOW.z) * thin; // a rim, a pole, a strap go through the fist
    var H = times(mat3x4f(vec4f(x.x, y.x, z.x, place.x), vec4f(x.y, y.y, z.y, place.y), vec4f(x.z, y.z, z.z, place.z)), grip);
    let j1 = joint(who, u); let j2 = joint(who, u + 1u); let j3 = joint(who, hand); let S = onto(bone(u), j1); let l1 = distance(j1, j2); let l2 = distance(j2, j3); let far = onto(H, j3) - S; let d = min(length(far), (l1 + l2) * 0.985); let n = normalize(far); let W = S + n * d; // shoulder, wrist
    let c = clamp((l1 * l1 + d * d - l2 * l2) / (2.0 * l1 * d), -1.0, 1.0); let out_ = select(-1.0, 1.0, side == 1u); let e0 = onto(bone(u), j2); let pole = mix(normalize(e0 - S), normalize(vec3f(out_ * 0.75, -1.0, 0.15)), w); let E = S + n * l1 * c + normalize(pole - n * dot(pole, n)) * l1 * sqrt(1.0 - c * c); // elbow
    put(u, times(swing(normalize(e0 - S), normalize(E - S), S, S), bone(u))); let e1 = onto(bone(u + 1u), j2); let w0 = onto(bone(u + 1u), j3); var fore = times(swing(normalize(w0 - e1), normalize(W - E), e1, E), bone(u + 1u));
    let r = times(H, back(fore)); let axis = normalize(W - E); let tw = 2.0 * atan2(dot(vec3f(r[2].y - r[1].z, r[0].z - r[2].x, r[1].x - r[0].y), axis), 1.0 + r[0].x + r[1].y + r[2].z); fore = times(about(E, axis, clamp(tw, -1.6, 1.6) * 0.6), fore); put(u + 1u, fore); // half of what the hand turns the forearm does
    let now = onto(H, j3); H[0].w += W.x - now.x; H[1].w += W.y - now.y; H[2].w += W.z - now.z; let loose = times(H, back(old)); let fist = times(H, back(clipAt(base + hand, FIST, 0.0)));
    let knuckle = onto(H, joint(who, hand + 5u)); let hinge = way(times(H, back(grip)), up); let lift = about(knuckle, hinge, (*R).tap * out_);
    let shut = select(w, 0.0, ((*R).kind & 16384u) != 0u); // whoever waves has the hand open
    for (var b = hand + 1u; b < u + 9u; b++) { var m = times(loose, bone(b)) * (1.0 - shut) + times(fist, clipAt(base + b, FIST, 0.0)) * shut; if (b > hand + 2u && (*R).tap != 0.0) { m = times(lift, m); } put(b, m); }
    if (side == 1u) { put(PHONE, times(loose, bone(PHONE))); } put(hand, H);
  }
}
#else
#include "frame"
#include "inst"
var<storage, read> pal: array<vec4f>;
var peopleTex: texture_2d_array<f32>;
var peopleTexSampler: sampler;
var wearTex: texture_2d_array<f32>;
var wearTexSampler: sampler;
var paintTex: texture_2d<f32>;
#include "looks"
#include "lids"
struct Shown { @invariant @builtin(position) position: vec4f, @location(0) w: vec3f, /** direction in the vehicle */ @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) @interpolate(flat) i: u32, /** 1 on the head, -1 on the feet; how much of it belongs to the trunk */ @location(4) part: vec2f, /** at rest */ @location(5) rest: vec3f, /** where it was in the frame before, as far as somebody stirs */ @location(6) was: vec3f, /** see lids.wgsl */ @location(7) lid: vec4f }
fn turnedBy(q: vec3f, yaw: f32) -> vec3f { let s = sin(yaw); let c = cos(yaw); return vec3f(c * q.x + s * q.z, q.y, -s * q.x + c * q.z); }
/** From the vehicle to the world: leaning on its springs, on a slope, as `vertexMain` in uber.wgsl does with its body. */
fn outside(I: Inst, q: vec3f) -> vec3f { let y = vec3f(0.0, ROLL_Y, 0.0); let p = lean(sprung(I.bits), q - y) + y; let sp = sin(I.pitch); let cp = cos(I.pitch); return I.pos + turnedBy(vec3f(p.x, cp * p.y - sp * p.z, sp * p.y + cp * p.z), I.yaw); }
/** Where the palettes of somebody begin: now, and in the frame before. */
fn halves(R: Rider) -> vec2u { let a = (R.person >> 8u) & 4095u; return vec2u(a, a ^ ((R.person >> 20u) & 1u)) * BONES; }
fn shown(i: u32, q: vec3f, was: vec3f, n: vec3f) -> Shown { let R = riders[i]; var o: Shown; o.i = i; o.n = turnedBy(n, R.face); o.w = outside(insts[R.slot], R.seat + turnedBy(q * R.scale, R.face)); o.was = outside(insts[R.slot], R.seat + turnedBy(was * R.scale, R.face)); o.position = frame.viewProj * onLand(o.w); return o; }
@vertex fn body(@builtin(instance_index) i: u32, @location(0) aPos: vec3f, @location(1) aNrm: vec4f, @location(2) aUv: vec2f, @location(3) aJoint: vec4u, @location(4) aWeight: vec4f) -> Shown {
  var m: mat3x4f; var m0: mat3x4f; var part = vec2f(0.0); let at = halves(riders[i]);
  for (var k = 0u; k < 4u; k++) {
    let w = aWeight[k]; if (w <= 0.0) { continue; } let b = aJoint[k]; let j = (at.x + b) * 3u; m += mat3x4f(pal[j], pal[j + 1u], pal[j + 2u]) * w; if (at.y != at.x) { let k0 = (at.y + b) * 3u; m0 += mat3x4f(pal[k0], pal[k0 + 1u], pal[k0 + 2u]) * w; }
    if (b == 5u || b == 6u) { part.x += w; } else if (b > 28u && b < 35u && b != 31u && b != 32u) { part.x -= w; } if (b < 4u || b == 7u || b == 17u) { part.y += w; }
  }
  if (at.y == at.x) { m0 = m; } let R = riders[i]; var p = vec4f(aPos, 1.0); var nrm = aNrm.xyz; let lid = eyeMark(aNrm.w, aJoint, R.look ^ (((R.person >> 9u) & 2047u) * 7919u), frame.camPos.w, f32(R.kind & 1u), &p, &nrm); var o = shown(i, vec3f(dot(m[0], p), dot(m[1], p), dot(m[2], p)), vec3f(dot(m0[0], p), dot(m0[1], p), dot(m0[2], p)), vec3f(dot(m[0].xyz, nrm), dot(m[1].xyz, nrm), dot(m[2].xyz, nrm)));
  o.uv = aUv; o.part = part; o.rest = vec3f(aPos.xy, aNrm.z); o.lid = lid; return o;
}
fn lumi(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
/** `hash1` in common.wgsl. */
fn hashed(h: u32, k: u32) -> f32 { let v = (h + k * 0x9e3779b9u) * 747796405u + 2891336453u; let w = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u; return f32(((w >> 22u) ^ w) >> 8u) * (1.0 / 16777216.0); }
struct Seen { /** root of the colour; 0 nobody, 1 cloth, 2 skin, 3 hair, 4 things */ @location(0) a: vec4f, /** distance from the eye in 1/1024 m; direction in the vehicle, 8 bits each; how far this spot moved on the screen, 32768 + 32768 per picture */ @location(1) b: vec4u }
fn seen(v: Shown, c: vec3f, n: vec3f, kind: f32) -> Seen {
  let k = n / (abs(n.x) + abs(n.y) + abs(n.z)); let e = select((1.0 - abs(k.zx)) * select(vec2f(-1.0), vec2f(1.0), k.xz >= vec2f(0.0)), k.xz, k.y >= 0.0);
  var o: Seen; o.a = vec4f(sqrt(clamp(c, vec3f(0.0), vec3f(0.9))), kind / 255.0); let q = vec2u(round(e * 127.0 + 127.0)); let c1 = frame.viewProjU * onLand(v.w); let c0 = frame.viewProjU * onLand(v.was); let stir = clamp((c1.xy / c1.w - c0.xy / c0.w) * vec2f(16384.0, -16384.0), vec2f(-32000.0), vec2f(32000.0));
  o.b = vec4u(u32(min(distance(v.w, frame.camPos.xyz) * 1024.0, 65535.0)), q.x | (q.y << 8u), vec2u(round(stir + 32768.0))); return o;
}
fn veiled(at: vec2f, share: f32) -> bool { return fract(52.9829189 * fract(dot(at, vec2f(0.06711056, 0.00583715))) + 0.618034 * f32(frame.count.x & 63u)) >= share; }
/** From a direction in the world to one in the vehicle, `cbInto` in cabin.wgsl. */
fn inside(I: Inst, a: vec3f) -> vec3f { let sy = sin(I.yaw); let cy = cos(I.yaw); let sp = sin(I.pitch); let cp = cos(I.pitch); let b = vec3f(cy * a.x - sy * a.z, a.y, sy * a.x + cy * a.z); return unlean(sprung(I.bits), vec3f(b.x, cp * b.y + sp * b.z, cp * b.z - sp * b.y)); }
@fragment fn dressed(v: Shown) -> Seen {
  let R = riders[v.i]; let layer = (R.look >> 8u) & 63u; let lid = lidOver(v.lid); let uv = select(v.uv, v.lid.xy, lid > 0.0); var t = textureSampleBias(peopleTex, peopleTexSampler, uv, layer, -0.4); if (lid < 0.0) { t = vec4f(t.rgb * 0.16, 1.0); } let dx = dpdx(v.uv); let dy = dpdy(v.uv); let rough = length(dpdx(v.rest.xy)) + length(dpdy(v.rest.xy)); let I = insts[R.slot]; let px = inside(I, dpdx(v.w)); let py = inside(I, dpdy(v.w));
  if (t.a < 0.5 || veiled(v.position.xy, R.fade)) { discard; }
  let away = v.w - frame.camPos.xyz; let far = length(away); var n = normalize(v.n); if (dot(n, inside(I, away)) > 0.0) { n = -n; }
  let D = dress(t.rgb, uv, dx, dy, layer, R.look); var c = D.c; let skin = D.skin; let l = lumi(t.rgb);
  if (far < 12.0 && lid == 0.0) { // folds, seams and strands from the picture
    let e = 3.0 / 1024.0; let l0 = sqrt(lumi(t.rgb)); let gx = max(length(dx), e); let gy = max(length(dy), e); let hu = sqrt(lumi(textureSampleGrad(peopleTex, peopleTexSampler, v.uv + vec2f(e, 0.0), layer, vec2f(gx, 0.0), vec2f(0.0, gy)).rgb)) - l0; let hv = sqrt(lumi(textureSampleGrad(peopleTex, peopleTexSampler, v.uv + vec2f(0.0, e), layer, vec2f(gx, 0.0), vec2f(0.0, gy)).rgb)) - l0;
    let g = clamp(vec2f(hu, hv), vec2f(-0.2), vec2f(0.2)) / e * mix(0.026, 0.006, skin) * (1.0 - smoothstep(7.0, 12.0, far)); let r1 = cross(py, n); let r2 = cross(n, px); let det = dot(px, r1); var s = sign(det) * (dot(g, dx) * r1 + dot(g, dy) * r2) / max(abs(det), 1e-12); s *= min(1.0, 0.8 / max(length(s), 1e-4)); n = normalize(n - s);
  }
  var kind = 1.0; if (skin > 0.5) { kind = 2.0; } else if (v.part.x > 0.67 && l < 0.25) { kind = 3.0; }
  if ((R.kind & 2u) != 0u && v.part.x < 0.3 && kind == 1.0) { // reflective bands: one around the chest, two around each sleeve, silver on yellow
    let b0 = (R.person & 255u) * FIGURE; let p = vec2f(abs(v.rest.x), v.rest.y); let s = vec2f(abs(build[b0 + 18u].x), build[b0 + 18u].y); let arm = vec2f(abs(build[b0 + 20u].x), build[b0 + 20u].y) - s; let long = length(arm); let along = dot(p - s, arm) / long; let beside = abs((p.x - s.x) * arm.y - (p.y - s.y) * arm.x) / long; let edge = max(rough, 0.001);
    let off = select(min(abs(along - 0.3 * long), abs(along - long + 0.09)) + step(0.14, beside), abs(p.y - build[b0 + 3u].y + 0.05), v.part.y > 0.5); c = mix(c, vec3f(0.52, 0.6, 0.06) * (0.55 + 0.9 * sqrt(l)), smoothstep(edge, -edge, off - 0.027)); c = mix(c, vec3f(0.56, 0.57, 0.58), smoothstep(edge, -edge, off - 0.011));
  }
  let side = select(select(0.0, 1.0, (R.kind & 32u) != 0u), -1.0, (R.kind & 16u) != 0u);
  if (side != 0.0 && v.part.y > 0.6 && v.part.x < 0.3 && v.rest.z < 0.25) { // the belt, from the outer shoulder to the inner hip and across the lap
    let b0 = (R.person & 255u) * FIGURE; let top = build[b0 + 7u].y; let hip = build[b0].y; let p = v.rest.xy; let from_ = vec2f(side * 0.115, top + 0.05); let to = vec2f(-side * 0.17, hip + 0.09); let d = normalize(to - from_); let across = dot(p - from_, vec2f(-d.y, d.x)); let edge = max(rough, 0.001);
    let web = smoothstep(edge, -edge, abs(across) - 0.0235) * step(to.y, p.y) * (1.0 - smoothstep(0.03, 0.2, l) * f32((R.kind >> 13u) & 1u)); let hem = 1.0 - 0.45 * smoothstep(0.014, 0.022, abs(across)); c = mix(c, vec3f(0.021, 0.021, 0.023) * hem * (0.85 + 0.3 * step(0.5, fract(across * 160.0))), web); kind = select(kind, 1.0, web > 0.5);
  }
  return seen(v, c, n, kind);
}
// what they hold: a paper cup with its lid, or a strap up to the rail
@vertex fn held(@builtin(instance_index) i: u32, @builtin(vertex_index) v: u32) -> Shown {
  let R = riders[i]; let left = (R.kind & 2048u) != 0u; let g = (R.person & 255u) * FIGURE + BONES + select(3u, 0u, left); let two = (halves(R) + select(20u, 10u, left)) * 3u; let j = two.x; let j0 = two.y; let strap = (R.kind & 0x700u) == 0x200u;
  let k = v % 6u; let u = f32(v / 6u % 12u) + f32(k == 1u || k == 2u || k == 4u); let ring = v / 72u; let h = f32(k == 2u || k == 4u || k == 5u); let a = u * 0.523599;
  // rings from below: the cup, the edge of the lid, the lid
  var r = vec2f(0.029, 0.039); var y = vec2f(-0.052, 0.052); if (ring == 1u) { r = vec2f(0.042, 0.041); y = vec2f(0.05, 0.062); } else if (ring == 2u) { r = vec2f(0.041, 0.0); y = vec2f(0.062, 0.063); }
  var q = vec3f(cos(a) * mix(r.x, r.y, h), mix(y.x, y.y, h), sin(a) * mix(r.x, r.y, h)); var n = select(vec3f(cos(a), 0.0, sin(a)), vec3f(0.0, 1.0, 0.0), ring == 2u);
  // the grip in the palette: hand · grip, as the kernel left it
  let G = mat3x4f(build[g], build[g + 1u], build[g + 2u]); let ax = vec3f(G[0].x, G[1].x, G[2].x); let ay = vec3f(G[0].y, G[1].y, G[2].y); let t = vec3f(G[0].w, G[1].w, G[2].w);
  if (strap) { q = HOLLOW * vec3f(select(1.0, -1.0, left), 1.0, 1.0); n = vec3f(cos(a) * 0.3, 0.0, sin(a)); }
  // `build` holds the way from bind space to the grip; back again is its transpose
  let p = G[0].xyz * (q.x - t.x) + G[1].xyz * (q.y - t.y) + G[2].xyz * (q.z - t.z); let pn = G[0].xyz * n.x + G[1].xyz * n.y + G[2].xyz * n.z; let e = vec4f(p, 1.0);
  var at = vec3f(dot(pal[j], e), dot(pal[j + 1u], e), dot(pal[j + 2u], e)); var was = vec3f(dot(pal[j0], e), dot(pal[j0 + 1u], e), dot(pal[j0 + 2u], e)); var no = vec3f(dot(pal[j].xyz, pn), dot(pal[j + 1u].xyz, pn), dot(pal[j + 2u].xyz, pn));
  if (strap) { let hand = select(R.ra, R.la, left); let to = select(R.rf, R.lf, left); at = mix(at - vec3f(0.0, 0.07, 0.0), vec3f(hand.x + to.x * 0.1, R.rail, hand.z + to.z * 0.1), h) + vec3f(cos(a) * 0.015, 0.0, sin(a) * 0.005); was = at; } // from the rail
  var o = shown(i, at, was, normalize(no)); o.uv = vec2f(f32(ring), mix(y.x, y.y, h)); o.part = vec2f(f32(strap), 0.0); if ((R.kind & 0x700u) == 0u || (strap && ring > 0u)) { o.position = vec4f(0.0, 0.0, -1.0, 1.0); } return o;
}
@fragment fn thing(v: Shown) -> Seen {
  let R = riders[v.i]; if (veiled(v.position.xy, R.fade)) { discard; } let n = normalize(v.n); if (v.part.x > 0.5) { return seen(v, vec3f(0.03), n, 4.0); }
  let q = hashed(R.look, 31u); let sleeve = v.uv.x < 0.5 && abs(v.uv.y) < 0.026; let paper = select(vec3f(0.62, 0.6, 0.56), vec3f(0.33, 0.21, 0.12), q > 0.55); return seen(v, select(select(paper, vec3f(0.05), v.uv.x > 0.5), vec3f(0.24, 0.15, 0.085), sleeve && q <= 0.55), n, 4.0);
}
#endif
