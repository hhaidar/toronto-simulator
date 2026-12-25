// Cabins behind vehicle glass. To the renderer the panes stay opaque; this follows the eye through them into the vehicle's
// own space and finds seats, dashboard, steering wheel and people, or the street behind the windows on the far side.
// No triangles, true parallax, somebody else in every car. The uv of the glass carries the kind of cabin (kit/cabins.ts).
// Buses and streetcars are the same thing with many rows behind the driver: a hall, lit at night.
const CB_PLACES: u32 = 36u; // in each list, and how many lists there are for each group and season: FOLK in kit/cabins.ts, src/world/passengers.ts
const CB_WAYS: u32 = 4u;
const CB_GROUPS: u32 = 8u;
const CB_EMPTY: u32 = 0x800u; // instance bit: parked, nobody inside
const CB_FREE: u32 = 0x40u; // instance bit: the roof sign of a taxi is lit, so there is only the driver
const CB_DOORS = vec2u(0x100u, 0x80u); // instance bits: a door on the left, on the right is open. Whoever gets in or out there is one of the crowd. Both at once mean that it is backing up
const CB_FARE = vec2u(0x400u, 0x200u); // instance bits: exactly one passenger, behind the driver, behind on the right
struct Cab {
  hip: vec4f, // driver's hip point: distance from the centreline, height, z; then the distance to the next row of seats (0 = one row)
  shell: vec4f, // half width inside at the window sill, narrowing per metre above it, height of the sill, height of the headliner
  screen: vec4f, // windscreen: z at the height of the dash, slope dz/dy; height of the dash, z of its rear edge
  tail: vec4f, // rear glass: z at the sill, slope dz/dy; z of the B and the C pillar, in a hall half the gap between two windows and their upper edge
  odds: vec4f, // light through front and rear side windows; chance of a passenger in front (in a full hall: of somebody standing) and of each one behind
  more: vec4f, // lower edge of the rear glass (in a car the parcel shelf), how much higher one sits behind (in a hall: than on a plain seat), clothes: 0 any, 1 police, 2 ambulance, 3 transit, 4 trades, 5 for a railway coach with its blue seats, 6 fire service; roof light at night
  hall: vec4f, // distance between the rows behind (0 = a car, with one), how far their seats are from the centreline, height of the floor; size of the steering wheel (0 = levers)
  wall: vec4f, // partition behind the driver of a hall: z, height up to which it is solid, x at which it ends; then the first pillar between its windows
  gate: vec4f, // doors on the right, where nobody sits: from z to z; distance between the pillars; how much higher the floor is behind the doors
}
/** How many cabins there are. Behind them in `cabs` comes a second record for each, with what its wipers keep clear (`cleared` in kit/wiper-list.ts, read by wear.wgsl), then the people. */
fn cbCount() -> u32 { return (arrayLength(&cabs) - 2u * CB_GROUPS * CB_WAYS * CB_PLACES) / 2u; }
/** Somebody: whether they are there and stand; where and which way they face; how far back the elbow is; the hand; their colours: a place in the lists behind the cabins (kit/riders.ts). */
struct Occ { here: bool, up: bool, at: vec3f, face: vec2f, elbow: f32, hand: vec3f, folk: u32, /** somebody shares the bench, on the other side of its middle; their colours */ pair: bool, folk2: u32 }
/** Pictures of the people in the vehicles around, drawn before (occupants.wgsl): root of the colour and what it is, distance from the eye as bits and direction in the vehicle; metres up to which they are used in a car and in a hall, over the last eight simple shapes take over. */
var folkA: texture_2d<f32>;
var folkB: texture_2d<u32>;
uniform folkReach: vec2f;
/** The pixel, from whoever calls cabinView. */
var<private> gSpot: vec2f;
/** How far the person seen there has moved on the screen by themselves. */
var<private> gStir: vec2f;
/** base takes the light that falls on the pane (lamps, headlights), sun the same for the sun with its shadow once it is divided by how squarely that falls on the pane, glow is what else comes back. */
#ifdef DOORWAY
/** Through an open door: the colour of what is there, what comes back of the light through the windows, which way it faces in the world and how far behind the opening it is. */
struct Inside { base: vec3f, glow: vec3f, n: vec3f, far: f32 }
#else
struct Inside { base: vec3f, sun: vec3f, glow: vec3f }
#endif
/** How far behind the pane it is what the eye meets. */
var<private> gBehind: f32 = 0.0;
// All this takes more numbers than a pixel has registers for, and what the compiler puts aside meanwhile does not always come back intact on Apple
// chips. So c and v are only the places of cabin and vehicle in their buffers, and whoever calls cabinView works out normal and roughness afterwards.

