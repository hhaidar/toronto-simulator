/**
 * Fingers on the picture. The stick has one fixed place at the bottom left, and whoever puts a finger on it or into the corner around it walks: the further it is pushed, the
 * faster, and past the rim one runs. Any other finger looks around at the same time; if there are several, only the one that came first turns the view, and when it is lifted the
 * next one goes on from where it is. Each keeps its job until it is lifted. What somebody plays with is noticed here too: a touch brings up what fingers need, a mouse or a key
 * puts it away again.
 */
import type { Fingers, Leap, Thumb } from '../ui/api.ts';
import { Gyroscope } from './gyro.ts';
import { buzz } from '../ui/phone.ts';

/** Shares of the radius of the rim: up to where the thumb rests, where one walks at full pace, back to where running stops, and how far from the middle a finger still gets hold of the stick. */
const REST = 0.14, PACE = 0.84, EASE = 0.86, HOLD = 1.8;
/** A thumb that lands this close to the middle means the middle, and what it was off by is forgotten while it moves this far (both shares of the radius): nobody takes a step by touching the stick. */ const NEAR = 0.55, FORGET = 1.2;
/** The first steps are slow: speed grows with this power of the push. Whoever pushes almost straight ahead walks straight: sideways counts for less below this share. */ const SOFT = 1.4, LEAN = 0.2;
/** A finger that comes down on a button first presses it; drawn further than this, in CSS pixels, it looks around. */ const SLIP = 10;
/** Counts of a mouse per CSS pixel while a finger moves slowly, and how many times more it can get in a flick: a slow finger aims, a quick one turns round. */
const AIM = 1.8, FLICK = 1.3;
/** Whoever has just used a key may put a finger on the picture without the buttons coming up, ms. */
const KEYS = 3000;
const between = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

export class Touch implements Fingers {
  readonly gyro = new Gyroscope();
  on = matchMedia('(pointer: coarse)').matches; looked = false; leap: Leap = 'jump';
  readonly thumb: Thumb = { on: false, x: 0, y: 0, tx: 0, ty: 0, r: 0, run: false };
  /** How far the stick is pushed, −1 to 1: to the right, and away from oneself. */ right = 0; ahead = 0; /** Pushed past the rim. */ rim = false;
  /** How far the picture was drawn along since somebody last looked, in counts of a mouse. */ lookX = 0; lookY = 0;
  private stick = -1; /** What the thumb was off the middle when it came down, and where that was. */ private offX = 0; private offY = 0; private downX = 0; private downY = 0;
  private keyAt = -Infinity; /** In the order in which they came down; the first one turns the view. */ private readonly eyes = new Map<number, { x: number; y: number; t: number; v: number; slip: number }>();

