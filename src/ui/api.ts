/** Everything the HUD may read or do. The app implements this; the HUD never reaches into the engine. */
import type { EnvState, Mood, SeasonId, WeatherKind } from '../shared/env.ts';

/** `drive`: at the wheel of a car or on a bike; one gets there by getting in, see src/drive. */
export type MoveMode = 'walk' | 'fly' | 'tour' | 'drive';
/** What the instruments show. */
export interface Dash { name: string; bike: boolean; kmh: number; /** "3", "R", "D", or nothing where there are no gears; for the sounds. */ gear: string; /** Of the engine, or of the pedals. */ rpm: number; red: number; hand: boolean; /** Seen from the driver's seat. */ seat: boolean }
export type QualityId = 'auto' | 'performance' | 'balanced' | 'ultra';
export type RtFeature = 'reflections' | 'shadows' | 'gi' | 'volumetrics';

export interface Place { id: string; name: string; blurb: string; /** What else people call it, for the search. */ also?: readonly string[]; /** Besides the very first place, one of the few that the start screen lists; the others are on the map and in the search. */ first?: true; /** Where you arrive, and what you look at. */ x: number; z: number; yaw: number; /** Where the map marks it, when that is not where you arrive. */ pin?: readonly [x: number, z: number]; /** On which part of the city (areas.ts), if it is not downtown. */ sheet?: string }

/** Where somebody arrives, and which way they look. With `y` they arrive flying, that many metres up. */
/** What somebody drives, and how they sit in it: enough to give them the same one again on another page. */
export interface Ridden { type: number; tint: number; name: string; bike?: 'share' | 'ebike'; seat: boolean }
export interface Stand { x: number; z: number; yaw: number; pitch?: number; y?: number; /** On foot, but not on the pavement: how high the ground is there, metres above the streets. On the parkway, down in the valley, or below a deck. */ level?: number; /** At the wheel there. */ car?: Ridden; /** On foot on the observation level of the CN Tower. */ deck?: boolean; /** The fair, which stands there in late August only: whoever arrives gets that day. Its ground is known to be open. */ fair?: boolean }
/** Not on the ground: then nothing down there has a say in where one stands. */ export const aloft = (s: Stand): boolean => s.y !== undefined || !!s.deck;

/** The stick under the left thumb, in CSS pixels: where it stands, where the thumb is, how wide the rim is; `run` = pushed past the rim, and it counts. */
export interface Thumb { on: boolean; x: number; y: number; tx: number; ty: number; r: number; run: boolean }
/** What the jump button would do right now: jump, climb onto what is in front, leap off what one stands on, or work the elevator. */
export type Leap = 'jump' | 'climb' | 'down' | 'lift' | /** gets into what stands there */ 'car' | 'bike' | /** on into the next part of the city */ 'way';
export interface GyroControls {
  readonly status: 'off' | 'waiting' | 'on' | 'denied' | 'unavailable';
  sensitivity: number;
  enable(on: boolean): Promise<void>;
  play(mode: MoveMode | null): void;
  recenter(): void;
}
/** Played with fingers on the glass. `on` changes live: a touch sets it, a mouse or a key takes it back. */
export interface Fingers { readonly gyro: GyroControls; on: boolean; readonly thumb: Readonly<Thumb>; leap: Leap; /** A finger has looked around. */ looked: boolean; /** The HUD says where the stick stands; a rim of 0 = there is none right now. */ home(x: number, y: number, r: number): void }
/** The symbols on the buttons of a controller. */ export type PadKind = 'playstation' | 'xbox' | 'nintendo';
/** By place, not by name: `south` is the cross of a PlayStation controller and the A of an Xbox one. `back` is Create or View, `start` Options or Menu, `touch` the touchpad where it clicks. */
export type PadButton = 'south' | 'east' | 'west' | 'north' | 'l1' | 'r1' | 'l2' | 'r2' | 'l3' | 'r3' | 'up' | 'down' | 'left' | 'right' | 'back' | 'start' | 'home' | 'touch';
/** A game controller. `on` changes live, like that of the fingers. */
export interface Pads {
  /** It is what somebody plays with right now. */ on: boolean; /** One is connected, used or not. */ there: boolean; kind: PadKind; /** Its touchpad can be clicked. */ wide: boolean;
  /** Something lies over the street, so that buttons and sticks belong to it. The HUD says so. */ menu: boolean; /** What follows has been dealt with; then the HUD may ask for more by itself. */ seen: boolean;
  /** Went down since the last frame; in a menu a direction that is held comes again and again. */ readonly fresh: readonly PadButton[]; /** The sticks, −1 to 1, y down. */ readonly left: Readonly<{ x: number; y: number }>; readonly eye: Readonly<{ x: number; y: number }>;
  /** 0 to 1. */ down(b: PadButton): number; poll(): void; /** It shakes when something happens. */ shake: boolean; /** Pulling the right stick looks up. */ flip: boolean; set(what: 'shake' | 'flip', on: boolean): void;
}
/** Keys that have a button for fingers. */
export type HoldKey = 'Space' | 'KeyE' | 'KeyQ' | 'KeyC';

