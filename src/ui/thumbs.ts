/**
 * What fingers need on the glass, and only while fingers are used, each in a place that never changes: the stick at the bottom left, at the bottom right one button for what can be
 * done here, or two to rise and sink, and at the top left the way into everything else. As small as they can be read, light on dark glass so that snow and night are the same to
 * them; what a finger may hit is larger than what is drawn.
 */
import type { HoldKey, HudState, Leap, SimApi } from './api.ts';
import { el, Flag, svg, Txt } from './dom.ts';
import { ICON, MODE_ICON } from './icons.ts';
import { recall, remember } from './visit.ts';

export interface ThumbActions { /** Opens the panel, or closes whatever is open. */ menu(): void; shoot(): void }

const LEAP: Record<Leap, string> = { jump: 'Jump', climb: 'Climb up', down: 'Get down', lift: 'Elevator', car: 'Drive', bike: 'Ride', way: 'Go on' };
/** The first time on this device two words say what the two thumbs do. Each goes for good once that has been done, or after so many seconds on the picture. */ const LONG = 20;
/** The word on a button. */ const word = (t: string | Node): HTMLElement => el('span', 'th-cap', null, t);
const button = (cls: string, label: string, ...kids: Node[]): HTMLButtonElement => el('button', `th-key ${cls}`, { type: 'button', 'aria-label': label }, ...kids);

export class Thumbs {
  /** Under every other layer. */ readonly root: HTMLElement; /** Above them, because it also closes them. */ readonly menu: HTMLButtonElement;
  private readonly center = button('k-center', 'Recenter gyroscope', svg(ICON.recenter));
  private readonly ring = el('div', 'th-well'); private readonly knob = el('div', 'th-knob'); private readonly stick = el('div', 'th-stick', null, this.ring, this.knob);
  private readonly jump: HTMLButtonElement; /** The word under the arrow. */ private readonly does = new Txt(LEAP.jump); private readonly way = new Txt('Menu'); /** At the wheel, the button that otherwise lets one get out. */ private readonly leave = new Txt('Get out'); private readonly out: HTMLButtonElement; private readonly held = new Map<HoldKey, HTMLElement>();
  private readonly fStick: Flag; private readonly fRun: Flag; private readonly fOpen: Flag; private readonly tips: { flag: Flag; key: string; left: number }[];
  private x = 0; private y = 0; private r = 0; private dx = 0; private dy = 0; private mode = ''; private leap: Leap | '' = '';

