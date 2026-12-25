// Motion of the people, 16 bytes per frame and bone: a turn and a shift, see `bakeMotion` in src/world/people-assets.ts.
var<storage, read> anim: array<vec4u>;
/** Skinning matrix of one bone in one frame; [0], [1], [2] are its rows. */
fn boneAt(i: u32) -> mat3x4f {
  let e = anim[i]; let q = vec4f(unpack2x16snorm(e.x), unpack2x16snorm(e.y)); let t = vec4f(unpack2x16snorm(e.z), unpack2x16snorm(e.w)); let a = q.xyz + q.xyz;
  let xx = a.x * q.x; let xy = a.x * q.y; let xz = a.x * q.z; let yy = a.y * q.y; let yz = a.y * q.z; let zz = a.z * q.z; let w = a * q.w; let p = t.xyz * MOTION_REACH;
  return mat3x4f(vec4f(vec3f(1.0 - yy - zz, xy - w.z, xz + w.y) * t.w, p.x), vec4f(vec3f(xy + w.z, 1.0 - xx - zz, yz - w.x) * t.w, p.y), vec4f(vec3f(xz - w.y, yz + w.x, 1.0 - xx - yy) * t.w, p.z));
}
/** Between two frames of a clip. `f` holds both, `at` is the bone in frame 0. */
fn boneIn(at: u32, bones: u32, f: u32, t: f32) -> mat3x4f { return boneAt(at + (f & 0xffffu) * bones) * (1.0 - t) + boneAt(at + (f >> 16u) * bones) * t; }
