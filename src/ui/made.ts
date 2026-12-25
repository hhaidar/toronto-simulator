/** Whose work this is and where its source lies: in the corner of the start screen, with the sources of the map in the list of controls, and at the end of the menu. CREDITS.md begins with the same names. */
import { el } from './dom.ts';

const to = (href: string, name: string, label?: string): HTMLElement => el('a', '', { href, target: '_blank', rel: 'noopener', 'aria-label': label }, name), bar = (): HTMLElement => el('i', '', { 'aria-hidden': 'true' });
export const made = (cls = ''): HTMLElement => el('p', `th-made ${cls}`.trim(), null, el('span', '', null, 'Copyright 2026 ', to('https://formandelement.com', 'f+e')), bar(), el('span', '', null, 'Built by ', to('https://haidar.io', 'Houssam')), bar(), el('span', '', null, to('https://github.com/hhaidar/toronto-simulator', 'GitHub', 'Source on GitHub')));
