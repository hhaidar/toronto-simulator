/** Whose work this is: in the corner of the start screen, and with the sources of the map in the list of controls. CREDITS.md begins with the same line. */
import { el } from './dom.ts';

const to = (href: string, name: string): HTMLElement => el('a', '', { href, target: '_blank', rel: 'noopener' }, name);
export const made = (cls = ''): HTMLElement => el('p', `th-made ${cls}`.trim(), null, el('span', '', null, 'Copyright 2026 ', to('https://formandelement.com', 'f+e')), el('i', '', { 'aria-hidden': 'true' }), el('span', '', null, 'Built by ', to('https://haidar.io', 'Houssam')));
