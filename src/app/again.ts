/**
 * The graphics chip can go away under a page: a new driver, too many other pages. The city does not keep itself a second time in memory (`letGo` in render/gpu.ts),
 * so the page starts anew and puts its visitor back where they were, at the same hour and under the same sky. If that happens again within a quarter of an hour, it stays down and says so: after the third
 * such fault within a few minutes Chrome switches its graphics off, for every page and until it is started again, and that third one must not come from a page that nobody has asked to start.
 * The whole city in one piece asks the most of a chip. Where it has stopped one, the page comes back with the smaller map of that part of it, the one that phones get (`lighter`).
 */
import type { Mood, SeasonId, WeatherKind } from '../shared/env.ts';
import type { HudState, MoveMode, Place, Stand } from '../ui/api.ts';
import { page } from '../shared/behind.ts';
import { onOther } from '../shared/geo-ref.ts';
import { noteLighter } from '../shared/lighter.ts';
import { EAST, SHEETS, lighterWith, type Sheet } from '../shared/sheets.ts';
import { addressOf } from '../ui/areas.ts';
import { PLACES, type Spot } from './places.ts';
import type { Simulation } from './simulation.ts';
import type { HighSpot } from './tower.ts';

const KEY = 'to.again', /** ms */ SPAN = 900_000, TRIES = 1;
type Seat = HighSpot & Pick<Stand, 'car'>;
/** Where somebody was, and what was around them. */
export interface Visit { /** Missing: the map of that part of the city asks where to begin. */ spot?: Seat; mode: MoveMode; hour: number; day: number; date?: number; mood?: Mood; draw?: number; season: SeasonId; weather: WeatherKind; /** the weather changes by itself */ auto: boolean; /** what is not kept for good elsewhere */ clock?: number; muted?: boolean; gridlock?: boolean; rt?: HudState['rt']; /** From another part of the city, and the place there is chosen: in as soon as it stands. */ over?: true; /** How the car was moving: it rolls on. */ pace?: object }
interface Kept { /** When it has happened, ms. */ at: number[]; visit?: Visit; /** The visitor had left the page by themselves. */ left?: true; /** For the page with this address only. */ url?: string }

const read = (): Kept | null => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Kept | null; } catch { return null; /* private window */ } };
const keep = (k: Kept): boolean => { try { sessionStorage.setItem(KEY, JSON.stringify(k)); return true; } catch { return false; } };

/** A phone ends a page that needs too much memory, without a word, and then loads it once more. A page that was ended while it built the city has left this note behind. */
const NOTE = 'to.building';
/** Keep the last loading step in this tab only. Clear it on success, handled errors and normal navigation. */
export function building(stage: string | false): void { try { if (stage) sessionStorage.setItem(NOTE, stage); else sessionStorage.removeItem(NOTE); } catch { /* private window */ } }
/** The last attempt was cut off. Tells it once, so that the next one is made. */
export function cutOff(): string | null {
  try {
    const stage = sessionStorage.getItem(NOTE);
    building(false);
    return stage === '1' ? 'Starting the city' : stage;
  } catch { return null; }
}

/** Where pages of this tab were when somebody left them, by address and newest first: the way back leads through them. */
const LEFT = 'to.left'; interface Left { url: string; visit: Visit }
const lefts = (): Left[] => { try { return JSON.parse(sessionStorage.getItem(LEFT) ?? '[]') as Left[]; } catch { return []; } }, others = (): Left[] => lefts().filter((l) => l.url !== location.href);
const keepLefts = (l: Left[]): void => { try { sessionStorage.setItem(LEFT, JSON.stringify(l.slice(0, 12))); } catch { /* private window */ } };
const wayBack = (): boolean => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'back_forward';

/** Where the page was when the chip went, or when somebody left it and now comes back to it. Tells it once. */
export function comeBack(): Visit | null {
  const k = read(), left = wayBack() ? lefts().find((l) => l.url === location.href)?.visit : undefined; keepLefts(others()); if (!k?.visit || (k.url && k.url !== location.href)) return left ?? null;
  keep({ at: k.at }); return k.left || Date.now() - (k.at.at(-1) ?? 0) < SPAN ? k.visit : (left ?? null);
}

/** Heights only count for somebody who flies, or who is up in the CN Tower. */
const upThere = (sim: Simulation, p: Simulation['player']): Pick<HighSpot, 'y' | 'deck'> => { const z = sim.world?.tower?.zone; return { y: p.mode === 'fly' || z === 'top' ? p.y : undefined, deck: p.mode === 'walk' && (z === 'top' || z === 'cab') }; };
/** Where the visitor is right now. */
export const seen = (sim: Simulation): Visit => {
  const p = sim.player as Simulation['player'] | undefined, d = sim.director, spot: Seat = p ? { ...PLACES[0]!, x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch, ...upThere(sim, p), .../* a floor of the subway */ sim.deep?.() } : PLACES[0]!;
  const car = sim.drive?.ridden; if (car) spot.car = car;
  return { spot, mode: p && p.mode !== 'drive' ? p.mode : 'walk', hour: d.env.hour, day: d.env.day, date: d.env.date, mood: d.env.mood, draw: d.env.draw, season: d.env.season as SeasonId, weather: d.weather, auto: d.auto, clock: d.clockRate, muted: sim.state.muted, gridlock: sim.state.gridlock, rt: { ...sim.state.rt } };
};

