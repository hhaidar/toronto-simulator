/** Smooth (bicubic B-spline) look-up of the clear-sky radiance, single Mie phase applied here. */
fn skyLutCubic(uv: vec2f) -> vec3f {
  let st = uv * SKY_SIZE - 0.5;
  let i = floor(st);
  let f = st - i;
  let f2 = f * f;
  let f3 = f2 * f;
  let w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  let w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  let w3 = f3 / 6.0;
  let w2 = 1.0 - w0 - w1 - w3;
  let g0 = w0 + w1;
  let g1 = w2 + w3;
  let h0 = (i - 0.5 + w1 / g0 + 0.0) / SKY_SIZE;
  let h1 = (i + 1.5 + w3 / g1 + 0.0) / SKY_SIZE;
  let a = textureSampleLevel(skyLut, skyLutSampler, vec2f(h0.x, h0.y), 0.0).rgb;
  let b = textureSampleLevel(skyLut, skyLutSampler, vec2f(h1.x, h0.y), 0.0).rgb;
  let c = textureSampleLevel(skyLut, skyLutSampler, vec2f(h0.x, h1.y), 0.0).rgb;
  let e = textureSampleLevel(skyLut, skyLutSampler, vec2f(h1.x, h1.y), 0.0).rgb;
  return mix(mix(a, b, g1.x), mix(c, e, g1.x), g1.y);
}
fn skyTexUV(d: vec3f) -> vec2f {
  let uv = skyLutUV(d);
  return vec2f(uv.x, (uv.y * (SKY_SIZE.y - 1.0) + 0.5) / SKY_SIZE.y);
}
fn clearSky(d: vec3f) -> vec3f {
  let uv = skyTexUV(d);
  let m = textureSampleLevel(mieLut, mieLutSampler, uv, 0.0).rgb;
  return skyLutCubic(uv) + m * phaseM(dot(d, P_light().xyz));
}
