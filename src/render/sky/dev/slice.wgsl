var outTex: texture_storage_2d<rgba8unorm, write>;
#ifdef VOL
var src: texture_3d<f32>;
#else
var src: texture_2d<f32>;
#endif
var srcSampler: sampler;
uniform S: array<vec4f, 2>;
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let uv = (vec2f(id.xy) + 0.5) / vec2f(textureDimensions(outTex)) * uniform.S[0].x;
#ifdef VOL
  let c = textureSampleLevel(src, srcSampler, vec3f(uv, uniform.S[0].y), 0.0);
#else
  let c = textureSampleLevel(src, srcSampler, uv, 0.0);
#endif
  let m = uniform.S[1];
  let v = dot(c, m) * uniform.S[0].z + uniform.S[0].w;
  textureStore(outTex, id.xy, vec4f(vec3f(clamp(v, 0.0, 1.0)), 1.0));
}
