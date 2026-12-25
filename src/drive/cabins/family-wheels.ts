/** Steering wheels of the everyday cars. They lie flat, their top towards -Z; here they are drawn as the driver sees them: x to the right, y to the top of the wheel, z towards the driver. */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import { WHEEL } from '../../models/vehicles/kit/cabins.ts';
import { C } from '../cockpit.ts';
import { bead, brick, F, keys, pillow, plate, ring, rod, type Sign, strokesOnRim, turned } from './family-parts.ts';

const R = WHEEL.radius, LIE = m4.rotX(-Math.PI / 2), TAU = 2 * Math.PI, deg = Math.PI / 180;
const round = (r: number, a0 = 0, a1 = TAU, n = 64): V3[] => Array.from({ length: n + 1 }, (_, i): V3 => { const a = a0 + ((a1 - a0) * i) / n; return [Math.cos(a) * r, Math.sin(a) * r, 0]; });
const wheel = (f: (g: Geo) => void) => (): Geo => { const g = new Geo(); g.beginPart({ kind: 'steer', pivot: [0, 0, 0], radius: 1e6 }); f(g); g.endPart(); return g; };
/** Thicker where the thumbs lie. */ const bump = (t: number, at: number): number => Math.exp(-(((t - at) / 0.028) ** 2));
const down = (l: V2[], z: number): V2[] => l.map(([a, b]) => [a, b + z]), pod = (u: number, v: number, z: number) => m4.mul(LIE, m4.translate(u, v, z));

/** The rim in lengths of different stuff, one after the other, so that none lies inside another: [from, to in degrees, material]. */
function rim(g: Geo, r: number, seg: number, base: number, worn: readonly (readonly [number, number, number])[]): void {
  const l = [...worn].sort((a, b) => a[0] - b[0]), piece = (a: number, b: number, k: number): void => rod(g, LIE, round(R, a * deg, b * deg, Math.max(2, Math.round((b - a) / 5.6))), r, k, seg, false); if (!l.length) piece(0, 360, base); l.forEach(([a, b, k], i) => { piece(a, b, k); piece(b, i + 1 < l.length ? l[i + 1]![0] : l[0]![0] + 360, base); });
}
/** Three spokes, switches under gloss, thin satin edges. */
export const sedanWheel = wheel((g) => {
  rod(g, LIE, round(R), (t) => 0.0148 + 0.0022 * bump(t, 0.16) + 0.0022 * bump(t, 0.34), F.grip, 14, false); strokesOnRim(g, LIE, R - 0.0125, 0.0085, F.warm, 96);
  pillow(g, LIE, 0, -0.004, -0.022, 0.138, 0.112, 0.05, F.coal, { e: 0.62, f: 0.4, seg: 32, from: -0.4 }); ring(g, LIE, 0, -0.002, 0.034, 0.022, 0.011, [[0.0014, 0.0015], [0.001, 0.0035], [0, 0.0035]], C.satin, 5);
  for (const x of [-1, 1]) {
    pillow(g, LIE, x * 0.118, 0.002, -0.022, 0.13, 0.05, 0.024, F.coal, { e: 0.45, f: 0.4, seg: 20, from: -0.6 }); plate(g, LIE, x * 0.113, 0.004, 0.06, 0.036, 0.012, C.face, -0.0096);
    keys(g, pod(x * 0.113, 0.012, -0.01), 0, 0, 0.016, 0.0125, 0.018, x < 0 ? ['minus', 'note', 'plus'] : ['up', 'ring', 'minus'], C.soft, { deep: 0.0015, size: 0.0075 }); keys(g, pod(x * 0.113, -0.004, -0.01), 0, 0, 0.016, 0.0125, 0.018, x < 0 ? ['phone', 'dot', 'up'] : ['play', 'dot', 'bar'], C.soft, { deep: 0.0015, size: 0.0075 });
    rod(g, LIE, [[x * 0.07, -0.021, -0.013], [x * 0.12, -0.0225, -0.012], [x * 0.168, -0.018, -0.006]], 0.0035, C.satin, 8); rod(g, LIE, [[x * 0.026, -0.05, -0.02], [x * 0.021, -0.11, -0.016], [x * 0.017, -0.172, -0.004]], 0.0062, C.satin, 10);
  }
  pillow(g, LIE, 0, -0.118, -0.022, 0.034, 0.12, 0.012, F.coal, { e: 0.5, seg: 14, from: 0 });
});

/** Small and thick, a round middle, the lower spoke in the colour of the dashboard. */
export const hatchWheel = wheel((g) => {
  rod(g, LIE, round(R), (t) => 0.0162 + 0.0026 * bump(t, 0.12) + 0.0026 * bump(t, 0.38), F.grip, 14, false); strokesOnRim(g, LIE, R - 0.0135, 0.0095, F.teal, 90);
  turned(g, LIE, 0, 0, [[0.06, -0.05], [0.058, -0.014], [0.052, -0.004], [0.038, 0.001], [0.02, 0.003], [0, 0.0032]], 36, F.coal); turned(g, LIE, 0, 0, [[0.0625, -0.02], [0.0625, -0.0125], [0.0595, -0.011], [0.0575, -0.013]], 40, C.satin);
  for (const x of [-1, 1]) { pillow(g, LIE, x * 0.115, 0.008, -0.021, 0.13, 0.04, 0.022, F.coal, { e: 0.5, f: 0.4, seg: 18, from: -0.6 }); keys(g, pod(x * 0.112, 0.008, -0.01), 0, 0, 0.018, 0.02, 0.021, x < 0 ? ['minus', 'plus'] : ['up', 'phone'], C.soft, { deep: 0.002, size: 0.009 }); }
  pillow(g, LIE, 0, -0.118, -0.018, 0.044, 0.13, 0.016, F.teal, { e: 0.45, f: 0.4, seg: 18, from: -0.6 }); pillow(g, LIE, 0, -0.118, -0.0115, 0.02, 0.07, 0.012, C.gap, { e: 0.6, seg: 14, from: 0, rings: 4 });
});

