/** Materials of construction sites. A module of their own, because they must be known before the table of materials goes to the GPU, long before the models (works.ts) are needed. */
import { defineMaterial, Emit, type MatDef } from '../../core/materials.ts';

type C3 = [number, number, number];
const mat = (name: string, color: C3, rough: number, o: Partial<MatDef> = {}): number => defineMaterial(`work.${name}`, { color, rough, ...o });
/** What uber.wgsl draws from a formula instead of a picture: `texSize` 101 and up says what it is, uv are metres. */
const drawn = (name: string, color: C3, rough: number, kind: number, o: Partial<MatDef> = {}): number => mat(name, color, rough, { translucent: 0.01, texSize: 100 + kind, noSnow: true, ...o });

export const W = {
  mesh: drawn('mesh', [1, 0.33, 0.03], 0.55, 2), pit: drawn('pit', [0.34, 0.245, 0.165], 0.95, 3), shaft: drawn('shaft', [0.4, 0.39, 0.37], 0.9, 4),
  sign: mat('sign', [1, 0.4, 0.02], 0.38), bright: mat('bright', [1, 0.3, 0.015], 0.5), amber: mat('amber', [0.8, 0.36, 0.03], 0.25, { noSnow: true }),
  flash: mat('flash', [0.85, 0.4, 0.03], 0.25, { emissive: [1, 0.42, 0.015], emit: 26, channel: Emit.BlinkL, noSnow: true }),
  clay: mat('clay', [0.39, 0.28, 0.185], 1, { tex: 'soil', texSize: 1.3 }), stones: mat('stones', [0.5, 0.485, 0.455], 0.95, { tex: 'ballast', texSize: 1.1 }), sand: mat('sand', [0.62, 0.53, 0.4], 1, { tex: 'plaster', texSize: 0.7 }),
  patch: mat('patch', [0.09, 0.09, 0.095], 0.95, { tex: 'asphalt', texSize: 0.8 }),
  plate: mat('plate', [0.36, 0.3, 0.265], 0.55, { metal: 0.55, tex: 'metal_brushed', texSize: 1.4 }), shore: mat('shore', [0.2, 0.31, 0.42], 0.6), pvc: mat('pvc', [0.1, 0.32, 0.62], 0.34), hollow: mat('hollow', [0.02, 0.021, 0.024], 0.95, { noSnow: true }),
  machine: mat('machine', [0.95, 0.6, 0.03], 0.36, { coat: 0.25 }), frame: mat('frame', [0.13, 0.135, 0.14], 0.55), rod: mat('rod', [0.8, 0.81, 0.82], 0.16, { metal: 1, noSnow: true }), track: mat('track', [0.05, 0.048, 0.046], 0.95), seat: mat('seat', [0.07, 0.07, 0.075], 0.8, { noSnow: true }),
  tent: mat('tent', [0.97, 0.7, 0.07], 0.85, { translucent: 0.5 }), tentTop: mat('tent.top', [0.93, 0.92, 0.88], 0.85, { translucent: 0.55 }), hoard: mat('hoard', [0.055, 0.2, 0.15], 0.6), lumber: mat('lumber', [0.72, 0.58, 0.4], 0.8, { tex: 'wood_planks', texSize: 2 }),
  handle: mat('handle', [0.66, 0.5, 0.31], 0.6), /** hard hats, in the colour of the instance */ hat: mat('hat', [1, 1, 1], 0.3, { tint: true }), strap: mat('strap', [0.06, 0.06, 0.065], 0.85, { noSnow: true }), stop: mat('stop', [0.74, 0.03, 0.045], 0.35),
};
