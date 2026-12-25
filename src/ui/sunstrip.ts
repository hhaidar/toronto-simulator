/**
 * The day, drawn to scale. The top edge of the band is the horizon: above it, over the live world, runs the sun's real arc for
 * today; the strip below is the same day as light, from midnight to midnight. Drag the sun, or use the arrow keys.
 */
import { smoothstep } from '../shared/env.ts';
import type { SimApi } from './api.ts';
import { el, Flag, svg, Txt } from './dom.ts';
import { clockText, minuteOf } from './format.ts';
import { ICON } from './icons.ts';
import { sunElevation, sunTimes, type SunTimes } from './solar.ts';

type C3 = readonly [number, number, number];
/** Light on the strip by sun elevation in degrees. */
const RAMP: readonly (readonly [number, C3])[] = [
  [-14, [9, 24, 54]], [-8, [24, 52, 104]], [-3.5, [104, 104, 140]], [-0.8, [226, 142, 88]], [3, [246, 196, 112]], [9, [248, 224, 158]], [22, [248, 236, 200]], [70, [249, 242, 220]],
];
function light(e: number): C3 {
  if (e <= RAMP[0]![0]) return RAMP[0]![1];
  for (let i = 1; i < RAMP.length; i++) { const [b, cb] = RAMP[i]!, [a, ca] = RAMP[i - 1]!; if (e <= b) { const t = (e - a) / (b - a); return [ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, ca[2] + (cb[2] - ca[2]) * t]; } }
  return RAMP[RAMP.length - 1]![1];
}
const f1 = (v: number) => v.toFixed(1);

export class SunStrip {
  readonly root: HTMLElement;
  /** The focusable control. */ readonly slider: HTMLElement;
  private readonly canvas = el('canvas', 'th-day');
  private readonly arc = svg('<svg><defs><clipPath id="th-past"><rect x="0" y="-600" width="0" height="640"/></clipPath></defs><path class="th-arc-under"/><path class="th-arc-line"/><g clip-path="url(#th-past)"><path class="th-arc-past"/></g></svg>', 'th-arc');
  private readonly past = this.arc.querySelector('rect')!;
  private readonly handle: HTMLElement;
  private readonly moonDark: SVGPathElement;
  private readonly tip = el('div', 'th-tip');
  private readonly tipText = new Txt('');
  private readonly riseText = new Txt(''); private readonly setText = new Txt('');
  private readonly rise: HTMLButtonElement; private readonly fall: HTMLButtonElement;
  private readonly isMoon: Flag;
  private w = 0; private em = 15; private dpr = 1; private k = 2; private pad = 18;
  private day = -1; private times: SunTimes = { rise: 7, noon: 12, set: 17 };
  private shownX = NaN; private shownMinute = -1; private phase = -1; private dragging = false;

  constructor(private readonly api: SimApi) {
    const disc = svg('<svg viewBox="-16 -16 32 32"><g class="th-disc-sun"><circle r="10.5"/><path d="M0 -15.2V-13M0 15.2V13M-15.2 0H-13M15.2 0H13M-10.75 -10.75L-9.2 -9.2M10.75 10.75L9.2 9.2M-10.75 10.75L-9.2 9.2M10.75 -10.75L9.2 -9.2"/></g><g class="th-disc-moon"><circle r="10.5"/><path/></g></svg>');
    this.moonDark = disc.querySelector('.th-disc-moon path')!;
    this.tip.append(this.tipText.node);
    this.handle = el('div', 'th-handle', null, disc, this.tip);
    this.isMoon = new Flag(this.handle, 'is-moon');
    this.rise = el('button', 'th-rise', { type: 'button', 'aria-label': 'Go to sunrise' }, this.riseText.node, svg(ICON.rise));
    this.fall = el('button', 'th-rise', { type: 'button', 'aria-label': 'Go to sunset' }, svg(ICON.set), this.setText.node);
    this.rise.addEventListener('click', () => api.setHour(this.times.rise)); this.fall.addEventListener('click', () => api.setHour(this.times.set));
    this.slider = el('div', 'th-daybar', { role: 'slider', tabindex: 0, 'aria-label': 'Time of day', 'aria-valuemin': 0, 'aria-valuemax': 1439, 'aria-valuenow': 0 }, this.arc, this.canvas, this.handle);
    this.root = el('div', 'th-strip th-sun', null, this.slider, this.rise, this.fall);
    this.listen();
  }

  private x(hour: number): number { return this.pad + (hour / 24) * (this.w - this.pad * 2); }

  /** `edge` = what a notch may cover at the sides. */
  resize(w: number, em: number, dpr: number, edge = 0): void { this.w = w; this.em = em; this.dpr = dpr; this.pad = Math.max(em * 1.3, edge); this.k = Math.min(2, w / 780) * (em / 15); this.day = -1; }

