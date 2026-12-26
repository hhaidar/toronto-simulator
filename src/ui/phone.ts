/** What a phone or a tablet offers besides the picture. All of it is a bonus: whatever a browser does not have or refuses is left out without a word. */

import { page } from '../shared/behind.ts';
import { DEVICE } from '../shared/device.ts';

/** A tick under the thumb, for something the eye may miss. Not on an iPhone, which keeps this to itself. */
export const buzz = (ms: number): void => { try { navigator.vibrate?.(ms); } catch { /* not allowed */ } };

/** Holds the picture sideways on a phone, however it is turned. Browsers allow that only in full screen or from the home screen, and an iPhone never does; then the page asks for it (turn.ts). */
export function sideways(): void { if (DEVICE !== 'phone') return; try { void (screen.orientation as { lock?: (to: string) => Promise<void> }).lock?.('landscape').catch(() => { /* not allowed */ }); } catch { /* not here */ } }

/** The page without the bars of the browser. An iPhone only gives that to a page on its home screen. */
export const full = {
  get can(): boolean { return page().document.fullscreenEnabled === true; },
  get on(): boolean { return !!page().document.fullscreenElement; },
  /** Only works while a touch is being answered. */
  set(on: boolean): void { try { if (on !== full.on && (!on || navigator.userActivation?.isActive !== false /* (who has just come over from another part of the city has not touched this page yet) */)) void (on ? page().document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(sideways) : page().document.exitFullscreen()).catch(() => { /* refused */ }); } catch { /* not here */ } },
};
/** On an iPad a finger drawn downwards leaves the full screen, and that is how one looks up at a tower. There it is only a switch in the panel. */
export const fullAtOnce = (): boolean => full.can && !/apple/i.test(navigator.vendor);

/** Keeps the screen on while somebody plays, and lets the device sleep once nobody has touched it for ten minutes. A controller is no touch: whoever reads it calls what is returned. */
export function stayAwake(signal: AbortSignal): () => void {
  if (!('wakeLock' in navigator)) return () => {};
  const REST = 600_000; let lock: WakeLockSentinel | null = null, asking = false, last = performance.now();
  const see = () => {
    const want = document.visibilityState === 'visible' && !signal.aborted && performance.now() - last < REST; if (!want) { void lock?.release().catch(() => {}); lock = null; return; }
    if (lock || asking) return; asking = true; // the browser lets go of it by itself whenever the page is out of sight
    navigator.wakeLock.request('screen').then((l) => { lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); }, () => { /* battery low */ }).finally(() => { asking = false; });
  };
  const used = () => { last = performance.now(); if (!lock) see(); };
  for (const e of ['pointerdown', 'keydown'] as const) window.addEventListener(e, used, { capture: true, passive: true, signal });
  document.addEventListener('visibilitychange', see, { signal }); const timer = setInterval(see, 30_000); signal.addEventListener('abort', () => { clearInterval(timer); see(); }); see(); return used;
}

interface Watcher extends EventTarget { destroy(): void }
/**
 * The way back on Android is a swipe from the edge of the screen, right where the left thumb walks. It would leave the page and lose the city, so it is answered here:
 * `answer` closes what is open, or says that once more really leaves. The browser asks for a touch in between, so nobody can be kept in.
 */
export function answerBack(wanted: () => boolean, answer: () => void, signal: AbortSignal): void {
  const W = (window as { CloseWatcher?: new () => Watcher }).CloseWatcher; if (!W) return; let watch: Watcher | null = null;
  window.addEventListener('pointerup', (e) => { if (watch || e.pointerType !== 'touch' || !wanted()) return; try { watch = new W(); watch.addEventListener('close', () => { watch = null; answer(); }); } catch { /* not now */ } }, { capture: true, passive: true, signal });
  signal.addEventListener('abort', () => watch?.destroy());
}
