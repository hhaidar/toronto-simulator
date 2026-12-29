/**
 * Behind the scenes, under the tilde key: a card in the place of the menu and made of the same parts. At the top the switch for The Toronto Experience, which fills every street, and the way back to where one
 * was. Below it four pages: vehicles to be put on the street or to be driven at once, the special events, places to go to, and the city itself, which can be slowed down until it stands.
 * What it does is in app/backstage.ts. Whatever belongs to the menu (time, weather, how many are out, quality) stays there.
 *
 * What is chosen can be seen: every vehicle is drawn (ride-pictures.ts) in the colour in which it will come, also where chance decides. The card stays open for those that are put on the street, so that
 * one can ask for a whole row of them, and goes for everything that takes one elsewhere. On a phone it hides the street, so there it goes as well: what has come is there to be seen.
 */
import { toWorld, WORLD } from '../shared/geo-ref.ts';
import type { HudState, Place, Ride, Said, SimApi } from './api.ts';
import { AREA } from './areas.ts';
import { type Atlas, bold, type Found } from './atlas.ts';
import { el, Flag, mark, svg, Txt } from './dom.ts';
import { fold, type Target } from './gazetteer.ts';
import { ICON, SHOW_ICON } from './icons.ts';
import { field, group, pick, type Press, seg, shutter, toggle, walk } from './parts.ts';
import { RIDE_PICTURES } from './ride-pictures.ts';

export interface StageActions {
  close(): void; /** Closes it, and says something on the street. */ leave(text: string): void; /** On the street already: says it there. */ tell(text: string): void;
  map(): void; /** The page of the menu with the time and the weather. */ sky(): void; /** To a spot of this map, or to a place on another one. */ travel(to: Target | Place): void;
  /** Whoever knows the city by name. */ readonly names: Pick<Atlas, 'lend' | 'look' | 'any' | 'spot'>;
}
/** The four pages, in this order. */ type Side = 'vehicles' | 'events' | 'places' | 'city';
const SIDES: readonly [Side, string][] = [['vehicles', 'Vehicles'], ['events', 'Events'], ['places', 'Places'], ['city', 'City']];
const PACES: readonly [number, string, string][] = [[1, 'Normal', 'As fast as it always is'], [0.5, 'Half', 'Half as fast'], [0.25, 'Quarter', 'A quarter as fast'], [0, 'Frozen', 'Everything stands still but you']];
const CALM = 'Realistic traffic: nobody moves';
/** Longer than this, in ms, and somebody who has asked for an event is told that it is on its way. */ const SOON = 900;
/** A card that leaves less than this share of the picture's width free leaves nothing to be seen. */ const FREE = 0.4;
const cap = (s: string): string => s[0]!.toUpperCase() + s.slice(1), count = new Intl.NumberFormat('en-CA');
/** After the next picture. Where the city has to put everybody on the road anew no picture comes for half a second: whatever somebody has pressed answers before that. */
const painted = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));
/** How wide a picture is, for the widest = 1: a bus is longer than a car and a bike shorter, but not so much that one of them could not be seen. */
const share = (w: number): number => (w / Math.max(...Object.values(RIDE_PICTURES).map((p) => p[0]))) ** 0.36;

export class Stage {
  readonly root: HTMLElement; private readonly menu: HTMLElement; open = false; private side: Side = 'vehicles'; private back: Element | null = null;
  private readonly tabs: HTMLButtonElement[]; private readonly pages: HTMLElement[]; private readonly scroll: HTMLElement; private due = 0; private stale = true;
  private readonly jam: HTMLButtonElement; private readonly going: HTMLElement; private readonly fJam: Flag; private readonly home: HTMLButtonElement; private readonly way = new Txt('');
  // vehicles
  private drives = false; private paint = 'any'; private last: HTMLButtonElement | null = null; private readonly where: HTMLButtonElement[]; private readonly paints: HTMLButtonElement[]; private readonly rides = new Map<Ride, HTMLButtonElement>();
  private readonly said = new Txt(''); /** What a click will do, until there is something to say about the last one. */ private readonly hint: HTMLElement; private readonly fNo: Flag; private readonly away: HTMLButtonElement; private readonly out = new Txt('');
  // events
  private readonly shows = el('div', 'th-rows'); private readonly more = el('p', 'th-more-shows'); private listed = ''; private shown = ''; /** The row that was used last. */ private row: HTMLButtonElement | null = null; /** An event has been called for and is on its way. */ coming = false;
  // places
  private readonly input: HTMLInputElement; private readonly find: HTMLElement; private readonly found = el('div', 'th-rows th-places'); private readonly none = el('p', 'th-nothing', { role: 'status' }); private rows: Found[] = []; /** The names were not there yet when somebody asked. */ private waits = false; private asked: string | null = null;
  // the city
  private readonly paces: HTMLButtonElement[]; private readonly spot = new Txt(''); private readonly metres = new Txt(''); private readonly copy: HTMLButtonElement; private readonly copied = new Txt('Copy a link to this spot'); private readonly fDone: Flag; private until = 0; private readonly address: HTMLInputElement;
  private readonly now = { fps: new Txt('–'), cpu: new Txt('–'), gpu: new Txt('–'), size: new Txt('–'), people: new Txt('–'), vehicles: new Txt('–'), triangles: new Txt('–'), calls: new Txt('–') };

