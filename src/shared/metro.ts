/**
 * The subway below downtown: Line 1 from St. Patrick down University, round Union and up Yonge to TMU. Written by tools/data/metro.ts to public/data/metro.json.
 *
 * Every station has a straight frame of its own: origin (x, z) in the middle of the platforms, (hx, hz) along the tracks the way trains to Finch run, s metres that way,
 * t metres to the right of it. The tracks are exactly straight and parallel to it from 14 m before the platforms to 14 m behind them, so a station is built out of boxes.
 */
import type { Poly } from './city-types.ts';
import { CURB_H } from './geo-ref.ts';

export type MetroId = 'stpatrick' | 'osgoode' | 'standrew' | 'union' | 'king' | 'queen' | 'tmu';
/** Stations that are finished: only they have open stairs in the pavement, and only there trains stop. (?metro=all in the address opens the others too.) */ export const METRO_OPEN: readonly MetroId[] = ['stpatrick', 'osgoode', 'standrew', 'union', 'king', 'queen', 'tmu'];
/** side: platforms outside the two tracks. centre: one between them. tube: the same, but each track with its half of the platform in a round tunnel. union: one between them and one outside. */
export type MetroKind = 'side' | 'centre' | 'tube' | 'union';

/** Metres between two points of a track: arc length = index × TRACK_STEP. */ export const TRACK_STEP = 2;
/** The clear opening of a tunnel for one track: to each side of its middle, above and below the top of the rail. */ export const BORE = { half: 2.05, top: 4.05, bed: 0.25 } as const;
/** Bored tunnel: radius, height of its middle above the rail. */ export const ROUND = { r: 2.45, mid: 1.72 } as const;
/** How far the box of a station goes on behind the ends of its platforms; the tunnel begins there. */ export const BOX = 14;
/** From the middle of a track to the edge of the platform. */ export const EDGE = 1.65;
/** Height of a platform, and of the floor of a train, above the top of the rail. */ export const DECK = 1.05;
/** Height of the pavement at the head of every stair, the one place where it is written down: when the streets get hills, it has to become a height for each entrance (`profile[0]` of its flight, tools/data/metro.ts). */ export const STREET = CURB_H;
/** The railing round a hole in the floor. */ export const RAILING = 1.05;

/** A train: six cars with open gangways. A car's own frame: origin on the rail below its middle, -Z ahead, +X right. */
export const TRAIN = {
  cars: 6, /** From the middle of one car to the next. */ pitch: 23, /** Half the width of the body. */ half: 1.57, floor: DECK, roof: 3.65,
  /** Middles of the doorways along the car; half their width; their height above the floor. */ doors: [-8.625, -2.875, 2.875, 8.625], door: 0.76, doorTop: 1.98,
  /** Middles of the bogies. */ bogie: 7.9,
} as const;

export interface MetroTrack { /** The last station, as on the signs. */ to: string; /** x, y, z of the middle of the track every TRACK_STEP metres; y = top of the rail. */ p: number[] }
export interface MetroStop { /** 0 = to Finch, 1 = to Vaughan. */ track: number; /** Arc length on that track where the middle of a standing train is. */ at: number; /** The track in the station's frame. */ t: number; /** Doors open on this side of the train, seen the way it runs: -1 left, 1 right. */ side: -1 | 1; /** Index into `platforms`. */ platform: number }
export interface MetroPlatform { s0: number; s1: number; t0: number; t1: number }
/** A floor. `poly` (world, stairs cut out) is where one can walk; what is above it stays above `ceil`. */
export interface MetroArea { kind: 'platform' | 'passage' | 'track'; y: number; ceil: number; poly: Poly }
export interface MetroFlight {
  kind: 'street' | 'platform';
  /** Middle of the top edge, unit vector DOWN the stair, clear width. */ x: number; z: number; dx: number; dz: number; width: number;
  /** [metres from the top edge, height] where the slope changes, through the edges of the steps; two equal heights = a landing. */ profile: [number, number][];
  /** Risers in every sloping part. */ steps: number[];
  /** Metres from the top edge that have no ceiling: under the sky, or open to the floor above. */ open: number;
  /** Index of the platform it leads to; left out if it ends in a passage. */ platform?: number;
}
export interface MetroEntrance { /** What the sign says. */ name: string; corner: string; /** Index into `flights`. */ flight: number; /** The hole in the pavement: clear width × `open`. */ pit: number[]; /** Trains one gets to from here; left out = both. */ track?: number }
/**
 * Where walking ends: x0, z0, x1, z1, y0, y1, kind. Seen from above the floor lies on the left of p0 → p1.
 * 0 wall up to the ceiling. 1 railing round a stair (y0 = the floor it stands on). 2 edge of a platform, seen from the track. 3 closed end of a passage (door, shutter). 4 mouth of a tunnel: nothing is seen there, nobody gets past.
 * 5 side of a stair: from the floor at its foot up to the floor at its head.
 */
