struct Inst { pos: vec3f, yaw: f32, prev: vec3f, prevYaw: f32, sx: f32, sy: f32, pitch: f32, dist: f32, tint: u32, bits: u32, seed: f32, steer: f32 }
struct MatRec { color: vec3f, rough: f32, emis: vec3f, metal: f32, layer: i32, texSize: f32, flags: u32, misc: f32 }
var<storage, read> insts: array<Inst>;
var<storage, read> visIdx: array<u32>;
var<storage, read> mats: array<MatRec>;
/** A vehicle's body on its springs: nose up, leaning to the right (radians), and 1 if it leans as a whole like a bike. Packed by src/app/living.ts into bits 12-29. */
fn sprung(bits: u32) -> vec3f { let b = bitcast<i32>(bits); let whole = f32((bits >> 29u) & 1u); return vec3f(f32(extractBits(b, 12u, 8u)) / 2800.0, f32(extractBits(b, 20u, 9u)) * (1.0 + 7.0 * whole) / 5600.0, whole); }
fn lean(a: vec3f, p: vec3f) -> vec3f { let s = sin(a.xy); let c = cos(a.xy); let q = vec3f(p.x, c.x * p.y - s.x * p.z, s.x * p.y + c.x * p.z); return vec3f(c.y * q.x + s.y * q.y, c.y * q.y - s.y * q.x, q.z); }
fn unlean(a: vec3f, p: vec3f) -> vec3f { let s = sin(a.xy); let c = cos(a.xy); let q = vec3f(c.y * p.x - s.y * p.y, c.y * p.y + s.y * p.x, p.z); return vec3f(q.x, c.x * q.y + s.x * q.z, c.x * q.z - s.x * q.y); }
/** Height about which a body leans; its wheels stay on the road. */
const ROLL_Y = 0.35;