/** Twenty years old: a big cushion for the airbag, four spokes, hard plastic that shines where hands are. */
export const tallWheel = wheel((g) => {
  rim(g, 0.0135, 14, F.ash, []);
  pillow(g, LIE, 0, -0.012, -0.018, 0.182, 0.13, 0.058, F.ash, { e: 0.5, f: 0.35, seg: 32, from: -0.4 }); ring(g, LIE, 0, -0.012, 0.1, 0.06, 0.02, [[0.0012, 0.009], [0.0006, 0.0112], [0, 0.009]], C.gap, 5); for (const x of [-1, 1]) keys(g, pod(x * 0.066, 0.004, 0.006), 0, 0, 0.016, 0.022, 0.02, ['note'], F.ash, { deep: 0.002, size: 0.01 });
  for (const [a, w] of [[8, 0.034], [172, 0.034], [-52, 0.03], [-128, 0.03]] as const) pillow(g, m4.mul(LIE, m4.rotZ(a * deg)), 0.13, 0, -0.018, 0.12, w, 0.02, F.ash, { e: 0.4, f: 0.4, seg: 16, from: -0.6 });
});

/** Four spokes for a tall car, leather in two colours with a seam. */
export const suvWheel = wheel((g) => {
  rod(g, LIE, round(R), (t) => 0.0158 + 0.002 * bump(t, 0.15) + 0.002 * bump(t, 0.35), F.cocoa, 14, false); strokesOnRim(g, LIE, R - 0.0128, 0.0092, F.hide, 104); for (const a of [90, -90]) rod(g, LIE, round(R, (a - 27) * deg, (a + 27) * deg, 16), 0.0166, F.walnut, 14, true);
  pillow(g, LIE, 0, -0.009, -0.024, 0.146, 0.108, 0.056, F.cocoa, { e: 0.52, f: 0.4, seg: 32, from: -0.4 }); ring(g, LIE, 0, -0.009, 0.108, 0.074, 0.03, [[0.0012, 0.001], [0.0006, 0.0026], [0, 0.001]], C.gap, 6);
  for (const x of [-1, 1]) {
    pillow(g, LIE, x * 0.124, -0.004, -0.022, 0.12, 0.054, 0.024, F.cocoa, { e: 0.4, f: 0.4, seg: 18, from: -0.6 }); ring(g, LIE, x * 0.12, -0.002, 0.052, 0.036, 0.008, down(bead(0.0022, 0.0022), -0.0095), C.satin, 4); plate(g, LIE, x * 0.12, -0.002, 0.052, 0.036, 0.008, C.face, -0.0092);
    const upper: Sign[] = x < 0 ? ['minus', 'plus'] : ['ring', 'up']; for (const v of [0.007, -0.009]) keys(g, pod(x * 0.12, v, -0.0095), 0, 0, 0.022, 0.0135, 0.024, v > 0 ? upper : ['phone', 'note'], C.soft, { deep: 0.0018, size: 0.008 });
    rod(g, LIE, [[x * 0.05, -0.05, -0.022], [x * 0.075, -0.105, -0.016], [x * 0.092, -0.153, -0.004]], (t) => 0.011 - 0.003 * t, F.cocoa, 10); rod(g, LIE, [[x * 0.05, -0.05, -0.0115], [x * 0.075, -0.105, -0.007], [x * 0.09, -0.15, 0.003]], 0.003, C.satin, 8);
  }
});

/** Worn: a laced cover, bright where the hands lie, a turn of tape where it has come open. */
export const taxiWheel = wheel((g) => {
  rim(g, 0.0164, 14, F.rubber, [[8, 50, F.grip], [126, 178, F.grip]]); strokesOnRim(g, LIE, R - 0.0135, 0.0105, F.worn, 70, 0.7); rod(g, LIE, round(R, 62 * deg, 71 * deg, 4), 0.0171, C.hard, 14, true);
  pillow(g, LIE, 0, -0.006, -0.02, 0.165, 0.122, 0.054, F.coal, { e: 0.55, f: 0.35, seg: 30, from: -0.4 }); ring(g, LIE, 0, -0.004, 0.036, 0.026, 0.013, [[0.0016, 0.004], [0.001, 0.0066], [0, 0.0055]], C.hard, 5);
  for (const x of [-1, 1]) { pillow(g, LIE, x * 0.124, 0.004, -0.02, 0.11, 0.04, 0.022, F.coal, { e: 0.45, f: 0.4, seg: 16, from: -0.6 }); if (x > 0) keys(g, pod(x * 0.112, 0.004, -0.009), 0, 0, 0.02, 0.018, 0.024, ['plus', 'minus'], C.hard, { deep: 0.002, size: 0.009, lit: C.grey }); pillow(g, m4.mul(LIE, m4.rotZ((x > 0 ? -58 : -122) * deg)), 0.124, 0, -0.018, 0.12, 0.028, 0.018, F.coal, { e: 0.45, f: 0.4, seg: 14, from: -0.6 }); }
  brick(g, LIE, 0, -0.18, 0.012, 0.012, 0.01, 0.004, 0.002, F.worn);
});