  /** `used`: a finger has been lifted, which is when a browser allows sound. */
  constructor(canvas: HTMLCanvasElement, used: () => void) {
    // answered in full: no emulated mouse, no magnifier, no swipe back to the last page
    const at = (name: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel', f: (t: globalThis.Touch, now: number) => void) => canvas.addEventListener(name, (e) => { if (e.cancelable) e.preventDefault(); for (const t of Array.from(e.changedTouches)) f(t, e.timeStamp); }, { passive: false });
    at('touchstart', (t, now) => this.down(t, now)); at('touchmove', (t, now) => this.move(t, now)); at('touchend', (t) => { this.lift(t.identifier); used(); }); at('touchcancel', (t) => this.lift(t.identifier));
    // buttons on the glass: a finger that is drawn away from one looks around as well
    const over = (name: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel', f: (t: globalThis.Touch, now: number) => void) => window.addEventListener(name, (e) => { if ((e.target as Element | null)?.closest?.('[data-look]')) for (const t of Array.from(e.changedTouches)) f(t, e.timeStamp); }, { passive: true });
    over('touchstart', (t, now) => this.look(t, now, SLIP)); over('touchmove', (t, now) => this.move(t, now)); for (const name of ['touchend', 'touchcancel'] as const) over(name, (t) => this.lift(t.identifier));
    // a finger whose end the browser has swallowed, in a gesture of the system for example, must not keep the others from looking
    window.addEventListener('touchstart', (e) => { const there = Array.from(e.touches, (t) => t.identifier); for (const id of [this.stick, ...this.eyes.keys()]) if (id >= 0 && !there.includes(id)) this.lift(id); }, { capture: true, passive: true });
    const all = () => { for (const id of [this.stick, ...this.eyes.keys()]) this.lift(id); }; window.addEventListener('blur', all); document.addEventListener('visibilitychange', all);
    // A held stick and look gestures still have coordinates from the old screen.
    matchMedia('(orientation: portrait)').addEventListener('change', all);
    for (const name of ['pointerdown', 'pointermove'] as const) window.addEventListener(name, (e) => { if (e.pointerType !== 'mouse') { if (name === 'pointerdown' && performance.now() - this.keyAt > KEYS) this.on = true; } else if (e.buttons || e.movementX || e.movementY) this.away(); }, { capture: true, passive: true });
    window.addEventListener('keydown', (e) => { if (e.repeat || !e.code || e.target instanceof HTMLInputElement || /^(Audio|Media|Volume|Browser|Launch|Power|Sleep|WakeUp)/.test(e.code)) return; this.keyAt = performance.now(); this.away(); }, true);
    document.addEventListener('gesturestart', (e) => e.preventDefault()); // two fingers on an iPhone would enlarge the page
  }
  /** A mouse, keys or a controller are in use. A finger that is on the glass at that moment is not taken away from anybody. */
  away(): void { if (this.on && this.stick < 0 && !this.eyes.size) { this.on = false; this.leap = 'jump'; } }

  /** Where the stick stands and how wide its rim is, in CSS pixels. The interface says so, because it knows the notch and the bars. Without a rim there is none, and every finger looks around. */
  home(x: number, y: number, r: number): void { const s = this.thumb; if (!r) this.lift(this.stick); s.x = x; s.y = y; s.r = r; if (!s.on) { s.tx = x; s.ty = y; } }
  private down(t: globalThis.Touch, now: number): void {
    const s = this.thumb, near = s.r * HOLD; if (this.stick >= 0 || t.clientX > s.x + near || t.clientY < s.y - near || !near) { this.look(t, now); return; }
    const x = t.clientX - s.x, y = t.clientY - s.y, near2 = Math.hypot(x, y) < s.r * NEAR; this.offX = near2 ? x : 0; this.offY = near2 ? y : 0; this.downX = t.clientX; this.downY = t.clientY; this.stick = t.identifier; s.on = true; this.push(t.clientX, t.clientY);
  }
  private look(t: globalThis.Touch, now: number, slip = 0): void { this.eyes.set(t.identifier, { x: t.clientX, y: t.clientY, t: now, v: 0, slip }); }
  private move(t: globalThis.Touch, now: number): void {
    if (t.identifier === this.stick) { this.push(t.clientX, t.clientY); return; }
    const f = this.eyes.get(t.identifier); if (!f) return; const dx = t.clientX - f.x, dy = t.clientY - f.y; if (f.slip) { if (Math.hypot(dx, dy) > f.slip) { f.slip = 0; f.x = t.clientX; f.y = t.clientY; f.t = now; } return; } const ms = between(now - f.t, 1, 50); f.x = t.clientX; f.y = t.clientY; f.t = now; for (const [id, g] of this.eyes) { if (id === t.identifier) break; if (!g.slip) return; } // one that came before it is looking
    f.v += (Math.hypot(dx, dy) / ms - f.v) * 0.5; const q = between((f.v - 0.35) / 1.3, 0, 1), k = AIM * (1 + FLICK * q * q * (3 - 2 * q)); this.lookX += dx * k; this.lookY += dy * k * 0.85; if (Math.abs(dx) + Math.abs(dy) > 1) this.looked = true;
  }
  private push(x: number, y: number): void {
    const s = this.thumb, left = between(1 - Math.hypot(x - this.downX, y - this.downY) / (s.r * FORGET), 0, 1); s.tx = x - this.offX * left; s.ty = y - this.offY * left;
    const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy), q = d / s.r, m = d ? between((q - REST) / (PACE - REST), 0, 1) ** SOFT / d : 0, lean = d ? Math.abs(dx) / d : 0;
    this.right = dx * m * (dy < 0 && lean < LEAN ? lean / LEAN : 1); this.ahead = -dy * m; this.rim = q > (this.rim ? EASE : 1);
  }
  private lift(id: number): void { this.eyes.delete(id); if (id === this.stick && id >= 0) { const s = this.thumb; this.stick = -1; s.on = this.rim = false; s.tx = s.x; s.ty = s.y; this.right = this.ahead = 0; this.running(false); } }
  /** Whether pushing past the rim makes one run: not backwards, not aside. The thumb covers the stick, so it is told. */
  running(on: boolean): void { if (on !== this.thumb.run) { this.thumb.run = on; if (on) buzz(9); } }
}
