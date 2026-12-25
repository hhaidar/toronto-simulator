/** Box-like bodies (tram, bus, truck box, railway coach) expressed as a CarDef, so they share the whole trimming kit. */
import type { V2 } from '../../../core/geo.ts';
import type { CarDef } from './carshell.ts';

export interface SlabDef {
  /** Ends of the straight part used for projections. */ zf: number; zr: number;
  /** z → half width at the waist. */ half: V2[] | number;
  /** Lower edge, waist height, inward lean above the waist (dx/dy), tuck below it. */ sill: number; waist: number; lean?: number; tuck?: number; soft?: number;
  /** z → roof height on the centreline, and crown coefficient. */ top: V2[] | number; crown?: number;
  /** y → z of both ends. */ nose: V2[] | number; tail: V2[] | number; noseBow?: V2; tailBow?: V2;
  /** Plan corners [inboard, lengthwise]; roof edge z → extents. */ cornerF: V2; cornerR: V2; edgeIn: V2[] | number; edgeDown: V2[] | number;
  /** Projection fan half width and arc radii (rear defaults to the front one). */ fx?: number; fr?: number; rr?: number;
  wheel?: { zF: number; zR: number; r: number; w: number; track: number; arch: number; up?: number };
  relief?: CarDef['relief'];
}
const flat = (v: V2[] | number, a = -50, b = 50): V2[] => (typeof v === 'number' ? [[a, v], [b, v]] : v);

export function slab(o: SlabDef): CarDef {
  const w = o.wheel ?? { zF: o.zf, zR: o.zr, r: 0.3, w: 0.1, track: 0.7, arch: 0.3 }, nose = flat(o.nose, -1, 6), tail = flat(o.tail, -1, 6), fx = o.fx ?? 0.6, fr = o.fr ?? 0.6;
  return {
    len: o.zr - o.zf, zF: w.zF, zR: w.zR, tyreR: w.r, tyreW: w.w, track: w.track, archR: w.arch, archUp: w.up ?? 0,
    half: flat(o.half), crease: flat(o.waist), belt: flat(90), creaseSoft: o.soft ?? 0.05, lean: o.lean ?? 0, sill: o.sill, tuck: 0, barrel: o.tuck ?? 0, hollow: 0,
    ledge: flat(0), ledgeSoft: flat(0.1), glass: [0, 0], flare: [0, 1], lower: flat(o.top), crown: flat(o.crown ?? 0.02),
    screen: { a: [-1, -50], b: [1, -50], sag: 0, bow: 0 }, roof: flat(-50), roofCrown: 0,
    nose, tail, noseBow: o.noseBow ?? [0, 0], tailBow: o.tailBow ?? [0, 0], cornerF: o.cornerF, cornerR: o.cornerR, edgeIn: flat(o.edgeIn), edgeDown: flat(o.edgeDown),
    fan: { x: fx, zf: o.zf, zr: o.zr, rf: fr, rr: o.rr ?? fr }, ...(o.relief ? { relief: o.relief } : {}),
  };
}
