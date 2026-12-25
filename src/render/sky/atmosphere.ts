/** CPU twin of the GPU atmosphere (wgsl/common.wgsl): same coefficients, used for the colour of direct sun and moon light. */
import type { V3 } from '../../core/geo.ts';

export const RG = 6360, RT = 6460;
const RAY: V3 = [6.8e-3, 13.5e-3, 29.5e-3];
export const RAY_H = 8, MIE_H = 1.2, DUST_H = 17, DUST_W = 4;

/** What the air holds besides itself. */
export interface Air {
  /** Extinction by haze per km at the ground, and its factor for red, green and blue. */ mie: number; tint: V3;
  /** Absorption per km in the middle of the ozone layer. */ ozone: V3;
  /** Extinction per km in the middle of the dust in the stratosphere. */ dust: V3;
}

/** Transmittance along a ray from altitude h (km) at the given sine of elevation. */
export function transmittance(h: number, sinE: number, air: Air, out: V3): V3 {
  const r = RG + Math.max(h, 0.001);
  const mu = Math.max(sinE, horizonMu(r) + 0.0005);
  const d = -r * mu + Math.sqrt(Math.max(r * r * (mu * mu - 1) + RT * RT, 0));
  let oR = 0, oM = 0, oO = 0, oD = 0;
  const N = 48;
  for (let i = 0; i < N; i++) {
    const a = i / N, b = (i + 1) / N, t0 = d * a * a, t1 = d * b * b, t = (t0 + t1) / 2, dt = t1 - t0;
    const y = Math.max(Math.sqrt(r * r + t * t + 2 * r * mu * t) - RG, 0);
    oR += Math.exp(-y / RAY_H) * dt; oM += Math.exp(-y / MIE_H) * dt; oO += Math.max(0, 1 - Math.abs(y - 25) / 15) * dt; oD += Math.exp(-(((y - DUST_H) / DUST_W) ** 2)) * dt;
  }
  for (let k = 0; k < 3; k++) out[k] = Math.exp(-(RAY[k]! * oR + air.mie * air.tint[k]! * oM + air.ozone[k]! * oO + air.dust[k]! * oD));
  return out;
}

export function horizonMu(r: number): number { const s = RG / r; return -Math.sqrt(Math.max(1 - s * s, 0)); }

/** Fraction of a light disc of angular radius `rad` that is above the horizon. */
export function discVisible(sinE: number, h: number, rad: number): number {
  const x = (sinE - horizonMu(RG + Math.max(h, 0))) / rad;
  if (x >= 1) return 1;
  if (x <= -1) return 0;
  return 0.5 + (x * Math.sqrt(1 - x * x) + Math.asin(x)) / Math.PI;
}
