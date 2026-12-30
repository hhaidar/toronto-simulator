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
  return el('section', 'th-none', { role: 'alert' }, picture, el('div', 'th-none-body', null, el('h1', 'th-brand', { 'aria-label': 'Toronto' }, svg(WORDMARK)), el('h2', '', null, matter), ...body, el('p', 'th-none-credit', null, CREDIT)));
}

/**
 * What keeps a browser from drawing the city: it does not know WebGPU (`old`), it draws without the graphics chip (`off`), or it knows the one and uses the other, but the two do not come together (`apart`).
 * In Chrome and its relatives on Linux that is mostly a switch (`linux`): by themselves they start WebGPU only on Wayland, and there only with Intel graphics from Gen12 on and with NVIDIA (Chromium 159 to 161, December 2026).
 */
export type Trouble = 'old' | 'off' | 'apart' | 'linux';
/** `gpu`: it knows WebGPU. `webgl`: it draws with the graphics chip. `finger`: a phone or a tablet; those with Android like to call themselves Linux. */
export function trouble(agent: string, gpu: boolean, webgl: boolean, finger: boolean): Trouble {
  if (!gpu) return 'old'; if (!webgl) return 'off'; return !finger && linux(agent) && /Chrome\//.test(agent) ? 'linux' : 'apart';
}
/** A computer with Linux, not a phone, a television or a Chromebook. On Wayland it says X11 as well. */
const linux = (agent: string): boolean => /X11;.*Linux/.test(agent);
/** Does this browser draw with the graphics chip? WebGL answers that: when the graphics are switched off it gets nothing, or only the processor. */
function webgl(): boolean {
  const c = document.createElement('canvas'), how = { failIfMajorPerformanceCaveat: true }, gl = (c.getContext('webgl2', how) ?? c.getContext('webgl', how)) as WebGLRenderingContext | null; gl?.getExtension('WEBGL_lose_context')?.loseContext(); return !!gl;
}

/** Which browsers can draw the city on this kind of device, in one sentence. (Where WebGPU is on without anybody's doing: github.com/gpuweb/gpuweb/wiki/Implementation-Status, December 2026) */
function works(): string {
  const a = navigator.userAgent, finger = matchMedia('(pointer: coarse)').matches; if (/iPhone|iPad/.test(a) || (/Macintosh/.test(a) && finger)) return 'Safari can, on an iPhone or iPad with iOS 26 or newer.';
  if (/Android/.test(a)) return 'The newest Chrome can, on a phone or tablet with Android 12 or newer.'; if (/Windows/.test(a)) return 'The newest Chrome, Edge or Firefox can.'; if (/Macintosh/.test(a)) return 'The newest Chrome, Edge, Firefox or Safari can.';
  return linux(a) ? 'The newest Chrome can. If it doesn’t start WebGPU by itself, this page will tell you there how to switch it on.' : 'The newest Chrome can, on most computers.';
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
/** A button that puts an address on the clipboard and says so. Where the browser does not allow that, the address is marked where it stands (`shown`), to be taken by hand. */
function copies(cls: string, label: string, address: () => string, shown?: HTMLElement): HTMLButtonElement {
  const said = el('b', '', null, label), b = el('button', cls, { type: 'button' }, said); let back = 0; const say = (t: string): void => { said.textContent = t; clearTimeout(back); back = window.setTimeout(() => { said.textContent = label; }, 2400); };
  b.addEventListener('click', () => { void (async () => navigator.clipboard.writeText(address()))().then(() => say('Copied'), () => { if (shown) { getSelection()?.selectAllChildren(shown); say('Ctrl + C'); } }); }); return b;
}
const CAUSES = 'https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips';
/** The switches for Linux. The first gives every graphics chip what Intel and NVIDIA have by themselves: WebGPU over Vulkan, while the browser itself is drawn as before. It works on Wayland only. The second draws all of the browser with Vulkan:
 *  right for X11, but on Wayland the window stays empty with some drivers, and from Chrome 161 on it is gone there. (chromium-review.googlesource.com/c/chromium/src/+/8899439) */
const INTEROP = 'chrome://flags/#force-enable-webgpu-interop', VULKAN = 'chrome://flags/#enable-vulkan';
/** An address to be carried over by hand: a page may not link to the settings of the browser. */
function carry(address: string): HTMLElement {
  const code = el('code', '', { id: `th-${address.split('#')[1]}` }, address), b = copies('', 'Copy', () => address, code); b.setAttribute('aria-describedby', code.id); return el('div', 'th-carry', null, code, b);
}
/** When the browser cannot draw the city, whether it does not know WebGPU or gets no graphics chip for it. */
export function unsupportedPage(): HTMLElement {
  const finger = matchMedia('(pointer: coarse)').matches, a = navigator.userAgent, why = trouble(a, !!navigator.gpu, !!navigator.gpu && webgl(), finger), link = () => copies('th-go th-again', 'Copy the link', () => location.href), text = (t: string): HTMLElement => el('p', '', null, t), strong = (t: string): HTMLElement => el('strong', '', null, t);
  /** The last word, for whom none of it has helped. */ const more = (first = ''): HTMLElement | null => /Chrome\//.test(a) ? el('p', 'th-none-more', null, first, 'Chrome has a ', el('a', '', { href: CAUSES, target: '_blank', rel: 'noopener' }, 'list of other causes'), '.') : null, page = (matter: string, ...body: (Node | null)[]) => instead(matter, ...body.filter((n) => n !== null));
  if (why === 'old') return page('This browser can’t draw the city yet.', text(works()), link());
  if (why === 'off') return page('The graphics of this browser are switched off.', text('Browsers do that by themselves when the graphics chip has failed several times, and leave them off until they are started again. So quit the browser completely, open it again and come back to this page. If that does not help, turn on “Use graphics acceleration” in its settings, or open the page in another browser.'), link(), more());
  if (why === 'apart') return page('WebGPU couldn’t start.', text(`The city is drawn with WebGPU. This browser has it, but couldn’t start it with ${finger ? 'the graphics chip of this device' : 'your graphics chip'}. Update the browser and ${finger || /Macintosh|CrOS/.test(a) ? 'the system' : 'the driver of the graphics card'}, then quit the browser completely and open it again. If that does not help, open the page in another browser${finger ? ' or on another device' : ''}.`), link(), more());
  return page('WebGPU couldn’t start.', text('The city is drawn with WebGPU. On Linux, this browser starts it by itself only with some graphics chips. With the others you have to switch it on:'),
    el('ol', 'th-steps', { role: 'list' }, el('li', '', null, el('div', '', null, 'Paste this address into a new tab:', carry(INTEROP), text('With X11, or if that does not help, this one:'), carry(VULKAN))), el('li', '', null, el('div', '', null, 'Set the highlighted entry to ', strong('Enabled'), ' and press ', strong('Relaunch'), '. The browser starts again with the same tabs, and the city loads here.'))),
    more('Still nothing? Set it back to Default, and update the browser and the graphics driver. '));
}

/** When the browser is fine and loading went wrong anyway. */
export function failedPage(reason: string): HTMLElement {
  const again = el('button', 'th-go th-again', { type: 'button' }, el('b', '', null, 'Reload the page')); again.addEventListener('click', () => page().location.reload());
  return instead('The city couldn’t be loaded.', el('p', '', null, reason), again);
}
