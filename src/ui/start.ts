/** What stands there instead of the city when it cannot be shown: the name, what is the matter, and beside it a picture that was taken in the city. Needs no engine and no data. */
import { page } from '../shared/behind.ts';
import { at } from '../shared/at.ts';
import { DEVICE, LEAN } from '../shared/device.ts';
import { el, svg } from './dom.ts';
import { WORDMARK } from './wordmark.ts';

/** Who drew the map that this city was made from. */
const CREDIT = 'The city is made from map data © OpenStreetMap contributors (ODbL). Contains information licensed under the Open Government Licences – Toronto, Ontario and Canada, and modified Copernicus Sentinel data 2025/2026.';
function instead(matter: string, ...body: Node[]): HTMLElement {
  const picture = el('img', 'th-still', { alt: 'The city from the harbour', src: at('/assets/places/toronto.avif') }); picture.addEventListener('error', () => picture.remove());
  return el('section', 'th-none', { role: 'alert', 'aria-atomic': 'false' }, // (or a screen reader reads the whole page again when a button says "Copied")
    picture, el('div', 'th-none-body', null, el('h1', 'th-brand', { 'aria-label': 'Toronto' }, svg(WORDMARK)), el('h2', '', null, matter), ...body, el('p', 'th-none-credit', null, CREDIT)));
}

/**
 * What keeps a browser from drawing the city: it does not know WebGPU (`old`), it draws without the graphics chip (`off`), or it knows the one and uses the other, but the two do not come together (`apart`).
 * In Chrome and its relatives on Linux that is mostly a switch (`linux`): by themselves they start WebGPU only on Wayland, and there only with Intel graphics from Gen12 on and with NVIDIA (Chromium 159 to 161, December 2026). Before `SWITCHED` there is no such switch, and an update is what helps.
 */
export type Trouble = 'old' | 'off' | 'apart' | 'linux';
/** `gpu`: it knows WebGPU. `webgl`: it draws with the graphics chip. `finger`: a phone or a tablet; those with Android like to call themselves Linux. */
export function trouble(agent: string, gpu: boolean, webgl: boolean, finger: boolean): Trouble {
  if (!gpu) return 'old'; const hand = finger || /CrOS/.test(agent); if (!webgl && !hand) return 'off'; // (a phone, a tablet or a Chromebook has no setting for its graphics)
  return !hand && linux(agent) && Number(/Chrome\/(\d+)/.exec(agent)?.[1]) >= SWITCHED ? 'linux' : 'apart';
}
/** The first Chrome with the switch for Wayland. */ const SWITCHED = 146;
/** A computer with Linux, not a phone, a television or a Chromebook. On Wayland it says X11 as well. */
const linux = (agent: string): boolean => /X11;.*Linux/.test(agent);
/** Does this browser draw with the graphics chip? WebGL answers that: when the graphics are switched off it gets nothing, or only the processor. */
function webgl(): boolean {
  const c = document.createElement('canvas'), how = { failIfMajorPerformanceCaveat: true }, gl = (c.getContext('webgl2', how) ?? c.getContext('webgl', how)) as WebGLRenderingContext | null; gl?.getExtension('WEBGL_lose_context')?.loseContext(); return !!gl;
}

/** What has WebGPU on this kind of device. (Where it is on without anybody's doing: github.com/gpuweb/gpuweb/wiki/Implementation-Status, December 2026) */
function works(): string {
  const a = navigator.userAgent, finger = matchMedia('(pointer: coarse)').matches; if (/iPhone|iPad/.test(a) || (/Macintosh/.test(a) && finger)) return 'You may need to update to iOS 26 or newer and use Safari.';
  if (/Android/.test(a)) return 'You may need the newest Chrome, on Android 12 or newer.'; if (/Windows/.test(a)) return 'You may need to use the newest Chrome, Edge or Firefox.'; if (/Macintosh/.test(a)) return 'You may need to use the newest Chrome or Edge, or Safari on macOS 26 or newer.'; return 'You may need to use the newest Chrome.';
}
/** A notice on the start screen: what the city runs best on. Nothing at all for whoever has just that, Chrome on a computer. Edge, Opera and the like also call themselves Chrome, but not in their list of brands. Chrome is only
 *  mentioned to those who came with something else, and not on an iPhone or iPad, where every browser is Safari inside. An Android tablet likes to pass for a computer; the finger gives it away. */
