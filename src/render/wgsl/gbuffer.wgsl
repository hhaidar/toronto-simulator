// Shared by every material that writes the G-buffer.
//  color  rgba8        sqrt(albedo), class/255
//  color1 rgba16f      octahedral normal, roughness, metalness
//  color2 rg11b10f     emitted / transmitted radiance
//  color3 rgba16f      uv velocity, sun micro-visibility, ambient occlusion (negative: it only sways in the wind, or shows through glass)
fn velocityOf(w: vec3f, wp: vec3f) -> vec2f {
  let up = vec3f(0.0, raised(w), 0.0); let a = frame.viewProjU * vec4f(w + up, 1.0); let b = frame.prevViewProjU * vec4f(wp + up, 1.0);
  return (a.xy / a.w - b.xy / b.w) * vec2f(0.5, -0.5);
}
/** Marks what stays where it is although it moves, or moves otherwise than the surface it is seen in: the memory of the picture need not be wiped as behind somebody walking by. */
fn swaying(ao: f32) -> f32 { return -max(round(ao * 255.0) / 255.0, 0.004); } // (in steps, or it would now and then come out as RIDING)
/** The same for a pane that drives along: seen through it things shift against its frame, but it does move (taapre.wgsl knows this number). */
const RIDING = -0.998046875;
/** Goes along with the class of a surface that has melted into the horizon already (melt.wgsl); all others do so in the lighting. */
const FADED: u32 = 16u; var<private> gFaded: u32 = 0u;
fn writeSurf(s: Surf, n: vec3f, own: vec2f) -> FragmentOutput {
  var o: FragmentOutput; var vel = own;
#if defined(ROOMS) && defined(FRONTS)
  if (gMove.x < 8.0) { vel = gMove; } // the wall shows somebody in its doorway (front.wgsl)
  let ao = select(s.ao, abs(s.ao), gMove.x < 8.0);
#else
  let ao = s.ao;
#endif
  o.color = vec4f(sqrt(sat3(s.albedo)), f32(s.cls | gFaded) / 255.0);
  o.color1 = vec4f(octEncode(n), clamp(s.rough, 0.015, 1.0), sat(s.metal));
  o.color2 = vec4f(min(max(s.emissive, vec3f(0.0)), vec3f(400.0)), 1.0);
  o.color3 = vec4f(vel, s.sun, ao);
  return o;
}
