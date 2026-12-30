/** What the app tells the soundscape every frame, and the numbers all layers derive from it. */
import { smoothstep, type EnvState } from '../shared/env.ts';
import type { MoveMode } from '../ui/api.ts';
import type { Head } from './desk.ts';
import type { Rotorcraft } from './rotor.ts';
import type { Around } from './space.ts';
import type { AtWheel } from './drive.ts';
import type { Spot } from './spots.ts';
import type { MetroSound } from './under.ts';
import type { FairHeard } from './fairground.ts';
import type { Venue } from './venues.ts';

export type SirenKind = 'police' | 'ambulance' | 'fire';
export interface AudioVehicle {
  /** Which vehicle it is, VT in sim/types.ts; without it, an ordinary one of its kind. */ type?: number;
  x: number; z: number; speed: number; kind: 'car' | 'bus' | 'streetcar' | 'train';
  /** Optional: stable while the vehicle exists. Without it a vehicle is recognised by its path. */ id?: number;
  /** Optional: height of the source, for trains on the viaduct. */ y?: number;
  /** Optional: a car that is all engine. */ sport?: boolean;
  /** Optional: metres the sound has to go further because something stands in the way; 0 = in sight. */ extra?: number;
}

export interface AudioFrame {
  x: number; z: number; yaw: number; speed: number; mode: MoveMode;
  surface: 'concrete' | 'asphalt' | 'grass' | 'wood' | 'snow' | 'metal' | 'stone' | 'gravel';
  env: EnvState;
  /** 0 empty … 1 packed. */ crowd: number;
  /** 0 inland … 1 at the water's edge. */ lake: number; /** Optional: metres to the water. */ shore?: number;
  vehicles: AudioVehicle[];
  /** What happened since the last frame: bell, trainbell, door, slam, horn, siren, bark, bike, raccoon, cough, sneeze, and birds that take off or coo. */ events: { kind: string; x: number; z: number; /** As for vehicles. */ extra?: number; /** Who coughs or sneezes: 0 man, 1 woman, 2 child. */ voice?: number }[];

  // optional refinements
  /** Height of the ears above the street, metres. */ y?: number;
  /** Metres walked so far, whether running, whether off the ground: puts each footfall exactly on the dip of the camera. */ dist?: number; running?: boolean; airborne?: boolean;
  /** Pedestrian crossings nearby that show "walk", and the direction people cross in. */ crossings?: readonly { x: number; z: number; axis: 'ns' | 'ew' }[];
  /** The nearest patrol car, ambulance or fire truck on a call, if there is one around. */ siren?: { x: number; z: number; extra?: number; kind?: SirenKind } | null;
  /** The nearest building sites, fountain, patio, subway entrance, flag and church tower. */ spots?: readonly Spot[];
  /** The Exhibition, while it is open and near. */ fair?: FairHeard | null;
  /** A helicopter in the air. */ rotor?: Rotorcraft | null;
  /** The nearest guitar player in the street. */ guitar?: { x: number; z: number; extra?: number } | null;
  /** Clubs, bars and terraces with music. */ venues?: readonly Venue[]; /** How far you stand among the guests of a rooftop, 0..1: their voices are up there with you. */ terrace?: number;
  /** Walls and roofs around you. */ around?: Around;
  /** In the subway or on the way down to it. */ metro?: MetroSound | null;
  /** The car or bike the visitor drives. */ drive?: AtWheel | null;
  /** Time stands still, for the visitor too (photo mode) or only for the city: it holds its breath. */ frozen?: boolean | 'city';
}

/** Traffic through the day, hour by hour. */
const CLOCK = [0.3, 0.21, 0.15, 0.12, 0.14, 0.27, 0.56, 0.87, 1, 0.87, 0.78, 0.78, 0.82, 0.8, 0.81, 0.87, 0.96, 1, 0.91, 0.77, 0.66, 0.58, 0.5, 0.4];
const busyAt = (hour: number): number => { const h = ((hour % 24) + 24) % 24, i = Math.floor(h), t = h - i; return CLOCK[i]! * (1 - t) + CLOCK[(i + 1) % 24]! * t; };

export class Scene {
  f!: AudioFrame; env!: EnvState; dt = 0;
  /** Metres above the street. */ h = 0;
  /** 1 on the pavement, falling to 0 high above it. */ low = 1;
  /** Traffic of the hour. */ busy = 0.8;
  /** 1 between the towers of the financial district. */ core = 0;
  /** 1 under a bridge or deck. */ roof = 0; /** Metres to the nearest wall. */ wall = 99;
  /** Share of full level below which a detail drowns in what is going on anyway. */ masked = 0.005;
  snow = 0; wet = 0; rain = 0; day = 1;
  constructor(readonly head: Head) {}
  set(f: AudioFrame, dt: number): void {
    this.roof += ((f.around?.roof ?? 0) - this.roof) * Math.min(1, dt * 3); this.wall = f.around ? Math.min(...f.around.walls) : 99;
    const e = (this.env = f.env); this.f = f; this.dt = dt; this.h = Math.max(0, (f.y ?? 1.7) - 1.7); this.low = 1 / (1 + (this.h / 42) ** 2); this.busy = busyAt(e.hour);
    this.core = Math.exp(-((f.x - 90) ** 2 + (f.z + 230) ** 2) / (2 * 430 ** 2)); this.snow = e.snowCover; this.wet = e.wet * (1 - e.snowCover); this.rain = e.rain; this.day = 1 - e.night; this.masked = 0.004 + 0.008 * this.busy * this.low + 0.04 * e.rain;
  }
}
export { smoothstep };