export function bestOn(): HTMLElement | null {
  if (DEVICE === 'phone') return null; // it has been told already, see pocket.ts
  const n = navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }, a = n.userAgent, chrome = n.userAgentData ? n.userAgentData.brands.some((b) => /Google Chrome|HeadlessChrome/.test(b.brand)) : /Chrome\//.test(a) && !/Edg|OPR|Vivaldi|SamsungBrowser|YaBrowser/.test(a);
  if (chrome && !LEAN && !/Android|Mobile/.test(a)) return null;
  const apple = /iPhone|iPad/.test(a) || (/Macintosh/.test(a) && matchMedia('(pointer: coarse)').matches), named = chrome || apple;
  const p = el('p', 'th-best for-start', null, el('strong', '', null, named ? 'Works best on a desktop' : 'Works best in Chrome'), el('span', '', null, named ? 'with a graphics card or Apple silicon.' : 'on a desktop with a graphics card or Apple silicon.'));
  p.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="26" height="17" rx="2.4"/><path d="M11 28h10M16 22v6"/><path d="M9 17l4.2-5 3.4 3.4L23 9.6"/></svg>'); return p;
}
/** A button that puts an address on the clipboard and says so. Where the browser does not allow that, the address is marked where it stands (`shown`), to be taken by hand; if it does not stand there yet, it takes the place of the button. */
function copies(cls: string, label: string, address: () => string, shown?: HTMLElement): HTMLButtonElement {
  const said = el('b', '', null, label), b = el('button', cls, { type: 'button' }, said); let back = 0; const say = (t: string): void => { said.textContent = t; clearTimeout(back); back = window.setTimeout(() => { said.textContent = label; }, 2400); };
  b.addEventListener('click', () => { void (async () => navigator.clipboard.writeText(address()))().then(() => say('Copied'), () => {
    if (shown) { getSelection()?.selectAllChildren(shown); if (!matchMedia('(pointer: coarse)').matches) say(/Mac/.test(navigator.userAgent) ? '⌘ + C' : 'Ctrl + C'); return; }
    const c = carry(address()), again = c.querySelector('button')!; b.replaceWith(c); again.focus(); again.click(); }); }); return b;
}
const CAUSES = 'https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips';
/** The switches for Linux. The first gives every graphics chip what Intel and NVIDIA have by themselves: WebGPU over Vulkan, while the browser itself is drawn as before. It works on Wayland only. The second draws all of the browser with Vulkan:
 *  for X11 only! On Wayland the window stays empty with some drivers, at every start, so that nobody gets to the switch any more to turn it back (issues.chromium.org/issues/593287133); from Chrome 161 on it is gone there. */
const INTEROP = 'chrome://flags/#force-enable-webgpu-interop', VULKAN = 'chrome://flags/#enable-vulkan';
/** X11 or Wayland, and the way back from an empty window. */ const GUIDE = 'https://github.com/hhaidar/toronto-simulator/blob/master/docs/guide.md#chrome-on-linux';
/** An address to be carried over by hand: a page may not link to the settings of the browser. */
function carry(address: string): HTMLElement {
  const code = el('code', '', { id: `th-${address.replace(/\W+/g, '-')}` }, address), b = copies('', 'Copy', () => address, code); b.setAttribute('aria-describedby', code.id); return el('div', 'th-carry', null, code, b);
}
/** When the browser cannot draw the city, whether it does not know WebGPU or gets no graphics chip for it, or one that the engine cannot use (`chip`). Plain words, and only what to do; why it is so stands in docs/guide.md. */
export function unsupportedPage(chip = false): HTMLElement {
  const finger = matchMedia('(pointer: coarse)').matches, a = navigator.userAgent, why = chip ? 'apart' : trouble(a, !!navigator.gpu, !!navigator.gpu && webgl(), finger), page = (...body: Node[]) => instead('This simulation requires WebGPU.', ...body);
  const link = () => copies('th-go th-again', 'Copy the link', () => location.href), text = (t: string): HTMLElement => el('p', '', null, t), strong = (t: string): HTMLElement => el('strong', '', null, t);
  const to = (href: string, name: string): HTMLElement => el('a', '', { href, target: '_blank', rel: 'noopener' }, name);
  /** For whom none of it has helped. */ const last = (t: string, more = /Chrome\//.test(a) ? to(CAUSES, 'More help from Chrome') : null): HTMLElement => el('p', 'th-none-more', null, `Still not working? ${t}`, more);
  if (why === 'old') return page(text(works()), link());
  if (why === 'off') return page(text('Graphics are off in this browser. You may need to quit it completely and open it again, or turn on “Use graphics acceleration” in its settings.'), link(), last('Update your graphics driver or try another browser. '));
  if (why === 'apart') return page(text(`You may need to update your browser and your ${finger || /Macintosh|CrOS/.test(a) ? 'system' : 'graphics driver'}, then restart the browser.`), link(), last(`Try another browser${finger ? ' or another device' : ''}. `, !finger && linux(a) && /Chrome\//.test(a) ? to(GUIDE, 'More help') : undefined));
  return page(text('You may need to turn it on in your browser:'),
    el('ol', 'th-steps', { role: 'list' }, el('li', '', null, el('div', '', null, 'Open this address in a new tab:', carry(INTEROP))), el('li', '', null, el('div', '', null, 'Set the highlighted entry to ', strong('Enabled'), ' and press ', strong(/Edg\//.test(a) ? 'Restart' : 'Relaunch'), '. Your tabs will come back, except private ones.'))),
    el('p', '', null, strong('Only on X11'), ' (', to(GUIDE, 'how to check'), '): if that doesn’t work, do the same with this address. On Wayland, it can leave your browser window empty.'), carry(VULKAN),
    last('Quit your browser completely and open it again, update it and your graphics driver, or try another browser. ', to(GUIDE, 'More help')));
}

/** When the browser is fine and loading went wrong anyway. */
export function failedPage(reason: string): HTMLElement {
  const again = el('button', 'th-go th-again', { type: 'button' }, el('b', '', null, 'Reload the page')); again.addEventListener('click', () => page().location.reload());
  return instead('The city couldn’t be loaded.', el('p', '', null, reason), again);
}
