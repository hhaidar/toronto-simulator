/**
 * A controller in the menus, on the map and in the hints. What the buttons do depends on what lies over the street, so a strip at the bottom always shows the ones that
 * count right now, with the symbols of the controller in hand: shapes for PlayStation, letters for Xbox and Nintendo. On the street it comes up for a moment and goes.
 * Walking, looking, jumping and the elevator belong to the app (src/app/pad.ts).
 */
import type { HudState, PadButton, PadKind, SimApi } from './api.ts';
import { el, Flag, svg } from './dom.ts';
import css from './pad.css' with { type: 'text' };
import { section, stack } from './parts.ts';

type Over = 'none' | 'panel' | 'stage' | 'map' | 'help';
export interface PadHooks {
  /** What lies over the street, whether the walk has begun, and whether the signs are hidden. */ now(): { over: Over; inside: boolean; hidden: boolean };
  go(to: Over): void; /** As if this key had been pressed. */ press(key: string): void;
  /** Moves between the controls of the panel. */ walk(key: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'): void; /** The next page of the panel. */ page(d: number): void;
  /** The map: pushed by pixels and brought closer, says what is under the cross, takes it or goes there, next place, any place. `set` = something is chosen. */
  map: { move(dx: number, dy: number, k: number): void; aim(): void; press(): void; step(d: number): void; any(): void }; set(): boolean;
  /** The list of controls: its next side, and up and down. */ sheet: { step(d: number): void; scroll(dy: number): void };
  say(t: string): void; /** Somebody is there: the screen stays on. */ used(): void;
}

// --- the symbols ------------------------------------------------------------------------------------------------------
/** What can be shown as a button: a real one, a whole stick, or several arms of the cross at once. */
export type Cap = PadButton | 'ls' | 'rs' | 'cross' | 'cross-x' | 'map';
const draw = (body: string, fill = false) => `<svg viewBox="0 0 32 32" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${fill ? 0 : 2.8}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`, p = (d: string) => `<path d="${d}"/>`;
const ARMS: Record<string, string> = { up: 'M12.4 12.4V5.4h7.2v7z', down: 'M12.4 19.6v7h7.2v-7z', left: 'M12.4 12.4h-7v7.2h7z', right: 'M19.6 12.4h7v7.2h-7z' };
const cross = (...on: string[]) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round">${p('M12.4 12.4V5.4h7.2v7h7v7.2h-7v7h-7.2v-7h-7v-7.2z')}<g fill="currentColor">${on.map((k) => p(ARMS[k]!)).join('')}</g></svg>`;
const stick = (l: string) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="16" cy="16" r="8.4"/><path d="M16 1.6l2.6 3h-5.2zM16 30.4l2.6-3h-5.2zM1.6 16l3-2.6v5.2zM30.4 16l-3-2.6v5.2z" fill="currentColor" stroke="none"/><text x="16" y="20.3" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor" stroke="none">${l}</text></svg>`;
const lines = draw(p('M8 10.5h16M8 16h16M8 21.5h16')), CROSS = cross('up', 'down', 'left', 'right');
/** By controller; `any` where all of them look alike. A word is a word on the button, a drawing starts with <. */
const FACE: Record<Cap, Partial<Record<PadKind | 'any', string>>> = {
  south: { playstation: draw(p('M8 8l16 16M24 8L8 24')), xbox: 'A', nintendo: 'B' }, east: { playstation: draw('<circle cx="16" cy="16" r="9"/>'), xbox: 'B', nintendo: 'A' },
  west: { playstation: draw('<rect x="7.6" y="7.6" width="16.8" height="16.8" rx="1"/>'), xbox: 'X', nintendo: 'Y' }, north: { playstation: draw(p('M16 6.4l10.2 17.4H5.8z')), xbox: 'Y', nintendo: 'X' },
  l1: { playstation: 'L1', xbox: 'LB', nintendo: 'L' }, r1: { playstation: 'R1', xbox: 'RB', nintendo: 'R' }, l2: { playstation: 'L2', xbox: 'LT', nintendo: 'ZL' }, r2: { playstation: 'R2', xbox: 'RT', nintendo: 'ZR' }, l3: { playstation: 'L3', any: 'LS' }, r3: { playstation: 'R3', any: 'RS' },
  start: { nintendo: '+', any: lines }, back: { playstation: draw(p('M16 6v8M9 9.4l3.4 6M23 9.4l-3.4 6M12 23.6h8')), nintendo: '−', any: draw('<rect x="6.6" y="6.6" width="13" height="13" rx="1.6"/>' + p('M23.6 12.4h1.8v13H12.4v-1.8')) }, home: { any: '●' },
  touch: { any: '<svg viewBox="0 0 44 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M5 6.5h34l-3.4 19H8.4z"/></svg>' }, map: { any: '' },
  ls: { any: stick('L') }, rs: { any: stick('R') }, cross: { any: CROSS }, 'cross-x': { any: cross('left', 'right') }, up: { any: cross('up') }, down: { any: cross('down') }, left: { any: cross('left') }, right: { any: cross('right') },
};
const KINDS: readonly PadKind[] = ['playstation', 'xbox', 'nintendo'];
/** A button as a small key. It holds all three faces and the page shows the right one, so nothing has to be drawn anew when somebody picks up another controller. */
export function cap(c: Cap): HTMLElement {
  if (c === 'map') return el('span', 'th-caps', null, wrap(cap('touch'), 'p-wide'), wrap(cap('back'), 'p-plain')); const f = FACE[c], face = (t: string, cls: string): Node => { const s = el('span', cls); s.append(t.startsWith('<') ? svg(t) : t); return s; };
  return el('kbd', /^[lr][12]$/.test(c) ? 'th-cap2 is-side' : c === 'l3' || c === 'r3' ? 'th-cap2 is-round is-click' : ['south', 'east', 'west', 'north'].includes(c) ? 'th-cap2 is-round' : c === 'home' || c === 'start' || c === 'back' ? 'th-cap2 is-small' : 'th-cap2 is-bare', null, ...KINDS.map((k) => face(f[k] ?? f.any ?? '', `p-${k}`)));
}
const wrap = (e: HTMLElement, cls: string): HTMLElement => { e.classList.add(cls); return e; };

// --- the list of controls ---------------------------------------------------------------------------------------------
const LIFT = 'Take the elevator, when you stand at one';
const LIST: [string, [Cap[], string][]][][] = [
  [['Moving', [[['ls'], 'Walk. Push a little to stroll'], [['rs'], 'Look around. Held at the rim it turns faster'], [['r2', 'l3'], 'Run: pull and hold, or click the left stick once'], [['south'], 'Jump, or climb a car, a bench, a planter'], [['west'], LIFT], [['north'], 'Fly, and land again'], [['r2', 'l2'], 'Up and down while flying. Click the left stick for speed']]]],
  [['The city', [[['map'], 'Map of the city, to see where you are or go elsewhere'], [['start'], 'Menu: time, weather and settings'], [['cross-x'], 'Earlier, later. Hold to keep going'], [['up'], 'More rain, or snow in winter'], [['down'], 'Take a photo']]], ['Backstage', [[['r1'], 'Open it: vehicles, special events, places and gridlock']]]],
  [['Menus and map', [[['cross', 'ls'], 'From one thing to the next'], [['south', 'east'], 'Choose, and back'], [['l1', 'r1'], 'The page before and after, or on the map the place before and after'], [['l2', 'r2'], 'The map farther away and closer'], [['west'], 'Any place in the city, on the map']]]],
];
/** One group each, in the dress of the list of controls. */
export const padLines = (lift: boolean): HTMLElement => el('div', 'th-lines th-padlines', null, ...LIST.map((g) => stack(g.map(([t, l]) => section(t, el('dl', '', null, ...l.filter(([, what]) => lift || what !== LIFT).flatMap(([c, what]) => [el('dt', '', null, ...c.map(cap)), el('dd', '', null, what)])))))));

/** The two switches for the settings. Hidden until a controller has been seen. */
export function padSwitches(api: SimApi): HTMLElement {
  const P = api.state.pad, one = (t: string, k: 'shake' | 'flip') => { const b = el('button', 'th-switch', { type: 'button', role: 'switch', 'aria-checked': String(P[k]) }, el('span', '', null, t), el('i')); b.addEventListener('click', () => { P.set(k, !P[k]); b.setAttribute('aria-checked', String(P[k])); }); return b; };
  return el('div', 'th-col c-pad', { role: 'group', 'aria-label': 'Controller' }, el('h2', '', null, 'Controller'), one('Vibration', 'shake'), one('Pull the right stick to look up', 'flip'));
}

// --- at work ----------------------------------------------------------------------------------------------------------
type Hint = readonly [Cap | Cap[], string];
/** Pixels a second that a stick moves the map at the most, and how much closer a trigger brings it in a second. */
const PUSH = 1150, CLOSER = 3.2;

export class PadHands {
  /** The strip with the buttons that count right now. */ private readonly strip = el('div', 'th-pads', { 'aria-hidden': 'true' });
  private readonly fOn: Flag; private readonly fShown: Flag; private readonly fSeen: Flag; private shown = ''; private until = 0; private kind = ''; private wide = false; private was = ''; private there = false; private last = performance.now();
  private turn = 0; private turnAt = 0; private aimed = 0; private told = 0; private wasOn = false;

