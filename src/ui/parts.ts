/** What the cards over the street are made of, the menu (panel.ts) and the one behind the scenes (stage.ts): rows of buttons, switches, settings with a name, and the way of the arrow keys between them. */
import { el, svg } from './dom.ts';
import { ICON } from './icons.ts';

/** What a card wants to know about a key. A controller has no real ones. */ export type Press = Pick<KeyboardEvent, 'key' | 'shiftKey' | 'repeat'>;

export const seg = (label: string, kids: Node[], cls = '') => el('div', `th-seg ${cls}`, { role: 'group', 'aria-label': label }, ...kids);
export const pick = (label: string, fn: () => void, title: string | null = null, ...kids: Node[]) => { const b = el('button', '', { type: 'button', 'aria-pressed': 'false', title }, ...kids, label); b.addEventListener('click', fn); return b; };
/** A setting with its name above it, and at the right what it says now. */ export const field = (label: string, control: Node, now: Node | null = null) => el('div', 'th-field', null, el('div', 'th-label', null, el('span', '', null, label), now), control);
/** Settings that belong together. */ export const group = (label: string, ...kids: Node[]) => el('section', 'th-group', { role: 'group', 'aria-label': label }, el('h2', '', null, label), ...kids);
/** One group in the list of controls. What is behind the scenes stands out there: nobody finds it by chance. */
export const section = (t: string, lines: HTMLElement): HTMLElement => { const own = t === 'Backstage'; return el('section', own ? 'is-stage' : '', null, el('h3', '', null, ...(own ? [svg(ICON.stage)] : []), t), lines); };
/** What stands in one column of that list. */ export const stack = (l: HTMLElement[]): HTMLElement => (l.length > 1 ? el('div', 'th-stack', null, ...l) : l[0]!);
export function toggle(label: string, fn: (on: boolean) => void, note = ''): HTMLButtonElement {
  const b = el('button', 'th-switch', { type: 'button', role: 'switch', 'aria-checked': 'false', 'aria-label': label }, el('span', '', null, label, note ? el('small', '', null, note) : null), el('i')); b.addEventListener('click', () => fn(b.getAttribute('aria-checked') !== 'true')); return b;
}
/** A key as it is drawn beside what it does; nothing for a screen reader, which has `aria-keyshortcuts`. The one left of the 1 has so small a sign on it that it is drawn larger. */
export const keyCap = (k: string, cls = ''): HTMLElement => el('kbd', cls, { 'aria-hidden': 'true' }, k === '~' ? el('b', '', null, k) : k);
/** The way out of a card, at its top right, with the key that does the same. */
export function shutter(key: string, fn: () => void): HTMLButtonElement { const b = el('button', 'th-plain th-shut', { type: 'button', 'aria-keyshortcuts': key }, 'Close', keyCap(key, 'k-keys')); b.addEventListener('click', fn); return b; }

/**
 * Arrow keys walk between the controls of a card by where they are on the screen; Space presses. Returns true when it used the key. `first`: takes the focus when nothing has it. `middle`: where a control is
 * that does not count as a whole, such as a slider by its knob.
 */
export function walk(root: HTMLElement, e: Press, first: () => void, middle: (c: HTMLElement) => number | null = () => null): boolean {
  const a = document.activeElement as HTMLElement | null, dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
  if (e.key === ' ' && a instanceof HTMLButtonElement && root.contains(a)) { if (!e.repeat) a.click(); return true; }
  if (!dx && !dy) return false; if (!a || !root.contains(a)) { first(); return true; }
  const from = a.getBoundingClientRect(), fx = middle(a) ?? from.left + from.width / 2, fy = from.top + from.height / 2; let best: HTMLElement | null = null, cost = Infinity;
  for (const c of root.querySelectorAll<HTMLElement>('button,input')) {
    if (c === a || c.closest('[inert]')) continue; const r = c.getBoundingClientRect(); if (!r.width) continue;
    const X = middle(c) ?? Math.max(r.left, Math.min(r.right, fx)), Y = r.top + r.height / 2, ahead = dx ? (dx > 0 ? r.left - from.right : from.left - r.right) + 2 : dy * (Y - fy), side = dx ? Math.abs(Y - fy) : Math.abs(X - fx);
    if (ahead <= (dx ? -2 : 6) || (dx && side > Math.max(r.height, from.height) * 0.75)) continue; const k = ahead + side * (dx ? 3.2 : 0.6); if (k < cost) { cost = k; best = c; }
  }
  best?.focus(); best?.scrollIntoView({ block: 'nearest' }); return true;
}
