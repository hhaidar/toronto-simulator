/** Transmittance from radius r (km) towards a light at cos zenith mu, planet shadow with a soft edge included. */
fn lightT(r: f32, mu: f32) -> vec3f {
  let h = horizonMu(r);
  let vis = smoothstep(-0.0065, 0.0065, mu - h);
  return textureSampleLevel(transLut, transLutSampler, transUV(r, max(mu, h + 0.0005)), 0.0).rgb * vis;
}
