#include "frame"
#include "common"
#include "far"
// Where everybody of the far traffic (src/sim/far.ts) is right now, and who of them is in view: the real models in their coarsest form first,
// boxes further off. Runs once per frame before anything is drawn.
var<storage, read> farVeh: array<vec4u>; // see Far.put: elements, metres, speed and acceleration, time + type + colour + flags
var<storage, read> farEl: array<vec4f>; // where its points begin, how many stretches, 1 / their length, its own length
var<storage, read> farPts: array<vec4f>;
var<storage, read_write> poses: array<Pose>; // after those of the far simulation come the ones of the detailed one, written by fartraffic.ts
var<storage, read_write> lists: array<u32>;
var<storage, read_write> args: array<atomic<u32>>; // the engine's draw arguments, five words each; how many to draw is the second
uniform farNow: vec4f; // seconds of the simulation's clock modulo 64, the same in the last frame, slots in use, first set of draw arguments
uniform farMore: vec4f; // vehicles of the detailed simulation, where they begin, room for lamps, how dark drivers find it
uniform farLod: vec4f; // metres up to which the models are drawn, up to which the boxes, up to which shadows and light on the road; from where on those of the detailed simulation are drawn here
uniform farHave: vec4f; // types that have a model, sixteen bits each; seconds that a change of lane takes, 0 if the records have no room for it; strength of the lamps