  constructor(private readonly host: HTMLElement, private readonly api: SimApi, private readonly h: PadHooks) {
    if (!document.getElementById('th-pad-css')) { const s = el('style', '', { id: 'th-pad-css' }); s.textContent = css as string; document.head.append(s); }
    host.append(this.strip); this.fOn = new Flag(host, 'is-pad'); this.fSeen = new Flag(host, 'has-pad'); this.fShown = new Flag(this.strip, 'is-on');
  }

  /** Once per frame, before the menus are drawn. */
  frame(s: HudState = this.api.state): void {
    const P = s.pad, t = performance.now(), dt = Math.min(0.1, (t - this.last) / 1000); this.last = t; if (P.seen) P.poll(); P.seen = true;
    const n = this.h.now(); P.menu = n.over !== 'none' || !n.inside;
    if (P.there !== this.there) { this.there = P.there; if (P.there) this.fSeen.set(true); else if (n.inside) this.h.say('The controller is gone. Mouse and keys work as before'); }
    if (P.kind !== this.kind) this.host.dataset.pad = this.kind = P.kind; if (P.wide !== this.wide) this.host.classList.toggle('has-touchpad', (this.wide = P.wide));
    if (this.fOn.set(P.on)) { document.documentElement.classList.toggle('no-mouse', P.on); if (P.on) this.until = t + 9000; } if (!P.on) { this.fShown.set(false); this.turn = 0; this.wasOn = false; return; }
    if ((P.fresh.length || P.left.x || P.left.y || P.eye.x || P.eye.y) && t > this.told) { this.told = t + 5000; this.h.used(); }
    for (const b of P.fresh) this.button(b, s, t); this.sticks(s, dt, t); this.write(s, t); this.wasOn = true;
  }

