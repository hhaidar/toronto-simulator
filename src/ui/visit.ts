/** What this browser remembers of earlier visits. It never leaves the browser, and a private window simply forgets it. */
import type { HudState, Stand } from './api.ts';
import { waiting } from '../shared/behind.ts';
import { AREA } from './areas.ts';

export const recall = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
export const remember = (key: string, value: string): void => { try { localStorage.setItem(key, value); } catch { /* private window */ } };

const LAST = `to.last.${AREA.id}`, /** ms between two notes while walking */ EVERY = 20_000, /** Nobody walks higher than this but in the CN Tower, whose elevator counts as its top. */ HIGH = 20, /** Their eyes over their soles: how high the ground was is remembered too, or one would come back somewhere else on the parkway, on a terrace or under the Gardiner. */ EYE = 1.7;
/** Where the last walk ended. */
export function lastVisit(): Stand | null {
  try { const v = JSON.parse(recall(LAST) ?? 'null') as Partial<Stand> | null; if (v && [v.x, v.z, v.yaw].every(Number.isFinite)) return { x: v.x!, z: v.z!, yaw: v.yaw!, deck: v.deck === true ? true : undefined, level: Number.isFinite(v.level) ? v.level : undefined }; } catch { /* not ours */ } return null;
}
/**
 * Notes now and then where somebody stands, and once more when the page is put away. On foot only: nobody wants to begin in mid-air. To be called at once, and the walk is handed in when it
 * begins: a window calls its listeners in the order in which they came, and the one that empties the whole page when it goes (whenGone in room.ts) must not come first.
 */
export function keepVisit(signal: AbortSignal): (walk: HudState) => void {
  let s: HudState | null = null; const note = () => { if (waiting()) return; if (s?.mode === 'walk' || (s?.mode === 'drive' && s.y < 3)) remember(LAST, JSON.stringify({ x: +s.x.toFixed(2), z: +s.z.toFixed(2), yaw: +s.yaw.toFixed(3), deck: s.y > HIGH || undefined, level: s.mode === 'walk' && s.y < HIGH ? +(s.y - EYE + 0.1).toFixed(2) : undefined })); };
  const timer = setInterval(note, EVERY); signal.addEventListener('abort', () => clearInterval(timer)); window.addEventListener('pagehide', note, { signal }); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') note(); }, { signal });
  return (walk) => { s = walk; };
}
