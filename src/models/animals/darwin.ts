/** A young macaque in a shearling coat. Measurements in centimetres, animation in metres. */
import { Beast, limb, rings, SIDES, skeleton, type Frame, type P3, type R } from './beasts.ts';
import { LOOK } from '../../sim/beasts.ts';
import { glance, tread } from './birds.ts';
import { ease, Flesh, mixC, type Creature, type Paint, type Pose, type Rgba } from './flesh.ts';
import { cloudy, hairs, noise, shade } from './paint.ts';

const fleece: Paint = (q) => shade([1, 0.93, 0.78, 0.96], 0.79 + 0.29 * cloudy(q.l * 260, q.r * 260));
const suede: Paint = (q) => shade([0.64, 0.39, 0.22, 0.88], 0.84 + 0.2 * cloudy(q.l * 36, q.r * 36) + 0.12 * noise(q.l * 330, q.r * 330));
const fur: Paint = (q) => shade([0.39, 0.305, 0.23, 0.88], 0.96 + 0.52 * hairs(q.l, q.r, 0.6));
const skin: Rgba = [0.85, 0.57, 0.45, 0.68], fingers: Paint = () => [0.42, 0.27, 0.215, 0.62];
const wave = (t: number) => Math.sin(t * 2 * Math.PI);

