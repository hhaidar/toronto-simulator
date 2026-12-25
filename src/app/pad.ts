/**
 * A game controller: DualSense, DualShock, Xbox, Switch Pro and whatever else the browser reports. Read once per frame; the sticks walk and look, the buttons do what
 * keys do, and the motors answer a landing or the hum of a lift. Which device somebody plays with is noticed here: a button or a stick takes over from
 * mouse, keys and fingers, and each of those takes over again. While a menu lies over the street, everything belongs to the menu (src/ui/padhands.ts).
 */
import type { PadButton, PadKind, Pads } from '../ui/api.ts';

/** The order of the standard layout of the browsers. */
const STANDARD: readonly PadButton[] = ['south', 'east', 'west', 'north', 'l1', 'r1', 'l2', 'r2', 'back', 'start', 'l3', 'r3', 'up', 'down', 'left', 'right', 'home', 'touch'];
/** A PlayStation controller that the browser passes on as it is: other places for the buttons, the triggers and the cross. */
const SONY: readonly PadButton[] = ['west', 'south', 'east', 'north', 'l1', 'r1', 'l2', 'r2', 'back', 'start', 'l3', 'r3', 'home', 'touch'];
const DIRECTIONS = ['up', 'down', 'left', 'right'] as const;
/** Share of the way that a stick at rest may be off, and from where on it counts as pushed all the way. */
const REST = 0.13, FULL = 0.94;
/** Turning, radians a second: as far as a stick goes, and what comes on top once it has been held at the rim. Up and down is slower. */
const TURN = 2.5, MORE = 1.7, TILT = 0.62;
/** A direction held in a menu: seconds until it repeats, between repeats, and once it has gone on for a while. */
const FIRST = 0.36, NEXT = 0.115, SOON = 0.04, LONG = 1.3;
const between = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Which symbols are on its buttons, by what it calls itself. */
export function kindOf(id: string): PadKind {
  if (/xbox|x-?box|xinput|045e/i.test(id)) return 'xbox';
  if (/054c|sony|dual ?sense|dual ?shock|playstation|^wireless controller/i.test(id)) return 'playstation';
  return /057e|nintendo|switch|joy-?con|pro controller/i.test(id) ? 'nintendo' : 'xbox';
}

export class Pad implements Pads {
  on = false; there = false; kind: PadKind = 'xbox'; wide = false; menu = false; seen = true; shake = true; flip = false;
  /** Walking, −1 to 1: to the right, and away from oneself. */ right = 0; ahead = 0; /** Right trigger less the left one: up and down while flying, and pulled on foot it runs. */ climb = 0; /** The left stick was clicked, or the left shoulder is down. */ run = false;
  /** Turning, radians a second. */ yaw = 0; pitch = 0;
  readonly left = { x: 0, y: 0 }; readonly eye = { x: 0, y: 0 };
  /** Buttons that went down since the last frame, and directions that repeat. */ readonly fresh: PadButton[] = [];
  /** Buttons that were let go of. */ readonly freed: PadButton[] = [];
  private readonly held = new Map<PadButton, number>(); private readonly now = new Map<PadButton, number>(); private index = -1; private at = 0; private rim = 0; private sprint = false; private away = 0;
  private way: PadButton | null = null; private wayFor = 0; private wayNext = 0; private motor = 0; /** Whether the sticks have come to rest since a menu opened: whoever walks and opens the map does not want to push it away. */ private armed = true; private lay = false;
  /** `taken`: a controller has just taken over. */
  constructor(private readonly taken: () => void) {
    this.shake = this.recall('to.pad.shake') !== '0'; this.flip = this.recall('to.pad.flip') === '1';
    const off = () => { this.on = false; }, o = { capture: true, passive: true } as const;
    window.addEventListener('pointerdown', off, o); window.addEventListener('keydown', (e) => { if (e.isTrusted) off(); }, o);
    // a mouse on a table that shakes does not count, one that is moved does
    window.addEventListener('pointermove', (e) => { if (!this.on || e.pointerType !== 'mouse') return; this.away += Math.abs(e.movementX) + Math.abs(e.movementY); if (this.away > 40) off(); }, o);
    window.addEventListener('blur', () => this.rest());
  }

