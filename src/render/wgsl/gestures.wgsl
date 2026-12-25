// Lays what a few people do on top of their pose (world/gestures.ts) over the palette that skin.wgsl has just written.
var<storage, read> turns: array<vec4f>; // first one per act, x: whose slot; then three rows for every bone of every act, in the space of the person
var<storage, read_write> palette: array<vec4f>;
uniform cfg: vec4f; // bones, acts, room for acts
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let bones = u32(uniform.cfg.x); let a = id.x / bones; if (a >= u32(uniform.cfg.y)) { return; }
  let b = id.x - a * bones; let t = u32(uniform.cfg.z) + id.x * 3u; let o = (u32(turns[a].x) * bones + b) * 3u; let m = mat3x4f(palette[o], palette[o + 1u], palette[o + 2u]);
  for (var r = 0u; r < 3u; r++) { let q = turns[t + r]; palette[o + r] = q.x * m[0] + q.y * m[1] + q.z * m[2] + vec4f(0.0, 0.0, 0.0, q.w); }
}
