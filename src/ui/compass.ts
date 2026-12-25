/**
 * For fingers, in place of the sign and the small map: a small compass at the top right, and beside it, for a few seconds after it has changed, the name of the street. A tap opens
 * the map. The rose is drawn once and only turned, which the browser does without drawing anything.
 */
import { GEO } from '../shared/geo-ref.ts';
import { el, svg, Txt } from './dom.ts';

/** True north lies this many degrees off the grid of the streets. */ const GRID = -GEO.gridNorthBearing;
/** The letter and the needle fill the disc: nothing else would be legible at this size. Up is where you look. */
const ROSE = '<svg viewBox="-50 -50 100 100"><path class="th-north-tip" d="M0 -19L13.500 12H-13.500z"/><path class="th-south-tip" d="M0 43L13.500 12H-13.500z"/><path class="th-south-tip" d="M-9.500 -23V-44H-4.200L4.300 -31.500V-44H9.500V-23H4.200L-4.300 -35.500V-23z"/></svg>';

export class Compass {
  readonly root: HTMLButtonElement; private readonly rose = svg(ROSE, 'th-rose'); private readonly street = new Txt(''); private readonly at = new Txt(''); private turned = NaN; private said = '';
  constructor(open: () => void) {
    this.root = el('button', 'th-way', { type: 'button', 'aria-label': 'Map', 'data-look': '' }, el('span', 'th-where', { 'aria-hidden': 'true' }, el('b', '', null, this.street.node), el('span', '', null, this.at.node)), el('span', 'th-compass', { 'aria-hidden': 'true' }, this.rose));
    this.root.addEventListener('click', open);
  }
  /** The street, and below it the one thing that says where on it: the height in the air, the corner, or the landmark. */
  setWords([street, cross, near, up]: readonly [string, string, string, string]): void { const at = up || (cross ? `at ${cross}` : near), all = `${street}|${at}`; if (all === this.said) return; this.said = all; this.street.set(street); this.at.set(at); }
  frame(yaw: number): void { const d = Math.round(((yaw * 180) / Math.PI + GRID) * 2) / 2; if (d !== this.turned) { this.turned = d; this.rose.style.transform = `rotate(${d}deg)`; } }
}
