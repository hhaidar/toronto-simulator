#include "frame"
// Which boxes lie entirely behind what is in the picture, see unseen.ts. FARTHEST: the farthest depth in every block of pixels. Without it: where all blocks around a box are nearer than its nearest corner, nothing of it can be seen.
const BLOCK: i32 = 16;
#ifdef FARTHEST
var gbDepth: texture_depth_2d;
var<storage, read_write> farthest: array<f32>;
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let size = vec2i(frame.res.xy); let a = vec2i(id.xy) * BLOCK; if (any(a >= size)) { return; } let b = min(a + BLOCK, size); var far = 1.0e9;
  for (var y = a.y; y < b.y && far > 0.0; y++) { for (var x = a.x; x < b.x; x++) { far = min(far, textureLoad(gbDepth, vec2i(x, y), 0)); } } // (the farther, the smaller: the sky has 0)
  farthest[id.y * u32((size.x + BLOCK - 1) / BLOCK) + id.x] = far;
}
#else
struct Box { lo: vec4f, hi: vec4f }
uniform what: vec4f; // how many boxes, blocks to look around each of them, 1 while the picture turns
var<storage, read> farthest: array<f32>;
var<storage, read> boxes: array<Box>;
var<storage, read_write> behind: array<u32>;
var<workgroup> bits: atomic<u32>;
fn hidden(b: Box) -> bool {
  var lo = vec2f(1.0e9); var hi = vec2f(-1.0e9); var near = 0.0;
  for (var k = 0u; k < 8u; k++) {
    let p = frame.viewProj * vec4f(select(b.lo.x, b.hi.x, (k & 1u) != 0u), select(b.lo.y, b.hi.y, (k & 2u) != 0u), select(b.lo.z, b.hi.z, (k & 4u) != 0u), 1.0); if (p.w < 4.0) { return false; }
    let s = vec2f(p.x, -p.y) / p.w * 0.5 + 0.5; lo = min(lo, s); hi = max(hi, s); near = max(near, p.z / p.w);
  }
  if (any(hi <= vec2f(0.0)) || any(lo >= vec2f(1.0)) || (uniform.what.z > 0.5 && (any(lo < vec2f(0.0)) || any(hi > vec2f(1.0))))) { return false; } // what is not in the picture may be in the next one
  let last = (vec2i(frame.res.xy) - 1) / BLOCK; let by = i32(uniform.what.y); let a = clamp(vec2i(lo * frame.res.xy) / BLOCK - by, vec2i(0), last); let z = clamp(vec2i(hi * frame.res.xy) / BLOCK + by, vec2i(0), last);
  if ((z.x - a.x + 1) * (z.y - a.y + 1) > 2400) { return false; } // half the picture: not worth the search
  for (var y = a.y; y <= z.y; y++) { for (var x = a.x; x <= z.x; x++) { if (farthest[u32(y * (last.x + 1) + x)] <= near) { return false; } } }
  return true;
}
@compute @workgroup_size(32)
fn main(@builtin(global_invocation_id) id: vec3u, @builtin(local_invocation_index) i: u32, @builtin(workgroup_id) g: vec3u) {
  if (id.x < u32(uniform.what.x) && hidden(boxes[id.x])) { atomicOr(&bits, 1u << i); }
  workgroupBarrier(); if (i == 0u) { behind[g.x] = atomicLoad(&bits); }
}
#endif
