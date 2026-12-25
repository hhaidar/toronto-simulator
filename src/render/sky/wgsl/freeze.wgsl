var skyLut: texture_2d<uff>;
var mieLut: texture_2d<uff>;
var outSky: texture_storage_2d<rgba16float, write>;
var outMie: texture_storage_2d<rgba16float, write>;
/** A cloud layer takes half a second to march: all of its rays must see the same sky, so the look-up tables are copied when it starts. */
@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  textureStore(outSky, id.xy, textureLoad(skyLut, id.xy, 0));
  textureStore(outMie, id.xy, textureLoad(mieLut, id.xy, 0));
}