  /** Hours only change position once a pixel is crossed, so holding the panel open costs nothing. */
  frame(hour: number, day: number, moonPhase: number): void {
    if (!this.w) return;
    if (day !== this.day) this.drawDay(day);
    const X = this.x(hour);
    if (Math.abs(X - this.shownX) > 0.25 || this.shownX !== this.shownX) {
      this.shownX = X;
      const e = sunElevation(day, hour), sink = this.em * 0.95; // the sun goes down into the strip, then the moon comes up out of it
      const Y = e > 0 ? -e * this.k : e > -3 ? (sink * -e) / 3 : sink + (-this.em * 1.3 - sink) * smoothstep(-3, -9, e);
      this.handle.style.transform = `translate(${f1(X)}px,${f1(Y)}px)`;
      this.isMoon.set(e < -3);
      this.past.setAttribute('width', f1(X));
      if (Math.abs(moonPhase - this.phase) > 0.01) { this.phase = moonPhase; this.moonDark.setAttribute('d', moonShade(moonPhase, 10.5)); }
    }
    const m = minuteOf(hour);
    if (m !== this.shownMinute) {
      this.shownMinute = m;
      const e = Math.round(sunElevation(day, hour)), t = clockText(m);
      this.tipText.set(t);
      this.slider.setAttribute('aria-valuenow', String(m));
      this.slider.setAttribute('aria-valuetext', `${t}, sun ${e >= 0 ? `${e} degrees up` : 'below the horizon'}. Sunrise ${this.riseText.value}, sunset ${this.setText.value}.`);
    }
  }

  private drawDay(day: number): void {
    this.day = day; this.shownX = NaN; this.shownMinute = -1;
    const { w, em, dpr } = this, h = em * 1.9, t = (this.times = sunTimes(day)), c = this.canvas, g = c.getContext('2d')!;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.style.width = `${w}px`; c.style.height = `${h}px`;
    const span = w - this.pad * 2, hourAt = (x: number) => ((x - this.pad) / span) * 24;
    for (let i = 0; i < c.width; i++) { const [r, gg, b] = light(sunElevation(day, hourAt((i + 0.5) / dpr))); g.fillStyle = `rgb(${r | 0},${gg | 0},${b | 0})`; g.fillRect(i, 0, 1, c.height); }
    g.scale(dpr, dpr); g.font = `600 ${em * 0.8}px "TO Sign",system-ui`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineWidth = 1.25;
    const xr = this.x(t.rise), xs = this.x(t.set), tight = w < em * 33, near = em * 1.7, far = em * (tight ? 5.2 : 7.6), moment = (h: number) => (tight ? clockText(minuteOf(h)).replace(/\s*[ap]m$/, '') : clockText(minuteOf(h))); // sunrise and sunset are written on the night side of their moment; on a phone held upright a night in June leaves room for little
    for (let i = 0; i <= 24; i++) {
      const X = this.x(i), dark = sunElevation(day, i) < -2.5, big = i % 3 === 0;
      g.strokeStyle = g.fillStyle = dark ? '#F4F1E8' : '#16191C';
      g.globalAlpha = big ? 0.9 : 0.5; g.beginPath(); g.moveTo(Math.round(X) + 0.5, 0); g.lineTo(Math.round(X) + 0.5, h * (big ? 0.24 : 0.15)); g.stroke();
      if (big && i > 0 && i < 24 && (X < xr - far || X > xr + near) && (X < xs - near || X > xs + far)) { g.globalAlpha = 1; g.fillText(i === 12 ? 'Noon' : `${((i + 11) % 12) + 1} ${i < 12 ? 'am' : 'pm'}`, X, h * 0.6 + em * 0.28); }
    }
    g.globalAlpha = 1;
    this.riseText.set(moment(t.rise)); this.setText.set(moment(t.set));
    this.rise.style.transform = `translate(${f1(xr)}px) translate(-100%)`; this.fall.style.transform = `translate(${f1(xs)}px)`;
    let d = '';
    for (let i = 0; i <= 96; i++) { const q = t.rise + ((t.set - t.rise) * i) / 96; d += `${i ? 'L' : 'M'}${f1(this.x(q))} ${f1(-Math.max(0, sunElevation(day, q)) * this.k)}`; }
    for (const p of this.arc.querySelectorAll('[class^="th-arc"]')) p.setAttribute('d', d);
  }

  private listen(): void {
    const s = this.slider;
    const to = (e: PointerEvent) => { const r = this.root.getBoundingClientRect(); this.api.setHour(Math.max(0, Math.min(23.999, ((e.clientX - r.left - this.pad) / (this.w - this.pad * 2)) * 24))); };
    s.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); s.focus({ preventScroll: true }); s.setPointerCapture(e.pointerId); this.dragging = true; this.root.classList.add('is-dragging'); to(e); });
    s.addEventListener('pointermove', (e) => { if (this.dragging) to(e); });
    const up = () => { this.dragging = false; this.root.classList.remove('is-dragging'); };
    s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
  }

  /** Keys for the focused slider. Returns true when used. */
  key(e: KeyboardEvent): boolean {
    const h = this.api.state.env.hour, step = e.shiftKey ? 1 / 60 : 1 / 6;
    let v: number;
    if (e.key === 'ArrowLeft') v = h - step; else if (e.key === 'ArrowRight') v = h + step;
    else if (e.key === 'PageDown') v = h - 1; else if (e.key === 'PageUp') v = h + 1;
    else if (e.key === 'Home') v = 0; else if (e.key === 'End') v = 23.99; else return false;
    this.api.setHour(((v % 24) + 24) % 24);
    return true;
  }
}

/** The unlit part of the moon. Phase 0 new, 0.5 full; waxing is lit on the right, as seen from Toronto. */
function moonShade(phase: number, r: number): string {
  const p = ((phase % 1) + 1) % 1, wax = p < 0.5, k = Math.cos(p * 2 * Math.PI); // k: 1 new, -1 full
  const rx = Math.abs(k) * r, dark = wax ? 0 : 1; // dark limb on the left while waxing
  return `M0 ${-r}A${r} ${r} 0 0 ${dark} 0 ${r}A${rx.toFixed(2)} ${r} 0 0 ${(k > 0) === wax ? 0 : 1} 0 ${-r}z`;
}
