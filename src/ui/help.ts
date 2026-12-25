/** Every key on one band, or everything fingers can do. */
import { el, svg } from './dom.ts';
import { ICON, MODE_ICON } from './icons.ts';
import { full } from './phone.ts';

const SHEET: [string, [string[], string][]][] = [
  ['On the move', [[['W', 'A', 'S', 'D'], 'Walk, or use the arrow keys'], [['Mouse'], 'Look around'], [['Shift'], 'Go faster'], [['Space'], 'Jump, or climb onto what is in front of you: cars, benches, planters'], [['F'], 'Fly, or land again. E and Q go up and down'], [['T'], 'Take the tour, or leave it']]],
  ['At the wheel', [[['E'], 'Take a parked car, wave down a passing one, or ride a bike from its dock. E again gets you out'], [['W', 'S'], 'Gas and brake; S goes on backwards'], [['A', 'D'], 'Steer'], [['Space'], 'Handbrake'], [['C'], 'From behind, or from the driver’s seat'], [['Q'], 'Horn, or bell']]],
  ['The city', [[['1', 'to', '9'], 'Jump to a place'], [['[', ']'], 'Earlier or later. Hold to sweep'], [['R'], 'More rain, or snow in winter'], [['Tab'], 'Time, weather, places, picture'], [['M'], 'Map']]],
  ['On screen', [[['P'], 'Take a photo'], [['H'], 'Hide everything'], [['Esc'], 'Free the mouse'], [['?'], 'This list']]],
];

const TOUCH: [string, [icon: string, what: string][]][] = [
  ['On the move', [[ICON.stick, 'Put the left thumb down and push it the way you want to walk. Push further to run'], [ICON.look, 'Drag with the right thumb to look around. A quick flick turns further'], [ICON.jump, 'Jump'], [ICON.climb, 'Blue: climb onto what is in front of you, such as a car, a bench or a planter'], [ICON.leap, 'Get down again'], [ICON.car, 'Blue beside a parked car or a docked bike: get in. Then the left thumb steers, up is gas and down is the brake']]],
  ['The city', [[ICON.menu, 'Time, weather, places, sound and picture'], [ICON.map, 'Tap the small map for the large one. Tap a place there to go to it'], [ICON.pinch, 'Two fingers make the map larger or smaller'], [MODE_ICON.fly, 'Fly. It is in the menu; two arrows then go up and down'], [MODE_ICON.tour, 'Lean back and take the tour, also in the menu']]],
];
/** Only a page on the home screen of an iPhone gets rid of the bars of the browser. */
const HOME = 'On an iPhone, Share and then Add to Home Screen gives the city the whole screen.';

export class Help {
  readonly root: HTMLElement;
  open = false;
  private readonly credit = el('p', 'th-credit');
  constructor(close: () => void) {
    const done = el('button', 'k-keys', { type: 'button' }, el('kbd', '', null, '?'), 'Back to the street'), rows = TOUCH.map(([t, list]) => el('div', 'th-col', null, el('h2', '', null, t), el('dl', '', null, ...list.flatMap(([icon, what]) => [el('dt', '', null, svg(icon)), el('dd', '', null, what)]))));
    if (!full.can && /iPhone/.test(navigator.userAgent)) rows.at(-1)!.append(el('p', 'th-home', null, HOME));
    done.addEventListener('click', close);
    this.root = el('section', 'th-help', { role: 'dialog', 'aria-label': 'Every key', 'aria-hidden': 'true' },
      el('div', 'th-band', null, el('div', 'th-strip'),
        el('div', 'th-wall', null,
          el('div', 'th-sheet k-touch', null, ...rows), el('div', 'th-sheet k-keys', null, ...SHEET.map(([t, rows]) => el('div', 'th-col', null, el('h2', '', null, t), el('dl', '', null, ...rows.flatMap(([ks, what]) => [el('dt', '', null, ...ks.map((k) => (k === 'to' ? el('span', '', null, k) : el('kbd', '', null, k)))), el('dd', '', null, what)]))))),
          el('div', 'th-foot', null, this.credit, done))));
    this.root.inert = true;
  }
  setCredit(t: string): void { this.credit.textContent = t; }
  show(on: boolean): void {
    if (on === this.open) return;
    this.open = on; this.root.classList.toggle('is-open', on); this.root.setAttribute('aria-hidden', String(!on)); this.root.inert = !on;
    if (on) this.root.querySelector('button')!.focus({ preventScroll: true });
  }
}