export function darwin(): Creature {
  const f: Frame = {
    hips: [23, 10], loin: [23, 1], chest: [23, -9], neck: [24, -14], head: [26, -19], tail: [],
    fore: [[8.3, 22, -9], [9, 12, -4], [9, 2.4, -12], [9, 0.9, -16]],
    hind: [[5, 22, 10], [6.5, 13, 1.5], [6, 2.6, 12], [6, 1, 4]],
  };
  const rig = skeleton(f), b = new Flesh(rig, 370), B = new Beast('darwin', f, rig, b, 1);
  // Rounded details along the viewing axis. Paired parts share a patch of the coat.
  function oval(name: string, joint: string, [x, y, z]: P3, [w, h, depth]: P3, paint: Paint, fine = 1, levels = 3) {
    const shape: R[] = [];
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * i / 8, r = Math.max(0.01, Math.sin(a));
      shape.push([y, z + depth * Math.cos(a), w * r, h * r, h * r, 0, { x }]);
    }
    b.loft({ name, chain: [joint], mirror: x > 0, rings: rings(shape), paint, fine, segs: [12, 8, 5].slice(0, levels), cuts: [8, 5, 3].slice(0, levels) });
  }

  oval('diaper', 'hips', [0, 22, 11.5], [8.6, 8, 8.5], (q) => shade([0.94, 0.94, 0.9, 0.95], 0.95 + 0.05 * wave(q.a * 18)));
  b.loft({ name: 'coat', chain: ['hips', 'loin', 'chest'], segs: [20, 12, 8], cuts: [22, 12, 6],
    rings: rings([[23, 14, 7.6, 7, 7, 0], [23, 13.6, 10.8, 9.3, 9.3, 0], [23, 12, 11, 9.6, 9.6, 0], [23, 10.8, 10.4, 9, 9, 0],
      [23, 3, 9.9, 8.6, 9.5, 0.8], [23, -5, 9.6, 8.6, 9, 1.7], [23, -10, 9.8, 8.4, 8.7, 2], [23, -13, 7, 7, 7, 2]]),
    paint: (q) => {
      if (q.t < 0.37 || (q.up < 0.5 && Math.abs(q.x) < 0.009)) return fleece(q);
      const seam = Math.abs(Math.abs(q.x) - 0.016) < 0.0018 && q.up < 0.5;
      return shade(suede(q), seam || Math.abs(q.a - 0.5) < 0.004 ? 0.63 : 1);
    } });
  b.loft({ name: 'collar', chain: ['chest'], segs: [20, 12, 8], cuts: [12, 6, 4], paint: fleece,
    rings: rings([[23, -8, 7, 7, 8, 0], [23, -9, 10.8, 9, 10, 0], [23, -11.5, 11, 10.8, 10.3, 0], [23, -14.5, 10, 10, 9, 0], [23, -15.5, 6, 6, 6, 0]]) });
  oval('neck', 'neck', [0, 24, -15], [5.8, 6, 6], fur);
  for (const [i, z] of [7, 1, -5].entries()) oval('button' + i, ['hips', 'loin', 'chest'][i]!, [0, 13.55, z], [0.78, 0.57, 0.78], () => [0.23, 0.13, 0.08, 0.4], 1, 2);

  b.loft(limb('leg', ['legR', 'kneeR', 'heelR', 'heelR'], f.hind, [4.4, 3.4, 1.8, 1.45], [1.2, 1.15, 1, 0.6], (q) => q.t > 0.71 ? fingers(q) : fur(q), [10, 6, 4], [16, 8, 5]));
  b.loft(limb('sleeve', ['armR', 'elbowR', 'wristR', 'wristR'], f.fore, [4.8, 4.1, 2, 1.5], [1, 1, 1, 0.55],
    (q) => q.t > 0.64 ? fingers(q) : q.t > 0.51 ? fleece(q) : suede(q), [12, 8, 5], [18, 10, 5]));
  oval('shoulder', 'armR', f.fore[0], [4.85, 4.9, 4.9], suede);
  oval('cuff', 'elbowR', [9, 5.6, -9.35], [3.65, 3.5, 3.5], fleece);
  oval('hand', 'wristR', [9, 1.2, -15.5], [2.1, 1.1, 2.9], fingers);
  oval('foot', 'heelR', [6, 1.25, 5], [2.4, 1.25, 4], fingers);
  for (let i = 0; i < 4; i++) oval('finger' + i, 'wristR', [7.5 + i, 0.8, -17.6 + 0.3 * Math.abs(i - 1.5)], [0.46, 0.64, 2], fingers, 1, 1);

  // A dark cap with swept-back hair, a pale ruff and two bare pink arches over the eyes.
  oval('head', 'head', [0, 26.5, -20], [7.35, 7.8, 7], (q) => {
    const x = Math.abs(q.x), y = q.y, h = hairs(q.l, q.r, 0.7);
    const face = Math.hypot((x - 0.019) / 0.032, (y - 0.265) / 0.045) + h * 0.08;
    const cheek = ease(0.29, 0.24, y) * ease(0.18, 0.235, -q.z);
    const coat = mixC(shade(fur(q), 0.78), shade([0.8, 0.71, 0.56, 0.91], 1 + 0.25 * h), cheek);
    return mixC(coat, skin, ease(1.06, 0.94, face) * ease(0.22, 0.24, -q.z));
  }, 1.8);
  b.hair({ on: 'head', count: [320, 85, 0], from: 0.12, to: 0.85, len: [0.007, 0.015], wide: 0.004, lift: 0.48, back: true,
    only: (q) => q.y > 0.3 || Math.abs(q.x) > 0.056, paint: (tip) => shade([0.36, 0.28, 0.21, 0.9], 0.78 + tip * 0.56) });
  oval('ear', 'head', [7.05, 26, -20], [2.2, 2.75, 1.3], (q) => shade(skin, q.t > 0.68 && q.t < 0.92 ? 0.65 : 1), 1.5);
  oval('socket', 'head', [2.55, 27.3, -26], [1.95, 1.6, 0.76], () => shade(skin, 0.64), 1.5);
  oval('eye', 'head', [2.48, 27.3, -26.47], [1.23, 1.2, 0.82], (q) => {
    if (Math.hypot(Math.abs(q.x) - 0.021, q.y - 0.278) < 0.0026) return [1, 0.98, 0.9, 0.09];
    return q.t > 0.76 ? [0.058, 0.03, 0.018, 0.08] : [0.23, 0.125, 0.064, 0.23];
  }, 3);
  oval('muzzle', 'head', [0, 23.9, -26.5], [3.65, 3.05, 2.85], (q) => {
    const lip = Math.abs(q.y - 0.228 + q.x * q.x * 1.8) < 0.0014 && Math.abs(q.x) < 0.022 && q.z < -0.28;
    return lip ? [0.24, 0.095, 0.08, 0.68] : shade(skin, 1.06 - 0.16 * ease(0.242, 0.263, q.y));
  }, 2.4);
  oval('nose', 'head', [0, 25.3, -28.3], [1.72, 1.12, 1.18], (q) => Math.hypot(Math.abs(q.x) - 0.007, q.y - 0.251) < 0.0036 ? [0.18, 0.08, 0.055, 0.7] : shade(skin, 0.84), 3, 2);

  // Each foot travels backwards at street speed while planted. His weight shifts over
  // the supporting foot, with a brief airborne phase between the quicker running steps.
  function stride(run: boolean, length: number, duty: number) {
    B.pace(run ? 'run' : 'walk', 30, { stride: length }, (p, t) => {
      const phase = t - duty / 2, sway = wave(phase + 0.25), swing = -wave(phase);
      const bounce = wave(phase * 2 + 0.25), lean = run ? 1.12 : 1.32;
      p.move('hips', (run ? 0.009 : 0.021) * sway, run ? 0.002 - 0.014 * bounce : 0.007 + 0.007 * bounce, 0)
        .bend('hips', lean, 0.1 * swing).set('chest', lean + 0.03 * bounce, -0.12 * swing)
        .bend('neck', -0.54).set('head', (run ? -0.06 : 0.05) - 0.035 * bounce, -0.04 * swing, -0.06 * sway);
      for (const side of SIDES) {
        const k = side === 'R' ? 1 : -1;
        const foot = tread(t + (k > 0 ? 0 : 0.5), length * duty, run ? 0.05 : 0.032, duty);
        B.hind(p, side, -0.009, foot.y, foot.z, -(run ? 0.56 : 0.32) * foot.air);

        // Long arms swing opposite the legs, elbows bent and hands clear of the coat.
        const [x, y, z] = p.where('arm' + side), arm = k * swing;
        const down = (run ? 0.144 : 0.184) - 0.024 * arm * arm;
        p.reach('arm' + side, 'elbow' + side, 'wrist' + side,
          [x + k * (run ? 0.064 : 0.047), y - down, z - 0.046 + (run ? 0.116 : 0.078) * arm], 1)
          .set('wrist' + side, -0.72 - 0.48 * arm, 0.28 * k);
      }
    });
  }
  stride(false, 0.36, 0.6);
  stride(true, 0.72, 0.4);

  function upright(p: Pose, sitting: boolean, look: number, nod: number, tug: number) {
    p.move('hips', 0, sitting ? -0.125 : 0.012, 0).bend('hips', sitting ? 1.39 : 1.27).bend('chest', sitting ? -0.24 : 0.03);
    p.bend('neck', -0.54).set('head', nod, look, -0.12 * look);
    for (const side of SIDES) {
      const k = side === 'R' ? 1 : -1;
      B.hind(p, side, sitting ? 0.026 : 0, 0, sitting ? -0.13 : -0.02);
      const hand = p.carry('chest', (sitting ? 0.031 : 0.078) * k, sitting ? 0.116 : 0.104, sitting ? -0.018 + k * tug : 0.01);
      p.reach('arm' + side, 'elbow' + side, 'wrist' + side, hand, 1).set('wrist' + side, sitting ? 1.78 : -0.72, k * 0.4);
    }
  }
  B.pace('stand', 36, { secs: 4.5 }, (p, t) => upright(p, false, glance(t, [0, 0.55, 0.5, -0.6, 0]), 0.13 + 0.06 * wave(t * 2), 0));
  // Peek uses the raccoon's head-turn control, keeping both feet planted.
  B.pace('peek', 28, { stride: 1 }, (p, t) => upright(p, false, (2 * t - 1) * LOOK, 0.32, 0));
  B.pace('sit', 36, { secs: 3.6 }, (p, t) => upright(p, true, 0.15 * wave(t), -0.65 + 0.11 * wave(3 * t), 0.016 * wave(4 * t)));
  B.pace('reach', 36, { secs: 4 }, (p, t) => upright(p, false, glance(t, [-0.42, 0, 0.55, 0.2]), 0.14 + 0.12 * wave(t), 0));
  B.pace('stare', 16, { secs: 3 }, (p, t) => upright(p, false, 0, 0.48 + 0.018 * wave(t), 0));
  return B.done();
}