/** To another part of the city: a new page, with the same hour, sky and settings. `spot`: where one arrives there; without it one is asked. `place`: the name of that spot, for the address. */
export function goOver(sim: Simulation, area: string, spot?: Seat, place = '', pace?: object): void {
  const url = addressOf(area, place); keep({ at: read()?.at ?? [], visit: { ...seen(sim), spot, mode: spot?.y !== undefined ? 'fly' : 'walk', over: spot && true, pace }, left: true, url }); page().location.assign(url);
}

/** Metres from the edge of a smaller map, and from the edge of what is modelled on it: nearer than that nobody is put down there. */ const RIM = 60, INSIDE = 15;
const stands = (s: Sheet, x: number, z: number): boolean => x > s.minX + RIM && x < s.maxX - RIM && z > s.minZ + RIM && z < s.maxZ - RIM && (!s.band || s.band.some(({ half, line }) => {
  for (let i = 2; i < line.length; i += 2) { const ax = line[i - 2]!, az = line[i - 1]!, dx = line[i]! - ax, dz = line[i + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < half - INSIDE) return true; } return false;
}));
/** The smaller map that has this place, and where it is on it; where none of them has it, the nearest of the well-known places. Null: this page does not show the whole city. */
export function lighter(spot?: Seat): { id: string; spot?: Seat } | null {
  if (!EAST) return null; if (!spot) return { id: lighterWith(new URLSearchParams(location.search).get('place') ?? '')?.id ?? SHEETS.downtown.id };
  const on = (q: Seat): { id: string; spot: Seat } | null => { for (const s of [SHEETS.downtown, SHEETS.queenspark, SHEETS.valley] as Sheet[]) { const [x, z] = onOther(q.x, q.z, s); if (stands(s, x, z)) return { id: s.id, spot: { ...q, x, z, .../* whoever was in a subway station there comes up to the street */ (s.id === SHEETS.downtown.id ? {} : { deck: undefined, level: undefined }) } }; } return null; };
  const far = (p: Spot): number => Math.hypot(p.x - spot.x, p.z - spot.z); let to = on(spot); if (!to) for (const p of [...PLACES].sort((a, b) => far(a) - far(b))) if ((to = on(p))) break; return to ?? { id: SHEETS.downtown.id };
}

/** Starts the page anew; false where that does not help. Whoever reloads it by hand then still comes back to where they were. */
export function startAnew(sim: Simulation): boolean {
  const now = Date.now(), at = (read()?.at ?? []).filter((t) => now - t < SPAN), once = at.length < TRIES, /* before anybody stands anywhere, the address still says where to go */ visit = sim.player ? seen(sim) : undefined, less = once ? lighter(visit?.spot) : null;
  const url = less ? addressOf(less.id, visit ? '' : new URLSearchParams(location.search).get('place') ?? '') : undefined; if (visit && less) visit.spot = less.spot;
  const kept = keep({ at: [...at, now], visit, url: once ? url : location.href });
  if (!once || !kept) return false; // (without a count it might never stop)
  if (url) { noteLighter(); page().location.assign(url); } else page().location.reload(); return true;
}

/**
 * Browsers keep a page they have left for the way back, up to six of them, and of each city 130 to 200 MB stay in memory although it has given away all it can reach. It is of no use: a city
 * without its graphics chip has to be built anew anyway. A kept page that is sent a message is thrown out, so every new city calls out once. (A lock, `unload` or `no-store` do not help.)
 * Cities open in other tabs hear it too and take no notice.
 */
let door: BroadcastChannel | undefined;
export function sendAway(): void { if (!('BroadcastChannel' in window)) return; door = new BroadcastChannel('to.page'); door.onmessage = () => {}; door.postMessage('a new city'); }

/** When the page goes: notes where the visitor was. A browser may keep it for the way back all the same, but by then it has given everything away (room.ts): whoever comes back gets a new one, where they were. */
export function untilThen(sim: Simulation): void {
  const visit = sim.state.ready ? seen(sim) : undefined; if (visit) keepLefts([{ url: location.href, visit }, ...others()]);
  window.addEventListener('pageshow', (e) => { if (!(e as PageTransitionEvent).persisted) return; document.body.style.visibility = 'hidden'; if (visit) keep({ at: read()?.at ?? [], visit, left: true }); location.reload(); }, { once: true });
}
