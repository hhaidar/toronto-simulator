import type { Geo, V3 } from '../../core/geo.ts';

export interface PropLight {
  /** Lamp position in model space. */
  pos: V3;
  /** Linear-ish sRGB colour 0..1. */
  color: [number, number, number];
  /** Radiant intensity in sunColor units · m²: irradiance at distance d is intensity / d². */
  intensity: number;
  /** Distance in metres at which the light may be cut off. */
  range: number;
  /** Beam axis (unit) and half-angle in radians; omitted = omnidirectional. */
  dir?: V3;
  cone?: number;
  /** The lens of a street lamp: most of its light goes far along the road, so that it is lit evenly between two lamps. */
  wide?: boolean;
}

export interface PropModel {
  id: string;
  /** Near to far, same materials and silhouette. */
  lods: Geo[];
  /** Switch distances in metres, lods.length - 1 of them. */
  lodDist: number[];
  /** Draw distance in metres. */
  maxDist: number;
  lights?: PropLight[];
  /** Blocking radius on the ground in metres, 0 = walk through. */
  solid: number;
}