  constructor(private readonly api: SimApi, act: ThumbActions) {
    const tap = (b: HTMLButtonElement, f: () => void) => { b.addEventListener('click', f); return b; };
    this.jump = this.hold(button('k-jump', LEAP.jump, svg(ICON.jump, 'i-jump'), svg(ICON.climb, 'i-climb'), svg(ICON.leap, 'i-down'), svg(ICON.lift, 'i-lift'), svg(ICON.car, 'i-car'), svg(ICON.bike, 'i-bike'), svg(ICON.out, 'i-way'), word(this.does.node)), 'Space');
    this.out = this.hold(button('k-word k-out', 'Get out', svg(ICON.out), word(this.leave.node)), 'Space');
    const walk = () => api.setMode('walk'), tip = (cls: string, t: string) => el('div', `th-tip ${cls}`, { 'aria-hidden': 'true' }, t);
    this.center.hidden = true;
    this.root = el('div', 'th-pad', null, this.stick, tap(this.center, () => api.state.touch.gyro.recenter()), tip('to-walk', 'Walk'), tip('to-look', 'Look around'),
      el('div', 'th-right for-walk', null, this.jump),
      el('div', 'th-right for-fly', null, tap(button('k-word k-land', 'Land', svg(MODE_ICON.walk), word('Land')), walk), this.hold(button('k-up', 'Up', svg(ICON.up), word('Up')), 'KeyE'), this.hold(button('k-down', 'Down', svg(ICON.down), word('Down')), 'KeyQ')),
      el('div', 'th-right for-drive', null, this.out, this.hold(button('k-horn', 'Horn', svg(ICON.horn), word('Horn')), 'KeyQ'), this.hold(button('k-view', 'Other view', svg(ICON.view), word('View')), 'KeyC')),
      el('div', 'th-mid for-tour', null, tap(button('k-word', 'Leave the tour', svg(MODE_ICON.walk), el('span', '', null, 'Leave the tour')), walk)),
      el('div', 'th-mid for-photo', null, tap(button('is-small', 'Leave photo mode', svg(ICON.close)), () => api.setPhoto(false)), tap(button('k-shoot', 'Take the picture', el('i')), () => act.shoot())));
    this.menu = tap(button('k-menu k-word', 'Menu', svg(ICON.menu, 'i-menu'), svg(ICON.close, 'i-close'), word(this.way.node)), () => act.menu());
    this.fStick = new Flag(this.stick, 'is-on'); this.fRun = new Flag(this.stick, 'is-run'); this.tips = ['walk', 'look'].map((k) => ({ flag: new Flag(this.root, `asks-${k}`), key: `to.tip.${k}`, left: recall(`to.tip.${k}`) === '1' || recall('to.walked') === '1' ? 0 : LONG }));
    for (const b of [this.jump, ...this.root.querySelectorAll('.k-up, .k-down, .k-horn, .k-view'), this.menu]) (b as HTMLElement).dataset.look = ''; // a finger that is drawn away from them looks around (touch.ts)
    this.fOpen = new Flag(this.menu, 'is-open');
    for (const b of [this.root, this.menu]) b.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** A button that is a key: it works from the moment it is touched until the finger is lifted, wherever that has gone meanwhile. */
  private hold(b: HTMLButtonElement, key: HoldKey): HTMLButtonElement {
    const up = () => { if (this.held.delete(key)) { this.api.hold(key, false); b.classList.remove('is-down'); } };
    b.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* already lifted */ } this.held.set(key, b); this.api.hold(key, true); b.classList.add('is-down'); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(n, up);
    b.addEventListener('click', (e) => { if (!e.detail) { this.api.hold(key, true); this.api.hold(key, false); } }); // a screen reader only clicks
    return b;
  }
  letGo(): void { for (const [key, b] of this.held) { this.api.hold(key, false); b.classList.remove('is-down'); } this.held.clear(); }

  /** Whether something lies over the street: then the button at the top closes it. */
  opened(on: boolean): void { if (this.fOpen.set(on)) { this.way.set(on ? 'Close' : 'Menu'); this.menu.setAttribute('aria-label', on ? 'Close' : 'Menu'); this.letGo(); } }

  /** The style sheet knows where the stick stands, beside the notch and above the bar of the phone; it is read here once the window has got its size. */
  place(): void { const b = this.stick.getBoundingClientRect(); this.x = b.left + b.width / 2; this.y = b.top + b.height / 2; this.r = b.width / 2; this.give(); }
  /** On the tour and while framing a picture there is no stick. */ private give(): void { this.api.state.touch.home(this.x, this.y, this.mode === 'tour' || this.mode === 'photo' ? 0 : this.r); }

  /** Only while fingers are in use. */
  frame(s: HudState, dt: number): void {
    const { thumb: t, leap, looked } = s.touch, mode = s.photo ? 'photo' : s.mode;
    const center = s.touch.gyro.status === 'on' && mode !== 'tour' && mode !== 'photo';
    if (this.center.hidden === center) this.center.hidden = !center;
    if (mode !== this.mode) { this.mode = mode; this.root.dataset.mode = mode; this.letGo(); this.give(); }
    if (leap !== this.leap) { this.leap = leap; this.jump.dataset.leap = leap; this.does.set(LEAP[leap]); this.jump.setAttribute('aria-label', LEAP[leap]); }
    if (mode === 'drive' && this.leave.set(s.prompt ? LEAP.way : 'Get out')) this.out.setAttribute('aria-label', s.prompt ? LEAP.way : 'Get out');
    this.fStick.set(t.on); this.fRun.set(t.run);
    // the knob follows the thumb as far as the rim
    let dx = t.tx - t.x, dy = t.ty - t.y; const d = Math.hypot(dx, dy), far = t.r * 1.06; if (d > far) { dx *= far / d; dy *= far / d; }
    if (dx !== this.dx || dy !== this.dy) { this.dx = dx; this.dy = dy; this.knob.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`; }
    for (const [i, p] of this.tips.entries()) if (p.left > 0) { const show = mode === 'walk' && !this.fOpen.value; if (show) p.left -= dt; if (i ? looked : d > t.r * 0.4) p.left = 0; if (p.left <= 0) remember(p.key, '1'); p.flag.set(show && p.left > 0); }
  }
}