export interface HudState {
  env: Readonly<EnvState>;
  weather: WeatherKind;
  /** True when the weather director picks conditions by itself. */ autoWeather: boolean;
  /** Simulated seconds per real second for the clock. 0 = paused, 1 = real time, 20 = default (1 min every 3 seconds). */ clockRate: number;
  mode: MoveMode;
  /** World position and heading (radians, 0 = grid north, CCW positive). */ x: number; y: number; z: number; yaw: number;
  /** "King St W & Bay St", "Queens Quay W" … */ street: string;
  /** Nearest landmark within ~80 m, or ''. */ nearby: string;
  /** What a key does right here, as "CN Tower elevator: press E", or ''. A single letter after "press" is drawn as a key. */ prompt: string;
  quality: QualityId; /** Where it stands right now, which with 'auto' it decides by itself. */ level: Exclude<QualityId, 'auto'>;
  rt: Record<RtFeature, boolean>;
  fps: number; gpuMs: number; cpuMs: number;
  /** Internal render size after dynamic resolution. */ renderW: number; renderH: number;
  /** How many are out, as times the usual number: chosen by the visitor, or in automatic mode what this device has time for. */ crowd: { auto: boolean; people: number; vehicles: number; /** The controls go this far. */ most: number };
  counts: { people: number; vehicles: number; triangles: number; drawCalls: number };
  /** 0..1 while loading. */ loading: number; loadingLabel: string; ready: boolean;
  /** Pointer lock active. */ locked: boolean; /** The browser refuses it: the mouse looks around while its button is held. */ drag: boolean;
  /** Fingers instead of mouse and keys. */ readonly touch: Readonly<Fingers>; /** Or a controller. */ readonly pad: Pads;
  muted: boolean; volume: number;
  /** Vehicles dent and lose parts in a crash. */ damage: boolean;
  photo: boolean;
  /** The Toronto Experience: everybody is out in a car at once, and nobody gets anywhere. */ gridlock: boolean;
  /** How fast the city goes: 1 as usual, 0 it stands still around whoever walks or flies through it. */ pace: number;
  /** The instruments, while somebody drives or rides. */ drive: Dash | null;
}

/** What the screen under the tilde key can put on the street. */
export interface Ride { id: string; name: string; /** Short, for under a picture. */ label: string; type: number; bike?: 'share' | 'ebike'; /** It comes in more than one colour. */ painted: boolean }
/** A colour to ask for: `any`, or one of ten; `look` is what a swatch of it looks like, as CSS. */ export interface Paint { id: string; look: string }
/** One of the special events: a scene that a walk through the city meets once in a while, if at all. */
export interface Show { id: string; name: string; text: string; where: string }
/** How that went, in words for whoever asked. */
export interface Said { ok: boolean; text: string }
/** Behind the scenes of the city. Everything can be listed from the start, but nothing happens before the city stands. */
export interface StageApi {
  readonly rides: readonly Ride[]; readonly paints: readonly Paint[];
  /** The colour in which one of them will really come when it is asked for in that one, as CSS; in `any` the one that chance has dealt already. '' before the city stands. */ colour(ride: string, paint: string): string;
  /** Puts one in front of the visitor, or with `drive` puts them at its wheel. `covered`: the share of the picture's width, from the left, that a card hides; what would stand behind it, or out of the picture, is looked at. */ ride(id: string, paint: string, drive: boolean, covered?: number): Said;
  /** How many of those stand about, without the one somebody drives. */ readonly out: number; clear(): Said;
  /** How traffic goes around here right now: km/h on average, the share of those that stand, and how many there are. */ readonly flow: { kmh: number; still: number; cars: number };
  /** Those that can happen on this part of the map, on this device. */ readonly shows: readonly Show[];
  /** Goes to where it happens, at an hour and in weather for it, and lets it begin. */ show(id: string): Promise<Said>;
  /** Name of the place that `back` leads to, or ''. */ readonly way: string; back(): Said; /** The visit begins: whoever has just arrived has been nowhere else yet. */ begin(): void;
  /** The address of this spot, at this hour and in this weather. */ link(): string;
}

export interface SimApi {
  readonly state: HudState;
  readonly places: readonly Place[];
  /** Enter the world (called from the start screen's click: requests pointer lock and starts audio). */ enter(): void;
  setHour(h: number): void;
  setClockRate(r: number): void;
  setWeather(k: WeatherKind | 'auto'): void;
  /** Off: nothing breaks, and whatever was broken is whole again. */ setDamage(on: boolean): void;
  /** Changes foliage, sun path and typical weather. Picking a snowy weather in another season switches to winter by itself. */ setSeason(s: SeasonId): void;
  /** Character of the evening sky; 'auto' leaves it to the day, and asked again deals another one. Read it back from `state.env.mood`. */ setMood(m: Mood | 'auto'): void;
  setMode(m: MoveMode): void;
  /** A finger presses a key that it has not got, or lets go of it: jump and climb, up, down. */ hold(key: HoldKey, on: boolean): void;
  setQuality(q: QualityId): void;
  setRt(f: RtFeature, on: boolean): void;
  /** More or fewer people or vehicles than usual (1); ends the automatic mode. */ setCrowd(k: 'people' | 'vehicles', share: number): void; setCrowdAuto(on: boolean): void;
  /** See HudState.gridlock and pace. */ setGridlock(on: boolean): void; setPace(p: number): void;
  readonly stage: StageApi;
  setVolume(v: number): void;
  toggleMute(): void;
  goTo(placeId: string): void;
  /** Go anywhere. Before the city stands this is remembered and done then. */ travel(to: Stand): void;
  /** To another part of the city, which has to be built first; the hour, the weather and the settings come along. Without a place its map asks where to begin. */ cross(area: string, place?: Place): void;
  /** Whether somebody can stand there: on foot, not in a wall, the water, a roadway or on rails. Before the city stands nobody knows, and it says yes. */ stands(x: number, z: number): boolean;
  /** Metres of free view from a spot before something solid stands in the way, up to 24. */ ahead(x: number, z: number, yaw: number): number;
  /** Hide all UI and freeze time for a clean picture. */ setPhoto(on: boolean): void;
  /** Save the current frame as a PNG. */ capture(): void;
  /** Fired after any discrete change (weather, mode, quality…), not every frame. */
  on(ev: 'change', cb: () => void): void;
}
