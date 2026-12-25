/** `base`: where the motion begins; bit 31: the clip is played as in a mirror, 30: so is the one it takes over from; bits 24 to 29: how far the lids are held shut, see lids.wgsl; `tb` in front of the point: snow on them, see dusting.wgsl. */
struct Ped { pos: vec3f, yaw: f32, prev: vec3f, prevYaw: f32, scale: f32, ta: f32, tb: f32, blend: f32, fa: u32, fb: u32, base: u32, look: u32 }
