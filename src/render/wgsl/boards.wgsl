// The light in front of an LED board has the colour of its picture: the average of 28 points, four of them per frame, eased.
#include "frame"
#include "common"
#include "screens_rt"
struct Board { id: u32, light: u32, power: f32, pad: f32 }
struct LightRec { pos: vec3f, range: f32, color: vec3f, cosCone: f32, dir: vec3f, kind: f32 }
var<storage, read> boards: array<Board>;
var<storage, read_write> lightsRW: array<LightRec>;
@compute @workgroup_size(8, 1, 1)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= arrayLength(&boards)) { return; }
  let b = boards[id.x]; if (distance(lightsRW[b.light].pos, frame.camPos.xyz) > 450.0) { return; } // too far to light anything one could tell apart
  scr_foot = vec2f(0.1); var c = vec3f(0.0); let first = (frame.count.x + id.x) % 7u * 4u;
  for (var i = first; i < first + 4u; i++) { c += screenContent(b.id, fract(vec2f(0.37, 0.81) + f32(i) * vec2f(0.7548776662, 0.5698402910)), frame.camPos.w); }
  lightsRW[b.light].color = mix(lightsRW[b.light].color, c * b.power / 4.0, 0.07);
}
