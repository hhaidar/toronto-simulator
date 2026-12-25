// Shared by every weather shader, both stages. Expects the `frame` and `common` chunks before it.
//
// Nothing is simulated: each drop or flake is a pure function of its index and a few accumulated distances, wrapped into a
// box that travels with the camera. The boxes wrap in world space, so walking moves you THROUGH the rain.
uniform fxA: vec4f;     // loop time (s, wraps at 512), exposure (s), lens blur (px for a point 1 m away), terminal speed of rain (m/s)
uniform fxB: vec4f;     // rain, snow, gale, steam: all 0..1
uniform fxC: vec4f;     // rain: metres carried east, fallen, carried south, carried along the wind (all wrap at 768)
uniform fxD: vec4f;     // snow: the same
uniform fxE: vec4f;     // turbulence amplitude (m), shutter time for flakes (s), extinction by falling rain and snow (1/m), unused
uniform fxWind: vec4f;  // wind on the rain x, z (m/s), wind on the snow x, z
uniform fxRoofA: vec4f; // the nearest umbrella or awning that people work under: middle x, z, cos and sin of its yaw
uniform fxRoofB: vec4f; // half its size along and across, height, 1 = round; no size: none near
uniform fxCamV: vec4f;  // camera velocity (m/s), terminal speed of snow (m/s)
var cityHeight: texture_2d<uff>;
var lampMap: texture_2d<f32>;
var lampMapSampler: sampler;
var sceneDepth: texture_depth_2d;
var noiseTex: texture_2d<f32>;
var noiseTexSampler: sampler;

const LOOP: f32 = 512.0;

/** Tallest solid thing over a point: road, pavement, roof, deck or lake. */
fn groundAt(xz: vec2f) -> f32 {
  let uv = worldUV(xz);
  if (any(uv < vec2f(0.0)) || any(uv >= vec2f(1.0))) { return select(0.0, FX_LAKE, uv.y >= 1.0); }
  return textureLoad(cityHeight, vec2i(uv * vec2f(textureDimensions(cityHeight))), 0).r;
}
/** Distance along the view axis to whatever is drawn at a pixel. */
fn sceneZ(px: vec2f) -> f32 {
  let d = textureLoad(sceneDepth, clamp(vec2i(px), vec2i(0), vec2i(textureDimensions(sceneDepth)) - 1), 0);
  return frame.camUp.w / max(d, 1e-9);
}
/** World position of whatever is drawn at a pixel. */
fn sceneP(px: vec2f) -> vec3f { return offLand(frame.eye.xyz + viewRay(px) * sceneZ(px)); }
/** Direction through a pixel, scaled so that one unit is one metre along the view axis. */
fn viewRay(px: vec2f) -> vec3f {
  let nd = (px * frame.res.zw - 0.5) * vec2f(2.0, -2.0);
  return frame.camFwd.xyz + frame.camRight.xyz * nd.x * frame.camFwd.w * frame.camRight.w + frame.camUp.xyz * nd.y * frame.camFwd.w;
}
/** Clip position to render-target pixels. */
fn toPx(c: vec4f) -> vec2f { return (c.xy / c.w * vec2f(0.5, -0.5) + 0.5) * frame.res.xy; }
/** Is p dry under that umbrella or awning? */
fn roofed(p: vec3f) -> bool { let a = uniform.fxRoofA; let b = uniform.fxRoofB; if (b.x <= 0.0 || p.y > b.z) { return false; } let d = p.xz - a.xy; let q = abs(vec2f(d.x * a.z - d.y * a.w, d.x * a.w + d.y * a.z)) / b.xy; return select(max(q.x, q.y), length(q), b.w > 0.5) < 1.0; }
/** Pixels covered by one metre at a view distance of one metre. */
fn focal() -> f32 { return 0.5 * frame.res.y / frame.camFwd.w; }

/** How much sky a point sees between the buildings, 0..1. */
fn skyOpen(p: vec3f) -> f32 {
  var s = 0.0;
  for (var i = 0; i < 4; i++) {
    let a = f32(i) * 1.5708 + 0.5; let d = vec2f(cos(a), sin(a));
    let t = max(max((groundAt(p.xz + d * 11.0) - p.y) / 11.0, (groundAt(p.xz + d * 32.0) - p.y) / 32.0), 0.0);
    s += 0.25 / (1.0 + t * t);
  }
  return s;
}
/** Is a point in direct sun or moonlight? Coarse march over the skyline. */
fn keyOn(p: vec3f) -> f32 {
  let l = frame.keyDir.xyz; if (l.y < 0.02) { return 0.0; }
  var t = 6.0;
  for (var i = 0; i < 7; i++) { let q = p + l * t; if (groundAt(q.xz) > q.y) { return 0.0; } t *= 1.85; }
  return 1.0;
}
fn hg(mu: f32, g: f32) -> f32 { let k = 1.0 + g * g - 2.0 * g * mu; return (1.0 - g * g) / (12.566 * k * sqrt(k)); }