  constructor(private readonly api: SimApi, private readonly act: StageActions) {
    const S = api.stage;
    // at the top, whatever page is open
    this.jam = toggle('The Toronto Experience', (on) => void this.crowd(on), CALM); this.jam.classList.add('th-jam'); this.jam.prepend(svg(ICON.jam)); this.going = this.jam.querySelector('small')!; this.fJam = new Flag(this.jam, 'is-busy');
    this.home = el('button', 'th-plain th-home-way', { type: 'button' }, svg(ICON.back), el('span', '', null, 'Back to ', el('b', '', null, this.way.node))); this.home.addEventListener('click', () => void this.elsewhere(() => act.tell(S.back().text))); this.home.hidden = true;

    // vehicles
    this.where = [['In front of me', 'It stands on the street, and you can get in'], ['At the wheel', 'You sit in it at once']].map(([t, long], i) => pick(t!, () => { this.drives = i === 1; this.said.set(''); this.fNo.set(false); this.stale = true; }, long));
    this.paints = S.paints.map(({ id, look }) => { const b = el('button', look ? '' : 'is-any', { type: 'button', 'aria-pressed': 'false', 'aria-label': cap(id), title: look ? cap(id) : 'Any colour: the one you see' }); if (look) b.style.setProperty('--c', look); b.addEventListener('click', () => { this.paint = id; this.stale = true; }); return b; });
    for (const r of S.rides) {
      const [w, h, art] = RIDE_PICTURES[r.id] ?? [1, 1, ''], pic = svg(`<svg viewBox="-1 -1 ${w + 2} ${h + 2}">${art}</svg>`), b = el('button', 'th-ride', { type: 'button', title: r.name }, pic, el('span', '', null, r.label)); pic.style.setProperty('--w', share(w).toFixed(3)); b.addEventListener('click', () => this.ride(r, b)); this.rides.set(r, b);
    }
    const line = el('p', 'th-said', { role: 'status' }, this.said.node, this.hint = el('span')); this.fNo = new Flag(line, 'is-no'); this.away = el('button', 'th-plain', { type: 'button' }, this.out.node); this.away.addEventListener('click', () => { this.answer(S.clear()); this.stale = true; });
    const vehicles = el('div', 'th-page', null, seg('Where it goes', this.where), el('div', 'th-paints', { role: 'group', 'aria-label': 'Colour' }, ...this.paints), el('div', 'th-rides', { role: 'group', 'aria-label': 'Vehicles' }, ...this.rides.values()), el('div', 'th-foot-line', null, line, this.away));

    // special events
    const events = el('div', 'th-page', null, this.shows, this.more);

    // places
    this.input = el('input', '', { type: 'text', placeholder: 'Street, corner, building, coordinates', 'aria-label': 'Where to', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go' });
    const wipe = el('button', 'th-clear', { type: 'button', 'aria-label': 'Clear' }, svg(ICON.close)); wipe.addEventListener('click', () => { this.input.value = ''; this.search(); this.input.focus({ preventScroll: true }); }); this.find = el('div', 'th-find', null, svg(ICON.search), this.input, wipe);
    this.input.addEventListener('input', () => this.search()); this.input.addEventListener('keydown', (e) => this.type(e));
    const places = el('div', 'th-page', null, this.find, this.none, this.found);

    // the city
    this.paces = PACES.map(([p, t, long]) => pick(t, () => api.setPace(p), long));
    this.copy = el('button', 'th-plain th-copy', { type: 'button' }, svg(ICON.link, 'i-link'), svg(ICON.done, 'i-done'), this.copied.node); this.fDone = new Flag(this.copy, 'is-done'); this.copy.addEventListener('click', () => void this.share()); this.address = el('input', 'th-address', { type: 'text', readonly: true, 'aria-label': 'Link to this spot' }); this.address.hidden = true;
    const n = this.now, fact = (t: string, ...v: (Node | string)[]) => el('div', '', null, el('dt', '', null, t), el('dd', '', null, ...v)), sky = el('button', 'th-plain th-to-menu', { type: 'button' }, svg(ICON.sky), 'Time, weather and season'); sky.addEventListener('click', () => act.sky());
    const city = el('div', 'th-page', null, field('Slow motion', seg('Slow motion', this.paces)), group('This spot', el('div', 'th-spot', null, el('b', '', null, this.spot.node), el('span', '', null, this.metres.node)), this.copy, this.address),
      group('Right now', el('dl', 'th-facts', null, fact('FPS', n.fps.node), fact('Drawn at', n.size.node), fact('CPU', n.cpu.node, ' ms'), fact('GPU', n.gpu.node, ' ms'), fact('People', n.people.node), fact('Vehicles', n.vehicles.node), fact('Triangles', n.triangles.node), fact('Draw calls', n.calls.node))), sky);

    this.pages = [vehicles, events, places, city]; this.tabs = SIDES.map(([p, t]) => pick(t, () => { this.turn(p); if (p === 'places') this.first(); })); this.scroll = el('div', 'th-pages', null, ...this.pages);
    this.menu = el('div', 'th-menu', null, el('header', 'th-menu-top', null, el('h1', '', null, 'Backstage'), shutter('~', () => act.close())), el('div', 'th-quick', null, this.jam, this.home), seg('Page', this.tabs, 'th-tabs'), this.scroll); this.root = el('section', 'th-panel th-wings', { role: 'dialog', 'aria-label': 'Backstage', 'aria-hidden': 'true' }, this.menu);
    this.root.inert = true; this.turn('vehicles'); api.on('change', () => { this.stale = true; });
  }

  // --- the card -----------------------------------------------------------------------------------------------------
  private turn(p: Side): void {
    this.side = p; SIDES.forEach(([k], i) => { mark(this.tabs[i]!, 'aria-pressed', k === p); const s = this.pages[i]!; s.classList.toggle('is-off', k !== p); s.inert = k !== p; }); this.scroll.scrollTop = 0; this.stale = true; this.due = 0;
    this.act.names.lend(this.open && p === 'places'); if (this.open && p === 'places') this.search(true);
  }
  /** The next page, for a controller. */ page(d: number): void { const n = SIDES.length, i = SIDES.findIndex(([k]) => k === this.side); this.turn(SIDES[(i + d + n) % n]![0]); this.first(); }
  /** Where the arrow keys begin: with what was used last. Somebody with a keyboard can type the name of a place at once. */
  private first(): void {
    const s = this.api.state, keys = !s.touch.on && !s.pad.on, b = this.side === 'vehicles' ? this.last ?? this.rides.values().next().value : this.side === 'events' ? (this.row && this.shows.contains(this.row) ? this.row : this.shows.querySelector('button')) : this.side === 'places' ? (keys ? this.input : this.found.querySelector('button')) : this.paces.find((q) => q.getAttribute('aria-pressed') === 'true') ?? this.paces[0]; b?.focus({ preventScroll: true });
  }
  show(on: boolean): void {
    if (on === this.open) return; this.open = on; this.root.classList.toggle('is-open', on); this.root.setAttribute('aria-hidden', String(!on)); const had = this.root.contains(document.activeElement); this.root.inert = !on; this.act.names.lend(on && this.side === 'places');
    if (!on) { if (had && this.back instanceof HTMLElement && this.back !== document.body) this.back.focus({ preventScroll: true }); this.back = null; return; }
    this.back = document.activeElement; this.scroll.scrollTop = 0; this.due = 0; this.stale = true; this.said.set(''); this.fNo.set(false); this.until = 0; this.address.hidden = true; this.input.value = ''; this.asked = null; this.sync(this.api.state); if (this.side === 'places') this.search(true); this.first();
  }
  /** Whether somebody is typing: then no key means anything else. */ get typing(): boolean { return document.activeElement === this.input; }
  key(e: Press): boolean { return walk(this.root, e, () => this.first()); }

  frame(s: HudState, now: number): void {
    if (!this.open) return; if (this.waits && this.side === 'places') this.search(true); if (this.until && now > this.until) { this.until = 0; this.copied.set('Copy a link to this spot'); this.fDone.set(false); }
    if (now > this.due) { this.due = now + 500; this.stale = true; } if (this.stale) { this.stale = false; this.sync(s); }
  }
  private sync(s: HudState): void {
    const S = this.api.stage; mark(this.jam, 'aria-checked', s.gridlock); const f = s.gridlock ? S.flow : null, t = f?.cars ? `${f.kmh.toFixed(f.kmh < 9.95 ? 1 : 0)} km/h near you, ${Math.round(f.still * 100)}% stopped` : CALM; if (this.going.textContent !== t) this.going.textContent = t;
    this.way.set(S.way); this.home.hidden = !S.way;
    if (this.side === 'vehicles') {
      this.where.forEach((b, i) => mark(b, 'aria-pressed', (i === 1) === this.drives)); this.paints.forEach((b, i) => mark(b, 'aria-pressed', S.paints[i]!.id === this.paint)); for (const [r, b] of this.rides) { const c = S.colour(r.id, this.paint); if (b.style.getPropertyValue('--c') !== c) b.style.setProperty('--c', c); }
      const h = this.said.value ? '' : this.drives ? 'You sit in it at once.' : 'It comes to where you look.'; if (this.hint.textContent !== h) this.hint.textContent = h; const n = S.out; this.away.hidden = !n; this.out.set(n > 2 ? `Take all ${n} away` : n > 1 ? 'Take both away' : 'Take it away');
    } else if (this.side === 'events') this.list();
    else if (this.side === 'city') {
      const n = this.now, whole = (v: number): string => count.format(Math.round(v)), ms = (v: number): string => (v > 0 ? v.toFixed(1) : '–'); PACES.forEach(([p], i) => mark(this.paces[i]!, 'aria-pressed', p === s.pace)); this.spot.set(s.nearby || s.street || 'Toronto');
      const deg = Math.round((((-s.yaw * 180) / Math.PI) % 360 + 360) % 360) % 360; this.metres.set(`x ${s.x.toFixed(1)}, z ${s.z.toFixed(1)}, ${Math.max(0, s.y).toFixed(1)} m up, ${deg}°`);
      n.fps.set(s.fps > 0 ? whole(s.fps) : '–'); n.cpu.set(ms(s.cpuMs)); n.gpu.set(ms(s.gpuMs)); n.size.set(`${s.renderW} × ${s.renderH}`); n.people.set(whole(s.counts.people)); n.vehicles.set(whole(s.counts.vehicles)); n.triangles.set(s.counts.triangles > 1e6 ? `${(s.counts.triangles / 1e6).toFixed(1)} million` : whole(s.counts.triangles)); n.calls.set(whole(s.counts.drawCalls));
    }
  }

  /** The switch moves first. */
  private async crowd(on: boolean): Promise<void> { if (this.fJam.value) return; this.fJam.set(true); mark(this.jam, 'aria-checked', on); await painted(); this.api.setGridlock(on); this.fJam.set(false); this.stale = true; }
  /** The card goes first. */
  private async elsewhere(go: () => void): Promise<void> { this.act.leave(''); await painted(); go(); }

  // --- vehicles -----------------------------------------------------------------------------------------------------
  private ride(r: Ride, b: HTMLButtonElement): void { this.last = b; const c = this.covered, goes = this.drives || c > 1 - FREE, s = this.api.stage.ride(r.id, this.paint, this.drives, goes ? 0 : c); if (s.ok && goes) { this.act.leave(s.text); return; } this.answer(s); this.stale = true; }
  /** The share of the picture's width, from the left, that the card hides. */
  private get covered(): number { return Math.min(1, Math.max(0, this.menu.getBoundingClientRect().right / innerWidth)); }
  private answer(s: Said): void { this.said.set(s.text); this.fNo.set(!s.ok); }

  // --- special events -----------------------------------------------------------------------------------------------
  /** Written anew only when something else can happen here. */
  private list(): void {
    const l = this.api.stage.shows, key = l.map((q) => q.id).join(); if (key === this.listed) return; this.listed = key;
    const row = (icon: string, name: string, where: string, text: string, fn: () => void): HTMLElement => { const b: HTMLButtonElement = el('button', 'th-row', { type: 'button' }, svg(icon), el('span', '', null, el('b', '', null, name), where ? el('i', '', null, where) : null, el('small', '', null, text))); b.addEventListener('click', () => { this.row = b; fn(); }); return b; };
    this.shows.replaceChildren(...l.map((q) => row(SHOW_ICON[q.id] ?? ICON.stage, q.name, q.where, q.text, () => void this.begin(q.id))), ...(l.length > 1 ? [row(ICON.die, 'Surprise me', '', 'Any of them. You will see which.', () => { const o = this.api.stage.shows.filter((q) => q.id !== this.shown); void this.begin(o[Math.floor(Math.random() * o.length)]!.id); })] : []));
    this.more.textContent = !l.length ? 'Nothing special can happen here.' : AREA.id !== 'downtown' ? 'More of them happen downtown.' : '';
  }
  private async begin(id: string): Promise<void> {
    if (this.coming) { this.act.leave('One moment, the last one is still on its way.'); return; }
    this.shown = id; this.coming = true; this.act.leave(''); await painted(); const wait = setTimeout(() => this.act.tell('One moment …'), SOON), s = await this.api.stage.show(id); clearTimeout(wait); this.coming = false; this.act.tell(s.text);
  }

  // --- places -------------------------------------------------------------------------------------------------------
  /** Two numbers are a spot: x and z in metres of the map, or latitude and longitude as every map on the web writes them. */
  private numbers(text: string): Found | null {
    const m = /^\s*(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text.replace(/−/g, '-').replace(/\b[xz]\b/gi, ' ')); if (!m) return null; const a = Number(m[1]), b = Number(m[2]), globe = a > 43 && a < 44.5 && b < -78.5 && b > -80.5, [x, z] = globe ? toWorld(a, b) : [a, b];
    if (x < WORLD.minX || x > WORLD.maxX || z < WORLD.minZ || z > WORLD.maxZ) return null; const t = this.act.names.spot(x, z, this.api.state.yaw); return t && { icon: ICON.sight, name: globe ? `${a}, ${b}` : `x ${a}, z ${b}`, note: t.name, to: () => t };
  }
  private search(anew = false): void {
    const text = this.input.value, s = this.api.state, N = this.act.names; if (!anew && text === this.asked) return; this.asked = text; this.find.classList.toggle('has-text', !!text); const spot = this.numbers(text), l = N.look(text, s.x, s.z), any = !text.trim() ? N.any() : null; this.waits = !l || (!text.trim() && !any);
    this.rows = spot ? [spot] : l ?? []; const first: Found[] = text.trim() ? [] : [...(any ? [{ icon: ICON.die, name: 'Random place', note: 'Anywhere in the city', to: () => N.any()! }] : [])], q = fold(text), nine = this.api.places;
    const map = el('button', 'th-row', { type: 'button' }, svg(ICON.map), el('span', '', null, el('b', '', null, 'On the map'), el('small', 'k-keys', null, 'Click where you want to be'), el('small', 'k-touch', null, 'Tap where you want to be')), el('kbd', 'k-keys', { 'aria-hidden': 'true' }, 'M')); map.addEventListener('click', () => this.act.map());
    this.rows = [...first, ...this.rows]; this.found.replaceChildren(...this.rows.map((r, i) => { const p = i - first.length, b = el('button', 'th-row', { type: 'button' }, svg(r.icon), el('span', '', null, el('b', '', null, ...bold(r.name, q)), el('small', '', null, r.note)), !text.trim() && p >= 0 && p < 9 && nine[p]?.name === r.name ? el('kbd', 'k-keys', { 'aria-hidden': 'true' }, String(p + 1)) : null); b.addEventListener('click', () => this.travel(r)); return b; }));
    if (!text.trim()) this.found.insertBefore(map, this.found.children[first.length] ?? null); this.found.classList.toggle('is-list', !!text.trim()); this.scroll.scrollTop = 0;
    this.none.textContent = this.rows.length ? '' : !l ? 'Still reading the map …' : /^[-−\d.,; ]+$/.test(text) ? 'That is not on this map.' : `Nothing here is called “${text.trim()}”. Try a street, or a corner like King & Bay.`;
  }
  private travel(r: Found): void { const to = r.to(); void this.elsewhere(() => this.act.travel(to)); }
  private type(e: KeyboardEvent): void {
    if (e.key === 'ArrowDown') { e.preventDefault(); this.found.querySelector('button')?.focus(); } else if (e.key === 'Enter') { e.preventDefault(); const r = this.input.value.trim() ? this.rows[0] : undefined; if (r) this.travel(r); }
    else if (e.key === 'Escape') { e.preventDefault(); if (this.input.value) { this.input.value = ''; this.search(); } else this.act.close(); }
  }

  // --- the city -----------------------------------------------------------------------------------------------------
  /** To the clipboard; where the browser does not allow that, the address stands there to be taken by hand. */
  private async share(): Promise<void> {
    const t = this.api.stage.link(); try { await navigator.clipboard.writeText(t); this.address.hidden = true; this.copied.set('Copied'); this.fDone.set(true); this.until = performance.now() + 2200; } catch { this.address.value = t; this.address.hidden = false; this.address.focus({ preventScroll: true }); this.address.select(); }
  }
}
