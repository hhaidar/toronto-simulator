/** The time of day: in digits, on a straight slider from midnight to midnight, and as four moments that are one click away. */
import type { SimApi } from './api.ts';
import { el, mark, Txt } from './dom.ts';
import { clockDigits, clockText, dateOf, meridiem, minuteOf } from './format.ts';
import { sunTimes, type SunTimes } from './solar.ts';

/** Hours that everybody expects, moved only as far as the sun of the season asks: a morning is light, a night is dark. */
const quarter = (h: number) => Math.round(h * 4) / 4;
const MOMENTS: readonly [string, (t: SunTimes) => number][] = [
  ['Morning', (t) => quarter(Math.max(8, t.rise + 1))], ['Noon', () => 12], ['Sunset', (t) => t.set], ['Night', (t) => quarter(Math.max(22.5, t.set + 1.7))],
];

export class TimeBar {
  readonly root: HTMLElement; readonly slider: HTMLInputElement;
  private readonly digits = new Txt(''); private readonly ap = new Txt(''); private readonly date = new Txt(''); private readonly moments: HTMLButtonElement[];
  private hours: number[] = []; private sun: SunTimes = { rise: 7, noon: 12, set: 17 }; private day = -1; private minute = -1; private held = false;

  constructor(private readonly api: SimApi) {
    const s = (this.slider = el('input', '', { type: 'range', min: 0, max: 1439, step: 1, 'aria-label': 'Time of day' }));
    s.addEventListener('input', () => { this.show(s.valueAsNumber); api.setHour(s.valueAsNumber / 60); }); // what the hand does counts, the city follows a frame later
    s.addEventListener('pointerdown', () => { this.held = true; }); for (const e of ['pointerup', 'pointercancel', 'blur']) s.addEventListener(e, () => { this.held = false; });
    this.moments = MOMENTS.map(([t], i) => { const b = el('button', '', { type: 'button', 'aria-pressed': 'false' }, t); b.addEventListener('click', () => api.setHour(this.hours[i]!)); return b; });
    const scale = el('div', 'th-ticks', { 'aria-hidden': 'true' }, ...['12 am', '6 am', 'Noon', '6 pm', '12 am'].map((t) => el('span', '', null, el('i', '', null, t))));
    this.root = el('div', 'th-when', { role: 'group', 'aria-label': 'Time' },
      el('div', 'th-clock', null, el('div', 'th-big', null, this.digits.node, el('sup', '', null, this.ap.node)), el('p', '', null, this.date.node)),
      el('div', 'th-hours', null, s, scale), el('div', 'th-seg th-moments', { role: 'group', 'aria-label': 'Go to' }, ...this.moments));
  }

  /** The sun of the day that is shown. */ get times(): SunTimes { return this.sun; }

  /** The page is only touched when the minute changes. */
  frame(hour: number, day: number): void {
    if (day !== this.day) {
      this.day = day; this.sun = sunTimes(day); this.date.set(dateOf(day)); this.hours = MOMENTS.map(([, f]) => f(this.sun)); this.minute = -1;
      this.moments.forEach((b, i) => { const t = clockText(minuteOf(this.hours[i]!)); b.title = t; b.setAttribute('aria-label', `${MOMENTS[i]![0]}, ${t}`); });
    }
    const m = minuteOf(hour); if (m === this.minute || this.held) return;
    if (this.slider.valueAsNumber !== m) this.slider.value = String(m); this.show(m);
  }

  private show(m: number): void {
    this.minute = m; this.digits.set(clockDigits(m)); this.ap.set(meridiem(m)); this.slider.style.setProperty('--v', `${((m / 1439) * 100).toFixed(2)}%`); this.slider.setAttribute('aria-valuetext', clockText(m));
    this.moments.forEach((b, i) => mark(b, 'aria-pressed', Math.abs(m / 60 - this.hours[i]!) < 0.2));
  }

  /** Where the round handle stands, for whoever goes up and down through the panel with the arrow keys. */
  get x(): number { const r = this.slider.getBoundingClientRect(); return r.left + (r.width * this.slider.valueAsNumber) / 1439; }

  /** Keys for the slider: ten minutes a step, one with Shift, an hour with Page up and down. Past midnight the day begins again. Returns true when used. */
  key(e: Pick<KeyboardEvent, 'key' | 'shiftKey'>): boolean {
    const h = this.api.state.env.hour, step = e.shiftKey ? 1 / 60 : 1 / 6, k = e.key;
    const v = k === 'ArrowLeft' ? h - step : k === 'ArrowRight' ? h + step : k === 'PageDown' ? h - 1 : k === 'PageUp' ? h + 1 : k === 'Home' ? 0 : k === 'End' ? 23.99 : null;
    if (v === null) return false; this.api.setHour((v + 24) % 24); return true;
  }
}