/**
 * Street-lamp light on something floating at p. The map only stores light on the ground, but how fast it falls off tells
 * how far away the lamp is, and that gives both its direction and how much brighter it is up near the lantern.
 * v = towards the eye, g = how strongly the particle throws light forwards, w = what it scatters evenly to all sides
 * (a drop hardly any, a flake or a cloud of steam about half: seen from the lamp's side they are simply white).
 */
fn lampOn(p: vec3f, v: vec3f, g: f32, w: f32) -> vec3f {
  if (frame.sunDir.w < 0.01) { return vec3f(0.0); }
  let H = 8.0; let e = 1.5; let uv = worldUV(p.xz); let k = e / WORLD_SIZE;
  let at = textureSampleLevel(lampMap, lampMapSampler, uv, 0.0); let c = at.rgb; let l = lum(c); if (l < 1e-5) { return vec3f(0.0); } let y = select(p.y, lampRise(p.y, at.a), VALLEY);
  let gx = lum(textureSampleLevel(lampMap, lampMapSampler, uv + vec2f(k.x, 0.0), 0.0).rgb) - lum(textureSampleLevel(lampMap, lampMapSampler, uv - vec2f(k.x, 0.0), 0.0).rgb);
  let gz = lum(textureSampleLevel(lampMap, lampMapSampler, uv + vec2f(0.0, k.y), 0.0).rgb) - lum(textureSampleLevel(lampMap, lampMapSampler, uv - vec2f(0.0, k.y), 0.0).rgb);
  let grad = vec2f(gx, gz) / (2.0 * e * l); let gl = length(grad); let s = clamp(gl, 1e-4, 1.47 / H);
  let rho = (3.0 - sqrt(max(9.0 - 4.0 * s * s * H * H, 0.0))) / (2.0 * s); let up = max(H - y, 0.5);
  let gain = min((H * H + rho * rho) / (up * up + rho * rho), 40.0) * smoothstep(H + 1.5, H - 0.5, y);
  let dir = normalize(vec3f(grad.x / max(gl, 1e-5) * rho, up, grad.y / max(gl, 1e-5) * rho));
  // the lantern itself, then what the lit street throws back up
  return c * frame.sunDir.w * (gain * (w + PI * hg(dot(-dir, v), g)) + mix(0.05, 0.30, frame.wx1.x));
}
/** Radiance leaving a drop or flake towards the eye. */
fn airLight(p: vec3f, v: vec3f, g: f32, w: f32) -> vec3f {
  var c = frame.amb.rgb * (mix(0.3, 1.0, skyOpen(p)) + 0.18 * frame.wx1.x);
  if (lum(frame.keyCol.rgb) > 0.04 * lum(frame.amb.rgb)) { c += frame.keyCol.rgb * keyOn(p) * (w / PI + hg(dot(-frame.keyDir.xyz, v), g)); }
  return c + lampOn(p, v, g, w);
}
/**
 * Patterns that stream with the wind need axes along it, but turning them with every gust would swing the whole pattern
 * around the world origin. So the axes snap to sixteen fixed headings and the two nearest are cross-faded.
 */
struct Flow { d: vec2f, w: f32 }
fn flowAxis(i: i32) -> Flow {
  let s = frame.wx1.w / 0.392699; let k = floor(s); let f = smoothstep(0.3, 0.7, s - k); let a = (k + f32(i)) * 0.392699;
  return Flow(vec2f(cos(a), sin(a)), select(1.0 - f, f, i == 1));
}
fn flowUV(xz: vec2f, d: vec2f, along: f32) -> vec2f { return vec2f(dot(xz, d) - along, dot(xz, vec2f(-d.y, d.x))); }
/** World-anchored wrap of a point into a cube of side b centred on c. */
fn wrapBox(q: vec3f, c: vec3f, b: f32) -> vec3f { return c + (fract((q - c) / b + 0.5) - 0.5) * b; }
/** Centre of a particle box: ahead of the camera, and never mostly under the street. */
fn boxCentre(b: f32) -> vec3f {
  var c = frame.camPos.xyz + frame.camFwd.xyz * b * 0.3;
  c.y = max(c.y, 0.45 * b); return c;
}
fn boxFade(p: vec3f, c: vec3f, b: f32) -> f32 { let e = abs(p - c) / b; return smoothstep(0.5, 0.4, max(e.x, max(e.y, e.z))); }
