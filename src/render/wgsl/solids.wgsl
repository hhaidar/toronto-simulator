// Rooms close by as solid things (src/world/solids.ts, tools/textures/interiors/solid.ts). They are drawn before the guests into the same picture of light and distance, in
// negative light: so the wall shader knows them from people (`roomSeen` in rooms.wgsl). Each is cut off at the edges of its own front, because rooms next door may overlap.
#include "frame"
#include "rooms"
struct Place {
  /** left end of the front, on the floor of the room */ at: vec3f, /** 0-7 room, 8 mirrored, 9 its light pulses, 10 a hall in its true size, seen from all sides, 16-18 seed */ kind: u32,
  /** along the front, left to right */ along: vec2f, /** a place x metres from the left wall lies at shift + wide * x */ shift: f32, wide: f32,
  /** the house goes from here to here along the front */ seam: vec2f, /** right and upper edge of the glass through which it is seen; the left and the lower one are `left` and `foot` */ W: f32, H: f32,
  /** box of the corners: metres from the left wall, above the floor, behind the glass */ lo: vec3f, /** how much higher the room is than its model */ high: f32,
  size: vec3f, /** 0-3 its picture, 4-7 the finer one + 1, 8-11 its tiles */ look: u32,
  /** strength of the lamps */ power: f32, /** where in `moves` its things begin */ first: u32, left: f32, foot: f32,
}
var<storage, read> places: array<Place>;
/** Where the things of each room stand beside their place in the model: metres along the front, up; from 1e6 on they are left out, 1e5 up = floor or wall that stretches with the house (src/world/furnish.ts). */
var<storage, read> moves: array<vec2f>;
var picturesA: texture_2d_array<f32>;
var picturesFine: texture_2d_array<f32>;
var picturesTiles: texture_2d_array<f32>;
var wideSampler: sampler;
var tileSampler: sampler;
struct Thing { @builtin(position) position: vec4f, @builtin(clip_distances) clip: array<f32, 6>, @location(0) w: vec3f, @location(1) q: vec3f, @location(2) uv: vec2f, @location(3) c: vec4f, @location(4) @interpolate(flat) i: u32, @location(5) @interpolate(flat) from_: u32, @location(6) gate: vec4f, @location(7) seam: vec2f }
/** The same for the fragment, which must not ask for the distances. */
struct Seen { @location(0) w: vec3f, @location(1) q: vec3f, @location(2) uv: vec2f, @location(3) c: vec4f, @location(4) @interpolate(flat) i: u32, @location(5) @interpolate(flat) from_: u32, @location(6) gate: vec4f, @location(7) seam: vec2f }
fn light8(c: vec3f) -> vec3f { return select(pow((c + 0.055) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(0.04045)); }
@vertex fn thing(@builtin(instance_index) i: u32, @location(0) a: vec4u, @location(1) t: vec2u, @location(2) c: vec4f) -> Thing {
  let G = places[i]; let layer = G.kind & 255u; let R = ROOM_SIZES[layer]; let q = G.lo + vec3f(a.xyz) / 65535.0 * G.size; 
  // the house stretches a little with the front, things keep their shape
  let x = select(q.x, R.x - q.x, (G.kind & 256u) != 0u); let own = moves[G.first + a.w]; let house = a.w == 0u || own.y > 9e4; let u = G.shift + select(x + own.x, G.wide * x, house); let y = select(q.y + own.y, q.y * G.high, house);
  let into = vec2f(G.along.y, -G.along.x); let flat_ = G.at.xz + G.along * u + into * q.z; var o: Thing; o.w = vec3f(flat_.x, G.at.y + y, flat_.y); o.q = q; o.i = i; o.position = select(frame.viewProj * onLand(o.w), vec4f(0.0, 0.0, -1.0, 1.0), own.x > 9e5);
  o.from_ = select(select(2u, 1u, t.x > 1u), 0u, t.x == 0u); o.uv = vec2f(t) / 65535.0; if (t.x == 0u && t.y > 0u) { o.q.x += (f32(t.y) - 8.0) * R.x; } o.c = vec4f(light8(c.rgb), c.a);
  // the ray from the eye goes through the front between its edges: straight in the place, so four planes will do
  let e = frame.camPos.xyz - G.at; let eu = dot(e.xz, G.along); let D = max(-dot(e.xz, into), 0.001); let far = D + q.z; let gu = (u - eu) * D; let gy = (y - e.y) * D;
  o.gate = vec4f((eu - G.left) * far + gu, (G.W - eu) * far - gu, (e.y - G.foot) * far + gy, (G.H - e.y) * far - gy); o.seam = select(vec2f(1.0), vec2f(u - G.seam.x, G.seam.y - u), house); if ((G.kind & 1024u) != 0u) { o.gate = vec4f(1.0); } o.clip = array<f32, 6>(o.gate.x, o.gate.y, o.gate.z, o.gate.w, o.seam.x, o.seam.y); return o;
}
@fragment fn shine(v: Seen) -> @location(0) vec4f {
  let G = places[v.i]; let R = ROOM_SIZES[G.kind & 255u]; let e = roomAt(v.q, R); let p = vec2f(e.x, abs(1.0 - e.y)); let px = dpdx(p); let py = dpdy(p); let tx = dpdx(v.uv); let ty = dpdy(v.uv); var c = v.c;
  if (any(v.gate < vec4f(0.0)) || any(v.seam < vec2f(0.0))) { discard; } // where the device cannot cut by itself
  if (v.from_ < 2u) { // what picture A sees: the nearest rooms have a finer one, which knows nothing of the daylight
    c = textureSampleGrad(picturesA, wideSampler, p, G.look & 15u, px, py); let fine = (G.look >> 4u) & 15u; if (fine > 0u) { c = vec4f(textureSampleGrad(picturesFine, wideSampler, p, fine - 1u, px, py).rgb, c.a); }
    if (v.from_ == 1u) { let own = textureSampleGrad(picturesTiles, tileSampler, v.uv, (G.look >> 8u) & 15u, tx, ty); c = mix(vec4f(own.rgb, v.c.a), c, own.a); } // of a tile only what something hides from that eye
  }
  var lamp = vec3f(G.power * 0.95 * (0.35 + 0.65 * frame.sunDir.w)); if ((G.kind & 512u) != 0u) { lamp *= roomPulse(f32((G.kind >> 16u) & 7u)); }
  return vec4f(-max(roomShow(G.kind & 255u, v.q, roomLight(c, lamp, roomDay()), lamp), vec3f(1e-5)), length(v.w - frame.camPos.xyz));
}