fn cbMin(a: f32, b: f32, k: f32) -> f32 { let h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
fn cbCap(p: vec3f, a: vec3f, b: vec3f, ra: f32, rb: f32) -> f32 { let ab = b - a; let h = sat(dot(p - a, ab) / dot(ab, ab)); return length(p - a - ab * h) - mix(ra, rb, h); }
fn cbEll(p: vec3f, r: vec3f) -> f32 { let a = length(p / r); return a * (a - 1.0) / max(length(p / (r * r)), 1e-4); }
fn cbBox(p: vec3f, b: vec3f, r: f32) -> f32 { let q = abs(p) - b + r; return length(max(q, vec3f(0.0))) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }

/** At least so far away from a box: cheap, for everything that is not close. */
fn cbFar(p: vec3f, b: vec3f) -> f32 { let q = abs(p) - b; return max(q.x, max(q.y, q.z)); }

/** How full a bus is: rush hours, quiet nights, and every one a little different. */
fn cbCrowd(v: u32) -> f32 {
  let seed = u32(insts[v].seed * 16777216.0); let s = hash1(seed, 94u); let h = floor(frame.misc.y + s) - s + 0.5; let a = (h - 8.3) / 1.3; let b = (h - 17.2) / 1.7; // once an hour, each at its own minute
  return (0.2 + 0.5 * smoothstep(5.0, 7.5, h) * smoothstep(24.5, 19.0, h) + 0.4 * exp(-a * a) + 0.45 * exp(-b * b)) * (0.7 + 0.6 * hash1(seed, 92u));
}
fn cbKey(c: u32, v: u32, seat: u32) -> u32 { return hashU3(u32(insts[v].seed * 16777216.0), seat + 64u * c, 71u); }
/** Who sits here, as in `Occupants.fill` (src/world/occupants.ts). seat: 0 driver, 1 beside, 2 behind the driver, 3 behind on the kerb side; in a hall two numbers for each row. door: standing room. */
fn cbWho(c: u32, v: u32, seat: u32, door: bool) -> Occ {
  let key = cbKey(c, v, seat); var o: Occ; o.face = vec2f(0.0, 1.0); let hall = cabs[c].hall.x > 0.0;
  if (hall && seat != 0u) { // seats first; whoever finds none stands in the aisle or by the doors
    let full = cbCrowd(v); let k = hash1(key, 1u); let sit = select(cabs[c].odds.w * full, 0.0, door); let stand = select(cabs[c].odds.z * full * full, 0.8 * full, door); o.up = k >= sit;
    o.here = (insts[v].bits & CB_EMPTY) == 0u && seat > 1u && k < sit + (1.0 - sit) * stand; if (!o.here) { return o; }
  } else {
    o.here = (insts[v].bits & CB_EMPTY) == 0u && (seat == 0u || ((insts[v].bits & CB_FREE) == 0u && hash1(key, 1u) < select(cabs[c].odds.w, cabs[c].odds.z, seat == 1u)));
    let doors = select((vec2u(insts[v].bits) & CB_DOORS) != vec2u(0u), vec2<bool>(false), (insts[v].bits & 0x180u) == 0x180u); let fare = (vec2u(insts[v].bits) & CB_FARE) != vec2u(0u); if (any(fare) && seat > 0u) { o.here = seat > 1u && fare[seat & 1u]; }
    if (any(doors) && (cabs[c].hip.w == 0.0 || (seat > 1u && doors[seat & 1u]))) { o.here = false; }
  }
  let work = select(u32(cabs[c].more.z), 0u, cabs[c].more.z == 5.0); let taxi = !hall && cabs[c].more.w > 0.0; let list = select(select(work, select(5u, 0u, taxi), seat > 1u && work != 6u), 7u, taxi && seat == 0u && work == 0u) * 2u + select(0u, 1u, frame.misc.z > 2.5); let seed = u32(insts[v].seed * 16777216.0); let place = u32(hash1(seed, 93u) * f32(CB_PLACES)) + seat * 2u; let start = arrayLength(&cabs) - (2u * CB_GROUPS * (CB_WAYS - u32(hash1(seed, 95u) * f32(CB_WAYS))) - list) * CB_PLACES; o.folk = start + place % CB_PLACES; o.folk2 = start + (place + 1u) % CB_PLACES;
  o.hand = vec3f(0.1, 0.125, -0.25);
  if (seat == 0u) { let k = cabs[c].hall.w; o.elbow = -0.13; o.at.z = -cabs[o.folk].hip.w; o.hand = select(vec3f(0.24, 0.16, -0.36), vec3f(0.158 * k, 0.35 + 0.08 * k, -0.37 - 0.03 * k), k > 0.0) - o.at; }
  else if (hall) {
    let k = hash1(key, 19u); let side = select(-1.0, 1.0, (seat & 1u) == 1u); if (k > 0.55) { o.hand = vec3f(0.05, 0.27, -0.27); } // the telephone
    if (o.up) { // one hand on the pole, which is in front of that shoulder
      let odd = ((seat >> 1u) & 1u) == 0u; let pole = vec2f(side * select(0.23, 0.17, door), select(0.94 * cabs[c].hall.x - 0.5, 0.04, odd) - 0.12 * (k - 0.5)); let turn = atan2(pole.x, pole.y) - 3.14159 - select(-1.0, 1.0, hash1(key, 47u) < 0.45) * (0.15 + 0.95 * hash1(key, 20u)); o.face = vec2f(sin(turn), cos(turn));
      o.at = vec3f(-side * (cabs[c].hall.y - select(0.22, 0.28, door)), 0.42 - cabs[c].more.y, 0.12 * (k - 0.5)); o.elbow = 0.1; o.hand = vec3f(0.235, 0.35, -0.2);
    } else { let k1 = hash1(key, 1u) * 7.0; o.at.x = select(-0.17, 0.17, fract(k1) >= 0.5); o.pair = hash1(key, 24u) < 0.5 * cbCrowd(v); }
  }
  return o;
}
/** From the seat to the person: where they are and which way they look. Standing people are the sitting ones pushed upright. */
fn cbOwn(q: vec3f, o: Occ) -> vec3f {
  var r = q - o.at; if (o.pair) { r.x = abs(q.x) - 0.17; } let s = vec3f(o.face.y * r.x - o.face.x * r.z, r.y, o.face.y * r.z + o.face.x * r.x); return vec3f(s.xy, s.z + select(0.0, 0.33 * clamp(s.y, 0.0, 0.42), o.up));
}
/** Somebody in the rough, from the hip point: trunk, head and legs, for contact shadows and for the sun. */
fn cbBulk(q: vec3f, o: Occ) -> f32 {
  let trunk = cbCap(vec3f(q.x * 0.73, q.y, q.z), vec3f(0.0, 0.02, 0.0), vec3f(0.0, 0.41, 0.132), 0.125, 0.13);
  let s = f32(o.up); return min(min(trunk, length((q - vec3f(0.0, 0.69, 0.1)) * vec3f(1.12, 0.86, 1.0)) - 0.1), cbCap(vec3f(abs(q.x), q.yz), vec3f(0.09, 0.0, -0.04 + 0.04 * s), mix(vec3f(0.115, 0.07, -0.45), vec3f(0.105, -0.86, 0.0), s), 0.086, 0.062));
}
/** The same with neck and arms, for those too far away for more. */
fn cbDoll(q: vec3f, o: Occ) -> f32 {
  let m = vec3f(abs(q.x), q.yz); let elbow = vec3f(0.25, 0.205, o.elbow); return min(min(cbBulk(q, o), cbCap(q, vec3f(0.0, 0.45, 0.14), vec3f(0.0, 0.66, 0.1), 0.06, 0.052)), min(cbCap(m, vec3f(0.18, 0.43, 0.124), elbow, 0.06, 0.05), cbCap(m, elbow, o.hand, 0.05, 0.036)));
}
/** Their colours: hair above and behind the face, skin, top, trousers. */
fn cbDress(q: vec3f, o: Occ) -> vec3f {
  if (q.y > 0.55) { return select(cabs[o.folk].shell.rgb * 0.84, cabs[o.folk].hip.rgb, dot(q.yz - vec2f(0.722, 0.03), vec2f(0.78, 0.62)) > 0.0 || (abs(q.x) > 0.058 && q.z > 0.05 && q.y > 0.63)); }
  if (distance(vec3f(abs(q.x), q.yz), o.hand) < 0.065) { return cabs[o.folk].shell.rgb; }
  if (cabs[o.folk].screen.w > 0.0 && abs(q.x) < 0.115 && abs(q.y - 0.36) < 0.02) { return vec3f(0.42); } // POLICE, from afar
  return select(cabs[o.folk].screen.rgb, cabs[o.folk].tail.rgb, select(q.y < 0.1 && q.z < 0.02, q.y < -0.02, o.up)) * 0.94;
}
/** The driver's seat is pushed forward to where they sit. */
fn cbPushed(q: vec3f, cell: u32, o: Occ) -> vec3f { return vec3f(q.xy, q.z - select(0.0, o.at.z, cell == 0u)); }
/** Seat with its headrest; q from the hip point. */
fn cbSeat(q: vec3f, bench: bool, plain: bool) -> f32 {
  let near = cbFar(q - vec3f(0.0, 0.3, 0.0), vec3f(select(0.25, 0.345, bench), 0.59, 0.5)); if (near > 0.1) { return near; }
  let k = select(vec2f(0.946, 0.325), vec2f(0.979, 0.204), plain); let b = vec3f(q.x, k.x * q.y + k.y * q.z, k.x * q.z - k.y * q.y); let up = smoothstep(0.38, 0.78, b.y); let z = b.z - 0.225 + 0.075 * up;
  var d = cbBox(vec3f(b.x, b.y - 0.27, z), vec3f(select(0.235, 0.33, bench) - 0.05 * up, 0.31, 0.05), 0.045);
  if (!plain) { d = min(d, cbBox(vec3f(b.x, b.y - 0.705, z), vec3f(0.125, 0.082, 0.04), 0.038)); }
  return min(d, cbBox(q - vec3f(0.0, -0.2, -0.17), vec3f(select(0.245, 0.34, bench), 0.075, 0.3), 0.05));
}
/** Steering wheel around its hub, tilted like a car's. */
fn cbWheel(q: vec3f, steer: f32, size: f32) -> f32 { if (size == 0.0) { return 1e3; } return size * cbRim((q - vec3f(0.0, 0.35, -0.37)) / size, steer); }
/** Colour of the wheel, and in w how much of the windows its leather mirrors, or else it would vanish in front of the dashboard; the spokes are of satin metal. */
fn cbGrip(q: vec3f, size: f32, n: vec3f, d: vec3f) -> vec4f {
  let g = (q - vec3f(0.0, 0.35, -0.37)) / max(size, 0.1); let r = length(vec2f(g.x, dot(g, vec3f(0.0, 0.9075, -0.42)))); let spoke = step(0.06, r) * step(r, 0.164) * step(abs(dot(g, vec3f(0.0, 0.42, 0.9075))), 0.03);
  let m = reflect(d, n); let pane = 0.15 + 0.85 * smoothstep(-0.05, 0.3, m.y) * smoothstep(0.97, 0.75, m.y); // between the dashboard and the roof there is glass on every side
  return vec4f(mix(vec3f(0.035), vec3f(0.11, 0.11, 0.113), spoke), pane * (0.055 + 0.4 * pow(1.0 - sat(-dot(n, d)), 4.0)) * select(0.35, 1.0, r > 0.164));
}
fn cbRim(g: vec3f, steer: f32) -> f32 {
  let near = cbFar(g - vec3f(0.0, 0.0, -0.05), vec3f(0.2, 0.19, 0.17)); if (near > 0.08) { return near; } let h = dot(g, vec3f(0.0, 0.42, 0.9075)); let v = vec2f(g.x, dot(g, vec3f(0.0, 0.9075, -0.42))); let r = length(v);
  var d = length(vec2f(r - 0.182, h)) - 0.0145; if (r > 0.24 || h > 0.08) { return d; }
  let a = steer * 3.0; let u = vec2f(cos(a) * v.x + sin(a) * v.y, cos(a) * v.y - sin(a) * v.x);
  d = min(d, max(length(vec3f(u * 0.8, h * 1.4 + 0.02)) - 0.055, -h - 0.05));
  d = min(d, cbBox(vec3f(abs(u.x) - 0.11, u.y - 0.012, h + 0.012), vec3f(0.075, 0.018, 0.007), 0.006));
  d = min(d, cbCap(g, vec3f(0.0, 0.0, -0.02), vec3f(0.0, -0.09, -0.19), 0.034, 0.04)); // the column
  return min(d, cbBox(vec3f(u.x, u.y + 0.11, h + 0.012), vec3f(0.02, 0.075, 0.007), 0.006));
}
/** Where the driver of a bus works: dashboard on the left half only, the platform with the seat, the farebox by the door. */
fn cbStand(p: vec3f, c: u32) -> f32 {
  let h = 0.5 * (cabs[c].hip.y - 0.42 - cabs[c].hall.z); let k = 0.5 * (cabs[c].screen.z - cabs[c].hall.z); let a = vec3f(-cabs[c].hip.x, cabs[c].hip.y, cabs[c].hip.z);
  let d = min(cbBox(p - vec3f(-0.56, cabs[c].hall.z + k, cabs[c].screen.w - 0.4), vec3f(0.74, k, 0.4), 0.06), cbBox(p - a - vec3f(0.0, -0.065 + cabs[c].screen.z - cabs[c].hip.y, cabs[c].screen.w - 0.07 - cabs[c].hip.z), vec3f(0.24, 0.08, 0.1), 0.05));
  return min(min(d, cbBox(p - vec3f(-0.74, cabs[c].hall.z + h, cabs[c].hip.z + 0.06), vec3f(0.52, h, 0.62), 0.03)), min(cbBox(p - a - vec3f(0.0, -0.3, -0.12), vec3f(0.13, 0.14, 0.15), 0.03), cbBox(p - vec3f(-0.02, cabs[c].hall.z + 0.44, cabs[c].hip.z - 0.2), vec3f(0.1, 0.44, 0.13), 0.03)));
}
/** Dashboard with the hood over the instruments, and the mirror. */
fn cbDash(p: vec3f, c: u32) -> f32 {
  if (cabs[c].wall.z < 0.0) { return cbStand(p, c); }
  let y = cabs[c].shell.w - 0.085; let m = cbBox(p - vec3f(0.0, y, cabs[c].screen.x + cabs[c].screen.y * (y - cabs[c].screen.z) + 0.13), vec3f(0.115, 0.034, 0.014), 0.012);
  let near = max(p.z - cabs[c].screen.w, p.y - cabs[c].screen.z) - 0.06; if (near > 0.08) { return min(m, near); }
  let d = cbBox(vec3f(p.x, p.y - cabs[c].screen.z + 0.25, p.z - cabs[c].screen.w + 0.5), vec3f(cabs[c].shell.x + 0.05, 0.25, 0.5), 0.05);
  return min(m, cbMin(d, cbBox(p - vec3f(-cabs[c].hip.x, cabs[c].screen.z - 0.015, cabs[c].screen.w - 0.07), vec3f(0.18, 0.052, 0.1), 0.045), 0.05));
}

/** Way out of the cabin: distance, and through what: 1 side, 2 windscreen, 3 rear glass, 4 roof, 5 floor. */
fn cbExit(c: u32, p: vec3f, d: vec3f) -> vec2f {
  var e = vec2f(1e3, 0.0); let s = select(-1.0, 1.0, d.x > 0.0);
  var den = s * d.x + cabs[c].shell.y * d.y; var t = (cabs[c].shell.x - s * p.x - cabs[c].shell.y * (p.y - cabs[c].shell.z)) / den; if (den > 1e-3) { e = vec2f(t, 1.0); }
  den = cabs[c].screen.y * d.y - d.z; t = (p.z - cabs[c].screen.x - cabs[c].screen.y * (p.y - cabs[c].screen.z)) / den; if (den > 1e-3 && t < e.x) { e = vec2f(t, 2.0); }
  den = d.z - cabs[c].tail.y * d.y; t = (cabs[c].tail.x + cabs[c].tail.y * (p.y - cabs[c].shell.z) - p.z) / den; if (den > 1e-3 && t < e.x) { e = vec2f(t, 3.0); }
  if (d.y > 1e-3) { t = (cabs[c].shell.w - p.y) / d.y; if (t < e.x) { e = vec2f(t, 4.0); } } else if (d.y < -1e-3) {
    t = (cabs[c].more.x - 0.03 - p.y) / d.y; if (cabs[c].hall.x == 0.0 && t > 0.0 && t < e.x && p.z + d.z * t > cabs[c].hip.z + cabs[c].hip.w + 0.4) { e = vec2f(t, 5.0); } // parcel shelf of a car; the last section of a streetcar has a rear glass, too, but seats up to it
    t = (cabs[c].hall.z - p.y) / d.y; if (t < e.x) { e = vec2f(t, 5.0); }
  }
  return vec2f(max(e.x, 0.0), e.y);
}
/** Light that passes at p on that way: 0 where there is trim, a pillar or the roof frame. */
fn cbPane(c: u32, p: vec3f, way: f32) -> f32 {
  let up = p.y - cabs[c].shell.z; let top = cabs[c].shell.w - 0.075; let w = cabs[c].shell.x - cabs[c].shell.y * up;
  if (way == 1.0) {
    if (cabs[c].hall.x > 0.0) { let f = abs(fract((p.z - cabs[c].wall.w) / cabs[c].gate.z + 0.5) - 0.5) * cabs[c].gate.z; let front = cabs[c].screen.x + cabs[c].screen.y * (p.y - cabs[c].screen.z) + 0.25; return select(0.0, cabs[c].odds.y, up > 0.0 && p.y < min(top, cabs[c].tail.w) && f > cabs[c].tail.z && p.z > front && p.z < cabs[c].tail.x - 0.1); }
    let front = cabs[c].screen.x + cabs[c].screen.y * (p.y - cabs[c].screen.z) + 0.1; let rear = cabs[c].tail.x + cabs[c].tail.y * up - 0.12;
    if (up > 0.0 && p.y < top && p.z > front && p.z < rear && abs(p.z - cabs[c].tail.z) > 0.05 && abs(p.z - cabs[c].tail.w) > 0.035) { return select(cabs[c].odds.x, cabs[c].odds.y, p.z > cabs[c].tail.z); }
  } else if (way == 2.0) { if (p.y > cabs[c].screen.z && p.y < top + 0.02 && abs(p.x) < w - 0.07) { return 0.78; } }
  else if (way == 3.0) { if (p.y > cabs[c].more.x && p.y < top && abs(p.x) < w - 0.1) { return cabs[c].odds.y; } }
  return 0.0;
}

/** The partition behind the driver of a hall: solid below, a frame with glass above. */
fn cbWall(c: u32, q: vec3f) -> bool { return q.x < cabs[c].wall.z && (q.y < cabs[c].wall.y || q.x > cabs[c].wall.z - 0.05 || q.y > cabs[c].shell.w - 0.16 || (cabs[c].wall.z > 0.5 && abs(abs(q.x) - 0.36) < 0.03)); }

/** What the far windows show: the other side of a street, out of focus. It is fixed in the world, so it stays put while the car drives past. */
fn cbStreet(d: vec3f) -> vec3f {
  let sun = frame.keyCol.rgb * max(frame.keyDir.y, 0.0) * 0.3183; let day = 0.55 * frame.ambUp.rgb + 0.4 * sun; let night = frame.sunDir.w;
  let run = max(length(d.xz), 0.2); let at = frame.camPos.xz + d.xz / run * 22.0; let u = select(at.x, at.y + 407.0, abs(d.x) > abs(d.z)); let y = 1.7 + 22.0 * d.y / run;
  let k = hash2f(vec2f(u / 9.0, 5.0)); var c = select(select(vec3f(0.3, 0.29, 0.28), vec3f(0.37, 0.3, 0.21), k > 0.35), vec3f(0.33, 0.15, 0.105), k > 0.68) * day; // stone, sand, brick
  let shop = y < 4.3; let cell = vec2f(u / 3.0, select(2.0 + (y - 4.3) / 3.3, y / 4.3, shop)); let f = abs(cell - floor(cell) - 0.5); let pane = smoothstep(0.52, 0.3, f.x) * smoothstep(0.52, 0.28, f.y);
  let e = hash2f(cell + vec2f(0.0, 40.0)); let hue = mix(vec3f(0.55, 0.8, 0.75), vec3f(1.0, 0.72, 0.45), hash2f(cell + vec2f(9.0, 80.0)));
  c = mix(c, hue * (0.1 + 0.25 * e) * day + hue * night * select(0.012, 0.05, shop) * smoothstep(0.3, 0.9, e), pane * 0.9);
  c *= 1.0 - 0.55 * smoothstep(1.9, 1.2, y) * smoothstep(0.35, 0.7, vnoise(vec2f(u * 0.8, 3.0))); // parked cars and people
  c = mix((0.16 + 0.06 * vnoise(at * 0.7)) * (frame.ambUp.rgb + 0.7 * sun), c, smoothstep(-0.5, 0.5, y));
  return mix(c, frame.amb.rgb * 1.15, smoothstep(0.0, 3.0, y - 12.0 - 30.0 * k)) + night * vec3f(1.0, 0.7, 0.42) * 0.003;
}

/** Stretch of the ray inside a box, x > y when it misses. */
fn cbSpan(p: vec3f, inv: vec3f, lo: vec3f, hi: vec3f) -> vec2f { let a = (lo - p) * inv; let b = (hi - p) * inv; let l = min(a, b); let h = max(a, b); return vec2f(max(max(l.x, l.y), max(l.z, 0.0)), min(h.x, min(h.y, h.z))); }

/** Distance to one kind of thing: 1 seat, 2 person, 3 dashboard, 4 steering wheel. p in the vehicle, q from the hip point of the seat. */
fn cbThing(what: u32, v: u32, c: u32, cell: u32, p: vec3f, q: vec3f, o: Occ) -> f32 {
  if (what == 1u) { return cbSeat(cbPushed(q, cell, o), cell > 1u, cell > 1u && cabs[c].hall.x > 0.0); } if (what == 2u) { return cbDoll(cbOwn(q, o), o); }
  if (what == 3u) { return cbDash(p, c); } return cbWheel(q, insts[v].steer, cabs[c].hall.w);
}
/** How much room there is around r, roughly, for contact shadows and for the sun: the seat unless there is none, and whoever sits in it unless `alone`. */
fn cbRoom(c: u32, cell: u32, r: vec3f, bare: bool, o: Occ, alone: bool) -> f32 {
  var d = 1.0; if (!bare) { d = cbSeat(cbPushed(r, cell, o), cell > 1u, cabs[c].hall.x > 0.0); } if (o.here && !alone) { d = min(d, cbBulk(cbOwn(r, o), o)); } return d;
}
/** A direction in the vehicle's own space: x right, y up, driving towards -z. */
fn cbInto(v: u32, a: vec3f) -> vec3f {
  let sy = sin(insts[v].yaw); let cy = cos(insts[v].yaw); let sp = sin(insts[v].pitch); let cp = cos(insts[v].pitch); let b = vec3f(cy * a.x - sy * a.z, a.y, sy * a.x + cy * a.z); return vec3f(b.x, cp * b.y + sp * b.z, cp * b.z - sp * b.y);
}

/** The cell p lies in: its number as `seat` of cbWho, and in a hall how many rows behind the first, with the fraction. */
fn cbCell(c: u32, p: vec3f, split: f32) -> vec2f {
  let back = p.z > split; let many = back && cabs[c].hall.x > 0.0; let right = select((p.x > 0.0) != (cabs[c].hip.x < 0.0) && cabs[c].hip.x != 0.0, p.x > 0.0, many);
  let run = select(0.0, (p.z - split) / cabs[c].hall.x, many); return vec2f(select(0.0, 2.0 + 2.0 * floor(run), back) + select(0.0, 1.0, right), run);
}
/** Hip point of a cell; w above 0: there is no seat. */
fn cbHip(c: u32, n: u32) -> vec4f {
  let back = n > 1u; let right = (n & 1u) == 1u; let hall = cabs[c].hall.x > 0.0; let high = select(0.0, cabs[c].more.y, back);
  if (!(hall && back)) { return vec4f(select(-cabs[c].hip.x, cabs[c].hip.x, right), cabs[c].hip.y + high, cabs[c].hip.z + select(0.0, cabs[c].hip.w, back), select(0.0, 1.0, hall && right)); } // nobody beside the driver of a bus
  let z = cabs[c].hip.z + cabs[c].hip.w + f32(n / 2u - 1u) * cabs[c].hall.x; return vec4f(select(-cabs[c].hall.y, cabs[c].hall.y, right), cabs[c].hall.z + 0.47 + high + select(0.0, cabs[c].gate.w, z > cabs[c].gate.y), z, select(0.0, 1.0, right && z > cabs[c].gate.x && z < cabs[c].gate.y));
}

/** What the eye meets behind the pane at w of vehicle v with cabin c. view points from the eye to w, fp is the size of a pixel there. */
fn cabinView(v: u32, c: u32, w: vec3f, view: vec3f, fp: f32) -> Inside {
  let r = sprung(insts[v].bits); let axis = vec3f(0.0, ROLL_Y, 0.0); let p0 = unlean(r, cbInto(v, w - insts[v].pos) - axis) + axis; let d = unlean(r, cbInto(v, view));
  let night = frame.sunDir.w; let belt = cabs[c].shell.z; let hall = cabs[c].hall.x > 0.0; let first = cabs[c].hip.z + cabs[c].hip.w; let split = select(select(1e3, cabs[c].hip.z + 0.47, cabs[c].hip.w > 0.0), first - 0.5, hall); var way = cbExit(c, p0, d);
  if (hall) { let s = (cabs[c].wall.x - p0.z) / d.z; if (s > 0.0 && s < way.x && cbWall(c, p0 + d * s)) { way = vec2f(s, 6.0); } }
  let eps = max(0.0025, fp * 0.4);
  // near the camera people are seen in the picture drawn before, farther away as simple shapes; between the two either way pixel by pixel
  let real = fract(52.9829189 * fract(dot(gSpot, vec2f(0.06711056, 0.00583715))) + 0.618034 * f32(frame.count.x & 63u)) < (select(uniform.folkReach.x, uniform.folkReach.y, hall) - distance(insts[v].pos, frame.camPos.xyz)) / 8.0;
  // walk towards the far side past seats and people
  var what = 0u; var last = 0u; var cell = 9999u; var o: Occ; var hip = vec3f(0.0); var q = vec3f(0.0); var t = 0.0; var e = 0.0;
  let inv = 1.0 / select(d, vec3f(1e-5), abs(d) < vec3f(1e-5)); var span = vec2f(1.0, 0.0); let most = select(26, 14, fp > 0.022); var bare = false;
  for (var i = 0; i < most; i++) {
    let p = p0 + d * t; let at = cbCell(c, p, split); let n = u32(at.x); let run = at.y; let back = n > 1u; let many = back && hall; let right = (n & 1u) == 1u;
    if (n != cell) { cell = n; let h = cbHip(c, n); hip = h.xyz; bare = h.w > 0.0; o = cbWho(c, v, n, bare); span = vec2f(1.0, 0.0);
      if (o.here && !real) { let wide = select(0.33, 0.5, o.pair); span = cbSpan(p0 - hip - select(o.at, vec3f(0.0, o.at.yz), o.pair), inv, select(vec3f(-wide, -0.1, -0.53), vec3f(-0.4, -0.95, -0.4), o.up), select(vec3f(wide, 0.88, 0.3), vec3f(0.4, 0.9, 0.4), o.up)); } }
    q = p - hip; e = 1e3; if (!bare) { e = cbSeat(cbPushed(q, cell, o), back, many); last = 1u; }
    if (many) { let x = abs(p.x) - 0.45; let f = min(length(vec2f(x, p.y - cabs[c].shell.w + 0.27)), length(vec2f(x, (fract(run) - 0.94) * cabs[c].hall.x)) + select(0.0, 1.0, (u32(run) & 1u) == 1u)) - 0.017; if (f < e) { e = f; last = 5u; } }
    var far = 1e3; if (span.x < span.y && t < span.y) { if (t < span.x) { far = span.x - t; } else { let f = cbDoll(cbOwn(q, o), o); if (f < e) { e = f; last = 2u; } } }
    if (!back) { let f = cbDash(p, c); if (f < e) { e = f; last = 3u; } if (!right) { let g = cbWheel(q, insts[v].steer, cabs[c].hall.w); if (g < e) { e = g; last = 4u; } } }
    if (e < eps) { what = last; break; }
    // what stands beyond the border of this cell is not known yet: go no further than that, measured along the ray
    var edge = select(1e3, (split - p.z) * inv.z, (split - p.z) * d.z > 0.0); if (many) { let f = fract(run); edge = select(f, 1.0 - f, d.z > 0.0) * cabs[c].hall.x * abs(inv.z); }
    t += min(min(e, far), min(select(1e3, -p.x * inv.x, p.x * d.x < 0.0), edge)) + 0.002; if (t > way.x) { e = 1.0; break; }
  }
  if (what == 0u && e < 0.02) { what = last; } // grazing an edge
  var seen = vec4f(0.0); var side = vec3f(0.0); // somebody of the picture, if nothing of the vehicle is in front of them
  if (real) {
    let px = vec2i(gSpot); let a = textureLoad(folkA, px, 0); if (a.a > 0.0) {
      let b = textureLoad(folkB, px, 0); let far = f32(b.x) / 1024.0 - distance(w, frame.camPos.xyz); let end = select(t + select(0.05, 0.0, what > 2u), way.x + 0.05, what == 0u); // (a back sinks into its seat)
      if (far > -0.03 && far < end) { t = max(far, 0.0); what = 2u; seen = a; gStir = (vec2f(b.zw) - 32768.0) / 32768.0; side = octDecode((vec2f(f32(b.y & 255u), f32(b.y >> 8u)) - 127.0) / 127.0); let p = p0 + d * t; let n = u32(cbCell(c, p, split).x); if (n != cell) { cell = n; let h = cbHip(c, n); hip = h.xyz; bare = h.w > 0.0; o = cbWho(c, v, n, bare); } q = p - hip; }
    }
  }
  let tint = select(cabs[c].odds.x, cabs[c].odds.y, p0.z > select(cabs[c].tail.z, split, hall)); let glass = vec3f(0.93, 1.0, 0.97) * tint;
  let hue = hash1(u32(insts[v].seed * 16777216.0), 91u); var fabric = select(select(vec3f(0.036, 0.036, 0.039), vec3f(0.11, 0.11, 0.116), hue > 0.62), vec3f(0.33, 0.255, 0.175), hue > 0.86); if (hall && cell > 1u) { fabric = select(vec3f(0.3, 0.03, 0.04), vec3f(0.035, 0.06, 0.17), cell < 6u); if (cabs[c].more.z == 5.0) { fabric = vec3f(0.03, 0.1, 0.27); } }
  var alb = vec3f(0.045); var gloss = 0.0; var n = vec3f(0.0, 1.0, 0.0); var p = p0 + d * t;
  gBehind = select(t, way.x, what == 0u);
  if (what == 0u) {
    p = p0 + d * way.x; let pass_ = cbPane(c, p, way.y);
#ifdef DOORWAY
    if (pass_ > 0.0) { let far_ = cbStreet(view); return Inside(vec3f(0.0), pass_ * mix(vec3f(lum(far_)), far_, 0.5) * 0.7, vec3f(0.0, 1.0, 0.0), way.x); } // (without a pane in between its colours would be too loud)
#else
    if (pass_ > 0.0) { return Inside(vec3f(0.0), vec3f(0.0), glass * pass_ * cbStreet(view)); }
#endif
    if (way.y == 1.0) { n = vec3f(-sign(d.x), 0.0, 0.0); alb = select(select(fabric * 0.8, vec3f(0.2), p.y > belt), vec3f(0.42, 0.42, 0.41), hall); }
    else if (way.y == 6.0) { n = vec3f(0.0, 0.0, -sign(d.z)); alb = vec3f(0.2, 0.2, 0.21); }
    else if (hall && way.y > 1.5 && way.y < 3.5) { n = vec3f(0.0, 0.0, select(1.0, -1.0, way.y == 3.0)); alb = select(vec3f(0.35), vec3f(0.045), p.z < split); }
    else if (way.y == 2.0) { n = vec3f(0.0, 0.0, 1.0); } else if (way.y == 3.0) { n = vec3f(0.0, 0.0, -1.0); }
    else if (way.y == 4.0) { n = vec3f(0.0, -1.0, 0.0); alb = select(vec3f(0.2, 0.198, 0.19), vec3f(0.55), hall); } else { alb = select(vec3f(0.02), vec3f(0.075, 0.078, 0.085), hall); }
  } else {
    if (what == 5u) { n = vec3f(p.x - sign(p.x) * 0.45, 0.0, (fract((p.z - split) / cabs[c].hall.x) - 0.94) * cabs[c].hall.x); alb = select(vec3f(0.34, 0.345, 0.35), vec3f(0.6, 0.41, 0.03), cabs[c].wall.z < 0.0 && cabs[c].hall.w > 0.0); } // steel in the streetcar, yellow in the bus
    else if (seen.a > 0.0) { n = side; }
    else { n = vec3f(0.0); for (var i = 0u; i < 3u; i++) { let a = select(vec3f(0.0), vec3f(1.0), vec3u(i) == vec3u(0u, 1u, 2u)); n += a * (cbThing(what, v, c, cell, p + 0.003 * a, q + 0.003 * a, o) - e); } } // (a loop, so that all these shapes are in the program only once)
    n = normalize(n + vec3f(0.0, 1e-9, 0.0));
    if (what == 1u) { alb = fabric; } else if (what == 4u) { let w4 = cbGrip(q, cabs[c].hall.w, n, d); alb = w4.rgb; gloss = w4.w; }
    else if (what == 2u) { if (seen.a > 0.0) { alb = seen.rgb * seen.rgb; } else { if (o.pair && q.x * o.at.x < 0.0) { o.folk = o.folk2; } alb = cbDress(cbOwn(q, o), o); } }
  }
  // daylight through all the other openings: they are at the sides, in front and behind; little comes from the roof, nothing from below
  let deep = smoothstep(belt - 0.55, belt + 0.1, p.y); let open = (0.24 + 0.3 * abs(n.x) + 0.42 * max(-n.z, 0.0) + 0.2 * max(n.z, 0.0) + 0.12 * n.y) * mix(0.22, 1.0, deep);
  var ao = 1.0; if (what > 0u) { ao = 0.35 + 0.65 * sat(cbRoom(c, cell, p + n * 0.07 - hip, bare, o, what == 2u) / 0.07); }
  let sun = frame.keyCol.rgb * max(frame.keyDir.y, 0.0);
  var light = ((frame.amb.rgb * 0.95 + sun * 0.05) * select(1.0, mix(1.0, cabs[c].odds.y / cabs[c].odds.x, 0.6), p.z > split) + night * vec3f(1.0, 0.72, 0.46) * 0.004) * open * ao;
  light += night * cabs[c].more.w * vec3f(1.0, 0.84, 0.62) * 0.02 * (0.3 + 0.7 * max(n.y, 0.0)) * ao; // roof light of a taxi
  if (hall && (insts[v].bits & 16u) != 0u) { // two rows of lamps along the ceiling of the hall; the driver sits in the dark in front of it
    let rail = cabs[c].more.z > 4.5; let lamp = select(vec3f(1.0, 0.92, 0.8) * 0.15, vec3f(1.0, 0.89, 0.73) * 0.6, rail); // (railway cars: brighter lamps behind darker glass)
    let zone = select(0.2 + 0.3 * max(n.z, 0.0), 1.0, p.z + 0.02 * n.z > cabs[c].wall.x); light += night * zone * lamp * (0.4 + 0.6 * max(n.y, 0.0) + 0.15 * abs(n.x)) * ao;
    if (what == 0u && way.y == 4.0 && p.z > cabs[c].wall.x && abs(abs(p.x) - 0.5) < 0.11) { light += night * vec3f(1.0, 0.94, 0.84) * select(0.9, 1.6, rail); }
  }
  if (night > 0.0 && cell < 2u) { let g = vec3f(-cabs[c].hip.x, cabs[c].screen.z + 0.01, cabs[c].screen.w - 0.02) - p; let r2 = dot(g, g); light += night * vec3f(0.6, 0.8, 1.0) * select(0.016, 0.03, hall) * (0.12 + 0.88 * max(dot(n, g) / sqrt(r2), 0.0)) / (r2 + 0.05); } // instruments: cool, from below
#ifdef DOORWAY
  light += night * vec3f(1.0, 0.84, 0.62) * 0.05 * (0.35 + 0.65 * max(n.y, 0.0)) * ao; // the roof light comes on with the door
  let a = vec2f(sin(insts[v].pitch), cos(insts[v].pitch)); let b = vec3f(n.x, a.y * n.y - a.x * n.z, a.x * n.y + a.y * n.z); let u = vec2f(sin(insts[v].yaw), cos(insts[v].yaw));
  return Inside(alb, (alb + gloss) * light, vec3f(u.y * b.x + u.x * b.z, b.y, u.y * b.z - u.x * b.x), select(t, way.x, what == 0u));
#else
  // the sun looks in through a window; street lamps and headlights reach whatever faces the pane
  let shine = sat(lum(frame.keyCol.rgb) / max(lum(frame.amb.rgb), 1e-6) * 0.5) * (1.0 - night); var sunny = 0.0; let base = 0.3 * (0.4 + 0.6 * max(dot(n, -d), 0.0)) * (1.0 - shine);
  let l = unlean(sprung(insts[v].bits), cbInto(v, frame.keyDir.xyz)); let nl = dot(n, l); if (shine > 0.0 && nl > 0.0) {
    let out_ = cbExit(c, p, l); var s = cbPane(c, p + l * out_.x, out_.y) * nl;
    if (s > 0.0 && what > 0u) { s *= sat(cbRoom(c, cell, p + l * 0.16 - hip, bare, o, false) / 0.03); }
    sunny = shine * s;
  }
  return Inside(glass * alb * (base + 0.04), glass * alb * sunny, glass * (alb + gloss) * light);
#endif
}
