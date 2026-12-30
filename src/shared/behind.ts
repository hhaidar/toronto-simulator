/**
 * A city that is built behind the one on the screen, for whoever is about to drive or walk out of that one (app/onward.ts). It is this same page once more, in a frame of its own: every city takes its map from the
 * address when its program is read, so two of them cannot share one. This file is what both sides know of each other.
 */
import type { Ridden } from '../ui/api.ts';

/** Everything that goes along. Only plain numbers and words: whatever still pointed into the old city would keep all of it in memory. */
export interface Handover {
  /** Where one is over there: `level` = height of the road, on foot of the floor. */ x: number; z: number; yaw: number; level?: number;
  /** How far one looks aside from there, and up. */ aside: number; pitch: number; /** On foot: metres a second forwards and to the right. */ stride: [ahead: number, right: number];
  car?: Ridden; /** How the vehicle moves (Driving.pace). */ pace?: object;
  /** Those who drive around the visitor (sim/fellows.ts), in metres from them. */ company?: object[];
  sky: object; picture: object; crowd: object; rt: Record<string, boolean>; volume: number; muted: boolean; /** The Toronto Experience, and how fast time goes (HudState). */ gridlock: boolean; time: number;
}
/** What the city on the screen asks of the one behind it. */
export interface Waiting {
  /** They are about to come: for every picture until then, so that its memory is awake (render/chip.ts). */ warm(): void;
  /** The visitor comes: from now on everything moves over there, but still behind the old picture. */ come(h: Handover): void;
  /** Pictures since then. */ readonly drawn: number;
  /** The old picture goes: keys that are held down, and whether the mouse was caught. */ show(keys: readonly string[], drag: boolean): void; /** Catches the mouse once the old city has let go of it. */ grab(): void;
}
/** Left on the frame for the city that is built in it. */
export interface Link { /** app/again.ts: hour, sky and settings to begin with, as JSON. */ visit: string; ready(city: Waiting): void; failed(why: string): void }

/** The city in front, until its visitor has come. Null for a page that stands by itself. */
export let link: Link | null = ((): Link | null => { try { return typeof window === 'undefined' ? null : ((window.frameElement as { onward?: Link } | null)?.onward ?? null); } catch { return null; /* in a frame of somebody else's page */ } })();
/** This city was built behind another one. */ export const framed = link !== null;
let waits = framed;
/** Nobody has seen this city yet. */ export const waiting = (): boolean => waits;
/** Its visitor has come. */ export function shown(): void { waits = false; if (!link) return; link = null; delete (window.frameElement as { onward?: Link }).onward; /* a single object of the old city would keep all of it in memory, and through that the one before it */ }
/** The window that has the address and the whole screen. */
export const page = (): Window => (framed ? window.top! : window);