export type MetroWall = [number, number, number, number, number, number, number];
export interface MetroStation {
  id: MetroId; name: string; kind: MetroKind; x: number; z: number; hx: number; hz: number; /** The platforms run from -half to half. */ half: number;
  /** Heights: top of the rail, floor between the rails, platform, passage (null: stairs lead straight to the platform). */ rail: number; bed: number; platform: number; passage: number | null;
  stops: [MetroStop, MetroStop]; platforms: MetroPlatform[]; areas: MetroArea[]; flights: MetroFlight[]; entrances: MetroEntrance[]; walls: MetroWall[];
}
export interface MetroFile { version: 1; attribution: string; tracks: [MetroTrack, MetroTrack]; /** In the order of track 0. */ stations: MetroStation[] }

type Frame = Pick<MetroStation, 'x' | 'z' | 'hx' | 'hz'>;
export const metroWorld = (f: Frame, s: number, t: number): [number, number] => [f.x + f.hx * s - f.hz * t, f.z + f.hz * s + f.hx * t];
export const metroLocal = (f: Frame, x: number, z: number): [number, number] => [(x - f.x) * f.hx + (z - f.z) * f.hz, (z - f.z) * f.hx - (x - f.x) * f.hz];

/** Length of a flight on the map. */ export const flightRun = (f: MetroFlight): number => f.profile[f.profile.length - 1]![0];
/** Height of a flight d metres from its top edge, on a slope through the edges of the steps. */
export function flightY(f: MetroFlight, d: number): number { const p = f.profile; for (let i = 1; i < p.length; i++) if (d <= p[i]![0]) { const [a, ya] = p[i - 1]!, [b, yb] = p[i]!; return ya + ((yb - ya) * Math.max(0, d - a)) / (b - a); } return p[p.length - 1]![1]; }

/** Where a track is at an arc length: place and unit direction of travel, with the slope. */
export interface TrackPoint { x: number; y: number; z: number; dx: number; dz: number; /** Rise per metre. */ grade: number }
export function trackAt(t: MetroTrack, s: number, out: TrackPoint = { x: 0, y: 0, z: 0, dx: 1, dz: 0, grade: 0 }): TrackPoint {
  const n = t.p.length / 3, i = Math.max(0, Math.min(n - 2, Math.floor(s / TRACK_STEP))), k = s / TRACK_STEP - i, a = i * 3, b = a + 3, ax = t.p[a]!, ay = t.p[a + 1]!, az = t.p[a + 2]!, ex = t.p[b]! - ax, ey = t.p[b + 1]! - ay, ez = t.p[b + 2]! - az, l = Math.hypot(ex, ez) || 1;
  out.x = ax + ex * k; out.y = ay + ey * k; out.z = az + ez * k; out.dx = ex / l; out.dz = ez / l; out.grade = ey / l; return out;
}
export const trackLength = (t: MetroTrack): number => (t.p.length / 3 - 1) * TRACK_STEP;
