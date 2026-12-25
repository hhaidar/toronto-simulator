/**
 * What stands there while the city is being built: a few scenes of the city that pass softly into each other over the whole screen, what the keys, the fingers or the controller do, and
 * one thin line that grows. Nothing else. It is the first thing of all; when the city stands, the page with the map comes up in its place, or the walk begins where the address says.
 *
 * The page is busy for seconds at a time, so whatever moves here is handed to the browser once and needs no program after that. One step follows the other, so that the city never waits:
 * 1. a tiny blurred picture that lies in the page itself (--haze in index.html), 2. the first scene as a picture, 3. six pictures that take turns, once the map is here, 4. the film of the
 * same scenes (tools/loading-film.ts), once most files of the city are here. On a slow line, and where a browser plays no films, it stays with the pictures.
 */
import { at } from '../shared/at.ts';
import { el, Flag, reducedMotion, svg } from './dom.ts';
import { ICON } from './icons.ts';
import { cap, type Cap } from './padhands.ts';
import { lastVisit } from './visit.ts';

const INSIDE = 'to.inside';

type Pair = [Node[], string];
const key = (k: string): Node => el('kbd', '', null, k), icon = (i: string): Node => svg(i), caps = (...c: Cap[]): Node[] => c.map(cap);
/** The few things one needs in the first minutes; the whole list stands behind the button Controls. */
const LISTS = (): [cls: string, Pair[]][] => [
  ['l-keys', [[['W', 'A', 'S', 'D'].map(key), 'Walk'], [[key('Mouse')], 'Look'], [[key('Shift')], 'Run'], [[key('Space')], 'Jump'], [[key('F')], 'Fly'], [[key('M')], 'Map'], [[key('Tab')], 'Menu']]],
  ['l-touch', [[[icon(ICON.stick)], 'Left thumb walks'], [[icon(ICON.look)], 'Right thumb looks'], [[icon(ICON.jump)], 'Jump'], [[icon(ICON.menu)], 'Menu']]],
  ['l-pad', [[caps('ls'), 'Walk'], [caps('rs'), 'Look'], [caps('r2'), 'Run'], [caps('south'), 'Jump'], [caps('north'), 'Fly'], [caps('map'), 'Map'], [caps('start'), 'Menu']]],
];
/** Whether this page was loaded once more while somebody was walking in the city: then it goes straight back in. With an argument: notes that somebody is inside, or is not. */
export function inTheMiddle(now?: boolean): boolean {
  try { if (now !== undefined) { if (now) sessionStorage.setItem(INSIDE, '1'); else sessionStorage.removeItem(INSIDE); return now; } const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined; return nav?.type === 'reload' && sessionStorage.getItem(INSIDE) === '1' && !!lastVisit(); } catch { return false; /* private window */ }
}
/** As many scenes as tools/loading-film.ts has, seconds from one to the next, and how long two of them lie over each other. */ const SCENES = 6, EVERY = 5.3, SOFT = 1.1;
/** So much stands when the pictures of the walls are here, the bulk of all files (see World.build). */ const MOST = 0.62;
/** Below this the film would make somebody wait longer for the city, megabits a second. */ const FAIR = 60;
/** How fast the line is, judged by the two large files of the map that have just come over it. What the browser still had says nothing, and then it usually still has the film as well. */
function line(): number {
  const l = (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter((e) => /\/(streets|buildings)[.\w]*\.json$/.test(e.name) && e.transferSize > 0); if (!l.length) return Infinity;
  return (l.reduce((n, e) => n + e.encodedBodySize, 0) * 8) / 1e3 / Math.max(1, Math.max(...l.map((e) => e.responseEnd)) - Math.min(...l.map((e) => e.responseStart)));
}
/** Somebody has asked their browser to load less. */ const sparing = (): boolean => !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

export class Loading {
  readonly root: HTMLElement; private readonly line: HTMLElement; private readonly shown: Flag; private film: HTMLVideoElement | null = null; private turns: HTMLElement | null = null; private decided = false; private readonly still: HTMLImageElement; private p = -1; private readonly born = performance.now(); open = false;
  /** `files` = the map is here. `back` = somebody pressed Esc. */
  constructor(private readonly files: Promise<unknown>, private readonly back: () => void) {
    this.still = el('img', 'th-scene', { alt: '', 'aria-hidden': 'true', draggable: 'false' }); this.line = el('div', 'th-thin', { role: 'progressbar', 'aria-label': 'Building the city', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0 }, el('i'));
    this.root = el('section', 'th-loading', { 'aria-label': 'The city is being built', tabindex: -1 }, this.still, ...LISTS().map(([cls, l]) => el('dl', `th-how ${cls}`, null, ...l.map(([k, t]) => el('div', '', null, el('dt', '', null, ...k), el('dd', '', null, t))))), this.line); this.shown = new Flag(this.root, 'is-open'); this.root.inert = true;
  }
  private get cut(): string { return innerHeight > innerWidth ? 'tall' : 'wide'; }

  show(on: boolean): void {
    if (on === this.open) return; this.open = on; if (on && performance.now() - this.born < 200) { this.root.style.transition = 'none'; setTimeout(() => this.root.style.removeProperty('transition'), 60); } /* the first thing of all: there is nothing to fade from */ this.shown.set(on); this.root.inert = !on; if (!on) { this.rest(); return; } this.root.focus({ preventScroll: true });
    if (!this.still.src) this.still.src = at(`/assets/loading/${this.cut}.avif`); if (!reducedMotion() && !sparing()) void this.files.then(() => this.pictures(), () => {});
  }
  /** The same scenes as a film, in the place of the pictures and at the same moment: what stood still begins to move. */
  private roll(): void {
    if (this.decided || !this.turns?.isConnected) return; this.decided = true; if (line() < FAIR) return; const v = this.film = el('video', 'th-scene', { playsinline: '', loop: '', 'aria-hidden': 'true', disablepictureinpicture: '' }), now = (): number => (Number(this.turns?.getElementsByTagName('img')[0]?.getAnimations()[0]?.currentTime ?? 0) / 1000) % (SCENES * EVERY);
    v.muted = v.autoplay = true; v.addEventListener('loadedmetadata', () => { v.currentTime = now(); }, { once: true }); v.addEventListener('playing', () => { v.classList.add('is-there'); setTimeout(() => { if (this.film === v) { this.turns?.remove(); this.turns = null; } }, 1200); }, { once: true });
    v.src = at(`/assets/loading/${this.cut}.mp4`); this.turns.after(v); void v.play().catch(() => v.remove()); // a phone that saves its battery plays nothing: then the pictures stay
  }
  /** The scenes as pictures that take turns. The last one is the first again, so that it can begin anew unseen. Every movement is given to the browser once and needs nobody after that. */
  private async pictures(): Promise<void> {
    if (!this.open || this.turns || this.film) return; const cut = this.cut, l = Array.from({ length: SCENES + 1 }, (_, k) => el('img', 'th-scene', { alt: '', decoding: 'async', draggable: 'false', fetchpriority: 'low', src: at(`/assets/loading/${cut}${k % SCENES ? `-${(k % SCENES) + 1}` : ''}.avif`) })), box = this.turns = el('div', 'th-turns', { 'aria-hidden': 'true' }, ...l);
    try { await Promise.all(l.map((i) => i.decode())); } catch { /* one of them did not come: the first picture stays */ if (this.turns === box) this.turns = null; return; } if (!this.open || this.turns !== box) return;
    const all = SCENES * EVERY, head = SOFT / (EVERY + SOFT), size = (k: number, p: number) => `scale(${(1 + 0.07 * (k % 2 ? 1 - p : p)).toFixed(4)})`;
    l.forEach((i, k) => { const from = k * EVERY - SOFT, till = (k + 1) * EVERY, f: [number, number, number][] = k ? [[0, 0, 0], [from, 0, 0], [from + SOFT, 1, head]] : [[0, 1, head]]; if (k < SCENES) f.push([till, 1, 1], [Math.min(all, till + 0.01), k === SCENES - 1 ? 1 : 0, 1], [all, k === SCENES - 1 ? 1 : 0, 1]); i.animate(f.map(([t, opacity, p]) => ({ offset: Math.min(1, t / all), opacity, transform: size(k, p) })), { duration: all * 1000, iterations: Infinity }); });
    this.still.after(box); box.getBoundingClientRect(); box.classList.add('is-there'); this.root.classList.add('has-film');
  }
  /** Gives the film away once it can no longer be seen: a phone needs its memory for the city. */
  private rest(): void { setTimeout(() => { if (this.open) return; this.turns?.remove(); this.turns = null; const v = this.film; this.film = null; if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } }, 900); }
  progress(p: number): void { if (this.open && p >= MOST) this.roll(); if (!this.open || (Math.abs(p - this.p) < 0.004 && p < 1)) return; this.p = p; (this.line.firstElementChild as HTMLElement).style.transform = `scaleX(${p.toFixed(3)})`; this.line.setAttribute('aria-valuenow', String(Math.floor(p * 100))); }
  /** Esc: back to the map, to choose another place. */ key(e: { key: string }): boolean { if (!this.open || e.key !== 'Escape') return false; this.back(); return true; }
}
