#include "params"
#include "common"
var<storage, read_write> amb: array<vec4f>;
#include "relight"
/** Remember the light a new cloud layer is about to be marched with. */
@compute @workgroup_size(1)
fn main() {
  let i = u32(P_layer().x);
  amb[8u + i] = amb[6];
  amb[13u + i] = amb[0];
  amb[33u + i] = amb[2];
  // the running march reads this copy
  for (var j = 0u; j < 8u; j++) { amb[40u + j] = amb[j]; }
  amb[48] = amb[38];
  relight(i);
}