/** Metres since the record was written. */
fn moved(v: f32, a: f32, t: f32) -> f32 { let stop = a < 0.0 && v + a * t < 0.0; return select((v + 0.5 * a * t) * t, v * v / max(-2.0 * a, 1e-6), stop); }
fn onEl(e: u32, s: f32) -> vec3f { let E = farEl[e]; let k = s * E.z; let i = clamp(floor(k), 0.0, max(E.y - 1.0, 0.0)); let o = u32(E.x + i); return mix(farPts[o].xyz, farPts[o + 1u].xyz, k - i); }
/** A point of the path: metres from the start of the element under the front bumper, below 0 on the one before it. */
fn onPath(e: vec2u, s: f32) -> vec3f { if (s >= 0.0 || e.x == e.y) { return onEl(e.x, s); } return onEl(e.y, farEl[e.y].w + s); }
/** The same for somebody who is getting over from lane e.y into lane e.x beside it, with `left` of that still to go. */
fn onTwo(e: vec2u, s: f32, left: f32) -> vec3f { return mix(onEl(e.x, s), onEl(e.y, s * farEl[e.y].w / farEl[e.x].w), smoothstep(0.0, 1.0, left)); }
var<workgroup> found: array<vec2u, 64>; // of the 64 vehicles that are looked at together: who, and in which lists (its model or box in the low bits, then one bit for the shadow and one for the light on the road)
const NOBODY: vec2u = vec2u(0u, 63u);
fn listed(what: u32, g: u32) -> bool { return (what & 63u) == g || (g == FAR_SHADES && (what & 64u) != 0u) || (g == FAR_POOLS && (what & 128u) != 0u); }
fn whereTo(id: vec3u) -> vec2u {
  let hi = u32(uniform.farNow.z); let cap = u32(uniform.farMore.y); let own = id.x < hi; var i = id.x; if (!own) { i = cap + id.x - hi; if (id.x - hi >= u32(uniform.farMore.x)) { return NOBODY; } } var P: Pose;
  if (own) {
    let W = farVeh[i]; if (W.x == 0xffffffffu) { poses[i].kind = 0xffffffffu; return NOBODY; }
    let sway = uniform.farHave.z; let bits = select(0xffffu, 0x3fffu, sway > 0.0); let e = vec2u(W.x & bits, (W.x >> 16u) & bits); let over = select(0u, ((W.x >> 14u) & 3u) | ((W.x >> 30u) << 2u), sway > 0.0); let va = unpack2x16float(W.z); let kind = W.w >> 16u; let D = FAR_DIM[farType(kind)]; var t = uniform.farNow.x - f32(W.w & 0xffffu) / 1024.0; if (t < -32.0) { t += 64.0; } if (t > 32.0) { t -= 64.0; }
    var dt = uniform.farNow.x - uniform.farNow.y; if (dt < -32.0) { dt += 64.0; } let s0 = bitcast<f32>(W.y); let s = s0 + moved(va.x, va.y, clamp(t, 0.0, 1.0)); let b = s0 + select(moved(va.x, va.y, clamp(t - dt, 0.0, 1.0)), -va.x * (dt - t), t < dt);
    var f: vec3f; var r: vec3f; var f1: vec3f; var r1: vec3f;
    if (over == 0u) { f = onPath(e, s - D.y); r = onPath(e, s - D.y - D.z); f1 = onPath(e, b - D.y); r1 = onPath(e, b - D.y - D.z); }
    else { let left = f32(over) / 15.0 - clamp(t, 0.0, 1.0) / sway; let was = left + dt / sway; f = onTwo(e, s - D.y, left); r = onTwo(e, s - D.y - D.z, left + 0.12); f1 = onTwo(e, b - D.y, was); r1 = onTwo(e, b - D.y - D.z, was + 0.12); } // (the front goes first)
    let d = f - r; let fl = max(length(d.xz), 0.1); let back = (D.x * 0.5 - D.y) / fl;
    let d1 = f1 - r1; let back1 = (D.x * 0.5 - D.y) / max(length(d1.xz), 0.1);
    P.p = f - d * back; P.yaw = atan2(-d.x, -d.z); P.q = f1 - d1 * back1; P.qyaw = atan2(-d1.x, -d1.z); P.v = max(va.x + va.y * clamp(t, 0.0, 1.0), 0.0); P.pitch = atan2(d.y, fl); P.kind = kind; P.seed = fract(f32(i) * 0.61803 + 0.5); poses[i] = P;
  } else { P = poses[i]; }
  let type_ = farType(P.kind); let L = FAR_DIM[type_].x; let q = onLand(P.p).xyz - frame.eye.xyz; let z = dot(q, frame.camFwd.xyz); let k = frame.camFwd.w; let far = length(q); let near = far < uniform.farLod.z; let R = L * 0.5 + select(1.0, 7.0, near && frame.sunDir.w > 0.05);
  if (z < -R || far > uniform.farLod.y || abs(dot(q, frame.camRight.xyz)) > (z * k + R * 1.4) * frame.camRight.w + R || abs(dot(q, frame.camUp.xyz)) > z * k + R * 1.6) { return NOBODY; }
  let have = u32(uniform.farHave.x) | (u32(uniform.farHave.y) << 16u); let model = own && far < uniform.farLod.x * (0.94 + 0.12 * P.seed) && ((have >> type_) & 1u) != 0u;
  var what = 63u; if (model) { what = type_; } else if (own || far > uniform.farLod.w) { what = FAR_BOXES; }
  if (near && (own || far > 140.0)) { what |= 64u; if (farLit(P.kind, uniform.farMore.w) && far > 80.0) { what |= 128u; } } return vec2u(i, what);
}
/** Each thread sees to one list: it counts who of the 64 belongs there and takes places for all of them at once. (One vehicle after the other, thousands of times a frame, many threads would add to the same few numbers at the same moment.) */
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) g: u32) {
  found[g] = whereTo(id); workgroupBarrier(); if (g > FAR_POOLS) { return; }
  var n = 0u; for (var k = 0u; k < 64u; k++) { if (listed(found[k].y, g)) { n++; } } if (n == 0u) { return; }
  let count = (u32(uniform.farNow.w) + g) * 5u + 1u; var at = atomicAdd(&args[count], n); if (g == FAR_POOLS) { return; } // (they have no list of their own)
  let all = arrayLength(&poses); let boxes = FAR_BOXES * FAR_LIST; let base = select(select(g * FAR_LIST, boxes, g == FAR_BOXES), boxes + all, g == FAR_SHADES); let room = select(FAR_LIST, all, g >= FAR_BOXES);
  if (at + n > room) { atomicSub(&args[count], min(n, at + n - room)); } for (var k = 0u; k < 64u && at < room; k++) { if (listed(found[k].y, g)) { lists[base + at] = found[k].x; at++; } }
}
