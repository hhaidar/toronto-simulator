// Distance haze for the land around the city, its houses, railways and expressways.
#include "haze"
/** Far out everything melts into the horizon, as the lake does. The lighting leaves alone what comes out of here (gbuffer.wgsl). */
fn melt(s0: Surf, w: vec3f) -> Surf {
  let dist = distance(frame.camPos.xyz, w); let lost = hazeAt(dist); if (lost < 0.002) { return s0; }
  var s = s0; s.albedo *= 1.0 - lost; s.sun *= 1.0 - lost; s.emissive = mix(s.emissive, hazeColor((w - frame.camPos.xyz) / dist), lost); gFaded = FADED; return s;
}
