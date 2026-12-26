/** The instruments while somebody drives or rides: how fast, how hard the engine works, and for the first metres which keys there are besides those that move it. One small plate at the lower edge. */
import { framed } from '../shared/behind.ts';
import type { Dash, HudState } from './api.ts';
import { el, Flag, Txt } from './dom.ts';
import { recall, remember } from './visit.ts';

/** Seconds the keys are shown, the first few times. */ const LONG = 11, TIMES = 3;
const key = (k: string): HTMLElement => el('kbd', '', null, k);

export class Gauge {
  readonly root: HTMLElement; private readonly fast = new Txt('0'); private readonly bar = el('i'); private readonly keys = el('div', 'th-dkeys');
  private readonly fOn: Flag; private readonly fRed: Flag; private readonly fKeys: Flag; /** At the wheel the car has instruments of its own. */ private readonly fSeat: Flag; /** Where the way on is offered, this key takes it. */ private leave: HTMLElement | null = null; private was = false; private left = 0; private share = -1; private shown = 0; /** Somebody who was at the wheel already before they came into this part of the city. */ private came = framed;
  constructor() {
    this.root = el('div', 'th-gauge', { 'aria-hidden': 'true' }, this.keys, el('div', 'th-gplate', null, el('b', '', null, this.fast.node), el('span', '', null, 'km/h'), el('div', 'th-revs', null, this.bar)));
    this.fOn = new Flag(this.root, 'is-on'); this.fRed = new Flag(this.root, 'is-red'); this.fKeys = new Flag(this.root, 'has-keys'); this.fSeat = new Flag(this.root, 'is-seat');
  }
  private begin(d: Dash, s: HudState): void {
    const n = this.came ? TIMES : Number(recall('to.drove') ?? 0); this.came = false; this.left = n < TIMES && !s.touch.on && !s.pad.on ? LONG : 0; if (this.left) remember('to.drove', String(n + 1));
    const item = (t: string, ...k: string[]) => el('span', '', null, ...k.map(key), t); this.keys.replaceChildren(item(d.bike ? 'both brakes' : 'handbrake', 'Space'), item('view', 'C'), item(d.bike ? 'bell' : 'horn', 'Q'), (this.leave = item(d.bike ? 'get off' : 'get out', 'E')));
  }
  frame(s: HudState, dt: number, visible: boolean): void {
    const d = s.drive; if (!d) { if (this.was) { this.was = false; this.fOn.set(false); } return; } if (!this.was) { this.was = true; this.begin(d, s); } this.fOn.set(visible); if (!visible) return; if (this.leave && this.leave.hidden !== !!s.prompt) this.leave.hidden = !!s.prompt;
    this.shown += (d.kmh - this.shown) * Math.min(1, dt * 12); this.fast.set(String(Math.round(this.shown)));
    this.fSeat.set(!!d.seat && !d.bike);
    const r = d.bike || d.red > 12000 ? 0 : Math.round(Math.min(1, d.rpm / d.red) * 60) / 60; if (r !== this.share) { this.share = r; this.bar.style.transform = `scaleX(${r})`; } this.fRed.set(r > 0.9); this.left -= dt; this.fKeys.set(this.left > 0 && !s.touch.on && !s.pad.on);
  }
}