  private button(b: PadButton, s: HudState, t: number): void {
    const h = this.h, { over, inside, hidden } = h.now(), away = b === 'up' ? 'ArrowUp' : b === 'down' ? 'ArrowDown' : b === 'left' ? 'ArrowLeft' : b === 'right' ? 'ArrowRight' : null, map = over === 'map' || (!inside && over === 'none');
    if (b === 'start') { if (over !== 'none') h.go('none'); else if (inside) { if (hidden) h.press('h'); h.go('panel'); } else h.go('panel'); return; }
    if (over === 'panel' || over === 'stage') { if (away) h.walk(away); else if (b === 'south') { if (this.wasOn) this.click(); } else if (b === 'east') h.go('none'); else if (b === 'l1' || b === 'r1') h.page(b === 'l1' ? -1 : 1); else if (b === 'back' || b === 'touch') h.go(inside ? 'map' : 'none'); return; }
    if (over === 'help') { if (b === 'east' || b === 'south') h.go('none'); else if (b === 'l1' || b === 'r1' || b === 'left' || b === 'right') h.sheet.step(b === 'l1' || b === 'left' ? -1 : 1); else if (b === 'up' || b === 'down') h.sheet.scroll(b === 'up' ? -90 : 90); return; }
    if (map) { // the cross walks through the places, the stick moves the map
      const held = Math.hypot(s.pad.left.x, s.pad.left.y) > 0.3; if (b === 'south') h.map.press(); else if (b === 'east' || b === 'back' || b === 'touch') { if (inside) h.go('none'); } else if (b === 'l1' || ((b === 'up' || b === 'left') && !held)) h.map.step(-1); else if (b === 'r1' || ((b === 'down' || b === 'right') && !held)) h.map.step(1); else if (b === 'west') h.map.any(); else if (b === 'north') h.go('help'); return;
    }
    if (s.photo) { if (b === 'south' || b === 'r2') h.press('Enter'); else if (b === 'east' || b === 'down') h.press('p'); else if (b === 'back' || b === 'touch') h.press('m'); return; }
    switch (b) {
      case 'back': case 'touch': h.press('m'); break; case 'north': h.press('f'); break; case 'down': h.press('p'); break; case 'up': h.press('r'); break; case 'r1': if (s.mode === 'drive') break; /* (at the wheel a finger lies there) */ if (hidden) h.press('h'); h.go('stage'); break;
      case 'east': if (s.mode === 'tour') h.press('t'); else if (hidden) h.press('h'); else this.until = t + 5000; break; // whoever asks for help with the one button that does nothing here sees what the others do
      case 'left': case 'right': this.turn = b === 'left' ? -1 : 1; this.turnAt = t; this.api.setHour((s.env.hour + this.turn * 0.25 + 24) % 24); break;
    }
  }
  /** What has the focus is pressed. */
  private click(): void { const a = document.activeElement; if (a instanceof HTMLElement && this.host.contains(a) && !(a instanceof HTMLInputElement)) a.click(); }

