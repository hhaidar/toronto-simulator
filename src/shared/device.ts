/**
 * What kind of device the page is on, decided once and for everybody: a finger instead of a mouse, and the size of the screen. No names of models. `?device=phone` pretends to be one.
 * Workers see no screen; they are told in their address (app/jobs.ts).
 */
const KINDS = ['phone', 'tablet', 'computer'] as const;
export type DeviceKind = (typeof KINDS)[number];

const asked = KINDS.find((k) => k === new URLSearchParams(typeof location === 'undefined' ? '' : location.search).get('device'));
export const DEVICE: DeviceKind = asked ?? (typeof matchMedia === 'undefined' || !matchMedia('(pointer: coarse)').matches ? 'computer' : Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet');
/** Phones and tablets end a page that takes more than one to two gigabytes, the graphics chip's share included. */
export const LEAN = DEVICE !== 'computer';
/** The address of a worker with the kind of device; on other sheets of the map it has a question already (at.ts). */
export const withDevice = (file: string, kind: DeviceKind = DEVICE): string => file.replace(/(#.*)?$/, (mark) => `${file.includes('?') ? '&' : '?'}device=${kind}${mark}`);