  /** How far a button is down, 0 to 1. */
  down(b: PadButton): number { return this.now.get(b) ?? 0; }
  set(what: 'shake' | 'flip', on: boolean): void { this[what] = on; try { localStorage.setItem(`to.pad.${what}`, on ? '1' : '0'); } catch { /* private window */ } if (what === 'shake' && on) this.rumble(0.5, 0.5, 160); }
  private recall(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } }

  /** Once per frame: by the city, or by the start screen as long as there is no city. */
  poll(): void {
    const t = performance.now(), dt = this.at ? Math.min(0.1, (t - this.at) / 1000) : 0; this.at = t; this.seen = false; this.fresh.length = this.freed.length = 0; this.away *= Math.exp(-dt * 3);
    if (!document.hasFocus()) { this.rest(); return; } const all = navigator.getGamepads?.() ?? []; let g = all.find((p) => p?.connected && p.index === this.index) ?? null;
    if (!g || !busy(g)) { const other = all.find((p) => p?.connected && p.index !== this.index && busy(p)); if (other) { g = other; this.index = g.index; this.kind = kindOf(g.id); this.held.clear(); this.sprint = false; } } // the one that is being used, of several
    if (!g) { this.there = this.on = false; this.index = -1; this.rest(); return; }
    this.there = true; this.read(g); if (this.menu !== this.lay) { this.lay = this.menu; this.armed = false; }
    if (!this.armed) { const { left: l, eye: e } = this; if (Math.hypot(l.x, l.y) < 0.2 && Math.hypot(e.x, e.y) < 0.2) this.armed = true; else if (this.menu) l.x = l.y = e.x = e.y = 0; }
    for (const [b, v] of this.now) { const was = (this.held.get(b) ?? 0) > 0.5, is = v > (was ? 0.3 : 0.5); if (is && !was) this.fresh.push(b); else if (!is && was) this.freed.push(b); this.held.set(b, is ? 1 : 0); }
    const pushed = Math.max(Math.hypot(this.left.x, this.left.y), Math.hypot(this.eye.x, this.eye.y)); if (!this.on && (this.fresh.length || pushed > 0.45)) { this.on = true; this.away = 0; this.taken(); }
    if (!this.on) { this.still(); return; } this.repeat(dt); this.steer(dt);
  }

  private read(g: Gamepad): void {
    const n = this.now, B = g.buttons, A = g.axes, raw = g.mapping !== 'standard' && this.kind === 'playstation' && A.length > 5, names = raw ? SONY : STANDARD; n.clear(); this.wide = B.length > (raw ? 13 : 17);
    for (let i = 0; i < names.length && i < B.length; i++) n.set(names[i]!, B[i]!.pressed ? Math.max(0.6, B[i]!.value) : B[i]!.value);
    if (raw) { // the triggers rest at −1, and the cross is an axis that goes round in sevenths, beyond 1 at rest
      n.set('l2', (A[3]! + 1) / 2); n.set('r2', (A[4]! + 1) / 2); const h = A[9] ?? 2, k = h > 1.05 || h < -1.05 ? -1 : Math.round(((h + 1) * 7) / 2); n.set('up', +(k === 7 || k === 0 || k === 1)); n.set('right', +(k >= 1 && k <= 3)); n.set('down', +(k >= 3 && k <= 5)); n.set('left', +(k >= 5 && k <= 7));
    }
    round(this.left, A[0] ?? 0, A[1] ?? 0); round(this.eye, A[2] ?? 0, A[raw ? 5 : 3] ?? 0);
  }

  /** In a menu a direction goes on while it is held, faster after a while. The left stick is a direction too. */
  private repeat(dt: number): void {
    const { x, y } = this.left, m = Math.hypot(x, y), stick: PadButton | null = this.menu && m > 0.55 ? (Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up') : null, way = DIRECTIONS.find((d) => this.held.get(d)) ?? stick;
    if (way !== this.way) { if (way && way === stick && !this.fresh.includes(way)) this.fresh.push(way); this.way = way; this.wayFor = 0; this.wayNext = FIRST; return; }
    if (!way || !this.menu) return; this.wayFor += dt; if (this.wayFor >= this.wayNext) { this.wayNext += this.wayFor > LONG ? SOON : NEXT; if (this.wayNext < this.wayFor) this.wayNext = this.wayFor; this.fresh.push(way); }
  }

  private steer(dt: number): void {
    if (this.menu) { this.still(); return; } const { x, y } = this.left, e = this.eye, m = Math.hypot(x, y), q = Math.hypot(e.x, e.y);
    this.right = x; this.ahead = -y; if (this.fresh.includes('l3')) this.sprint = !this.sprint; if (m < 0.2) this.sprint = false; this.run = this.sprint || this.down('l1') > 0.5; this.climb = this.down('r2') - this.down('l2');
    // slow and exact near the middle, quick at the rim, and quicker still for whoever wants to turn round
    this.rim = between(this.rim + (q > 0.97 && Math.abs(e.x) > 0.8 ? dt / 0.45 : -dt / 0.12), 0, 1); const k = q ? (q ** 1.9 / q) * (TURN + MORE * this.rim * this.rim) : 0; this.yaw = e.x * k; this.pitch = e.y * k * TILT * (this.flip ? -1 : 1);
  }
  private still(): void { this.right = this.ahead = this.climb = this.yaw = this.pitch = this.rim = 0; this.run = this.sprint = false; }
  private rest(): void { if (this.held.size) for (const [b, v] of this.held) if (v) this.freed.push(b); this.held.clear(); this.now.clear(); this.left.x = this.left.y = this.eye.x = this.eye.y = 0; this.way = null; this.still(); }

  /** Both motors: the heavy one that thuds and the light one that hums, 0 to 1, for so many milliseconds. */
  rumble(heavy: number, light: number, ms: number): void {
    if (!this.on || !this.shake) return; const t = performance.now(); if (t < this.motor && heavy + light < 0.3) return; this.motor = t + ms * 0.8;
    try { const m = navigator.getGamepads()[this.index]?.vibrationActuator; void m?.playEffect?.('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: between(heavy, 0, 1), weakMagnitude: between(light, 0, 1) })?.catch(() => { /* has no motors after all */ }); } catch { /* not in this browser */ }
  }
}

/** Somebody has it in the hand: a button is down, or a stick far out. A wheel or a pedal that rests at one end is nobody. */
const busy = (g: Gamepad): boolean => g.buttons.some((b) => b.pressed) || (g.mapping === 'standard' && g.axes.slice(0, 4).some((a) => Math.abs(a) > 0.6));
/** Nothing near the middle, all of it near the rim, and round in between, so that slantwise is not faster. */
function round(to: { x: number; y: number }, x: number, y: number): void { const q = Math.hypot(x, y), m = q > REST ? between((q - REST) / (FULL - REST), 0, 1) / q : 0; to.x = x * m; to.y = y * m; }