  private sticks(s: HudState, dt: number, t: number): void {
    const P = s.pad, { over, inside } = this.h.now(), map = over === 'map' || (!inside && over === 'none');
    if (this.turn) { if (over !== 'none' || !P.down(this.turn < 0 ? 'left' : 'right')) this.turn = 0; else if (t - this.turnAt > 280) this.api.setHour((s.env.hour + this.turn * dt * 2.6 + 24) % 24); }
    if (map) {
      const sum = (a: 'x' | 'y') => { const v = P.left[a] + P.eye[a]; return Math.sign(v) * Math.min(1, Math.abs(v)) ** 1.6; }, x = sum('x'), y = sum('y'), z = P.down('r2') - P.down('l2'), k = Math.abs(z) > 0.08 ? CLOSER ** (z * dt) : 1;
      if (x || y || k !== 1) this.h.map.move(x * PUSH * dt, y * PUSH * dt, k); if (t > this.aimed) { this.aimed = t + 140; this.h.map.aim(); }
    } else if (over === 'help') { const y = P.left.y + P.eye.y; if (Math.abs(y) > 0.1) this.h.sheet.scroll(y * 1100 * dt); }
  }

  /** What the strip says. */
  private hints(s: HudState, t: number): readonly Hint[] {
    const { over, inside, hidden } = this.h.now();
    if (over === 'panel' || over === 'stage') return [['cross', 'Move'], ['south', 'Choose'], [['l1', 'r1'], 'Page'], ['east', 'Close']]; if (over === 'help') return [[['l1', 'r1'], 'Page'], ['ls', 'Scroll'], ['east', 'Close']];
    if (over === 'map' || !inside) return [['ls', 'Move'], [['l2', 'r2'], 'Zoom'], [['l1', 'r1'], 'Places'], ['west', 'Anywhere'], ['south', this.h.set() ? (inside ? 'Go there' : 'Visit') : 'Choose'], ...(inside ? [['east', 'Back'] as const] : [['start', 'Time and weather'] as const, ['north', 'Controls'] as const])];
    if (s.photo) return t < this.until ? [['rs', 'Frame it'], ['south', 'Take the picture'], ['east', 'Leave']] : []; if (hidden) return t < this.until ? [['east', 'Bring the signs back']] : [];
    if (s.mode === 'tour') return t < this.until ? [['east', 'Leave the tour'], ['r1', 'Backstage']] : []; const ask = /^(.*?):? *press [A-Z]\b/i.exec(s.prompt)?.[1]; if (ask) return [['west', ask]]; if (t > this.until) return [];
    if (s.drive) return [['south', s.drive.bike ? 'Both brakes' : 'Handbrake'], ['r3', 'View'], ['l3', s.drive.bike ? 'Bell' : 'Horn'], ['west', s.drive.bike ? 'Get off' : 'Get out']];
    return s.mode === 'fly' ? [['ls', 'Fly'], ['rs', 'Look'], [['l2', 'r2'], 'Down, up'], ['l3', 'Faster'], ['north', 'Land'], ['r1', 'Backstage'], ['start', 'Menu']] : [['ls', 'Walk'], ['rs', 'Look'], ['r2', 'Run'], ['south', 'Jump, climb'], ['north', 'Fly'], ['map', 'Map'], ['r1', 'Backstage'], ['start', 'Menu']];
  }
  private write(s: HudState, t: number): void {
    const n = this.h.now(), at = `${n.inside}${s.mode}${s.photo}${n.hidden}`; if (at !== this.was) { this.was = at; this.until = t + (n.inside && s.mode === 'walk' && !s.photo ? 9000 : 6500); }
    const l = this.hints(s, t), key = l.map(([c, w]) => `${String(c)}=${w}`).join('|'); this.fShown.set(!!l.length); if (!l.length || key === this.shown) return; this.shown = key; // while it fades it keeps its words
    this.strip.replaceChildren(...l.map(([c, w]) => el('span', '', null, ...(Array.isArray(c) ? c : [c]).map(cap), w)));
  }
}
